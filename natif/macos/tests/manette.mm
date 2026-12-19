// Exécution locale sans fenêtre ni manette physique. Le système n'est jamais interrogé.
#include "Manette.hpp"
#include <cstdio>
#include <stdexcept>

using namespace bitume;
namespace {
void exiger(bool ok,const char* raison){
    if(!ok)throw std::runtime_error(raison);
}
bool proche(float a,float b){return std::abs(a-b)<.00001f;}
bool repos(const LectureManette& l){
    return !l.valider&&!l.retour&&!l.pause&&!l.vue&&!l.meteo&&!l.formule&&!l.tours&&l.navigation==0;
}
bool neutre(const LectureManette& l){
    return !l.connectee&&repos(l)&&l.commandes.direction==0&&l.commandes.gaz==0&&l.commandes.frein==0;
}
void verifierManette(){
    Manette m;
    GCController* un=[GCController controllerWithExtendedGamepad];
    GCController* deux=[GCController controllerWithExtendedGamepad];
    GCController* mini=[GCController controllerWithMicroGamepad];
    GCExtendedGamepad* p=un.extendedGamepad;
    exiger(un&&deux&&p&&mini,"Profils synthétiques absents");
    auto lire=[&]{return m.lireDepuis(@[mini,un],un);};
    exiger(neutre(m.lireDepuis(@[],nil)),"Axes sans manette");
    exiger(neutre(m.lireDepuis(@[mini],mini)),"Profil sans gâchettes");
    exiger(lire().connectee,"Profil étendu ignoré");
    auto axe=[&](float x){
        [p.leftThumbstick setValueForXAxis:x yAxis:.65f];
        return lire().commandes.direction;
    };
    float precedent=-1.f;
    for(int i=-100;i<=100;i++){
        const float v=axe(float(i)/100.f);
        exiger(v>=-1.f&&v<=1.f&&v>=precedent,"Direction hors bornes ou décroissante");
        if(std::abs(i)<=12)exiger(v==0.f,"Zone morte");
        else exiger(v*i>0,"Direction inversée");
        precedent=v;
    }
    exiger(axe(-1)==-1&&axe(1)==1,"Débattement incomplet");
    exiger(proche(axe(.56f),.40625f)&&proche(axe(-.56f),-.40625f),"Progressivité ou symétrie du volant");
    [p.rightTrigger setValue:.63f];[p.leftTrigger setValue:.18f];
    auto c=lire().commandes;
    exiger(proche(c.gaz,.63f)&&proche(c.frein,.18f),"Gâchettes inversées ou numérisées");
    auto fusion=Manette::combiner({0,1,1},c);
    exiger(fusion.direction==1&&fusion.frein==1&&proche(fusion.gaz,.63f),"Priorité clavier");
    fusion=Manette::combiner({1,0,0},c);
    exiger(fusion.direction==c.direction&&fusion.gaz==1&&proche(fusion.frein,.18f),"Priorité du stick au repos du clavier");

    auto bouton=[&](GCControllerButtonInput* input,bool LectureManette::*champ){
        [input setValue:1];auto l=lire();
        exiger(l.*champ,"Front montant perdu");
        l.*champ=false;
        exiger(repos(l),"Autre bouton déclenché");
        exiger(repos(lire())&&repos(lire()),"Appui maintenu répété");
        [input setValue:0];exiger(repos(lire()),"Front descendant traité comme appui");
        [input setValue:1];exiger(lire().*champ,"Nouvel appui ignoré");
        [input setValue:0];lire();
    };
    bouton(p.buttonA,&LectureManette::valider);bouton(p.buttonB,&LectureManette::retour);
    bouton(p.buttonMenu,&LectureManette::pause);bouton(p.buttonX,&LectureManette::vue);
    bouton(p.buttonY,&LectureManette::meteo);
    bouton(p.leftShoulder,&LectureManette::formule);bouton(p.rightShoulder,&LectureManette::tours);
    // Sans commande attachée, ces gestes ramènent tout de même de la démonstration.
    [p.leftThumbstick setValueForXAxis:0 yAxis:0];exiger(!lire().presence,"Présence sans geste");
    [p.leftThumbstick setValueForXAxis:.5f yAxis:-.6f];
    auto menu=m.lireDepuis(@[un],un,true);exiger(!menu.presence&&!menu.navigation,"Présence sous le seuil du menu");
    [p.leftThumbstick setValueForXAxis:1 yAxis:0];
    exiger(m.lireDepuis(@[un],un,true).navigation==1&&!m.lireDepuis(@[un],un,true).navigation,"Stick du menu sans front");
    [p.leftThumbstick setValueForXAxis:0 yAxis:0];lire();
    for(GCControllerButtonInput* b in @[p.buttonOptions,p.leftThumbstickButton,p.rightThumbstickButton]){
        [b setValue:1];auto l=lire();[b setValue:0];
        exiger(l.presence&&repos(l),"Appui sans présence");
    }
    [p.rightThumbstick setValueForXAxis:0 yAxis:-.8f];exiger(lire().presence,"Stick droit sans présence");
    [p.rightThumbstick setValueForXAxis:0 yAxis:0];exiger(!lire().presence,"Présence conservée au repos");
    auto croix=[&](float x,float y){[p.dpad setValueForXAxis:x yAxis:y];return lire().navigation;};
    exiger(croix(-1,0)==-1&&croix(-1,0)==0&&croix(0,0)==0,"Gauche répétée");
    exiger(croix(1,0)==1&&croix(0,0)==0&&croix(0,1)==-1&&croix(0,0)==0&&croix(0,-1)==1,"Navigation croix");
    croix(0,0);exiger(croix(1,1)==0&&croix(1,0)==0,"Diagonale contradictoire");croix(0,0);
    [p.buttonA setValue:1];exiger(lire().valider,"Appui avant déconnexion");
    exiger(neutre(m.lireDepuis(@[],un)),"Manette débranchée encore active");
    auto reconnexion=lire();
    exiger(reconnexion.connectee&&repos(reconnexion)&&proche(reconnexion.commandes.gaz,.63f),"Validation parasite à la reconnexion");
    exiger(neutre(m.lire(false))&&repos(lire()),"Retour au premier plan");
    [deux.extendedGamepad.buttonMenu setValue:1];
    [deux.extendedGamepad.leftTrigger setValue:.8f];
    auto selection=m.lireDepuis(@[un,deux],deux);
    exiger(repos(selection)&&proche(selection.commandes.frein,.8f),"Changement de manette");
    exiger(proche(m.lireDepuis(@[un,deux],nil).commandes.frein,.8f),"Contrôleur instable");
    exiger(proche(m.lireDepuis(@[mini,un],mini).commandes.gaz,.63f),"Profil secondaire incompatible");
    exiger(neutre(m.lireDepuis(nil,nil)),"Déconnexion finale");
}
}
int main(){
    @autoreleasepool{
        try{verifierManette();std::puts("Manette – axes, pédales, boutons, navigation, clavier et déconnexion vérifiés");return 0;}
        catch(const std::exception& e){std::fprintf(stderr,"%s\n",e.what());return 1;}
    }
}
