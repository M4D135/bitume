// Exécuter depuis natif/macos. Le serveur réel n'écoute jamais de port.
// Les seules entrées/sorties du processus enfant passent par deux tubes.
#define BITUME_RELAIS_TEST
#include "../Physique.hpp"

namespace bitume {
struct HorlogeRelais {
    static void fixer(Physique& hote){
        [hote.contexte evaluateScript:@"Date.now=()=>418*4294967296+42"];
        hote.controler();
    }
};
}

@interface FilLocal : NSObject <BTCourrier>
@property (nonatomic) BOOL ouvert,perdu;
@property (nonatomic) NSUInteger attente;
@property (nonatomic,strong) NSNumber *index;
@property (nonatomic,strong) NSMutableArray *operations,*recus;
@end
@implementation FilLocal
- (void)ouvrir {
    _ouvert=YES;_perdu=NO;_recus=[NSMutableArray new];
    [_operations addObject:@[_index,@"ouvrir"]];
}
- (void)fermer {
    if(_ouvert)[_operations addObject:@[_index,@"fermer"]];
    _ouvert=NO;
}
- (void)envoyer:(NSURLSessionWebSocketMessage*)m {
    [_operations addObject:@[_index,m.string?@"texte":@"binaire",m.string?:[m.data base64EncodedStringWithOptions:0]]];
}
- (NSArray*)recevoir {auto lot=_recus;_recus=[NSMutableArray new];return lot;}
@end

namespace {
using namespace bitume;
struct Relais {
    NSTask *node=[NSTask new];
    NSPipe *entree=[NSPipe pipe],*sortie=[NSPipe pipe];
    NSMutableArray *operations=[NSMutableArray new];
    NSArray<FilLocal*> *clients=@[[FilLocal new],[FilLocal new],[FilLocal new]];
    NSDictionary *bilan;
    Relais(){
        for(int i=0;i<3;i++){clients[i].index=@(i);clients[i].operations=operations;}
        node.executableURL=[NSURL fileURLWithPath:@"/usr/bin/env"];
        node.arguments=@[@"node",@"physique/serveur-test.cjs"];
        node.standardInput=entree;node.standardOutput=sortie;
        NSError *erreur=nil;
        verifier([node launchAndReturnError:&erreur],"Lancement du banc du relais");
    }
    void livrer(double temps,NSString *code=nil){
        NSDictionary *requete=@{@"t":@(temps),@"operations":operations,@"code":code?:@""};
        NSMutableData *ligne=[[NSJSONSerialization dataWithJSONObject:requete options:0 error:nil] mutableCopy];
        [ligne appendBytes:"\n" length:1];
        [operations removeAllObjects];
        [entree.fileHandleForWriting writeData:ligne];
        NSMutableData *reponse=[NSMutableData data];
        do{
            NSData *d=sortie.fileHandleForReading.availableData;
            verifier(d.length>0&&reponse.length<1000000,"Sortie du serveur interrompue");
            [reponse appendData:d];
        }while(static_cast<const char*>(reponse.bytes)[reponse.length-1]!='\n');
        bilan=[NSJSONSerialization JSONObjectWithData:reponse options:0 error:nil];
        verifier(bilan[@"sortie"]!=nil,"Réponse du banc du relais absente");
        for(NSArray *m in bilan[@"sortie"]){
            FilLocal *f=clients[[m[0] intValue]];
            auto msg=m[1]==NSNull.null?[[NSURLSessionWebSocketMessage alloc]initWithData:
                [[NSData alloc]initWithBase64EncodedString:m[2] options:0]]:
                [[NSURLSessionWebSocketMessage alloc]initWithString:m[1]];
            [f.recus addObject:msg];
        }
    }
    ~Relais(){[entree.fileHandleForWriting closeFile];[node waitUntilExit];}
};
void navigateurHote(const fs::path& circuits,const fs::path& ressources){
    Relais r;
    auto liste=catalogue(circuits);
    Physique p(ressources);
    double t=1000;
    r.livrer(t,@"creer");
    NSString *code=r.bilan[@"code"];
    verifier(code.length==4,"Création du salon Web");
    p.ouvrirSalon("Invité",code.UTF8String,1,r.clients[0]);
    auto avancer=[&](){
        t+=1000./60;
        r.livrer(t);
        p.actualiserSalon(t+8500);
    };
    for(int i=0;i<80;i++)avancer();
    std::printf("Invitation Web, %s.\n",p.salon.message.c_str());
    verifier(p.salon.confirmation&&p.salon.synchronise&&!p.salon.hote,"Invitation du navigateur");
    p.pretSalon();
    for(int i=0;i<8;i++)avancer();
    verifier(p.salon.depart&&p.salon.vent==2&&p.salon.pluie==0,"Configuration de départ Web");
    Course c;
    p.depart(c,liste.front(),12,3,0);
    verifier(p.etats[1].pneus==1&&p.salon.course,"Grille du navigateur");
    for(int i=0;i<7;i++)avancer();
    // L'horloge de l'invité suit T0, puis la météo annoncée par la page.
    for(int i=0;i<440;i++){
        @autoreleasepool {
            t+=100;
            r.livrer(t);p.actualiserSalon(t+8500);
            for(int j=p.pasSalon();j>0;--j)p.pas(c,{},0);
        }
    }
    verifier(p.pluiePiste>.15f&&p.pasEffectues>4700,"Cycle météo du navigateur absent");
    std::printf("Hôte Web, %llu pas et arrivée de la pluie à %.3f.\n",p.pasEffectues,p.pluiePiste);
}
void retraits(Physique& a,Physique& b,Physique& c){
    Relais r;
    double t=1000;
    auto avancer=[&](int n){
        for(int i=0;i<n;++i){
            t+=1000./60;
            r.livrer(t);
            a.actualiserSalon(t);b.actualiserSalon(t+9000);c.actualiserSalon(t-500);
        }
    };
    a.ouvrirSalon("Hôte","",1,r.clients[0]);
    a.annoncer(0,3,1,.75f,2,2,2);
    avancer(4);
    const auto code=a.salon.code;
    verifier(code.size()==4,"Salon de contrôle absent");
    b.ouvrirSalon("Mac 2",code,1,r.clients[1]);
    avancer(80);
    a.pretSalon();avancer(4);b.pretSalon();avancer(12);
    verifier(a.salon.prets==2&&!a.salon.depart,"Confirmation à deux absente");
    b.fermerSalon();avancer(60);
    verifier(a.salon.ouvert&&a.salon.pilotes==1&&!a.salon.confirmation&&!a.salon.depart&&
             !a.salon.prets&&!a.salon.pret,"Validation conservée après le dernier départ");

    b.ouvrirSalon("Mac 2",code,1,r.clients[1]);
    c.ouvrirSalon("Mac 3",code,1,r.clients[2]);
    avancer(80);
    verifier(a.salon.connecte&&!a.salon.confirmation&&!b.salon.confirmation&&!c.salon.confirmation,
             "Ancienne confirmation transmise aux nouveaux invités");
    a.pretSalon();avancer(4);b.pretSalon();c.pretSalon();avancer(30);
    verifier(a.salon.prets==3&&!a.salon.depart,"Confirmation à trois absente");
    c.fermerSalon();avancer(20);
    // L'échéance initiale est dépassée. Le nouveau délai de 700 ms
    // laisse encore à chaque participant le temps de se rétracter.
    verifier(!a.salon.depart&&!b.salon.depart&&a.salon.prets==2&&b.salon.prets==2,
             "Lancement prématuré après le retrait");
    avancer(30);
    verifier(a.salon.depart&&b.salon.depart&&a.salon.pilotes==2&&b.salon.pilotes==2,
             "Validation bloquée après le retrait d’un troisième pilote");
    a.fermerSalon();b.fermerSalon();
    std::puts("Retraits pendant la confirmation, annulation à un et départ à deux validés.");
}
void tester(const fs::path& circuits,const fs::path& ressources){
    auto liste=catalogue(circuits);
    Physique a(ressources),b(ressources),c(ressources);
    // La graine annoncée par l’hôte est Date.now() modulo 2^32.
    // Figer la date dans cette VM de test, sinon le peloton et les
    // collisions changent entre deux vérifications des commandes locales.
    HorlogeRelais::fixer(a);
    retraits(a,b,c);
    Relais r;
    double t=1000;
    auto actualiser=[&](NSString *code=nil){
        t+=1000./60;
        r.livrer(t,code);
        a.actualiserSalon(t);b.actualiserSalon(t+9000);c.actualiserSalon(t-500);
    };
    a.ouvrirSalon("Hôte","",1,r.clients[0]);
    a.annoncer(0,3,1,.75f,2,2,2);
    for(int i=0;i<4;i++)actualiser();
    const auto code=a.salon.code;
    verifier(code.size()==4&&a.salon.pilotes==1,"Code du serveur");
    b.ouvrirSalon("Mac 2",code,1,r.clients[1]);
    for(int i=0;i<70;i++)actualiser();
    verifier(b.salon.connecte&&b.salon.synchronise,"Synchronisation initiale");
    r.clients[1].perdu=YES;
    actualiser();
    verifier(b.salon.reconnexion==1&&!b.salon.connecte,"Pas de tentative de reconnexion");
    for(int i=0;i<125;i++)actualiser();
    verifier(b.salon.synchronise&&!b.salon.reconnexion&&a.salon.pilotes==2,"Reconnexion au salon");
    c.ouvrirSalon("Mac 3",code,1,r.clients[2]);
    for(int i=0;i<70;i++)actualiser();
    actualiser(@(code.c_str()));
    for(int i=0;i<80;i++)actualiser();
    verifier(a.salon.pilotes==4&&b.salon.machines==4&&c.salon.synchronise&&[r.bilan[@"synchro"] boolValue],
             "Synchronisation des quatre machines");
    a.pretSalon();
    for(int i=0;i<8;i++)actualiser();
    verifier(b.salon.confirmation&&c.salon.confirmation&&a.salon.prets==2,"Confirmation du navigateur");
    b.pretSalon();c.pretSalon();
    for(int i=0;i<60;i++)actualiser();
    verifier(a.salon.depart&&b.salon.depart&&c.salon.depart,"Départ partagé");
    Course h,g,f;
    a.depart(h,liste.front(),12,3,.75f);b.depart(g,liste.front(),12,3,.75f);c.depart(f,liste.front(),12,3,.75f);
    verifier(a.etats[3].pneus==1&&b.etats[3].pneus==1&&c.etats[3].pneus==1,"Pneus de la page web");
    for(int i=0;i<810;i++){
        @autoreleasepool {
            actualiser();
            for(int j=a.pasSalon();j>0;j--)a.pas(h,{1,0,0},.75f);
            for(int j=b.pasSalon();j>0;j--)b.pas(g,{.5f,0,0},.75f);
            for(int j=c.pasSalon();j>0;j--)c.pas(f,{0,0,0},.75f);
        }
    }
    for(NSNumber *n in r.bilan[@"paquets"])verifier(n.intValue>470,"Flux Web du destinataire manquant");
    verifier([r.bilan[@"reponse"] intValue]>470,"États Web absents");
    verifier(a.pasEffectues>1000&&std::abs(double(a.pasEffectues)-b.pasEffectues)<=3&&
             std::abs(double(a.pasEffectues)-c.pasEffectues)<=3,"Dérive des horloges");
    std::printf("Vitesses locales %.2f / %.2f / %.2f m/s\n",
                h.pilotes[0].vitesse,g.pilotes[0].vitesse,f.pilotes[0].vitesse);
    verifier(h.pilotes[0].vitesse>20&&g.pilotes[0].vitesse>5&&f.pilotes[0].vitesse<.5f,"Commandes locales");
    verifier(std::abs(f.pilotes[1].vitesse-h.pilotes[0].vitesse)<1&&
             std::abs(f.pilotes[2].vitesse-g.pilotes[0].vitesse)<1&&
             std::abs(g.pilotes[1].vitesse-h.pilotes[0].vitesse)<1,"Liaisons croisées");
    for(const Course *co:{&h,&g,&f})verifier(std::abs(co->pilotes[3].vitesse-12)<.1f,"Retour de la voiture Web");
    std::printf("Serveur en mémoire, 4 machines dont un client JS, %llu/%llu/%llu pas, %d états web et reconnexion validés.\n",
                a.pasEffectues,b.pasEffectues,c.pasEffectues,[r.bilan[@"reponse"] intValue]);
    a.fermerSalon();
    for(int i=0;i<3;i++)actualiser();
    verifier(!b.salon.ouvert&&!c.salon.ouvert&&!b.salon.course&&!c.salon.course,"Départ de l’hôte");
    const auto avancement=b.etats[1].progression;
    for(int i=0;i<120;i++)b.pas(g,{},.75f,true);
    verifier(b.etats[1].progression>avancement+1,"Reprise de la voiture de l’hôte");
}
}
int main(int argc,char **argv){
    @autoreleasepool {
        try{
            bitume::verifier(argc==2||argc==3,"physique-relais DOSSIER_RESSOURCES [DOSSIER_PHYSIQUE]");
            tester(argv[1],argc==2?argv[1]:argv[2]);
            navigateurHote(argv[1],argc==2?argv[1]:argv[2]);
            return 0;
        }catch(const std::exception& e){std::fprintf(stderr,"%s\n",e.what());return 1;}
    }
}
