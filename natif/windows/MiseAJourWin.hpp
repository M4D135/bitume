#pragma once
// Mise à jour du jeu sous Windows. Le site est lu par WinHTTP et le paquet
// extrait dans <jeu>\.maj\neuf, sans toucher au jeu installé. Le nouveau
// programme, lancé depuis ce dossier, attend ensuite que le jeu se ferme, met
// ses fichiers en place et démarre la nouvelle version. Si celle-ci ne montre
// aucune image, l'ancienne revient.
#include "MiseAJour.hpp"
#include "Archive.hpp"
#include "Remplacement.hpp"
#include <windows.h>
#include <winhttp.h>
#include <fstream>
#include <initializer_list>
#include <iterator>
#include <memory>
#include <mutex>
#include <string>
#include <vector>

namespace bitume::maj {
inline fs::path programme(){
    std::wstring nom(32768,0);
    nom.resize(GetModuleFileNameW(nullptr,nom.data(),DWORD(nom.size())));
    return nom;
}
struct Poignee {
    HANDLE h=nullptr;
    explicit Poignee(HANDLE h=nullptr):h(h==INVALID_HANDLE_VALUE?nullptr:h){}
    Poignee(Poignee&& p)noexcept:h(std::exchange(p.h,nullptr)){}
    Poignee& operator=(Poignee&& p)noexcept{std::swap(h,p.h);return *this;}
    ~Poignee(){if(h)CloseHandle(h);}
    explicit operator bool()const{return h;}
};
// Deux verrous gardent <jeu>\.maj : « atelier » pour la fenêtre du jeu qui
// télécharge, « verrou » pour le programme qui installe. Le fichier disparaît
// avec le programme qui le tient, même interrompu.
inline Poignee verrouiller(const fs::path& fichier){
    return Poignee(CreateFileW(fichier.c_str(),GENERIC_WRITE,0,nullptr,CREATE_ALWAYS,
                               FILE_ATTRIBUTE_HIDDEN|FILE_FLAG_DELETE_ON_CLOSE,nullptr));
}
// Vrai si un autre programme le tient.
inline bool pris(const fs::path& fichier,Poignee& verrou){
    verrou=verrouiller(fichier);
    return !verrou&&GetLastError()==ERROR_SHARING_VIOLATION;
}
// Lance un programme qui n'hérite que des poignées données : un fichier du jeu
// encore ouvert dans le nouveau processus empêcherait de le remplacer.
inline Poignee demarrer(const fs::path& exe,std::wstring arguments,std::vector<HANDLE> transmises={}){
    SIZE_T taille=0;
    InitializeProcThreadAttributeList(nullptr,1,0,&taille);
    std::vector<std::byte> place(taille);
    STARTUPINFOEXW info{};
    info.StartupInfo.cb=sizeof(info);
    info.lpAttributeList=reinterpret_cast<LPPROC_THREAD_ATTRIBUTE_LIST>(place.data());
    if(!InitializeProcThreadAttributeList(info.lpAttributeList,1,0,&taille))return Poignee{};
    if(!transmises.empty())UpdateProcThreadAttribute(info.lpAttributeList,0,PROC_THREAD_ATTRIBUTE_HANDLE_LIST,
        transmises.data(),transmises.size()*sizeof(HANDLE),nullptr,nullptr);
    std::wstring ligne=L"\""+exe.wstring()+L"\" "+arguments;
    PROCESS_INFORMATION p{};
    const BOOL fait=CreateProcessW(exe.c_str(),ligne.data(),nullptr,nullptr,!transmises.empty(),EXTENDED_STARTUPINFO_PRESENT,
        nullptr,exe.parent_path().c_str(),&info.StartupInfo,&p);
    DeleteProcThreadAttributeList(info.lpAttributeList);
    if(!fait)return Poignee{};
    CloseHandle(p.hThread);
    return Poignee(p.hProcess);
}
inline std::wstring nombre(HANDLE h){return std::to_wstring(reinterpret_cast<uintptr_t>(h));}

class SystemeWindows : public Miseur::Systeme {
    const fs::path jeu,dossier;
    const std::string base;
    Poignee atelierPris;
    bool transmis=false;
    struct Fermer {void operator()(void* h)const{WinHttpCloseHandle(h);}};
    using Lien=std::unique_ptr<void,Fermer>;
    std::mutex garde;
    Lien demande; // en cours : la fermer d'un autre fil interrompt l'attente
    void vider()noexcept{
        std::error_code ec;
        std::vector<fs::path> contenu;
        for(fs::directory_iterator i(dossier,ec),fin;!ec&&i!=fin;i.increment(ec))contenu.push_back(i->path());
        for(const auto& p:contenu)fs::remove_all(p,ec);
    }
    static bool contient(const fs::path& fichier,const std::string& texte){
        std::ifstream f(fichier,std::ios::binary);
        const std::string s{std::istreambuf_iterator<char>(f),std::istreambuf_iterator<char>()};
        return s.find(texte)!=s.npos;
    }
public:
    explicit SystemeWindows(fs::path jeu_):jeu(std::move(jeu_)),dossier(jeu/".maj"),base(origine(getenv("BITUME_VERSIONS"))){}
    ~SystemeWindows()override{if(!transmis)nettoyer();}
    // Le paquet autonome apporte node.exe : chacun retrouve le sien.
    std::string plateforme()const{
        std::error_code ec;
        return fs::exists(jeu/"Ressources"/"node.exe",ec)?"windows-autonome":"windows";
    }
    void recevoir(const std::string& chemin,uint64_t limite,const Miseur::Puits& puits)override{
        SetThreadPriority(GetCurrentThread(),THREAD_PRIORITY_BELOW_NORMAL);
        const bool chiffre=base.starts_with("https://");
        const std::string hote=base.substr(base.find("//")+2);
        const size_t deux=hote.find(':');
        const auto port=INTERNET_PORT(deux==hote.npos?INTERNET_DEFAULT_HTTPS_PORT:std::stoi(hote.substr(deux+1)));
        auto large=[](const std::string& s){return std::wstring(s.begin(),s.end());};
        auto exiger=[](bool bon,const char* cause){
            if(!bon)throw std::runtime_error(std::string(cause)+" ("+std::to_string(GetLastError())+")");
        };
        constexpr auto muet="Le site bitume.estrasse.fr ne répond pas. Vérifiez la connexion.";
        Lien session(WinHttpOpen(L"BITUME",WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,WINHTTP_NO_PROXY_NAME,WINHTTP_NO_PROXY_BYPASS,0));
        exiger(session&&WinHttpSetTimeouts(session.get(),8000,8000,10000,15000),muet);
        Lien connexion(WinHttpConnect(session.get(),large(hote.substr(0,deux)).c_str(),port,0));
        exiger(bool(connexion),muet);
        const HINTERNET lecture=WinHttpOpenRequest(connexion.get(),L"GET",large(chemin).c_str(),nullptr,WINHTTP_NO_REFERER,
                                                   WINHTTP_DEFAULT_ACCEPT_TYPES,chiffre?WINHTTP_FLAG_SECURE:0);
        {std::lock_guard g(garde);demande.reset(lecture);}
        struct Fin {SystemeWindows* s;~Fin(){s->interrompre();}} fin{this}; // avant la connexion
        if(!puits("",0))return; // arrêt demandé avant que la demande existe
        DWORD sans=WINHTTP_DISABLE_COOKIES|WINHTTP_DISABLE_REDIRECTS|WINHTTP_DISABLE_AUTHENTICATION;
        exiger(lecture&&WinHttpSetOption(lecture,WINHTTP_OPTION_DISABLE_FEATURE,&sans,sizeof(sans))&&
               WinHttpSendRequest(lecture,L"Cache-Control: no-cache",DWORD(-1),WINHTTP_NO_REQUEST_DATA,0,0,0)&&
               WinHttpReceiveResponse(lecture,nullptr),muet);
        DWORD etat=0,taille=sizeof(etat);
        exiger(WinHttpQueryHeaders(lecture,WINHTTP_QUERY_STATUS_CODE|WINHTTP_QUERY_FLAG_NUMBER,
               WINHTTP_HEADER_NAME_BY_INDEX,&etat,&taille,WINHTTP_NO_HEADER_INDEX),muet);
        if(etat!=200)throw std::runtime_error("Le site n’a pas donné le fichier attendu (réponse "+std::to_string(etat)+").");
        std::vector<char> bloc(1<<16);
        for(uint64_t total=0;;){
            DWORD lus=0;
            exiger(WinHttpReadData(lecture,bloc.data(),DWORD(bloc.size()),&lus),"Connexion interrompue. Réessayez.");
            if(!lus)return;
            total+=lus;
            if(total>limite)throw std::runtime_error("Réponse plus longue que prévu.");
            if(!puits(bloc.data(),lus))return;
        }
    }
    void interrompre()noexcept override{std::lock_guard g(garde);demande.reset();}
    fs::path atelier()override{
        std::error_code ec;
        fs::create_directory(dossier,ec);
        Poignee installation;
        if((!atelierPris&&pris(dossier/"atelier",atelierPris))||pris(dossier/"verrou",installation))
            throw std::runtime_error("Une autre fenêtre du jeu prépare déjà la mise à jour.");
        if(!atelierPris)throw std::runtime_error("Le dossier du jeu est protégé en écriture. "
                                                 "Téléchargez la nouvelle version sur bitume.estrasse.fr.");
        // L'ancien jeu y est encore en partie : le lancement suivant le remettra.
        if(Remplacement(jeu,dossier).interrompu())
            throw std::runtime_error("Une mise à jour a été interrompue. Relancez le jeu.");
        vider();
        SetFileAttributesW(dossier.c_str(),FILE_ATTRIBUTE_HIDDEN);
        return dossier;
    }
    void preparer(const Archive& a,const fs::path& paquet,const Miseur::Avance& avance)override{
        const auto neuf=dossier/"neuf";
        ArchiveZip(paquet).extraire(neuf,avance,"BITUME/");
        for(auto nom:{"BITUME.exe","CSO","Ressources"})
            if(!fs::exists(neuf/nom))throw std::runtime_error(std::string("Paquet incomplet : ")+nom+".");
        if(!contient(neuf/"BITUME.exe","BITUME Windows x64 "+a.version.texte()+" ("+std::to_string(a.version.build)+")"))
            throw std::runtime_error("Le paquet ne contient pas la version annoncée.");
        std::error_code ec;
        fs::remove(paquet,ec);
    }
    // Sans effet sur le travail d'une autre fenêtre du jeu.
    void nettoyer()noexcept override{
        if(!atelierPris)return;
        vider();
        atelierPris=Poignee{};
        std::error_code ec;
        fs::remove(dossier,ec);
    }
    // Dernier acte du jeu qui se ferme.
    bool installer(){
        HANDLE moi=nullptr;
        if(!DuplicateHandle(GetCurrentProcess(),GetCurrentProcess(),GetCurrentProcess(),&moi,SYNCHRONIZE,TRUE,0))return false;
        const Poignee fin(moi);
        transmis=bool(demarrer(dossier/"neuf"/"BITUME.exe",L"--installer "+nombre(moi),{moi}));
        return transmis;
    }
};

inline std::string lireTexte(const fs::path& p){
    std::ifstream f(p,std::ios::binary);
    return {std::istreambuf_iterator<char>(f),std::istreambuf_iterator<char>()};
}
// Antivirus et fichiers encore ouverts par l'ancien jeu : réessayer un moment.
inline Patience patienter(int secondes){
    return [limite=GetTickCount64()+1000ull*unsigned(secondes)](int){Sleep(100);return GetTickCount64()<limite;};
}
// Le nouveau programme, lancé depuis <jeu>\.maj\neuf.
inline int installer(HANDLE precedent){
    const fs::path neuf=programme().parent_path(),dossier=neuf.parent_path(),jeu=dossier.parent_path();
    if(neuf.filename()!="neuf"||dossier.filename()!=".maj")return 2;
    auto verrou=verrouiller(dossier/"verrou");
    if(!verrou)return 3;
    SetCurrentDirectoryW(jeu.c_str()); // ce dossier-ci va changer de place
    if(WaitForSingleObject(precedent,60000)!=WAIT_OBJECT_0)return 4;
    Remplacement r(jeu,dossier);
    auto pose=r.poser(patienter(20),"BITUME.exe");
    if(pose.fait){
        SECURITY_ATTRIBUTES herite{sizeof(herite),nullptr,TRUE};
        const Poignee signal(CreateEventW(&herite,TRUE,FALSE,nullptr));
        const auto nouveau=demarrer(jeu/"BITUME.exe",L"--maj-prete "+nombre(signal.h),{signal.h});
        const HANDLE deux[]={signal.h,nouveau.h};
        const DWORD premier=nouveau?WaitForMultipleObjects(2,deux,FALSE,90000):WAIT_FAILED;
        if(premier==WAIT_OBJECT_0){
            verrou=Poignee{};
            r.valider();
            return 0;
        }
        if(nouveau&&premier==WAIT_TIMEOUT){TerminateProcess(nouveau.h,1);WaitForSingleObject(nouveau.h,5000);}
        const auto retour=r.revenir(patienter(20));
        pose.erreur=retour.fait?"La nouvelle version n’a pas démarré. La précédente a été remise en place.":
                    "La mise à jour a échoué ("+retour.erreur+"). Téléchargez le jeu sur bitume.estrasse.fr.";
    }
    std::ofstream(dossier/"erreur.txt",std::ios::binary)<<pose.erreur;
    verrou=Poignee{};
    demarrer(jeu/"BITUME.exe",L"");
    return 1;
}
// Au lancement du jeu, avant d'ouvrir une seule de ses ressources, sauf pour la
// version que l'installateur vient de démarrer : il garde son verrou jusqu'à
// son signal. Rend false si ce programme doit laisser la place : une
// installation est en cours, ou une installation coupée net vient d'être
// défaite et l'ancien jeu relancé.
inline bool reprendre(std::string& erreur){
    const fs::path jeu=programme().parent_path(),dossier=jeu/".maj";
    std::error_code ec;
    if(!fs::is_directory(dossier,ec))return true;
    Poignee installation,atelier;
    if(pris(dossier/"verrou",installation))return false;
    if(pris(dossier/"atelier",atelier))return true; // une autre fenêtre du jeu télécharge
    Remplacement r(jeu,dossier);
    const bool defaire=r.interrompu()&&!r.complet();
    if(defaire)
        if(const auto retour=r.revenir(patienter(10));!retour.fait){
            erreur="Une mise à jour a été interrompue ("+retour.erreur+"). Téléchargez le jeu sur bitume.estrasse.fr.";
            return true;
        }
    if(!defaire)erreur=lireTexte(dossier/"erreur.txt");
    installation=Poignee{};atelier=Poignee{}; // le jeu relancé les prendra
    if(defaire)return !demarrer(jeu/"BITUME.exe",L"");
    // L'installateur qui vient de lancer ce jeu se ferme : son programme est dans ce dossier.
    fs::remove(dossier/"erreur.txt",ec);
    for(const auto patience=patienter(3);fs::remove_all(dossier,ec),fs::exists(dossier,ec)&&patience(0););
    return true;
}
}
