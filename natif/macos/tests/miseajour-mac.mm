// Mise à jour sous macOS, sur un site d'essai local et une fausse application
// signée : réception, contrôles du paquet, échange et retour. Ni réseau
// extérieur, ni lancement, ni accès au jeu installé.
#include "MiseAJourMac.hpp"
#include "ServeurEssai.hpp"
#include <cstdio>

using namespace bitume::maj;
static int echecs=0;
static void verifier(bool ok,const std::string& nom){
    if(ok)return;
    std::fprintf(stderr,"ÉCHEC : %s\n",nom.c_str());++echecs;
}
static void lancer(const std::string& commande){
    if(std::system(commande.c_str()))throw std::runtime_error("Commande impossible : "+commande);
}
static std::string lire(const fs::path& p){
    std::ifstream f(p,std::ios::binary);
    return {std::istreambuf_iterator<char>(f),std::istreambuf_iterator<char>()};
}
// Application minimale : un programme qui rend la main, son Info.plist, sa signature.
static void fabriquer(const fs::path& app,const char* version,const char* build,const char* identite="fr.estrasse.bitume",
                      const char* minimum="15.0",bool signer=true){
    fs::create_directories(app/"Contents/MacOS");
    fs::copy_file("/usr/bin/true",app/"Contents/MacOS/BITUME",fs::copy_options::overwrite_existing);
    [@{@"CFBundleExecutable":@"BITUME",@"CFBundleIdentifier":@(identite),@"CFBundlePackageType":@"APPL",
       @"CFBundleVersion":@(build),@"CFBundleShortVersionString":@(version),@"LSMinimumSystemVersion":@(minimum)}
        writeToURL:[lien(app) URLByAppendingPathComponent:@"Contents/Info.plist"] error:nil];
    if(signer)lancer("codesign --force --sign - --timestamp=none '"+app.native()+"' 2>/dev/null");
}
static std::string emballer(const fs::path& app,const fs::path& zip){
    fs::remove(zip);
    lancer("ditto -c -k --norsrc --keepParent '"+app.native()+"' '"+zip.native()+"'");
    return lire(zip);
}
static bool attendre(const Miseur& m,Etape e,const std::string& nom){
    for(int i=0;i<20000;++i){
        if(m.suivi().etape==e){std::this_thread::sleep_for(std::chrono::milliseconds(60));return true;}
        std::this_thread::sleep_for(std::chrono::milliseconds(1));
    }
    std::fprintf(stderr,"%s : étape %d au lieu de %d, %s\n",nom.c_str(),int(m.suivi().etape),int(e),m.suivi().erreur.c_str());
    ++echecs;return false;
}

int main(){
    const auto banc=fs::canonical(fs::temp_directory_path())/("bitume-essai-maj-"+std::to_string(getpid()));
    fs::create_directories(banc);
    try{
        const auto jeu=banc/"BITUME.app";
        fabriquer(jeu,"0.2.15","18");
        const auto avant=lire(jeu/"Contents/Info.plist");
        ServeurEssai site;
        auto publier=[&](const std::string& zip){
            Sha256 h;h.ajouter(zip.data(),zip.size());
            site.repondre("/versions.txt",{"BITUME versions 1\nmacos 0.2.16 19 A.zip "+std::to_string(zip.size())+" "+hexa(h.finir())+"\n- Nouveau\n"});
            site.repondre("/versions/A.zip",{zip});
        };
        auto paquet=[&](const char* version,const char* build,const char* identite="fr.estrasse.bitume",const char* minimum="15.0",bool abimer=false){
            const auto app=banc/"paquet"/"BITUME.app";
            fs::remove_all(app);fabriquer(app,version,build,identite,minimum);
            if(abimer)std::ofstream(app/"Contents/MacOS/BITUME",std::ios::app)<<"x";
            return emballer(app,banc/"A.zip");
        };
        const auto bon=paquet("0.2.16","19");
        publier(bon);
        auto s=std::make_shared<SystemeMac>(jeu,site.origine().c_str());
        const Version installee{{0,2,15},18};
        {
            Miseur m("macos",installee,s);
            m.chercher();attendre(m,Etape::Disponible,"recherche");
            m.agir();attendre(m,Etape::Prete,"paquet prêt");
            verifier(versionDe(s->neuve())==Version{{0,2,16},19}&&versionDe(jeu)==installee,"jeu intact avant l'échange");
            verifier(s->echanger()&&versionDe(jeu)==Version{{0,2,16},19}&&versionDe(s->neuve())==installee,"échange");
            verifier(s->echanger()&&versionDe(jeu)==installee&&lire(jeu/"Contents/Info.plist")==avant,"retour");
            signaler(s->signal());verifier(fs::exists(s->signal()),"signal de la nouvelle version");
            const auto travail=s->neuve().parent_path().parent_path();
            s->nettoyer();verifier(!fs::exists(travail),"dossier de travail effacé");
            for(const auto& d:site.demandes())
                verifier(d.find("Cookie")==d.npos&&d.find("Referer")==d.npos&&d.starts_with("GET /versions"),"demande sobre");
        }
        auto refuse=[&](const std::string& nom,const std::string& cause){
            Miseur m("macos",installee,s);
            m.chercher();if(!attendre(m,Etape::Disponible,nom))return;
            m.agir();attendre(m,Etape::Echec,nom);
            verifier(m.suivi().erreur.find(cause)!=std::string::npos,nom+" : "+m.suivi().erreur);
            verifier(versionDe(jeu)==installee&&lire(jeu/"Contents/Info.plist")==avant,nom+" : jeu intact");
        };
        publier(paquet("0.2.16","20"));refuse("autre version","version annoncée");
        publier(paquet("0.2.16","19","fr.exemple.autre"));refuse("autre application","version annoncée");
        publier(paquet("0.2.16","19","fr.estrasse.bitume","99.0"));refuse("macOS trop ancien","macOS 99.0");
        publier(paquet("0.2.16","19","fr.estrasse.bitume","15.0",true));refuse("signature rompue","signature");
        publier("ceci n'est pas un zip");refuse("paquet illisible","Extraction");
        publier(bon);
        site.repondre("/versions/A.zip",{bon.substr(0,bon.size()/2),200,"",bon.size()});refuse("connexion coupée","Connexion interrompue");
        site.repondre("/versions/A.zip",{bon+"x"});refuse("fichier plus long","plus longue");
        site.repondre("/versions/A.zip",{"",302,"Location: /ailleurs.zip\r\n"});
        site.repondre("/ailleurs.zip",{bon});refuse("redirection","réponse 302");
        site.repondre("/versions/A.zip",{"",404});refuse("fichier absent","réponse 404");
        for(const auto& d:site.demandes())verifier(d.find("/ailleurs")==d.npos,"redirection suivie");
        {
            // Le serveur envoie la moitié du paquet puis se tait : annuler répond.
            site.repondre("/versions/A.zip",{bon.substr(0,bon.size()/2),200,"",bon.size(),0,20000});
            Miseur m("macos",installee,s);
            m.chercher();attendre(m,Etape::Disponible,"recherche avant silence");
            m.agir();std::this_thread::sleep_for(std::chrono::milliseconds(400));
            const auto debut=std::chrono::steady_clock::now();
            m.agir();attendre(m,Etape::Disponible,"annulation devant un serveur muet");
            verifier(std::chrono::steady_clock::now()-debut<std::chrono::seconds(2),"annulation rapide");
        }
        {
            fs::permissions(banc,fs::perms::owner_read|fs::perms::owner_exec);
            publier(bon);refuse("dossier protégé","protégé en écriture");
            fs::permissions(banc,fs::perms::owner_all);
        }
        auto deplace=std::make_shared<SystemeMac>("/private/var/folders/x/AppTranslocation/y/d/BITUME.app",site.origine().c_str());
        try{deplace->atelier();verifier(false,"copie en lecture seule de macOS");}
        catch(const std::exception& e){verifier(std::string(e.what()).find("Applications")!=std::string::npos,e.what());}
    }catch(const std::exception& e){std::fprintf(stderr,"%s\n",e.what());++echecs;}
    std::error_code ec;
    fs::permissions(banc,fs::perms::owner_all,ec);fs::remove_all(banc,ec);
    if(echecs)return 1;
    std::puts("Mise à jour macOS OK : réception, signature, échange et retour, refus et annulation");
    return 0;
}
