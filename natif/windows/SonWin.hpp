#pragma once
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <mmsystem.h>
#include <mmreg.h>
#include <audioclient.h>
#include <mmdeviceapi.h>
#include <wrl/client.h>
#include "../macos/Son.hpp"
#include <thread>
#include <system_error>
#if defined(__x86_64__)||defined(__i386__)||defined(_M_X64)||defined(_M_IX86)
#include <xmmintrin.h>
#define BITUME_SON_X86 1
#endif

namespace bitume {

// Seule la sortie change sur Windows. Le même synthétiseur, ses banques
// de timbres et sa file de consignes restent partagés avec la version Mac.
// Ordre des sorties : session WASAPI partagée ordinaire, sans catégorie ni
// option, donc traitée par le périphérique comme l'ancienne sortie WinMM et
// comme les autres programmes ; mode brut seulement s'il est demandé ; WinMM
// si WASAPI refuse d'ouvrir.
class Son {
public:
    enum class Sortie { Automatique, Brut, WinMM };
    struct Etat {
        const char* mode="Inactif";     // sortie réellement utilisée
        const char* priorite="";        // classe du fil audio
        unsigned hzMixeur=0;            // fréquence du mixeur Windows, 0 sous WinMM
        uint64_t trames=0;              // trames stéréo remises à la sortie
        uint64_t famines=0;             // réveils avec un tampon vidé
        uint64_t pertes=0;              // flux perdus pendant la lecture
        uint64_t ouvertures=0;          // flux ouverts depuis le lancement
        double debit=0;                 // trames par seconde, horloge du périphérique sous WASAPI
        unsigned tampon=0;              // capacité du tampon de la sortie, en trames
        unsigned avance=0;              // trames tenues devant la lecture : le retard du jeu
        bool portable=false;            // haut-parleurs d'un portable : équilibre adouci
    };
private:
    static constexpr unsigned images=acoustique::taille,hz=acoustique::frequence;
    static_assert(hz==48000);
    struct Tampon {
        WAVEHDR entete{};
        std::array<float,2*images> stereo{};
        std::array<int16_t,2*images> pcm{};
        bool prepare=false,enFile=false;
    };
    // Suivre la sortie par défaut : un casque branché après le lancement.
    // Objet membre de Son, sa durée de vie ne dépend pas du compteur COM.
    struct Veille final : IMMNotificationClient {
        HANDLE signal=nullptr;
        ULONG STDMETHODCALLTYPE AddRef() override {return 2;}
        ULONG STDMETHODCALLTYPE Release() override {return 1;}
        HRESULT STDMETHODCALLTYPE QueryInterface(REFIID id,void** objet) override {
            if(!objet)return E_POINTER;
            if(IsEqualIID(id,__uuidof(IUnknown))||IsEqualIID(id,__uuidof(IMMNotificationClient))){
                *objet=static_cast<IMMNotificationClient*>(this);
                return S_OK;
            }
            *objet=nullptr;
            return E_NOINTERFACE;
        }
        HRESULT STDMETHODCALLTYPE OnDefaultDeviceChanged(EDataFlow flux,ERole role,LPCWSTR) override {
            if(flux==eRender&&role==eConsole&&signal)SetEvent(signal);
            return S_OK;
        }
        HRESULT STDMETHODCALLTYPE OnDeviceStateChanged(LPCWSTR,DWORD) override {return S_OK;}
        HRESULT STDMETHODCALLTYPE OnDeviceAdded(LPCWSTR) override {return S_OK;}
        HRESULT STDMETHODCALLTYPE OnDeviceRemoved(LPCWSTR) override {return S_OK;}
        HRESULT STDMETHODCALLTYPE OnPropertyValueChanged(LPCWSTR,const PROPERTYKEY) override {return S_OK;}
    };
    // Fin demandée, refus à l'ouverture, flux perdu en lecture, sortie par
    // défaut changée. Seul un refus à l'ouverture autorise la sortie suivante.
    enum class Issue { Fin, Refus, Perte, Changement };
    acoustique::Synthese synthese;
    acoustique::Transmission consignes;
    acoustique::Consigne derniere{};
    std::array<Tampon,3> tampons{};
    Veille veille;
    HWAVEOUT sortie=nullptr;
    HANDLE fin=nullptr,fait=nullptr,change=nullptr;
    std::atomic<bool> ouvert{false};
    std::thread fil;
    std::atomic<Sortie> demande{Sortie::Automatique};
    std::atomic<const char*> transport{"Inactif"};
    std::atomic<const char*> classe{""};
    std::atomic<UINT32> frequenceMixeur{0},capaciteTampon{0},avanceTenue{0};
    std::atomic<uint64_t> trames{0},vides{0},perdus{0},ouverts{0};
    std::atomic<double> cadence{0};
    std::atomic<bool> integres{false};
    static_assert(std::atomic<double>::is_always_lock_free);
    // Le choix de la station et les réglages appartiennent au fil du jeu.
    bool audible=false;
    int station=0;

    static WAVEFORMATEX stereo(bool flottant){
        WAVEFORMATEX flux{};
        flux.wFormatTag=flottant?WAVE_FORMAT_IEEE_FLOAT:WAVE_FORMAT_PCM;
        flux.nChannels=2;
        flux.nSamplesPerSec=hz;
        flux.wBitsPerSample=flottant?32:16;
        flux.nBlockAlign=flux.nChannels*flux.wBitsPerSample/8;
        flux.nAvgBytesPerSec=hz*flux.nBlockAlign;
        return flux;
    }
    static double secondes(){
        LARGE_INTEGER t,f;
        QueryPerformanceCounter(&t);QueryPerformanceFrequency(&f);
        return double(t.QuadPart)/double(f.QuadPart);
    }
    // Haut-parleurs intégrés d'un portable : une batterie, une sortie du type
    // haut-parleurs, ni USB ni Bluetooth. Un casque, un écran ou des enceintes
    // sur la prise casque s'annoncent autrement. Dans le doute, son neutre.
    static bool petits(IMMDeviceEnumerator* liste){
        using Microsoft::WRL::ComPtr;
        constexpr GUID fiche={0xa45c254e,0xdf1c,0x4efd,{0x80,0x20,0x67,0xd1,0x46,0xa8,0x50,0xe0}};
        constexpr GUID sortie={0x1da5d803,0xd492,0x4edd,{0x8c,0x23,0xe0,0xc0,0xff,0xee,0x7f,0x0e}};
        constexpr PROPERTYKEY forme={sortie,0},enumerateur={fiche,24};
        SYSTEM_POWER_STATUS courant{};
        if(!GetSystemPowerStatus(&courant)||(courant.BatteryFlag&128))return false;
        ComPtr<IMMDevice> dispositif;
        ComPtr<IPropertyStore> proprietes;
        if(!liste||FAILED(liste->GetDefaultAudioEndpoint(eRender,eConsole,dispositif.GetAddressOf()))||
           FAILED(dispositif->OpenPropertyStore(STGM_READ,proprietes.GetAddressOf())))return false;
        PROPVARIANT genre,bus;
        PropVariantInit(&genre);PropVariantInit(&bus);
        const bool oui=SUCCEEDED(proprietes->GetValue(forme,&genre))&&genre.vt==VT_UI4&&genre.ulVal==Speakers&&
            SUCCEEDED(proprietes->GetValue(enumerateur,&bus))&&bus.vt==VT_LPWSTR&&bus.pwszVal&&
            _wcsnicmp(bus.pwszVal,L"USB",3)&&_wcsnicmp(bus.pwszVal,L"BTH",3);
        PropVariantClear(&genre);PropVariantClear(&bus);
        return oui;
    }
    void demarrerFlux(const char* nom){
        cadence=0;
        transport=nom;
        ouverts.fetch_add(1,std::memory_order_relaxed);
        ouvert=true;
    }
    // Session de lecture partagée. Les quantités WASAPI sont en trames
    // stéréo, jamais en octets ni en canaux. Le moteur Windows adapte la
    // fréquence au point de sortie, sans changer ni hauteur ni tempo.
    Issue partager(IMMDeviceEnumerator* liste,bool brut,const char* nom){
        using Microsoft::WRL::ComPtr;
        ComPtr<IMMDevice> dispositif;
        ComPtr<IAudioClient> client;
        ComPtr<IAudioRenderClient> lecture;
        ComPtr<IAudioClock> horloge;
        // La sortie par défaut est relue maintenant : oublier les annonces passées.
        ResetEvent(change);
        if(FAILED(liste->GetDefaultAudioEndpoint(eRender,eConsole,dispositif.GetAddressOf())))return Issue::Refus;
        if(FAILED(dispositif->Activate(__uuidof(IAudioClient),CLSCTX_INPROC_SERVER,nullptr,
                                       reinterpret_cast<void**>(client.GetAddressOf()))))return Issue::Refus;
        if(brut){
            // Le mode brut écarte les traitements de haut-parleur du pilote :
            // il doit être accepté en entier ou refusé. La catégorie reste
            // celle par défaut, seule l'option change. Le flux ordinaire ne
            // déclare rien : ses propriétés sont celles d'un flux WinMM.
            ComPtr<IAudioClient2> proprietes;
            HRESULT hr=client.As(&proprietes);
            if(SUCCEEDED(hr)){
                AudioClientProperties p{};
                p.cbSize=sizeof(p);p.bIsOffload=FALSE;p.eCategory=AudioCategory_Other;
                p.Options=AUDCLNT_STREAMOPTIONS_RAW;
                hr=proprietes->SetClientProperties(&p);
            }
            if(FAILED(hr))return Issue::Refus;
        }
        WAVEFORMATEX* mixeur=nullptr;
        if(SUCCEEDED(client->GetMixFormat(&mixeur))&&mixeur){
            frequenceMixeur=mixeur->nSamplesPerSec;
            CoTaskMemFree(mixeur);
        }
        const auto format=stereo(true);
        constexpr DWORD drapeaux=AUDCLNT_STREAMFLAGS_EVENTCALLBACK|AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM|
                                 AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY;
        // Même durée de tampon que les trois blocs AudioQueue du Mac.
        if(FAILED(client->Initialize(AUDCLNT_SHAREMODE_SHARED,drapeaux,10000000LL*3*images/hz,0,&format,nullptr)))
            return Issue::Refus;
        if(FAILED(client->SetEventHandle(fait)))return Issue::Refus;
        if(FAILED(client->GetService(IID_PPV_ARGS(lecture.GetAddressOf()))))return Issue::Refus;
        UINT32 capacite=0;
        if(FAILED(client->GetBufferSize(&capacite))||!capacite)return Issue::Refus;
        // Avance tenue devant la lecture : trois blocs comme sur le Mac, trois
        // périodes du moteur Windows au moins. Un pilote peut rendre un tampon
        // bien plus long que demandé : le remplir en entier ajouterait autant
        // de retard entre le jeu et le haut-parleur.
        UINT32 avance=3*images;
        REFERENCE_TIME periode=0;
        if(SUCCEEDED(client->GetDevicePeriod(&periode,nullptr))&&periode>0)
            avance=std::max(avance,UINT32(std::min<LONGLONG>((3*periode*hz+9999999)/10000000,capacite)));
        avance=std::min(avance,capacite);
        capaciteTampon=capacite;avanceTenue=avance;
        UINT64 graduation=0;
        if(FAILED(client->GetService(IID_PPV_ARGS(horloge.GetAddressOf())))||
           FAILED(horloge->GetFrequency(&graduation))||!graduation)horloge.Reset();
        auto ecrire=[&](UINT32 n)->HRESULT{
            BYTE* octets=nullptr;
            HRESULT resultat=lecture->GetBuffer(n,&octets);
            if(FAILED(resultat))return resultat;
            auto* p=reinterpret_cast<float*>(octets);
            bool silence=true;
            for(UINT32 i=0;i<n;i+=images){
                const UINT32 m=std::min<UINT32>(images,n-i);
                synthese.rendre(p+2*i,m,consignes.lire());
                for(UINT32 k=2*i;silence&&k<2*(i+m);++k)silence=p[k]==0;
            }
            // Un tampon nul est annoncé comme silence au moteur Windows.
            resultat=lecture->ReleaseBuffer(n,silence?AUDCLNT_BUFFERFLAGS_SILENT:0);
            if(SUCCEEDED(resultat))trames.fetch_add(n,std::memory_order_relaxed);
            return resultat;
        };
        if(FAILED(ecrire(avance)))return Issue::Refus;
        if(FAILED(client->Start()))return Issue::Refus;
        demarrerFlux(nom);
        HANDLE evenements[]={fin,fait,change};
        Issue issue=Issue::Perte;
        UINT64 position0=0,instant0=0;
        for(;;){
            const DWORD reveil=WaitForMultipleObjects(3,evenements,FALSE,1000);
            if(reveil==WAIT_OBJECT_0){issue=Issue::Fin;break;}
            if(reveil==WAIT_OBJECT_0+2){issue=Issue::Changement;break;}
            // Une seconde sans période : le périphérique ne lit plus.
            if(reveil!=WAIT_OBJECT_0+1)break;
            UINT32 attente=0;
            if(FAILED(client->GetCurrentPadding(&attente)))break;
            // Tout ce qui avait été remis est consommé : la lecture a manqué de son.
            if(!attente)vides.fetch_add(1,std::memory_order_relaxed);
            if(attente<avance&&FAILED(ecrire(avance-attente)))break;
            if(horloge){
                // Débit lu par le périphérique, sur toute la vie du flux.
                UINT64 position=0,instant=0;
                if(SUCCEEDED(horloge->GetPosition(&position,&instant))&&position){
                    if(!instant0){position0=position;instant0=instant;}
                    else if(instant>instant0+5000000)
                        cadence=double(position-position0)/double(graduation)*hz/(double(instant-instant0)*1e-7);
                }
            }
        }
        ouvert=false;
        client->Stop();
        return issue;
    }
    // Garder WinMM pour les machines qui ne proposent pas WASAPI.
    MMRESULT allumer(bool flottant){
        const auto flux=stereo(flottant);
        HWAVEOUT pilote=nullptr;
        auto code=waveOutOpen(&pilote,WAVE_MAPPER,&flux,reinterpret_cast<DWORD_PTR>(fait),0,CALLBACK_EVENT);
        if(code!=MMSYSERR_NOERROR)return code;
        sortie=pilote;
        for(auto& t:tampons){
            auto& e=t.entete;
            e={};
            e.lpData=flottant?reinterpret_cast<LPSTR>(t.stereo.data()):reinterpret_cast<LPSTR>(t.pcm.data());
            e.dwBufferLength=images*flux.nBlockAlign;
            code=waveOutPrepareHeader(sortie,&e,sizeof(e));
            if(code!=MMSYSERR_NOERROR)return code;
            t.prepare=true;
        }
        return MMSYSERR_NOERROR;
    }
    void eteindre(){
        ouvert=false;
        if(!sortie)return;
        waveOutReset(sortie);
        for(auto& t:tampons){
            if(t.prepare)waveOutUnprepareHeader(sortie,&t.entete,sizeof(t.entete));
            t.prepare=t.enFile=false;
        }
        waveOutClose(sortie);
        sortie=nullptr;
    }
    MMRESULT remplir(Tampon& t,bool flottant){
        synthese.rendre(t.stereo.data(),images,consignes.lire());
        if(!flottant){
            // Repli pour les pilotes qui n'acceptent pas le float du moteur.
            for(size_t i=0;i<t.stereo.size();++i)
                t.pcm[i]=int16_t(std::lround(32767.f*std::clamp(t.stereo[i],-1.f,1.f)));
        }
        t.entete.dwFlags&=~WHDR_DONE;
        auto code=waveOutWrite(sortie,&t.entete,sizeof(t.entete));
        t.enFile=code==MMSYSERR_NOERROR;
        if(t.enFile)trames.fetch_add(images,std::memory_order_relaxed);
        return code;
    }
    Issue diffuser(bool voulu,MMRESULT& code){
        bool flottant=true;
        ResetEvent(change);
        code=allumer(flottant);
        if(code==WAVERR_BADFORMAT){
            eteindre();flottant=false;
            code=allumer(flottant);
        }
        if(code!=MMSYSERR_NOERROR)return Issue::Refus;
        HANDLE evenements[]={fin,fait,change};
        size_t suivant=0;
        uint64_t remises=0;
        double depart=0;
        bool lance=false;
        for(;;){
            // Plusieurs tampons peuvent être rendus d'un coup. Suivre la
            // file circulaire pour respecter la chronologie des échantillons.
            size_t rendus=0;
            for(size_t i=0;i<tampons.size();++i){
                auto& t=tampons[suivant];
                if(t.enFile&&!(t.entete.dwFlags&WHDR_DONE))break;
                code=remplir(t,flottant);
                if(code!=MMSYSERR_NOERROR)return lance?Issue::Perte:Issue::Refus;
                suivant=(suivant+1)%tampons.size();
                ++rendus;
            }
            if(!lance){
                lance=true;depart=secondes();
                capaciteTampon=avanceTenue=UINT32(tampons.size()*images);
                demarrerFlux(voulu?(flottant?"WinMM flottant":"WinMM PCM"):
                                   (flottant?"WinMM flottant (WASAPI refusé)":"WinMM PCM (WASAPI refusé)"));
            }else{
                // Les trois tampons rendus ensemble : la file s'est vidée.
                if(rendus==tampons.size())vides.fetch_add(1,std::memory_order_relaxed);
                remises+=rendus*images;
                const double duree=secondes()-depart;
                if(duree>.5)cadence=double(remises)/duree;
            }
            const auto reveil=WaitForMultipleObjects(3,evenements,FALSE,1000);
            if(reveil==WAIT_OBJECT_0)return Issue::Fin;
            if(reveil==WAIT_OBJECT_0+2)return Issue::Changement;
            if(reveil!=WAIT_OBJECT_0+1){code=MMSYSERR_ERROR;return Issue::Perte;}
        }
    }
    // Classe « Pro Audio » du planificateur multimédia quand avrt.dll est
    // présente, chargée à la demande pour ne lier aucune bibliothèque de
    // plus. À défaut, priorité la plus haute de la classe du processus.
    struct Priorite {
        HMODULE avrt=nullptr;
        HANDLE tache=nullptr;
        const char* installer(){
            using Inscrire=HANDLE(WINAPI*)(LPCWSTR,LPDWORD);
            if((avrt=LoadLibraryW(L"avrt.dll"))){
                const auto f=reinterpret_cast<Inscrire>(reinterpret_cast<void(*)()>(
                    GetProcAddress(avrt,"AvSetMmThreadCharacteristicsW")));
                DWORD indice=0;
                if(f&&(tache=f(L"Pro Audio",&indice)))return "MMCSS Pro Audio";
            }
            return SetThreadPriority(GetCurrentThread(),THREAD_PRIORITY_HIGHEST)?"priorité haute":"priorité normale";
        }
        ~Priorite(){
            using Rendre=BOOL(WINAPI*)(HANDLE);
            if(tache){
                const auto f=reinterpret_cast<Rendre>(reinterpret_cast<void(*)()>(
                    GetProcAddress(avrt,"AvRevertMmThreadCharacteristics")));
                if(f)f(tache);
            }
            if(avrt)FreeLibrary(avrt);
        }
    };
    void boucle(){
        Priorite priorite;
        classe=priorite.installer();
#ifdef BITUME_SON_X86
        // Les filtres et les rampes qui s'éteignent ne doivent pas coûter
        // le prix des nombres dénormalisés sur ce fil.
        _mm_setcsr(_mm_getcsr()|0x8040);
#endif
        const HRESULT com=CoInitializeEx(nullptr,COINIT_MULTITHREADED);
        {
            Microsoft::WRL::ComPtr<IMMDeviceEnumerator> liste;
            bool surveille=false;
            if(SUCCEEDED(com)&&SUCCEEDED(CoCreateInstance(__uuidof(MMDeviceEnumerator),nullptr,CLSCTX_INPROC_SERVER,
                                                          IID_PPV_ARGS(liste.GetAddressOf())))){
                veille.signal=change;
                surveille=SUCCEEDED(liste->RegisterEndpointNotificationCallback(&veille));
            }
            bool panne=false;
            int brefs=0;
            while(WaitForSingleObject(fin,0)==WAIT_TIMEOUT){
                frequenceMixeur=0;capaciteTampon=0;avanceTenue=0;
                synthese.portable=petits(liste.Get());
                integres=synthese.portable;
                const Sortie voulu=demande.load();
                Issue issue=Issue::Refus;
                // Trois flux perdus à peine ouverts valent un refus : ne pas
                // tourner sans fin sur une sortie qui démarre puis cale.
                if(liste&&voulu!=Sortie::WinMM&&brefs<3){
                    const uint64_t avant=trames.load(std::memory_order_relaxed);
                    if(voulu==Sortie::Brut)issue=partager(liste.Get(),true,"WASAPI brut");
                    const bool refuse=voulu==Sortie::Brut&&issue==Issue::Refus;
                    if(voulu!=Sortie::Brut||refuse)
                        issue=partager(liste.Get(),false,refuse?"WASAPI partagé (brut refusé)":"WASAPI partagé");
                    if(issue==Issue::Fin)break;
                    if(issue==Issue::Changement){
                        // Laisser la nouvelle sortie par défaut s'installer.
                        brefs=0;
                        if(WaitForSingleObject(fin,150)!=WAIT_TIMEOUT)break;
                        continue;
                    }
                    if(issue==Issue::Perte){
                        // Flux perdu en lecture : rouvrir le mode demandé,
                        // sans glisser vers WinMM tant que WASAPI s'ouvre.
                        perdus.fetch_add(1,std::memory_order_relaxed);
                        brefs=trames.load(std::memory_order_relaxed)-avant<2*hz?brefs+1:0;
                        if(WaitForSingleObject(fin,200)!=WAIT_TIMEOUT)break;
                        continue;
                    }
                }
                brefs=0;
                MMRESULT code=MMSYSERR_NOERROR;
                issue=diffuser(voulu==Sortie::WinMM,code);
                eteindre();
                if(issue==Issue::Fin)break;
                if(issue==Issue::Changement)continue;
                if(issue==Issue::Perte)perdus.fetch_add(1,std::memory_order_relaxed);
                if(!panne)std::fprintf(stderr,"BITUME — sortie audio indisponible (%u)\n",unsigned(code));
                panne=true;
                transport="Inactif";
                if(WaitForSingleObject(fin,2000)!=WAIT_TIMEOUT)break;
            }
            if(surveille)liste->UnregisterEndpointNotificationCallback(&veille);
            veille.signal=nullptr;
        }
        transport="Inactif";
        if(SUCCEEDED(com))CoUninitialize();
    }
public:
    const char* modeSortie()const{return transport.load();}
    UINT32 hzMixeur()const{return frequenceMixeur.load();}
    uint64_t tramesLivrees()const{return trames.load(std::memory_order_relaxed);}
    // Lecture sans verrou depuis le fil du jeu, pour le journal et les mesures.
    Etat etat()const{
        return {transport.load(),classe.load(),frequenceMixeur.load(),trames.load(std::memory_order_relaxed),
                vides.load(std::memory_order_relaxed),perdus.load(std::memory_order_relaxed),
                ouverts.load(std::memory_order_relaxed),cadence.load(),capaciteTampon.load(),avanceTenue.load(),
                integres.load()};
    }
    static constexpr const char* nomSortie(Sortie s){
        return s==Sortie::Brut?"brut":s==Sortie::WinMM?"winmm":"partage";
    }
    bool dedans=true;
    float moteurs=1,effets=1,aigus=1;
    // À changer quand la voiture écoutée change (coupes de la démonstration).
    unsigned oreille=0;
    Son()=default;
    Son(const Son&)=delete;
    Son& operator=(const Son&)=delete;
    ~Son(){fermer();}
    // Le mode ne vaut qu'à l'ouverture. Sans argument : WASAPI partagé
    // ordinaire, puis WinMM si WASAPI refuse d'ouvrir.
    void ouvrir(Sortie mode=Sortie::Automatique){
        if(fil.joinable())return;
        demande=mode;
        fin=CreateEventW(nullptr,TRUE,FALSE,nullptr);
        fait=CreateEventW(nullptr,FALSE,FALSE,nullptr);
        change=CreateEventW(nullptr,TRUE,FALSE,nullptr);
        if(fin&&fait&&change){
            try{fil=std::thread(&Son::boucle,this);return;}
            catch(const std::system_error&){}
        }
        fermer();
        std::fprintf(stderr,"BITUME — création du fil audio impossible\n");
    }
    // Arrêt sans blocage : le fil audio n'attend jamais plus d'une seconde
    // et relit la demande de fin à chaque réveil.
    void fermer(){
        if(fin)SetEvent(fin);
        if(fil.joinable())fil.join();
        for(HANDLE* h:{&fin,&fait,&change})if(*h){CloseHandle(*h);*h=nullptr;}
        audible=false;
    }
    void musique(bool titre,int canal=0){station=acoustique::Radio::selection(titre,canal);}
    static constexpr const char* stationRadio(int canal){return acoustique::Radio::nom(canal);}
    void emettre(const Course& course,float pluie,bool actif,float volume=1.f,
                 float longueur=0,const acoustique::Contact* sol=nullptr,
                 const acoustique::Detonation* flash=nullptr,const MicroDemo* micro=nullptr){
        audible=actif&&volume>0;
        auto c=acoustique::ecouter(course,pluie,actif,volume,longueur,sol,dedans,micro);
        if(flash)c.flash=actif?*flash:acoustique::Detonation{flash->numero,0,0,0};
        c.moteurs=acoustique::borner(moteurs);c.effets=acoustique::borner(effets);c.aigus=acoustique::borner(aigus);
        c.station=station;c.general=acoustique::borner(volume);c.oreille=oreille;
        if(station==acoustique::Radio::titre)c.moteurs*=.4f;
        derniere=c;
        consignes.publier(c);
    }
    // Silence demandé par le jeu (fenêtre réduite, veille) : moteurs, effets
    // et musique descendent par leurs rampes, les compteurs d'événements
    // sont conservés pour qu'aucun coup ancien ne rejoue à la reprise.
    void taire(){
        audible=false;
        auto c=derniere;
        c.gain=0;c.general=0;c.changement=false;
        consignes.publier(c);
    }
    bool klaxon(int timbre,float niveau=1.f,float pan=0.f){
        return audible&&ouvert.load()&&synthese.klaxons.jouer(timbre,niveau*effets,pan);
    }
};

} // namespace bitume
