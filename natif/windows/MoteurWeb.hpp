#pragma once
// Moteur de simulation p65 hébergé par le WebView2 de Windows, comme le Mac
// l'héberge dans le JavaScriptCore du système : le paquet n'embarque alors
// aucun moteur JavaScript. La page Ressources/physique.html exécute le même
// physique-p65.js et le même protocole que le processus Node (protocole.js).
// Transport : deux anneaux d'octets dans une mémoire partagée. Le jeu
// réveille la page par un message quand elle attend une commande, et lit
// les réponses directement dans l'anneau, sans passer par le navigateur.
#include <windows.h>
#include <objbase.h>
#include <shlobj.h>
#include "WebView2.h"
#include <algorithm>
#include <atomic>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <chrono>
#include <condition_variable>
#include <filesystem>
#include <functional>
#include <memory>
#include <mutex>
#include <stdexcept>
#include <string>
#include <thread>
#include <vector>

namespace bitume::p65 {
namespace web {
namespace fs=std::filesystem;

template<class I,class... A> struct Rappel final : I {
    const IID& iid;
    std::function<HRESULT(A...)> f;
    LONG refs=1;
    Rappel(const IID& i,std::function<HRESULT(A...)> g):iid(i),f(std::move(g)){}
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID r,void** o) override{
        if(IsEqualIID(r,IID_IUnknown)||IsEqualIID(r,iid)){*o=static_cast<I*>(this);AddRef();return S_OK;}
        *o=nullptr;return E_NOINTERFACE;
    }
    ULONG STDMETHODCALLTYPE AddRef() override{return ULONG(InterlockedIncrement(&refs));}
    ULONG STDMETHODCALLTYPE Release() override{auto n=InterlockedDecrement(&refs);if(!n)delete this;return ULONG(n);}
    HRESULT STDMETHODCALLTYPE Invoke(A... a) override{return f(a...);}
    // WebView2 garde sa propre référence. Rendre celle de la création à la fin
    // de l'instruction, sinon le rappel et la page qu'il retient ne partent jamais.
    struct Confie {
        Rappel* p;
        explicit Confie(Rappel* q):p(q){}
        Confie(const Confie&)=delete;
        ~Confie(){p->Release();}
        operator I*()const{return p;}
    };
    static Confie creer(const IID& i,std::function<HRESULT(A...)> g){return Confie(new Rappel(i,std::move(g)));}
};
// Le processus de rendu d'une page sans fenêtre serait mis en veille ou
// ralenti par Chromium. La page n'affiche rien : aucun processus graphique.
struct Options final : ICoreWebView2EnvironmentOptions {
    LONG refs=1;
    static HRESULT copie(const wchar_t* s,LPWSTR* o){
        size_t n=(wcslen(s)+1)*sizeof(wchar_t);
        *o=static_cast<LPWSTR>(CoTaskMemAlloc(n));
        if(!*o)return E_OUTOFMEMORY;
        memcpy(*o,s,n);return S_OK;
    }
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID r,void** o) override{
        if(IsEqualIID(r,IID_IUnknown)||IsEqualIID(r,IID_ICoreWebView2EnvironmentOptions)){*o=this;AddRef();return S_OK;}
        *o=nullptr;return E_NOINTERFACE;
    }
    ULONG STDMETHODCALLTYPE AddRef() override{return ULONG(InterlockedIncrement(&refs));}
    ULONG STDMETHODCALLTYPE Release() override{auto n=InterlockedDecrement(&refs);if(!n)delete this;return ULONG(n);}
    HRESULT STDMETHODCALLTYPE get_AdditionalBrowserArguments(LPWSTR* v) override{
        return copie(L"--disable-renderer-backgrounding --disable-background-timer-throttling "
                     L"--disable-backgrounding-occluded-windows --disable-features=CalculateNativeWinOcclusion "
                     L"--disable-gpu",v);
    }
    HRESULT STDMETHODCALLTYPE put_AdditionalBrowserArguments(LPCWSTR) override{return S_OK;}
    HRESULT STDMETHODCALLTYPE get_Language(LPWSTR* v) override{return copie(L"",v);}
    HRESULT STDMETHODCALLTYPE put_Language(LPCWSTR) override{return S_OK;}
    // Mémoire partagée avec la page : runtime 112 ou ultérieur.
    HRESULT STDMETHODCALLTYPE get_TargetCompatibleBrowserVersion(LPWSTR* v) override{return copie(L"112.0.1722.45",v);}
    HRESULT STDMETHODCALLTYPE put_TargetCompatibleBrowserVersion(LPCWSTR) override{return S_OK;}
    HRESULT STDMETHODCALLTYPE get_AllowSingleSignOnUsingOSPrimaryAccount(BOOL* a) override{*a=FALSE;return S_OK;}
    HRESULT STDMETHODCALLTYPE put_AllowSingleSignOnUsingOSPrimaryAccount(BOOL) override{return S_OK;}
};

// Disposition de la mémoire partagée, identique dans physique-page.js :
// en-tête de 64 octets en entiers de 32 bits, puis l'anneau « aller » (jeu
// vers page) et l'anneau « retour ». Compteurs libres modulo 2^32.
enum : int {CapAller=0,EcritAller=1,LuAller=2,Attente=3,Ferme=4,CapRetour=8,EcritRetour=9,LuRetour=10};

struct Page {
    fs::path ressources;
    bool route=false;
    ICoreWebView2Controller* controle=nullptr;
    ICoreWebView2* vue=nullptr;
    ICoreWebView2SharedBuffer* partage=nullptr;
    volatile LONG* entete=nullptr;
    uint8_t *aller=nullptr,*retour=nullptr;
    uint32_t capAller=0,capRetour=0;
    HANDLE prete=CreateEventW(nullptr,TRUE,FALSE,nullptr);
    HANDLE close=CreateEventW(nullptr,TRUE,FALSE,nullptr);
    std::atomic<bool> echec{false},finie{false};
    std::mutex verrou;
    std::string erreur;
    void echouer(std::string cause){
        {std::lock_guard<std::mutex> g(verrou);if(erreur.empty())erreur=std::move(cause);}
        echec=true;SetEvent(prete);
    }
    std::string cause(){std::lock_guard<std::mutex> g(verrou);return erreur;}
    ~Page(){CloseHandle(prete);CloseHandle(close);}
};

inline std::string utf8(const wchar_t* s){
    int n=WideCharToMultiByte(CP_UTF8,0,s,-1,nullptr,0,nullptr,nullptr);
    std::string r(n>0?n-1:0,0);
    if(n>1)WideCharToMultiByte(CP_UTF8,0,s,-1,r.data(),n,nullptr,nullptr);
    return r;
}

// Un seul fil d'appartement pour l'environnement et toutes ses pages : les
// interfaces WebView2 ne s'appellent que depuis le fil qui les a créées.
class Service {
    enum : UINT {Ouvrir=WM_APP+1,Reveiller,Fermer};
    std::thread fil;
    HWND fenetre=nullptr;
    HANDLE pret=CreateEventW(nullptr,TRUE,FALSE,nullptr);
    HANDLE fini=CreateEventW(nullptr,TRUE,FALSE,nullptr);
    HMODULE chargeur=nullptr;
    ICoreWebView2Environment* env=nullptr;
    bool demande=false;
    std::string panne;
    std::vector<std::shared_ptr<Page>> pages,attente;
    fs::path donnees;

    static std::string code(const char* quoi,HRESULT hr){
        char t[160];std::snprintf(t,sizeof(t),"%s (0x%08lX)",quoi,(unsigned long)hr);return t;
    }
    void rater(const std::string& cause){
        panne=cause;
        for(auto& p:attente)p->echouer(cause);
        attente.clear();
    }
    // Sans fenêtre, le processus de rendu est traité en tâche de fond et
    // rangé sur les cœurs économes : même remède que pour le moteur Node.
    void prioriser(){
        ICoreWebView2Environment8* e8=nullptr;
        if(FAILED(env->QueryInterface(IID_ICoreWebView2Environment8,reinterpret_cast<void**>(&e8))))return;
        ICoreWebView2ProcessInfoCollection* liste=nullptr;
        if(SUCCEEDED(e8->GetProcessInfos(&liste))&&liste){
            UINT32 n=0;liste->get_Count(&n);
            for(UINT32 i=0;i<n;++i){
                ICoreWebView2ProcessInfo* info=nullptr;
                if(FAILED(liste->GetValueAtIndex(i,&info))||!info)continue;
                COREWEBVIEW2_PROCESS_KIND genre{};INT32 pid=0;
                info->get_Kind(&genre);info->get_ProcessId(&pid);info->Release();
                // Le navigateur relaie le réveil de la page à chaque image.
                if(genre!=COREWEBVIEW2_PROCESS_KIND_RENDERER&&genre!=COREWEBVIEW2_PROCESS_KIND_BROWSER)continue;
                if(HANDLE h=OpenProcess(PROCESS_SET_INFORMATION,FALSE,DWORD(pid))){
                    SetPriorityClass(h,ABOVE_NORMAL_PRIORITY_CLASS);
                    PROCESS_POWER_THROTTLING_STATE regime{PROCESS_POWER_THROTTLING_CURRENT_VERSION,
                        PROCESS_POWER_THROTTLING_EXECUTION_SPEED,0};
                    SetProcessInformation(h,ProcessPowerThrottling,&regime,sizeof(regime));
                    CloseHandle(h);
                }
            }
            liste->Release();
        }
        e8->Release();
    }
    void partager(const std::shared_ptr<Page>& p){
        // Conduite : requêtes courtes, une trame de 7 872 octets par pas.
        // Route : profils et colonnes de plusieurs mégaoctets à l'aller
        // comme au retour. Les deux sens patientent quand l'anneau est plein.
        const UINT64 aller=p->route?1u<<20:1u<<22,retour=p->route?1u<<23:1u<<21;
        ICoreWebView2Environment12* e12=nullptr;
        ICoreWebView2_17* v17=nullptr;
        HRESULT hr=env->QueryInterface(IID_ICoreWebView2Environment12,reinterpret_cast<void**>(&e12));
        if(SUCCEEDED(hr))hr=p->vue->QueryInterface(IID_ICoreWebView2_17,reinterpret_cast<void**>(&v17));
        if(SUCCEEDED(hr))hr=e12->CreateSharedBuffer(64+aller+retour,&p->partage);
        BYTE* octets=nullptr;
        if(SUCCEEDED(hr))hr=p->partage->get_Buffer(&octets);
        if(SUCCEEDED(hr)){
            memset(octets,0,64);
            p->entete=reinterpret_cast<volatile LONG*>(octets);
            p->entete[CapAller]=LONG(aller);p->entete[CapRetour]=LONG(retour);
            p->aller=octets+64;p->retour=octets+64+aller;
            p->capAller=uint32_t(aller);p->capRetour=uint32_t(retour);
            MemoryBarrier();
            hr=v17->PostSharedBufferToScript(p->partage,COREWEBVIEW2_SHARED_BUFFER_ACCESS_READ_WRITE,
                                             p->route?L"{\"route\":true}":L"{\"route\":false}");
        }
        if(v17)v17->Release();
        if(e12)e12->Release();
        if(FAILED(hr)){p->echouer(code("Mémoire partagée du moteur Web refusée",hr));return;}
        // Comme sous Node, le générateur de la Route garde la priorité normale.
        // La page de conduite s'ouvre toujours la première : son rendu est alors seul.
        if(!p->route)prioriser();
        SetEvent(p->prete);
    }
    void creerPage(const std::shared_ptr<Page>& p){
        // HWND_MESSAGE : la valeur documentée pour une page sans affichage.
        HRESULT hr=env->CreateCoreWebView2Controller(HWND_MESSAGE,
            Rappel<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler,HRESULT,ICoreWebView2Controller*>::creer(
                IID_ICoreWebView2CreateCoreWebView2ControllerCompletedHandler,[this,p](HRESULT h,ICoreWebView2Controller* c){
                    if(FAILED(h)||!c){p->echouer(code("Page du moteur Web refusée",h));return S_OK;}
                    // Page refermée pendant la création : ne pas laisser un contrôleur sans maître.
                    if(std::find(pages.begin(),pages.end(),p)==pages.end()){c->Close();return S_OK;}
                    p->controle=c;c->AddRef();
                    if(FAILED(c->get_CoreWebView2(&p->vue))||!p->vue){p->echouer("Page du moteur Web sans vue");return S_OK;}
                    ICoreWebView2Settings* reglages=nullptr;
                    if(SUCCEEDED(p->vue->get_Settings(&reglages))&&reglages){
                        reglages->put_AreDevToolsEnabled(FALSE);
                        reglages->put_AreDefaultContextMenusEnabled(FALSE);
                        reglages->put_IsStatusBarEnabled(FALSE);
                        // Page locale : ne rien soumettre au service SmartScreen.
                        ICoreWebView2Settings8* r8=nullptr;
                        if(SUCCEEDED(reglages->QueryInterface(IID_ICoreWebView2Settings8,reinterpret_cast<void**>(&r8)))){
                            r8->put_IsReputationCheckingRequired(FALSE);
                            r8->Release();
                        }
                        reglages->Release();
                    }
                    EventRegistrationToken jeton{};
                    Page* brut=p.get();
                    p->vue->add_WebMessageReceived(
                        Rappel<ICoreWebView2WebMessageReceivedEventHandler,ICoreWebView2*,ICoreWebView2WebMessageReceivedEventArgs*>::creer(
                            IID_ICoreWebView2WebMessageReceivedEventHandler,[this,brut](ICoreWebView2*,ICoreWebView2WebMessageReceivedEventArgs* a){
                                LPWSTR s=nullptr;
                                if(FAILED(a->TryGetWebMessageAsString(&s))||!s)return S_OK;
                                std::wstring m(s);CoTaskMemFree(s);
                                if(m==L"pret"){
                                    for(auto& q:pages)if(q.get()==brut&&!q->entete)partager(q);
                                }else if(m==L"fin")brut->finie=true;
                                else if(m.rfind(L"erreur",0)==0)brut->echouer("Moteur Web :"+utf8(m.c_str()+6));
                                return S_OK;
                            }),&jeton);
                    p->vue->add_ProcessFailed(
                        Rappel<ICoreWebView2ProcessFailedEventHandler,ICoreWebView2*,ICoreWebView2ProcessFailedEventArgs*>::creer(
                            IID_ICoreWebView2ProcessFailedEventHandler,[brut](ICoreWebView2*,ICoreWebView2ProcessFailedEventArgs* a){
                                COREWEBVIEW2_PROCESS_FAILED_KIND genre{};a->get_ProcessFailedKind(&genre);
                                // WebView2 relance lui-même ses processus graphique et de services, et
                                // signale aussi un rendu occupé. Seule la perte du navigateur ou du
                                // rendu de cette page arrête la simulation.
                                if(genre==COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED||
                                   genre==COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED)
                                    brut->echouer("Processus du moteur Web interrompu (cas "+std::to_string(int(genre))+")");
                                return S_OK;
                            }),&jeton);
                    p->vue->add_NavigationCompleted(
                        Rappel<ICoreWebView2NavigationCompletedEventHandler,ICoreWebView2*,ICoreWebView2NavigationCompletedEventArgs*>::creer(
                            IID_ICoreWebView2NavigationCompletedEventHandler,[brut](ICoreWebView2*,ICoreWebView2NavigationCompletedEventArgs* a){
                                BOOL ok=FALSE;COREWEBVIEW2_WEB_ERROR_STATUS etat{};
                                a->get_IsSuccess(&ok);a->get_WebErrorStatus(&etat);
                                if(!ok)brut->echouer("Page du moteur Web illisible (état "+std::to_string(int(etat))+")");
                                return S_OK;
                            }),&jeton);
                    // Deux sites distincts : conduite et génération de la Route
                    // ont chacune leur processus et ne se bloquent pas.
                    const wchar_t* domaine=p->route?L"bitume-route.example":L"bitume-conduite.example";
                    ICoreWebView2_3* v3=nullptr;
                    HRESULT h3=p->vue->QueryInterface(IID_ICoreWebView2_3,reinterpret_cast<void**>(&v3));
                    if(SUCCEEDED(h3)){
                        h3=v3->SetVirtualHostNameToFolderMapping(domaine,p->ressources.c_str(),
                                                               COREWEBVIEW2_HOST_RESOURCE_ACCESS_KIND_ALLOW);
                        v3->Release();
                    }
                    if(SUCCEEDED(h3))h3=p->vue->Navigate((std::wstring(L"https://")+domaine+L"/physique.html").c_str());
                    if(FAILED(h3))p->echouer(code("Chargement de la page du moteur Web refusé",h3));
                    return S_OK;
                }));
        if(FAILED(hr))p->echouer(code("Page du moteur Web refusée",hr));
    }
    void ouvrirPage(const std::shared_ptr<Page>& p){
        pages.push_back(p);
        if(!panne.empty()){p->echouer(panne);return;}
        // Une page absente du dossier ne répondrait jamais : le dire tout de suite.
        for(auto nom:{L"physique.html",L"physique-page.js",L"protocole.js",L"physique-p65.js"})
            if(std::error_code ec;!fs::is_regular_file(p->ressources/nom,ec)){
                p->echouer("Moteur de simulation absent du dossier Ressources : "+utf8(nom));
                return;
            }
        if(env){creerPage(p);return;}
        attente.push_back(p);
        if(demande)return;
        demande=true;
        chargeur=LoadLibraryW((p->ressources/L"WebView2Loader.dll").c_str());
        if(!chargeur){rater(code("WebView2Loader.dll absent ou refusé dans le dossier Ressources",HRESULT_FROM_WIN32(GetLastError())));return;}
        using Creer=HRESULT(STDAPICALLTYPE*)(PCWSTR,PCWSTR,ICoreWebView2EnvironmentOptions*,
                                             ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler*);
        using Version=HRESULT(STDAPICALLTYPE*)(PCWSTR,LPWSTR*);
        auto version=reinterpret_cast<Version>(reinterpret_cast<void*>(
            GetProcAddress(chargeur,"GetAvailableCoreWebView2BrowserVersionString")));
        auto creer=reinterpret_cast<Creer>(reinterpret_cast<void*>(
            GetProcAddress(chargeur,"CreateCoreWebView2EnvironmentWithOptions")));
        LPWSTR v=nullptr;
        if(!version||!creer||FAILED(version(nullptr,&v))||!v){
            rater("Le composant WebView2 de Microsoft est absent de ce PC. Prendre la version autonome de BITUME, "
                  "qui n'en a pas besoin, ou installer « WebView2 Runtime » depuis le site de Microsoft.");
            return;
        }
        CoTaskMemFree(v);
        std::error_code ec;fs::create_directories(donnees,ec);
        auto* options=new Options;
        HRESULT hr=creer(nullptr,donnees.c_str(),options,
            Rappel<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler,HRESULT,ICoreWebView2Environment*>::creer(
                IID_ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler,[this](HRESULT h,ICoreWebView2Environment* e){
                    if(FAILED(h)||!e){rater(code("Environnement du moteur Web refusé",h));return S_OK;}
                    env=e;env->AddRef();
                    auto liste=std::move(attente);attente.clear();
                    for(auto& p:liste)creerPage(p);
                    return S_OK;
                }));
        options->Release();
        if(FAILED(hr))rater(code("Environnement du moteur Web refusé",hr));
    }
    void fermerPage(Page* brut){
        for(auto it=pages.begin();it!=pages.end();++it)if(it->get()==brut){
            auto p=*it;pages.erase(it);
            attente.erase(std::remove(attente.begin(),attente.end(),p),attente.end());
            if(p->controle){p->controle->Close();p->controle->Release();p->controle=nullptr;}
            if(p->vue){p->vue->Release();p->vue=nullptr;}
            if(p->partage){p->partage->Close();p->partage->Release();p->partage=nullptr;}
            p->entete=nullptr;
            SetEvent(p->close);
            break;
        }
    }
    static LRESULT CALLBACK messages(HWND f,UINT msg,WPARAM wp,LPARAM lp){
        auto* s=reinterpret_cast<Service*>(GetWindowLongPtrW(f,GWLP_USERDATA));
        if(s&&msg==Ouvrir){
            std::unique_ptr<std::shared_ptr<Page>> p(reinterpret_cast<std::shared_ptr<Page>*>(lp));
            s->ouvrirPage(*p);return 0;
        }
        if(s&&msg==Reveiller){
            auto* brut=reinterpret_cast<Page*>(lp);
            for(auto& p:s->pages)if(p.get()==brut&&p->vue)p->vue->PostWebMessageAsString(L"r");
            return 0;
        }
        if(s&&msg==Fermer){s->fermerPage(reinterpret_cast<Page*>(lp));return 0;}
        return DefWindowProcW(f,msg,wp,lp);
    }
    void boucle(){
        const HRESULT com=CoInitializeEx(nullptr,COINIT_APARTMENTTHREADED);
        WNDCLASSW classe{};
        classe.hInstance=GetModuleHandleW(nullptr);classe.lpszClassName=L"BITUME-moteur-web";classe.lpfnWndProc=messages;
        RegisterClassW(&classe);
        fenetre=CreateWindowExW(0,classe.lpszClassName,L"",0,0,0,0,0,HWND_MESSAGE,nullptr,classe.hInstance,nullptr);
        if(fenetre)SetWindowLongPtrW(fenetre,GWLP_USERDATA,reinterpret_cast<LONG_PTR>(this));
        SetEvent(pret);
        MSG msg;
        while(fenetre&&GetMessageW(&msg,nullptr,0,0)>0){TranslateMessage(&msg);DispatchMessageW(&msg);}
        while(!pages.empty())fermerPage(pages.back().get());
        if(env){env->Release();env=nullptr;}
        if(fenetre){DestroyWindow(fenetre);fenetre=nullptr;}
        if(SUCCEEDED(com))CoUninitialize();
        SetEvent(fini);
    }
    Service(){
        PWSTR s=nullptr;
        if(SUCCEEDED(SHGetKnownFolderPath(FOLDERID_LocalAppData,0,nullptr,&s)))donnees=fs::path(s)/"BITUME"/"WebView2";
        CoTaskMemFree(s);
    }
public:
    static Service& instance(){static Service s;return s;}
    Service(const Service&)=delete;
    Service& operator=(const Service&)=delete;
    // Profil du navigateur. À fixer avant la première page : les essais le
    // placent dans leur dossier de travail. Par défaut WebView2 n'y garde pas
    // le code compilé des pages servies depuis un dossier local.
    void dossier(const fs::path& d){if(!fil.joinable())donnees=d;}
    std::shared_ptr<Page> ouvrir(const fs::path& ressources,bool route){
        if(!fil.joinable()){
            fil=std::thread(&Service::boucle,this);
            WaitForSingleObject(pret,INFINITE);
        }
        auto p=std::make_shared<Page>();
        p->ressources=fs::absolute(ressources);p->route=route;
        if(!fenetre||!PostMessageW(fenetre,Ouvrir,0,reinterpret_cast<LPARAM>(new std::shared_ptr<Page>(p))))
            p->echouer("Fil du moteur Web indisponible");
        return p;
    }
    void reveiller(Page* p){if(fenetre)PostMessageW(fenetre,Reveiller,0,reinterpret_cast<LPARAM>(p));}
    void fermer(const std::shared_ptr<Page>& p){
        if(fenetre&&PostMessageW(fenetre,Fermer,0,reinterpret_cast<LPARAM>(p.get())))
            WaitForSingleObject(p->close,5000);
    }
    ~Service(){
        if(fil.joinable()){
            if(fenetre)PostMessageW(fenetre,WM_QUIT,0,0);
            // Un composant bloqué par le système ne retient pas la sortie du jeu.
            if(WaitForSingleObject(fini,5000)!=WAIT_OBJECT_0){fil.detach();return;}
            fil.join();
        }
        CloseHandle(fini);CloseHandle(pret);
    }
};
} // namespace web

// Même interface que le canal Node : flux d'octets dans les deux sens.
class CanalWeb final : public Transport {
    std::shared_ptr<web::Page> page;
    static double maintenant(){
        return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count();
    }
    void exiger(){
        if(page->echec)throw std::runtime_error(page->cause());
    }
    // La page n'attend un message que si elle a trouvé son anneau vide.
    void reveiller(){
        if(InterlockedCompareExchange(&page->entete[web::Attente],0,1)==1)web::Service::instance().reveiller(page.get());
    }
    // Attente active brève (une réponse de conduite arrive en une à deux
    // millisecondes), puis sommeil par tranches pour les travaux longs.
    // L'horloge avance aussi pendant la veille du PC : au réveil, laisser deux
    // mille tranches de sommeil à la page avant de la croire perdue.
    int tranches=0;
    void patienter(double debut,const char* quoi){
        const double t=maintenant()-debut;
        if(t<.008){tranches=0;YieldProcessor();}
        else{
            exiger();
            if(t>120&&++tranches>2000)throw std::runtime_error(quoi);
            Sleep(t<.25?0:1);
        }
    }
public:
    CanalWeb(const std::filesystem::path& dossier,bool route):page(web::Service::instance().ouvrir(dossier,route)){
        // Premier lancement : création du profil et compilation de PhysX. Des
        // tranches plutôt que l'horloge, qui avance aussi pendant la veille.
        for(int tranches=0;WaitForSingleObject(page->prete,50)!=WAIT_OBJECT_0;){
            if(abandon)page->echouer("Démarrage interrompu");
            else if(++tranches>1800)page->echouer("Le moteur Web ne démarre pas");
        }
        if(page->echec){
            const std::string cause=page->cause();
            web::Service::instance().fermer(page);
            throw std::runtime_error(cause);
        }
    }
    ~CanalWeb(){
        if(page->entete){
            InterlockedExchange(&page->entete[web::Ferme],1);
            reveiller();
            const double debut=maintenant();
            while(!page->finie&&!page->echec&&maintenant()-debut<3)Sleep(2);
        }
        web::Service::instance().fermer(page);
    }
    void envoyer(const void* ptr,size_t n) override{
        auto p=static_cast<const uint8_t*>(ptr);
        double debut=0;
        while(n){
            exiger();
            const uint32_t ecrit=uint32_t(page->entete[web::EcritAller]),lu=uint32_t(page->entete[web::LuAller]);
            const uint32_t libre=page->capAller-(ecrit-lu);
            if(!libre){
                reveiller();
                if(!debut)debut=maintenant();
                patienter(debut,"Le moteur Web ne lit plus les commandes");
                continue;
            }
            debut=0;
            const uint32_t k=uint32_t(std::min<size_t>(libre,n)),pos=ecrit&(page->capAller-1);
            const uint32_t bout=std::min(k,page->capAller-pos);
            memcpy(page->aller+pos,p,bout);
            if(k>bout)memcpy(page->aller,p+bout,k-bout);
            MemoryBarrier();
            InterlockedExchange(&page->entete[web::EcritAller],LONG(ecrit+k));
            p+=k;n-=k;
            reveiller();
        }
    }
    void recevoir(void* ptr,size_t n) override{
        auto p=static_cast<uint8_t*>(ptr);
        double debut=0;
        while(n){
            const uint32_t ecrit=uint32_t(page->entete[web::EcritRetour]),lu=uint32_t(page->entete[web::LuRetour]);
            const uint32_t dispo=ecrit-lu;
            if(!dispo){
                if(page->echec)exiger();
                if(page->finie)throw std::runtime_error("Flux p65 interrompu");
                if(!debut)debut=maintenant();
                patienter(debut,"Le moteur Web ne répond plus");
                continue;
            }
            debut=0;
            const uint32_t k=uint32_t(std::min<size_t>(dispo,n)),pos=lu&(page->capRetour-1);
            const uint32_t bout=std::min(k,page->capRetour-pos);
            memcpy(p,page->retour+pos,bout);
            if(k>bout)memcpy(p+bout,page->retour,k-bout);
            InterlockedExchange(&page->entete[web::LuRetour],LONG(lu+k));
            p+=k;n-=k;
        }
    }
};
} // namespace bitume::p65
