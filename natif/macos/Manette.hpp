#pragma once
#import <GameController/GameController.h>
#include "ManetteCommune.hpp"
#include <algorithm>
#include <cmath>

namespace bitume {

// Instantané du dessin courant. Les axes restent valables pour tous les pas
// physiques de l'image. Chaque bouton n'est vrai qu'au début de l'appui.
struct LectureManette {
    Commandes commandes{};
    manette::EtatBrut brut{};
    int navigation=0;
    bool horizontal=false;
    bool connectee=false, valider=false, retour=false, pause=false, vue=false, meteo=false, formule=false, tours=false;
    bool derive=false, rapportHaut=false, rapportBas=false, vueConduite=false, replacer=false, klaxon=false, analogique=false;
    bool presence=false; // bouton ou stick sans effet dans les menus, tenu : il ramène de la démonstration
};

class Manette {
    __weak GCController* derniere=nil;
    unsigned etat=0;
    manette::EtatBrut precedent{};
    manette::RepetitionMenu repetition{};

    static manette::EtatBrut extraire(GCExtendedGamepad* p){
        manette::EtatBrut b{};
        if(!p)return b;
        b.connectee=true;
        auto btn=[](GCControllerButtonInput* x){
            if(!x)return 0.f;
            float v=x.value;
            return std::isfinite(v)?std::clamp(v,0.f,1.f):(x.isPressed?1.f:0.f);
        };
        auto axe=[](GCControllerAxisInput* x){
            if(!x)return 0.f;
            float v=x.value;
            return std::isfinite(v)?std::clamp(v,-1.f,1.f):0.f;
        };
        b.boutons[manette::BtnA]=btn(p.buttonA);
        b.boutons[manette::BtnB]=btn(p.buttonB);
        b.boutons[manette::BtnX]=btn(p.buttonX);
        b.boutons[manette::BtnY]=btn(p.buttonY);
        b.boutons[manette::BtnLB]=btn(p.leftShoulder);
        b.boutons[manette::BtnRB]=btn(p.rightShoulder);
        b.boutons[manette::BtnLT]=btn(p.leftTrigger);
        b.boutons[manette::BtnRT]=btn(p.rightTrigger);
        b.boutons[manette::BtnView]=btn(p.buttonOptions);
        b.boutons[manette::BtnMenu]=btn(p.buttonMenu);
        b.boutons[manette::BtnL3]=btn(p.leftThumbstickButton);
        b.boutons[manette::BtnR3]=btn(p.rightThumbstickButton);
        b.boutons[manette::BtnHaut]=btn(p.dpad.up);
        b.boutons[manette::BtnBas]=btn(p.dpad.down);
        b.boutons[manette::BtnGauche]=btn(p.dpad.left);
        b.boutons[manette::BtnDroite]=btn(p.dpad.right);
        b.boutons[manette::BtnHome]=btn(p.buttonHome);
        b.axes[manette::AxeGX]=axe(p.leftThumbstick.xAxis);
        b.axes[manette::AxeGY]=-axe(p.leftThumbstick.yAxis); // haut < 0, bas > 0
        b.axes[manette::AxeDX]=axe(p.rightThumbstick.xAxis);
        b.axes[manette::AxeDY]=-axe(p.rightThumbstick.yAxis);
        return b;
    }
public:
    GCController* controleur()const{return derniere;}
    int zoneMorte=12; // en pourcentage de la course du stick
    manette::Profil profil=manette::Profil::defaut();

    // Lecture sur le fil principal, sans découverte ni callback de connexion.
    LectureManette lire(bool active=true,bool menu=false,double temps=-1.){
        if(!active)return lireDepuis(nil,nil,menu,temps);
        return lireDepuis(GCController.controllers,GCController.current,menu,temps);
    }

    // Injection de la liste pour les contrôles avec des profils synthétiques.
    LectureManette lireDepuis(NSArray<GCController*>* connectees, GCController* courante,bool menu=false,double temps=-1.){
        GCController* choix=nil;
        for(GCController* candidate in connectees){
            if(!candidate.extendedGamepad)continue;
            if(candidate==courante){choix=candidate;break;}
            if(!choix||candidate==derniere)choix=candidate;
        }
        GCExtendedGamepad* p=choix.extendedGamepad;
        if(!p){
            derniere=nil;etat=0;precedent={};repetition.reinitialiser();
            return {};
        }
        const bool meme=(choix==derniere);
        const manette::EtatBrut brut=extraire(p);
        enum : unsigned { validation=1, retour=2, pause=4, vue=8, meteo=16, precedentNav=32, suivantNav=64, formule=128, tours=256 };
        float x=menu?p.leftThumbstick.xAxis.value:0,y=menu?p.leftThumbstick.yAxis.value:0;
        bool axeX=std::abs(x)>std::abs(y),axeY=std::abs(y)>std::abs(x);
        bool gauche=p.dpad.left.isPressed||(axeX&&x<-.65f);
        bool droite=p.dpad.right.isPressed||(axeX&&x>.65f);
        bool haut=p.dpad.up.isPressed||(axeY&&y>.65f);
        bool bas=p.dpad.down.isPressed||(axeY&&y<-.65f);
        const unsigned touches=(p.buttonA.isPressed?validation:0u)|(p.buttonB.isPressed?retour:0u)|
            (p.buttonMenu.isPressed?pause:0u)|(p.buttonX.isPressed?vue:0u)|(p.buttonY.isPressed?meteo:0u)|
            (p.leftShoulder.isPressed?formule:0u)|(p.rightShoulder.isPressed?tours:0u)|
            ((gauche||haut)?precedentNav:0u)|((droite||bas)?suivantNav:0u);
        const unsigned fronts=meme ? touches&~etat : 0u;

        const auto conduite=profil.lire(brut,meme?&precedent:nullptr,std::clamp(zoneMorte,0,40)*.01f);
        LectureManette l;
        l.connectee=true;
        l.brut=brut;
        l.commandes=conduite.commandes;
        l.derive=conduite.derive;
        l.rapportHaut=conduite.rapportHaut;
        l.rapportBas=conduite.rapportBas;
        l.vueConduite=conduite.vue;
        l.replacer=conduite.replacer;
        l.klaxon=conduite.klaxon;
        l.analogique=conduite.analogique;

        if(menu&&temps>=0.){
            int dir=repetition.avancer(brut,meme?&precedent:nullptr,temps);
            if(dir==1){l.navigation=-1;l.horizontal=false;}
            else if(dir==2){l.navigation=1;l.horizontal=false;}
            else if(dir==3){l.navigation=-1;l.horizontal=true;}
            else if(dir==4){l.navigation=1;l.horizontal=true;}
        }else{
            repetition.reinitialiser();
            l.horizontal=(gauche||droite)&&!haut&&!bas;
            if((touches&(precedentNav|suivantNav))!=(precedentNav|suivantNav))
                l.navigation=int(bool(fronts&suivantNav))-int(bool(fronts&precedentNav));
        }
        derniere=choix;etat=touches;precedent=brut;
        l.valider=fronts&validation;l.retour=fronts&retour;l.pause=fronts&pause;
        l.vue=fronts&vue;l.meteo=fronts&meteo;
        l.formule=fronts&formule;l.tours=fronts&tours;
        l.presence=p.buttonOptions.isPressed||p.leftThumbstickButton.isPressed||p.rightThumbstickButton.isPressed||
            std::hypot(p.rightThumbstick.xAxis.value,p.rightThumbstick.yAxis.value)>.5f;
        return l;
    }

    static Commandes combiner(Commandes clavier,Commandes manette){
        return {std::max(clavier.gaz,manette.gaz),std::max(clavier.frein,manette.frein),
                clavier.direction!=0.f?clavier.direction:manette.direction};
    }
};
}
