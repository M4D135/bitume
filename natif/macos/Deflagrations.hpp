#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

// Explosion d'une voiture et ronflement de son incendie, communs à macOS et
// Windows. Tout est calculé : un claquement sec, un souffle dont la bande se
// referme, un grave qui descend de 62 à 27 Hz, puis les tôles qui retombent.
namespace bitume::acoustique {
struct Detonation {
    unsigned numero=0;        // explosions de cette voiture depuis le départ
    float gauche=0,droite=0;  // niveaux aux deux oreilles, nuls hors de portée
    float distance=0;         // en mètres : retard du son et perte des aigus
};
struct Incendie {float gauche=0,droite=0;};

// Une explosion s'entend à près d'un kilomètre, un feu à moins de cent mètres.
inline Detonation ecouterExplosion(int numero,float distance,float pan){
    const float niveau=distance<900?(1-distance/900)/(1+distance/70):0;
    return {unsigned(std::max(0,numero)),niveau*std::sqrt(1-pan),niveau*std::sqrt(1+pan),distance};
}
inline void ajouterFeu(Incendie& i,float feu,float distance,float pan){
    if(!(feu>0)||distance>=90)return;
    const float niveau=std::min(1.f,feu)*(1-distance/90)/(1+.14f*distance);
    i.gauche+=niveau*std::sqrt(1-pan);i.droite+=niveau*std::sqrt(1+pan);
}

class Deflagrations {
    static constexpr float hz=48000,duree=3.8f,plafond=1.8f;
    struct Voix {
        bool active=false;
        float t=0,gauche=0,droite=0,clarte=1;
        float claque=1,souffle=1,traine=1,grave=1,glissade=1;
        float phase=0,bande=0,sourd=0,choc=0,z1=0,z2=0;
    };
    std::array<Voix,4> voix{};
    std::array<unsigned,12> vus{};
    unsigned flashVu=0;
    uint32_t graine=2463534242u;
    float feuG=0,feuD=0,ronfle=0,houle=0,craque=0,avant=0;
    float bruit(){
        graine^=graine<<13;graine^=graine>>17;graine^=graine<<5;
        return float(graine>>8)*(1.f/8388608.f)-1.f;
    }
    static float fondu(float secondes){return std::exp(-1.f/(secondes*hz));}
    void amorcer(const Detonation& d){
        // La plus avancée des quatre voix laisse sa place.
        auto& v=*std::max_element(voix.begin(),voix.end(),[](const Voix& a,const Voix& b){
            return (a.active?a.t:1e9f)<(b.active?b.t:1e9f);});
        v={};
        v.active=true;v.t=-d.distance/343.f;
        v.gauche=d.gauche;v.droite=d.droite;v.clarte=std::exp(-d.distance/130.f);
    }
    float sonner(Voix& v){
        static const float claque=fondu(.011f),souffle=fondu(.27f),traine=fondu(1.05f),grave=fondu(.46f),glissade=fondu(.15f);
        const float t=v.t;v.t+=1.f/hz;
        if(t<0)return 0;
        if(t>duree){v.active=false;return 0;}
        const float n=bruit();
        // Deux passe-bas en série. Le gain compense la bande qui se referme.
        const float a=std::min(.4f,6.2831853f/hz*(210.f+(500.f+2300.f*v.clarte)*v.glissade));
        v.bande+=(n-v.bande)*a;v.sourd+=(v.bande-v.sourd)*a;
        const float air=v.sourd*std::sqrt(2.6f*(2-a)/a);
        v.phase+=6.2831853f/hz*(27.f+35.f*v.glissade);
        if(v.phase>6.2831853f)v.phase-=6.2831853f;
        // Tôles et vis qui retombent, de plus en plus rares.
        if(t>.32f&&bruit()>1-2*22/hz*std::max(0.f,1-(t-.32f)/2.2f))v.choc=.25f+.55f*std::abs(bruit());
        const float frappe=v.choc*n;v.choc*=.985f;
        const float tole=frappe+1.858f*v.z1-.945f*v.z2;v.z2=v.z1;v.z1=tole;
        const float x=std::min(1.f,t*600)*(1.55f*v.souffle+.42f*v.traine)*air+1.5f*v.grave*std::sin(v.phase)+
                      1.3f*v.claque*v.clarte*n+.10f*v.clarte*tole;
        v.claque*=claque;v.souffle*=souffle;v.traine*=traine;v.grave*=grave;v.glissade*=glissade;
        // Dernier dixième de seconde : la voix s'éteint sans clic.
        return plafond*std::tanh(x/plafond)*std::min(1.f,(duree-t)*10);
    }
public:
    // Voiture écoutée ou reprise après silence : ce qui a déjà sauté se tait.
    void suivre(const std::array<Detonation,12>& etat){
        for(size_t i=0;i<vus.size();++i)vus[i]=etat[i].numero;
    }
    void taire(){voix={};feuG=feuD=craque=0;}
    bool actives()const{
        return feuG>0||feuD>0||std::any_of(voix.begin(),voix.end(),[](const Voix& v){return v.active;});
    }
    // Une fois par bloc : départs demandés depuis le précédent.
    void ecouter(const std::array<Detonation,12>& etat){
        for(size_t i=0;i<vus.size();++i){
            if(etat[i].numero>vus[i]&&etat[i].gauche+etat[i].droite>1e-4f)amorcer(etat[i]);
            vus[i]=etat[i].numero;
        }
    }
    void suivreFlash(const Detonation& d){flashVu=d.numero;}
    void ecouterFlash(const Detonation& d){
        if(d.numero&&d.numero!=flashVu&&d.gauche+d.droite>1e-4f)amorcer(d);
        flashVu=d.numero;
    }
    // Un échantillon, ajouté à la sortie après la limite des autres sources :
    // une explosion couvre le moteur au lieu de se fondre dedans.
    void produire(const Incendie& cible,float& gauche,float& droite){
        gauche=droite=0;
        for(auto& v:voix)if(v.active){
            const float x=sonner(v);
            gauche+=v.gauche*x;droite+=v.droite*x;
        }
        if(cible.gauche<=0&&cible.droite<=0&&feuG<=0&&feuD<=0)return;
        feuG+=(cible.gauche-feuG)*.0004f;feuD+=(cible.droite-feuD)*.0004f;
        if(cible.gauche<=0&&feuG<1e-5f)feuG=0;
        if(cible.droite<=0&&feuD<1e-5f)feuD=0;
        const float n=bruit();
        ronfle+=(n-ronfle)*.019f;houle+=(bruit()-houle)*.0006f;
        if(bruit()>1-2*26/hz)craque=.3f+.7f*std::abs(bruit());
        const float feu=2.1f*ronfle*std::clamp(1+38*houle,.25f,1.9f)+.30f*craque*(n-avant);
        craque*=.9962f;avant=n;
        gauche+=feuG*feu;droite+=feuD*feu;
    }
};
}
