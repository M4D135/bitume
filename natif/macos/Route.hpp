#pragma once
#include "Physique.hpp"
#include "route/Generateur.hpp"
#include "route/Portiques.hpp"
#include <future>
#include <memory>
#include <numbers>
#include <optional>

namespace bitume {
// Le même contexte PhysX que pour les circuits, sur le fil de simulation.
// Un second contexte, sans PhysX, génère la prochaine fenêtre sur le fil de
// préparation. Aucun objet JavaScriptCore ne passe de l'un à l'autre.
class RouteSansFin {
    Physique& physique;
    std::filesystem::path dossier;
    std::shared_ptr<route::Generateur> generateur;
    route::Fenetre active;
    std::future<route::Fenetre> attente;
    std::optional<route::Fenetre> suivante;
    static void mailler(route::Fenetre& f,const route::Preparation& preparation){
        Monde monde(f.piste);
        portiquesRoute(monde,f.piste);
        f.profil.extraire(monde);
        if(preparation)f.installer=preparation(monde);
    }
    void anticiper(){
        attente=std::async(std::launch::async,[g=generateur,preparation=preparer](){
            @autoreleasepool {
                auto f=g->construire(@[]);
                mailler(f,preparation);
                return f;
            }
        });
    }
    void monter(){
        @autoreleasepool {
            suivante=attente.get();
            auto profil=suivante->profil.transmettre(physique.contexte);
            [physique.jeu invokeMethod:@"preparerRoute" withArguments:@[profil]];
            physique.controler();
        }
    }
    void glisser(Course& co){
        @autoreleasepool {
            if(!suivante)monter();
            const auto& futur=*suivante;
            const double abscisse=active.origine+co.pilotes[0].s;
            route::exiger(futur.origine<=abscisse&&futur.origine+futur.bascule>abscisse,
                          "raccord de fenêtre invalide");
            [physique.jeu invokeMethod:@"basculerRoute" withArguments:@[@(futur.piste.longueur),@(futur.origine)]];
            physique.controler();
            // L'adresse de active.piste, mémorisée par Physique, est stable.
            active=std::move(*suivante);
            suivante.reset();
            physique.lire(co,false);
            physique.trianglesSol=int(physique.donnees()[13]);
            if(active.installer){active.installer();active.installer={};}
            anticiper();
        }
    }
    void lire(Course& co){
        const auto* t=physique.donnees();
        distance=t[33];restant=t[34];lancement=t[35];checkpoints=int(t[36]);prochain=t[37];
        chocsRail=int(t[38]);chocsCivil=int(t[39]);prete=bool(t[40]);
        station=t[41];distanceBox=t[42];ecartBox=t[43];coteStation=int(t[44]);boxSuivant=t[45];
        cause=t[46]==1?"panne":t[46]==2?"feu":t[46]==3?"temps":"";
        co.pilotes[0].gomme=physique.etats[0].pneus;
        // La grille ne compte qu'un joueur. Les civils sont des obstacles
        // mobiles et n'occupent ces cases que pour le dessin et l'audio.
        for(int i=1;i<=10;i++){
            const double* u=t+Physique::debut+i*Physique::taille;
            auto& p=co.pilotes[i];
            p=Pilote{};
            p.arrive=!u[0];
            if(p.arrive)continue;
            route::exiger(std::isfinite(u[1]+u[2]+u[3]),"pose civile invalide");
            p.civil=int(u[0]);p.s=u[1];p.d=u[2];p.vitesse=std::abs(u[3]);
            p.lacet=u[3]<0?std::numbers::pi_v<float>:0;
            co.participants=i+1;
        }
    }
public:
    route::Preparation preparer;
    double distance=0,restant=60,prochain=1500,lancement=220;
    // Distances signées depuis le joueur. Un écart positif place le box
    // à droite, indépendant du côté de la station.
    double station=5000,distanceBox=5000,ecartBox=0,boxSuivant=5000;
    int coteStation=0;
    std::string cause;
    int checkpoints=0,chocsRail=0,chocsCivil=0;
    bool prete=false;
    explicit RouteSansFin(Physique& moteur):physique(moteur){}
    void charger(const std::filesystem::path& ressources){dossier=ressources;}
    void arreter(){
        if(attente.valid()){attente.wait();attente={};}
        if(physique.piste==&active.piste){
            [physique.jeu invokeMethod:@"liberer" withArguments:@[]];
            physique.piste=nullptr;
        }
        generateur.reset();active={};suivante.reset();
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
    void demarrer(Course& co,uint32_t seed=1,float pluie=0){
        arreter();
        generateur=std::make_shared<route::Generateur>(dossier);
        active=generateur->construire(@[@(seed)]);
        mailler(active,{});
        physique.depart(co,piste(),1,1,pluie,&active.profil,seed);
        lire(co);
        anticiper();
    }
    bool replacer(Course& co){
        co.participants=1;
        const bool ok=physique.replacer(co);
        lire(co);
        return ok;
    }
    bool pas(Course& co,Commandes cmd,float pluie,bool autoPilote=false){
        if(co.fini)return false;
        if(!suivante&&attente.wait_for(std::chrono::seconds(0))==std::future_status::ready)monter();
        co.participants=1;
        physique.pas(co,cmd,pluie,autoPilote);
        const bool bascule=co.pilotes[0].s>=active.bascule;
        if(bascule)glisser(co);
        lire(co);
        return bascule;
    }
};
}
