#pragma once
#include "Types.hpp"
#include <AudioToolbox/AudioToolbox.h>
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>

namespace bitume {
namespace acoustique {
constexpr unsigned frequence=48000, taille=512;
constexpr float tour=6.28318530718f;
struct Consigne {
    float regime, charge, vitesse, crissement, pluie, gain;
};
struct Synthese {
    float phase=0, regime=4000, charge=0, vitesse=0, crissement=0, pluie=0, gain=0;
    float air=0, souffle=0, eauG=0, eauD=0, contact=0, phaseGomme=0;
    uint32_t graine=495217u;
    float bruit() {
        graine^=graine<<13; graine^=graine>>17; graine^=graine<<5;
        return float(graine>>8)*(1.f/8388608.f)-1.f;
    }
    void rendre(float* stereo,unsigned n,const Consigne& cible) {
        for (unsigned i=0;i<n;++i) {
            // Les paramètres de course arrivent par image. Ramper les changements pour
            // éviter un clic à la coupure de boîte, à la reprise et pendant la pause.
            regime+=(cible.regime-regime)*.0014f;
            charge+=(cible.charge-charge)*.002f;
            vitesse+=(cible.vitesse-vitesse)*.0008f;
            crissement+=(cible.crissement-crissement)*.001f;
            pluie+=(cible.pluie-pluie)*.0005f;
            gain+=(cible.gain-gain)*.002f;
            if (gain<1e-6f && cible.gain==0) {stereo[i*2]=stereo[i*2+1]=0;continue;}
            const float g=bruit(), d=bruit();
            air+=.025f*(g-air); souffle+=.012f*(d-souffle);
            eauG+=.32f*(g-eauG); eauD+=.32f*(d-eauD);
            contact+=.19f*(.5f*(g+d)-contact);
            // V12 quatre temps, six allumages par tour. Les deux bancs de six
            // produisent aussi une composante d'ordre 3 et le vilebrequin l'ordre 1.
            phase+=tour*regime/(60.f*frequence)*(1.f+.014f*air);
            if (phase>=tour) phase-=tour;
            const float moteur=(.52f+.48f*charge)*(
                .20f*std::sin(phase)+.29f*std::sin(3*phase+.16f)+
                .31f*std::sin(6*phase+.3f*contact)+.105f*charge*std::sin(12*phase))+.12f*charge*contact;
            phaseGomme+=(880.f+vitesse*530.f+35.f*air)*tour/frequence;
            if (phaseGomme>tour) phaseGomme-=tour;
            const float pneus=crissement*(.16f*std::sin(phaseGomme)+.35f*contact);
            const float vent=.74f*vitesse*vitesse, eau=pluie*(.072f+.082f*vitesse);
            const float commun=moteur+pneus;
            stereo[2*i]=gain*std::tanh(commun+vent*air+eau*(g-eauG));
            stereo[2*i+1]=gain*std::tanh(commun+vent*souffle+eau*(d-eauD));
        }
    }
};
} // namespace acoustique

class Son {
    AudioQueueRef file=nullptr;
    acoustique::Synthese synthese;
    std::atomic<float> regime{4000}, charge{0}, vitesse{0}, crissement{0}, eau{0}, gain{0};
    std::atomic<bool> ouvert{false};
    static void rappel(void* objet,AudioQueueRef q,AudioQueueBufferRef b) {
        auto& s=*static_cast<Son*>(objet);
        if (!s.ouvert.load()) return;
        s.synthese.rendre(static_cast<float*>(b->mAudioData),acoustique::taille,
            {s.regime.load(),s.charge.load(),s.vitesse.load(),s.crissement.load(),s.eau.load(),s.gain.load()});
        b->mAudioDataByteSize=b->mAudioDataBytesCapacity;
        AudioQueueEnqueueBuffer(q,b,0,nullptr);
    }
    void fermer() {
        ouvert=false;
        if (file) {AudioQueueStop(file,true); AudioQueueDispose(file,true); file=nullptr;}
    }
public:
    void ouvrir() {
        if (file) return;
        AudioStreamBasicDescription fmt{};
        fmt.mFormatID=kAudioFormatLinearPCM;
        fmt.mFormatFlags=kAudioFormatFlagsNativeFloatPacked;
        fmt.mSampleRate=acoustique::frequence;
        fmt.mBitsPerChannel=32; fmt.mChannelsPerFrame=2;
        fmt.mFramesPerPacket=1;
        fmt.mBytesPerPacket=fmt.mBytesPerFrame=2*sizeof(float);
        OSStatus erreur=AudioQueueNewOutput(&fmt,rappel,this,nullptr,nullptr,0,&file);
        for (int i=0;!erreur&&i<3;i++) {
            AudioQueueBufferRef b=nullptr;
            erreur=AudioQueueAllocateBuffer(file,acoustique::taille*fmt.mBytesPerFrame,&b);
            if (erreur) break;
            auto* p=static_cast<float*>(b->mAudioData);
            std::fill_n(p,acoustique::taille*2,0.f);
            b->mAudioDataByteSize=b->mAudioDataBytesCapacity;
            erreur=AudioQueueEnqueueBuffer(file,b,0,nullptr);
        }
        if (!erreur) {ouvert=true; erreur=AudioQueueStart(file,nullptr);}
        if (erreur) {fermer(); std::fprintf(stderr,"BITUME — sortie audio indisponible (%d)\n",int(erreur));}
    }
    void emettre(const Course& course,float pluie,bool actif) {
        const Pilote& p=course.pilotes[0];
        const float v=std::clamp(p.vitesse/85.f,0.f,1.f);
        regime=std::clamp(p.regime,3000.f,13000.f);
        charge=p.coupure>0?0.f:std::clamp((p.regime-3400.f)/8500.f,0.f,1.f);
        crissement=std::clamp((std::abs(p.volant)-.68f)*3.125f,0.f,1.f)*std::min(1.f,2.f*v);
        vitesse=v; eau=std::clamp(pluie,0.f,1.f);
        gain=actif?.15f:0.f;
    }
    ~Son(){fermer();}
};
} // namespace bitume
