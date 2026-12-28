#pragma once
#include "Cadence.hpp"
#include "Interface.hpp"
#include "Realisateur.hpp"
#include "Rendu.hpp"
#include "Simulation.hpp"
#include "SonWin.hpp"
#include <random>

namespace bitume {
inline acoustique::Detonation flashAudio(const Circuit& piste,const Pilote& ecoute,const SceneAnimee& scene){
    if(!scene.flashNum)return {};
    const auto f=orientation(piste,ecoute);
    const V delta=scene.flashPos-f.p;
    const float dist=simd_length(delta);
    const float pan=dist>1e-3f?std::clamp(simd_dot(delta,f.d)/dist,-.95f,.95f):0.f;
    return acoustique::ecouterExplosion(int(scene.flashNum),dist,pan);
}
// Démonstration de l'accueil : après cinq secondes sans geste, l'ordinateur
// court une épreuve entière, puis une autre, sur les neuf circuits et la Route
// sans fin. Le réalisateur est celui de macOS, et la séance suit
// macos/Demo.hpp. Elle emprunte le moteur de simulation, libre dans les menus,
// avec sa propre Course : ni les chronos, ni la coupe, ni la sélection du
// joueur n'en savent rien.
class Demo {
    regie::Attente attente;
    double reste=0;             // pas de 1/120 s encore dus à l'écran
    int ecoutee=-1;
    unsigned coupe=0;
    float pluie=0;
public:
    // Ce que la boucle du jeu lui prête. « decor » est le circuit chargé, ou
    // -1 pour la Route sans fin, dont « fenetre » compte les raccords.
    struct Scene {
        Simulation& sim;
        Rendu& r;
        Son& son;
        Interface& ui;
        const std::vector<Circuit>& pistes;
        int& decor;
        uint64_t& fenetre;
    };
    bool active=false;          // la scène de la démonstration est à l'image
    bool chargement=false;      // annoncé sur cette image, fait avant la suivante
    bool sortie=false;          // un geste la quitte, au prochain tour de boucle
    int circuit=0,compte=0;
    regie::Tournee tournee{{std::random_device{}()}};
    regie::Realisateur realisateur;
    Course course{};

    bool occupee()const{return active||chargement;}
    bool route()const{return circuit==regie::routeSansFin;}
    const Circuit& piste(const Scene& v)const{return route()?v.sim.pisteRoute():v.pistes.at(size_t(circuit));}
    // Un geste relance l'attente. Pendant la démonstration, il ramène à
    // l'accueil et ne commande rien d'autre : l'appelant ignore l'événement.
    bool geste(double t){
        attente.geste(t);compte=0;
        sortie=occupee();
        return sortie;
    }
    // L'accueil resté seul : le compte à rebours, puis l'annonce du chargement.
    void patienter(double t){
        if(occupee())return;
        if(!attente.armee)attente.geste(t);
        chargement=attente.echue(t);
        compte=chargement?0:attente.secondes(t);
    }
    std::string annonce()const{
        return chargement?"Chargement de la démo":compte?ui::fmt("Démo dans %d s",compte):"";
    }
    void lancer(const Scene& v,uint32_t graine=std::random_device{}()){
        auto& sim=v.sim;
        v.son.taire();
        chargement=false;reste=0;compte=0;
        circuit=tournee.suivante();
        course={};pluie=v.ui.pluie;
        sim.saison=v.ui.saison;sim.vent=v.ui.vent;sim.difficulte=regie::difficulte;
        sim.niveau=1;sim.aide=-1;sim.manuelle=false;sim.feux=!route();
        sim.pneusDepart={-1,-1,-1,-1};sim.graine=graine;
        sim.apresPas={};
        if(route())sim.demarrerRoute(course,sim.graine,pluie);
        else sim.depart(course,v.pistes.at(size_t(circuit)),12,regie::tours,pluie);
        meubler(v);
        v.r.traces={};v.r.gerbes.effacer();v.r.feux.effacer();v.r.effacerScene();
        realisateur.commencer(piste(v),v.r.decor.abords,sim.graine,tombeNeige(int(v.r.teinteArbre.w),v.ui.saison));
        if(!route())sim.apresPas=[this,v](const Course&){
            const auto& roues=v.sim.sonPiste;
            v.r.traces.noter(piste(v),course,std::max({roues.derive,roues.patinage,roues.blocage}),pluie);
            v.r.gerbes.noter(piste(v),v.r.decor.abords,course,pluie,niveauGerbes(v.r.profil),realisateur.courant().sujet,
                             tombeNeige(int(v.r.teinteArbre.w),v.ui.saison));
            v.r.feux.noter(piste(v),course);
            v.r.feux.eclaterPoint(v.sim.scene.flashPos,v.sim.scene.flashRayon,v.sim.scene.flashNum);
            observer(v);
        };
        active=v.ui.demonstration=true;
        avancer(v,1);
    }
    void quitter(const Scene& v){
        v.son.taire();
        active=chargement=sortie=v.ui.demonstration=false;
        v.sim.apresPas={};v.sim.graine=42;v.sim.feux=false;
        v.r.sujet=-1;v.r.sceneAnimee=nullptr;v.r.effacerScene();v.r.traces={};v.r.gerbes.effacer();v.r.feux.effacer();v.r.couper();
        v.ui.feux=-1;
        ++v.son.oreille;ecoutee=-1;
    }
    // La durée vient du balayage de l'écran, comme pour une course.
    void derouler(const Scene& v,double duree){
        reste+=duree*120;
        const int n=int(reste+1e-6);
        reste-=n;
        avancer(v,n);
        v.ui.telemetrie(v.sim);
        chargement=realisateur.terminee(course);
    }
    void emettre(const Scene& v){
        const auto& plan=realisateur.courant();
        if(plan.sujet!=ecoutee){ecoutee=plan.sujet;++v.son.oreille;}
        v.son.dedans=plan.vue==regie::Vue::Cockpit;
        // Les efforts aux roues ne sont connus que pour la voiture 0.
        const auto etat=filmee(v);
        const auto flash=flashAudio(piste(v),etat.pilotes[0],v.sim.scene);
        const auto micro=realisateur.micro(etat);
        v.son.emettre(etat,pluie,!chargement&&!course.fini,v.ui.volume,
                      piste(v).ouvert?0.f:piste(v).longueur,plan.sujet?nullptr:&v.sim.sonPiste,&flash,&micro);
    }
    void dessiner(const Scene& v,int w,int h){
        const auto etat=filmee(v,reste>1e-4?reste/120:0);
        const auto& plan=realisateur.courant();
        auto& r=v.r;
        r.sujet=plan.sujet;r.avecFantome=false;
        if(plan.camera()==8)r.poste=realisateur.cadrer(etat,float(w)/h);
        if(realisateur.coupes!=coupe){coupe=realisateur.coupes;r.couper();}
        r.sceneAnimee=&v.sim.scene;
        r.dessiner(piste(v),etat,plan.camera(),float(etat.temps+v.sim.attenteDepart),pluie,0,
                   {0,0,float(w),float(h),0,1});
    }
    ui::Filme habillage(const Scene& v)const{
        ui::Filme f;
        f.plan=piste(v).nom+"   ·   "+(chargement?"Circuit suivant":realisateur.legende());
        f.sujet=realisateur.courant().sujet;f.tour=!route();
        const auto annonce=realisateur.annonce();
        f.titre=annonce.titre;
        if(annonce.pilote>=0)f.detail=std::string(regie::pilotes[annonce.pilote])+"   ·   "+
            ui::millieme(v.sim.etats[size_t(annonce.pilote)].tempsFinal);
        return f;
    }
private:
    void meubler(const Scene& v){
        if(route()){
            v.r.circuit(v.sim.pisteRoute(),&v.sim.mondeRoute());
            v.decor=-1;v.fenetre=v.sim.revisionRoute;
        }else if(v.decor!=circuit){
            v.r.circuit(piste(v));v.decor=circuit;
        }
    }
    void observer(const Scene& v){
        realisateur.tenir(regie::relever(course,v.sim.etats,v.sim.feuxAllumes,route(),pluie),1);
    }
    void avancer(const Scene& v,int pas){
        // Un circuit groupe les pas d'une image et les observe un par un.
        if(!route()){v.sim.pas(course,{},pas,2);return;}
        for(;pas>0&&!course.fini;--pas){
            const double origine=v.sim.origineRoute();
            v.sim.pas(course,{},1,2);
            if(v.fenetre!=v.sim.revisionRoute){
                meubler(v);
                realisateur.glisser(float(v.sim.origineRoute()-origine));
            }
            v.r.traces.noter(piste(v),course,v.sim.sonPiste.derive,pluie);
            v.r.gerbes.noter(piste(v),v.r.decor.abords,course,pluie,niveauGerbes(v.r.profil),0,
                             tombeNeige(int(v.r.teinteArbre.w),v.ui.saison));
            v.r.feux.noter(piste(v),course);
            v.r.feux.eclaterPoint(v.sim.scene.flashPos,v.sim.scene.flashRayon,v.sim.scene.flashNum);
            observer(v);
        }
    }
    // Les caméras embarquées, le cockpit et le son suivent la première place :
    // la voiture filmée l'occupe. Une voiture arrivée roule encore et se voit.
    Course filmee(const Scene& v,double du=0)const{
        Course etat=course;
        if(!route())for(int i=0;i<etat.participants;++i)etat.pilotes[size_t(i)].arrive=v.sim.etats[size_t(i)].abandon;
        prolonger(etat,piste(v).longueur,piste(v).ouvert,du);
        const auto sujet=size_t(realisateur.courant().sujet);
        std::swap(etat.pilotes[0],etat.pilotes[sujet]);
        etat.position=v.sim.etats[sujet].position;
        return etat;
    }
};
}
