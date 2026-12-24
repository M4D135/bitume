#pragma once
#include "Types.hpp"
#include "Klaxons.hpp"
#include "Claquements.hpp"
#include "Deflagrations.hpp"
#include "Radio.hpp"
#ifndef _WIN32
#include <AudioToolbox/AudioToolbox.h>
#endif
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <numbers>

namespace bitume {
namespace acoustique {
constexpr unsigned frequence=48000, taille=512;
static_assert(frequence==Pavillons::hz);
static_assert(frequence==TimbresEchappement::hz);
static_assert(frequence==Radio::hz);
constexpr float tour=6.28318530718f;
// Niveaux des sources reprises du graphe Web, avant le limiteur tanh du
// mixeur natif. Moteur et rivaux gardent les gains du Web, à moins de 2 dB
// de la valeur efficace des anciennes voix natives. Gomme, pluie, eau
// chassée et vent rendent la valeur efficace de l'ancienne source native à
// leur point de mesure (tests/rendu-son.cpp : dérive pleine, pluie 1,
// chaussée trempée et vent à 60 m/s). D'un effort à l'autre et d'une force
// de pluie à l'autre, les niveaux relatifs sont ceux du Web. Rapportées aux
// gains de son.js, la gomme est 8,7 dB au-dessus et la pluie 9,5 dB
// au-dessous ; l'eau et le vent gardent leurs lois de vitesse natives.
constexpr float niveauMoteur=1.f,niveauRival=1.35f,niveauGomme=1.409f;
constexpr float niveauPluie=.335f,niveauEau=.31f,niveauVent=.70f;
struct Contact {
    float gaz=0,derive=0,patinage=0,blocage=0,roulement=0,vibreurG=0,vibreurD=0;
    float choc=0;
    uint64_t numero=0;
};
struct Passage {
    // Régime entendu, Doppler compris : il fixe la hauteur de la voix.
    float regime=0,gauche=0,droite=0;
    // Ouverture des gaz et régime réel du rival, pour son passe-bas (coupure
    // de son.js). Sans régime réel, celui de la hauteur.
    float gaz=.5f,tours=0;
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
    // Change avec la voiture écoutée, aux coupes de la démonstration.
    unsigned oreille=0;
    // Facteur de qualité de la bande de gomme (reglerPneus de son.js) et
    // écoute depuis le poste : admission et râpe dedans, échappement dehors.
    float finesseGomme=2.4f;
    bool dedans=true;
    // reglerPneus tient deux bandes à la fois : crissement, frequenceGomme
    // et finesseGomme décrivent l'effort latéral, ces deux champs l'effort
    // longitudinal (roues motrices qui patinent ou roues bloquées).
    float longitudinal=0,frequenceLongitudinale=760;
    // Réglage « Aigus » du joueur, de 0 (sourd) à 1 (tel que composé).
    float aigus=1;
    // Écoute depuis une caméra fixe (bord de piste, poste) : la voiture
    // filmée est une source à distance et le vent de sa vitesse disparaît.
    float pose=0,propre=1,propreG=1,propreD=1;
    // Écho du lieu (tunnel, tribunes, bâtiments, arbres) : niveau et délai.
    float echo=0,echoDelai=.06f;
    // Explosions et feux des voitures alentour. Une épave n'a plus de moteur.
    std::array<Detonation,12> explosions{};
    Detonation flash{};
    Incendie feu{};
    bool eteint=false;
};
inline float borner(float x){return std::clamp(x,0.f,1.f);}
// Rampe d'un niveau vers sa cible, posée dessus à moins de −160 dB : un
// niveau qui s'éteint ne traîne pas de nombres dénormalisés dans les
// produits de chaque échantillon.
inline void glisser(float& x,float cible,float pas){
    x+=(cible-x)*pas;
    if(std::abs(cible-x)<1e-8f)x=cible;
}
inline Consigne ecouter(const Course& course,float pluie,bool actif,float volume=1.f,
                         float longueur=0,const Contact* sol=nullptr,bool dedans=true,
                         bool pose=false,float ecouteAvant=0,float ecouteCote=0,
                         float echo=0,float echoDelai=.06f) {
    const auto& p=course.pilotes[0];
    const float v=borner(std::abs(p.vitesse)/85);
    Consigne c{std::clamp(p.regime,3000.f,13000.f),0,v,0,borner(pluie),actif?.15f*borner(volume):0};
    c.changement=p.coupure>0;
    c.dedans=dedans;
    c.echo=borner(echo);c.echoDelai=std::clamp(echoDelai,.02f,.18f);
    if(p.echappement.genre==3)c.rupteur=p.echappement.numero;
    c.charge=p.coupure>0?0:borner(sol?sol->gaz:(p.regime-3400.f)/8500.f);
    c.frequenceGomme=880+530*v;
    c.roulement=v*c.pluie;
    if(sol){
        // reglerPneus de son.js : gains du Web rapportés à celui de la dérive
        // pleine (0,085 + 0,43). Frottement large à l'approche du pic et
        // sifflement serré en travers sur la bande latérale ; râpe grave des
        // roues motrices ou crissement aigu des roues bloquées sur l'autre.
        constexpr float pleine=.085f+.43f;
        const float effort=sol->derive,appui=borner((std::abs(p.vitesse)-1)/8);
        const float limite=borner((effort-.65f)/.35f),derive=borner((effort-1)/.65f);
        const float blocage=appui*borner(sol->blocage),patinage=borner(sol->patinage);
        c.crissement=appui*(.085f*limite+.43f*derive)/pleine;
        c.frequenceGomme=330+110*limite+1190*derive;
        c.finesseGomme=1.4f+3.4f*derive;
        c.longitudinal=std::max(.41f*patinage,.39f*blocage)/pleine;
        if(c.longitudinal>0)
            c.frequenceLongitudinale=std::lerp(650+200*patinage,2700+500*blocage,blocage/(blocage+patinage));
        c.vibreurG=appui*sol->vibreurG;c.vibreurD=appui*sol->vibreurD;
        c.roulement=v*borner(sol->roulement);
        c.choc=borner(sol->choc);c.numero=sol->numero;
    }else{
        // La route sans fin ne fournit pas les efforts aux roues de PhysX.
        c.crissement=borner((std::abs(p.volant)-.68f)*3.125f)*std::min(1.f,2.f*v);
    }
    if(pose){
        c.pose=1;
        const float ca=std::cos(p.lacet),sa=std::sin(p.lacet);
        const float dsE=-ecouteAvant,dE=-ecouteCote;
        const float dist=std::sqrt(dsE*dsE+dE*dE);
        const float pan=dist>1e-3f?std::clamp((dE*ca-dsE*sa)/dist,-.95f,.95f):0.f;
        c.propre=std::max(0.f,(1-dist/140)/(1+.045f*dist));
        c.propreG=1.41421356f*std::sqrt(.5f-.5f*pan);
        c.propreD=1.41421356f*std::sqrt(.5f+.5f*pan);
    }
    // Transmettre les compteurs même en pause. Un changement de caméra,
    // de volume ou de distance ne doit jamais rejouer un ancien coup.
    for(unsigned i=0;i<c.echappements.size();++i){
        c.echappements[i].numero=course.pilotes[i].echappement.numero;
        c.explosions[i].numero=unsigned(std::max(0,course.pilotes[i].explosions));
    }
    c.eteint=p.epave!=0;
    if(!actif)return c;
    if(!p.civil&&!p.epave)c.echappements[0]=ecouterEchappement(p.echappement,dedans);
    {
        const float distance=pose?std::sqrt(ecouteAvant*ecouteAvant+ecouteCote*ecouteCote):0;
        const float pan=pose?.5f*(c.propreD*c.propreD-c.propreG*c.propreG):0;
        c.explosions[0]=ecouterExplosion(p.explosions,distance,pan);
        ajouterFeu(c.feu,p.feu,distance,pan);
    }
    if(course.participants<=1)return c;
    // Cinq sources proches, jusqu'à 140 m : depuis un bord de piste on
    // entend la meute arriver bien avant qu'elle ne passe.
    struct Source{int rang=-1;float distance=140,avant=0,cote=0;};
    std::array<Source,5> proches{};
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
        const float dsE=ds-ecouteAvant,dE=d-ecouteCote;
        const float distance=std::sqrt(dsE*dsE+dE*dE);
        if(r.explosions||r.feu>0){
            const float pan=std::clamp((dE*ca-dsE*sa)/std::max(.001f,distance),-.95f,.95f);
            c.explosions[size_t(i)]=ecouterExplosion(r.explosions,distance,pan);
            ajouterFeu(c.feu,r.feu,distance,pan);
        }
        if(r.epave||r.regime<=0||distance>=proches.back().distance)continue;
        Source s{i,distance,dsE,dE};
        for(auto& q:proches)if(s.distance<q.distance)std::swap(s,q);
    }
    for(const auto& q:proches){
        if(q.rang<1)break;
        const auto& r=course.pilotes[q.rang];
        const float rayon=std::max(.001f,q.distance);
        const float pan=std::clamp((q.cote*ca-q.avant*sa)/rayon,-.95f,.95f);
        const float radial=pose?
            (r.vitesse*std::cos(r.lacet)*q.avant+r.vitesse*std::sin(r.lacet)*q.cote)/rayon:
            ((r.vitesse*std::cos(r.lacet)-p.vitesse*ca)*q.avant+
             (r.vitesse*std::sin(r.lacet)-p.vitesse*sa)*q.cote)/rayon;
        const float doppler=343.f/(343.f+std::clamp(radial,-115.f,115.f));
        const float niveau=(r.coupure>0?.20f:.42f)*std::max(0.f,1-q.distance/140)/(1+.045f*q.distance);
        // La course ne publie pas les gaz des rivaux. Le pilotage automatique
        // (commandesIA de course.js) n'ouvre jamais les gaz en freinant et les
        // tient ouverts en grand sous sa vitesse cible : fermés sous le feu
        // stop et pendant le passage du rapport, ouverts sinon. Il ne reste
        // d'écart qu'à vitesse tenue, où il les dose.
        const float tours=std::clamp(r.regime,1400.f,13000.f);
        c.rivaux[q.rang-1]={tours*doppler,
                            niveau*std::sqrt(.5f-.5f*pan),niveau*std::sqrt(.5f+.5f*pan),
                            r.coupure>0||r.feuStop?0.f:1.f,tours};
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

// Nœud BiquadFilter de Web Audio : mêmes formules (spécification Web Audio,
// d'après l'Audio EQ Cookbook), coefficients normalisés par a0. Le facteur
// des passe-bas et passe-haut est une résonance en décibels, comme sur le
// Web. Forme directe II transposée, stable quand les coefficients glissent.
struct Biquad {
    enum Genre { PasseBas, PasseHaut, PasseBande, Crete, PlateauAigu };
    float b0=1,b1=0,b2=0,a1=0,a2=0,z1=0,z2=0;
    void regler(Genre genre,double f,double q,double gainDb=0){
        const double w=2*std::numbers::pi*std::clamp(f,10.,.49*frequence)/frequence;
        const double c=std::cos(w),s=std::sin(w),A=std::pow(10.,gainDb/40);
        double B0=1,B1=0,B2=0,A0=1,A1=-2*c,A2=1;
        if(genre==PasseBas||genre==PasseHaut){
            const double alpha=s/(2*std::pow(10.,q/20)),k=genre==PasseBas?1-c:1+c;
            B0=B2=k/2;B1=genre==PasseBas?k:-k;A0=1+alpha;A2=1-alpha;
        }else if(genre==PasseBande){
            const double alpha=s/(2*q);
            B0=alpha;B2=-alpha;A0=1+alpha;A2=1-alpha;
        }else if(genre==Crete){
            const double alpha=s/(2*q);
            B0=1+alpha*A;B1=-2*c;B2=1-alpha*A;A0=1+alpha/A;A2=1-alpha/A;
        }else{
            // Pente unitaire : le facteur de qualité n'intervient pas.
            const double beta=std::numbers::sqrt2*s*std::sqrt(A);
            B0=A*((A+1)+(A-1)*c+beta);B1=-2*A*((A-1)+(A+1)*c);B2=A*((A+1)+(A-1)*c-beta);
            A0=(A+1)-(A-1)*c+beta;A1=2*((A-1)-(A+1)*c);A2=(A+1)-(A-1)*c-beta;
        }
        b0=float(B0/A0);b1=float(B1/A0);b2=float(B2/A0);a1=float(A1/A0);a2=float(A2/A0);
    }
    void copier(const Biquad& o){b0=o.b0;b1=o.b1;b2=o.b2;a1=o.a1;a2=o.a2;}
    float filtrer(float x){
        const float y=b0*x+z1;
        z1=b1*x-a1*y+z2;
        z2=b2*x-a2*y;
        return y;
    }
    // Module de la réponse à la fréquence f, pour les contrôles hors ligne.
    double reponse(double f)const{
        const double w=2*std::numbers::pi*f/frequence,c1=std::cos(w),s1=std::sin(w);
        const double c2=std::cos(2*w),s2=std::sin(2*w);
        return std::hypot(b0+b1*c1+b2*c2,b1*s1+b2*s2)/std::hypot(1+a1*c1+a2*c2,a1*s1+a2*s2);
    }
};

// Équilibre de la sortie, musique comprise, après tout le mélange. À 1 sur
// des enceintes ou un casque, rien n'est filtré : les échantillons passent
// tels quels. Les haut-parleurs d'un portable ne rendent presque rien sous
// 250 Hz ; privé de son grave, le même mélange y paraît criard. La première
// octave qu'ils savent rendre monte un peu et l'aigu recule.
class Equilibre {
    std::array<Biquad,2> aigu,medium;
    float recul=0,appui=0; // gains en place, en décibels
    unsigned reste=0;
public:
    static constexpr float attenuation=15,compensation=5,renfort=3;
    void appliquer(float* stereo,unsigned n,float aigus,bool portable){
        const float retrait=attenuation*(1-aigus)+(portable?compensation:0),gain=portable?renfort:0;
        if(!recul&&!appui&&!retrait&&!gain)return;
        for(unsigned i=0;i<n;++i){
            // Réglage changé : les gains y vont par crans d'un cinquième de
            // décibel toutes les 1,3 ms, sans claquement.
            if(!reste--){
                reste=63;
                if(recul!=retrait||appui!=gain){
                    recul+=std::clamp(retrait-recul,-.2f,.2f);appui+=std::clamp(gain-appui,-.2f,.2f);
                    aigu[0].regler(Biquad::PlateauAigu,2000,.7,-recul);medium[0].regler(Biquad::Crete,380,.8,appui);
                    aigu[1].copier(aigu[0]);medium[1].copier(medium[0]);
                }
            }
            for(int k=0;k<2;++k)stereo[2*i+k]=medium[k].filtrer(aigu[k].filtrer(stereo[2*i+k]));
        }
    }
};

// ondeMoteur et courbeTanh de src/son.js. Un cycle du douze-cylindres dure
// deux tours : 64 harmoniques de la fréquence de cycle, ordres d'allumage
// (12, 24…), demi-ordres d'un banc à l'autre (6, 18…), ordres pairs du
// vilebrequin et quelques impairs, phases tirées une fois, crête ramenée
// à 1 comme le fait createPeriodicWave. La table est construite sur le fil
// du jeu avant l'ouverture de la sortie. Seule la lecture est temps réel.
struct OndeMoteur {
    static constexpr unsigned points=4096,harmoniques=64,courbe=2048;
    std::array<float,harmoniques+1> spectre{};
    std::array<float,points+1> cycle{};
    std::array<float,courbe> saturation{};
    float efficace=0;
    OndeMoteur(){
        std::array<double,harmoniques+1> re{},im{};
        uint32_t x=0x2545F491u;
        for(unsigned k=1;k<=harmoniques;++k){
            const double v=k%12==0?.6/std::pow(k/12.,.9):k%6==0?.8/std::pow(k/6.,.85):
                k%4==0?.42/std::pow(k/4.,.6):k%2==0?.36/std::pow(k/2.,.5):.09/std::pow(double(k),.35);
            spectre[k]=float(v*(1+.22*std::sin(k*2.3)));
            x=(x^(x>>15))*0x2C1B3C6Du;
            const double phase=x/4294967296.*2*std::numbers::pi;
            re[k]=float(spectre[k]*std::cos(phase));im[k]=float(spectre[k]*std::sin(phase));
        }
        std::array<double,points> onde{};
        double pic=0,energie=0;
        for(unsigned i=0;i<points;++i){
            const double t=2*std::numbers::pi*i/points;
            for(unsigned k=1;k<=harmoniques;++k)onde[i]+=re[k]*std::cos(k*t)+im[k]*std::sin(k*t);
            pic=std::max(pic,std::abs(onde[i]));
        }
        for(unsigned i=0;i<points;++i){
            cycle[i]=float(onde[i]/pic);
            energie+=double(cycle[i])*cycle[i];
        }
        cycle[points]=cycle[0];
        efficace=float(std::sqrt(energie/points));
        const double k=2.2,plafond=std::tanh(k);
        for(unsigned i=0;i<courbe;++i)saturation[i]=float(std::tanh((i/(courbe-1.)*2-1)*k)/plafond);
    }
    static const OndeMoteur& banque(){static const OndeMoteur o;return o;}
    // phase en cycles, de 0 inclus à 1 exclu.
    float lire(double phase)const{
        const float p=float(phase)*points;
        const unsigned i=std::min(unsigned(p),points-1);
        return cycle[i]+(cycle[i+1]-cycle[i])*(p-float(i));
    }
    // WaveShaper : entrée bornée à ±1, interpolation linéaire de la courbe.
    float saturer(float x)const{
        const float v=(courbe-1)*.5f*(x+1);
        if(!(v>0))return saturation[0];
        if(v>=courbe-1)return saturation[courbe-1];
        const unsigned i=unsigned(v);
        return saturation[i]+(saturation[i+1]-saturation[i])*(v-float(i));
    }
};
// Période de recalcul des filtres asservis, comptée en échantillons depuis
// le départ de chaque source : le rendu ne dépend pas de la taille des blocs.
constexpr unsigned cadenceFiltres=32;

// voixRival de son.js : la même onde de cycle, corps à 170 Hz, passe-bas
// plus fermé que celui du joueur. Niveaux, panoramique et Doppler viennent
// de la consigne.
struct Voix {
    static const Biquad& patron(){
        static const Biquad b=[]{Biquad f;f.regler(Biquad::Crete,170,1.1,5);return f;}();
        return b;
    }
    double phase=0;
    float regime=0,tours=0,gauche=0,droite=0,gaz=.5f,coupe=0;
    unsigned horloge=0;
    Biquad corps=patron(),pb;
    void melanger(float* stereo,unsigned n,const Passage& r,const OndeMoteur& onde,float volume=1){
        const float reel=r.tours>0?r.tours:r.regime;
        if(!regime&&r.regime>0){regime=r.regime;tours=reel;gaz=r.gaz;}
        const float cible=r.regime>0?r.regime:regime,moteur=r.regime>0?reel:tours;
        const float ouverture=r.regime>0?r.gaz:gaz;
        for(unsigned i=0;i<n;++i){
            // Voix éteinte : l'état repart de zéro à l'échantillon où le
            // niveau s'annule, quelle que soit la taille des blocs.
            if(r.regime<=0&&gauche+droite<1e-5f){
                regime=tours=gauche=droite=coupe=0;gaz=.5f;horloge=0;
                corps.z1=corps.z2=pb.z1=pb.z2=0;
                return;
            }
            regime+=(cible-regime)*.002f;
            tours+=(moteur-tours)*.002f;
            glisser(gaz,ouverture,.002f);
            glisser(gauche,r.gauche,.0015f);
            glisser(droite,r.droite,.0015f);
            if(horloge++%cadenceFiltres==0){
                // Le Doppler déplace la hauteur, pas la coupure du moteur.
                const float f=.75f*std::clamp(700+2600*gaz+.22f*tours,600.f,6500.f);
                if(f!=coupe){coupe=f;pb.regler(Biquad::PasseBas,f,.8);}
            }
            // Fondamentale du cycle moteur : régime/120, Doppler compris.
            phase+=double(regime)/(120.*frequence);
            if(phase>=1)phase-=1;
            const float x=volume*niveauRival*pb.filtrer(corps.filtrer(.9f*onde.lire(phase)));
            stereo[i*2]+=x*gauche;stereo[i*2+1]+=x*droite;
        }
    }
};
// moteur() de son.js : deux bancs désaccordés de 9 cents qui battent,
// vibrato lent, sous-grave du vilebrequin, saturation qui suit les gaz
// (suréchantillonnée deux fois comme le WaveShaper du Web), résonances
// fixes d'échappement, de corps et d'admission, plateau adouci à 4 200 Hz,
// passe-bas asservi aux gaz et au régime, râpe de bruit hachée à la
// fréquence d'allumage.
struct V12 {
    // Demi-bande à quinze prises : repliement de la saturation sous
    // −64 dB jusqu'à 12 kHz, avant le passe-bas du moteur.
    static constexpr float prises[]={.3049208182f,-.0713346398f,.0197333782f,-.0033903477f};
    double phaseA=0,phaseB=0,phaseSub=0,phaseHachoir=0;
    float accordA=1,accordB=1,subAvant=0,coupe=0,poste=-1;
    std::array<float,16> ligne{};
    unsigned curseur=0;
    Biquad grave,echappement,corps,admission,doux,pb,rape;
    V12(){
        grave.regler(Biquad::PasseHaut,32,.7);
        corps.regler(Biquad::Crete,520,1.2,3);
        doux.regler(Biquad::PlateauAigu,4200,.7,-4);
        rape.regler(Biquad::PasseBande,2600,.9);
    }
    // instant en échantillons depuis le départ, interieur de 0 (dehors) à 1.
    void regler(uint64_t instant,float regime,float gaz,float interieur){
        const double t=double(instant)/frequence;
        const double cents=5*std::sin(2*std::numbers::pi*5.7*t)+7*std::sin(2*std::numbers::pi*.83*t);
        accordA=float(std::exp2(cents/1200));accordB=float(std::exp2((cents+9)/1200));
        const float f=std::clamp(1300+3400*gaz+.3f*regime,900.f,8500.f)*(1-.08f*interieur);
        if(f!=coupe){coupe=f;pb.regler(Biquad::PasseBas,f,.7);}
        if(interieur!=poste){
            poste=interieur;
            echappement.regler(Biquad::Crete,210,.9,9-2.5*interieur);
            admission.regler(Biquad::Crete,1400,2,1+2.5*interieur);
        }
    }
    float produire(const OndeMoteur& onde,float regime,float gaz,float interieur,float bruit){
        const float r=borner(regime/13000),cycle=regime/120;
        const float attaque=(1+1.9f*gaz)*(.8f+.4f*r);
        phaseSub+=double(2*cycle)/frequence;
        if(phaseSub>=1)phaseSub-=1;
        const float sub=(.07f+.26f*(1-r))*std::sin(tour*float(phaseSub));
        const double pasA=double(cycle)*accordA/(2.*frequence),pasB=double(cycle)*accordB/(2.*frequence);
        for(int demi=0;demi<2;++demi){
            phaseA+=pasA;if(phaseA>=1)phaseA-=1;
            phaseB+=pasB;if(phaseB>=1)phaseB-=1;
            const float grondement=demi?sub:.5f*(sub+subAvant);
            ligne[curseur++&15]=onde.saturer(attaque*(.55f*onde.lire(phaseA)+.45f*onde.lire(phaseB)+grondement));
        }
        subAvant=sub;
        auto lu=[&](unsigned recul){return ligne[(curseur-1-recul)&15];};
        float x=.5f*lu(7)+prises[0]*(lu(6)+lu(8))+prises[1]*(lu(4)+lu(10))+
                prises[2]*(lu(2)+lu(12))+prises[3]*(lu(0)+lu(14));
        x=doux.filtrer(admission.filtrer(corps.filtrer(echappement.filtrer(grave.filtrer(x)))));
        // Porte ouverte et fermée à chaque allumage, douze par cycle.
        phaseHachoir+=double(12*cycle)/frequence;
        if(phaseHachoir>=1)phaseHachoir-=1;
        const float porte=(.02f+.12f*gaz)*(.35f+.65f*r)*(.8f+.45f*interieur)+(phaseHachoir<.5?.5f:-.5f);
        x=pb.filtrer(x+porte*rape.filtrer(bruit));
        // Le gain de sortie est réduit car la saturation remonte le niveau.
        return (.5f+.4f*gaz)*.34f*x;
    }
};
struct Synthese {
    Klaxons klaxons;
    Claquements claquements;
    Deflagrations deflagrations;
    unsigned coupure=0;
    bool enPassage=false;
    uint64_t dernierRate=0;
    unsigned oreille=0;
    float allumage=1;
    Radio radio;
    const OndeMoteur& onde=OndeMoteur::banque();
    V12 v12;
    Equilibre equilibre;
    // Sortie sur les haut-parleurs d'un portable, dite par le fil audio.
    bool portable=false;
    float regime=4000, charge=0, vitesse=0, crissement=0, pluie=0, gain=0;
    float contact=0,interieur=1,pose=0;
    float gomme=880,finesse=2.4f,roulement=0,vibreurG=0,vibreurD=0,phaseBord=0;
    float longitudinal=0,gommeLongue=760;
    float impact=0,phaseChoc=0;
    uint64_t numero=0,horloge=0;
    std::array<Voix,11> rivaux{};
    uint32_t graine=495217u;
    // Écho court du lieu : deux retards mélangés, retour assourdi.
    std::array<float,8192> ligneEcho{};
    unsigned indexEcho=0;
    float niveauEcho=0,delaiEcho=.06f,retourEcho=0;
    Biquad sourdEchoG,sourdEchoD;
    // Bruits filtrés : pneus en deux bandes, pluie à trois bandes, eau
    // chassée par les pneus, air au casque. Une paire de filtres par oreille.
    Biquad bandeGomme,bandeLongue;
    std::array<Biquad,2> pluieAigue,pluieMedium,pluieGrave,eau,airHaut,airBas,airGrave;
    float reglageGomme=0,reglageFinesse=0,reglageLongue=0,reglageEau=0,reglageAir=0,reglagePluie=-1;
    float crepitement=0,averse=0,grondement=0;
    Synthese(){
        sourdEchoG.regler(Biquad::PasseBas,2600,.7);sourdEchoD.regler(Biquad::PasseBas,2600,.7);
        for(int k=0;k<2;++k){
            // Pas de passe-haut sur le crépitement : c'est la signature des souffles.
            pluieAigue[k].regler(Biquad::PasseBande,4600,.35);
            pluieMedium[k].regler(Biquad::PasseBande,1300,.45);
            pluieGrave[k].regler(Biquad::PasseBas,420,.7);
            airHaut[k].regler(Biquad::PasseHaut,110,.7);
            airGrave[k].regler(Biquad::PasseBas,420,.7);
        }
    }
    float bruit() {
        graine^=graine<<13; graine^=graine>>17; graine^=graine<<5;
        return float(graine>>8)*(1.f/8388608.f)-1.f;
    }
    // Filtres asservis aux grandeurs lissées, recalculés seulement quand
    // elles ont bougé.
    void regler(){
        v12.regler(horloge,regime,charge,interieur);
        // Passe-bande de crête unitaire, comme bruitPneus : le niveau suit la
        // largeur de la bande, plus fort quand elle monte ou s'élargit.
        if(gomme!=reglageGomme||finesse!=reglageFinesse){
            reglageGomme=gomme;reglageFinesse=finesse;
            bandeGomme.regler(Biquad::PasseBande,std::clamp(gomme,120.f,6000.f),std::clamp(finesse,.5f,8.f));
        }
        if(gommeLongue!=reglageLongue){
            reglageLongue=gommeLongue;
            bandeLongue.regler(Biquad::PasseBande,std::clamp(gommeLongue,120.f,6000.f),4);
        }
        // reglerRoulementMouille : la bande monte avec la vitesse, plus
        // sourde depuis le poste.
        const float allure=borner((85*vitesse-.5f)/58);
        const float f=(1300+2900*allure)*(1-interieur)+(850+1800*allure)*interieur;
        if(f!=reglageEau){
            reglageEau=f;
            eau[0].regler(Biquad::PasseBande,f,.62);eau[1].copier(eau[0]);
        }
        // reglerVent hors aspiration : le souffle s'ouvre avec la vitesse.
        const float air=2500+2000*borner((85*vitesse-8)/80);
        if(air!=reglageAir){
            reglageAir=air;
            airBas[0].regler(Biquad::PasseBas,air,.7);airBas[1].copier(airBas[0]);
        }
        // pluie() de son.js sans furie : crépitement, souffle et grondement
        // dosés par la force, départ continu depuis le silence.
        if(pluie!=reglagePluie){
            reglagePluie=pluie;
            const float maitre=niveauPluie*(.1f*std::min(1.f,pluie/.03f)+.3f*std::pow(pluie,.8f));
            crepitement=maitre*(.32f+.22f*pluie);
            averse=maitre*(.1f+.3f*pluie*pluie);
            grondement=maitre*(.04f+.3f*pluie*pluie);
        }
    }
    void rendre(float* stereo,unsigned n,const Consigne& cible) {
        // Autre voiture écoutée : ses compteurs deviennent la référence. Ni
        // choc, ni raté, ni détonation d'avant la coupe ne se rejoue.
        if(oreille!=cible.oreille){
            oreille=cible.oreille;
            numero=cible.numero;dernierRate=std::max(dernierRate,cible.rupteur);
            claquements.suivre(cible.echappements);
            deflagrations.suivre(cible.explosions);
            deflagrations.suivreFlash(cible.flash);
        }
        if(cible.gain>0){
            deflagrations.ecouter(cible.explosions);
            deflagrations.ecouterFlash(cible.flash);
        }else{
            deflagrations.suivre(cible.explosions);
            deflagrations.suivreFlash(cible.flash);
        }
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
        // Trames encore audibles. La rampe du gain fixe l'instant du silence :
        // les phases, les filtres et le hasard s'arrêtent à cet échantillon,
        // quelle que soit la taille des blocs demandés par la sortie.
        unsigned audibles=n;
        if(cible.gain<=0){
            coupure=0;allumage=1;
            klaxons.melanger(stereo,n,false);
            claquements.melanger(stereo,n,cible.echappements,0);
            float g=gain;
            for(audibles=0;audibles<n;++audibles){
                g+=(cible.gain-g)*.002f;
                if(g<1e-6f)break;
            }
        }
        const float poste=cible.dedans?1.f:0.f;
        for (unsigned i=0;i<audibles;++i) {
            // Les paramètres de course arrivent par image. Ramper les changements pour
            // éviter un clic à la coupure de boîte, à la reprise et pendant la pause.
            regime+=(cible.regime-regime)*.0014f;
            glisser(charge,cible.charge,.002f);
            glisser(vitesse,cible.vitesse,.0008f);
            glisser(crissement,cible.crissement,.001f);
            glisser(longitudinal,cible.longitudinal,.001f);
            // Une bande qui s'éteint garde son centre, comme sur le Web : elle
            // ne redescend pas vers le grave pendant son fondu.
            if(cible.crissement>0){
                gomme+=(cible.frequenceGomme-gomme)*.001f;
                finesse+=(cible.finesseGomme-finesse)*.001f;
            }
            if(cible.longitudinal>0)gommeLongue+=(cible.frequenceLongitudinale-gommeLongue)*.001f;
            glisser(pluie,cible.pluie,.0005f);
            glisser(roulement,cible.roulement,.001f);
            glisser(vibreurG,cible.vibreurG,.002f);
            glisser(vibreurD,cible.vibreurD,.002f);
            glisser(interieur,poste,.0002f);
            glisser(pose,cible.pose,.002f);
            if(horloge++%cadenceFiltres==0)regler();
            // Douze tirages par échantillon, quel que soit l'état : deux
            // instances qui reçoivent des consignes différentes gardent le
            // même hasard, et les sources ne se répondent pas entre elles.
            // Les trois bandes de la pluie ont chacune le leur, comme les
            // trois lectures décalées du Web : elles s'ajoutent en puissance.
            const float g=bruit(), d=bruit();
            const float eauG=bruit(),eauD=bruit(),airG=bruit(),airD=bruit();
            const float grain=bruit(),combustion=bruit();
            const float averseG=bruit(),averseD=bruit(),fondG=bruit(),fondD=bruit();
            contact+=.19f*(.5f*(g+d)-contact);
            if(coupure){
                --coupure;
                allumage=std::max(0.f,allumage-1.f/(frequence*.004f));
            }else if(cible.eteint)allumage=std::max(0.f,allumage-1.f/(frequence*.12f));
            else allumage=std::min(1.f,allumage+1.f/(frequence*.024f));
            const float moteur=allumage*niveauMoteur*v12.produire(onde,regime,charge,interieur,combustion);
            const float propre=std::lerp(1.f,cible.propre,pose);
            const float propreG=std::lerp(1.f,cible.propreG,pose)*propre;
            const float propreD=std::lerp(1.f,cible.propreD,pose)*propre;
            // Gomme : le même bruit dans les deux bandes, sans note.
            const float pneus=niveauGomme*(crissement*bandeGomme.filtrer(grain)+
                                           longitudinal*bandeLongue.filtrer(grain));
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
            const float vent=niveauVent*vitesse*vitesse;
            const float chassee=niveauEau*roulement*(1-.22f*interieur);
            const float hautG=airHaut[0].filtrer(airG),hautD=airHaut[1].filtrer(airD);
            const float souffle=vent*(1-pose);
            const float gauche=commun*propreG+
                souffle*(.20f*airBas[0].filtrer(hautG)+.04f*airGrave[0].filtrer(hautG))+
                crepitement*pluieAigue[0].filtrer(g)+averse*pluieMedium[0].filtrer(averseG)+
                grondement*pluieGrave[0].filtrer(fondG)+chassee*propreG*eau[0].filtrer(eauG)+
                bord*propreG*(vibreurG+.25f*vibreurD);
            const float droite=commun*propreD+
                souffle*(.20f*airBas[1].filtrer(hautD)+.04f*airGrave[1].filtrer(hautD))+
                crepitement*pluieAigue[1].filtrer(d)+averse*pluieMedium[1].filtrer(averseD)+
                grondement*pluieGrave[1].filtrer(fondD)+chassee*propreD*eau[1].filtrer(eauD)+
                bord*propreD*(vibreurD+.25f*vibreurG);
            stereo[2*i]=moteur*propreG*cible.moteurs+cible.effets*gauche;
            stereo[2*i+1]=moteur*propreD*cible.moteurs+cible.effets*droite;
        }
        if(cible.gain>0){
            klaxons.melanger(stereo,n,true);
            // Le mixeur natif limite la somme des sources avec tanh. Remonter
            // les transitoires avant cette limite, en conservant les rapports
            // entre les timbres Web, le volume moteur et la distance.
            claquements.melanger(stereo,n,cible.echappements,3.8f*cible.moteurs);
        }
        for(unsigned j=0;j<rivaux.size();++j)rivaux[j].melanger(stereo,audibles,cible.rivaux[j],onde,cible.moteurs);
        for(unsigned i=0;i<audibles;++i){
            gain+=(cible.gain-gain)*.002f;
            glisser(niveauEcho,cible.echo,.0008f);
            delaiEcho+=(cible.echoDelai-delaiEcho)*.0005f;
            float souffleG,souffleD;
            deflagrations.produire(cible.feu,souffleG,souffleD);
            float l=gain*(std::tanh(stereo[2*i])+cible.effets*souffleG);
            float r=gain*(std::tanh(stereo[2*i+1])+cible.effets*souffleD);
            if(niveauEcho>1e-4f){
                const unsigned d1=std::min<unsigned>(ligneEcho.size()/2-2,std::max<unsigned>(220,unsigned(delaiEcho*frequence)));
                const unsigned d2=std::min<unsigned>(ligneEcho.size()/2-2,std::max<unsigned>(220,unsigned(delaiEcho*1.65f*frequence)));
                const unsigned base=indexEcho*2;
                const unsigned p1=(base+ligneEcho.size()-2*d1)%ligneEcho.size();
                const unsigned p2=(base+ligneEcho.size()-2*d2)%ligneEcho.size();
                const float eG=sourdEchoG.filtrer(.72f*ligneEcho[p1]+.38f*ligneEcho[p2]);
                const float eD=sourdEchoD.filtrer(.72f*ligneEcho[p1+1]+.38f*ligneEcho[p2+1]);
                l+=niveauEcho*eG; r+=niveauEcho*eD;
                const float fb=niveauEcho*.32f;
                ligneEcho[base]=std::clamp(l*.18f+eG*fb,-1.2f,1.2f);
                ligneEcho[base+1]=std::clamp(r*.18f+eD*fb,-1.2f,1.2f);
            }else{
                ligneEcho[indexEcho*2]=0;ligneEcho[indexEcho*2+1]=0;
            }
            indexEcho=(indexEcho+1)%(ligneEcho.size()/2);
            stereo[2*i]=std::tanh(l);
            stereo[2*i+1]=std::tanh(r);
        }
        if(audibles<n){
            // Silence : rien ne rejoue à la reprise, ni choc ni voix de rival.
            impact=gain=vibreurG=vibreurD=crissement=longitudinal=roulement=0; rivaux={};
            deflagrations.taire();
            std::fill(stereo+2*audibles,stereo+2*n,0.f);
        }
        radio.melanger(stereo,n,cible.station,cible.general);
        equilibre.appliquer(stereo,n,cible.aigus,portable);
    }
};
} // namespace acoustique

#ifndef _WIN32
class Son {
    AudioQueueRef file=nullptr;
    acoustique::Synthese synthese;
    acoustique::Transmission consignes;
    acoustique::Consigne derniere{};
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
    float moteurs=1,effets=1,aigus=1;
    // À changer quand la voiture écoutée change (coupes de la démonstration).
    unsigned oreille=0;
    // Appels sur le fil jeu, avant emettre. Les notes et le séquenceur
    // ne sont manipulés que par le consommateur AudioQueue.
    void musique(bool titre,int canal=0){station=acoustique::Radio::selection(titre,canal);}
    static constexpr const char* stationRadio(int canal){return acoustique::Radio::nom(canal);}
    void emettre(const Course& course,float pluie,bool actif,float volume=1.f,
                 float longueur=0,const acoustique::Contact* sol=nullptr,
                 bool pose=false,float ecouteAvant=0,float ecouteCote=0,
                 float echo=0,float echoDelai=.06f,
                 const acoustique::Detonation* flash=nullptr) {
        audible=actif&&volume>0;
        auto c=acoustique::ecouter(course,pluie,actif,volume,longueur,sol,dedans,pose,ecouteAvant,ecouteCote,echo,echoDelai);
        if(flash)c.flash=actif?*flash:acoustique::Detonation{flash->numero,0,0,0};
        c.moteurs=acoustique::borner(moteurs);c.effets=acoustique::borner(effets);c.aigus=acoustique::borner(aigus);
        c.station=station;c.general=acoustique::borner(volume);c.oreille=oreille;
        if(station==acoustique::Radio::titre)c.moteurs*=.4f;
        derniere=c;
        consignes.publier(c);
    }
    // Silence demandé par le jeu : moteurs, effets et musique descendent par
    // leurs rampes, les compteurs d'événements sont conservés pour qu'aucun
    // coup ancien ne rejoue à la reprise. Même appel que sous Windows.
    void taire(){
        audible=false;
        auto c=derniere;
        c.gain=0;c.general=0;c.changement=false;
        consignes.publier(c);
    }
    bool klaxon(int timbre,float niveau=1.f,float pan=0.f){
        return audible&&ouvert.load()&&synthese.klaxons.jouer(timbre,niveau*effets,pan);
    }
    ~Son(){fermer();}
};
#endif
} // namespace bitume
