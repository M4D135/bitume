#pragma once
// Mise à jour du jeu, partie commune à macOS et Windows : liste des versions
// publiées, choix de l'archive, empreinte, puis suivi du téléchargement hors du
// fil du jeu. Ni réseau ni système ici : chaque application fournit les siens.
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <compare>
#include <cstddef>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <functional>
#include <memory>
#include <mutex>
#include <optional>
#include <stdexcept>
#include <string>
#include <string_view>
#include <thread>
#include <utility>
#include <vector>

namespace bitume::maj {
namespace fs=std::filesystem;
inline constexpr const char* site="https://bitume.estrasse.fr";

struct Version {
    std::array<unsigned,3> numero{};
    unsigned build=0;
    auto operator<=>(const Version&)const=default; // le numéro d'abord, le build ensuite
    std::string texte()const{
        return std::to_string(numero[0])+"."+std::to_string(numero[1])+"."+std::to_string(numero[2]);
    }
};
struct Archive {
    std::string plateforme;
    Version version;
    std::string fichier;
    uint64_t octets=0;
    std::array<uint8_t,32> empreinte{};
};
struct Liste {
    std::vector<Archive> archives;
    std::vector<std::string> notes;
};
struct Lecture {
    std::optional<Liste> liste;
    std::string erreur;
};

namespace detail {
// Entier décimal sans signe ni zéro de tête, borné avant chaque chiffre.
inline std::optional<uint64_t> entier(std::string_view s,uint64_t bas,uint64_t haut){
    if(s.empty()||(s.size()>1&&s[0]=='0'))return std::nullopt;
    uint64_t v=0;
    for(char c:s){
        if(c<'0'||c>'9')return std::nullopt;
        const unsigned d=unsigned(c-'0');
        if(d>haut||v>(haut-d)/10)return std::nullopt;
        v=v*10+d;
    }
    if(v<bas)return std::nullopt;
    return v;
}
inline bool plateforme(std::string_view s){
    return !s.empty()&&s[0]>='a'&&s[0]<='z'&&std::all_of(s.begin(),s.end(),[](char c){return (c>='a'&&c<='z')||(c>='0'&&c<='9')||c=='-';});
}
inline bool connue(std::string_view s){return s=="macos"||s=="windows"||s=="windows-autonome"||s=="linux";}
inline bool nomArchive(std::string_view s){
    if(s.size()<5||s.size()>120||s.front()=='.'||s.front()=='-'||!s.ends_with(".zip")||s.find("..")!=s.npos)return false;
    return std::all_of(s.begin(),s.end(),[](char c){
        return (c>='A'&&c<='Z')||(c>='a'&&c<='z')||(c>='0'&&c<='9')||c=='.'||c=='_'||c=='-';
    });
}
inline bool lireEmpreinte(std::string_view s,std::array<uint8_t,32>& e){
    if(s.size()!=64)return false;
    auto chiffre=[](char c){return c>='0'&&c<='9'?c-'0':c>='a'&&c<='f'?c-'a'+10:c>='A'&&c<='F'?c-'A'+10:-1;};
    for(size_t i=0;i<32;++i){
        const int a=chiffre(s[2*i]),b=chiffre(s[2*i+1]);
        if(a<0||b<0)return false;
        e[i]=uint8_t(a<<4|b);
    }
    return true;
}
inline std::vector<std::string_view> champs(std::string_view s){
    std::vector<std::string_view> r;
    for(size_t i=0;i<s.size();){
        const size_t fin=std::min(s.find(' ',i),s.size());
        if(fin>i)r.push_back(s.substr(i,fin-i));
        i=fin+1;
    }
    return r;
}
// Note affichée telle quelle : UTF-8 strict, sans caractère de contrôle, 160
// caractères au plus. Vide si le texte n'est pas valide.
inline std::string note(std::string_view s){
    std::string r;
    int nombre=0;
    for(size_t i=0;i<s.size();){
        const auto c=uint8_t(s[i]);
        const int n=c<0x80?1:c>=0xc2&&c<0xe0?2:c>=0xe0&&c<0xf0?3:c>=0xf0&&c<0xf5?4:0;
        if(!n||i+size_t(n)>s.size())return {};
        uint32_t v=n==1?c:c&(0x7fu>>n);
        for(int k=1;k<n;++k){
            const auto q=uint8_t(s[i+size_t(k)]);
            if((q&0xc0)!=0x80)return {};
            v=v<<6|(q&0x3fu);
        }
        if((n==3&&(v<0x800||(v>=0xd800&&v<0xe000)))||(n==4&&(v<0x10000||v>0x10ffff)))return {};
        if(v>=0x20&&(v<0x7f||v>0x9f)&&++nombre<=160)r.append(s.substr(i,size_t(n)));
        i+=size_t(n);
    }
    return nombre>160?r+"…":r;
}
}

inline std::optional<Version> lireVersion(std::string_view numero,std::string_view build){
    Version v;
    for(size_t k=0;k<3;++k){
        const size_t point=k<2?numero.find('.'):numero.size();
        if(point==numero.npos)return std::nullopt;
        const auto n=detail::entier(numero.substr(0,point),0,65535);
        if(!n)return std::nullopt;
        v.numero[k]=unsigned(*n);
        numero.remove_prefix(std::min(point+1,numero.size()));
    }
    const auto b=detail::entier(build,1,1000000);
    if(!b)return std::nullopt;
    v.build=unsigned(*b);
    return v;
}
// Le texte publié : « BITUME versions 1 », une ligne par archive, des notes.
// Les plateformes inconnues sont passées, le format peut donc s'étendre.
inline Lecture lire(std::string_view texte){
    const Lecture illisible{std::nullopt,"Liste des versions illisible."};
    if(texte.size()>65536||texte.find('\0')!=texte.npos)return illisible;
    if(texte.starts_with("\xef\xbb\xbf"))texte.remove_prefix(3);
    Liste liste;
    for(size_t n=1;n==1||!texte.empty();++n){
        const size_t fin=std::min(texte.find('\n'),texte.size());
        auto l=texte.substr(0,fin);
        texte.remove_prefix(std::min(fin+1,texte.size()));
        if(l.ends_with('\r'))l.remove_suffix(1);
        if(l.size()>1024)return illisible;
        if(n==1){
            constexpr std::string_view entete="BITUME versions ";
            if(!l.starts_with(entete))return illisible;
            const auto format=detail::entier(l.substr(entete.size()),1,1000000);
            if(!format)return illisible;
            if(*format>1)return {std::nullopt,"Cette version ne peut plus se mettre à jour seule. "
                                              "Téléchargez la nouvelle sur bitume.estrasse.fr."};
            continue;
        }
        if(l.empty()||l[0]=='#')continue;
        if(l.starts_with("- ")){
            auto note=detail::note(l.substr(2));
            if(!note.empty()&&liste.notes.size()<8)liste.notes.push_back(std::move(note));
            continue;
        }
        const auto c=detail::champs(l);
        if(c.empty()||l[0]==' '||!detail::plateforme(c[0]))return illisible;
        if(!detail::connue(c[0]))continue;
        Archive a;
        const auto version=c.size()==6?lireVersion(c[1],c[2]):std::nullopt;
        const auto octets=c.size()==6?detail::entier(c[4],1,2000000000):std::nullopt;
        const bool double_=std::any_of(liste.archives.begin(),liste.archives.end(),[&](auto& b){return b.plateforme==c[0];});
        if(double_||!version||!octets||!detail::nomArchive(c[3])||!detail::lireEmpreinte(c[5],a.empreinte))
            return {std::nullopt,"Liste des versions illisible, ligne "+std::to_string(n)+"."};
        a.plateforme=c[0];a.version=*version;a.fichier=c[3];a.octets=*octets;
        liste.archives.push_back(std::move(a));
    }
    return {std::move(liste),{}};
}
// L'archive plus récente que le jeu installé, sinon rien.
inline const Archive* choisir(const Liste& l,std::string_view plateforme,const Version& installee){
    for(auto& a:l.archives)if(a.plateforme==plateforme&&installee<a.version)return &a;
    return nullptr;
}

class Sha256 {
    std::array<uint32_t,8> h{0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19};
    std::array<uint8_t,64> bloc{};
    size_t rempli=0;
    uint64_t total=0;
    static uint32_t tourner(uint32_t x,int n){return x>>n|x<<(32-n);}
    void compresser(){
        static constexpr uint32_t K[64]={
            0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
            0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
            0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
            0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
            0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
            0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
            0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
            0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2};
        uint32_t w[64];
        for(size_t i=0;i<16;++i)
            w[i]=uint32_t(bloc[4*i])<<24|uint32_t(bloc[4*i+1])<<16|uint32_t(bloc[4*i+2])<<8|bloc[4*i+3];
        for(size_t i=16;i<64;++i)
            w[i]=w[i-16]+(tourner(w[i-15],7)^tourner(w[i-15],18)^w[i-15]>>3)+w[i-7]+
                 (tourner(w[i-2],17)^tourner(w[i-2],19)^w[i-2]>>10);
        auto v=h;
        for(size_t i=0;i<64;++i){
            const uint32_t t=v[7]+(tourner(v[4],6)^tourner(v[4],11)^tourner(v[4],25))+((v[4]&v[5])^(~v[4]&v[6]))+K[i]+w[i];
            const uint32_t u=(tourner(v[0],2)^tourner(v[0],13)^tourner(v[0],22))+((v[0]&v[1])^(v[0]&v[2])^(v[1]&v[2]));
            v={t+u,v[0],v[1],v[2],v[3]+t,v[4],v[5],v[6]};
        }
        for(size_t i=0;i<8;++i)h[i]+=v[i];
    }
public:
    void ajouter(const void* octets,size_t n){
        auto p=static_cast<const uint8_t*>(octets);
        total+=n;
        while(n){
            const size_t m=std::min(n,64-rempli);
            std::copy_n(p,m,bloc.data()+rempli);
            rempli+=m;p+=m;n-=m;
            if(rempli==64){compresser();rempli=0;}
        }
    }
    std::array<uint8_t,32> finir(){
        const uint64_t bits=total*8;
        const uint8_t un=0x80,zero=0;
        ajouter(&un,1);
        while(rempli!=56)ajouter(&zero,1);
        for(int i=7;i>=0;--i){const auto o=uint8_t(bits>>(8*i));ajouter(&o,1);}
        std::array<uint8_t,32> e{};
        for(size_t i=0;i<32;++i)e[i]=uint8_t(h[i/4]>>(24-8*(i%4)));
        return e;
    }
};
inline std::string hexa(const std::array<uint8_t,32>& e){
    std::string s;
    for(auto o:e){s+="0123456789abcdef"[o>>4];s+="0123456789abcdef"[o&15];}
    return s;
}
inline std::string poids(uint64_t n){
    if(n>=1000000000){
        const uint64_t d=(n+50000000)/100000000;
        return d<100?std::to_string(d/10)+","+std::to_string(d%10)+" Go":std::to_string((n+500000000)/1000000000)+" Go";
    }
    return n>=1000000?std::to_string((n+500000)/1000000)+" Mo":n>=1000?std::to_string((n+500)/1000)+" Ko":std::to_string(n)+" o";
}
// Adresse des essais, limitée à cette machine. Toute autre valeur est ignorée.
inline std::string origine(const char* essai){
    for(std::string_view debut:{"http://localhost:","http://127.0.0.1:"}){
        const std::string_view s=essai?essai:"";
        if(s.starts_with(debut)&&detail::entier(s.substr(debut.size()),1,65535))return std::string(s);
    }
    return site;
}

enum class Etape {Repos,Recherche,AJour,Disponible,Telechargement,Preparation,Prete,Relance,Installee,Echec};
// Ce que les menus montrent, copié d'un bloc : jamais à moitié changé.
struct Suivi {
    Etape etape=Etape::Repos;
    Version version;              // proposée, build 0 si aucune
    uint64_t octets=0;
    int avance=0;                 // pour cent de l'étape en cours
    std::vector<std::string> notes;
    std::string erreur;
    std::string titre()const{return version.build?"Version "+version.texte():"Mise à jour";}
    // `course` : une course est en pause, relancer la ferait perdre.
    std::string bouton(bool course=false)const{
        const std::string part=std::to_string(avance)+" %";
        switch(etape){
            case Etape::Recherche:return "Recherche…";
            case Etape::Disponible:return "Télécharger   ·   "+poids(octets);
            case Etape::Telechargement:return part+"   ·   Annuler";
            case Etape::Preparation:return "Vérification   ·   "+part;
            case Etape::Prete:return course?"Prête, après la course":"Relancer le jeu";
            case Etape::Relance:return "Relance du jeu…";
            case Etape::Echec:return "Réessayer";
            default:return "Rechercher";
        }
    }
    std::string conseil()const{
        switch(etape){
            case Etape::AJour:return "Vous avez la dernière version de BITUME.";
            case Etape::Disponible:case Etape::Telechargement:return "Vous pouvez jouer pendant le téléchargement.";
            case Etape::Preparation:return "Le jeu contrôle le paquet avant de l’installer.";
            case Etape::Prete:return "Le jeu se ferme puis se rouvre à jour. Vos réglages et vos records restent.";
            case Etape::Relance:return "La nouvelle version démarre, un instant.";
            case Etape::Installee:return "La nouvelle version est installée.";
            case Etape::Echec:return erreur;
            default:return "La recherche lit la liste des versions sur bitume.estrasse.fr et n’envoie rien d’autre.";
        }
    }
    // Annonce de l'accueil, vide quand il n'y a rien à dire.
    std::string annonce()const{
        switch(etape){
            case Etape::Disponible:return "Version "+version.texte()+" disponible";
            case Etape::Telechargement:case Etape::Preparation:return "Mise à jour   "+std::to_string(
                etape==Etape::Preparation?99:avance*99/100)+" %";
            case Etape::Prete:return "Version "+version.texte()+" prête";
            case Etape::Installee:return "Version "+version.texte()+" installée";
            case Etape::Echec:return version.build?"Mise à jour interrompue":"";
            default:return {};
        }
    }
};

class Miseur {
public:
    // Reçoit un bloc ; rend false pour interrompre la réception.
    using Puits=std::function<bool(const void*,size_t)>;
    // Reçoit la part faite, de 0 à 1 ; rend false pour interrompre.
    using Avance=std::function<bool(double)>;
    // Appelé sur le fil de travail. Les erreurs sont des std::runtime_error en
    // français, montrées telles quelles.
    struct Systeme {
        virtual ~Systeme()=default;
        // Lit `chemin` sur le site, sans redirection. Revient quand tout est
        // reçu ou quand `puits` l'arrête.
        virtual void recevoir(const std::string& chemin,uint64_t limite,const Puits& puits)=0;
        // Coupe une réception en cours, depuis un autre fil, si le site se tait.
        virtual void interrompre()noexcept{}
        // Dossier de travail neuf, sur le même volume que le jeu.
        virtual fs::path atelier()=0;
        // Extrait et contrôle le paquet. Le jeu installé reste intact.
        virtual void preparer(const Archive&,const fs::path& paquet,const Avance&)=0;
        virtual void nettoyer()noexcept=0;
    };
    Miseur(std::string plateforme,Version installee,std::shared_ptr<Systeme> systeme):c(std::make_shared<Commun>()){
        c->plateforme=std::move(plateforme);c->installee=installee;c->systeme=std::move(systeme);
    }
    Miseur(const Miseur&)=delete;
    ~Miseur(){
        // Quitter n'attend pas un serveur muet : l'état partagé survit au fil.
        annuler();
        for(int i=0;i<150&&c->actif;++i)std::this_thread::sleep_for(std::chrono::milliseconds(10));
    }
    Suivi suivi()const{std::lock_guard g(c->verrou);return c->suivi;}
    unsigned revision()const{return c->revision;}
    const Version& installee()const{return c->installee;}
    // `discrete` : recherche du lancement, un site injoignable ne se dit pas.
    void chercher(bool discrete=false){
        travailler(Etape::Recherche,[discrete](Commun& c){
            try{lireListe(c);}
            catch(const std::exception&){
                if(!discrete)throw;
                c.changer([](Suivi& s){s.etape=Etape::Repos;});
            }
        });
    }
    void telecharger(){if(connue())travailler(Etape::Telechargement,[](Commun& c){prendre(c);});}
    // Après un échec, relire d'abord la liste : une version plus récente a pu
    // remplacer celle qui manque.
    void reessayer(){
        travailler(Etape::Recherche,[suite=connue()](Commun& c){
            lireListe(c);
            if(!suite||!c.archive||c.arret)return;
            c.changer([](Suivi& s){s.etape=Etape::Telechargement;});
            prendre(c);
        });
    }
    void annuler(){c->arret=true;c->systeme->interrompre();}
    // Ce que fait le bouton. Rend true quand l'application doit se relancer.
    bool agir(bool course=false){
        switch(suivi().etape){
            case Etape::Recherche:case Etape::Preparation:case Etape::Relance:return false;
            case Etape::Telechargement:annuler();return false;
            case Etape::Disponible:telecharger();return false;
            case Etape::Echec:reessayer();return false;
            case Etape::Prete:
                if(course)return false;
                c->changer([](Suivi& s){s.etape=Etape::Relance;});
                return true;
            default:chercher();return false;
        }
    }
    void echouer(const std::string& cause){
        c->changer([&](Suivi& s){s.etape=Etape::Echec;s.erreur=cause;});
    }
    void annoncerInstallation(){
        c->changer([&](Suivi& s){s.etape=Etape::Installee;s.version=c->installee;});
    }
private:
    struct Commun {
        std::mutex verrou;
        Suivi suivi;
        std::optional<Archive> archive;
        std::string plateforme;
        Version installee;
        std::shared_ptr<Systeme> systeme;
        std::atomic<bool> arret{false},actif{false};
        std::atomic<unsigned> revision{0};
        Etape etape(){std::lock_guard g(verrou);return suivi.etape;}
        template<class F> void changer(F f){
            {std::lock_guard g(verrou);f(suivi);}
            ++revision;
        }
        void avancer(double part){
            const int n=std::clamp(int(part*100),0,100);
            bool nouveau=false;
            {std::lock_guard g(verrou);nouveau=suivi.avance!=n;suivi.avance=n;}
            if(nouveau)++revision;
        }
    };
    std::shared_ptr<Commun> c;
    static void lireListe(Commun& c){
        std::string texte;
        c.systeme->recevoir("/versions.txt",65536,[&](const void* p,size_t n){
            texte.append(static_cast<const char*>(p),n);
            return !c.arret&&texte.size()<=65536;
        });
        auto lu=lire(texte);
        if(!lu.liste)throw std::runtime_error(lu.erreur);
        auto a=choisir(*lu.liste,c.plateforme,c.installee);
        c.changer([&](Suivi& s){
            c.archive=a?std::optional(*a):std::nullopt;
            s.etape=a?Etape::Disponible:Etape::AJour;
            if(a){s.version=a->version;s.octets=a->octets;s.notes=lu.liste->notes;}
        });
    }
    static void prendre(Commun& c){
        const Archive a=*c.archive;
        const auto paquet=c.systeme->atelier()/"paquet.zip";
        // Le paquet, son contenu et une marge : le jeu en place ne bouge qu'à la fin.
        std::error_code ec;
        const auto place=fs::space(paquet.parent_path(),ec);
        const uint64_t besoin=4*a.octets+50000000;
        if(!ec&&place.available<besoin)
            throw std::runtime_error("Place insuffisante sur le disque : il faut "+poids(besoin)+" libres.");
        std::ofstream f(paquet,std::ios::binary|std::ios::trunc);
        if(!f)throw std::runtime_error("Écriture impossible dans le dossier du jeu.");
        Sha256 h;uint64_t recus=0;
        c.systeme->recevoir("/versions/"+a.fichier,a.octets,[&](const void* p,size_t n){
            recus+=n;
            if(c.arret||recus>a.octets)return false;
            h.ajouter(p,n);
            f.write(static_cast<const char*>(p),std::streamsize(n));
            c.avancer(double(recus)/double(a.octets));
            return bool(f);
        });
        f.close();
        if(c.arret)return;
        if(!f)throw std::runtime_error("Écriture impossible : disque plein ou protégé.");
        if(recus!=a.octets||h.finir()!=a.empreinte)
            throw std::runtime_error("Téléchargement incomplet ou abîmé. Réessayez.");
        c.changer([](Suivi& s){s.etape=Etape::Preparation;s.avance=0;});
        c.systeme->preparer(a,paquet,[&](double part){c.avancer(part);return !c.arret;});
        if(!c.arret)c.changer([](Suivi& s){s.etape=Etape::Prete;});
    }
    bool connue()const{std::lock_guard g(c->verrou);return c->archive.has_value();}
    template<class F> void travailler(Etape etape,F f){
        if(c->actif.exchange(true))return; // un seul travail à la fois
        c->arret=false;
        c->changer([&](Suivi& s){
            s.etape=etape;s.avance=0;s.erreur.clear();
            if(etape==Etape::Recherche){c->archive.reset();s.version={};s.octets=0;s.notes.clear();}
        });
        std::thread([c=c,f]{
            std::string cause;
            try{f(*c);}
            catch(const std::exception& e){cause=e.what();}
            const bool annule=c->arret&&c->etape()!=Etape::Prete;
            if(annule||!cause.empty())c->systeme->nettoyer();
            // Le bouton répond dès que l'étape se voit : libérer en même temps.
            c->changer([&](Suivi& s){
                if(annule)s.etape=c->archive?Etape::Disponible:Etape::Repos;
                else if(!cause.empty()){s.etape=Etape::Echec;s.erreur=cause;}
                c->actif=false;
            });
        }).detach();
    }
};
}
