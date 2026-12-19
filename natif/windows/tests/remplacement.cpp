// Remplacement des fichiers du jeu : chaque panne possible doit rendre le
// dossier d'avant, octet pour octet.
#include "Remplacement.hpp"
#include <iostream>
#include <map>
#include <string>

using namespace bitume::maj;
namespace fs=std::filesystem;

static int echecs=0;
#define VERIFIER(c) do{ if(!(c)){ std::cerr<<"Échec ligne "<<__LINE__<<" : "<<#c<<"\n"; ++echecs; } }while(0)

struct ArretBrutal{}; // hors std::exception : l'implémentation doit la laisser traverser

static fs::path racineTemp;
static int identifiant=0;

struct Decor {
    fs::path jeu,atelier,neuf;
    Renommer vrai;
    Decor(){
        racineTemp=fs::temp_directory_path()/("bitume-maj-"+std::to_string(++identifiant));
        fs::remove_all(racineTemp);
        jeu=racineTemp/"jeu";
        atelier=jeu/".maj";
        neuf=atelier/"neuf";
        ecrire(jeu/"BITUME.exe","vieux exe");
        ecrire(jeu/"Ressources"/"sous"/"a.bin","vieux a");
        ecrire(jeu/"LISEZ-MOI.txt","lisez vieux");
        ecrire(jeu/"record.txt","record du joueur");
        ecrire(jeu/"café.txt","vieux accent");
        ecrire(neuf/"BITUME.exe","neuf exe");
        ecrire(neuf/"Ressources"/"sous"/"a.bin","neuf a");
        ecrire(neuf/"nouveau.txt","nouveau fichier");
        ecrire(neuf/"café.txt","neuf accent");
        vrai=[](const fs::path& a,const fs::path& b,std::error_code& ec){fs::rename(a,b,ec);};
    }
    Decor(const Decor&)=delete;
    Decor& operator=(const Decor&)=delete;
    ~Decor(){std::error_code ec;fs::remove_all(racineTemp,ec);}
    static void ecrire(const fs::path& p,const std::string& contenu){
        fs::create_directories(p.parent_path());
        std::ofstream f(p,std::ios::binary);
        f.write(contenu.data(),contenu.size());
    }
};

using Snapshot=std::map<std::string,std::string>;
static Snapshot snapshot(const fs::path& racine){
    Snapshot s;
    for(const auto& e:fs::recursive_directory_iterator(racine)){
        const auto rel=e.path().lexically_relative(racine).u8string();
        const std::string cle(reinterpret_cast<const char*>(rel.data()),rel.size());
        if(e.is_directory())s[cle]="[d]";
        else if(e.is_regular_file()){
            std::ifstream f(e.path(),std::ios::binary);
            s[cle]=std::string{std::istreambuf_iterator<char>(f),std::istreambuf_iterator<char>()};
        }else s[cle]="[?]";
    }
    return s;
}
static std::string lire(const fs::path& p){
    std::ifstream f(p,std::ios::binary);
    return std::string{std::istreambuf_iterator<char>(f),std::istreambuf_iterator<char>()};
}

int main(){
    const auto patience=[](int){return false;};

    {
        Decor d;
        Remplacement r(d.jeu,d.atelier,d.vrai);
        const auto b=r.poser(patience);
        VERIFIER(b.fait&&b.erreur.empty());
        VERIFIER(r.interrompu());
        VERIFIER(lire(d.jeu/"BITUME.exe")=="neuf exe");
        VERIFIER(lire(d.jeu/"Ressources"/"sous"/"a.bin")=="neuf a");
        VERIFIER(lire(d.jeu/"café.txt")=="neuf accent");
        VERIFIER(lire(d.jeu/"nouveau.txt")=="nouveau fichier");
        VERIFIER(lire(d.jeu/"LISEZ-MOI.txt")=="lisez vieux");
        VERIFIER(lire(d.jeu/"record.txt")=="record du joueur");
        VERIFIER(lire(d.atelier/"ancien"/"BITUME.exe")=="vieux exe");
        VERIFIER(lire(d.atelier/"ancien"/"café.txt")=="vieux accent");
        const auto v=r.valider();
        VERIFIER(v.fait&&v.erreur.empty());
        VERIFIER(!fs::exists(d.atelier));
        VERIFIER(!r.interrompu());
        VERIFIER(lire(d.jeu/"BITUME.exe")=="neuf exe");
        VERIFIER(lire(d.jeu/"record.txt")=="record du joueur");
    }

    int n=0;
    {
        Decor d;
        Remplacement r(d.jeu,d.atelier,[&](const fs::path& a,const fs::path& b,std::error_code& ec){
            ++n;fs::rename(a,b,ec);
        });
        VERIFIER(r.poser(patience).fait);
    }
    VERIFIER(n==7);

    for(int k=1;k<=n;++k){
        Decor d;
        const auto avant=snapshot(d.jeu);
        int compteur=0;
        Remplacement r(d.jeu,d.atelier,[&](const fs::path& a,const fs::path& b,std::error_code& ec){
            if(++compteur==k){ec=std::make_error_code(std::errc::permission_denied);return;}
            fs::rename(a,b,ec);
        });
        const auto bilan=r.poser(patience);
        VERIFIER(!bilan.fait);
        VERIFIER(bilan.erreur.find("Remplacement")==0);
        VERIFIER(snapshot(d.jeu)==avant);
        VERIFIER(!r.interrompu());
    }

    for(int k=1;k<=n;++k)for(bool apres:{false,true}){
        Decor d;
        const auto avant=snapshot(d.jeu);
        int compteur=0;
        const auto brut=[&](const fs::path& a,const fs::path& b,std::error_code& ec){
            if(++compteur==k){
                if(!apres)throw ArretBrutal{};
                fs::rename(a,b,ec);
                throw ArretBrutal{};
            }
            fs::rename(a,b,ec);
        };
        try{
            Remplacement r(d.jeu,d.atelier,brut);
            r.poser(patience);
            VERIFIER(false);
        }catch(const ArretBrutal&){}
        Remplacement r2(d.jeu,d.atelier,d.vrai);
        VERIFIER(r2.interrompu());
        const auto b=r2.revenir(patience);
        VERIFIER(b.fait&&b.erreur.empty());
        VERIFIER(snapshot(d.jeu)==avant);
        VERIFIER(!r2.interrompu());
    }

    {
        Decor d;
        int compteur=0,appels=0;
        Remplacement r(d.jeu,d.atelier,[&](const fs::path& a,const fs::path& b,std::error_code& ec){
            if(++compteur<=2){ec=std::make_error_code(std::errc::permission_denied);return;}
            fs::rename(a,b,ec);
        });
        const auto b=r.poser([&](int essai){++appels;VERIFIER(essai==1||essai==2);return essai<3;});
        VERIFIER(b.fait);
        VERIFIER(appels==2);
        VERIFIER(lire(d.jeu/"BITUME.exe")=="neuf exe");
    }

    {
        Decor d;
        const auto avant=snapshot(d.jeu);
        Remplacement r(d.jeu,d.atelier,d.vrai);
        VERIFIER(r.poser(patience).fait);
        VERIFIER(r.revenir(patience).fait);
        VERIFIER(snapshot(d.jeu)==avant);
        VERIFIER(r.revenir(patience).fait);
        VERIFIER(snapshot(d.jeu)==avant);
        VERIFIER(!r.interrompu());
    }

    {
        Decor d;
        fs::remove_all(d.neuf);
        fs::create_directories(d.neuf);
        Remplacement r(d.jeu,d.atelier,d.vrai);
        VERIFIER(!r.poser(patience).fait);
        VERIFIER(!r.interrompu());
    }
    {
        Decor d;
        fs::create_directories(d.atelier/"ancien");
        Remplacement r(d.jeu,d.atelier,d.vrai);
        VERIFIER(!r.poser(patience).fait);
    }
    {
        Decor d;
        Decor::ecrire(d.neuf/".maj"/"intrus.txt","intrus");
        const auto avant=snapshot(d.jeu);
        Remplacement r(d.jeu,d.atelier,d.vrai);
        VERIFIER(r.poser(patience).fait);
        VERIFIER(!fs::exists(d.atelier/".maj"));
        VERIFIER(r.revenir(patience).fait);
        VERIFIER(snapshot(d.jeu)==avant);
    }

    {
        // Le programme passe en dernier, et l'arrêt entre son renommage et la
        // dernière ligne du journal se défait comme les autres.
        Decor d;
        const auto avant=snapshot(d.jeu);
        std::vector<std::string> ordre;
        Remplacement r(d.jeu,d.atelier,[&](const fs::path& a,const fs::path& b,std::error_code& ec){
            if(ordre.size()<7)VERIFIER(!Remplacement(d.jeu,d.atelier).complet());
            ordre.push_back(a.filename().string());fs::rename(a,b,ec);
        });
        VERIFIER(!r.complet());
        VERIFIER(r.poser(patience,"BITUME.exe").fait);
        VERIFIER(ordre.size()==7&&ordre[5]=="BITUME.exe"&&ordre[6]=="BITUME.exe");
        VERIFIER(r.complet()&&r.interrompu());
        auto journal=lire(d.atelier/"journal.txt");
        VERIFIER(journal.ends_with("C|fini\n"));
        journal.resize(journal.size()-7);
        std::ofstream(d.atelier/"journal.txt",std::ios::binary)<<journal;
        VERIFIER(!r.complet()&&r.interrompu());
        VERIFIER(r.revenir(patience).fait);
        VERIFIER(snapshot(d.jeu)==avant);
        VERIFIER(r.poser(patience,"BITUME.exe").fait&&r.revenir(patience).fait);
        VERIFIER(snapshot(d.jeu)==avant);
    }

    if(echecs==0)std::cout<<"Remplacement OK : tout ou rien, "<<n<<" arrêts brutaux avant et après renommage, retour exact\n";
    else std::cerr<<echecs<<" échec(s)\n";
    return echecs==0?0:1;
}
