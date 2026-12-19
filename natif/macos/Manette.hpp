#pragma once
#import <GameController/GameController.h>
#include "Types.hpp"
#include <algorithm>
#include <cmath>

namespace bitume {

// Instantané du dessin courant. Les axes restent valables pour tous les pas
// physiques de l'image. Chaque bouton n'est vrai qu'au début de l'appui.
struct LectureManette {
    Commandes commandes{};
    int navigation=0;
    bool horizontal=false;
    bool connectee=false, valider=false, retour=false, pause=false, vue=false, meteo=false, formule=false, tours=false;
    bool presence=false; // bouton ou stick sans commande, tenu : il ramène de la démonstration
};

class Manette {
    __weak GCController* derniere=nil;
    unsigned etat=0;

    float direction(float x)const{
        if(!std::isfinite(x))return 0;
        float zone=std::clamp(zoneMorte,0,40)*.01f;
        const float u=std::clamp((std::abs(x)-zone)/(1-zone),0.f,1.f);
        // Plus précis au centre. Le filtrage temporel du volant est déjà
        // effectué à 120 Hz dans Pilotage.hpp, indépendamment du rendu.
        return std::copysign(u*(.75f+.25f*u*u),x);
    }
    static float pedale(float x){
        return std::isfinite(x)?std::clamp(x,0.f,1.f):0.f;
    }
public:
    GCController* controleur()const{return derniere;}
    int zoneMorte=12; // en pourcentage de la course du stick
    // Lecture sur le fil principal, sans découverte ni callback de connexion.
    LectureManette lire(bool active=true,bool menu=false){
        if(!active)return lireDepuis(nil,nil);
        return lireDepuis(GCController.controllers,GCController.current,menu);
    }

    // Injection de la liste pour les contrôles avec des profils synthétiques.
    LectureManette lireDepuis(NSArray<GCController*>* connectees, GCController* courante,bool menu=false){
        GCController* choix=nil;
        for(GCController* candidate in connectees){
            if(!candidate.extendedGamepad)continue;
            if(candidate==courante){choix=candidate;break;}
            if(!choix||candidate==derniere)choix=candidate;
        }
        GCExtendedGamepad* p=choix.extendedGamepad;
        if(!p){
            derniere=nil;etat=0;
            return {};
        }
        enum : unsigned { validation=1, retour=2, pause=4, vue=8, meteo=16, precedent=32, suivant=64, formule=128, tours=256 };
        // Hors piste, le stick rejoint la croix, avec un seuil franc pour
        // ne pas déclencher deux axes lors d’un déplacement en diagonale.
        float x=menu?p.leftThumbstick.xAxis.value:0,y=menu?p.leftThumbstick.yAxis.value:0;
        bool axeX=std::abs(x)>std::abs(y),axeY=std::abs(y)>std::abs(x);
        bool gauche=p.dpad.left.isPressed||(axeX&&x<-.65f);
        bool droite=p.dpad.right.isPressed||(axeX&&x>.65f);
        bool haut=p.dpad.up.isPressed||(axeY&&y>.65f);
        bool bas=p.dpad.down.isPressed||(axeY&&y<-.65f);
        const unsigned touches=(p.buttonA.isPressed?validation:0u)|(p.buttonB.isPressed?retour:0u)|
            (p.buttonMenu.isPressed?pause:0u)|(p.buttonX.isPressed?vue:0u)|(p.buttonY.isPressed?meteo:0u)|
            (p.leftShoulder.isPressed?formule:0u)|(p.rightShoulder.isPressed?tours:0u)|
            ((gauche||haut)?precedent:0u)|
            ((droite||bas)?suivant:0u);
        // Une reconnexion, le retour au premier plan ou le changement de
        // contrôleur ne doit pas valider une sélection avec un bouton tenu.
        const unsigned fronts=choix==derniere ? touches&~etat : 0u;
        derniere=choix;etat=touches;
        LectureManette l;
        l.connectee=true;l.horizontal=(gauche||droite)&&!haut&&!bas;
        l.commandes={pedale(p.rightTrigger.value),pedale(p.leftTrigger.value),direction(p.leftThumbstick.xAxis.value)};
        if((touches&(precedent|suivant))!=(precedent|suivant))
            l.navigation=int(bool(fronts&suivant))-int(bool(fronts&precedent));
        l.valider=fronts&validation;l.retour=fronts&retour;l.pause=fronts&pause;
        l.vue=fronts&vue;l.meteo=fronts&meteo;
        l.formule=fronts&formule;l.tours=fronts&tours;
        l.presence=p.buttonOptions.isPressed||p.leftThumbstickButton.isPressed||p.rightThumbstickButton.isPressed||
            std::hypot(p.rightThumbstick.xAxis.value,p.rightThumbstick.yAxis.value)>.5f||std::abs(p.leftThumbstick.yAxis.value)>.5f;
        return l;
    }

    static Commandes combiner(Commandes clavier,Commandes manette){
        return {std::max(clavier.gaz,manette.gaz),std::max(clavier.frein,manette.frein),
                clavier.direction!=0.f?clavier.direction:manette.direction};
    }
};
}
