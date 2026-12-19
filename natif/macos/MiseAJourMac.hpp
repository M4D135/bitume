#pragma once
// Mise à jour du jeu sous macOS. Le site est lu par NSURLSession et le paquet
// extrait à côté du jeu, sur le même volume. L'échange des deux applications se
// fait d'un coup, puis l'ancienne attend que la nouvelle montre une image : si
// elle ne vient pas, elle reprend sa place.
#import <AppKit/AppKit.h>
#import <Security/Security.h>
#include "MiseAJour.hpp"
#include <cerrno>
#include <cstdlib>
#include <fcntl.h>
#include <pthread/qos.h>
#include <stdio.h>
#include <unistd.h>

@interface ReceveurMaj : NSObject<NSURLSessionDataDelegate>{
@public
    const bitume::maj::Miseur::Puits* puits;   // vaut jusqu'à `fini`, sur la file du receveur
    uint64_t limite,recus;
    std::string cause;
    bool arrete,termine;
    dispatch_semaphore_t fini;
}
@end
@implementation ReceveurMaj
-(void)URLSession:(NSURLSession*)session task:(NSURLSessionTask*)tache willPerformHTTPRedirection:(NSHTTPURLResponse*)reponse
       newRequest:(NSURLRequest*)demande completionHandler:(void(^)(NSURLRequest*))suite{suite(nil);}
-(void)URLSession:(NSURLSession*)session dataTask:(NSURLSessionDataTask*)tache didReceiveResponse:(NSURLResponse*)reponse
completionHandler:(void(^)(NSURLSessionResponseDisposition))suite{
    const long code=[reponse isKindOfClass:NSHTTPURLResponse.class]?((NSHTTPURLResponse*)reponse).statusCode:0;
    if(code!=200)cause="Le site n’a pas donné le fichier attendu (réponse "+std::to_string(code)+").";
    suite(cause.empty()?NSURLSessionResponseAllow:NSURLSessionResponseCancel);
}
-(void)URLSession:(NSURLSession*)session dataTask:(NSURLSessionDataTask*)tache didReceiveData:(NSData*)donnees{
    [donnees enumerateByteRangesUsingBlock:^(const void* octets,NSRange zone,BOOL* stop){
        if(self->arrete||!self->cause.empty()){*stop=YES;return;}
        self->recus+=zone.length;
        if(self->recus>self->limite)self->cause="Réponse plus longue que prévu.";
        else self->arrete=!(*self->puits)(octets,zone.length);
    }];
    if(arrete||!cause.empty())[tache cancel];
}
// Un serveur muet n'envoie plus de blocs : demander quand même s'il faut arrêter.
-(void)sonder:(NSURLSessionTask*)tache{
    if(termine||arrete)return;
    arrete=!(*puits)("",0);
    if(arrete)[tache cancel];
}
-(void)URLSession:(NSURLSession*)session task:(NSURLSessionTask*)tache didCompleteWithError:(NSError*)erreur{
    if(erreur&&!arrete&&cause.empty())
        cause=std::string(recus?"Connexion interrompue. Réessayez.":"Le site bitume.estrasse.fr ne répond pas. Vérifiez la connexion.")+
              " ("+std::to_string(erreur.code)+")";
    termine=true;
    dispatch_semaphore_signal(fini);
}
@end

namespace bitume::maj {
inline NSURL* lien(const fs::path& p){return [NSURL fileURLWithFileSystemRepresentation:p.c_str() isDirectory:YES relativeToURL:nil];}
// Version d'une application, lue dans son fichier : NSBundle garderait en
// mémoire celle du premier regard.
inline std::optional<Version> versionDe(const fs::path& app,std::string* minimum=nullptr){
    NSDictionary* d=[NSDictionary dictionaryWithContentsOfURL:[lien(app) URLByAppendingPathComponent:@"Contents/Info.plist"] error:nil];
    auto texte=[&](NSString* cle){
        NSString* s=d[cle];
        return std::string([s isKindOfClass:NSString.class]?s.UTF8String:"");
    };
    if(texte(@"CFBundleIdentifier")!="fr.estrasse.bitume")return std::nullopt;
    if(minimum)*minimum=texte(@"LSMinimumSystemVersion");
    return lireVersion(texte(@"CFBundleShortVersionString"),texte(@"CFBundleVersion"));
}
class SystemeMac : public Miseur::Systeme {
    const fs::path jeu;
    const std::string base;
    fs::path dossier;
public:
    explicit SystemeMac(fs::path jeu_,const char* essai=getenv("BITUME_VERSIONS")):jeu(std::move(jeu_)),base(origine(essai)){}
    ~SystemeMac()override{nettoyer();}
    void recevoir(const std::string& chemin,uint64_t limite,const Miseur::Puits& puits)override{
        pthread_set_qos_class_self_np(QOS_CLASS_UTILITY,0);
        @autoreleasepool{
            auto reglages=NSURLSessionConfiguration.ephemeralSessionConfiguration;
            reglages.HTTPCookieStorage=nil;reglages.URLCache=nil;reglages.URLCredentialStorage=nil;
            reglages.requestCachePolicy=NSURLRequestReloadIgnoringLocalCacheData;
            reglages.timeoutIntervalForRequest=15;
            auto file=[NSOperationQueue new];
            file.maxConcurrentOperationCount=1;file.qualityOfService=NSQualityOfServiceUtility;
            auto receveur=[ReceveurMaj new];
            receveur->puits=&puits;receveur->limite=limite;receveur->fini=dispatch_semaphore_create(0);
            auto session=[NSURLSession sessionWithConfiguration:reglages delegate:receveur delegateQueue:file];
            auto tache=[session dataTaskWithURL:[NSURL URLWithString:@((base+chemin).c_str())]];
            [tache resume];
            while(dispatch_semaphore_wait(receveur->fini,dispatch_time(DISPATCH_TIME_NOW,NSEC_PER_SEC/5)))
                [file addOperationWithBlock:^{[receveur sonder:tache];}];
            [session finishTasksAndInvalidate];
            if(!receveur->cause.empty())throw std::runtime_error(receveur->cause);
        }
    }
    fs::path atelier()override{
        nettoyer();
        // Ouverte depuis son dossier de téléchargement, macOS lance une copie
        // de l'application en lecture seule, ailleurs sur le disque.
        if(jeu.native().find("/AppTranslocation/")!=std::string::npos)
            throw std::runtime_error("Déplacez BITUME dans le dossier Applications, puis relancez le jeu.");
        if(access(jeu.parent_path().c_str(),W_OK)||access(jeu.c_str(),W_OK))
            throw std::runtime_error("Le dossier du jeu est protégé en écriture. Téléchargez la nouvelle version sur bitume.estrasse.fr.");
        @autoreleasepool{
            NSURL* d=[NSFileManager.defaultManager URLForDirectory:NSItemReplacementDirectory inDomain:NSUserDomainMask
                      appropriateForURL:lien(jeu) create:YES error:nil];
            if(!d)throw std::runtime_error("Aucun dossier de travail sur le disque du jeu.");
            dossier=d.fileSystemRepresentation;
        }
        return dossier;
    }
    fs::path neuve()const{return dossier/"neuf"/"BITUME.app";}
    fs::path signal()const{return dossier/"prete";}
    void preparer(const Archive& a,const fs::path& paquet,const Miseur::Avance& avance)override{
        @autoreleasepool{
            auto ditto=[NSTask new];
            ditto.executableURL=[NSURL fileURLWithPath:@"/usr/bin/ditto"];
            ditto.arguments=@[@"-x",@"-k",@(paquet.c_str()),@((dossier/"neuf").c_str())];
            ditto.qualityOfService=NSQualityOfServiceUtility;
            ditto.standardError=NSFileHandle.fileHandleWithNullDevice;
            if(!avance(.1)||![ditto launchAndReturnError:nil])throw std::runtime_error("Extraction du paquet impossible.");
            while(ditto.running){
                std::this_thread::sleep_for(std::chrono::milliseconds(50));
                if(!avance(.1))[ditto terminate];
            }
            if(!avance(.6))return;
            if(ditto.terminationStatus)throw std::runtime_error("Extraction du paquet impossible.");
            // Un lien symbolique passerait les contrôles, puis perdrait sa cible.
            std::error_code ec;
            std::string minimum;
            if(fs::is_symlink(neuve(),ec)||versionDe(neuve(),&minimum)!=a.version)throw std::runtime_error("Le paquet ne contient pas la version annoncée.");
            NSOperatingSystemVersion os{};
            std::sscanf(minimum.c_str(),"%ld.%ld.%ld",&os.majorVersion,&os.minorVersion,&os.patchVersion);
            if(![NSProcessInfo.processInfo isOperatingSystemAtLeastVersion:os])
                throw std::runtime_error("Cette version du jeu demande macOS "+minimum+".");
            SecStaticCodeRef code=nullptr;
            OSStatus s=SecStaticCodeCreateWithPath((__bridge CFURLRef)lien(neuve()),kSecCSDefaultFlags,&code);
            if(!s)s=SecStaticCodeCheckValidity(code,kSecCSStrictValidate|kSecCSCheckAllArchitectures,nullptr);
            if(code)CFRelease(code);
            if(s)throw std::runtime_error("La signature du paquet n’est pas valide ("+std::to_string(s)+").");
            fs::remove(paquet,ec);
            avance(1);
        }
    }
    void nettoyer()noexcept override{
        std::error_code ec;
        if(!dossier.empty())fs::remove_all(dossier,ec);
        dossier.clear();
    }
    // L'application prête et celle en place échangent leurs noms. Le même
    // geste les remet comme avant.
    bool echanger()const{return !renamex_np(neuve().c_str(),jeu.c_str(),RENAME_SWAP);}
    // Démarre la nouvelle version et attend, au plus 90 s, qu'elle ait montré une
    // image. `suite` reçoit une cause d'échec, l'ancienne version étant alors
    // revenue, ou rien : ce programme n'a plus qu'à se fermer.
    void relancer(void(^suite)(std::string)){
        if(!echanger()){
            const std::string code=std::to_string(errno);
            nettoyer();
            suite("Remplacement refusé par macOS ("+code+"). Téléchargez le jeu sur bitume.estrasse.fr.");
            return;
        }
        auto reglages=[NSWorkspaceOpenConfiguration configuration];
        reglages.createsNewApplicationInstance=YES;reglages.allowsRunningApplicationSubstitution=NO;
        reglages.arguments=@[@"--maj-prete",@(signal().c_str())];
        __block NSRunningApplication* nouvelle=nil;
        __block bool refus=false;
        [NSWorkspace.sharedWorkspace openApplicationAtURL:lien(jeu) configuration:reglages completionHandler:^(NSRunningApplication* app,NSError* erreur){
            dispatch_async(dispatch_get_main_queue(),^{nouvelle=app;refus=erreur!=nil;});
        }];
        __block int tours=0;
        [NSTimer scheduledTimerWithTimeInterval:.2 repeats:YES block:^(NSTimer* horloge){
            const bool prete=access(this->signal().c_str(),F_OK)==0;
            if(!prete&&!refus&&!nouvelle.terminated&&++tours<450)return;
            [horloge invalidate];
            if(prete){suite({});return;}
            [nouvelle forceTerminate];
            const bool remise=this->echanger();
            this->nettoyer();
            suite(remise?"La nouvelle version n’a pas démarré. La précédente a été remise en place.":
                  "La mise à jour a échoué. Téléchargez le jeu sur bitume.estrasse.fr.");
        }];
    }
};
// La nouvelle version prévient l'ancienne qu'elle a montré une image.
inline void signaler(const std::string& fichier){
    const int f=open(fichier.c_str(),O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW|O_CLOEXEC,0600);
    if(f>=0)close(f);
}
}
