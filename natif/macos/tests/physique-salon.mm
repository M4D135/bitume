// Échanges hôte/invité entièrement en mémoire, sans réseau ni serveur.
#include "../Physique.hpp"

@interface PaireLocale : NSObject <BTCourrier>
@property (nonatomic) BOOL ouvert,perdu;
@property (nonatomic) NSUInteger attente,numero,paquets,pneus;
@property (nonatomic,weak) PaireLocale *autre;
@property (nonatomic,strong) NSMutableArray<NSURLSessionWebSocketMessage*> *recus;
@end
@implementation PaireLocale
- (void)ouvrir { _recus=[NSMutableArray new];_ouvert=YES; }
- (void)fermer { _ouvert=NO; }
- (void)livrer:(NSDictionary*)json {
    NSData *d=[NSJSONSerialization dataWithJSONObject:json options:0 error:nil];
    NSString *s=[[NSString alloc]initWithData:d encoding:NSUTF8StringEncoding];
    [_recus addObject:[[NSURLSessionWebSocketMessage alloc]initWithString:s]];
}
- (void)envoyer:(NSURLSessionWebSocketMessage*)message {
    if (message.data){
        ++_paquets;
        NSMutableData *d=message.data.mutableCopy;
        auto *octets=static_cast<uint8_t*>(d.mutableBytes);
        bitume::verifier(d.length>60&&octets[0]==_autre.numero,"Destinataire du paquet PhysX");
        octets[0]=uint8_t(_numero);
        [_autre.recus addObject:[[NSURLSessionWebSocketMessage alloc]initWithData:d]];
        return;
    }
    NSMutableDictionary *m=[NSJSONSerialization JSONObjectWithData:[message.string dataUsingEncoding:NSUTF8StringEncoding]
        options:NSJSONReadingMutableContainers error:nil];
    NSString *type=m[@"t"];
    if([type isEqual:@"creer"]||[type isEqual:@"rejoindre"]){
        bitume::verifier([m[@"joueurs"] intValue]==2,"Deux locaux par machine");
        if(_numero==1)bitume::verifier([m[@"code"] isEqual:@"TEST"],"Code du salon");
        [self livrer:@{@"t":@"salon",@"role":_numero?@"invite":@"hote",@"id":@(_numero),@"code":@"TEST"}];
        if(_numero==1) {
            NSDictionary *salle=@{@"t":@"salle",@"membres":@[
                @{@"id":@0,@"nom":@"Hôte",@"joueurs":@2},@{@"id":@1,@"nom":@"Invité",@"joueurs":@2}]};
            [self livrer:salle];[_autre livrer:salle];
        }
    }else{
        bitume::verifier([m[@"a"] intValue]==int(_autre.numero),"Destinataire du relais");
        if([m[@"m"][@"t"] isEqual:@"pneus-etat"])_pneus++;
        m[@"de"]=@(_numero);[_autre livrer:m];
    }
}
- (NSArray<NSURLSessionWebSocketMessage*>*)recevoir {auto l=_recus;_recus=[NSMutableArray new];return l;}
@end

int main(int argc,char **argv){
    @autoreleasepool {
        using namespace bitume;
        try{
            verifier(argc==2||argc==3,"physique-salon DOSSIER_RESSOURCES [DOSSIER_PHYSIQUE]");
            const auto liste=catalogue(argv[1]);
            auto rep=argc==2?argv[1]:argv[2];
            Physique a(rep),b(rep);
            auto x=[PaireLocale new],y=[PaireLocale new];
            x.autre=y;y.autre=x;y.numero=1;
            a.ouvrirSalon("Hôte","",2,x);
            b.ouvrirSalon("Invité","test",2,y);
            a.annoncer(0,3,1,1,2,1,2);
            double temps=1000;
            auto actualiser=[&](){
                temps+=1000./60;
                a.actualiserSalon(temps);
                // L'horloge de l'invité est décalée de 9 secondes.
                b.actualiserSalon(temps+9000);
            };
            for(int i=0;i<100;i++)actualiser();
            std::printf("Salon %s : %s, %s\n",a.salon.code.c_str(),a.salon.message.c_str(),b.salon.message.c_str());
            verifier(a.salon.connecte&&b.salon.connecte&&a.salon.hote&&!b.salon.hote&&a.salon.pilotes==4&&b.salon.machines==2,"Raccordement");
            a.pneusDepart={2,1,-1,-1};b.pneusDepart={3,0,-1,-1};
            a.pretSalon();actualiser();actualiser();
            verifier(b.salon.confirmation&&a.salon.pret,"Confirmation de course absente");
            b.pretSalon();
            for(int i=0;i<80;i++)actualiser();
            verifier(a.salon.depart&&b.salon.depart&&a.salon.pluie==b.salon.pluie&&a.salon.circuit==0,"Départ commun absent");
            a.joueurs=2;b.joueurs=2;
            Course h,g;
            a.depart(h,liste.front(),12,3,1);
            b.depart(g,liste.front(),12,3,1);
            verifier(a.salon.course&&b.salon.course&&a.pasSalon()==0&&b.pasSalon()==0,"Temps de préparation absent");
            verifier(a.etats[0].pneus==2&&a.etats[1].pneus==1&&b.etats[0].pneus==3&&b.etats[1].pneus==0,"Montes négociées");
            verifier(a.etats[2].pneus==3&&b.etats[2].pneus==2&&h.pilotes[2].s==g.pilotes[0].s,"Grille désynchronisée");
            for(int i=0;i<800;i++){
                @autoreleasepool {
                    actualiser();
                    for(int j=a.pasSalon();j>0;j--)a.pas(h,{1,0,0},1,false,{.3f,0,0});
                    for(int j=b.pasSalon();j>0;j--)b.pas(g,{.6f,0,0},1,false,{0,0,0});
                }
            }
            std::printf("Pas %llu/%llu, paquets %lu/%lu, pneus %lu/%lu, vitesses %.2f / %.2f, %.2f / %.2f\n",
                a.pasEffectues,b.pasEffectues,x.paquets,y.paquets,x.pneus,y.pneus,
                h.pilotes[0].vitesse,g.pilotes[2].vitesse,h.pilotes[2].vitesse,g.pilotes[0].vitesse);
            verifier(std::abs(double(a.pasEffectues)-b.pasEffectues)<=3&&a.pasEffectues>1000,"Compensation d’horloge");
            verifier(x.paquets>480&&y.paquets>480&&x.pneus>=15&&y.pneus>=15,"États non relayés");
            verifier(h.pilotes[0].vitesse>10&&g.pilotes[0].vitesse>5&&g.pilotes[1].vitesse<.1f,"Commandes locales absentes");
            verifier(std::abs(g.pilotes[2].vitesse-h.pilotes[0].vitesse)<1&&
                     std::abs(h.pilotes[2].vitesse-g.pilotes[0].vitesse)<1,"Voitures distantes absentes");
            // Une machine en avance sur l'horloge commune le lit, pour l'attendre.
            for(int j=0;j<6;j++)b.pas(g,{},1,false);
            verifier(b.pasSalon()<=-3&&b.pasSalon()>=-24,"Avance sur l'horloge commune ignorée");
            b.fermerSalon();
            const auto arret=b.pasEffectues;
            b.pas(g,{},1,true);
            verifier(b.pasEffectues==arret+1&&!b.salon.course&&!b.pasSalon(),
                     "Pas résiduel après fermeture de la liaison");
            [x livrer:@{@"t":@"parti",@"id":@1,@"hote":@NO}];
            [x livrer:@{@"t":@"salle",@"membres":@[@{@"id":@0,@"nom":@"Hôte",@"joueurs":@2}]}];
            const double avance=a.etats[3].progression;
            for(int i=0;i<120;i++){
                actualiser();
                for(int j=a.pasSalon();j>0;j--)a.pas(h,{},1,true);
            }
            verifier(!b.salon.ouvert&&a.salon.course&&a.etats[3].progression>avance+1,"Reprise de l'invité par l'IA");
            [x setPerdu:YES];actualiser();
            verifier(!a.salon.ouvert&&!a.salon.course&&!a.salon.message.empty(),"Interruption ignorée");
            std::puts("Relais en mémoire validé, reprise IA et fermeture comprises.");
            return 0;
        }catch(const std::exception& e){std::fprintf(stderr,"%s\n",e.what());return 1;}
    }
}
