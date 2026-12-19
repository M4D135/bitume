#pragma once
// Remplacement des fichiers du jeu par ceux d'un paquet extrait, tout ou rien :
// des renommages seulement, notés dans un journal avant d'être faits. Une
// coupure de courant laisse donc toujours de quoi revenir en arrière.
#include <algorithm>
#include <filesystem>
#include <fstream>
#include <functional>
#include <iterator>
#include <string>
#include <system_error>
#include <utility>
#include <vector>

namespace bitume::maj {

struct Bilan {
    bool fait=false;
    std::string erreur;
};
// Appelée avant chaque nouvel essai d'un renommage refusé : rend false pour abandonner.
using Patience=std::function<bool(int)>;
// Renommage injectable pour les tests ; par défaut std::filesystem::rename.
using Renommer=std::function<void(const std::filesystem::path&,const std::filesystem::path&,std::error_code&)>;

namespace fs=std::filesystem;

class Remplacement {
    fs::path jeu,atelier,neuf,ancien,journal;
    Renommer renommer;

    static std::string utf8(const fs::path& p){
        const auto u=p.u8string();
        return std::string(reinterpret_cast<const char*>(u.data()),u.size());
    }
    static fs::path depuis(const std::string& s){
        return fs::path(std::u8string(reinterpret_cast<const char8_t*>(s.data()),s.size()));
    }
    static std::string texte(const std::error_code& ec){
        if(!ec)return {};
        switch(ec.default_error_condition().value()){
            case int(std::errc::no_such_file_or_directory):return "Fichier introuvable";
            case int(std::errc::permission_denied):return "Accès refusé";
            case int(std::errc::file_exists):return "Fichier déjà présent";
            case int(std::errc::directory_not_empty):return "Dossier non vide";
            case int(std::errc::not_a_directory):return "Ce n'est pas un dossier";
            case int(std::errc::is_a_directory):return "C'est un dossier";
            case int(std::errc::cross_device_link):return "Renommage entre volumes impossible";
            case int(std::errc::no_space_on_device):return "Espace disque insuffisant";
            default:return "Erreur du système de fichiers";
        }
    }
    std::vector<std::pair<char,std::string>> etapes()const{
        std::vector<std::pair<char,std::string>> v;
        std::ifstream f(journal,std::ios::binary);
        if(!f)return v;
        const std::string contenu{std::istreambuf_iterator<char>(f),std::istreambuf_iterator<char>()};
        std::size_t i=0;
        while(i<contenu.size()){
            const auto fin=contenu.find('\n',i);
            if(fin==std::string::npos)break; // ligne tronquée : l'acte n'a pas eu lieu
            if(fin>i+1&&contenu[i+1]=='|'&&(contenu[i]=='A'||contenu[i]=='B'||contenu[i]=='C'))
                v.emplace_back(contenu[i],contenu.substr(i+2,fin-i-2));
            i=fin+1;
        }
        return v;
    }
    bool noter(char type,const std::string& nom,std::string& err)const{
        std::ofstream f(journal,std::ios::binary|std::ios::app);
        if(!f){err="Journal inaccessible";return false;}
        f.put(type);f.put('|');f.write(nom.data(),nom.size());f.put('\n');
        f.flush();f.close(); // le renommage n'a lieu qu'après la fermeture du journal
        if(!f){err="Écriture du journal impossible";return false;}
        return true;
    }
    bool tenter(const fs::path& a,const fs::path& b,const Patience& p,std::string& err)const{
        int essai=0;
        for(;;){
            std::error_code ec;
            try{renommer(a,b,ec);} // l'exception du test n'est pas une std::exception : elle traverse
            catch(const std::exception& e){err=std::string("Renommage impossible : ")+e.what();return false;}
            if(!ec)return true;
            ++essai;
            if(!p||!p(essai)){err=texte(ec);return false;}
        }
    }
    Bilan abandonner(const std::string& nom,const Patience& p){
        const auto r=revenir(p);
        if(r.fait)return {false,"Remplacement impossible : "+nom+". Le jeu est resté comme avant."};
        return {false,"Remplacement interrompu : "+nom+". Relancez le jeu."};
    }
public:
    Remplacement(fs::path jeu,fs::path atelier,Renommer renommer={})
        :jeu(std::move(jeu)),atelier(std::move(atelier)),
         neuf(this->atelier/"neuf"),ancien(this->atelier/"ancien"),
         journal(this->atelier/"journal.txt"),renommer(std::move(renommer)){
        if(!this->renommer)
            this->renommer=[](const fs::path& a,const fs::path& b,std::error_code& ec){fs::rename(a,b,ec);};
    }

    // `dernier` : le programme, posé après tout le reste. Tant qu'il n'est pas
    // remplacé, l'ancien sait encore tout remettre en place à son lancement.
    Bilan poser(const Patience& p,const std::string& dernier={}){
        std::string err;
        try{
            if(interrompu())return {false,"Un remplacement est déjà commencé."};
            std::error_code ec;
            const bool paquet=fs::is_directory(neuf,ec);
            if(ec||!paquet)return {false,"Mise à jour absente."};
            if(fs::exists(ancien,ec))return {false,"Le dossier ancien existe déjà."};
            std::vector<std::string> noms;
            for(const auto& e:fs::directory_iterator(neuf,ec)){
                if(ec)break;
                const auto n=utf8(e.path().filename());
                if(n!=".maj")noms.push_back(n);
            }
            if(ec)return {false,texte(ec)};
            if(noms.empty())return {false,"Aucune mise à jour à poser."};
            std::sort(noms.begin(),noms.end(),[&](auto& a,auto& b){return std::pair(a==dernier,a)<std::pair(b==dernier,b);});
            for(const auto& n:noms){
                const fs::path nom=depuis(n),present=jeu/nom;
                std::error_code ec2;
                if(fs::exists(present,ec2)){
                    fs::create_directories(ancien,ec2);
                    if(ec2)return abandonner(n,p);
                    if(!noter('A',n,err))return abandonner(n,p);
                    if(!tenter(present,ancien/nom,p,err))return abandonner(n,p);
                }
                if(!noter('B',n,err))return abandonner(n,p);
                if(!tenter(neuf/nom,present,p,err))return abandonner(n,p);
            }
            // Sans cette ligne, le lancement suivant reviendrait en arrière.
            if(!noter('C',"fini",err))return abandonner("journal.txt",p);
            return {true,{}};
        }catch(const std::exception& e){return {false,std::string("Erreur : ")+e.what()};}
    }

    Bilan revenir(const Patience& p){
        std::string err;
        try{
            const auto etapesFaites=etapes();
            for(auto it=etapesFaites.rbegin();it!=etapesFaites.rend();++it){
                const fs::path nom=depuis(it->second);
                std::error_code ec;
                if(it->first=='B'){
                    const fs::path present=jeu/nom,retour=neuf/nom;
                    if(fs::exists(present,ec)&&!fs::exists(retour,ec)&&!tenter(present,retour,p,err))
                        return {false,err};
                }else if(it->first=='A'&&fs::exists(ancien/nom,ec)&&!tenter(ancien/nom,jeu/nom,p,err))
                    return {false,err};
            }
            std::error_code ec;
            fs::remove(ancien,ec); // ne supprime que le dossier vide laissé par les retours
            for(int essai=1;fs::remove(journal,ec),interrompu();++essai)
                if(!p||!p(essai))return {false,"Journal encore utilisé"};
            return {true,{}};
        }catch(const std::exception& e){return {false,std::string("Erreur : ")+e.what()};}
    }

    bool interrompu()const{
        std::error_code ec;
        if(!fs::exists(journal,ec))return false;
        const auto taille=fs::file_size(journal,ec);
        return !ec&&taille>0;
    }

    // Toutes les entrées sont en place, il ne reste qu'à valider.
    bool complet()const{
        const auto e=etapes();
        return !e.empty()&&e.back().first=='C';
    }

    Bilan valider(){
        std::error_code ec;
        fs::remove_all(atelier,ec);
        if(ec)return {false,texte(ec)};
        return {true,{}};
    }
};

} // namespace bitume::maj
