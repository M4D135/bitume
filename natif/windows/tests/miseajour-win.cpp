// Essai Windows de la mise à jour : WinHTTP sur 127.0.0.1, extraction, refus,
// annulation devant un serveur muet et reprise après arrêt de Remplacement::poser.
#include "ServeurEssai.hpp"
#include "MiseAJourWin.hpp"
#include <array>
#include <chrono>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <iterator>
#include <memory>
#include <string>
#include <string_view>
#include <thread>
#include <vector>

using namespace bitume::maj;
namespace fs=std::filesystem;

static int echecs=0;
static void verifier(bool ok,const std::string& nom){
    if(ok)return;
    std::cerr<<"ÉCHEC : "<<nom<<"\n";
    ++echecs;
}

static void p16(std::vector<uint8_t>& v,uint16_t x){v.push_back(uint8_t(x));v.push_back(uint8_t(x>>8));}
static void p32(std::vector<uint8_t>& v,uint32_t x){p16(v,uint16_t(x));p16(v,uint16_t(x>>16));}
static void pch(std::vector<uint8_t>& v,const std::string& s){v.insert(v.end(),s.begin(),s.end());}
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
struct Piece {
    std::string nom;
    std::vector<uint8_t> donnees;
};
static std::string zip(const std::vector<Piece>& ps){
    std::vector<uint8_t> z;
    std::vector<uint32_t> offsets;
    for(const auto& p:ps){
        offsets.push_back(uint32_t(z.size()));
        p32(z,0x04034b50u);p16(z,20);p16(z,0);p16(z,0);p16(z,0);p16(z,0);
        p32(z,crc32(p.donnees));p32(z,uint32_t(p.donnees.size()));p32(z,uint32_t(p.donnees.size()));
        p16(z,uint16_t(p.nom.size()));p16(z,0);pch(z,p.nom);
        z.insert(z.end(),p.donnees.begin(),p.donnees.end());
    }
    const size_t debutCD=z.size();
    for(size_t i=0;i<ps.size();++i){
        const auto& p=ps[i];
        p32(z,0x02014b50u);p16(z,0);p16(z,20);p16(z,0);p16(z,0);p16(z,0);p16(z,0);
        p32(z,crc32(p.donnees));p32(z,uint32_t(p.donnees.size()));p32(z,uint32_t(p.donnees.size()));
        p16(z,uint16_t(p.nom.size()));p16(z,0);p16(z,0);p16(z,0);p16(z,0);
        p32(z,0);p32(z,offsets[i]);pch(z,p.nom);
    }
    const uint32_t tailleCD=uint32_t(z.size()-debutCD);
    p32(z,0x06054b50u);p16(z,0);p16(z,0);p16(z,uint16_t(ps.size()));p16(z,uint16_t(ps.size()));
    p32(z,tailleCD);p32(z,uint32_t(debutCD));p16(z,0);
    return std::string(reinterpret_cast<const char*>(z.data()),z.size());
}
static std::vector<uint8_t> octets(std::string_view s){
    return std::vector<uint8_t>(s.begin(),s.end());
}
static std::string empreinte(const std::string& s){
    Sha256 h;h.ajouter(s.data(),s.size());return hexa(h.finir());
}
static void ecrire(const fs::path& p,std::string_view contenu){
    fs::create_directories(p.parent_path());
    std::ofstream f(p,std::ios::binary|std::ios::trunc);
    f.write(contenu.data(),std::streamsize(contenu.size()));
}
static std::string lireFichier(const fs::path& p){
    std::ifstream f(p,std::ios::binary);
    return {std::istreambuf_iterator<char>(f),std::istreambuf_iterator<char>()};
}
struct Temporaire {
    fs::path chemin;
    explicit Temporaire(const std::string& nom){
        const auto t=std::chrono::steady_clock::now().time_since_epoch().count();
        chemin=fs::temp_directory_path()/("bitume-maj-"+nom+"-"+std::to_string(GetCurrentProcessId())+"-"+std::to_string(t));
        fs::create_directories(chemin);
    }
    ~Temporaire(){
        std::error_code ec;
        fs::remove_all(chemin,ec);
    }
};
template<class F> static bool attendre(F condition,int ms=10000){
    const auto fin=std::chrono::steady_clock::now()+std::chrono::milliseconds(ms);
    while(std::chrono::steady_clock::now()<fin){
        if(condition())return true;
        std::this_thread::sleep_for(std::chrono::milliseconds(10));
    }
    return condition();
}
static std::string listeVersions(const std::string& fichier,size_t taille,const std::string& sha,
                                 const std::string& numero="0.2.15",const std::string& build="12"){
    return "BITUME versions 1\nwindows "+numero+" "+build+" "+fichier+" "+std::to_string(taille)+" "+sha+
           "\n- Correction du rendu\n- Nouvelle piste\n";
}
static std::string paquetValide(const std::string& marque="BITUME Windows x64 0.2.15 (12)",bool avecCso=true){
    std::vector<Piece> ps;
    ps.push_back({"BITUME/BITUME.exe",octets("MZ..."+marque+"...fin")});
    if(avecCso)ps.push_back({"BITUME/CSO/piste.cso",octets("shader-neuf")});
    ps.push_back({"BITUME/Ressources/pistes.bin",octets("ressource-neuve")});
    return zip(ps);
}

// Lance le programme d'essai à la place du jeu : 0 s'il doit laisser la place,
// 1 s'il continue, 2 s'il continue avec une erreur à montrer.
static int reprise(const fs::path& jeu){
    const auto proc=demarrer(jeu/"BITUME.exe",L"--essai-reprendre");
    DWORD code=99;
    if(proc&&WaitForSingleObject(proc.h,15000)==WAIT_OBJECT_0)GetExitCodeProcess(proc.h,&code);
    return int(code);
}

static void testerReseauEtExtraction(){
    ServeurEssai serveur;
    _putenv_s("BITUME_VERSIONS",serveur.origine().c_str());
    Temporaire tmp("reseau");
    const fs::path jeu=tmp.chemin/"jeu";
    ecrire(jeu/"BITUME.exe","ancien-exe");
    ecrire(jeu/"CSO"/"piste.cso","ancien-cso");
    ecrire(jeu/"Ressources"/"pistes.bin","ancienne-ressource");

    {
        auto sys=std::make_shared<SystemeWindows>(jeu);
        verifier(sys->plateforme()=="windows","plateforme standard");
        ecrire(jeu/"Ressources"/"node.exe","node");
        verifier(sys->plateforme()=="windows-autonome","plateforme autonome");
        fs::remove(jeu/"Ressources"/"node.exe");
    }

    const Version courante{{0,2,14},11};
    // 1. Recherche, téléchargement et extraction nominaux.
    {
        const std::string paquet=paquetValide();
        const std::string nom="BITUME-Windows-x64-0.2.15-12.zip";
        serveur.repondre("/versions.txt",{listeVersions(nom,paquet.size(),empreinte(paquet))});
        serveur.repondre("/versions/"+nom,{paquet});
        auto sys=std::make_shared<SystemeWindows>(jeu);
        Miseur miseur(sys->plateforme(),courante,sys);
        miseur.chercher();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Disponible;}),"recherche nominale");
        const auto s0=miseur.suivi();
        verifier(s0.version.texte()=="0.2.15"&&s0.version.build==12&&s0.notes.size()==2,"suivi recherche");
        miseur.telecharger();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Prete;}),"téléchargement et extraction");
        verifier(fs::exists(jeu/".maj"/"neuf"/"BITUME.exe"),"BITUME.exe extrait");
        verifier(lireFichier(jeu/".maj"/"neuf"/"CSO"/"piste.cso")=="shader-neuf","CSO extrait");
        verifier(lireFichier(jeu/".maj"/"neuf"/"Ressources"/"pistes.bin")=="ressource-neuve","Ressources extraites");
        verifier(!fs::exists(jeu/".maj"/"paquet.zip"),"paquet.zip supprimé après extraction");
        verifier(lireFichier(jeu/"CSO"/"piste.cso")=="ancien-cso","jeu installé intact");
    }
    verifier(!fs::exists(jeu/".maj"),"nettoyage de .maj à la destruction");

    // 2. Refus : empreinte incorrecte.
    {
        const std::string paquet=paquetValide();
        const std::string nom="empreinte.zip";
        std::string fauxSha=empreinte(paquet);
        fauxSha[0]=fauxSha[0]=='0'?'1':'0';
        serveur.repondre("/versions.txt",{listeVersions(nom,paquet.size(),fauxSha)});
        serveur.repondre("/versions/"+nom,{paquet});
        auto sys=std::make_shared<SystemeWindows>(jeu);
        Miseur miseur(sys->plateforme(),courante,sys);
        miseur.chercher();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Disponible;}),"recherche avant mauvaise empreinte");
        miseur.telecharger();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Echec;}),"refus empreinte");
        verifier(!fs::exists(jeu/".maj"),"nettoyage après mauvaise empreinte");
    }

    // 3. Refus : 404.
    {
        const std::string nom="absent.zip";
        serveur.repondre("/versions.txt",{listeVersions(nom,100,empreinte("x"))});
        auto sys=std::make_shared<SystemeWindows>(jeu);
        Miseur miseur(sys->plateforme(),courante,sys);
        miseur.chercher();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Disponible;}),"recherche avant 404");
        miseur.telecharger();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Echec;}),"refus 404");
        verifier(miseur.suivi().erreur.find("404")!=std::string::npos,"message 404");
    }

    // 4. Refus : redirection 302.
    {
        const std::string nom="redir.zip";
        serveur.repondre("/versions.txt",{listeVersions(nom,100,empreinte("x"))});
        serveur.repondre("/versions/"+nom,{"",302,"Location: /versions/autre.zip\r\n"});
        auto sys=std::make_shared<SystemeWindows>(jeu);
        Miseur miseur(sys->plateforme(),courante,sys);
        miseur.chercher();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Disponible;}),"recherche avant 302");
        miseur.telecharger();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Echec;}),"refus 302");
        verifier(miseur.suivi().erreur.find("302")!=std::string::npos,"message 302");
    }

    // 5. Refus : connexion coupée.
    {
        const std::string paquet=paquetValide();
        const std::string nom="coupe.zip";
        serveur.repondre("/versions.txt",{listeVersions(nom,paquet.size(),empreinte(paquet))});
        serveur.repondre("/versions/"+nom,{paquet.substr(0,paquet.size()/2),200,"",paquet.size()});
        auto sys=std::make_shared<SystemeWindows>(jeu);
        Miseur miseur(sys->plateforme(),courante,sys);
        miseur.chercher();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Disponible;}),"recherche avant coupure");
        miseur.telecharger();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Echec;}),"refus connexion coupée");
    }

    // 6. Refus : mauvais numéro de version dans BITUME.exe.
    {
        const std::string paquet=paquetValide("BITUME Windows x64 0.2.14 (11)");
        const std::string nom="mauvaise-version.zip";
        serveur.repondre("/versions.txt",{listeVersions(nom,paquet.size(),empreinte(paquet))});
        serveur.repondre("/versions/"+nom,{paquet});
        auto sys=std::make_shared<SystemeWindows>(jeu);
        Miseur miseur(sys->plateforme(),courante,sys);
        miseur.chercher();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Disponible;}),"recherche avant mauvaise version");
        miseur.telecharger();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Echec;}),"refus mauvaise version");
        verifier(miseur.suivi().erreur.find("version")!=std::string::npos,"message mauvaise version");
    }

    // 7. Refus : paquet sans CSO.
    {
        const std::string paquet=paquetValide("BITUME Windows x64 0.2.15 (12)",false);
        const std::string nom="sans-cso.zip";
        serveur.repondre("/versions.txt",{listeVersions(nom,paquet.size(),empreinte(paquet))});
        serveur.repondre("/versions/"+nom,{paquet});
        auto sys=std::make_shared<SystemeWindows>(jeu);
        Miseur miseur(sys->plateforme(),courante,sys);
        miseur.chercher();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Disponible;}),"recherche avant paquet sans CSO");
        miseur.telecharger();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Echec;}),"refus paquet sans CSO");
        verifier(miseur.suivi().erreur.find("CSO")!=std::string::npos,"message CSO absent");
    }

    // 8. Annulation devant un serveur muet.
    {
        const std::string nom="muet.zip";
        const size_t tailleAnnoncee=1<<20;
        serveur.repondre("/versions.txt",{listeVersions(nom,tailleAnnoncee,empreinte("x"))});
        serveur.repondre("/versions/"+nom,{std::string(200000,'a'),200,"",tailleAnnoncee,0,20000});
        auto sys=std::make_shared<SystemeWindows>(jeu);
        Miseur miseur(sys->plateforme(),courante,sys);
        miseur.chercher();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Disponible;}),"recherche avant serveur muet");
        miseur.telecharger();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Telechargement&&miseur.suivi().avance>0;}),"début téléchargement muet");
        miseur.annuler();
        verifier(attendre([&]{return miseur.suivi().etape==Etape::Disponible;},2000),"annulation serveur muet");
        verifier(attendre([&]{return !fs::exists(jeu/".maj");},500),"nettoyage après annulation");
    }

    // 9. Deux fenêtres du jeu : la seconde laisse le travail de la première.
    {
        auto premiere=std::make_shared<SystemeWindows>(jeu);
        ecrire(premiere->atelier()/"neuf"/"temoin","présent");
        {
            auto seconde=std::make_shared<SystemeWindows>(jeu);
            std::string cause;
            try{seconde->atelier();}catch(const std::exception& e){cause=e.what();}
            verifier(cause.find("autre fenêtre")!=std::string::npos,"seconde fenêtre refusée");
        }
        fs::copy_file(programme(),jeu/"BITUME.exe",fs::copy_options::overwrite_existing);
        verifier(reprise(jeu)==1,"le jeu se lance pendant un téléchargement");
        {
            const auto installation=verrouiller(jeu/".maj"/"verrou");
            verifier(reprise(jeu)==0,"le jeu cède la place à une installation");
        }
        verifier(lireFichier(jeu/".maj"/"neuf"/"temoin")=="présent","travail de la première fenêtre intact");
    }
    verifier(!fs::exists(jeu/".maj"),"dossier de travail effacé avec la première fenêtre");

    // 10. Une installation refusée se dit au lancement suivant, une seule fois.
    ecrire(jeu/".maj"/"erreur.txt","Accès refusé.");
    verifier(reprise(jeu)==2&&!fs::exists(jeu/".maj"),"cause de l'échec rendue, dossier effacé");
    verifier(reprise(jeu)==1,"lancement ordinaire");

    _putenv_s("BITUME_VERSIONS","");
}

static void testerReprise(){
    Temporaire tmp("reprise");
    const fs::path jeu=tmp.chemin/"jeu",atelier=jeu/".maj",neuf=atelier/"neuf";
    fs::create_directories(jeu/"CSO");
    fs::create_directories(jeu/"Ressources");
    ecrire(jeu/"CSO"/"piste.cso","ancien-cso");
    ecrire(jeu/"Ressources"/"pistes.bin","ancienne-ressource");
    fs::copy_file(programme(),jeu/"BITUME.exe");

    ecrire(neuf/"CSO"/"piste.cso","neuf-cso");
    ecrire(neuf/"Ressources"/"pistes.bin","neuve-ressource");
    ecrire(neuf/"BITUME.exe","neuf-exe");

    // Arrêt brutal au milieu de Remplacement::poser (après CSO, avant Ressources et BITUME.exe).
    struct Arret {};
    int appels=0;
    Remplacement r(jeu,atelier,[&](const fs::path& a,const fs::path& b,std::error_code& ec){
        if(++appels==3)throw Arret{};
        fs::rename(a,b,ec);
    });
    bool coupe=false;
    try{r.poser(nullptr,"BITUME.exe");}
    catch(Arret){coupe=true;}
    verifier(coupe&&r.interrompu()&&!r.complet(),"arrêt au milieu de Remplacement::poser");
    verifier(lireFichier(jeu/"CSO"/"piste.cso")=="neuf-cso","CSO posé avant coupure");

    _putenv_s("BITUME_ESSAI_RELANCE","1");
    verifier(reprise(jeu)==0,"reprendre rend false sans erreur");
    verifier(attendre([&]{return fs::exists(jeu/"relance.ok");},5000),"ancien BITUME.exe relancé après reprise");
    _putenv_s("BITUME_ESSAI_RELANCE","");

    verifier(lireFichier(jeu/"CSO"/"piste.cso")=="ancien-cso","CSO remis en place par reprendre");
    verifier(lireFichier(jeu/"Ressources"/"pistes.bin")=="ancienne-ressource","Ressources intactes après reprendre");
    verifier(!fs::exists(atelier/"journal.txt")&&!fs::exists(atelier/"ancien"),"journal et ancien nettoyés");
}

int main(int argc,char** argv){
    if(argc==2&&std::string_view(argv[1])=="--essai-reprendre"){
        std::string erreur;
        const bool continuer=reprendre(erreur);
        return !continuer?0:erreur.empty()?1:2;
    }
    if(const char* relance=std::getenv("BITUME_ESSAI_RELANCE");relance&&std::string_view(relance)=="1"){
        ecrire(programme().parent_path()/"relance.ok","ok");
        return 0;
    }
    testerReseauEtExtraction();
    testerReprise();
    if(echecs)return 1;
    std::cout<<"Mise à jour Windows OK : recherche, téléchargement, extraction, refus, annulation et reprise\n";
    return 0;
}
