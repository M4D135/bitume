#pragma once
#import <GameController/GameController.h>
#import <CoreHaptics/CoreHaptics.h>
#import <AVFoundation/AVFoundation.h>
#include "Son.hpp"
#include "ManetteCommune.hpp"
#include <array>

namespace bitume {
// Le moteur haptique est celui du contrôleur attribué à ce pilote. Ne pas
// ouvrir de périphérique en l'absence de consentement ou en mesure hors écran.
struct RetourManette {
    struct Canal {
        CHHapticEngine* moteur=nil;
        id<CHHapticAdvancedPatternPlayer> lecteur=nil;
        float niveau=0;
        bool demarrer(GCController* manette,GCHapticsLocality lieu,float initial){
            moteur=[manette.haptics createEngineWithLocality:lieu];
            if(!moteur||![moteur startAndReturnError:nil]){moteur=nil;return false;}
            auto amplitude=[[CHHapticEventParameter alloc] initWithParameterID:CHHapticEventParameterIDHapticIntensity value:1.f];
            auto evenement=[[CHHapticEvent alloc] initWithEventType:CHHapticEventTypeHapticContinuous
                                parameters:@[amplitude] relativeTime:0 duration:1];
            auto dyn=[[CHHapticDynamicParameter alloc] initWithParameterID:CHHapticDynamicParameterIDHapticIntensityControl
                                value:initial relativeTime:0];
            auto motif=[[CHHapticPattern alloc] initWithEvents:@[evenement] parameters:@[dyn] error:nil];
            if(!motif){arreter();return false;}
            lecteur=[moteur createAdvancedPlayerWithPattern:motif error:nil];
            lecteur.loopEnabled=YES;
            if(![lecteur startAtTime:0 error:nil]){arreter();return false;}
            niveau=initial;
            return true;
        }
        bool envoyer(float gain){
            if(!lecteur)return false;
            if(std::abs(gain-niveau)<.002f)return true;
            auto dyn=[[CHHapticDynamicParameter alloc] initWithParameterID:CHHapticDynamicParameterIDHapticIntensityControl
                                value:gain relativeTime:0];
            if(![lecteur sendParameters:@[dyn] atTime:0 error:nil])return false;
            niveau=gain;
            return true;
        }
        void arreter(){
            if(lecteur)[lecteur stopAtTime:0 error:nil];
            if(moteur)[moteur stopWithCompletionHandler:nil];
            lecteur=nil;moteur=nil;niveau=0;
        }
    };
    __weak GCController* source=nil;
    // 0: fort (poignée gauche ou défaut), 1: faible (poignée droite), 2: gâchette G, 3: gâchette D
    std::array<Canal,4> canaux{};
    bool doublePoignee=false,gachettes=false;
    manette::SyntheseVibrations synthese{};
    manette::SuiviVibration suivi{};
    double dernierTemps=-1,suivant=0;

    bool actif()const{
        for(const auto& c:canaux)if(c.moteur)return true;
        return source!=nil;
    }
    static float intensite(const Pilote& p,const acoustique::Contact* sol,bool changement,bool impact){
        float v=std::min(1.f,std::abs(p.vitesse)*.04f);
        float piste=sol?std::max({sol->roulement*.27f,sol->vibreurG,sol->vibreurD,
                      sol->patinage*.5f,sol->blocage*.7f}):.09f;
        float tours=.11f*std::clamp(p.regime/13000.f,0.f,1.f);
        return std::clamp(tours+v*piste+(changement?.45f:0.f)+(impact&&sol?sol->choc:0.f),0.f,1.f);
    }
    void calmer(){synthese.reinitialiser();suivi.reinitialiser();dernierTemps=-1;}
    void arreter(){
        for(auto& c:canaux)c.arreter();
        source=nil;doublePoignee=false;gachettes=false;suivant=0;
        calmer();
    }
    ~RetourManette(){arreter();}
    void ouvrir(GCController* manette,const manette::SortieVibration& s){
        source=manette;
        NSSet<GCHapticsLocality>* lieux=manette.haptics.supportedLocalities;
        doublePoignee=[lieux containsObject:GCHapticsLocalityLeftHandle]&&[lieux containsObject:GCHapticsLocalityRightHandle];
        gachettes=[lieux containsObject:GCHapticsLocalityLeftTrigger]&&[lieux containsObject:GCHapticsLocalityRightTrigger];
        const auto [fort,faible]=s.doubleMoteur();
        if(doublePoignee){
            bool okG=canaux[0].demarrer(manette,GCHapticsLocalityLeftHandle,s.fort);
            bool okD=canaux[1].demarrer(manette,GCHapticsLocalityRightHandle,gachettes?s.faible:faible);
            if(!okG&&!okD){doublePoignee=false;canaux[0].demarrer(manette,GCHapticsLocalityDefault,std::max(fort,faible));}
        }else{
            canaux[0].demarrer(manette,GCHapticsLocalityDefault,std::max(fort,faible));
        }
        if(gachettes){
            if(!canaux[2].demarrer(manette,GCHapticsLocalityLeftTrigger,s.gachetteG)||
               !canaux[3].demarrer(manette,GCHapticsLocalityRightTrigger,s.gachetteD)){
                canaux[2].arreter();canaux[3].arreter();gachettes=false;
            }
        }
    }
    void suivre(GCController* manette,const Pilote& p,const manette::TelemetrieVibration& tv,float force,double t){
        if(!manette||force<=0||manette!=source){
            if(actif())arreter();
            if(!manette||force<=0||!manette.haptics)return;
        }
        if(t<suivant)return;
        double dt=(dernierTemps>=0&&t>=dernierTemps)?std::min(.25,t-dernierTemps):manette::intervalleVibration;
        dernierTemps=t;
        suivant=t+manette::intervalleVibration;
        auto entree=suivi.preparer(p.vitesse,p.regime,tv,force);
        auto s=synthese.calculer(entree,dt);
        if(!source){
            if(!s.active())return;
            ouvrir(manette,s);
            return;
        }
        const auto [fort,faible]=s.doubleMoteur();
        bool ok=true;
        if(doublePoignee){
            if(canaux[0].lecteur)ok&=canaux[0].envoyer(s.fort);
            if(canaux[1].lecteur)ok&=canaux[1].envoyer(gachettes?s.faible:faible);
        }else if(canaux[0].lecteur){
            ok&=canaux[0].envoyer(std::max(fort,faible));
        }
        if(gachettes){
            if(canaux[2].lecteur)ok&=canaux[2].envoyer(s.gachetteG);
            if(canaux[3].lecteur)ok&=canaux[3].envoyer(s.gachetteD);
        }
        if(!ok){arreter();suivant=t+1.;}
    }
};
struct VoixVirage {
    AVSpeechSynthesizer* synthese=nil;
    void silence(){if(synthese.speaking)[synthese stopSpeakingAtBoundary:AVSpeechBoundaryImmediate];}
    void annoncer(const std::string& nom,int distance,float gain){
        if(gain<=0)return;
        auto voix=[AVSpeechSynthesisVoice voiceWithLanguage:@"fr-FR"];
        if(!voix)return;
        auto texte=[NSString stringWithFormat:@"%@, dans %d mètres.",@(nom.c_str()),distance];
        auto message=[AVSpeechUtterance speechUtteranceWithString:texte];
        message.voice=voix;message.volume=gain;message.rate=.53f;
        if(!synthese)synthese=[AVSpeechSynthesizer new];
        silence();[synthese speakUtterance:message];
    }
};
}
