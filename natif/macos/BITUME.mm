#import <QuartzCore/QuartzCore.h>
#import <AppKit/AppKit.h>
#import <MetalKit/MetalKit.h>
#import <ImageIO/ImageIO.h>
#import <CommonCrypto/CommonDigest.h>
#include "Tableau.hpp"
#include "Son.hpp"
#include "Manette.hpp"
#include "Presentation.hpp"
#include <chrono>
#include <memory>

namespace bitume {
double heure(){return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count();}
struct Options {
    fs::path ressources,capture;
    int largeur=3420,hauteur=2146,images=0,presentation=0,circuit=0,plan=0,participants=12,tours=0;
    float pluie=1,instant=0;
    bool menu=false,muet=false,test=false,interactif=true;
    Options(int argc,char** argv){
        ressources=fs::canonical([NSBundle mainBundle].executablePath.UTF8String).parent_path().parent_path()/"Resources";
        for(int i=1;i<argc;i++){
            std::string option=argv[i];
            // La présence d’une option de mesure suffit, même avec --banc 0.
            if(option=="--test-fenetre"||option=="--capture"||option=="--banc"||option=="--presentation")
                interactif=false;
            auto valeur=[&](){verifier(++i<argc,"Valeur absente pour "+option);return argv[i];};
            if(option=="--circuit")circuit=std::stoi(valeur())-1;
            else if(option=="--chrono")participants=1;
            else if(option=="--tours"){
                std::string n=valeur();
                verifier(n=="1"||n=="3"||n=="5","Nombre de tours attendu 1, 3 ou 5");
                tours=std::stoi(n);
            }
            else if(option=="--largeur")largeur=std::stoi(valeur());
            else if(option=="--hauteur")hauteur=std::stoi(valeur());
            else if(option=="--temps")instant=std::stof(valeur());
            else if(option=="--banc")images=std::stoi(valeur());
            else if(option=="--presentation"){presentation=std::stoi(valeur());muet=true;}
            else if(option=="--ressources")ressources=valeur();
            else if(option=="--capture")capture=valeur();
            else if(option=="--poursuite")plan=1;
            else if(option=="--menu")menu=true;
            else if(option=="--sec")pluie=0;
            else if(option=="--muet")muet=true;
            else if(option=="--test-fenetre"){muet=true;test=true;}
            else if(option.starts_with("-psn_"))continue;
            else throw std::invalid_argument("Option inconnue "+option);
        }
        if(!tours)tours=participants==1?1:3;
        verifier(presentation==0||(presentation>=2&&presentation<=20000&&!images&&capture.empty()&&!test&&!menu),"Présentation seule sur 2 à 20 000 images");
        verifier(largeur>=480&&largeur<=8192&&hauteur>=320&&hauteur<=8192&&largeur*hauteur<=36000000,"Définition non prise en charge");
        verifier(images>=0&&images<=20000&&circuit>=0&&circuit<9&&instant>=0&&instant<2400,"Options hors domaine");
        verifier(capture.empty()||capture.extension()==".png","Capture PNG attendue");
    }
};
struct Jeu {
    Rendu rendu;
    std::vector<Circuit> circuits;
    Tableau hud;
    Course course;
    Phase phase=Phase::Choix;
    int numero,plan,participants,nbTours;
    float pluie;
    const bool interactif;
    RecordChrono record;
    std::array<bool,128> touches{};
    Son son;
    Manette manette;
    LectureManette pad;
    double dernier=0,accu=0;
    explicit Jeu(const Options& o):rendu(MTLCreateSystemDefaultDevice(),o.ressources),
       circuits(catalogue(o.ressources)),numero(o.circuit),plan(o.plan),participants(o.participants),nbTours(o.tours),pluie(o.pluie),interactif(o.interactif){choisir(numero);}
    const Circuit& piste()const{return circuits[numero];}
    void choisir(int n){
        numero=(n+9)%9;rendu.chargerCircuit(piste());
        depart(course,piste(),participants,nbTours);phase=Phase::Choix;touches.fill(false);
        dernier=0;accu=0;
    }
    void formule(int n){
        if(participants==n)return;
        participants=n;nbTours=n==1?1:3;
        depart(course,piste(),participants,nbTours);
    }
    void changerTours(){
        if(piste().ouvert)return;
        nbTours=nbTours==5?1:nbTours+2;
        depart(course,piste(),participants,nbTours);
    }
    NSString* cleRecord()const{
        return [NSString stringWithFormat:@"BITUME.chrono.v1.%@.%@",@(piste().id.c_str()),record.pluie?@"pluie":@"sec"];
    }
    void commencer(){
        depart(course,piste(),participants,nbTours);phase=Phase::Piste;
        record={};
        if(interactif&&course.participants==1){
            record.actif=true;record.pluie=pluie>0;
            const double t=[NSUserDefaults.standardUserDefaults doubleForKey:cleRecord()];
            if(std::isfinite(t)&&t>0&&t<86400)record.temps=t;
        }
        dernier=0;accu=0;
    }
    void changerMeteo(){
        if(record.actif&&(phase==Phase::Piste||phase==Phase::Pause))record.meteoChangee=true;
        pluie=1-pluie;
    }
    void terminer(){
        phase=Phase::Arrivee;
        // Attendre l’arrivée complète. Un passage sous la pluie suivi d’un
        // retour au sec ne peut jamais qualifier le premier tour de la série.
        if(!record.actif||record.meteoChangee||record.pluie!=(pluie>0))return;
        const double t=course.meilleur;
        if(!std::isfinite(t)||t<=0||t>=86400||(record.temps>0&&t>=record.temps))return;
        [NSUserDefaults.standardUserDefaults setDouble:t forKey:cleRecord()];
        record.temps=t;record.nouveau=true;
    }
    void pause(){
        touches.fill(false);if(phase==Phase::Piste)phase=Phase::Pause;
        son.emettre(course,pluie,false);
    }
    void touche(int code,bool bas){
        if(code<0||code>=int(touches.size()))return;
        touches[code]=bas;
        if(!bas)return;
        if(code==46||code==41){changerMeteo();return;} // M en QWERTY ou AZERTY
        if(code==9){plan=1-plan;return;}
        if(phase==Phase::Choix){
            if(code==17)formule(participants==1?12:1);
            if(code==45)changerTours();
            constexpr int chiffres[]={18,19,20,21,23,22,26,28,25};
            for(int i=0;i<9;i++)if(code==chiffres[i]){choisir(i);return;}
            if(code==125||code==124)choisir(numero+1);
            if(code==126||code==123)choisir(numero-1);
            if(code==36||code==76)commencer();
        }else if(code==53||code==35){
            if(phase==Phase::Piste)pause();
            else if(code==35&&phase==Phase::Pause){phase=Phase::Piste;dernier=0;}
            else choisir(numero);
        }else if(code==36||code==76){
            if(phase==Phase::Pause){phase=Phase::Piste;dernier=0;}
            else if(phase==Phase::Arrivee)commencer();
        }else if(code==15)commencer();
    }
    void clic(float x,float y,float largeur,float hauteur){
        if(phase!=Phase::Choix)return;
        float e=std::min(largeur/1512.f,hauteur/950.f);
        if(e<=0)return;
        x=(x-largeur*.5f)/e+756.f;
        y=(y-hauteur*.5f)/e+475.f;
        if(y>=115&&y<=206&&x>=570&&x<810)formule(12);
        else if(y>=97&&y<=174&&x>=810&&x<1050)formule(1);
        else if(y>=94&&y<=175&&x>=1050&&x<=1292)changerTours();
        else if(y>=708&&y<=862&&x>=36&&x<1476)choisir(int((x-36)/160));
        else if(y>=210&&y<=342&&x>=0&&x<=515)commencer();
        else if(y>=348&&y<=438&&x>=0&&x<=432)changerMeteo();
        else if(y>=446&&y<=528&&x>=0&&x<=405)plan=1-plan;
        else if(y>=596&&y<=690&&x>=40&&x<=110)choisir(numero-1);
        else if(y>=596&&y<=690&&x>=627&&x<=697)choisir(numero+1);
    }
    void commandesManette(bool active){
        bool liee=pad.connectee;
        pad=manette.lire(active);
        if(!pad.connectee){
            if(liee&&phase==Phase::Piste)pause();
            return;
        }
        auto impulsion=[&](int code){touche(code,true);touche(code,false);};
        if(pad.retour)impulsion(53);
        else if(pad.pause)impulsion(35);
        else if(pad.valider)impulsion(36);
        else if(phase==Phase::Choix&&pad.navigation)choisir(numero+pad.navigation);
        else if(phase==Phase::Choix&&pad.formule)impulsion(17);
        else if(phase==Phase::Choix&&pad.tours)impulsion(45);
        else if(pad.vue)impulsion(9);
        else if(pad.meteo)impulsion(46);
    }
    void pas(bool autoPilote){
        if(phase!=Phase::Piste)return;
        Commandes c=autoPilote?automatique(course,piste(),pluie):Commandes{
            float(touches[126]||touches[13]),float(touches[125]||touches[1]||touches[49]),
            float(touches[124]||touches[2])-float(touches[123]||touches[0])};
        if(!autoPilote)c=Manette::combiner(c,pad.commandes);
        avancer(course,piste(),c,1.f/120,pluie);
        if(autoPilote)record.actif=false;
        if(course.fini)terminer();
    }
    void miseAJour(bool simulation=false){
        double t=heure();
        if(dernier>0&&phase==Phase::Piste)accu+=std::min(t-dernier,.20);
        dernier=t;
        while(accu>=1./120){pas(simulation);accu-=1./120;}
        son.emettre(course,pluie,phase==Phase::Piste);
    }
    Commande image(Texture sortie){
        const auto& cartes=hud.peindre(rendu.gpu,circuits,course,numero,pluie,phase,sortie.width,sortie.height,plan,record);
        auto cmd=[rendu.file commandBuffer];
        rendu.dessiner(cmd,sortie,piste(),course,phase==Phase::Choix?2:plan,course.temps,pluie,cartes);
        return cmd;
    }
};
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
void banc(Jeu& jeu,const Options& o){
    auto cible=jeu.rendu.cible(format,o.largeur,o.hauteur,1);
    if(!o.menu)jeu.commencer();
    for(int i=0;i<int(o.instant*120+.5f);++i)jeu.pas(true);
    std::printf("{\"gpu\":\"%s\",\"circuit\":\"%s\",\"largeur\":%d,\"hauteur\":%d,\"msaa\":4,\"pluie\":%.1f,\"vue\":%d,\"temps\":%.3f,\"images\":%d,\"participants\":%d,\"tours\":%d}\n",
       jeu.rendu.gpu.name.UTF8String,jeu.piste().id.c_str(),o.largeur,o.hauteur,o.pluie,o.menu?2:o.plan,jeu.course.temps,o.images,jeu.course.participants,jeu.course.tours);
    auto une=[&](){
        @autoreleasepool {
            auto cmd=jeu.image(cible);
            [cmd commit];[cmd waitUntilCompleted];
            verifier(cmd.status==MTLCommandBufferStatusCompleted,erreur(cmd.error));
            return (cmd.GPUEndTime-cmd.GPUStartTime)*1000;
        }
    };
    une();
    if(!o.capture.empty())capturer(jeu,cible,o.capture);
    if(!o.images)return;
    for(int i=0;i<10;i++)une();
    std::vector<double> gpu,tot;
    gpu.reserve(o.images);tot.reserve(o.images);
    // Arrêter au passage de la ligne pour ne jamais chronométrer le
    // classement immobile dans la moyenne d'un tour complet.
    verifier(!jeu.course.fini,"Course déjà terminée avant le début de la mesure");
    auto depart=heure();
    for(int i=0;i<o.images;i++){
        auto t=heure();jeu.pas(true);jeu.pas(true);
        gpu.push_back(une());tot.push_back((heure()-t)*1000);
        if(jeu.course.fini)break;
    }
    double duree=heure()-depart;
    for(size_t i=0;i<gpu.size();++i)
        printf("{\"image\":%zu,\"gpu_ms\":%.6f,\"mur_ms\":%.6f}\n",i+1,gpu[i],tot[i]);
    std::sort(gpu.begin(),gpu.end());std::sort(tot.begin(),tot.end());
    size_t i=gpu.size()/2,j=(gpu.size()-1)*95/100;
    std::printf("{\"gpu_mediane_ms\":%.4f,\"gpu_p95_ms\":%.4f,\"mur_mediane_ms\":%.4f,\"mur_p95_ms\":%.4f,\"images_s\":%.3f,\"distance_fin\":%.3f,\"terminee\":%s,\"mesurees\":%zu,\"temps_fin\":%.3f}\n",
                gpu[i],gpu[j],tot[i],tot[j],gpu.size()/duree,jeu.course.pilotes.front().s,
                jeu.course.fini?"true":"false",gpu.size(),jeu.course.temps);
}
}
using namespace bitume;

@interface PisteView : MTKView
@property(nonatomic,assign) Jeu* jeu;
@end
@implementation PisteView
-(BOOL)acceptsFirstResponder{return YES;}
-(void)keyDown:(NSEvent*)e{
    if(e.isARepeat)return;
    if(e.keyCode==3){[self.window toggleFullScreen:nil];return;}
    self.jeu->touche(e.keyCode,true);
}
-(void)mouseDown:(NSEvent*)e{
    [self.window makeFirstResponder:self];
    NSPoint p=[self convertPoint:e.locationInWindow fromView:nil];
    self.jeu->clic(p.x,self.isFlipped?p.y:self.bounds.size.height-p.y,self.bounds.size.width,self.bounds.size.height);
}
-(void)keyUp:(NSEvent*)e{self.jeu->touche(e.keyCode,false);}
@end
@interface Accueil : NSObject<NSApplicationDelegate,NSWindowDelegate,MTKViewDelegate>{
@public Jeu* jeu;
    bool test,muet;
    int nombre;
    CADisplayLink* affichage;
    const Options* options;
    std::unique_ptr<Presentation> pres;
    NSWindow* fenetre;
    PisteView* vue;
    dispatch_semaphore_t limite;
    bool repeindre;
}
@end
@implementation Accueil
-(void)applicationDidFinishLaunching:(NSNotification*)notification{
    limite=dispatch_semaphore_create(2);
    auto r=NSScreen.mainScreen.visibleFrame;
    NSRect rect=NSMakeRect(0,0,std::min(1440.,r.size.width*.88),std::min(900.,r.size.height*.86));
    if(options->presentation||test){
        auto largeur=std::min(r.size.width*.47,790.);
        rect=NSMakeRect(NSMaxX(r)-largeur-12,NSMinY(r)+12,largeur,largeur*options->hauteur/options->largeur);
    }
    fenetre=[[NSWindow alloc]initWithContentRect:rect styleMask:NSWindowStyleMaskTitled|NSWindowStyleMaskClosable|NSWindowStyleMaskMiniaturizable|NSWindowStyleMaskResizable backing:NSBackingStoreBuffered defer:NO];
    fenetre.title=@"BITUME";fenetre.releasedWhenClosed=NO;fenetre.delegate=self;
    if(options->presentation||test){
        fenetre.collectionBehavior=NSWindowCollectionBehaviorMoveToActiveSpace|NSWindowCollectionBehaviorFullScreenAuxiliary|NSWindowCollectionBehaviorTransient;
        fenetre.ignoresMouseEvents=YES;
    }else{
        fenetre.contentMinSize=NSMakeSize(780,495);
        [fenetre center];
    }
    vue=[[PisteView alloc]initWithFrame:rect device:jeu->rendu.gpu];
    vue.jeu=jeu;vue.autoResizeDrawable=YES;vue.colorPixelFormat=format;
    vue.preferredFramesPerSecond=std::max(60L,NSScreen.mainScreen.maximumFramesPerSecond);
    vue.delegate=self;fenetre.contentView=vue;
    [fenetre makeFirstResponder:vue];
    if(options->presentation){
        jeu->commencer();
        for(int i=0;i<int(options->instant*120+.5f);++i)jeu->pas(true);
        pres=std::make_unique<Presentation>(options->presentation);
        vue.autoResizeDrawable=NO;
        vue.drawableSize=NSMakeSize(options->largeur,options->hauteur);
        printf("{\"gpu\":\"%s\",\"circuit\":\"%s\",\"largeur\":%d,\"hauteur\":%d,\"msaa\":4,\"pluie\":%.1f,\"vue\":%d,\"tours\":%d,\"frequence_demandee\":%ld,\"demandes\":%d}\n",
            jeu->rendu.gpu.name.UTF8String,jeu->piste().id.c_str(),options->largeur,options->hauteur,jeu->pluie,jeu->plan,jeu->course.tours,
            vue.preferredFramesPerSecond,options->presentation);
        fflush(stdout);
        [fenetre orderFrontRegardless];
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
    if(pres){
        vue.paused=YES;
        affichage=[fenetre.screen displayLinkWithTarget:self selector:@selector(rafraichir:)];
        [affichage addToRunLoop:[NSRunLoop mainRunLoop] forMode:NSRunLoopCommonModes];
    }else if(test){
        // Parcourir la boucle et les entrées sans dépendre de l'état de veille.
        // Seul --presentation exploite les horodatages du compositeur.
        vue.paused=YES;
        [NSTimer scheduledTimerWithTimeInterval:1./60 repeats:YES block:^(NSTimer* t){
            if(self->nombre>=50){[t invalidate];return;}
            [self->vue draw];
        }];
    }
    if(!muet)jeu->son.ouvrir();
}
-(void)rafraichir:(CADisplayLink*)lien{[vue draw];}
-(BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication*)sender{return YES;}
-(void)windowDidResignKey:(NSNotification*)notification{if(!pres)jeu->pause();}
-(void)windowWillClose:(NSNotification*)notification{vue.paused=YES;jeu->pause();}
-(void)mtkView:(MTKView*)view drawableSizeWillChange:(CGSize)taille{repeindre=true;}
-(void)windowDidBecomeKey:(NSNotification*)notification{repeindre=true;}
-(void)windowDidChangeOcclusionState:(NSNotification*)notification{repeindre=true;}
-(void)drawInMTKView:(MTKView*)view{
    @autoreleasepool{
        if(pres&&pres->pleine())return;
        if(!view.drawableSize.width||!view.drawableSize.height)return;
        if(!pres&&!test){
            jeu->commandesManette(fenetre.isKeyWindow);
            // Les rubans et la caméra de choix sont fixes. Laisser le
            // compositeur conserver leur dernière image entre deux entrées.
            const auto& hud=jeu->hud;
            if(!repeindre&&jeu->phase!=Phase::Piste&&jeu->phase==hud.phase&&
               jeu->numero==hud.choix&&jeu->pluie==hud.meteo&&jeu->plan==hud.camera&&
               jeu->course.participants==hud.participants&&jeu->course.tours==hud.tours&&
               view.drawableSize.width==hud.W&&view.drawableSize.height==hud.H)return;
        }
        // Ne pas prendre de drawable si deux commandes sont déjà en vol.
        if(dispatch_semaphore_wait(limite,DISPATCH_TIME_NOW))return;
        auto sortie=view.currentDrawable;
        if(!sortie){dispatch_semaphore_signal(limite);return;}
        repeindre=false;
        if(pres){
            ++nombre; const auto indice=pres->soumises++;
            if(indice==0)printf("{\"drawable_largeur\":%lu,\"drawable_hauteur\":%lu}\n",sortie.texture.width,sortie.texture.height);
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
        jeu->miseAJour(bool(pres));
        auto cmd=jeu->image(sortie.texture);auto s=limite;
        [cmd addCompletedHandler:^(id<MTLCommandBuffer> b){
            if(b.error)NSLog(@"Erreur de rendu %@",b.error);
            dispatch_semaphore_signal(s);
        }];
        [cmd presentDrawable:sortie];[cmd commit];
        if(test){
            ++nombre;
            if(nombre==1){
                jeu->clic(903,139,1512,950);jeu->touche(45,true);jeu->touche(45,false);
                verifier(jeu->course.participants==1&&jeu->course.tours==(jeu->piste().ouvert?1:3),"Choix du chrono");
                jeu->touche(17,true);jeu->touche(17,false);
                jeu->clic(1160,134,1512,950);
                verifier(jeu->course.participants==12&&jeu->course.tours==(jeu->piste().ouvert?1:5),"Choix de course");
            }
            if(nombre==2){jeu->touche(36,true);jeu->touche(126,true);}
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
            [app setActivationPolicy:(o.test||o.presentation)?NSApplicationActivationPolicyAccessory:NSApplicationActivationPolicyRegular];
            auto menu=[NSMenu new];auto item=[NSMenuItem new];[menu addItem:item];
            auto sous=[NSMenu new];[sous addItemWithTitle:@"Quitter BITUME" action:@selector(terminate:) keyEquivalent:@"q"];
            item.submenu=sous;app.mainMenu=menu;
            Jeu jeu(o);
            __attribute__((objc_precise_lifetime)) Accueil *delegate=[Accueil new];
            delegate->options=&o;delegate->jeu=&jeu;delegate->muet=o.muet;delegate->test=o.test;
            app.delegate=delegate;[app run];
        } catch(const std::exception& e){fprintf(stderr,"BITUME — %s\n",e.what());return 1;}
    }
    return 0;
}
