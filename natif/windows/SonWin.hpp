#pragma once
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <mmsystem.h>
#include <mmreg.h>
#include "../macos/Son.hpp"
#include <thread>
#include <system_error>

namespace bitume {

// Seule la sortie change sur Windows. Le même synthétiseur, ses banques
// de timbres et sa file de consignes restent partagés avec la version Mac.
class Son {
    static constexpr unsigned images=acoustique::taille,hz=acoustique::frequence;
    static_assert(hz==48000);
    struct Tampon {
        WAVEHDR entete{};
        std::array<float,2*images> stereo{};
        std::array<int16_t,2*images> pcm{};
        bool prepare=false,enFile=false;
    };
    acoustique::Synthese synthese;
    acoustique::Transmission consignes;
    std::array<Tampon,3> tampons{};
    HWAVEOUT sortie=nullptr;
    HANDLE fin=nullptr,fait=nullptr;
    std::atomic<bool> ouvert{false};
    std::thread fil;
    // Le choix de la station et les réglages appartiennent au fil du jeu.
    bool audible=false;
    int station=0;

    // Toutes les opérations WinMM sont effectuées sur le fil audio, y
    // compris à la perte ou à la reconnexion du périphérique par défaut.
    MMRESULT allumer(bool flottant){
        WAVEFORMATEX flux{};
        flux.wFormatTag=flottant?WAVE_FORMAT_IEEE_FLOAT:WAVE_FORMAT_PCM;
        flux.nChannels=2;
        flux.nSamplesPerSec=hz;
        flux.wBitsPerSample=flottant?32:16;
        flux.nBlockAlign=flux.nChannels*flux.wBitsPerSample/8;
        flux.nAvgBytesPerSec=hz*flux.nBlockAlign;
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
        return code;
    }
    MMRESULT diffuser(){
        bool flottant=true;
        auto code=allumer(flottant);
        if(code==WAVERR_BADFORMAT){
            eteindre();flottant=false;
            code=allumer(flottant);
        }
        if(code!=MMSYSERR_NOERROR)return code;
        HANDLE evenements[]={fin,fait};
        size_t suivant=0;
        for(;;){
            // Rétablir l'événement AVANT de vérifier les en-têtes pour ne
            // perdre aucune fin de tampon entre le contrôle et l'attente.
            ResetEvent(fait);
            // Plusieurs tampons peuvent être rendus d'un coup. Suivre la
            // file circulaire pour respecter la chronologie des échantillons.
            for(size_t i=0;i<tampons.size();++i){
                auto& t=tampons[suivant];
                if(t.enFile&&!(t.entete.dwFlags&WHDR_DONE))break;
                code=remplir(t,flottant);
                if(code!=MMSYSERR_NOERROR)return code;
                suivant=(suivant+1)%tampons.size();
            }
            ouvert=true;
            const auto reveil=WaitForMultipleObjects(2,evenements,FALSE,1000);
            if(reveil==WAIT_OBJECT_0)return MMSYSERR_NOERROR;
            if(reveil!=WAIT_OBJECT_0+1)return MMSYSERR_ERROR;
        }
    }
    void boucle(){
        bool panne=false;
        while(WaitForSingleObject(fin,0)==WAIT_TIMEOUT){
            const auto code=diffuser();
            eteindre();
            if(code==MMSYSERR_NOERROR)break;
            if(!panne)std::fprintf(stderr,"BITUME — sortie audio indisponible (%u)\n",unsigned(code));
            panne=true;
            if(WaitForSingleObject(fin,2000)!=WAIT_TIMEOUT)break;
        }
    }
public:
    bool dedans=true;
    float moteurs=1,effets=1;
    Son()=default;
    Son(const Son&)=delete;
    Son& operator=(const Son&)=delete;
    ~Son(){fermer();}
    void ouvrir(){
        if(fil.joinable())return;
        fin=CreateEventW(nullptr,TRUE,FALSE,nullptr);
        fait=CreateEventW(nullptr,TRUE,FALSE,nullptr);
        if(fin&&fait){
            try{fil=std::thread(&Son::boucle,this);return;}
            catch(const std::system_error&){}
        }
        fermer();
        std::fprintf(stderr,"BITUME — création du fil audio impossible\n");
    }
    void fermer(){
        if(fin)SetEvent(fin);
        if(fil.joinable())fil.join();
        if(fin){CloseHandle(fin);fin=nullptr;}
        if(fait){CloseHandle(fait);fait=nullptr;}
        audible=false;
    }
    void musique(bool titre,int canal=0){station=acoustique::Radio::selection(titre,canal);}
    static constexpr const char* stationRadio(int canal){return acoustique::Radio::nom(canal);}
    void emettre(const Course& course,float pluie,bool actif,float volume=1.f,
                 float longueur=0,const acoustique::Contact* sol=nullptr){
        audible=actif&&volume>0;
        auto c=acoustique::ecouter(course,pluie,actif,volume,longueur,sol,dedans);
        c.moteurs=acoustique::borner(moteurs);c.effets=acoustique::borner(effets);
        c.station=station;c.general=acoustique::borner(volume);
        if(station==acoustique::Radio::titre)c.moteurs*=.4f;
        consignes.publier(c);
    }
    bool klaxon(int timbre,float niveau=1.f,float pan=0.f){
        return audible&&ouvert.load()&&synthese.klaxons.jouer(timbre,niveau*effets,pan);
    }
};

} // namespace bitume
