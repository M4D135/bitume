// Exerce les commandes du jeu et les transitions, sans fenêtre, sans
// connexion, sans audio et sans écrire dans les préférences du joueur.
#define main DemarrerBitume
#include "BITUME.mm"
#undef main
int main(int argc,char** argv){
 @autoreleasepool {
  try{
    verifier(argc==2||argc==3,"Dossier de ressources et répertoire de captures facultatif");
    Options o(1,argv);o.ressources=argv[1];o.interactif=false;
    Jeu j(o);
    auto appuyer=[&](int code){j.touche(code,true);j.touche(code,false);};
    auto cliquer=[&](int x,int y){j.clic(x,y,1512,950);};
    auto ligne=[&](int i){cliquer(654,debutListe+i*pasListe+33);};
    auto attendre=[&](int pas){for(int i=0;i<pas;i++)j.pas(true);};
    auto cible=j.rendu.cible(format,1512,950,1);
    auto image=[&](const std::string& nom){
        @autoreleasepool {
            auto cmd=j.image(cible);[cmd commit];[cmd waitUntilCompleted];
            verifier(cmd.status==MTLCommandBufferStatusCompleted,erreur(cmd.error));
            if(argc==3)capturer(j,cible,fs::path(argv[2])/(nom+".png"));
        }
    };
    image("accueil");
    appuyer(36);image("parcours");
    {
        auto sol=j.rendu.decor.sommets;
        verifier(sol!=nil,"Sommets du terrain FERRO absents");
        cliquer(1320,498);
        verifier(j.numero==1&&j.numeroDecor==0&&j.rendu.decor.sommets==sol,"Flèche droite sans rechargement du décor");
        cliquer(235,498);
        verifier(j.numero==0&&j.numeroDecor==0&&j.rendu.decor.sommets==sol,"Flèche gauche sans rechargement du décor");
        appuyer(124);appuyer(36);
        verifier(j.page==Conditions&&j.numeroDecor==1&&j.rendu.decor.sommets&&j.rendu.decor.sommets!=sol&&j.course.tours==1,"Validation du tracé ouvert");
    }
    appuyer(53);appuyer(123);
    appuyer(8);ligne(0);verifier(j.course.tours==5,"Cinq tours");ligne(0);ligne(0);
    verifier(j.nbTours==2&&j.course.tours==2,"Deux tours");ligne(2);ligne(3);image("hiver");
    appuyer(53);appuyer(5);ligne(0);ligne(1);ligne(3);
    verifier(j.prefs.gommes[0]==0&&j.rotation==15&&j.prefs.livree==1,"Garage");image("livree");
    appuyer(53);appuyer(43);ligne(5);ligne(2);ligne(3);ligne(4);ligne(5);image("effets");
    verifier(j.rendu.ombre.width==1024&&j.rendu.reflet.width==756,"Cibles ajustables");
    appuyer(53);appuyer(53);j.prefs={};
    cliquer(174,501);verifier(j.page==Partage&&j.joueurs==2,"Multijoueur");
    ligne(0);ligne(3);attendre(480);image("trois");verifier(j.joueurs==3,"Trois pilotes");
    verifier(j.rendu.ombre.width==3840&&j.rendu.ombrePrete,"Couverture des ombres en écran partagé");
    appuyer(53);image("pause");
    verifier(!j.rendu.ombrePrete&&j.rendu.ombre.width==3072,"Retour aux ombres de la vue simple");
    appuyer(37);verifier(j.reprise.active,"Replay");
    double avant=j.course.temps;appuyer(124);image("retour");appuyer(53);
    verifier(!j.reprise.active&&j.phase==Phase::Pause&&avant==j.course.temps,"Relecture non destructive");
    appuyer(53);cliquer(1090,186);verifier(j.mode==Chrono&&j.joueurs==1,"Retour au chrono");
    appuyer(2);attendre(480);appuyer(9);image("chrono");
    appuyer(53);appuyer(53);cliquer(1320,195);appuyer(36);attendre(360);
    verifier(j.sansFin&&j.route.distance>=0,"Route sans fin");image("route-lancee");
    appuyer(53);appuyer(53);verifier(!j.sansFin,"Fin route");
    cliquer(803,180);verifier(j.page==Saisons,"Saisons");ligne(1);
    verifier(j.coupe.active()&&j.page==Conditions,"Création du championnat");ligne(8);
    attendre(240);appuyer(53);ligne(int(j.lignes().size())-2);
    verifier(j.coupe.index()==1&&j.phase==Phase::Arrivee,"Abandon classé");image("coupe");
    appuyer(36);verifier(j.numero==j.coupe.circuit()&&j.phase==Phase::Piste,"Manche suivante");
    appuyer(53);appuyer(53);cliquer(551,199);j.choisir(7);j.nbTours=1;j.commencer();
    attendre(120*160);
    for(int k=0;k<2000&&j.calculClassement;k++)j.miseAJour();
    verifier(j.phase==Phase::Arrivee&&!j.calculClassement,"Arrivée de course");image("arrivee");
    appuyer(53);appuyer(38);ligne(4);ligne(2);
    for(NSString* c in @[@"a",@"B",@"i",@"c",@"O",@"d",@"E"])j.saisirSalon(c,0);
    verifier(j.codeSalon=="ABCD"&&!j.physique.salon.ouvert,"Contrôle du code hors ligne");
    image("code");appuyer(53);appuyer(53);appuyer(53);
    Fantome f;Pilote p;
    f.trace={{0,999,1,3,0,0,0,0,0,0},{.1f,1,3,-3,0,0,0,0,0,0}};
    verifier(f.chercher(.05f,1000,false,p)&&p.s==1000&&p.d==2&&std::abs(p.lacet)>3,"Interpolation du fantôme au raccord");
    printf("Séance Metal validée, menus, commandes, écrans partagés, reprise, championnat, route et classement.\n");
    return 0;
  }catch(const std::exception& e){fprintf(stderr,"Séance : %s\n",e.what());return 1;}
 }
}
