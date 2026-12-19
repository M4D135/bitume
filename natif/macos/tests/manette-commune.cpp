// Essai hors écran du calcul commun des vibrations, des liaisons réglables,
// de la capture interactive et de la répétition dans les menus (macOS et Windows).
#include "ManetteCommune.hpp"
#include <cmath>
#include <cstdio>
#include <stdexcept>

using namespace bitume::manette;
namespace {
void exiger(bool ok,const char* raison){
    if(!ok)throw std::runtime_error(raison);
}

void verifierVibrations(){
    SyntheseVibrations s;
    EntreeVibration e{};
    e.force=0.f;e.vitesse=50.f;e.regime=10000.f;e.gaz=1.f;e.vibreur=true;e.chocForce=25.f;
    auto zero=s.calculer(e,.031);
    exiger(!zero.active(),"Force nulle doit couper toutes les vibrations");

    // Moteur + rupteur (r > 0,97 -> gâchette droite).
    s.reinitialiser();
    e={};e.force=.5f;e.vitesse=0.f;e.regime=12400.f;e.ralenti=3000.f;e.maxUtile=12500.f;e.gaz=1.f;
    auto rev=s.calculer(e,.031);
    exiger(rev.fort>0.f&&rev.faible>0.f&&rev.gachetteD>0.f,"Moteur et rupteur");

    // Grain de route : l'herbe secoue plus fort que l'asphalte et ajoute du grave.
    SyntheseVibrations sRoute,sHerbe,sVibreur;
    EntreeVibration er{};er.force=.5f;er.vitesse=45.f;er.regime=3000.f;er.gaz=0.f;er.auSol=true;
    EntreeVibration eh=er;eh.herbe=true;
    EntreeVibration ev=er;ev.vibreur=true;
    float maxRoute=0,maxHerbe=0,maxHerbeFort=0,maxVibFort=0;
    for(int i=0;i<20;i++){
        auto r=sRoute.calculer(er,.031);
        auto h=sHerbe.calculer(eh,.031);
        auto v=sVibreur.calculer(ev,.031);
        maxRoute=std::max(maxRoute,r.faible);
        maxHerbe=std::max(maxHerbe,h.faible);
        maxHerbeFort=std::max(maxHerbeFort,h.fort);
        maxVibFort=std::max(maxVibFort,v.fort);
    }
    exiger(maxRoute>seuilVibration,"Grain de l’asphalte audible en roue libre");
    exiger(maxHerbe>maxRoute&&maxHerbeFort>0.f,"Herbe plus marquée que l’asphalte");
    exiger(maxVibFort>maxHerbeFort,"Vibreur plus franc que l’herbe");

    // Blocage, patinage, glisse et repli double moteur.
    s.reinitialiser();
    e={};e.force=.5f;e.vitesse=30.f;e.regime=3000.f;e.auSol=true;e.blocage=.9f;e.patinage=.8f;e.glisseAr=.7f;
    auto aides=s.calculer(e,.031);
    exiger(aides.gachetteG>0.f&&aides.gachetteD>0.f,"Blocage et patinage sur les gâchettes");
    auto dm=aides.doubleMoteur();
    exiger(dm.second>=.36f*std::max(aides.gachetteG,aides.gachetteD)-1e-5f,"Repli double moteur");

    // Dérive chargée et fenêtre de turbo.
    s.reinitialiser();
    e={};e.force=.5f;e.vitesse=35.f;e.regime=3000.f;e.auSol=true;e.deriveActif=true;e.deriveNiveau=1.f;
    s.calculer(e,.031);
    e.deriveNiveau=2.f;e.deriveFenetre=.5f;
    auto der=s.calculer(e,.031);
    exiger(der.fort>=.10f,"Tic de niveau de dérive");

    // Passage de rapport : impulsion nette puis décroissance.
    s.reinitialiser();
    e={};e.force=.5f;e.vitesse=20.f;e.regime=3000.f;e.rapport=true;
    auto rap=s.calculer(e,.016);
    exiger(rap.faible>.2f&&rap.gachetteD>.1f,"Impulsion de passage de rapport");
    e.rapport=false;
    for(int i=0;i<10;i++)rap=s.calculer(e,.02);
    exiger(rap.faible<.1f,"Extinction de l’impulsion de boîte");

    // Chocs, atterrissage, casse et remise à zéro immédiate.
    s.reinitialiser();
    e={};e.force=.5f;e.chocForce=24.f;
    auto choc=s.calculer(e,.016);
    exiger(choc.fort>.45f,"Choc fort au premier plan");
    s.reinitialiser();
    e={};e.force=.5f;e.atterrissage=true;
    auto att=s.calculer(e,.016);
    exiger(att.fort>.25f,"Atterrissage après bosse ou saut");
    s.reinitialiser();
    e={};e.force=.5f;e.casse=true;
    auto cas=s.calculer(e,.016);
    exiger(cas.fort>.45f,"Casse ou perte de roue");
    s.reinitialiser();
    e={};e.force=.5f;
    auto calme=s.calculer(e,.016);
    exiger(!calme.active(),"Remise à zéro silencieuse");

    // SuiviVibration : chaque compteur ne déclenche qu'une fois.
    SuiviVibration suivi;
    TelemetrieVibration tv{};tv.chocForce=20.f;tv.chocNum=5;tv.rapportNum=3;
    auto e0=suivi.preparer(30.f,8000.f,tv,.5f);
    exiger(e0.chocForce==0.f&&!e0.rapport,"Pas d’événement parasite à l’initialisation");
    tv.chocNum=6;tv.rapportNum=4;tv.atterrissageNum=1;tv.casseNum=1;
    auto e1=suivi.preparer(30.f,8000.f,tv,.5f);
    exiger(e1.chocForce==20.f&&e1.rapport&&e1.atterrissage&&e1.casse,"Événements déclenchés une fois");
    auto e2=suivi.preparer(30.f,8000.f,tv,.5f);
    exiger(e2.chocForce==0.f&&!e2.rapport&&!e2.atterrissage&&!e2.casse,"Pas de répétition sur compteurs stables");
}

void verifierProfilsEtCapture(){
    Profil j1=Profil::defaut(),j2=Profil::defaut();
    exiger(!j1.affecter(ActionConduite::Derive,Liaison::bouton(BtnB)),"Bouton B réservé");
    exiger(!j1.affecter(ActionConduite::Derive,Liaison::bouton(BtnMenu)),"Bouton Menu réservé");
    exiger(!j1.affecter(ActionConduite::Derive,Liaison::bouton(BtnHome)),"Bouton Système réservé");

    // Affectation croisée : X passe de Vue à Dérive pour J1 sans toucher J2.
    exiger(j1.affecter(ActionConduite::Derive,Liaison::bouton(BtnX)),"Réaffectation Dérive -> X");
    exiger(j1.liaisons[int(ActionConduite::Vue)].type==Liaison::Type::Aucune,"Doublon retiré de Vue");
    exiger(j2.liaisons[int(ActionConduite::Vue)]==Liaison::bouton(BtnX),"Profil J2 indépendant");

    // Encodage / décodage aller-retour pour tous les boutons non réservés et axes.
    for(int b=0;b<NbBoutons;b++){
        auto l=Liaison::bouton(b);
        if(boutonReserve(b))exiger(!l.valide(),"Bouton réservé invalide");
        else exiger(Liaison::decoder(l.encoder())==l,"Aller-retour bouton");
    }
    for(int a=0;a<NbAxes;a++)for(int sens:{-1,1}){
        auto l=Liaison::axe(a,sens);
        exiger(Liaison::decoder(l.encoder())==l,"Aller-retour axe");
    }

    // Lecture avec axe affecté aux gaz et bouton à la dérive.
    exiger(j2.affecter(ActionConduite::Gaz,Liaison::axe(AxeDY,-1)),"Gaz sur stick droit haut");
    EtatBrut prec{},cur{};prec.connectee=cur.connectee=true;
    cur.axes[AxeDY]=-.8f;cur.boutons[BtnL3]=1.f;cur.boutons[BtnRB]=1.f;cur.boutons[BtnView]=1.f;cur.boutons[BtnA]=1.f;
    auto lec=j2.lire(cur,&prec,.12f);
    exiger(lec.commandes.gaz>.7f,"Gaz sur axe personnalisé");
    exiger(lec.derive&&lec.rapportHaut&&lec.replacer&&lec.klaxon,"Actions personnalisées");
    auto lec2=j2.lire(cur,&cur,.12f);
    exiger(lec2.derive&&!lec2.rapportHaut&&!lec2.replacer&&!lec2.klaxon,"Fronts non répétés");

    // Capture interactive : neutre requis, annulation sur B, capture bouton puis axe.
    Capture cap;
    EtatBrut tenu{};tenu.connectee=true;tenu.boutons[BtnB]=1.f;
    cap.demarrer(0,ActionConduite::Derive,tenu);
    exiger(!cap.avancer(tenu)&&cap.active,"B tenu à l’ouverture n’annule pas");
    EtatBrut neutre{};neutre.connectee=true;
    exiger(!cap.avancer(neutre)&&!cap.pret,"Premier neutre");
    exiger(!cap.avancer(neutre)&&cap.pret,"Deuxième neutre : prêt");
    EtatBrut appuiB=neutre;appuiB.boutons[BtnB]=1.f;
    exiger(cap.avancer(appuiB)&&cap.annulee&&!cap.terminee,"Nouvel appui B annule");

    cap.demarrer(1,ActionConduite::Gauche,neutre);
    cap.avancer(neutre);cap.avancer(neutre);
    EtatBrut axeD=neutre;axeD.axes[AxeDX]=-.85f;
    exiger(cap.avancer(axeD)&&cap.terminee&&cap.resultat==Liaison::axe(AxeDX,-1),"Capture d’un axe");
}

void verifierRepetitionMenu(){
    RepetitionMenu rep;
    EtatBrut neutre{};neutre.connectee=true;
    EtatBrut droite=neutre;droite.axes[AxeGX]=.8f;
    // Un stick déjà tenu à l'entrée du menu ne déclenche rien avant retour au neutre.
    exiger(rep.avancer(droite,nullptr,1.0)==0,"Stick tenu à l’entrée bloqué");
    exiger(rep.avancer(neutre,&droite,1.05)==0,"Retour au neutre");
    exiger(rep.avancer(droite,&neutre,1.10)==4,"Premier pas à droite");
    exiger(rep.avancer(droite,&droite,1.30)==0,"Attente du délai de 360 ms");
    exiger(rep.avancer(droite,&droite,1.47)==4,"Première répétition après 360 ms");
    exiger(rep.avancer(droite,&droite,1.52)==0,"Cadence de 95 ms respectée");
    exiger(rep.avancer(droite,&droite,1.57)==4,"Deuxième répétition");
    // Hystérésis : 0,40 reste actif sans recréer un premier appui.
    EtatBrut hyst=neutre;hyst.axes[AxeGX]=.40f;
    exiger(rep.avancer(hyst,&droite,1.60)==0,"Hystérésis maintenue sans double pas");
}
}

int main(){
    try{
        verifierVibrations();
        verifierProfilsEtCapture();
        verifierRepetitionMenu();
        std::puts("Manette commune – vibrations, liaisons, capture et répétition vérifiées");
        return 0;
    }catch(const std::exception& e){
        std::fprintf(stderr,"%s\n",e.what());
        return 1;
    }
}
