#pragma once
#import <JavaScriptCore/JavaScriptCore.h>
#import <Foundation/Foundation.h>
#include "Monde.hpp"
#include "Scene.hpp"
#include "Pilotage.hpp"
#include "Son.hpp"
#include "ManetteCommune.hpp"
#include "physique/Salon.hpp"
#include "route/Profil.hpp"

namespace bitume {
struct Telemetrie {
    int pneus=0,prochains=0,stand=0,position=0,appuis=0;
    float usure=0,sante=1,essence=-1,reste=0;
    std::array<float,4> usures{},suspensions{}; // AVG, AVD, ARG, ARD
    bool abandon=false,tourValide=true;
    double progression=0,tempsFinal=-1,meilleur=0;
};
struct VoieStands {
    float debut=0,fin=0,garage0=0,garage1=0,sBox=0,dBox=0,d=0,demi=0;
    float dFond=0,dMur=0,mur0=0,mur1=0,vitesse=0,cote=0;
};

// Un contexte par jeu, réutilisé d'une piste à l'autre sur le fil de simulation.
// Le Circuit fourni au départ doit vivre jusqu'à la fin de la séance.
class Physique : public LiaisonSalon {
    friend class RouteSansFin;
#ifdef BITUME_RELAIS_TEST
    friend struct HorlogeRelais;
#endif
    JSContext *contexte=nil;
    JSValue *jeu=nil,*table=nil,*tableScene=nil,*avancer=nil;
    const Circuit *piste=nullptr;
    static constexpr int debut=48,taille=40,son=debut+12*taille;
    static constexpr int pots=son+10,taillePots=5+4*8;
    static constexpr int feuxStop=pots+12*taillePots;
    static constexpr int vib=feuxStop+1,tailleVib=18,feux0=vib+4*tailleVib,tailleFeu=4;
    static constexpr int tailleTrame=feux0+12*tailleFeu;
    static std::string texte(JSValue *v) {
        return v.toString.UTF8String ?: "Erreur JavaScriptCore";
    }
    void controler() const {
        if (JSValue *e=contexte.exception) {
            contexte.exception=nil;
            throw std::runtime_error("PhysX p65 : "+texte(e)+"\n"+texte(e[@"stack"]));
        }
    }
    double* donnees() const {
        // JSC ne garantit la validité de ce pointeur que jusqu'au prochain
        // appel dans la VM. Le relire systématiquement après le pas.
        JSValueRef erreur=nullptr;
        auto t=JSValueToObject(contexte.JSGlobalContextRef,table.JSValueRef,&erreur);
        auto p=t?JSObjectGetTypedArrayBytesPtr(contexte.JSGlobalContextRef,t,&erreur):nullptr;
        if (erreur || !p) throw std::runtime_error("Trame p65 inaccessible");
        return static_cast<double*>(p);
    }
    const float* donneesScene(size_t& n) const {
        n=0;
        if (!tableScene) return nullptr;
        JSValueRef erreur=nullptr;
        auto ctx=contexte.JSGlobalContextRef;
        if (JSValueGetTypedArrayType(ctx,tableScene.JSValueRef,&erreur)!=kJSTypedArrayTypeFloat32Array || erreur)
            return nullptr;
        auto t=JSValueToObject(ctx,tableScene.JSValueRef,&erreur);
        auto p=t?JSObjectGetTypedArrayBytesPtr(ctx,t,&erreur):nullptr;
        const size_t octets=t&&!erreur?JSObjectGetTypedArrayByteLength(ctx,t,&erreur):0;
        if (erreur || !p || octets<sizeof(float)) return nullptr;
        n=octets/sizeof(float);
        return static_cast<const float*>(p);
    }
    void lireScene(Course& course) {
        size_t n=0;
        if (const float* p=donneesScene(n)) {
            scene.lire(p,n);
        } else {
            scene.effacer();
        }
        for (int i=0;i<course.participants;i++) {
            const auto& v=scene.voitures[size_t(i)];
            auto& p=course.pilotes[size_t(i)];
            p.cric=v.cric;p.rouesDeposees=v.rouesDeposees;p.piloteDehors=v.piloteDehors;
        }
    }
    static V vecteur(const double *v) {return {float(v[0]),float(v[1]),float(v[2])};}
    static void pose(const Circuit& c,Pilote& p,const double *u) {
        // Décomposer les axes du corps dans le même repère que orientation()
        // de Rendu.hpp. Les virages inclinés et les sauts gardent leurs angles.
        const auto cadre=repere(positionPiste(c,p.s),
            axe(positionPiste(c,p.s+.65f))-axe(positionPiste(c,p.s-.65f)));
        const V delta=vecteur(u)-cadre.p,f=vecteur(u+3),d=vecteur(u+6);
        p.d=simd_dot(delta.xz,cadre.d.xz)/simd_length_squared(cadre.d.xz);
        p.hauteur=delta.y-p.d*cadre.d.y;
        p.lacet=std::atan2(simd_dot(f,cadre.d),simd_dot(f,cadre.a));
        p.tangage=std::asin(std::clamp(simd_dot(f,cadre.h),-1.f,1.f));
        const V droit=cadre.d*std::cos(p.lacet)-cadre.a*std::sin(p.lacet);
        p.roulis=std::atan2(-simd_dot(d,simd_cross(droit,f)),simd_dot(d,droit));
    }
    void lire(Course& course,bool tourner) {
        const double* t=donnees();
        for (int i=0;i<debut+taille*course.participants;i++)
            if (!std::isfinite(t[i])) throw std::runtime_error("Trame p65 non finie, champ "+std::to_string(i));
        const double *a=t+son;
        for(int i=0;i<9;i++)if(!std::isfinite(a[i]))throw std::runtime_error("Télémétrie audio invalide");
        const double masque=t[feuxStop];
        if(!Course::motValide(masque,course.participants))
            throw std::runtime_error("Trame des feux stop invalide");
        course.lireDrapeaux(int(masque));
        sonPiste={float(a[0]),float(a[1]),float(a[2]),float(a[3]),float(a[4]),
                  float(a[5]),float(a[6]),float(a[7]),uint64_t(a[8])};
        for(int i=0;i<4;i++){
            const double* v=t+vib+i*tailleVib;
            for(int k=0;k<tailleVib;k++)if(!std::isfinite(v[k]))
                throw std::runtime_error("Trame de vibration invalide");
            vibPiste[i]=manette::TelemetrieVibration::lire(v);
        }
        course.temps=t[0];course.tempsTour=t[1];course.meilleur=t[2];
        course.position=int(t[3]);course.fini=bool(t[4]);pasEffectues=uint64_t(t[5]);
        if(!course.temps)attenteDepart=double(pasEffectues)/120.;
        feuxAllumes=int(t[6]);chronoParti=bool(t[7]);ventX=t[12];ventZ=t[15];pluiePiste=t[47];
        for (int i=0;i<course.participants;i++) {
            const double *u=t+debut+i*taille;
            Pilote& p=course.pilotes[i];Telemetrie& e=etats[i];
            p.s=u[0];p.vitesse=u[1];p.volant=u[2];p.regime=u[3];p.braquage=u[4];
            // À l'arrivée la simulation s'arrête : la main reprend le volant.
            suivreBoite(p,int(u[5]),tourner);if(course.fini)p.passage=1;
            p.coupure=std::max(0.,u[6]);p.tour=int(u[7]);
            p.arrive=bool(u[8]);p.vertical=u[9];
            p.feuStop=(int(masque)&(1<<i))!=0;
            pose(*piste,p,u+10);
            // 123 tours avant correspondent à 115 tours arrière de ROUES_VUES.
            if (tourner) p.rotation=std::fmod(p.rotation+p.vitesse/(120.f*.345f),123.f*6.283185307f);
            e.pneus=int(u[19]);e.prochains=int(u[20]);e.stand=int(u[21]);
            e.position=int(u[22]);e.appuis=int(u[23]);
            e.sante=u[24];e.essence=u[25];e.reste=u[26];
            std::copy_n(u+27,4,e.usures.begin());
            std::copy_n(u+31,4,e.suspensions.begin());
            // ph.offsets de PhysX est déjà relatif au centre de chaque
            // roue au repos. Conserver ce pas dans la pose et la reprise.
            p.debattement=e.suspensions;
            const double* z=t+pots+i*taillePots;
            for(int k=0;k<taillePots;k++)if(!std::isfinite(z[k]))
                throw std::runtime_error("Trame d’échappement invalide");
            auto& ech=p.echappement;
            ech.numero=uint64_t(z[0]);ech.genre=int(z[1]);ech.force=float(z[2]);
            ech.variante=int(z[3]);ech.hauteur=float(z[4]);
            z+=5;
            for(auto& f:ech.sorties){
                f={float(z[0]),float(z[1]),float(z[2]),float(z[3]),
                   float(z[4]),float(z[5]),float(z[6]),float(z[7])};
                z+=8;
            }
            e.usure=*std::max_element(e.usures.begin(),e.usures.end());
            e.abandon=bool(u[35]);e.tourValide=bool(u[36]);e.progression=u[37];
            e.tempsFinal=u[38];e.meilleur=u[39];
            brasier(p,t+feux0+i*tailleFeu);
        }
        lireScene(course);
    }
    static void brasier(Pilote& p,const double* f){
        for(int k=0;k<tailleFeu;k++)if(!(f[k]>=0&&f[k]<1e6))throw std::runtime_error("Trame du feu invalide");
        p.feu=std::min(1.f,float(f[0]));p.fumee=std::min(1.f,float(f[1]));
        p.explosions=int(f[2]);p.epave=std::min(2,int(f[3]));
    }
public:
    int niveau=1,aide=-1,difficulte=1,joueurs=1,saison=2,vent=0;
    float ventX=0,ventZ=0,pluiePiste=0;
    bool manuelle=false,stands=false,feux=false,chronoParti=false;
    int feuxAllumes=-1;
    uint32_t graine=42;
    uint64_t pasEffectues=0;
    // Le chrono attend le feu vert. La pluie, le vent et la faune, non : ces
    // secondes s'ajoutent au temps de course pour dater l'image.
    double attenteDepart=0;
    int trianglesSol=0,corps=0;
    std::string version;
    VoieStands voie;
    acoustique::Contact sonPiste;
    std::array<manette::TelemetrieVibration,4> vibPiste{};
    std::array<Telemetrie,12> etats{};
    std::array<bool,4> haut{},bas{},derive{},analogique{};
    SceneAnimee scene;

    explicit Physique(const std::filesystem::path& ressources) {
        @autoreleasepool {
            contexte=[JSContext new];
            // Le binaire WASM est déjà dans le module de FERRO. L'URL demandée
            // par Emscripten ne sert que de nom, sans chargement externe.
            contexte[@"atob"]=^NSString*(NSString* s){
                NSData *octets=[[NSData alloc] initWithBase64EncodedString:s options:0];
                return [[NSString alloc] initWithData:octets encoding:NSISOLatin1StringEncoding];
            };
            contexte[@"journal"]=^(JSValue *message){NSLog(@"BITUME PhysX %@",message);};
            [contexte evaluateScript:@"globalThis.window=globalThis;globalThis.performance={now:Date.now};"
                "globalThis.console={log:journal,warn:journal,error:journal};"
                "globalThis.URL=class {constructor(nom){this.href=nom}};"];
            controler();
            NSURL *url=[NSURL fileURLWithPath:@((ressources/"physique-p65.js").c_str())];
            NSError *erreur=nil;
            NSString *source=[NSString stringWithContentsOfURL:url encoding:NSUTF8StringEncoding error:&erreur];
            if (!source) throw std::runtime_error(erreur.localizedDescription.UTF8String);
            [contexte evaluateScript:source withSourceURL:url];
            controler();
            preparerSalon(contexte);
            jeu=contexte[@"physiqueMetal"];
            if (jeu.isUndefined) throw std::runtime_error("Physique BITUME absente");
            // WebAssembly.instantiate rend une promesse. Attendre une seule
            // fois au chargement, avant la boucle de présentation.
            NSDate *limite=[NSDate dateWithTimeIntervalSinceNow:30];
            while ([jeu[@"version"] isUndefined]) {
                @autoreleasepool {
                    if (![jeu[@"erreur"] isUndefined]) throw std::runtime_error(texte(jeu[@"erreur"]));
                    if (limite.timeIntervalSinceNow<=0) throw std::runtime_error("Délai de chargement PhysX expiré");
                    CFRunLoopRunInMode(kCFRunLoopDefaultMode,.001,true);
                    controler();
                }
            }
            version=texte(jeu[@"version"]);
            table=jeu[@"table"];avancer=jeu[@"pas"];
            JSValue *s=jeu[@"scene"];
            tableScene=(s&&!s.isUndefined&&!s.isNull)?s:nil;
            if ([table[@"length"] toInt32]!=tailleTrame)
                throw std::runtime_error("Format de trame PhysX incompatible");
        }
    }
    Physique(const Physique&)=delete;
    Physique& operator=(const Physique&)=delete;
    ~Physique(){if(jeu)[jeu invokeMethod:@"liberer" withArguments:@[]];}

    void depart(Course& course,const Circuit& c,int participants,int tours,float pluie,
                route::Profil* profil=nullptr,uint32_t graineRoute=1) {
        @autoreleasepool {
            if (participants<1 || participants>12 || tours<1 || joueurs<1 || joueurs>4 ||
                niveau<0 || niveau>2 || difficulte<0 || difficulte>2 || saison<0 || saison>3 || vent<0 || vent>4)
                throw std::invalid_argument("Paramètres de course p65 invalides");
            NSArray *pneus=@[@(pneusDepart[0]),@(pneusDepart[1]),@(pneusDepart[2]),@(pneusDepart[3])];
            if((profil!=nullptr)!=(c.id=="sans-fin")||(profil&&participants!=1))
                throw std::invalid_argument("Profil de route incompatible");
            NSArray* donneesRoute=profil?profil->transmettre(contexte):@[];
            [jeu invokeMethod:@"depart" withArguments:@[@(c.id.c_str()),@(c.longueur),@(participants),
                @(tours),@(pluie),@(joueurs),@(niveau),@(difficulte),pneus,@(profil?graineRoute:graine),@(feux),@(saison),@(vent),donneesRoute]];
            controler();
            piste=&c;course={};etats={};haut={};bas={};derive={};
            course.participants=participants;course.tours=c.ouvert?1:tours;
            salonEnPiste();
            scene.effacer();
            JSValue *s=jeu[@"scene"];
            tableScene=(s&&!s.isUndefined&&!s.isNull)?s:nil;
            lire(course,false);
            const double *t=donnees();
            trianglesSol=int(t[13]);corps=int(t[14]);
            stands=bool(t[32]);
            if(profil){voie={};return;}
            voie={float(t[33]),float(t[34]),float(t[35]),float(t[36]),float(t[37]),float(t[38]),
                  float(t[39]),float(t[40]),float(t[41]),float(t[42]),float(t[43]),float(t[44]),
                  float(t[45]),float(t[46])};
        }
    }
    // autoPilote : 1 confie les voitures des joueurs à l'ordinateur, 2 ajoute
    // qu'aucune n'arrête la course (démonstration de l'accueil).
    void pas(Course& course,Commandes c,float pluie,int autoPilote=0,
             Commandes c2={},Commandes c3={},Commandes c4={}) {
        if (course.fini) return;
        if (!piste || course.participants!=corps) throw std::logic_error("Course p65 non initialisée");
        double *t=donnees();
        t[8]=pluie;t[9]=niveau;t[10]=autoPilote;t[11]=manuelle;t[son+9]=aide;
        const Commandes commandes[]={c,c2,c3,c4};
        for (int i=0;i<4;i++) {
            double *u=t+16+i*4;
            u[0]=commandes[i].gaz;u[1]=commandes[i].frein;u[2]=commandes[i].direction;
            u[3]=haut[i]+2*bas[i]+4*derive[i]+8*analogique[i];
        }
        haut={};bas={};
        JSValueRef erreur=nullptr;
        auto contexteC=contexte.JSGlobalContextRef;
        auto fonction=JSValueToObject(contexteC,avancer.JSValueRef,&erreur);
        if (fonction) JSObjectCallAsFunction(contexteC,fonction,nullptr,0,nullptr,&erreur);
        if (erreur) {
            contexte.exception=[JSValue valueWithJSValueRef:erreur inContext:contexte];
            controler();
        }
        lire(course,true);
    }
    bool finirClassement(Course& course,int limitePas=0) {
        if (!piste || !course.fini || course.participants!=corps || corps==1) return true;
        bool fini=[[jeu invokeMethod:@"finirClassement" withArguments:@[@(std::max(0,limitePas))]] toBool];
        controler();
        Course classement=course;
        lire(classement,false);
        course.position=classement.position;
        return fini;
    }
    bool demanderPneus(int gomme,int joueur=0) {
        if (!piste || joueur<0 || joueur>=4 || gomme<0 || gomme>=4) return false;
        bool accepte=[[jeu invokeMethod:@"demanderPneus" withArguments:@[@(gomme),@(joueur)]] toBool];
        controler();
        if (accepte) etats[joueur].prochains=gomme;
        return accepte;
    }
    bool replacer(Course& course,int joueur=0) {
        if (!piste || joueur<0 || joueur>=4 || course.fini) return false;
        bool accepte=[[jeu invokeMethod:@"replacer" withArguments:@[@(joueur)]] toBool];
        controler();
        if (accepte) lire(course,false);
        return accepte;
    }
    void standCapture(Course& course,float secondes,bool enFeu) {
        verifier(piste!=nullptr,"Course non initialisée");
        bool ok=[[jeu invokeMethod:@"standCapture" withArguments:@[@(secondes),@(enFeu)]] toBool];
        controler();
        verifier(ok,"Arrêt au box de capture impossible");
        lire(course,false);
    }
    void ejecteCapture(Course& course,float secondes) {
        verifier(piste!=nullptr,"Course non initialisée");
        bool ok=[[jeu invokeMethod:@"ejecteCapture" withArguments:@[@(secondes)]] toBool];
        controler();
        verifier(ok,"Éjection de capture impossible");
        lire(course,false);
    }
};
} // namespace bitume
