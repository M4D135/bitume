#pragma once
#include "Inflate.hpp"
#include <array>
#include <cstddef>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <functional>
#include <limits>
#include <set>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>

namespace bitume::maj {

// Lecteur du paquet ZIP d'une mise à jour. Tout est contrôlé avant d'écrire :
// noms refusés par Windows ou sortant du dossier, tailles, en-têtes, CRC. Les
// noms du jeu sont en ASCII : comparer leur casse ne demande aucune table.
class ArchiveZip {
public:
    struct Entree {
        std::string nom;
        bool dossier=false;
        uint64_t taille=0;
    };
private:
    struct Detail {
        uint16_t methode=0;
        uint32_t crc=0;
        uint64_t comp=0,brut=0,local=0;
    };
    static constexpr uint32_t sigLocal=0x04034b50u,sigCentral=0x02014b50u;
    static constexpr uint32_t sigFin=0x06054b50u,sigZip64=0x07064b50u;
    static constexpr uint64_t giga=1ull<<30,maxi=2*giga;
    std::filesystem::path fichier_;
    std::vector<Entree> entrees_;
    std::vector<Detail> details_;
    uint64_t total_=0,cdDebut_=0;

    [[noreturn]] static void echec(const char* cause){throw std::runtime_error(cause);}
    [[noreturn]] static void echec(const std::string& cause){throw std::runtime_error(cause);}
    static uint16_t u16(const uint8_t* p){return uint16_t(p[0])|uint16_t(p[1])<<8;}
    static uint32_t u32(const uint8_t* p){return uint32_t(u16(p))|uint32_t(u16(p+2))<<16;}

    static std::vector<uint8_t> lire(std::ifstream& f,uint64_t pos,uint64_t n,const char* cause){
        if(n>uint64_t(std::numeric_limits<std::streamsize>::max())||pos>uint64_t(std::numeric_limits<std::streamoff>::max()))echec(cause);
        f.clear();f.seekg(std::streamoff(pos),std::ios::beg);
        if(!f)echec(cause);
        std::vector<uint8_t> v;
        v.resize(size_t(n));
        if(n){f.read(reinterpret_cast<char*>(v.data()),std::streamsize(n));if(!f||uint64_t(f.gcount())!=n)echec(cause);}
        return v;
    }
    static uint32_t crc32(const std::vector<uint8_t>& d){
        static const std::array<uint32_t,256> table=[]{
            std::array<uint32_t,256> t{};
            for(uint32_t i=0;i<256;++i){uint32_t c=i;for(int k=0;k<8;++k)c=(c>>1)^((c&1u)?0xedb88320u:0u);t[i]=c;}
            return t;
        }();
        uint32_t c=0xffffffffu;
        for(uint8_t b:d)c=table[(c^b)&0xffu]^(c>>8);
        return c^0xffffffffu;
    }
    static std::string basse(std::string s){for(char& c:s)if(c>='A'&&c<='Z')c=char(c+32);return s;}
    static bool reserve(const std::string& c){
        std::string b=basse(c.substr(0,c.find('.')));
        b.erase(b.find_last_not_of(' ')+1); // « CON .txt » désigne aussi la console
        if(b=="con"||b=="prn"||b=="aux"||b=="nul")return true;
        return b.size()==4&&(b.compare(0,3,"com")==0||b.compare(0,3,"lpt")==0)&&b[3]>='1'&&b[3]<='9';
    }
    void verifierNom(const std::string& n,uint32_t attr,bool dossier,
                     std::set<std::string>& noms,std::set<std::string>& fichiers,std::set<std::string>& dossiers)const{
        if(n.empty()||n.size()>240)echec("Nom invalide.");
        if(n[0]=='/')echec("Nom absolu.");
        for(unsigned char c:n)if(c=='\\'||c==':'||c=='<'||c=='>'||c=='"'||c=='|'||c=='?'||c=='*'||c<0x20||c>=0x7f)echec("Caractère interdit.");
        std::string chemin=dossier?n.substr(0,n.size()-1):n;
        if(chemin.empty())echec("Nom invalide.");
        size_t pos=0;
        for(;;){
            size_t fin=chemin.find('/',pos);
            std::string c=chemin.substr(pos,fin==std::string::npos?fin:fin-pos);
            if(c.empty()||c=="."||c=="..")echec("Composant invalide.");
            if(c.back()=='.'||c.back()==' '||reserve(c))echec("Composant invalide.");
            if(fin==std::string::npos)break;
            pos=fin+1;
        }
        if(((attr>>16)&0170000u)==0120000u)echec("Lien symbolique refusé.");
        if(!noms.insert(basse(n)).second)echec("Nom en double.");
        if(dossier)dossiers.insert(basse(chemin));
        else{
            fichiers.insert(basse(chemin));
            size_t p=0;
            while((p=chemin.find('/',p))!=std::string::npos){dossiers.insert(basse(chemin.substr(0,p)));++p;}
        }
    }
public:
    explicit ArchiveZip(const std::filesystem::path& fichier):fichier_(fichier){
        std::ifstream f(fichier_,std::ios::binary);
        if(!f)echec("Ouverture impossible.");
        f.seekg(0,std::ios::end);
        if(!f)echec("Lecture impossible.");
        uint64_t taille=uint64_t(f.tellg());
        if(taille<22)echec("Archive invalide.");
        uint64_t debut=taille>65557?taille-65557:0;
        auto queue=lire(f,debut,taille-debut,"Lecture impossible.");
        size_t eocd=std::string::npos;
        for(size_t i=queue.size();i>=22;--i){
            size_t p=i-22;
            if(u32(queue.data()+p)==sigFin&&size_t(u16(queue.data()+p+20))==queue.size()-p-22){eocd=p;break;}
        }
        if(eocd==std::string::npos)echec("Fin d'archive introuvable.");
        const uint8_t* e=queue.data()+eocd;
        uint16_t disque=u16(e+4),disqueCD=u16(e+6),ici=u16(e+8),total=u16(e+10);
        uint32_t cdTaille=u32(e+12),cdDebut=u32(e+16);
        if(disque||disqueCD||ici!=total)echec("Archive multi-disques.");
        if((eocd>=20&&u32(queue.data()+eocd-20)==sigZip64)||ici==0xffff||disque==0xffff||
           cdTaille==0xffffffffu||cdDebut==0xffffffffu)echec("ZIP64 refusé.");
        if(total<1||total>20000)echec("Nombre d'entrées invalide.");
        uint64_t finCD=uint64_t(cdDebut)+cdTaille;
        if(finCD>debut+eocd||finCD+22>taille)echec("Répertoire central invalide.");
        cdDebut_=cdDebut;
        auto cd=lire(f,cdDebut,cdTaille,"Répertoire central illisible.");
        size_t p=0;
        std::set<std::string> noms,fichiers,dossiers;
        for(uint16_t k=0;k<total;++k){
            if(p+46>cd.size()||u32(cd.data()+p)!=sigCentral)echec("Entrée centrale invalide.");
            const uint8_t* h=cd.data()+p;
            uint16_t flag=u16(h+8),meth=u16(h+10),nl=u16(h+28),xl=u16(h+30),cl=u16(h+32);
            uint32_t crc=u32(h+16),comp=u32(h+20),brut=u32(h+24),attr=u32(h+38),off=u32(h+42);
            uint64_t fin=uint64_t(p)+46+nl+xl+cl;
            if(fin>cd.size()||u16(h+34))echec("Entrée centrale invalide.");
            std::string nom(reinterpret_cast<const char*>(h+46),nl);
            p=size_t(fin);
            if((flag&1u)||(meth!=0&&meth!=8))echec("Méthode ou chiffrement refusé.");
            if(comp==0xffffffffu||brut==0xffffffffu||off==0xffffffffu)echec("ZIP64 refusé.");
            if(brut>giga)echec("Entrée trop grosse.");
            if(total_+brut>maxi)echec("Archive trop grosse.");
            bool dossier=!nom.empty()&&nom.back()=='/';
            verifierNom(nom,attr,dossier,noms,fichiers,dossiers);
            entrees_.push_back({nom,dossier,brut});
            details_.push_back({meth,crc,comp,brut,off});
            total_+=brut;
        }
        if(p!=cd.size())echec("Taille du répertoire incorrecte.");
        for(const auto& fiche:fichiers)if(dossiers.count(fiche))echec("Fichier et dossier conflictuels.");
    }
    const std::vector<Entree>& entrees()const{return entrees_;}
    uint64_t taille()const{return total_;}

    // Extrait tout sous `racine` (« BITUME/ ») dans `dossier`, neuf ou vide. Une
    // entrée hors de cette racine fait refuser l'archive entière.
    void extraire(const std::filesystem::path& dossier,const std::function<bool(double)>& avance={},const std::string& racine={})const{
        std::error_code ec;
        for(const auto& e:entrees_)if(e.nom.compare(0,racine.size(),racine)!=0)echec("Contenu inattendu : "+e.nom+".");
        if(std::filesystem::exists(dossier,ec)){
            if(!std::filesystem::is_directory(dossier,ec)||!std::filesystem::is_empty(dossier,ec))echec("Dossier de sortie non vide.");
        }else{
            std::filesystem::create_directories(dossier,ec);
            if(ec)echec("Création impossible.");
        }
        std::ifstream f(fichier_,std::ios::binary);
        if(!f)echec("Ouverture impossible.");
        uint64_t ecrit=0,palier=0;bool appele=false;
        auto notifier=[&](double fraction){if(avance&&!avance(fraction))echec("Mise à jour annulée.");};
        for(size_t i=0;i<entrees_.size();++i){
            const auto& entree=entrees_[i];const auto& d=details_[i];
            if(entree.nom.size()==racine.size())continue; // la racine elle-même
            std::filesystem::path sortie=dossier/std::filesystem::path(std::u8string(entree.nom.begin()+std::ptrdiff_t(racine.size()),entree.nom.end()));
            if(entree.dossier){
                std::filesystem::create_directories(sortie,ec);
                if(ec)echec("Création impossible.");
                continue;
            }
            std::filesystem::create_directories(sortie.parent_path(),ec);
            if(ec)echec("Création impossible.");
            auto loc=lire(f,d.local,30,"En-tête local illisible.");
            if(u32(loc.data())!=sigLocal||u16(loc.data()+8)!=d.methode||(u16(loc.data()+6)&1u))echec("En-tête local invalide.");
            uint16_t nl=u16(loc.data()+26),xl=u16(loc.data()+28);
            uint64_t donnees=d.local+30+uint64_t(nl)+xl;
            if(donnees+d.comp<donnees||donnees+d.comp>cdDebut_)echec("Données hors de l'archive.");
            auto nomLocal=lire(f,d.local+30,nl,"Nom local illisible.");
            if(std::string(nomLocal.begin(),nomLocal.end())!=entree.nom)echec("Nom local différent.");
            auto comp=lire(f,donnees,d.comp,"Données illisibles.");
            std::vector<uint8_t> contenu;
            if(d.brut==0){if(d.methode==0&&d.comp)echec("Taille incorrecte.");}
            else if(d.methode==0){
                if(d.comp!=d.brut)echec("Taille incorrecte.");
                contenu=std::move(comp);
            }else contenu=bitume::Inflate::decompresser(comp,size_t(d.brut));
            if(contenu.size()!=d.brut||crc32(contenu)!=d.crc)echec("CRC ou taille incorrect.");
            std::ofstream out(sortie,std::ios::binary|std::ios::trunc);
            if(!out)echec("Écriture impossible : "+entree.nom+".");
            if(!contenu.empty())out.write(reinterpret_cast<const char*>(contenu.data()),std::streamsize(contenu.size()));
            out.close();
            if(!out)echec("Écriture impossible : "+entree.nom+".");
            ecrit+=d.brut;
            uint64_t palierCourant=ecrit>>20;
            if(palierCourant>palier){palier=palierCourant;appele=true;notifier(total_?double(ecrit)/total_:1.);}
        }
        if(!appele)notifier(1.);
    }
};

} // namespace bitume::maj
