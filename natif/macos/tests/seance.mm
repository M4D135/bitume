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
    verifier(j.prefs.champ==70,"Champ vertical initial");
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
    appuyer(8);cliquer(411,195);verifier(j.course.tours==5,"Cinq tours");
    appuyer(124);verifier(j.course.tours==1,"Tour suivant au clavier");
    cliquer(288,195);verifier(j.nbTours==2&&j.course.tours==2,"Deux tours");
    cliquer(850,320);cliquer(612,459);
    verifier(j.prefs.saison==3&&j.prefs.moment==2,"Hiver de jour");
    cliquer(760,590);verifier(j.prefs.meteo==2,"Météo variable");cliquer(560,590);
    cliquer(371,665);j.glisser(693,670,1512,950);j.relacher();
    verifier(j.prefs.meteo==1&&j.prefs.intensite==4&&j.pluie==1.f,"Glissière de pluie");
    appuyer(124);verifier(j.prefs.intensite==4,"La pluie maximale ne doit pas revenir à la bruine");image("hiver");
    appuyer(53);appuyer(5);ligne(0);ligne(1);ligne(3);
    verifier(j.prefs.gommes[0]==0&&j.rotation==15&&j.prefs.livree==1,"Garage");image("livree");
    appuyer(53);appuyer(43);image("pilotage");
    cliquer(935,398);verifier(j.prefs.niveau==0,"Aide forte et préréglage arcade");
    cliquer(745,253);verifier(j.prefs.niveau==1,"Rétablissement du préréglage sport");
    cliquer(610,552);verifier(j.prefs.champ==70,"Pas de saut à la prise excentrée de la poignée");
    j.glisser(653,552,1512,950);j.relacher();
    verifier(j.prefs.champ==76,"Glissement relatif au point de prise");
    cliquer(416,552);j.glisser(846,552,1512,950);j.relacher();
    verifier(j.prefs.champ==105,"Champ de vision");
    cliquer(856,552);j.glisser(813,552,1512,950);j.relacher();
    verifier(j.prefs.champ==99,"Poignée saisie au-delà du rail à droite");
    j.clic(830,1104,3024,1900);j.relacher();
    verifier(j.prefs.champ==45,"Rail à l’échelle Retina");
    j.clic(810,1104,3024,1900);j.glisser(896,1104,3024,1900);j.relacher();
    verifier(j.prefs.champ==51,"Poignée saisie au-delà du rail à gauche");
    cliquer(846,552);appuyer(123);j.glisser(415,552,1512,950);j.relacher();
    verifier(j.prefs.champ==104,"Le clavier interrompt le glissement en cours");
    cliquer(834,662);j.relacher();appuyer(124);
    verifier(j.prefs.pluvio==2,"La densité maximale ne revient pas au minimum");
    appuyer(48);verifier(j.page==SonPage,"Onglet son");
    cliquer(408,293);verifier(j.prefs.volume==0,"Volume minimal");
    appuyer(48);verifier(j.page==CommandesPage,"Onglet commandes");
    cliquer(522,121);verifier(j.page==ImagePage,"Onglet image");
    cliquer(548,257);cliquer(553,337);cliquer(554,423);cliquer(542,506);cliquer(523,587);cliquer(523,670);
    verifier(j.prefs.materiaux==0&&j.prefs.vegetation==0&&j.prefs.anisotropie==0,"Détails de rendu");
    auto details=j.lignes();
    verifier(details[3].valeur=="256 px"&&details[4].valeur=="512 px"&&details[5].valeur=="2×","Tailles des textures et filtrage");
    image("effets");
    verifier(j.rendu.grainMateriau.width==256&&j.rendu.foret.width==512,"Textures réellement allouées");
    verifier(j.rendu.ombre.width==1024&&j.rendu.reflet.width==756,"Cibles ajustables");
    appuyer(53);appuyer(53);j.prefs={};
    cliquer(174,501);verifier(j.page==Partage&&j.joueurs==2,"Multijoueur");
    ligne(0);ligne(3);attendre(480);image("trois");verifier(j.joueurs==3,"Trois pilotes");
    verifier(j.rendu.ombre.width==3840&&j.rendu.ombrePrete,"Couverture des ombres en écran partagé");
    appuyer(53);
    verifier(j.physique.stands,"Circuit de test équipé de stands");
    int monte=j.physique.etats[1].pneus,choix0=j.physique.etats[0].prochains;
    cliquer(703,423);cliquer(1303,243);
    verifier(j.piloteStand==1&&j.physique.etats[1].prochains==3&&j.physique.etats[0].prochains==choix0,"Stratégie individuelle au clic");
    appuyer(123);
    verifier(j.physique.etats[1].prochains==2&&j.physique.etats[1].pneus==monte,"Choix des pneus au clavier sans montage immédiat");
    image("pause");
    verifier(!j.rendu.ombrePrete&&j.rendu.ombre.width==3072,"Retour aux ombres de la vue simple");
    appuyer(37);verifier(j.reprise.active,"Replay");
    double avant=j.course.temps;appuyer(124);image("retour");appuyer(53);
    verifier(!j.reprise.active&&j.phase==Phase::Pause&&avant==j.course.temps,"Relecture non destructive");
    appuyer(53);cliquer(1090,186);verifier(j.mode==Chrono&&j.joueurs==1,"Retour au chrono");
    appuyer(2);attendre(480);appuyer(9);image("chrono");
    appuyer(53);appuyer(53);cliquer(1320,195);appuyer(36);attendre(360);
    verifier(j.sansFin&&j.route.distance>=0,"Route sans fin");image("route-lancee");
    verifier(j.rendu.grainMateriau.width==1024&&j.rendu.canopees[0].width==2048&&
             j.rendu.canopees[1].width==2048&&j.rendu.canopees[0]!=j.rendu.canopees[1],
             "Grain et deux essences en détail maximal");
    {
        const Monde scene(j.piste());
        size_t suivant=0;
        bool pin=false;
        for(auto& groupe:j.rendu.lisieres){
            const auto& lot=scene.lots.at(groupe.lot);
            verifier(groupe.nombre&&groupe.debut==suivant&&suivant>=lot.arbres&&
                     suivant+groupe.nombre<=lot.arbres+lot.feuilles,"Plage de feuillage incomplète");
            for(size_t i=0;i<groupe.nombre;i++){
                float essence=scene.arbres.at(suivant++).d.w;
                if(essence==0||essence==1)pin=essence==1;
                verifier(pin==groupe.sapins,"Atlas et essence de la route incohérents");
            }
        }
        verifier(suivant==scene.arbres.size()&&suivant>0,"Arbre perdu au changement d’essence");
    }
    appuyer(53);appuyer(53);verifier(!j.sansFin,"Fin route");
    cliquer(803,180);verifier(j.page==Saisons,"Saisons");ligne(1);
    verifier(j.coupe.active()&&j.page==Conditions,"Création du championnat");cliquer(1346,93);
    attendre(240);appuyer(53);cliquer(200,j.physique.stands?734:598);
    verifier(j.rendu.lisieres.empty(),"Atlas de route encore actif en championnat");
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
