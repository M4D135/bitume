// Partie commune de la mise à jour : liste des versions, empreinte, choix de
// l'archive et suivi d'un téléchargement, avec un système joué par l'essai.
#include "MiseAJour.hpp"
#include <cstdio>
#include <map>
#include <random>

using namespace bitume::maj;
static int echecs=0;
static void verifier(bool ok,const std::string& nom){
    if(ok)return;
    std::fprintf(stderr,"ÉCHEC : %s\n",nom.c_str());++echecs;
}
static std::string empreinte(const std::string& s,size_t pas=0){
    Sha256 h;
    if(!pas)h.ajouter(s.data(),s.size());
    else for(size_t i=0;i<s.size();i+=pas)h.ajouter(s.data()+i,std::min(pas,s.size()-i));
    return hexa(h.finir());
}
static const std::string cle="0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
static const std::string nominale="BITUME versions 1\n"
    "macos 0.2.15 18 BITUME-macOS-Metal-0.2.15-18.zip 51234567 "+cle+"\n"
    "windows 0.2.15 12 BITUME-Windows-x64-0.2.15-12.zip 41234567 "+cle+"\n"
    "windows-autonome 0.2.15 12 BITUME-Windows-x64-0.2.15-12-autonome.zip 71234567 "+cle+"\n"
    "- Gouttes de pluie transparentes\n- Geste de la main plus naturel\n";
static std::string ligne(const std::string& suite){return "BITUME versions 1\nmacos "+suite+"\n";}
static bool acceptee(const std::string& suite){return lire(ligne(suite)).liste.has_value();}

static void texte(){
    verifier(empreinte("")=="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855","SHA-256 vide");
    verifier(empreinte("abc")=="ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad","SHA-256 abc");
    const std::string million(1000000,'a'),attendue="cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0";
    for(size_t pas:{0,1,7,63,64,65,1000})verifier(empreinte(million,pas)==attendue,"SHA-256 par blocs de "+std::to_string(pas));

    for(auto v:{"0.2.15","0.0.0","65535.65535.65535"})verifier(lireVersion(v,"1").has_value(),std::string("version ")+v);
    for(auto v:{"","0.2","0.2.","0.2.3.4","0.02.15","00.2.15","65536.0.0","-1.2.3","0.2.a","0.2.15 ","0..2"})
        verifier(!lireVersion(v,"1"),std::string("version refusée ")+v);
    for(auto b:{"0","01","","1000001","x","4294967297"})verifier(!lireVersion("0.2.15",b),std::string("build refusé ")+b);
    verifier(*lireVersion("0.2.9","50")<*lireVersion("0.2.10","1")&&*lireVersion("0.2.10","1")<*lireVersion("0.2.10","2"),"ordre");

    verifier(poids(820000)=="820 Ko"&&poids(49400000)=="49 Mo"&&poids(1240000000)=="1,2 Go"&&poids(12)=="12 o","poids");

    const auto lu=lire(nominale);
    verifier(lu.liste&&lu.erreur.empty()&&lu.liste->archives.size()==3&&lu.liste->notes.size()==2,"liste nominale");
    if(lu.liste){
        const auto& a=lu.liste->archives[0];
        verifier(a.plateforme=="macos"&&a.version.texte()=="0.2.15"&&a.version.build==18&&a.octets==51234567&&
                 a.fichier=="BITUME-macOS-Metal-0.2.15-18.zip"&&hexa(a.empreinte)==cle,"champs de l'archive");
        auto build=[&](const char* p,unsigned n){auto r=choisir(*lu.liste,p,{{0,2,15},n});return r?r->version.build:0;};
        verifier(build("windows",11)==12&&!build("windows",12)&&!build("windows",13)&&!build("linux",1),"choix");
        verifier(choisir(*lu.liste,"windows",{{0,2,14},99})&&!choisir(*lu.liste,"windows",{{0,2,16},1}),"choix par numéro");
    }
    std::string crlf="\xef\xbb\xbf";
    for(char c:nominale){if(c=='\n')crlf+='\r';crlf+=c;}
    verifier(lire(crlf).liste&&lire(crlf).liste->notes.size()==2,"CRLF et BOM");
    verifier(lire(nominale.substr(0,nominale.size()-1)).liste.has_value(),"sans fin de ligne finale");
    verifier(lire("BITUME versions 1").liste.has_value(),"liste vide");
    verifier(lire("BITUME versions 1\n\n# note interne\nplan9 tout autre chose\n"+nominale.substr(18)).liste->archives.size()==3,
             "commentaires et plateforme inconnue");
    for(auto s:{"","\n","<html>","BITUME versions","BITUME versions 0","BITUME versions 1x","bitume versions 1"})
        verifier(lire(s).erreur=="Liste des versions illisible.",std::string("en-tête refusé ")+s);
    verifier(lire("BITUME versions 2\n").erreur.find("bitume.estrasse.fr")!=std::string::npos,"format futur");
    verifier(lire(nominale+"macos 0.2.16 19 A.zip 1 "+cle).erreur=="Liste des versions illisible, ligne 7.","doublon");
    verifier(acceptee("0.2.15 18   A.zip  1 "+cle),"espaces multiples");
    for(const std::string& s:{std::string("0.2.15 18 A.zip 1"),"0.2.15 18 A.zip 1 "+cle+" x","0.2.15 0 A.zip 1 "+cle,"0.2.15 18 A.zip 0 "+cle,
                "0.2.15 18 A.zip 2000000001 "+cle,"0.2.15 18 A.zip 01 "+cle,"0.2.15 18 A.zip 1 "+cle.substr(1),
                "0.2.15 18 A.zip 1 "+cle.substr(1)+"g"})verifier(!acceptee(s),"ligne refusée "+s);
    for(auto s:{".a.zip","-a.zip","a..b.zip","a.ZIP","a.tar","a/b.zip","a\\b.zip","é.zip","%2e.zip",".zip"})
        verifier(!acceptee(std::string("0.2.15 18 ")+s+" 1 "+cle),std::string("fichier refusé ")+s);
    for(auto s:{"Bonjour !"," macos 1"," - note","-note","MACOS 1"})
        verifier(!lire(std::string("BITUME versions 1\n")+s).liste,std::string("ligne refusée ")+s);
    verifier(!lire("BITUME versions 1\n# "+std::string(1023,'x')).liste,"ligne trop longue");
    verifier(!lire("BITUME versions 1\n"+std::string(66000,'\n')).liste,"texte trop long");
    verifier(!lire(std::string("BITUME versions 1\n\0",19)).liste,"octet nul");

    auto notes=[](const std::string& s){return lire("BITUME versions 1\n"+s).liste->notes;};
    std::string dix,longue="- ";
    for(int i=0;i<10;++i)dix+="- n\n";
    for(int i=0;i<200;++i)longue+="é";
    verifier(notes(dix).size()==8,"huit notes");
    verifier(notes(longue)[0].size()==2*160+3,"note coupée sur un caractère entier");
    verifier(notes("- bon\x01\x7f\xc2\x85jour")[0]=="bonjour","caractères de contrôle");
    for(auto s:{"- \xff","- a\xc3","- \xc0\xaf","- \xed\xa0\x80","- \xf4\x90\x80\x80","- \xe2\x82"})verifier(notes(s).empty(),"UTF-8 invalide");
    verifier(notes("- €😀")[0]=="€😀","caractères de trois et quatre octets");

    verifier(origine(nullptr)==std::string(site)&&origine("http://localhost:8791")=="http://localhost:8791","adresse d'essai");
    for(auto s:{"http://localhost:8791/x","http://localhost:","http://localhost:99999","http://autre:80","https://localhost:80",
                "http://localhost:80@autre"})verifier(origine(s)==std::string(site),std::string("adresse refusée ")+s);

    std::mt19937 hasard(123456);
    for(int i=0;i<20000;++i){
        auto s=nominale;
        for(unsigned k=hasard()%9+1;k;--k)s[hasard()%s.size()]=char(hasard());
        if(hasard()%3==0)s.erase(hasard()%s.size(),hasard()%40);
        const auto r=lire(s);
        verifier(r.liste.has_value()==r.erreur.empty(),"texte altéré");
    }
}

struct Faux : Miseur::Systeme {
    std::map<std::string,std::string> site;
    fs::path dossier;
    std::atomic<int> nettoyages{0};
    std::atomic<bool> bloquer{false},taire{false},coupe{false};
    bool muet=false,refuser=false;
    size_t bloc=1000;
    explicit Faux(fs::path d):dossier(std::move(d)){}
    void recevoir(const std::string& chemin,uint64_t,const Miseur::Puits& puits)override{
        if(muet||!site.contains(chemin))throw std::runtime_error("Site muet.");
        // Un site qui se tait : seule la coupure rend la main.
        while(taire)if(std::this_thread::sleep_for(std::chrono::milliseconds(1));coupe)throw std::runtime_error("Coupé.");
        const auto& s=site[chemin];
        for(size_t i=0;i<s.size();i+=bloc){
            if(!puits(s.data()+i,std::min(bloc,s.size()-i)))return;
            // Un serveur lent, tant que l'essai le demande.
            while(bloquer)if(std::this_thread::sleep_for(std::chrono::milliseconds(1));!puits("",0))return;
        }
    }
    void interrompre()noexcept override{coupe=true;}
    fs::path atelier()override{fs::remove_all(dossier);fs::create_directories(dossier);return dossier;}
    void preparer(const Archive&,const fs::path& paquet,const Miseur::Avance& avance)override{
        verifier(fs::file_size(paquet)==site["/versions/A.zip"].size(),"paquet écrit");
        if(!avance(.5))return;
        if(refuser)throw std::runtime_error("Paquet incomplet : CSO.");
        avance(1);
    }
    void nettoyer()noexcept override{std::error_code ec;fs::remove_all(dossier,ec);++nettoyages;}
};
static bool attendre(const Miseur& m,Etape e){
    for(int i=0;i<3000;++i){
        if(m.suivi().etape==e)return true;
        std::this_thread::sleep_for(std::chrono::milliseconds(1));
    }
    std::fprintf(stderr,"étape %d au lieu de %d : %s\n",int(m.suivi().etape),int(e),m.suivi().erreur.c_str());
    return false;
}
static void repos(){std::this_thread::sleep_for(std::chrono::milliseconds(20));}

static void deroulement(){
    const auto dossier=fs::temp_directory_path()/("bitume-essai-maj-"+std::to_string(std::random_device{}()));
    auto s=std::make_shared<Faux>(dossier);
    const std::string paquet(123456,'p');
    auto publier=[&](const std::string& corps,const std::string& hache){
        s->site["/versions.txt"]="BITUME versions 1\nmacos 0.2.16 19 A.zip "+std::to_string(corps.size())+" "+hache+"\n- Nouveau\n";
    };
    s->site["/versions/A.zip"]=paquet;
    publier(paquet,empreinte(paquet));
    const Version jeu{{0,2,15},18};
    {
        Miseur m("macos",jeu,s);
        verifier(m.suivi().etape==Etape::Repos&&m.suivi().annonce().empty()&&m.suivi().bouton()=="Rechercher","état de départ");
        m.chercher(true);
        verifier(attendre(m,Etape::Disponible),"version trouvée");repos();
        auto v=m.suivi();
        verifier(v.version.texte()=="0.2.16"&&v.octets==paquet.size()&&v.notes.size()==1&&
                 v.annonce()=="Version 0.2.16 disponible"&&v.titre()=="Version 0.2.16","annonce");
        const auto avant=m.revision();
        verifier(!m.agir()&&attendre(m,Etape::Prete),"paquet prêt");repos();
        verifier(m.revision()>avant+10&&!s->nettoyages,"avancement publié");
        verifier(!m.agir(true)&&m.suivi().etape==Etape::Prete&&m.suivi().bouton(true)!=m.suivi().bouton(),"pas de relance en course");
        verifier(m.agir()&&m.suivi().etape==Etape::Relance&&!m.agir(),"relance une seule fois");
        m.echouer("Accès refusé.");
        verifier(m.suivi().conseil()=="Accès refusé."&&!m.agir()&&attendre(m,Etape::Prete),"nouvel essai après un échec");
    }
    {
        Miseur m("macos",jeu,s);
        m.chercher();verifier(attendre(m,Etape::Disponible),"recherche");repos();
        s->bloquer=true;m.agir();
        verifier(attendre(m,Etape::Telechargement),"téléchargement");repos();
        m.chercher();verifier(m.suivi().etape==Etape::Telechargement,"un seul travail à la fois");
        const int avant=s->nettoyages;
        m.agir();verifier(attendre(m,Etape::Disponible),"annulation");
        for(int i=0;i<500&&s->nettoyages==avant;++i)repos();
        verifier(s->nettoyages==avant+1&&!fs::exists(dossier)&&m.suivi().erreur.empty(),"dossier de travail effacé");
        s->bloquer=false;
        s->coupe=false;s->taire=true;m.agir();
        verifier(attendre(m,Etape::Telechargement),"site muet");repos();
        m.agir();verifier(attendre(m,Etape::Disponible)&&m.suivi().erreur.empty(),"annulation devant un site muet");
        s->taire=false;
    }
    {
        // La version annoncée a disparu : une plus récente l'a remplacée.
        Miseur m("macos",jeu,s);
        m.chercher();verifier(attendre(m,Etape::Disponible),"recherche");repos();
        const auto liste=s->site["/versions.txt"];
        const auto archive=s->site.extract("/versions/A.zip");
        m.agir();verifier(attendre(m,Etape::Echec),"archive retirée du site");
        s->site["/versions/A.zip"]=paquet;
        s->site["/versions.txt"]="BITUME versions 1\nmacos 0.2.17 20 A.zip "+std::to_string(paquet.size())+" "+empreinte(paquet)+"\n- Suite\n";
        // Sans attendre : le bouton doit répondre dès que l'échec se voit.
        m.agir();verifier(attendre(m,Etape::Prete)&&m.suivi().version.texte()=="0.2.17","nouvel essai avec la version suivante");
        s->site["/versions.txt"]=liste;
    }
    auto echoue=[&](const std::string& nom,const std::string& cause){
        Miseur m("macos",jeu,s);
        m.chercher();verifier(attendre(m,Etape::Disponible),nom);repos();
        m.agir();verifier(attendre(m,Etape::Echec)&&m.suivi().erreur.find(cause)!=std::string::npos,nom);repos();
        verifier(!fs::exists(dossier),nom+" : dossier effacé");
    };
    publier(paquet,cle);echoue("empreinte fausse","abîmé");
    publier(paquet+"x",empreinte(paquet+"x"));echoue("archive courte","incomplet");
    publier(paquet.substr(1),empreinte(paquet.substr(1)));echoue("archive longue","incomplet");
    publier(paquet,empreinte(paquet));
    s->refuser=true;echoue("paquet refusé","CSO");s->refuser=false;
    {
        Miseur m("macos",jeu,s),n("macos",{{0,2,16},19},s),w("windows",jeu,s);
        n.chercher();verifier(attendre(n,Etape::AJour)&&n.suivi().annonce().empty(),"déjà à jour");
        w.chercher();verifier(attendre(w,Etape::AJour),"autre plateforme");
        s->muet=true;
        m.chercher(true);repos();verifier(attendre(m,Etape::Repos)&&m.suivi().erreur.empty(),"recherche discrète sans réseau");repos();
        m.chercher();verifier(attendre(m,Etape::Echec)&&m.suivi().conseil()=="Site muet."&&m.suivi().annonce().empty(),"recherche demandée sans réseau");
        repos();s->muet=false;
        s->site["/versions.txt"]="<html>panne</html>";
        m.agir();verifier(attendre(m,Etape::Echec)&&m.suivi().erreur=="Liste des versions illisible.","page d'erreur du site");
    }
    {
        // Quitter le jeu pendant un téléchargement bloqué.
        publier(paquet,empreinte(paquet));s->bloquer=false;
        auto m=std::make_unique<Miseur>("macos",jeu,s);
        m->chercher();verifier(attendre(*m,Etape::Disponible),"recherche");repos();
        s->bloquer=true;m->agir();attendre(*m,Etape::Telechargement);
        m.reset();repos();verifier(!fs::exists(dossier),"fermeture pendant le téléchargement");
    }
    Miseur m("macos",jeu,s);m.annoncerInstallation();
    verifier(m.suivi().annonce()=="Version 0.2.15 installée","première ouverture après la mise à jour");
    fs::remove_all(dossier);
}
int main(){
    texte();deroulement();
    if(echecs)return 1;
    std::puts("Mise à jour, partie commune OK : liste, empreinte, choix, avancement, annulation, échecs");
    return 0;
}
