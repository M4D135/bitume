#import <QuartzCore/QuartzCore.h>
#import <AppKit/AppKit.h>
#import <MetalKit/MetalKit.h>
#import <ImageIO/ImageIO.h>
#import <CommonCrypto/CommonDigest.h>
#include "Tableau.hpp"
#include "Son.hpp"
#include "Coupe.hpp"
#include "Arrivee.hpp"
#include "Physique.hpp"
#include "Menu.hpp"
#include "Diorama.hpp"
#include "Tour.hpp"
#include "Reprise.hpp"
#include "Route.hpp"
#include "route/Essence.hpp"
#include "route/Decor.hpp"
#include "Manette.hpp"
#include "Presentation.hpp"
#include "Cadence.hpp"
#include "Presence.hpp"
#include "Realisateur.hpp"
#include "MiseAJourMac.hpp"
#include <chrono>
#include <functional>
#include <memory>

namespace bitume {
double heure(){return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count();}
struct Options {
    fs::path ressources,capture;
    int largeur=3420,hauteur=2146,images=0,presentation=0,circuit=0,plan=0,participants=12,tours=0;
    float pluie=1,instant=0;
    // Cadrage de capture : abscisse (m), décalage à droite (m), cap relatif
    // à la piste (degrés, positif à droite), vitesse imposée (km/h) et
    // nombre d'images successives à 1/60 s.
    float abscisse=-1,decalage=0,vitesse=0,lacet=0;
    int serie=0;
    // Voiture du joueur en feu (1 à 4, voir embraser) depuis tant de secondes,
    // ou crochet de capture aux stands / éjecté en piste.
    int feu=0;
    float depuis=0,stand=-1,ejecte=-1;
    int joueurs=1,saison=2,moment=1,coupe=-1,hz=60;
    int profil=-1,aa=-1,reflets=-1,definition=-1,optimisations=-1;
    bool hzImpose=false,chronologie=false,ecranNatif=false;
    bool largeurImposee=false,hauteurImposee=false;
    Page page=Accueil;
    bool route=false,debit=false;
    bool menu=false,muet=false,test=false,interactif=true;
    std::string signalMaj;  // --maj-prete, donné par la version précédente
    Options(int argc,char** argv){
        ressources=fs::canonical([NSBundle mainBundle].executablePath.UTF8String).parent_path().parent_path()/"Resources";
        for(int i=1;i<argc;i++){
            std::string option=argv[i];
            // La présence d’une option de mesure suffit, même avec --banc 0.
            if(option=="--test-fenetre"||option=="--capture"||option=="--banc"||option=="--debit"||option=="--presentation")
                interactif=false;
            auto valeur=[&](){verifier(++i<argc,"Valeur absente pour "+option);return argv[i];};
            if(option=="--circuit")circuit=std::stoi(valeur())-1;
            else if(option=="--chrono")participants=1;
            else if(option=="--tours"){
                std::string n=valeur();
                verifier(n=="1"||n=="2"||n=="3"||n=="5","Nombre de tours attendu 1, 2, 3 ou 5");
                tours=std::stoi(n);
            }
            else if(option=="--largeur"){largeur=std::stoi(valeur());largeurImposee=true;}
            else if(option=="--hauteur"){hauteur=std::stoi(valeur());hauteurImposee=true;}
            else if(option=="--temps")instant=std::stof(valeur());
            else if(option=="--abscisse")abscisse=std::stof(valeur());
            else if(option=="--decalage")decalage=std::stof(valeur());
            else if(option=="--vitesse")vitesse=std::stof(valeur());
            else if(option=="--lacet")lacet=std::stof(valeur());
            else if(option=="--serie")serie=std::stoi(valeur());
            else if(option=="--feu")feu=std::stoi(valeur());
            else if(option=="--depuis")depuis=std::stof(valeur());
            else if(option=="--stand")stand=std::stof(valeur());
            else if(option=="--ejecte")ejecte=std::stof(valeur());
            else if(option=="--banc"||option=="--debit"){
                verifier(!images,"Choisir un seul mode de mesure");
                debit=option=="--debit";images=std::stoi(valeur());
            }
            else if(option=="--presentation"){presentation=std::stoi(valeur());muet=true;}
            else if(option=="--chronologie")chronologie=true;
            else if(option=="--ecran-natif")ecranNatif=true;
            else if(option=="--ressources")ressources=valeur();
            else if(option=="--capture")capture=valeur();
            else if(option=="--poursuite")plan=1;
            else if(option=="--menu")menu=true;
            else if(option=="--partage")joueurs=std::stoi(valeur());
            else if(option=="--championnat")coupe=std::stoi(valeur())-1;
            else if(option=="--route")route=true;
            else if(option=="--vue")plan=std::stoi(valeur());
            else if(option=="--pluie")pluie=std::stof(valeur());
            else if(option=="--saison")saison=std::stoi(valeur());
            else if(option=="--hz"){hz=std::stoi(valeur());hzImpose=true;}
            else if(option=="--profil")profil=std::stoi(valeur());
            else if(option=="--aa")aa=std::stoi(valeur());
            else if(option=="--reflets")reflets=std::stoi(valeur());
            else if(option=="--definition")definition=std::stoi(valeur());
            else if(option=="--optimisations")optimisations=std::stoi(valeur());
            else if(option=="--moment")moment=std::stoi(valeur());
            else if(option=="--parcours"){menu=true;page=Parcours;}
            else if(option=="--conditions"){menu=true;page=Conditions;}
            else if(option=="--reglages"){menu=true;page=Reglages;}
            else if(option=="--garage"){menu=true;page=Garage;}
            else if(option=="--sec")pluie=0;
            else if(option=="--muet")muet=true;
            else if(option=="--maj-prete")signalMaj=valeur();
            else if(option=="--test-fenetre"){muet=true;test=true;}
            else if(option.starts_with("-psn_"))continue;
            else throw std::invalid_argument("Option inconnue "+option);
        }
        verifier(!ecranNatif||presentation>0,"--ecran-natif requiert --presentation");
        verifier(!chronologie||presentation>0,"--chronologie requiert --presentation");
        verifier(hz==30||hz==60||hz==120,"Fréquence attendue de 30, 60 ou 120 Hz");
        verifier(profil>=-1&&profil<=4&&aa>=-1&&aa<=3&&reflets>=-1&&reflets<=2&&
                 definition>=-1&&definition<=4&&optimisations>=-1&&optimisations<=3,"Option d’image invalide");
        verifier(joueurs>=1&&joueurs<=4&&coupe>=-1&&coupe<3&&plan>=0&&plan<=7&&plan!=2&&pluie>=0&&pluie<=1&&
                 saison>=0&&saison<4&&moment>=0&&moment<5,"Mode ou conditions hors domaine");
        verifier(int(joueurs>1)+int(participants==1)+int(coupe>=0)+int(route)<=1,"Modes incompatibles");
        if(!tours)tours=participants==1?1:3;
        verifier(presentation==0||(presentation>=2&&presentation<=20000&&!images&&capture.empty()&&!test&&!menu),"Présentation seule sur 2 à 20 000 images");
        verifier(ecranNatif||definitionValide(largeur,hauteur),"Définition non prise en charge");
        verifier(images>=0&&images<=20000&&circuit>=0&&circuit<9&&instant>=0&&instant<2400,"Options hors domaine");
        verifier(capture.empty()||capture.extension()==".png","Capture PNG attendue");
        verifier(feu>=0&&feu<=4&&depuis>=0&&depuis<=60&&(feu||depuis==0),"Incendie de capture hors domaine");
        verifier(stand<0||(std::isfinite(stand)&&stand<=60),"Instant de stand hors domaine");
        verifier(ejecte<0||(std::isfinite(ejecte)&&ejecte<=60),"Instant d’éjection hors domaine");
        verifier(int(stand>=0)+int(ejecte>=0)+int(abscisse>=0)<=1,"Choisir une seule option parmi --stand, --ejecte ou --abscisse");
        verifier((abscisse<0&&decalage==0&&vitesse==0&&lacet==0&&!serie&&!feu&&stand<0&&ejecte<0)||
                 (!debit&&(!capture.empty()||(images>0&&!serie))&&!menu&&(!route||stand>=0)&&(joueurs==1||ejecte>=0)),
                 "--abscisse, --stand, --ejecte, --decalage, --lacet, --vitesse et --feu accompagnent --capture ou --banc en course, --serie la seule capture");
        verifier(abscisse<100000&&std::abs(decalage)<=400&&std::abs(lacet)<=180&&vitesse>=0&&vitesse<=400&&serie>=0&&serie<=240,
                 "Cadrage de capture hors domaine");
    }
    static bool definitionValide(double w,double h){
        return w>=480&&w<=8192&&h>=320&&h<=8192&&w*h<=36000000;
    }
    // En mode écran, chaque dimension fournie est une contrainte indépendante.
    bool adopterEcran(NSSize pixels){
        if(!definitionValide(pixels.width,pixels.height))return false;
        int w=int(pixels.width),h=int(pixels.height);
        if(w!=pixels.width||h!=pixels.height||(largeurImposee&&w!=largeur)||(hauteurImposee&&h!=hauteur))return false;
        largeur=w;hauteur=h;
        return true;
    }
};
#include "Seance.hpp"
void capturer(Jeu& jeu,Texture sortie,const fs::path& nom){
    NSUInteger w=sortie.width,h=sortie.height,pas=(w*4+255)&~255UL;
    __attribute__((objc_precise_lifetime)) Tampon b=[jeu.rendu.gpu newBufferWithLength:pas*h options:MTLResourceStorageModeShared];
    verifier(b!=nil,"Allocation de la capture impossible");
    auto cmd=[jeu.rendu.file commandBuffer];auto e=[cmd blitCommandEncoder];
    [e copyFromTexture:sortie sourceSlice:0 sourceLevel:0 sourceOrigin:MTLOriginMake(0,0,0) sourceSize:MTLSizeMake(w,h,1)
             toBuffer:b destinationOffset:0 destinationBytesPerRow:pas destinationBytesPerImage:pas*h];
    [e endEncoding];[cmd commit];[cmd waitUntilCompleted];
    verifier(!cmd.error,erreur(cmd.error));
    auto fourni=CGDataProviderCreateWithData(nullptr,b.contents,b.length,nullptr);
    auto couleur=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    auto image=CGImageCreate(w,h,8,32,pas,couleur,uint32_t(kCGBitmapByteOrder32Little)|kCGImageAlphaNoneSkipFirst, fourni,nullptr,false,kCGRenderingIntentDefault);
    auto url=[NSURL fileURLWithPath:@(nom.c_str())];
    auto png=CGImageDestinationCreateWithURL((__bridge CFURLRef)url,CFSTR("public.png"),1,nullptr);
    verifier(png&&image,"Impossible de créer le PNG");
    CGImageDestinationAddImage(png,image,nullptr);
    bool ok=CGImageDestinationFinalize(png);
    CFRelease(png);CGImageRelease(image);CGColorSpaceRelease(couleur);CGDataProviderRelease(fourni);
    verifier(ok,"Échec d'écriture du PNG");
    CC_SHA256_CTX hash;CC_SHA256_Init(&hash);
    for(size_t y=0;y<h;y++)CC_SHA256_Update(&hash,static_cast<uint8_t*>(b.contents)+y*pas,CC_LONG(w*4));
    unsigned char sha[CC_SHA256_DIGEST_LENGTH];CC_SHA256_Final(sha,&hash);
    std::printf("{\"sha256_bgra\":\"");for(auto h:sha)std::printf("%02x",unsigned(h));std::printf("\"}\n");
}
void configurer(Jeu& jeu,const Options& o){
    auto& p=jeu.prefs.image;
    if(o.profil>=0)p.selectionnerProfil(o.profil);
    if(o.definition>=0)p.definition=o.definition;
    if(o.aa>=0)p.aa=o.aa;
    if(o.reflets>=0)p.route=o.reflets;
    if(o.optimisations>=0)p.optimisations=o.optimisations;
    if(o.hzImpose)p.cadence=o.hz==120?2:o.hz==30?4:3;
}
void banc(Jeu& jeu,const Options& o){
    configurer(jeu,o);
    auto profil=jeu.prefs.image.resoudre(jeu.rendu.profilMachine());
    auto cible=jeu.rendu.cible(format,o.largeur,o.hauteur,1);
    if(!o.menu)jeu.commencer();
    for(int i=0;i<int(o.instant*120+.5f);++i)jeu.pas(true);
    std::printf("{\"gpu\":\"%s\",\"circuit\":\"%s\",\"largeur\":%d,\"hauteur\":%d,\"msaa\":%d,\"profil\":%d,\"aa\":%d,\"reflets\":%d,\"pluie\":%.1f,\"vue\":%d,\"temps\":%.3f,\"images\":%d,\"participants\":%d,\"tours\":%d}\n",
       jeu.rendu.gpu.name.UTF8String,jeu.piste().id.c_str(),o.largeur,o.hauteur,profil.aa==2?4:1,profil.qualite,profil.aa,profil.route,jeu.pluie,o.menu?2:jeu.plan,jeu.course.temps,o.images,jeu.course.participants,jeu.course.tours);
    auto une=[&](){
        @autoreleasepool {
            auto cmd=jeu.image(cible);
            [cmd commit];[cmd waitUntilCompleted];
            verifier(cmd.status==MTLCommandBufferStatusCompleted,erreur(cmd.error));
            return (cmd.GPUEndTime-cmd.GPUStartTime)*1000;
        }
    };
    // Cadrage imposé : seule la voiture du joueur est déplacée, sans pas de
    // physique. Les rivaux, la météo et l'horloge restent ceux de --temps.
    auto cadrer=[&](int k){
        if(k)jeu.course.temps+=1./60;
        if(o.stand>=0){
            if(!k)jeu.physique.standCapture(jeu.course,o.stand,o.feu>0);
            jeu.rendu.feux.noter(jeu.piste(),jeu.course);
            // Un retour de flamme survenu pendant l'avance rapide est déjà passé :
            // le déclencher ici à age=0 peindrait toute la scène en orange.
            jeu.rendu.feux.flashVu=jeu.physique.scene.flashNum;
            return;
        }
        if(o.ejecte>=0){
            if(!k)jeu.physique.ejecteCapture(jeu.course,o.ejecte);
            jeu.rendu.feux.noter(jeu.piste(),jeu.course);
            jeu.rendu.feux.flashVu=jeu.physique.scene.flashNum;
            return;
        }
        if(o.abscisse<0&&!o.vitesse&&!o.decalage&&!o.lacet)return;
        auto& p=jeu.course.pilotes[0];
        const float v=o.vitesse/3.6f,longueur=jeu.piste().longueur;
        // L'abscisse se pose à l'image 0 seulement : les suivantes avancent de
        // v/60. Reposée à chaque image, elle figeait la série dès la deuxième.
        if(o.abscisse>=0&&!k){p.s=o.abscisse;p.lacet=0;p.hauteur=0;p.tangage=0;p.roulis=0;p.debattement={};}
        if(o.lacet)p.lacet=o.lacet*.017453293f;
        p.s+=k?v/60.f:0.f;
        if(jeu.piste().ouvert)p.s=std::clamp(p.s,0.f,longueur-1.f);
        else p.s=std::fmod(p.s+longueur,longueur);
        p.d+=k?0.f:o.decalage-(o.abscisse>=0?p.d:0.f);
        p.vitesse=v;p.rotation+=k?v/60.f/.33f:0.f;
        if(!k)jeu.rendu.gerbes.amorcerVoiture(jeu.piste(),jeu.rendu.decor.abords,jeu.course,0,jeu.pluie,jeu.niveauPluie(),jeu.estNeige());
        else jeu.rendu.gerbes.noter(jeu.piste(),jeu.rendu.decor.abords,jeu.course,jeu.pluie,jeu.niveauPluie(),0,jeu.estNeige());
        jeu.rendu.feux.noter(jeu.piste(),jeu.course);
    };
    cadrer(0);
    if(o.stand<0&&o.ejecte<0)embraser(jeu.rendu.feux,jeu.piste(),jeu.course,0,o.feu,o.depuis);
    une();
    if(jeu.rendu.batiIndices){
        // Charge du bâti dans l'image rendue : vue principale, ombres, reflet,
        // deux rétroviseurs. Sur la sortie d'erreur : la sortie standard garde
        // ses deux lignes attendues par tests/rendu.cjs.
        const auto& b=jeu.rendu.chargeBati;
        std::fprintf(stderr,"{\"bati_triangles\":{\"vue\":%u,\"ombres\":%u,\"reflet\":%u,\"retros\":[%u,%u]},\"bati_lots\":{\"vue\":%u,\"ombres\":%u,\"reflet\":%u,\"retros\":[%u,%u]}}\n",
            b.triangles[0],b.triangles[1],b.triangles[2],b.triangles[3],b.triangles[4],b.lots[0],b.lots[1],b.lots[2],b.lots[3],b.lots[4]);
    }
    if(!o.capture.empty()&&!o.serie)capturer(jeu,cible,o.capture);
    if(o.serie){
        // Images successives à 1/60 s, numérotées à partir de zéro.
        for(int k=0;k<o.serie;++k){
            if(k){cadrer(k);une();}
            char numero[16];std::snprintf(numero,sizeof numero,"-%02d.png",k);
            auto nom=o.capture;nom.replace_extension();nom+=numero;
            capturer(jeu,cible,nom);
        }
    }
    if(!o.images)return;
    for(int i=0;i<10;i++)une();
    std::vector<double> gpu,tot;
    gpu.reserve(o.images);tot.reserve(o.images);
    // Arrêter au passage de la ligne pour ne jamais chronométrer le
    // classement immobile dans la moyenne d'un tour complet.
    verifier(!jeu.course.fini,"Course déjà terminée avant le début de la mesure");
    if(o.debit){
        // Comme dans MTKView, deux commandes au plus et une seule file.
        // Chronométrer du premier pas de physique au dernier GPU terminé.
        Texture sorties[]={cible,jeu.rendu.cible(format,o.largeur,o.hauteur,1)};
        Commande commandes[2]={nil,nil};
        double debut=heure(),precedent=debut;
        auto terminer=[&](int i){
            auto cmd=commandes[i%2];
            [cmd waitUntilCompleted];
            verifier(cmd.status==MTLCommandBufferStatusCompleted,erreur(cmd.error));
            auto t=heure();
            gpu.push_back(1000*(cmd.GPUEndTime-cmd.GPUStartTime));
            tot.push_back(1000*(t-precedent));
            precedent=t;
            commandes[i%2]=nil;
        };
        int n=0;
        while(n<o.images&&!jeu.course.fini)@autoreleasepool {
            if(n>=2)terminer(n-2);
            jeu.pas(true);jeu.pas(true);
            auto cmd=jeu.image(sorties[n%2]);
            commandes[n%2]=cmd;[cmd commit];++n;
        }
        for(int i=std::max(0,n-2);i<n;i++)terminer(i);
        double duree=heure()-debut;
        for(int i=0;i<n;++i)
            printf("{\"image\":%d,\"gpu_ms\":%.6f,\"intervalle_recolte_ms\":%.6f}\n",i+1,gpu[i],tot[i]);
        std::sort(gpu.begin(),gpu.end());
        unsigned textures=jeu.hud.allocations();
        for(auto& vue:jeu.compteurs)textures+=vue.allocations();
        printf("{\"toiles\":%u,\"en_vol\":2,\"mesurees\":%d,\"joueurs\":%d,\"duree_s\":%.6f,\"images_s\":%.3f,\"gpu_p95_ms\":%.4f,"
               "\"terminee\":%s,\"abandon\":%s,\"temps_classe\":%.3f}\n",
               textures,n,jeu.joueurs,duree,n/duree,gpu[rang95(gpu.size())],
               jeu.course.fini?"true":"false",jeu.physique.etats[0].abandon?"true":"false",jeu.physique.etats[0].tempsFinal);
        return;
    }
    auto depart=heure();
    // Avec un cadrage imposé, le banc mesure ce point de vue (ou son
    // glissement à --vitesse) sans pas de physique : même scène à chaque essai.
    const bool cadre=o.abscisse>=0||o.vitesse||o.decalage||o.lacet;
    for(int i=0;i<o.images;i++){
        auto t=heure();
        if(cadre)cadrer(i+1);
        else{jeu.pas(true);jeu.pas(true);}
        gpu.push_back(une());tot.push_back((heure()-t)*1000);
        if(jeu.course.fini)break;
    }
    double duree=heure()-depart;
    for(size_t i=0;i<gpu.size();++i)
        printf("{\"image\":%zu,\"gpu_ms\":%.6f,\"mur_ms\":%.6f}\n",i+1,gpu[i],tot[i]);
    std::sort(gpu.begin(),gpu.end());std::sort(tot.begin(),tot.end());
    const size_t j=rang95(gpu.size());
    std::printf("{\"gpu_mediane_ms\":%.4f,\"gpu_p95_ms\":%.4f,\"mur_mediane_ms\":%.4f,\"mur_p95_ms\":%.4f,\"images_s\":%.3f,\"distance_fin\":%.3f,\"terminee\":%s,\"mesurees\":%zu,\"temps_fin\":%.3f,\"progression\":%.3f,\"abandon\":%s,\"temps_classe\":%.3f}\n",
                medianeTriee(gpu),gpu[j],medianeTriee(tot),tot[j],gpu.size()/duree,jeu.course.pilotes.front().s,
                jeu.course.fini?"true":"false",gpu.size(),jeu.course.temps,jeu.physique.etats[0].progression,
                jeu.physique.etats[0].abandon?"true":"false",jeu.physique.etats[0].tempsFinal);
}
}
using namespace bitume;

// Le tour à l'échelle 1:1 occupe l'écran comme le jeu. Une fenêtre sans
// bordure ne devient pas automatiquement la fenêtre clavier. Les entrées
// du pilote ne doivent ni changer le tour ni traverser la fenêtre opaque.
@interface FenetreMesure : NSWindow
@end
@implementation FenetreMesure
-(BOOL)canBecomeKeyWindow{return YES;}
-(void)sendEvent:(NSEvent*)e{
    switch(e.type){
        case NSEventTypeKeyDown:
            if(e.keyCode==53)[NSApp terminate:nil];
            return;
        case NSEventTypeKeyUp:case NSEventTypeFlagsChanged:
        case NSEventTypeMouseMoved:case NSEventTypeScrollWheel:
        case NSEventTypeLeftMouseDown:case NSEventTypeLeftMouseUp:case NSEventTypeLeftMouseDragged:
            return;
        default:[super sendEvent:e];
    }
}
@end

// État réel d'une touche, que la frappe soit arrivée ici ou non. La dérive
// répond aux deux touches Majuscule.
static bool toucheTenue(int code){
    auto lire=[](int k){return bool(CGEventSourceKeyState(kCGEventSourceStateCombinedSessionState,CGKeyCode(k)));};
    return lire(code)||(code==56&&lire(60));
}
@interface PisteView : MTKView
@property(nonatomic,assign) Jeu* jeu;
@property(nonatomic,assign) BOOL clavierLisible;   // macOS a confirmé une frappe reçue ici
@end
@implementation PisteView
-(BOOL)acceptsFirstResponder{return YES;}
-(void)keyDown:(NSEvent*)e{
    if(e.isARepeat)return;
    if(!self.clavierLisible)self.clavierLisible=toucheTenue(e.keyCode);
    // David, 19/12/2026 : la cadence « même en démo je veux voir ». F9 ou ⌘I
    // l'affiche sans quitter la démonstration.
    if(e.keyCode==101||((e.modifierFlags&NSEventModifierFlagCommand)&&e.keyCode==34)){
        auto& c=self.jeu->cadence;c.reinitialiser(!c.visible);return;
    }
    if(self.jeu->geste())return;
    if(self.jeu->saisirSalon(e.charactersIgnoringModifiers,e.keyCode))return;
    if(e.keyCode==109){
        self.jeu->prefs.image.cadence=self.preferredFramesPerSecond==60?2:3;
        self.jeu->cadence.reinitialiser(true);return;
    }
    if(e.keyCode==3){[self.window toggleFullScreen:nil];return;}
    self.jeu->touche(e.keyCode,true);
}
-(void)mouseDown:(NSEvent*)e{
    if(self.jeu->geste())return;
    [self.window makeFirstResponder:self];
    NSPoint p=[self convertPoint:e.locationInWindow fromView:nil];
    self.jeu->clic(p.x,self.isFlipped?p.y:self.bounds.size.height-p.y,self.bounds.size.width,self.bounds.size.height);
}
-(void)rightMouseDown:(NSEvent*)e{(void)e;self.jeu->geste();}
-(void)otherMouseDown:(NSEvent*)e{(void)e;self.jeu->geste();}
-(void)scrollWheel:(NSEvent*)e{(void)e;self.jeu->geste();}
-(void)mouseMoved:(NSEvent*)e{(void)e;self.jeu->effleurer();}
-(void)mouseDragged:(NSEvent*)e{
    NSPoint p=[self convertPoint:e.locationInWindow fromView:nil];
    self.jeu->glisser(p.x,self.isFlipped?p.y:self.bounds.size.height-p.y,self.bounds.size.width,self.bounds.size.height);
}
-(void)mouseUp:(NSEvent*)e{(void)e;self.jeu->relacher();}
// Seule, une touche morte laisse courir la démonstration : Cmd+Maj+3 la capture.
-(void)flagsChanged:(NSEvent*)e{self.jeu->touche(56,(e.modifierFlags&NSEventModifierFlagShift)!=0);}
-(void)keyUp:(NSEvent*)e{self.jeu->touche(e.keyCode,false);}
@end
@interface LanceurMac : NSObject<NSApplicationDelegate,NSWindowDelegate,MTKViewDelegate>{
@public Jeu* jeu;
    bool test,muet;
    int nombre,filmees;         // images de --test-fenetre, démonstration à part
    CADisplayLink* affichage;
    CFTimeInterval cibleAffichage;
    const Options* options;
    std::unique_ptr<Presentation> pres;
    NSWindow* fenetre;
    PisteView* vue;
    dispatch_semaphore_t limite;
    bool repeindre,enPiste;
    id<NSObject> eveil;
    CadenceAuto regulation;
    Presence presence;
    bool montree;               // première image achevée par la carte graphique
    bool relance,quitte;        // la nouvelle version démarre ; le joueur a quitté entre-temps
}
@end
@implementation LanceurMac
-(void)applicationDidFinishLaunching:(NSNotification*)notification{
    limite=dispatch_semaphore_create(2);
    NSScreen* ecran=options->ecranNatif?NSScreen.screens.firstObject:NSScreen.mainScreen;
    auto r=ecran.visibleFrame;
    NSRect rect=NSMakeRect(0,0,std::min(1440.,r.size.width*.88),std::min(900.,r.size.height*.86));
    if(options->ecranNatif){
        rect=ecran.frame;
    }else if(options->presentation||test){
        auto largeur=std::min(r.size.width*.47,790.);
        rect=NSMakeRect(NSMaxX(r)-largeur-12,NSMinY(r)+12,largeur,largeur*options->hauteur/options->largeur);
    }
    NSWindowStyleMask style=options->ecranNatif?NSWindowStyleMaskBorderless:
        (NSWindowStyleMaskTitled|NSWindowStyleMaskClosable|NSWindowStyleMaskMiniaturizable|NSWindowStyleMaskResizable);
    Class typeFenetre=options->ecranNatif?[FenetreMesure class]:[NSWindow class];
    fenetre=[[typeFenetre alloc]initWithContentRect:rect styleMask:style backing:NSBackingStoreBuffered defer:NO];
    fenetre.title=@"BITUME";fenetre.releasedWhenClosed=NO;fenetre.delegate=self;
    if(options->presentation||test){
        fenetre.collectionBehavior=NSWindowCollectionBehaviorMoveToActiveSpace|NSWindowCollectionBehaviorFullScreenAuxiliary|NSWindowCollectionBehaviorTransient;
        fenetre.ignoresMouseEvents=!options->ecranNatif;
        fenetre.animationBehavior=NSWindowAnimationBehaviorNone;
    }else{
        fenetre.contentMinSize=NSMakeSize(780,495);
        [fenetre center];
    }
    vue=[[PisteView alloc]initWithFrame:rect device:jeu->rendu.gpu];
    fenetre.acceptsMouseMovedEvents=YES;
    vue.jeu=jeu;vue.autoResizeDrawable=YES;vue.colorPixelFormat=format;
    vue.preferredFramesPerSecond=std::min(long(options->hz),std::max(60L,ecran.maximumFramesPerSecond));
    vue.paused=YES;vue.delegate=self;fenetre.contentView=vue;
    [fenetre makeFirstResponder:vue];
    if(options->presentation){
        jeu->commencer();
        for(int i=0;i<int(options->instant*120+.5f);++i)jeu->pas(true);
        auto profil=jeu->prefs.image.resoudre(jeu->rendu.profilMachine());
        // Mesurer à la fréquence effectivement demandée au lien de la vue,
        // après plafonnement par l'écran, sans déduire la cible du débit.
        pres=std::make_unique<Presentation>(options->presentation,int(vue.preferredFramesPerSecond));
        pres->chronologie=options->chronologie;
        // La mesure 1:1 refuse toute mise à l’échelle de la surface par AppKit.
        // La fenêtre réduite reste disponible pour les mesures comparatives.
        if(options->ecranNatif){
            auto pixels=[vue convertRectToBacking:vue.bounds].size;
            if(pixels.width!=options->largeur||pixels.height!=options->hauteur){
                fprintf(stderr,"Écran de %.0f × %.0f pixels. Vérifier --largeur et --hauteur.\n",pixels.width,pixels.height);
                std::exit(2);
            }
        }
        vue.autoResizeDrawable=NO;
        vue.drawableSize=NSMakeSize(options->largeur,options->hauteur);
        printf("{\"gpu\":\"%s\",\"circuit\":\"%s\",\"largeur\":%d,\"hauteur\":%d,\"msaa\":%d,\"profil\":%d,\"aa\":%d,\"reflets\":%d,\"pluie\":%.1f,\"vue\":%d,\"tours\":%d,\"participants\":%d,\"definition\":%d,\"frequence_demandee\":%ld,\"demandes\":%d}\n",
            jeu->rendu.gpu.name.UTF8String,jeu->piste().id.c_str(),options->largeur,options->hauteur,profil.aa==2?4:1,profil.qualite,profil.aa,profil.route,jeu->pluie,jeu->plan,jeu->course.tours,
            jeu->course.participants,profil.definition,vue.preferredFramesPerSecond,options->presentation);
        fflush(stdout);
        if(options->ecranNatif){
            [fenetre makeKeyAndOrderFront:nil];[NSApp activate];
        }else [fenetre orderFrontRegardless];
        auto delai=dispatch_time(DISPATCH_TIME_NOW,int64_t((6.+options->presentation*.10)*NSEC_PER_SEC));
        dispatch_after(delai,dispatch_get_main_queue(),^{
            self->pres->bilan(true);
            [NSApp terminate:nil];
        });
    }else if(test){
        [fenetre orderFrontRegardless];
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW,10*NSEC_PER_SEC),dispatch_get_main_queue(),^{[NSApp terminate:nil];});
    }
    else {[fenetre makeKeyAndOrderFront:nil];[NSApp activate];}
    if(!test){
        // Même horloge de balayage dans le jeu et dans la qualification.
        // Le lien de la vue suit les changements de moniteur.
        affichage=[vue displayLinkWithTarget:self selector:@selector(rafraichir:)];
        float hz=vue.preferredFramesPerSecond;
        affichage.preferredFrameRateRange=CAFrameRateRangeMake(hz,hz,hz);
        [affichage addToRunLoop:[NSRunLoop mainRunLoop] forMode:NSRunLoopCommonModes];
    }else{
        // Parcourir la boucle et les entrées sans dépendre de l'état de veille.
        // Seul --presentation exploite les horodatages du compositeur.
        vue.paused=YES;
        [NSTimer scheduledTimerWithTimeInterval:1./60 repeats:YES block:^(NSTimer* t){
            if(self->nombre>=50){[t invalidate];return;}
            [self->vue draw];
        }];
    }
    if(!muet)jeu->son.ouvrir();
    // Une fenêtre couverte ou un écran en veille ne demandent pas d'image.
    if(!pres&&!test)dispatch_after(dispatch_time(DISPATCH_TIME_NOW,8*NSEC_PER_SEC),dispatch_get_main_queue(),^{[self premiereImage];});
}
// Le jeu marche : le dire à la version qui vient de l'installer, sinon chercher
// une mise à jour si le joueur le veut bien.
-(void)premiereImage{
    if(std::exchange(montree,true)||!jeu->miseur)return;
    if(!options->signalMaj.empty()){maj::signaler(options->signalMaj);jeu->miseur->annoncerInstallation();}
    else if(jeu->prefs.recherche)jeu->miseur->chercher(true);
}
-(void)relancer{
    relance=true;
    jeu->geste();jeu->silence();jeu->son.taire();
    jeu->prefs.stocker(true);[NSUserDefaults.standardUserDefaults synchronize];
    jeu->systemeMaj->relancer(^(std::string cause){
        self->relance=false;
        if(cause.empty()||self->quitte){[NSApp terminate:nil];return;}
        self->jeu->miseur->echouer(cause);[NSApp activate];
    });
}
// Cette version garde l'ancienne application jusqu'à la première image de la
// nouvelle : quitter attend sa réponse, pour pouvoir encore la remettre.
-(NSApplicationTerminateReply)applicationShouldTerminate:(NSApplication*)sender{
    quitte=true;
    return relance?NSTerminateCancel:NSTerminateNow;
}
-(void)applicationWillTerminate:(NSNotification*)notification{
    // Arrête un téléchargement. Le dossier de travail s'efface avec son dernier
    // utilisateur, qui peut être le fil du téléchargement.
    jeu->miseur.reset();jeu->systemeMaj.reset();
}
-(void)rafraichir:(CADisplayLink*)lien{
    if(!pres&&!test){
        auto n=jeu->prefs.image.cadence;
        NSInteger ecran=std::max(30L,vue.window.screen.maximumFramesPerSecond);
        regulation.regler(n==0&&(jeu->demonstration||jeu->phase==Phase::Piste)?int(ecran):0);
        NSInteger cible=n==0?(regulation.cible?:ecran):n==1?ecran:n==4?30:n==2?120:60;
        auto nouveau=std::min(ecran,cible);
        if(nouveau!=vue.preferredFramesPerSecond)vue.preferredFramesPerSecond=nouveau;
    }
    float hz=vue.preferredFramesPerSecond;
    if(lien.preferredFrameRateRange.preferred!=hz)lien.preferredFrameRateRange=CAFrameRateRangeMake(hz,hz,hz);
    // Le temps de jeu suit le balayage visé, même si la prise du
    // drawable ou un autre rappel de la boucle principale a pris du temps.
    cibleAffichage=lien.targetTimestamp;
    [vue draw];
    cibleAffichage=0;
}
// macOS ne compte pas la manette comme une activité : sans cette demande,
// l'écran s'éteint en pleine course. La rendre dès que la course s'arrête ou
// que la fenêtre n'est plus visible. Réduite ou masquée, la vue n'est plus
// rappelée : les notifications de fenêtre doivent donc passer ici aussi.
-(void)veiller{
    const bool course=!pres&&!test&&jeu->phase==Phase::Piste&&!jeu->reprise.active&&!NSApp.hidden&&
        !fenetre.miniaturized&&(fenetre.occlusionState&NSWindowOcclusionStateVisible);
    if(course==(eveil!=nil))return;
    if(course)eveil=[NSProcessInfo.processInfo beginActivityWithOptions:NSActivityIdleDisplaySleepDisabled|NSActivityUserInitiated reason:@"Course en cours"];
    else{[NSProcessInfo.processInfo endActivity:eveil];eveil=nil;}
}
-(BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication*)sender{return YES;}
-(void)applicationDidHide:(NSNotification*)notification{[self veiller];}
-(void)windowDidMiniaturize:(NSNotification*)notification{[self veiller];}
// Le joueur est parti pour de bon : couper le son et suspendre la course.
-(void)absent{jeu->sonActif=false;if(!pres)jeu->pause();[self veiller];}
-(void)windowDidResignKey:(NSNotification*)notification{
    presence.partir(heure());
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW,int64_t((Presence::delai+.01)*NSEC_PER_SEC)),dispatch_get_main_queue(),^{
        if(self->presence.echue(heure()))[self absent];
    });
}
-(void)applicationDidResignActive:(NSNotification*)notification{if(presence.quitter())[self absent];}
-(void)windowWillClose:(NSNotification*)notification{
    [affichage invalidate];affichage=nil;vue.paused=YES;jeu->pause();
    if(eveil){[NSProcessInfo.processInfo endActivity:eveil];eveil=nil;}
}
-(void)mtkView:(MTKView*)view drawableSizeWillChange:(CGSize)taille{repeindre=true;}
-(void)windowDidBecomeKey:(NSNotification*)notification{
    if(presence.revenir()&&vue.clavierLisible)jeu->relireConduite(toucheTenue);
    jeu->sonActif=true;repeindre=true;
}
-(void)windowDidChangeOcclusionState:(NSNotification*)notification{
    // Écran en veille ou fenêtre couverte, la vue n'est plus rappelée : la
    // démonstration s'arrête ici, sinon son moteur tiendrait la même note.
    if(!test&&!(fenetre.occlusionState&NSWindowOcclusionStateVisible))jeu->geste();
    repeindre=true;[self veiller];
}
-(void)drawInMTKView:(MTKView*)view{
    @autoreleasepool{
        // Une fenêtre non composée ne peut pas présenter de drawable.
        if(pres&&(pres->pleine()||!(fenetre.occlusionState&NSWindowOcclusionStateVisible)))return;
        if(!view.drawableSize.width||!view.drawableSize.height)return;
        if(!pres&&!test){
            jeu->actualiserSalon();
            jeu->suivreMaj();
            if(std::exchange(jeu->relancer,false))[self relancer];
            jeu->commandesManette(presence.la);
            jeu->animerAccueil(presence.la&&(fenetre.occlusionState&NSWindowOcclusionStateVisible),heure(),cibleAffichage);
            [self veiller];
            // Les rubans et la caméra de choix sont fixes. Laisser le
            // compositeur conserver leur dernière image entre deux entrées.
            const auto& hud=jeu->hud;
            if(!repeindre&&!jeu->sale&&!jeu->calculClassement&&!jeu->reprise.active&&jeu->phase!=Phase::Piste&&jeu->phase==hud.phase&&
               jeu->numero==hud.choix&&jeu->pluie==hud.meteo&&jeu->plan==hud.camera&&
               jeu->course.participants==hud.participants&&jeu->course.tours==hud.tours&&
               view.drawableSize.width==hud.W&&view.drawableSize.height==hud.H)return;
        }
        if(test&&filmees<12)jeu->animerAccueil(true);
        // La physique sur CPU peut avancer pendant les deux commandes GPU
        // précédentes. Les toiles, les textures et l’encodage restent protégés.
        const double debut=CACurrentMediaTime();
        const double echeance=echeanceFile(debut,cibleAffichage,view.preferredFramesPerSecond);
        const bool anticipe=pres||(!test&&cibleAffichage>0&&jeu->phase==Phase::Piste&&
                                     !jeu->sansFin&&!jeu->physique.salon.course);
        if(anticipe)jeu->miseAJour(bool(pres),cibleAffichage);
        if(pres&&jeu->course.fini){
            // Le classement immobile ne fait pas partie du tour mesuré.
            // Seules les commandes déjà soumises peuvent encore se présenter.
            if(pres->finirCourse()){pres->bilan(false);[NSApp terminate:nil];}
            return;
        }
        const bool mesurer=pres&&pres->chronologie;
        const double avantFile=mesurer?CACurrentMediaTime():0.;
        if(dispatch_semaphore_wait(limite,DISPATCH_TIME_NOW)){
            double delai=echeance-CACurrentMediaTime();
            if(delai<=0||dispatch_semaphore_wait(limite,dispatch_time(DISPATCH_TIME_NOW,int64_t(delai*NSEC_PER_SEC)))){
                if(pres)++pres->filePleine;
                return;
            }
            if(pres)++pres->fileRattrapee;
        }
        const double avantDrawable=mesurer?CACurrentMediaTime():0.;
        auto sortie=view.currentDrawable;
        const double apresDrawable=mesurer?CACurrentMediaTime():0.;
        if(!sortie){
            if(pres)++pres->sansDrawable;
            dispatch_semaphore_signal(limite);return;
        }
        repeindre=false;
        if(!anticipe)jeu->miseAJour(false,cibleAffichage);
        const size_t indice=pres?pres->soumettre(cibleAffichage):0;
        if(pres){
            ++nombre;
            NSSize pixels{};
            if(indice==0||options->ecranNatif)pixels=[view convertRectToBacking:view.bounds].size;
            if(options->ecranNatif&&(pixels.width!=options->largeur||pixels.height!=options->hauteur||
                sortie.texture.width!=NSUInteger(options->largeur)||sortie.texture.height!=NSUInteger(options->hauteur))){
                fprintf(stderr,"BITUME — la vue ou la surface Metal ne correspond plus à la définition de l’écran.\n");
                std::exit(2);
            }
            if(indice==0){
                printf("{\"drawable_largeur\":%lu,\"drawable_hauteur\":%lu,\"vue_largeur\":%.0f,\"vue_hauteur\":%.0f,\"ecran_natif\":%s}\n",
                       sortie.texture.width,sortie.texture.height,pixels.width,pixels.height,options->ecranNatif?"true":"false");
            }
            if(indice==0)fflush(stdout);
            [sortie addPresentedHandler:^(id<MTLDrawable> drawable){
                const double t=drawable.presentedTime;
                dispatch_async(dispatch_get_main_queue(),^{
                    if(self->pres->noter(indice,t)){
                        self->pres->bilan(false);
                        [NSApp terminate:nil];
                    }
                });
            }];
        }
        if(!pres&&!test){
            bool roule=(jeu->demonstration||jeu->phase==Phase::Piste)&&!jeu->reprise.active;
            auto& c=jeu->cadence;
            if(roule!=enPiste){c.reinitialiser(c.visible);enPiste=roule;}
            if(roule&&(c.visible||regulation.cible)){
                unsigned serieAuto=regulation.serie;
                unsigned epoch=c.serie;
                [sortie addPresentedHandler:^(id<MTLDrawable> drawable){
                    double t=drawable.presentedTime;
                    dispatch_async(dispatch_get_main_queue(),^{
                        self->regulation.noter(serieAuto,t);
                        self->jeu->cadence.noter(epoch,t);
                    });
                }];
            }
        }
        auto cmd=jeu->image(sortie.texture);auto s=limite;
        const bool premiere=!montree&&!pres&&!test;
        [cmd addCompletedHandler:^(id<MTLCommandBuffer> b){
            if(premiere&&!b.error)dispatch_async(dispatch_get_main_queue(),^{[self premiereImage];});
            if(b.error)NSLog(@"Erreur de rendu %@",b.error);
            dispatch_semaphore_signal(s);
            if(mesurer){
                const double premier=b.GPUStartTime,dernier=b.GPUEndTime;
                dispatch_async(dispatch_get_main_queue(),^{
                    self->pres->noterGPU(indice,premier,dernier);
                });
            }
        }];
        [cmd presentDrawable:sortie];
        if(mesurer)pres->noterCPU(indice,debut,avantFile,avantDrawable,apresDrawable,CACurrentMediaTime());
        [cmd commit];
        if(test&&filmees<12){
            // La démonstration d'abord : attente échue, annonce, course, puis une
            // vraie touche, qui ramène à l'accueil sans rien y commander.
            ++filmees;
            if(filmees==1)jeu->attenteDemo.geste(heure()-regie::attente);
            if(filmees==2)verifier(jeu->chargementDemo&&!jeu->demonstration,"Démonstration non annoncée");
            if(filmees==12){
                verifier(jeu->demonstration&&jeu->realisateur.temps()>0,"Démonstration absente");
                [view keyDown:[NSEvent keyEventWithType:NSEventTypeKeyDown location:NSZeroPoint modifierFlags:0 timestamp:heure()
                    windowNumber:fenetre.windowNumber context:nil characters:@"\r" charactersIgnoringModifiers:@"\r" isARepeat:NO keyCode:36]];
                verifier(!jeu->demonstration&&jeu->phase==Phase::Choix&&jeu->page==Accueil,"Retour de la démonstration");
                printf("{\"demonstration\":%d,\"plan\":\"%s\"}\n",jeu->circuitDemo,jeu->realisateur.legende().c_str());
            }
        }else if(test){
            ++nombre;
            if(nombre==1){
                jeu->clic(1090,182,1512,950);jeu->touche(45,true);jeu->touche(45,false);
                verifier(jeu->course.participants==1&&jeu->course.tours==(jeu->piste().ouvert?1:3),"Choix du chrono");
                jeu->touche(17,true);jeu->touche(17,false);
                jeu->touche(45,true);jeu->touche(45,false);
                verifier(jeu->course.participants==12&&jeu->course.tours==(jeu->piste().ouvert?1:5),"Choix de course");
            }
            if(nombre==2){jeu->touche(2,true);jeu->touche(126,true);}
            if(nombre==21){jeu->touche(9,true);jeu->touche(124,true);}
            if(nombre==50){
                [cmd waitUntilCompleted];
                printf("{\"fenetre\":%d,\"largeur\":%lu,\"hauteur\":%lu,\"vitesse\":%.3f,\"vue\":%d}\n",
                       nombre,sortie.texture.width,sortie.texture.height,jeu->course.pilotes[0].vitesse,jeu->plan);
                [NSApp terminate:nil];
            }
        }
    }
}
@end

int main(int argc,char** argv){
    @autoreleasepool {
        try {
            Options o(argc,argv);
            if(o.images||!o.capture.empty()){Jeu jeu(o);banc(jeu,o);return 0;}
            if(o.presentation){
                CGDirectDisplayID d=CGMainDisplayID();
                auto actif=CGDisplayIsActive(d),veille=CGDisplayIsAsleep(d);
                if(!actif||veille){
                    printf("{\"ecran\":%u,\"actif\":%u,\"veille\":%u,\"demandes\":%d,\"soumises\":0,\"presentees\":0}\n",d,actif,veille,o.presentation);
                    fprintf(stderr,"BITUME — écran inactif ou en veille, présentation non mesurable.\n");
                    return 2;
                }
            }
            auto app=[NSApplication sharedApplication];
            if(o.ecranNatif){
                // Le premier écran AppKit correspond à CGMainDisplayID().
                // Mesurer le cadre entier, y compris la bande de la barre des menus.
                NSScreen* ecran=NSScreen.screens.firstObject;
                if(!ecran){fprintf(stderr,"BITUME — écran principal indisponible.\n");return 2;}
                auto pixels=[ecran convertRectToBacking:ecran.frame].size;
                if(!o.adopterEcran(pixels)){
                    fprintf(stderr,"Écran de %.0f × %.0f pixels. Définition incompatible avec les limites du jeu ou les dimensions demandées.\n",pixels.width,pixels.height);
                    return 2;
                }
            }
            [app setActivationPolicy:(o.test||(o.presentation&&!o.ecranNatif))?NSApplicationActivationPolicyAccessory:NSApplicationActivationPolicyRegular];
            auto menu=[NSMenu new];auto item=[NSMenuItem new];[menu addItem:item];
            auto sous=[NSMenu new];[sous addItemWithTitle:@"Quitter BITUME" action:@selector(terminate:) keyEquivalent:@"q"];
            item.submenu=sous;app.mainMenu=menu;
            Jeu jeu(o);configurer(jeu,o);
            __attribute__((objc_precise_lifetime)) LanceurMac *delegate=[LanceurMac new];
            delegate->options=&o;delegate->jeu=&jeu;delegate->muet=o.muet;delegate->test=o.test;
            app.delegate=delegate;[app run];
        } catch(const std::exception& e){fprintf(stderr,"BITUME — %s\n",e.what());return 1;}
    }
    return 0;
}
