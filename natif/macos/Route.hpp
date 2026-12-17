#pragma once
#include "route/Generateur.hpp"
#include <future>
#include <memory>
#include <numbers>

namespace bitume {
namespace circulation {
// Même créneau déterministe et mêmes vitesses que src/trafic-civil.js.
inline uint32_t tirage(uint32_t graine,int64_t k,int sens){
    uint32_t h=(uint32_t(k)^graine)*0x45d9f3bu ^ uint32_t(sens)*0x85ebca6bu;
    h=(h^(h>>16))*0x7feb352du;h=(h^(h>>15))*0x846ca68bu;
    return h^(h>>16);
}
inline void actualiser(Course& co,const Circuit& c,uint32_t graine,double origine,double temps){
    // Dix emplacements fixes, cinq par sens. Une voiture ne change pas de
    // couleur lorsque sa voisine sort du champ. Les trous restent invisibles.
    for(size_t i=1;i<co.pilotes.size();i++)co.pilotes[i].arrive=true;
    co.participants=1;
    const double position=origine+co.pilotes.front().s;
    for(int sens:{-1,1}){
        const double vitesse=sens*((sens<0?15:14)+int(tirage(graine,0,2*sens)%6));
        const double decal=vitesse*temps,milieu=position-decal;
        const int64_t debut=std::floor((milieu-414)/215),fin=std::floor((milieu+414)/215);
        for(int64_t k=debut;k<=fin;k++){
            const uint32_t h=tirage(graine,k,sens);
            const double s=215*(k+.5)+((h>>16)/65536.-.5)*82+decal-origine;
            if(s<2.5||s>c.longueur-2.5)continue;
            int id=1+int((k%5+5)%5)*2+(sens>0);
            auto& p=co.pilotes[id];
            p=Pilote{};
            p.civil=1+int(h&1);p.s=float(s);
            p.vitesse=float(std::abs(vitesse));
            p.lacet=sens<0?std::numbers::pi_v<float>:0.f;
            p.d=sens*std::clamp(positionPiste(c,p.s).demiLargeur*.49f,1.55f,3.35f);
            co.participants=std::max(co.participants,id+1);
        }
    }
}
inline void contacts(Course& co){
    auto& p=co.pilotes[0];
    if(p.hauteur>1.52f)return;
    for(int i=1;i<co.participants;i++){
        const auto& q=co.pilotes[i];
        if(q.arrive)continue;
        const float ds=q.s-p.s,dd=q.d-p.d;
        const float longi=(q.civil==1?4.02f:4.29f)-std::abs(ds);
        const float lateral=.92f+pilotage::emprise(p)-std::abs(dd);
        if(longi<=0||lateral<=0)continue;
        // Corps cinématique. Le trafic garde son horaire. La monoplace
        // absorbe le différentiel de vitesse et se dégage côté chaussée.
        if(longi<lateral&&q.d>0&&ds>0){
            p.vitesse=std::min(p.vitesse,q.vitesse*.96f);
            p.s=std::max(0.f,p.s-longi);
        }else{
            float sens=std::abs(dd)>.05f?std::copysign(1.f,-dd):std::copysign(1.f,-q.d);
            p.d+=sens*lateral;
            if(q.d<0&&ds>0&&longi<1)p.vitesse*=.48f;
            if(p.lacet*sens<0)p.lacet*=-.2f;
        }
    }
}
// Le pied de 55 cm se trouve dans le dégagement, avant la glissière.
// La projection de la voiture suit son lacet, comme pour les contacts en piste.
inline void portique(Pilote& p,const Circuit& c,double origine,double pas){
    const double position=origine+p.s;
    const double borne=pas*std::round(position/pas);
    if(borne<pas||std::abs(position-borne)>2.8||p.hauteur>6.8f)return;
    const float nez=2.21f*std::abs(std::cos(p.lacet))+1.105f*std::abs(std::sin(p.lacet));
    if(std::abs(position-borne)>nez+.275f)return;
    const float bord=positionPiste(c,float(borne-origine)).demiLargeur+1.8f-.275f;
    const float limite=bord-pilotage::emprise(p);
    if(std::abs(p.d)<=limite)return;
    if(p.lacet*p.d>0)p.lacet*=-.2f;
    if(std::abs(p.d)>limite+.02f)p.vitesse*=.48f;
    p.d=std::copysign(limite,p.d);
}
} // namespace circulation

class RouteSansFin {
    std::filesystem::path dossier;
    std::shared_ptr<route::Generateur> generateur;
    route::Fenetre active;
    std::future<route::Fenetre> attente;
    uint32_t graine=1;
    int64_t trames=0;
    double ligne=230;
    void anticiper(){
        // Un seul appel à la fois sur le contexte JSC. L’ancienne scène reste
        // entièrement jouable pendant la construction de la suivante.
        attente=std::async(std::launch::async,[g=generateur,preparation=preparer](){
            @autoreleasepool {
                auto f=g->construire(@[]);
                if(preparation)f.installer=preparation(f.piste);
                return f;
            }
        });
    }
    void glisser(Course& co){
        auto futur=attente.get();
        const double abscisse=active.origine+co.pilotes[0].s;
        route::exiger(futur.origine<=abscisse&&futur.origine+futur.bascule>abscisse,
                      "raccord de fenêtre invalide");
        co.pilotes[0].s=float(abscisse-futur.origine);
        active=std::move(futur);
        if(active.installer){active.installer();active.installer={};}
        anticiper();
    }
public:
    route::Preparation preparer;
    double distance=0,restant=60,prochain=1500,lancement=220;
    int checkpoints=0;
    void charger(const std::filesystem::path& ressources){dossier=ressources;}
    void arreter(){
        // Ne pas abandonner une tâche détenant encore une référence au rendu.
        if(attente.valid()){attente.wait();attente={};}
        generateur.reset();active={};
    }
    ~RouteSansFin(){arreter();}
    const Circuit& piste()const{return active.piste;}
    double origine()const{return active.origine;}
    int64_t score()const{return std::llround(distance);}
    const std::string& biome()const{
        for(auto& t:active.troncons)if(distance<active.origine+t.fin)return t.nom;
        static const std::string vide;
        return active.troncons.empty()?vide:active.troncons.back().nom;
    }
    void demarrer(Course& co,uint32_t seed=1){
        arreter();
        graine=seed;trames=0;
        generateur=std::make_shared<route::Generateur>(dossier);
        active=generateur->construire(@[@(graine)]);
        depart(co,piste(),1,1);
        auto& p=co.pilotes[0];
        p.s=10;p.d=-2.4f;
        distance=p.s;lancement=220;ligne=distance+lancement;
        restant=60;prochain=active.checkpoint;checkpoints=0;
        circulation::actualiser(co,piste(),graine,origine(),0);
        anticiper();
    }
    Commandes automatique(const Course& co,float pluie)const{
        // La ligne du générateur reste la référence. Face aux civils,
        // conserver le couloir libre jusqu’au passage du dernier véhicule.
        Course seul=co;seul.participants=1;
        auto cmd=bitume::automatique(seul,piste(),pluie);
        const auto& p=co.pilotes[0];
        float v=p.vitesse,regard=9+.29f*v;
        float bas=-6,haut=6;
        for(int i=1;i<co.participants;i++){
            const auto& q=co.pilotes[i];
            if(q.arrive)continue;
            float ds=q.s-p.s,fermeture=v-std::copysign(q.vitesse,q.d);
            if(ds< -6||ds>13+std::max(4.f,fermeture)*2.4f)continue;
            if(q.d>0)haut=std::min(haut,q.d-2.35f);
            else bas=std::max(bas,q.d+2.35f);
        }
        if(bas> -6||haut<6){
            const auto a=positionPiste(piste(),p.s),b=positionPiste(piste(),p.s+regard);
            float k=pilotage::courbure(a,b,regard);
            float route=k/std::max(.55f,1.f-k*p.d)+pilotage::g*a.droitY/std::max(90.f,v*v);
            float max=pilotage::butee(v,pluie);
            float cible=p.d+regard*p.lacet+(cmd.direction*max-route)*.5f*regard*regard;
            float d=std::clamp(cible,bas,haut);
            cmd.direction=std::clamp(cmd.direction+2*(d-cible)/(regard*regard*max),-1.f,1.f);
        }
        return cmd;
    }
    bool pas(Course& co,Commandes cmd,float pluie){
        if(co.fini)return false;
        constexpr double dt=1./120;
        ++trames;
        auto& p=co.pilotes[0];
        const bool lance=lancement>0;
        if(lance)cmd.gaz=std::min(cmd.gaz,pilotage::limite((100.f/3.6f-p.vitesse)/(3.f/3.6f)));
        pilotage::integrer(p,piste(),cmd,float(dt),pluie);
        const bool bascule=p.s>=active.bascule;
        if(bascule)glisser(co);
        circulation::actualiser(co,piste(),graine,origine(),trames*dt);
        circulation::contacts(co);
        pilotage::rail(p,piste());
        circulation::portique(p,piste(),origine(),active.checkpoint);
        distance=std::max(distance,origine()+p.s);
        if(lance)lancement=std::max(0.,ligne-distance);
        else{
            co.temps+=dt;co.tempsTour=co.temps;
            while(distance>=prochain){
                ++checkpoints;
                prochain=(checkpoints+1.)*active.checkpoint;
            }
            restant=std::max(0.,60+checkpoints*35.-co.temps);
            if(restant<.5*dt){restant=0;co.fini=true;}
        }
        return bascule;
    }
};
}
