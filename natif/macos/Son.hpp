#pragma once
#include "Types.hpp"
#include "Klaxons.hpp"
#include "Claquements.hpp"
#include "Radio.hpp"
#ifndef _WIN32
#include <AudioToolbox/AudioToolbox.h>
#endif
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>

namespace bitume {
namespace acoustique {
constexpr unsigned frequence=48000, taille=512;
static_assert(frequence==Pavillons::hz);
static_assert(frequence==TimbresEchappement::hz);
static_assert(frequence==Radio::hz);
constexpr float tour=6.28318530718f;
struct Contact {
    float gaz=0,derive=0,patinage=0,blocage=0,roulement=0,vibreurG=0,vibreurD=0;
    float choc=0;
    uint64_t numero=0;
};
struct Passage {
    float regime=0,gauche=0,droite=0;
};
struct Consigne {
    float regime, charge, vitesse, crissement, pluie, gain;
    float moteurs=1,effets=1;
    float frequenceGomme=880,roulement=0,vibreurG=0,vibreurD=0,choc=0;
    uint64_t numero=0;
    std::array<Passage,11> rivaux{};
    int station=0;
    float general=1;
    std::array<Claquement,12> echappements{};
    bool changement=false;
    uint64_t rupteur=0;
};
inline float borner(float x){return std::clamp(x,0.f,1.f);}
inline Consigne ecouter(const Course& course,float pluie,bool actif,float volume=1.f,
                         float longueur=0,const Contact* sol=nullptr,bool dedans=true) {
    const auto& p=course.pilotes[0];
    const float v=borner(std::abs(p.vitesse)/85);
    Consigne c{std::clamp(p.regime,3000.f,13000.f),0,v,0,borner(pluie),actif?.15f*borner(volume):0};
    c.changement=p.coupure>0;
    if(p.echappement.genre==3)c.rupteur=p.echappement.numero;
    c.charge=p.coupure>0?0:borner(sol?sol->gaz:(p.regime-3400.f)/8500.f);
    c.frequenceGomme=880+530*v;
    c.roulement=v*c.pluie;
    if(sol){
        const float effort=sol->derive,appui=borner((std::abs(p.vitesse)-1)/8);
        const float limite=borner((effort-.65f)/.35f),derive=borner((effort-1)/.65f);
        const float travers=appui*(.17f*limite+.83f*derive);
        const float blocage=appui*borner(sol->blocage),patinage=borner(sol->patinage);
        c.crissement=std::max({travers,.82f*patinage,.78f*blocage});
        c.frequenceGomme=c.crissement==travers?330+110*limite+1190*derive:
            blocage>patinage?2700+500*blocage:650+200*patinage;
        c.vibreurG=appui*sol->vibreurG;c.vibreurD=appui*sol->vibreurD;
        c.roulement=v*borner(sol->roulement);
        c.choc=borner(sol->choc);c.numero=sol->numero;
    }else{
        // La route sans fin ne fournit pas les efforts aux roues de PhysX.
        c.crissement=borner((std::abs(p.volant)-.68f)*3.125f)*std::min(1.f,2.f*v);
    }
    // Transmettre les compteurs même en pause. Un changement de caméra,
    // de volume ou de distance ne doit jamais rejouer un ancien coup.
    for(unsigned i=0;i<c.echappements.size();++i)
        c.echappements[i].numero=course.pilotes[i].echappement.numero;
    if(!actif)return c;
    if(!p.civil)c.echappements[0]=ecouterEchappement(p.echappement,dedans);
    if(course.participants<=1)return c;
    // Trois sources proches. L'indice de la voiture reste stable lors des
    // dépassements et la voix sortante s'éteint sans voler celle d'un voisin.
    struct Source{int rang=-1;float distance=60,avant=0,cote=0;};
    std::array<Source,3> proches{};
    const float ca=std::cos(p.lacet),sa=std::sin(p.lacet);
    for(int i=1;i<std::min(12,course.participants);i++){
        const auto& r=course.pilotes[i];
        float ds=r.s-p.s;
        if(longueur>0){
            if(ds>longueur*.5f)ds-=longueur;
            else if(ds<-longueur*.5f)ds+=longueur;
        }
        const float d=r.d-p.d;
        // Budget indépendant des trois moteurs. Le son traverse la ligne
        // de chronométrage sans sauter d'un côté à l'autre de la piste.
        if(!r.civil && r.echappement.numero){
            const float distance=std::sqrt(ds*ds+d*d);
            const float pan=(d*ca-ds*sa)/std::max(.001f,distance);
            c.echappements[i]=ecouterEchappement(r.echappement,false,distance,pan);
        }
        if(r.regime<=0||std::abs(ds)>=proches.back().distance)continue;
        Source s{i,std::sqrt(ds*ds+d*d),ds,d};
        for(auto& q:proches)if(s.distance<q.distance)std::swap(s,q);
    }
    for(const auto& q:proches){
        if(q.rang<1)break;
        const auto& r=course.pilotes[q.rang];
        const float rayon=std::sqrt(1+q.distance*q.distance);
        const float pan=std::clamp((q.cote*ca-q.avant*sa)/rayon,-.95f,.95f);
        const float radial=((r.vitesse*std::cos(r.lacet)-p.vitesse*ca)*q.avant+
                            (r.vitesse*std::sin(r.lacet)-p.vitesse*sa)*q.cote)/rayon;
        const float doppler=343.f/(343.f+std::clamp(radial,-115.f,115.f));
        const float niveau=(r.coupure>0?.14f:.29f)*(1-q.distance/60)/(1+.095f*q.distance);
        c.rivaux[q.rang-1]={std::clamp(r.regime,1400.f,13000.f)*doppler,
                            niveau*std::sqrt(.5f-.5f*pan),niveau*std::sqrt(.5f+.5f*pan)};
    }
    return c;
}

// Un producteur (jeu) et un consommateur (AudioQueue). À tout moment,
// chacun détient une case privée. Seule la troisième est échangée.
// Une impulsion et son numéro arrivent nécessairement dans le même bloc.
class Transmission {
    std::array<Consigne,3> cases{};
    unsigned jeu=0,audio=1;
    std::atomic<unsigned> milieu{2};
    static constexpr unsigned neuf=4;
    static_assert(std::atomic<unsigned>::is_always_lock_free);
public:
    void publier(const Consigne& c){
        cases[jeu]=c;
        jeu=milieu.exchange(jeu|neuf,std::memory_order_acq_rel)&3;
    }
    const Consigne& lire(){
        if(milieu.load(std::memory_order_relaxed)&neuf)
            audio=milieu.exchange(audio,std::memory_order_acq_rel)&3;
        return cases[audio];
    }
};

struct Voix {
    float phase=0,regime=0,gauche=0,droite=0;
    void melanger(float* stereo,unsigned n,const Passage& r,float volume=1){
        if(r.regime<=0&&gauche+droite<1e-5f){regime=gauche=droite=0;return;}
        if(!regime)regime=r.regime;
        const float cible=r.regime>0?r.regime:regime;
        for(unsigned i=0;i<n;++i){
            regime+=(cible-regime)*.002f;
            gauche+=(r.gauche-gauche)*.0015f;
            droite+=(r.droite-droite)*.0015f;
            phase+=tour*regime/(20.f*frequence);
            if(phase>=tour)phase-=tour;
            // Une seule évaluation pour les ordres 3, 6 et 12.
            const float a=std::cos(phase),b=2*a*a-1;
            const float x=volume*(.31f*a+.54f*b+.15f*(2*b*b-1));
            stereo[i*2]+=x*gauche;stereo[i*2+1]+=x*droite;
        }
    }
};
struct Synthese {
    Klaxons klaxons;
    Claquements claquements;
    unsigned coupure=0;
    bool enPassage=false;
    uint64_t dernierRate=0;
    float allumage=1;
    Radio radio;
    float phase=0, regime=4000, charge=0, vitesse=0, crissement=0, pluie=0, gain=0;
    float air=0, souffle=0, eauG=0, eauD=0, contact=0, phaseGomme=0;
    float gomme=880,roulement=0,vibreurG=0,vibreurD=0,phaseBord=0;
    float impact=0,phaseChoc=0;
    uint64_t numero=0;
    std::array<Voix,11> rivaux{};
    uint32_t graine=495217u;
    float bruit() {
        graine^=graine<<13; graine^=graine>>17; graine^=graine<<5;
        return float(graine>>8)*(1.f/8388608.f)-1.f;
    }
    void rendre(float* stereo,unsigned n,const Consigne& cible) {
        if(cible.numero&&numero!=cible.numero){
            numero=cible.numero;
            if(cible.gain>0&&cible.choc>0){impact=cible.choc;phaseChoc=0;}
        }
        // Le V12 seul se tait au passage du rapport, comme dans coupureMoteur
        // du jeu Web. Compter en échantillons, indépendamment du nombre
        // d'images et de la taille des blocs demandés par AudioQueue.
        const bool rupteur=cible.rupteur>dernierRate;
        if(rupteur)dernierRate=cible.rupteur;
        if(((cible.changement&&!enPassage)||rupteur)&&cible.gain>0)coupure=frequence*40/1000;
        enPassage=cible.changement;
        if(cible.gain<=0){
            coupure=0;allumage=1;
            klaxons.melanger(stereo,n,false);
            claquements.melanger(stereo,n,cible.echappements,0);
        }
        if(cible.gain<=0&&gain<1e-6f){
            impact=gain=vibreurG=vibreurD=crissement=roulement=0; rivaux={};
            std::fill_n(stereo,n*2,0.f);
            radio.melanger(stereo,n,cible.station,cible.general);
            return;
        }
        for (unsigned i=0;i<n;++i) {
            // Les paramètres de course arrivent par image. Ramper les changements pour
            // éviter un clic à la coupure de boîte, à la reprise et pendant la pause.
            regime+=(cible.regime-regime)*.0014f;
            charge+=(cible.charge-charge)*.002f;
            vitesse+=(cible.vitesse-vitesse)*.0008f;
            crissement+=(cible.crissement-crissement)*.001f;
            gomme+=(cible.frequenceGomme-gomme)*.001f;
            pluie+=(cible.pluie-pluie)*.0005f;
            roulement+=(cible.roulement-roulement)*.001f;
            vibreurG+=(cible.vibreurG-vibreurG)*.002f;
            vibreurD+=(cible.vibreurD-vibreurD)*.002f;
            const float g=bruit(), d=bruit();
            air+=.025f*(g-air); souffle+=.012f*(d-souffle);
            eauG+=.32f*(g-eauG); eauD+=.32f*(d-eauD);
            contact+=.19f*(.5f*(g+d)-contact);
            // V12 quatre temps, six allumages par tour. Les deux bancs de six
            // produisent aussi une composante d'ordre 3 et le vilebrequin l'ordre 1.
            phase+=tour*regime/(60.f*frequence)*(1.f+.014f*air);
            if (phase>=tour) phase-=tour;
            if(coupure){
                --coupure;
                allumage=std::max(0.f,allumage-1.f/(frequence*.004f));
            }else allumage=std::min(1.f,allumage+1.f/(frequence*.024f));
            const float moteur=allumage*((.52f+.48f*charge)*(
                .20f*std::sin(phase)+.29f*std::sin(3*phase+.16f)+
                .31f*std::sin(6*phase+.3f*contact)+.105f*charge*std::sin(12*phase))+.12f*charge*contact);
            phaseGomme+=(gomme+35.f*air)*tour/frequence;
            if (phaseGomme>tour) phaseGomme-=tour;
            const float pneus=crissement*(.16f*std::sin(phaseGomme)+.35f*contact);
            const float vent=.74f*vitesse*vitesse, eau=.072f*pluie+.082f*roulement;
            float commun=pneus;
            if(impact>1e-5f){
                // Attaque brève de la carrosserie, puis résonance assourdie.
                phaseChoc+=(68+93*impact)*tour/frequence;
                commun+=impact*(.55f*std::sin(phaseChoc)+1.55f*contact+.4f*impact*(g+d));
                impact*=.99958f;
            }
            // LONGUEUR_ONDE_VIBREUR de chaussee.js, sur le côté en appui.
            phaseBord+=vitesse*85/(2.4f*frequence);
            if(phaseBord>=1)phaseBord-=1;
            const float bord=(1-4*std::abs(phaseBord-.5f))*(.16f+.28f*contact);
            stereo[2*i]=moteur*cible.moteurs+cible.effets*(commun+vent*air+eau*(g-eauG)+.16f*roulement*eauG+bord*(vibreurG+.25f*vibreurD));
            stereo[2*i+1]=moteur*cible.moteurs+cible.effets*(commun+vent*souffle+eau*(d-eauD)+.16f*roulement*eauD+bord*(vibreurD+.25f*vibreurG));
        }
        if(cible.gain>0){
            klaxons.melanger(stereo,n,true);
            // Le mixeur natif limite la somme des sources avec tanh. Remonter
            // les transitoires avant cette limite, en conservant les rapports
            // entre les timbres Web, le volume moteur et la distance.
            claquements.melanger(stereo,n,cible.echappements,3.8f*cible.moteurs);
        }
        for(unsigned j=0;j<rivaux.size();++j)rivaux[j].melanger(stereo,n,cible.rivaux[j],cible.moteurs);
        for(unsigned i=0;i<n;++i){
            gain+=(cible.gain-gain)*.002f;
            if(gain<1e-6f&&cible.gain==0){gain=0;std::fill(stereo+2*i,stereo+2*n,0.f);break;}
            stereo[2*i]=gain*std::tanh(stereo[2*i]);
            stereo[2*i+1]=gain*std::tanh(stereo[2*i+1]);
        }
        radio.melanger(stereo,n,cible.station,cible.general);
    }
};
} // namespace acoustique

#ifndef _WIN32
class Son {
    AudioQueueRef file=nullptr;
    acoustique::Synthese synthese;
    acoustique::Transmission consignes;
    std::atomic<bool> ouvert{false};
    bool audible=false;
    int station=0;
    static void rappel(void* objet,AudioQueueRef q,AudioQueueBufferRef b) {
        auto& s=*static_cast<Son*>(objet);
        if (!s.ouvert.load()) return;
        s.synthese.rendre(static_cast<float*>(b->mAudioData),acoustique::taille,s.consignes.lire());
        b->mAudioDataByteSize=b->mAudioDataBytesCapacity;
        AudioQueueEnqueueBuffer(q,b,0,nullptr);
    }
    void fermer() {
        ouvert=false;
        if (file) {AudioQueueStop(file,true); AudioQueueDispose(file,true); file=nullptr;}
    }
public:
    bool dedans=true;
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
    float moteurs=1,effets=1;
    // Appels sur le fil jeu, avant emettre. Les notes et le séquenceur
    // ne sont manipulés que par le consommateur AudioQueue.
    void musique(bool titre,int canal=0){station=acoustique::Radio::selection(titre,canal);}
    static constexpr const char* stationRadio(int canal){return acoustique::Radio::nom(canal);}
    void emettre(const Course& course,float pluie,bool actif,float volume=1.f,
                 float longueur=0,const acoustique::Contact* sol=nullptr) {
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
    ~Son(){fermer();}
};
#endif
} // namespace bitume
