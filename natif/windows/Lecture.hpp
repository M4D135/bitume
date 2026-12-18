#pragma once
#include "RepriseWin.hpp"

namespace bitume {

// La bande du Mac contient 1 800 images indépendantes du jeu vivant.
// Aucune manipulation de la reprise ne touche les corps PhysX, les
// compteurs sonores ou le record du joueur.
class Lecture {
    Reprise bande;
    bool image=true;
    template<class Interface> void publier(Interface& ui)const{
        ui.reprise=bande.active;
        ui.lecture=bande.lecture;
        ui.curseurReprise=bande.curseur/60.;
        ui.dureeReprise=bande.bande.empty()?0.:(bande.bande.size()-1)/60.;
    }
public:
    template<class Interface> void effacer(Interface& ui){
        bande.effacer();image=true;publier(ui);
    }
    void noter(const Course& c,float pluie){
        if(bande.active)return;
        if(image||c.fini)bande.noter(c,pluie);
        image=!image;
    }
    template<class Interface> bool touche(Interface& ui,int code){
        using Page=decltype(ui.page);
        constexpr int entree=13,echap=27,espace=32,gauche=37,droite=39;
        if(!bande.active){
            if(code!='L'||ui.mode==3||ui.salon.course||bande.bande.empty())return false;
            if(ui.page==Page::Piste){
                // À trois ou quatre joueurs, L dirige la voiture de J3.
                if(ui.joueurs>=3)return false;
                ui.suspendre();
            }
            if(ui.page!=Page::Pause&&ui.page!=Page::Resultats)return false;
            bande.ouvrir();
        }else if(code==echap||code==entree||code=='L'||code=='P'){
            bande.active=bande.lecture=false;
        }else if(code==espace){
            if(!bande.lecture&&bande.curseur>=bande.bande.size()-1)bande.curseur=0;
            bande.lecture=!bande.lecture;
        }else if(code==gauche||code==droite){
            bande.lecture=false;bande.avancer(code==droite?60:-60);
        }else if(code=='V'){
            ui.plan=(ui.plan+1)%8;
            if(ui.plan==2)ui.plan=3;
            ui.plans[0]=ui.plan;
        }
        publier(ui);
        return true;
    }
    template<class Interface> void avancer(Interface& ui,double secondes){
        if(!bande.active)return;
        if(!ui.pause()){effacer(ui);return;}
        if(bande.lecture&&std::isfinite(secondes)&&secondes>0)bande.avancer(secondes*60);
        publier(ui);
    }
    const Course& course(const Course& actuelle)const{
        return bande.active?bande.instant().course:actuelle;
    }
    float pluie(float actuelle)const{return bande.active?bande.instant().pluie:actuelle;}
};

} // namespace bitume
