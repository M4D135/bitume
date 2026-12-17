#pragma once
#import <GameController/GameController.h>
#import <CoreHaptics/CoreHaptics.h>
#import <AVFoundation/AVFoundation.h>
#include "Son.hpp"

namespace bitume {
// Le moteur haptique est celui du contrôleur attribué à ce pilote. Ne pas
// ouvrir de périphérique en l'absence de consentement ou en mesure hors écran.
struct RetourManette {
    __weak GCController* source=nil;
    CHHapticEngine* moteur=nil;
    id<CHHapticAdvancedPatternPlayer> lecteur=nil;
    double suivant=0;
    int rapport=0;
    uint64_t choc=0;

    static float intensite(const Pilote& p,const acoustique::Contact* sol,bool changement,bool impact){
        float v=std::min(1.f,std::abs(p.vitesse)*.04f);
        float piste=sol?std::max({sol->roulement*.27f,sol->vibreurG,sol->vibreurD,
                      sol->patinage*.5f,sol->blocage*.7f}):.09f;
        float tours=.11f*std::clamp(p.regime/13000.f,0.f,1.f);
        return std::clamp(tours+v*piste+(changement?.45f:0.f)+(impact&&sol?sol->choc:0.f),0.f,1.f);
    }
    void arreter(){
        [lecteur stopAtTime:0 error:nil];
        [moteur stopWithCompletionHandler:nil];
        moteur=nil;lecteur=nil;source=nil;rapport=0;choc=0;suivant=0;
    }
    ~RetourManette(){arreter();}
    void suivre(GCController* manette,const Pilote& p,const acoustique::Contact* sol,float force,double t){
        if(!manette||force<=0||manette!=source){
            if(moteur||lecteur||source)arreter();
            if(!manette||force<=0)return;
        }
        if(t<suivant)return;
        suivant=t+.04; // Enveloppe indépendante de la fréquence de l'écran.
        float gain=force*intensite(p,sol,rapport&&rapport!=p.rapport,sol&&choc!=sol->numero);
        rapport=p.rapport;if(sol)choc=sol->numero;
        if(!source){
            source=manette;
            moteur=[manette.haptics createEngineWithLocality:GCHapticsLocalityDefault];
            if(!moteur||![moteur startAndReturnError:nil])return;
            auto amplitude=[[CHHapticEventParameter alloc] initWithParameterID:CHHapticEventParameterIDHapticIntensity value:1.f];
            auto evenement=[[CHHapticEvent alloc] initWithEventType:CHHapticEventTypeHapticContinuous
                                parameters:@[amplitude] relativeTime:0 duration:1];
            auto initial=[[CHHapticDynamicParameter alloc] initWithParameterID:CHHapticDynamicParameterIDHapticIntensityControl
                                value:gain relativeTime:0];
            auto motif=[[CHHapticPattern alloc] initWithEvents:@[evenement] parameters:@[initial] error:nil];
            if(!motif)return;
            lecteur=[moteur createAdvancedPlayerWithPattern:motif error:nil];
            lecteur.loopEnabled=YES;
            if(![lecteur startAtTime:0 error:nil])lecteur=nil;
        }else if(lecteur){
            auto amplitude=[[CHHapticDynamicParameter alloc] initWithParameterID:CHHapticDynamicParameterIDHapticIntensityControl
                                  value:gain relativeTime:0];
            if(![lecteur sendParameters:@[amplitude] atTime:0 error:nil]){
                arreter();suivant=t+1;
            }
        }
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
