#pragma once
#include "Simulation.hpp"
#include "Lecture.hpp"
#include "../macos/ManetteCommune.hpp"
#include <xinput.h>
#include <utility>

namespace bitume {

// Un relevé par image pour le volant et les pédales. Les rapports au clavier
// arrivent par événement (frappe), comme sur Mac et dans la page Web : une
// touche enfoncée et relâchée entre deux images reste une impulsion. Les
// impulsions attendent le prochain pas PhysX même si l'écran a été
// rafraîchi deux fois entre deux pas.
class Entrees {
    struct Manette {
        XINPUT_GAMEPAD pad{};
        manette::EtatBrut brut{},precedent{};
        manette::RepetitionMenu repetition{};
        manette::SyntheseVibrations synthese{};
        manette::SuiviVibration suivi{};
        WORD fronts=0,boutons=0;
        bool connectee=false,memeConnexion=false;
        ULONGLONG prochaineLecture=0,prochaineVibration=0,dernierTempsVib=0;
        WORD gainFort=0,gainFaible=0;
        bool moteurAJour=true;      // faux si XInput a refusé le dernier ordre

        static manette::EtatBrut extraire(const XINPUT_GAMEPAD& g){
            manette::EtatBrut b{};
            b.connectee=true;
            auto bit=[&](WORD m){return (g.wButtons&m)?1.f:0.f;};
            b.boutons[manette::BtnA]=bit(XINPUT_GAMEPAD_A);
            b.boutons[manette::BtnB]=bit(XINPUT_GAMEPAD_B);
            b.boutons[manette::BtnX]=bit(XINPUT_GAMEPAD_X);
            b.boutons[manette::BtnY]=bit(XINPUT_GAMEPAD_Y);
            b.boutons[manette::BtnLB]=bit(XINPUT_GAMEPAD_LEFT_SHOULDER);
            b.boutons[manette::BtnRB]=bit(XINPUT_GAMEPAD_RIGHT_SHOULDER);
            b.boutons[manette::BtnLT]=g.bLeftTrigger/255.f;
            b.boutons[manette::BtnRT]=g.bRightTrigger/255.f;
            b.boutons[manette::BtnView]=bit(XINPUT_GAMEPAD_BACK);
            b.boutons[manette::BtnMenu]=bit(XINPUT_GAMEPAD_START);
            b.boutons[manette::BtnL3]=bit(XINPUT_GAMEPAD_LEFT_THUMB);
            b.boutons[manette::BtnR3]=bit(XINPUT_GAMEPAD_RIGHT_THUMB);
            b.boutons[manette::BtnHaut]=bit(XINPUT_GAMEPAD_DPAD_UP);
            b.boutons[manette::BtnBas]=bit(XINPUT_GAMEPAD_DPAD_DOWN);
            b.boutons[manette::BtnGauche]=bit(XINPUT_GAMEPAD_DPAD_LEFT);
            b.boutons[manette::BtnDroite]=bit(XINPUT_GAMEPAD_DPAD_RIGHT);
            auto axe=[](SHORT v){return std::clamp(v/32767.f,-1.f,1.f);};
            b.axes[manette::AxeGX]=axe(g.sThumbLX);
            b.axes[manette::AxeGY]=-axe(g.sThumbLY);
            b.axes[manette::AxeDX]=axe(g.sThumbRX);
            b.axes[manette::AxeDY]=-axe(g.sThumbRY);
            return b;
        }
        void moteur(int index,WORD fort,WORD faible){
            if(moteurAJour&&fort==gainFort&&faible==gainFaible)return;
            // Une manette qui se débranche refuse l'ordre : le renvoyer au
            // prochain relevé, sinon son arrêt ne partirait jamais.
            XINPUT_VIBRATION effet{fort,faible};
            moteurAJour=XInputSetState(index,&effet)==ERROR_SUCCESS;
            gainFort=fort;gainFaible=faible;
        }
        void arreter(int index){
            moteur(index,0,0);
            prochaineVibration=0;dernierTempsVib=0;
            synthese.reinitialiser();suivi.reinitialiser();
        }
        void relever(int index,ULONGLONG t,bool premierPlan){
            fronts=0;memeConnexion=false;
            if(t<prochaineLecture)return;
            XINPUT_STATE etat{};
            if(XInputGetState(index,&etat)!=ERROR_SUCCESS){
                if(gainFort||gainFaible||!moteurAJour)moteur(index,0,0);
                // Une recherche de contrôleur absent est plus coûteuse
                // qu'une lecture normale. Échelonner les nouvelles tentatives.
                *this={};prochaineLecture=t+500+31*index;return;
            }
            precedent=brut;
            pad=etat.Gamepad;
            brut=extraire(pad);
            WORD touches=pad.wButtons;
            // Une reconnexion ou une réactivation avec A déjà appuyé ne
            // doit jamais valider le menu ou engager un rapport par erreur.
            if(connectee&&premierPlan){fronts=touches&~boutons;memeConnexion=true;}
            connectee=true;boutons=touches;
        }
        // Mêmes gestes que sur Mac. Le stick gauche ne compte qu'au seuil du
        // menu : quitter la démonstration plus tôt déplacerait la sélection.
        bool active()const{
            return connectee&&(fronts||brut.boutons[manette::BtnRT]>.15f||brut.boutons[manette::BtnLT]>.15f||
                               std::hypot(brut.axes[manette::AxeGX],brut.axes[manette::AxeGY])>.55f||
                               std::hypot(brut.axes[manette::AxeDX],brut.axes[manette::AxeDY])>.5f);
        }
        void vibrer(int index,ULONGLONG t,const Telemetrie& p,const manette::TelemetrieVibration& tv,float force){
            if(t<prochaineVibration)return;
            double dt=(dernierTempsVib&&t>=dernierTempsVib)?std::min(.25,(t-dernierTempsVib)*.001):manette::intervalleVibration;
            dernierTempsVib=t;
            prochaineVibration=t+31;
            auto entree=suivi.preparer(p.vitesse,p.regime,tv,force);
            auto s=synthese.calculer(entree,dt);
            const auto [fort,faible]=s.doubleMoteur();
            moteur(index,WORD(std::lround(std::clamp(fort,0.f,1.f)*65535.f)),
                         WORD(std::lround(std::clamp(faible,0.f,1.f)*65535.f)));
        }
    };
    std::array<Manette,4> manettes{};
    std::array<int,4> affectations{-1,-1,-1,-1};
    std::array<bool,4> frappeHaut{},frappeBas{};
    manette::Capture captureManette{};
    bool actif=false;

    bool attribuer(int joueurs){
        // Garder les contrôleurs sur les mêmes joueurs en cas de perte
        // d'une manette ou de changement de l'ordre des indices XInput.
        bool perte=false;
        for(int j=0;j<4;++j){
            int& index=affectations[j];
            if(index<0)continue;
            if(j>=joueurs||!manettes[index].connectee){
                perte|=j<joueurs;
                manettes[index].arreter(index);
                index=-1;
            }
        }
        for(int i=0;i<4;i++){
            if(!manettes[i].connectee||std::find(affectations.begin(),affectations.end(),i)!=affectations.end())continue;
            auto fin=affectations.begin()+joueurs;
            auto libre=std::find(affectations.begin(),fin,-1);
            if(libre!=fin)*libre=i;
        }
        return perte;
    }
    template<class Interface> static int navigation(const Interface& ui,WORD boutons,int dir){
        using Page=decltype(ui.page);
        if(ui.reprise){
            if(boutons&XINPUT_GAMEPAD_B)return VK_ESCAPE;
            if(boutons&(XINPUT_GAMEPAD_START|XINPUT_GAMEPAD_A))return VK_SPACE;
            if(boutons&XINPUT_GAMEPAD_X)return 'V';
            if(dir==3)return VK_LEFT;
            if(dir==4)return VK_RIGHT;
            return 0;
        }
        if(boutons&XINPUT_GAMEPAD_B)return VK_ESCAPE;
        if(boutons&XINPUT_GAMEPAD_START)return ui.page==Page::Pause?'P':VK_RETURN;
        if(boutons&XINPUT_GAMEPAD_A)return VK_RETURN;
        if(dir==3)return VK_LEFT;
        if(dir==4)return VK_RIGHT;
        if(dir==2)return VK_DOWN;
        if(dir==1)return VK_UP;
        if(boutons&XINPUT_GAMEPAD_LEFT_SHOULDER)
            return ui.page==Page::Options?VK_PRIOR:ui.page==Page::Accueil?VK_TAB:VK_LEFT;
        if(boutons&XINPUT_GAMEPAD_RIGHT_SHOULDER)
            return ui.page==Page::Options?VK_NEXT:ui.page==Page::Accueil?VK_TAB:VK_RIGHT;
        if(boutons&XINPUT_GAMEPAD_X)return ui.page==Page::Pause||ui.page==Page::Resultats?'L':VK_TAB;
        if(boutons&XINPUT_GAMEPAD_Y)return ui.page==Page::Pause&&ui.joueurs>1?VK_TAB:'M';
        return 0;
    }
    static bool touche(int code){return (GetAsyncKeyState(code)&0x8000)!=0;}

public:
    std::array<Commandes,4> commandes{};
    std::array<bool,4> demandeReplacer{};
    bool demandeKlaxon=false;
    bool activite=false;        // une manette a servi au dernier relevé
    ~Entrees(){arreter();}
    void arreter(){
        commandes={};demandeReplacer={};demandeKlaxon=false;
        for(int i=0;i<4;++i)manettes[i].arreter(i);
    }
    // Appelée par WM_KEYDOWN, hors répétition automatique. Rapport supérieur
    // puis inférieur de chaque joueur : E et A, T et G, O et U, 9 et 7 du pavé.
    void frappe(int code){
        constexpr int rapports[][2]={{'E','A'},{'T','G'},{'O','U'},{VK_NUMPAD9,VK_NUMPAD7}};
        for(int j=0;j<4;++j){frappeHaut[j]|=code==rapports[j][0];frappeBas[j]|=code==rapports[j][1];}
    }
    // Sans `commander`, le relevé ne sert qu'à voir une présence : pendant la
    // démonstration, un bouton y met fin et n'atteint pas le menu.
    template<class Interface> void lire(HWND fenetre,Interface& ui,Simulation& sim,Lecture* lecture=nullptr,bool commander=true){
        using Page=decltype(ui.page);
        commandes={};demandeReplacer={};demandeKlaxon=false;
        sim.derive={};sim.analogique={};activite=false;
        // Les frappes reçues hors conduite sont jetées avec ce relevé.
        const auto recuHaut=std::exchange(frappeHaut,{}),recuBas=std::exchange(frappeBas,{});
        if(!fenetre||GetForegroundWindow()!=fenetre){
            actif=false;sim.haut={};sim.bas={};arreter();return;
        }
        const int joueurs=std::clamp(ui.joueurs,1,4);
        const auto maintenant=GetTickCount64();
        const double temps=maintenant*.001;
        for(int i=0;i<4;++i){
            manettes[i].relever(i,maintenant,actif);
            activite|=manettes[i].active();
        }
        if(!commander){arreter();actif=true;return;}
        const bool enPiste=ui.page==Page::Piste&&!ui.pause()&&!ui.reprise;
        if(attribuer(joueurs)&&enPiste)ui.touche('P');

        // Capture interactive d'un bouton ou d'un axe dans Réglages → Commandes.
        if(ui.demandeCapture>=0){
            int a=std::exchange(ui.demandeCapture,-1);
            int j=std::clamp(ui.joueurManette,0,3);
            int idx=affectations[j];
            manette::EtatBrut brut=idx>=0&&manettes[idx].connectee?manettes[idx].brut:manette::EtatBrut{};
            if(!brut.connectee)for(const auto& m:manettes)if(m.connectee){brut=m.brut;break;}
            captureManette.demarrer(j,manette::ActionConduite(a),brut);
        }
        if(ui.actionCapture<0)captureManette.active=false;
        if(captureManette.active){
            arreter();
            int j=std::clamp(captureManette.joueur,0,3);
            int idx=affectations[j];
            const manette::EtatBrut* source=(idx>=0&&manettes[idx].connectee)?&manettes[idx].brut:nullptr;
            if(!source)for(const auto& m:manettes)if(m.connectee){source=&m.brut;break;}
            if(source&&captureManette.avancer(*source)){
                if(captureManette.terminee){
                    ui.profilsManette[j].affecter(captureManette.action,captureManette.resultat);
                }
                ui.actionCapture=-1;++ui.revisionManette;
            }
            actif=true;return;
        }

        if(!enPiste){
            for(int i=0;i<4;++i){
                auto& m=manettes[i];
                if(!m.connectee)continue;
                int dir=m.repetition.avancer(m.brut,m.memeConnexion?&m.precedent:nullptr,temps);
                int action=navigation(ui,m.fronts,dir);
                if(action){
                    if(!lecture||!lecture->touche(ui,action))ui.touche(action);
                    break;
                }
            }
        }else{
            for(auto& m:manettes)m.repetition.reinitialiser();
        }

        bool conduite=ui.page==Page::Piste&&!ui.pause()&&!ui.reprise;
        constexpr int codes[][4]={
            {VK_UP,VK_DOWN,VK_LEFT,VK_RIGHT},
            {'Z','S','Q','D'}, {'I','K','J','L'},
            {VK_NUMPAD8,VK_NUMPAD5,VK_NUMPAD4,VK_NUMPAD6}
        };
        for(int j=0;j<joueurs;++j){
            auto lireClavier=[&](int n){return touche(codes[j][n])||(joueurs==1&&touche(codes[1][n]));};
            bool haut=actif&&recuHaut[j],bas=actif&&recuBas[j];
            if(!conduite)continue;
            if(int index=affectations[j];index>=0){
                auto& m=manettes[index];
                if(m.fronts&(XINPUT_GAMEPAD_START|XINPUT_GAMEPAD_B)){ui.touche('P');conduite=false;break;}
                if(!j&&(m.fronts&XINPUT_GAMEPAD_Y))ui.touche('M');
                auto lecturePad=ui.profilsManette[j].lire(m.brut,m.memeConnexion?&m.precedent:nullptr,ui.zoneMorte);
                if(lecturePad.vue)ui.touche(j?VK_F1+j:'V');
                if(lecturePad.replacer&&!ui.salon.course)demandeReplacer[j]=true;
                if(lecturePad.klaxon)demandeKlaxon=true;
                if(!ui.piloteAuto){
                    auto& c=commandes[j];
                    c={float(lireClavier(0)),float(lireClavier(1)||(!j&&touche(VK_SPACE))),float(lireClavier(3))-float(lireClavier(2))};
                    sim.derive[j]=(!j&&touche(VK_SHIFT))||lecturePad.derive;
                    c.gaz=std::max(c.gaz,lecturePad.commandes.gaz);
                    c.frein=std::max(c.frein,lecturePad.commandes.frein);
                    if(!c.direction){
                        c.direction=lecturePad.commandes.direction;
                        sim.analogique[j]=lecturePad.analogique;
                    }
                    haut|=lecturePad.rapportHaut;
                    bas|=lecturePad.rapportBas;
                    c.direction=std::clamp(c.direction*ui.sensibilite,-1.f,1.f);
                    sim.haut[j]|=haut;sim.bas[j]|=bas;
                }
            }else if(!ui.piloteAuto){
                auto& c=commandes[j];
                c={float(lireClavier(0)),float(lireClavier(1)||(!j&&touche(VK_SPACE))),float(lireClavier(3))-float(lireClavier(2))};
                sim.derive[j]=!j&&touche(VK_SHIFT);
                c.direction=std::clamp(c.direction*ui.sensibilite,-1.f,1.f);
                sim.haut[j]|=haut;sim.bas[j]|=bas;
            }
        }
        if(!conduite||ui.piloteAuto){sim.haut={};sim.bas={};}
        if(!conduite)arreter();
        actif=true;
    }
    template<class Interface> void vibrer(const Interface& ui,const Simulation& sim){
        using Page=decltype(ui.page);
        const auto maintenant=GetTickCount64();
        const bool v=actif&&ui.vibrations&&ui.force>0&&ui.page==Page::Piste&&!ui.pause()&&
                     !ui.piloteAuto&&!ui.attenteClassement&&!ui.demonstration&&!ui.reprise;
        for(int j=0;j<4;j++){
            int index=affectations[j];
            if(index<0)continue;
            if(v&&j<sim.joueurs)manettes[index].vibrer(index,maintenant,sim.etats[j],sim.vibPiste[j],ui.force);
            else manettes[index].arreter(index);
        }
    }
};

} // namespace bitume
