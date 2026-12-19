#pragma once
#include "Simulation.hpp"
#include "Lecture.hpp"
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
        WORD fronts=0,boutons=0;
        bool connectee=false;
        ULONGLONG prochaineLecture=0,prochaineVibration=0;
        uint64_t choc=0;
        int rapport=0;
        WORD gain=0;

        void moteur(int index,WORD force){
            if(force==gain)return;
            XINPUT_VIBRATION effet{force,force};
            XInputSetState(index,&effet);
            gain=force;
        }
        void arreter(int index){
            moteur(index,0);prochaineVibration=0;choc=0;rapport=0;
        }
        void relever(int index,ULONGLONG t,bool premierPlan){
            fronts=0;
            if(t<prochaineLecture)return;
            XINPUT_STATE etat{};
            if(XInputGetState(index,&etat)!=ERROR_SUCCESS){
                // Une recherche de contrôleur absent est plus coûteuse
                // qu'une lecture normale. Échelonner les nouvelles tentatives.
                *this={};prochaineLecture=t+500+31*index;return;
            }
            pad=etat.Gamepad;
            WORD touches=pad.wButtons;
            int x=pad.sThumbLX,y=pad.sThumbLY;
            if(std::abs(x)>std::max(21300,std::abs(y)))
                touches|=x<0?XINPUT_GAMEPAD_DPAD_LEFT:XINPUT_GAMEPAD_DPAD_RIGHT;
            if(std::abs(y)>std::max(21300,std::abs(x)))
                touches|=y<0?XINPUT_GAMEPAD_DPAD_DOWN:XINPUT_GAMEPAD_DPAD_UP;
            // Une reconnexion ou une réactivation avec A déjà appuyé ne
            // doit jamais valider le menu ou engager un rapport par erreur.
            if(connectee&&premierPlan)fronts=touches&~boutons;
            connectee=true;boutons=touches;
        }
        static float pedale(BYTE valeur){
            constexpr int seuil=XINPUT_GAMEPAD_TRIGGER_THRESHOLD;
            return std::max(int(valeur)-seuil,0)/float(255-seuil);
        }
        float direction(float zone)const{
            float x=pad.sThumbLX/32767.f;
            zone=std::clamp(zone,0.f,.4f);
            float u=std::clamp((std::abs(x)-zone)/(1-zone),0.f,1.f);
            return std::copysign(u*(.75f+.25f*u*u),x);
        }
        // Mêmes gestes que sur Mac. Le stick gauche ne compte qu'au seuil du
        // menu : quitter la démonstration plus tôt déplacerait la sélection.
        bool active()const{
            return connectee&&(fronts||pedale(pad.bRightTrigger)>.15f||pedale(pad.bLeftTrigger)>.15f||
                               std::hypot(float(pad.sThumbRX),float(pad.sThumbRY))>16384);
        }
        void vibrer(int index,ULONGLONG t,const Telemetrie& p,const acoustique::Contact* sol,float force){
            if(t<prochaineVibration)return;
            prochaineVibration=t+40;
            // Même enveloppe à 25 Hz que RetourManette du Mac. Le signal
            // des contacts de piste ne concerne que la première voiture.
            float vitesse=std::min(1.f,std::abs(p.vitesse)*.04f);
            float piste=sol?std::max({sol->roulement*.27f,sol->vibreurG,sol->vibreurD,
                                     sol->patinage*.5f,sol->blocage*.7f}):.09f;
            float tours=.11f*std::clamp(p.regime/13000.f,0.f,1.f);
            float changement=rapport&&rapport!=p.rapport?.45f:0;
            float impact=sol&&choc!=sol->numero?sol->choc:0;
            rapport=p.rapport;
            if(sol)choc=sol->numero;
            moteur(index,WORD(65535*std::clamp(force,0.f,1.f)*std::clamp(tours+vitesse*piste+changement+impact,0.f,1.f)));
        }
    };
    std::array<Manette,4> manettes{};
    std::array<int,4> affectations{-1,-1,-1,-1};
    std::array<bool,4> frappeHaut{},frappeBas{};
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
    template<class Interface> static int navigation(const Interface& ui,WORD boutons,int joueur){
        using Page=decltype(ui.page);
        if(ui.reprise){
            if(boutons&XINPUT_GAMEPAD_B)return VK_ESCAPE;
            if(boutons&(XINPUT_GAMEPAD_START|XINPUT_GAMEPAD_A))return VK_SPACE;
            if(boutons&XINPUT_GAMEPAD_X)return 'V';
            if(boutons&XINPUT_GAMEPAD_DPAD_LEFT)return VK_LEFT;
            if(boutons&XINPUT_GAMEPAD_DPAD_RIGHT)return VK_RIGHT;
            return 0;
        }
        if(ui.page==Page::Piste){
            if(boutons&(XINPUT_GAMEPAD_START|XINPUT_GAMEPAD_B))return 'P';
            if(boutons&XINPUT_GAMEPAD_X)return joueur?VK_F1+joueur:'V';
            if(!joueur&&(boutons&XINPUT_GAMEPAD_Y))return 'M';
            return 0;
        }
        if(boutons&XINPUT_GAMEPAD_B)return VK_ESCAPE;
        if(boutons&XINPUT_GAMEPAD_START)return ui.page==Page::Pause?'P':VK_RETURN;
        if(boutons&XINPUT_GAMEPAD_A)return VK_RETURN;
        if(boutons&XINPUT_GAMEPAD_DPAD_LEFT)return VK_LEFT;
        if(boutons&XINPUT_GAMEPAD_DPAD_RIGHT)return VK_RIGHT;
        if(boutons&XINPUT_GAMEPAD_DPAD_DOWN)return VK_DOWN;
        if(boutons&XINPUT_GAMEPAD_DPAD_UP)return VK_UP;
        if(boutons&XINPUT_GAMEPAD_LEFT_SHOULDER)
            return ui.page==Page::Options?VK_PRIOR:ui.page==Page::Accueil?VK_TAB:VK_LEFT;
        if(boutons&XINPUT_GAMEPAD_RIGHT_SHOULDER)
            return ui.page==Page::Options?VK_NEXT:ui.page==Page::Accueil?VK_TAB:VK_RIGHT;
        if(boutons&XINPUT_GAMEPAD_X)return ui.page==Page::Pause||ui.page==Page::Resultats?'L':VK_TAB;
        if(boutons&XINPUT_GAMEPAD_Y)return 'M';
        return 0;
    }
    static bool touche(int code){return (GetAsyncKeyState(code)&0x8000)!=0;}

public:
    std::array<Commandes,4> commandes{};
    bool activite=false;        // une manette a servi au dernier relevé
    ~Entrees(){arreter();}
    void arreter(){
        commandes={};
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
        commandes={};sim.derive={};sim.analogique={};activite=false;
        // Les frappes reçues hors conduite sont jetées avec ce relevé.
        const auto recuHaut=std::exchange(frappeHaut,{}),recuBas=std::exchange(frappeBas,{});
        if(!fenetre||GetForegroundWindow()!=fenetre){
            actif=false;sim.haut={};sim.bas={};arreter();return;
        }
        const int joueurs=std::clamp(ui.joueurs,1,4);
        const auto maintenant=GetTickCount64();
        for(int i=0;i<4;++i){
            manettes[i].relever(i,maintenant,actif);
            activite|=manettes[i].active();
        }
        if(!commander){arreter();actif=true;return;}
        const bool enPiste=ui.enCourse()&&!ui.pause();
        if(attribuer(joueurs)&&enPiste)ui.touche('P');
        else for(int j=0;j<joueurs;++j){
            int index=affectations[j];
            if(index<0)continue;
            int action=navigation(ui,manettes[index].fronts,j);
            if(action){
                if(!lecture||!lecture->touche(ui,action))ui.touche(action);
                break;
            }
        }
        bool conduite=enPiste&&!ui.pause()&&ui.enCourse();
        constexpr int codes[][4]={
            {VK_UP,VK_DOWN,VK_LEFT,VK_RIGHT},
            {'Z','S','Q','D'}, {'I','K','J','L'},
            {VK_NUMPAD8,VK_NUMPAD5,VK_NUMPAD4,VK_NUMPAD6}
        };
        for(int j=0;j<joueurs;++j){
            auto lire=[&](int n){return touche(codes[j][n])||(joueurs==1&&touche(codes[1][n]));};
            // Une frappe reçue pendant que la fenêtre revenait au premier
            // plan ne doit pas engager un rapport : même garde que les manettes.
            bool haut=actif&&recuHaut[j],bas=actif&&recuBas[j];
            if(!conduite||ui.piloteAuto)continue;
            auto& c=commandes[j];
            c={float(lire(0)),float(lire(1)||(!j&&touche(VK_SPACE))),float(lire(3))-float(lire(2))};
            sim.derive[j]=!j&&touche(VK_SHIFT);
            if(int index=affectations[j];index>=0){
                auto& m=manettes[index];
                c.gaz=std::max(c.gaz,m.pedale(m.pad.bRightTrigger));
                c.frein=std::max(c.frein,m.pedale(m.pad.bLeftTrigger));
                if(!c.direction){
                    c.direction=m.direction(ui.zoneMorte);
                    sim.analogique[j]=true;
                }
                sim.derive[j]|=bool(m.pad.wButtons&XINPUT_GAMEPAD_LEFT_THUMB);
                haut|=bool(m.fronts&XINPUT_GAMEPAD_RIGHT_SHOULDER);
                bas|=bool(m.fronts&XINPUT_GAMEPAD_LEFT_SHOULDER);
            }
            c.direction=std::clamp(c.direction*ui.sensibilite,-1.f,1.f);
            sim.haut[j]|=haut;sim.bas[j]|=bas;
        }
        if(!conduite||ui.piloteAuto){sim.haut={};sim.bas={};}
        if(!conduite)arreter();
        actif=true;
    }
    template<class Interface> void vibrer(const Interface& ui,const Simulation& sim){
        const auto maintenant=GetTickCount64();
        bool v=actif&&ui.vibrations&&ui.force>0&&ui.enCourse()&&!ui.pause();
        for(int j=0;j<4;j++){
            int index=affectations[j];
            if(index<0)continue;
            if(v&&j<sim.joueurs)manettes[index].vibrer(index,maintenant,sim.etats[j],j?nullptr:&sim.sonPiste,ui.force);
            else manettes[index].arreter(index);
        }
    }
};

} // namespace bitume
