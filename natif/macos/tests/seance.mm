// Exerce les commandes du jeu et les transitions, sans fenêtre, sans
// connexion, sans audio et sans écrire dans les préférences du joueur.
#define main DemarrerBitume
#include "BITUME.mm"
#undef main
static void verifierEcran(){
    char jeu[]="BITUME",mode[]="--presentation",n[]="2",ecran[]="--ecran-natif";
    char largeur[]="--largeur",w[]="3420",hauteur[]="--hauteur",h[]="2146";
    char* args[]={jeu,mode,n,ecran,largeur,w,hauteur,h};
    Options fenetre(3,args),autoEcran(4,args),partiel(6,args),impose(8,args);
    verifier(fenetre.largeur==3420&&fenetre.hauteur==2146,"Définition de la fenêtre témoin");
    verifier(autoEcran.adopterEcran({3840,2160})&&autoEcran.largeur==3840&&autoEcran.hauteur==2160,"Écran externe");
    verifier(!autoEcran.adopterEcran({8192,8192})&&!autoEcran.adopterEcran({0,0}),"Limites de la surface native");
    verifier(partiel.adopterEcran({3420,2214})&&partiel.hauteur==2214&&!partiel.adopterEcran({3840,2160}),"Largeur imposée");
    verifier(!impose.adopterEcran({3420,2214})&&impose.adopterEcran({3420,2146}),"Hauteur incompatible avec la surface");
}
static void verifierProfils(){
    Definition d;
    auto maximum=d.resoudre(0);
    verifier(maximum.qualite==4&&maximum.definition==4&&maximum.aa==2&&maximum.penombre==3&&
             !maximum.foveal()&&!maximum.raycast()&&!maximum.allegement&&d.filtreEffectif(0)==4,"Maximum sans réduction");
    d.selectionnerProfil(0);
    auto leger=d.resoudre(4);
    verifier(leger.definition==1&&leger.aa==1&&!leger.penombre&&!leger.public3d&&!leger.route&&
             !leger.glaces&&!leger.halo&&!leger.matieres&&leger.pluie==0&&d.filtreEffectif(4)==2,"Profil léger");
    d.selectionnerProfil(1);
    auto moyen=d.resoudre(0);
    verifier(moyen.definition==2&&moyen.aa==2&&moyen.halo&&moyen.public3d&&moyen.horizon==1&&
             !moyen.route&&moyen.penombre==1&&moyen.glaces==1&&d.filtreEffectif(0)==3,"Profil moyen");
    d.selectionnerProfil(2);
    verifier(d.resoudre(0).qualite==0&&d.resoudre(1).qualite==1&&d.resoudre(4).qualite==3,"Auto sans imposer Maximale");
    d.selectionnerProfil(3);
    auto fin=d.resoudre(0);
    verifier(fin.aa==2&&fin.horizon==2&&fin.penombre==3&&fin.route==2&&fin.allegement&&
             fin.raycast()&&fin.foveal()&&fin.glaces==2,"Profil fin");
    d.route=0;d.aa=3;d.halo=0;d.definition=1;d.detail=0;d.pluie=0;d.glaces=1;d.cadence=2;
    d.couches[43]={128,55,-1,-2,1};d.filtre=0;
    d.selectionnerProfil(4);
    verifier(d.route==2&&d.aa==2&&d.definition==4&&d.detail==3&&d.pluie==2&&d.halo&&
             d.optimisations==3&&d.glaces==1&&d.cadence==2&&!d.couches[43].propre&&d.filtre==-1,
             "Entrée en qualité Maximale avec ses propres textures");
    d.couches[43]={512,165,3,7,1};d.filtre=3;d.faune=0;d.aa=3;d.allegement=1;
    d.selectionnerProfil(1);
    verifier(d.route==-1&&!d.definition&&d.halo==-1&&d.detail==-1&&d.pluie==-1&&d.optimisations==-1&&
             d.faune==0&&d.aa==3&&d.allegement==1&&d.glaces==1&&d.surface(43).motif==55&&!d.filtre,
             "Sortie de Maximale sans perdre les choix explicites");
    d.selectionnerProfil(4);
    verifier(d.surface(43).motif==165&&d.filtre==3,"Textures de Maximale conservées");
    for(int q=0;q<5;q++)for(int opt=0;opt<=3;opt++)for(int aa=1;aa<=3;aa++){
        d.selectionnerProfil(q);d.optimisations=opt;d.aa=aa;
        auto profil=d.resoudre(1);
        verifier(profil.raycast()==(opt==0||opt==1)&&profil.foveal()==(opt==0||opt==2)&&profil.aa==aa,
                 "Optimisations et anticrénelage explicites");
    }
}
static void verifierPreferences(){
    NSMutableDictionary* memoire=[@{@"BITUME.options.volume":@7,@"BITUME.options.secousses":@4,
        @"BITUME.options.champ":@86,@"BITUME.options.vue1":@2,@"BITUME.options.anisotropie":@2} mutableCopy];
    Preferences p;
    p.stocker(false,memoire);
    verifier(p.volume==14&&p.secousses==8&&p.champ==86&&p.cameras[1]==1&&p.image.filtre==3,"Migration des préférences 0.2.1");
    p.moteurs=15;p.effets=3;p.vibrations=1;p.force=7;p.zone=21;p.gouttes=180;
    p.cameras={7,5,4,0};p.aide=0;p.annonces=2;p.coin=3;p.tailleCarte=2;p.instruments=0;
    p.image.couches[43]={2048,305,-2,2,1};p.image.filtre=4;
    p.image.selectionnerProfil(3);p.image.horizon=0;p.image.aa=3;p.image.budget=512;p.image.proche=24;
    p.image.densite=3;p.image.halo=0;p.image.pluie=1;p.image.faune=4;p.image.glaces=2;
    for(int i=0;i<7;i++)p.image.familles[i]={256,75+5*i,-4,4,0};
    for(int i=0;i<47;i++)p.image.couches[i]={512,125+5*i,-7,11,i%2};
    p.stocker(true,memoire);
    Preferences q;
    q.stocker(false,memoire);
    verifier(q.moteurs==15&&q.effets==3&&q.vibrations&&q.force==7&&q.zone==21&&q.gouttes==180,"Son et manette persistants");
    verifier(q.aide==0&&q.cameras==p.cameras&&q.annonces==2&&q.coin==3&&q.tailleCarte==2&&!q.instruments,"Instruments persistants");
    verifier(q.image.qualite==3&&q.image.horizon==0&&q.image.aa==3&&q.image.budget==512&&q.image.proche==24&&
        q.image.densite==3&&!q.image.halo&&q.image.pluie==1&&q.image.faune==4&&q.image.glaces==2,"Image persistante");
    for(int i=0;i<47;i++){
        auto& surface=q.image.surface(i);
        verifier(surface.taille==(i%2?512:256)&&surface.motif==(i%2?125+5*i:75+5*familleMatiere[i])&&
            surface.pres==(i%2?-7:-4)&&surface.loin==(i%2?11:4),"Héritage après rechargement");
    }
    q.image.selectionnerProfil(4);
    verifier(q.image.surface(43).motif==305&&q.image.filtre==4,"Deuxième catalogue persistant");
    memoire[@"BITUME.options.reglages"]=@{@"image.budget":@566,@"image.source":@139,
        @"image.proche":@80,@"image.loin":@3,@"vue0":@2,@"annonces":@9,@"champ":@"erreur"};
    Preferences r;r.stocker(false,memoire);
    verifier(!r.image.budget&&!r.image.source&&r.image.loin==81&&r.cameras[0]==0&&!r.annonces&&r.champ==58,
        "Préférences hors domaine");
}
static void verifierInstruments(){
    Preferences p;
    std::vector<Carte> cartes(5);
    cartes[2].rect=V4{.015f,.75f,.15f,.23f};
    cartes[4].rect=V4{.016f,.22f,.13f,.24f};
    for(int coin=0;coin<4;coin++){
        p.coin=coin;p.tailleCarte=2;auto hud=cartes;
        placerInstruments(hud,p,0,1512,950,1);
        auto r=hud[2].rect;
        verifier(r.z>.15&&r.w>.23&&(r.x>.5f)==bool(coin%2)&&(r.y<.5f)==(coin>=2)&&
            r.x+r.z<=1&&r.y+r.w<=1,"Coin et taille de la carte");
        if(coin==2)verifier(r.x>hud[4].rect.x+hud[4].rect.z,"Carte hors du classement");
    }
    p.instruments=p.carte=0;
    auto vue=cartes;placerInstruments(vue,p,1,1512,950,1);
    verifier(vue.size()==4,"Compteurs conservés hors cockpit");
    placerInstruments(cartes,p,0,1512,950,1);
    verifier(cartes.size()==3,"Planche seule et carte masquée");
    Circuit c;c.longueur=300.f;c.ouvert=true;
    for(int i=0;i<=300;i++){
        float a=.025f*std::clamp(i-90,0,100);
        c.points.push_back({float(i),0,0,6,-sinf(a),0,cosf(a),float(i)});
    }
    auto virages=ViragePilote::planifier(c);
    verifier(virages.size()==1&&virages[0].sens==1&&virages[0].difficulte==3,"Épingle à droite reconnue");
    GuideVirages guide;Pilote pilote;pilote.vitesse=32;pilote.s=45;
    verifier(guide.lire(c,virages,pilote,45,0,true)&&guide.distance==50,"Annonce à l'approche du virage");
    verifier(!guide.lire(c,virages,pilote,45,0,true)&&guide.index==0,"Une annonce par passage");
    verifier(!guide.lire(c,virages,pilote,45,0,false)&&guide.index<0,"Aucune annonce au stand");
    auto pad=[GCController controllerWithExtendedGamepad];Manette manette;
    manette.zoneMorte=30;[pad.extendedGamepad.leftThumbstick setValueForXAxis:.25f yAxis:0];
    verifier(!manette.lireDepuis(@[pad],pad).commandes.direction,"Zone morte réglée à 30 %");
    manette.zoneMorte=0;
    verifier(manette.lireDepuis(@[pad],pad).commandes.direction>0,"Zone morte désactivée");
    [pad.extendedGamepad.leftThumbstick setValueForXAxis:-.92f yAxis:0];
    auto horizontal=manette.lireDepuis(@[pad],pad,true);
    verifier(horizontal.horizontal&&horizontal.navigation==-1,"Navigation horizontale au stick");
    [pad.extendedGamepad.leftThumbstick setValueForXAxis:0 yAxis:-.91f];
    auto vertical=manette.lireDepuis(@[pad],pad,true);
    verifier(!vertical.horizontal&&vertical.navigation==1,"Navigation verticale au stick");
    acoustique::Contact contact;contact.choc=1;
    verifier(RetourManette::intensite(pilote,&contact,false,true)==1&&
        RetourManette::intensite(pilote,&contact,false,false)==0,"Impact haptique ponctuel");
}
int main(int argc,char** argv){
 @autoreleasepool {
  try{
    verifier(argc==2||argc==3,"Dossier de ressources et répertoire de captures facultatif");
    Options o(1,argv);o.ressources=argv[1];o.interactif=false;
    verifierEcran();verifierProfils();verifierPreferences();verifierInstruments();
    Jeu j(o);
    verifier(j.prefs.champ==58,"Champ du cockpit initial");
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
    for(int k=0;k<4;k++){
        int x=595+226*k;
        verifier(AccueilFerro::cible(x,AccueilFerro::arche(x)+40)==k&&
            AccueilFerro::cible(x,AccueilFerro::arche(x)+103)==-1,"Onglets courbes de l’accueil");
    }
    verifier(AccueilFerro::cible(416,335)==4&&AccueilFerro::cible(391,488)==5&&
        AccueilFerro::cible(371,636)==6&&AccueilFerro::cible(438,640)==-1,"Bords des trois lames d’accueil");
    j.clic(540,1330,3024,1900);verifier(j.page==Reglages,"Réglages depuis la lame en Retina");appuyer(53);
    // En 16:9, viser les pixels réellement occupés par les menus. Le test
    // calcule ses cibles sans réutiliser la transformation du jeu.
    constexpr float ecrans[][2]={{3392,1908},{1920,1080}};
    Texture ancienneCarte=nil;
    for(const auto& [largeur,hauteur]:ecrans){
        auto carte=[&](){return j.diorama.dessiner(j.rendu.gpu,j.circuits,j.numero,largeur,hauteur).image;};
        auto x=[&](float u){return std::round(u*largeur/1512.f);};
        auto y=[&](float v){return std::round(v*hauteur/950.f);};
        auto clic=[&](float u,float v){j.clic(x(u),y(v),largeur,hauteur);};
        j.diorama.anticiper(j.rendu.gpu,j.circuits,j.numero,largeur,hauteur);
        clic(416,335);verifier(j.page==Parcours&&j.numero==0,"Solo en 16:9");
        auto centre=carte();
        verifier(centre&&centre!=ancienneCarte,"Le sélecteur suit la taille de l’écran");
        ancienneCarte=centre;
        // À 3 unités du bord, l'ancien cadrage acceptait le clic extérieur
        // et rejetait le clic intérieur, sur les deux flèches.
        clic(1266,498);verifier(j.numero==0,"Hors de la flèche droite en 16:9");
        clic(1368,498);verifier(j.numero==1,"Bord de la flèche droite en 16:9");
        verifier(carte()!=centre,"Texture du circuit suivant");
        clic(289,498);verifier(j.numero==1,"Hors de la flèche gauche en 16:9");
        clic(187,498);verifier(j.numero==0,"Bord de la flèche gauche en 16:9");
        verifier(carte()==centre,"Retour immédiat au premier circuit");
        clic(35,880);verifier(j.page==Accueil,"Retour en bord d’écran en 16:9");
        clic(270,665);verifier(j.page==Reglages,"Réglages en 16:9");
        clic(475,121);verifier(j.page==ImagePage,"Onglet image en 16:9");
        clic(1018,114);verifier(j.page==SonPage,"Onglet son en 16:9");
        clic(1256,121);verifier(j.page==CommandesPage,"Onglet commandes en 16:9");
        clic(753,110);verifier(j.page==Reglages,"Onglet pilotage en 16:9");
        clic(524,552);verifier(j.prefs.champ==58,"Prise de la poignée en 16:9");
        j.glisser(x(567),y(552),largeur,hauteur);
        verifier(j.prefs.champ==64,"Glissement de six crans en 16:9");
        j.glisser(x(524),y(552),largeur,hauteur);j.relacher();
        verifier(j.prefs.champ==58,"Retour à la valeur initiale en 16:9");
        clic(35,890);verifier(j.page==Accueil,"Retour des réglages en 16:9");
    }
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
    cliquer(935,398);verifier(j.prefs.aide==2&&j.prefs.niveau==1,"Aide forte indépendante du profil");
    cliquer(520,253);verifier(j.prefs.aide==2&&j.prefs.niveau==0,"Profil arcade et aide personnalisée");
    cliquer(745,253);cliquer(510,398);
    verifier(j.prefs.niveau==1&&j.prefs.aide==-1,"Rétablissement du préréglage sport");
    cliquer(524,552);verifier(j.prefs.champ==58,"Pas de saut à la prise excentrée de la poignée");
    j.glisser(567,552,1512,950);j.relacher();
    verifier(j.prefs.champ==64,"Glissement relatif au point de prise");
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
    verifier(j.prefs.gouttes==200&&j.prefs.pluvio==2,"Densité maximale indépendante de la pluie extérieure");
    cliquer(410,607);appuyer(124);verifier(j.prefs.secousses==1,"Secousses par pas de 5 %");
    appuyer(14);appuyer(123);appuyer(125);appuyer(124);
    verifier(j.plan==7&&j.plans[1]==3&&j.prefs.cameras[0]==7&&j.prefs.cameras[1]==3,"Caméras indépendantes sans présentation");
    cliquer(489,258);cliquer(471,340); // les deux chevrons gauches
    verifier(j.plan==6&&j.plans[1]==1,"Changement de caméra au clic");
    cliquer(610,258);cliquer(610,258);verifier(j.plan==0,"Boucle des vues du premier pilote");
    appuyer(14);cliquer(531,421);cliquer(914,585);
    verifier(!j.prefs.annonces&&j.prefs.coin==3,"Position de carte et annonces");
    if(argc==3)image("instruments");
    appuyer(48);verifier(j.page==SonPage,"Onglet son");
    cliquer(408,277);verifier(j.prefs.volume==0,"Volume minimal");
    cliquer(403,349);appuyer(124);cliquer(398,421);appuyer(124);appuyer(124);
    cliquer(393,493);appuyer(124);appuyer(124);appuyer(124);
    j.miseAJour();
    verifier(j.prefs.moteurs==1&&j.prefs.effets==2&&j.son.moteurs==.05f&&j.son.effets==.1f,"Volumes indépendants");
    verifier(j.prefs.aigus==3&&std::abs(j.son.aigus-.15f)<1e-6f,"Réglage des aigus");
    appuyer(48);verifier(j.page==CommandesPage,"Onglet commandes");
    appuyer(14);cliquer(437,258);appuyer(125);appuyer(124);
    verifier(!j.prefs.zone&&!j.prefs.vibrations,"Réglages de manette");
    cliquer(522,121);verifier(j.page==ImagePage,"Onglet image");
    if(argc==3)image("profil");
    cliquer(505,258);verifier(!j.prefs.image.qualite,"Profil léger");
    cliquer(735,750);verifier(j.prefs.image.qualite==j.rendu.profilMachine(),"Profil de la machine");
    j.prefs.image=Definition{};
    appuyer(14);appuyer(124);appuyer(125);appuyer(123);
    verifier(!j.prefs.image.horizon&&j.prefs.image.detail==3,"Décor au clavier");
    if(argc==3)image("decor");
    appuyer(14);appuyer(124);appuyer(125);appuyer(123);
    verifier(!j.prefs.image.penombre&&j.prefs.image.route==2,"Éclairage au clavier");
    appuyer(14);verifier(j.optionsMenu.section==3,"Rubrique finesse");
    cliquer(548,257);cliquer(553,337);cliquer(554,423);cliquer(542,506);cliquer(523,587);cliquer(523,670);
    verifier(j.prefs.image.filtre==0,"Filtrage 1×");
    cliquer(653,670);
    verifier(j.prefs.materiaux==0&&j.prefs.vegetation==0&&j.prefs.image.filtre==1,"Détails de rendu");
    auto details=j.lignes();
    verifier(details[3].valeur=="256 px"&&details[4].valeur=="512 px"&&details[5].valeur=="2×","Tailles des textures et filtrage");
    j.prefs.image=Definition{};j.prefs.image.filtre=1;
    image("effets");
    verifier(j.rendu.grainMateriau.width==256&&j.rendu.foret.width==512&&
             j.rendu.foret.height==512&&j.rendu.foret.arrayLength==4,"Textures réellement allouées");
    verifier(j.rendu.ombre.width==1024&&j.rendu.reflet.width==756,"Cibles ajustables");
    cliquer(1183,881);appuyer(123);appuyer(125);appuyer(124);
    verifier(j.prefs.image.budget==8192&&j.prefs.image.source==64,"Budget et taille de la source");
    cliquer(867,421);j.relacher();
    verifier(j.prefs.image.proche==500&&j.prefs.image.loin==501,"Ordre des plages de transition");
    appuyer(125);appuyer(119);verifier(j.prefs.image.loin==5000,"Accès direct à la distance maximale");
    appuyer(115);verifier(j.prefs.image.loin==501,"Accès direct à la distance minimale");
    if(argc==3)image("textures");
    cliquer(1376,881);verifier(j.optionsMenu.section==5,"Rubrique matières");
    cliquer(416,504);j.relacher();
    verifier(j.prefs.image.surface(43).motif==25,"Héritage de toute la famille");
    cliquer(983,340);appuyer(125);appuyer(124);
    verifier(j.prefs.image.couches[43].propre&&j.prefs.image.surface(43).taille==64&&
        j.prefs.image.surface(43).motif==25&&!j.prefs.image.familles[0].taille,"Copie personnalisée de la matière");
    if(argc==3)image("matieres");
    cliquer(517,750);
    verifier(!j.prefs.image.couches[43].propre&&!j.prefs.image.surface(43).taille,"Rétablissement de l’héritage");
    cliquer(951,258);verifier(j.optionsMenu.famille==1&&!j.optionsMenu.matiere,"Nouvelle famille");
    cliquer(1183,881);cliquer(690,586);
    verifier(j.prefs.image.budget==8192,"Remise à zéro à confirmer");
    cliquer(690,586);
    verifier(!j.prefs.image.budget&&!j.prefs.image.source&&j.prefs.image.surface(43).motif==100,"Remise à zéro confirmée");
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
    verifier(j.sansFin&&j.route.distance>=0,"Route sans fin");
    Texture foretCircuit=j.rendu.foret;
    j.rendu.ordreArbres.clear();j.rendu.ordrePlantes.clear();
    image("route-lancee");
    verifier(!j.rendu.ordreArbres.empty()&&!j.rendu.ordrePlantes.empty()&&
             std::is_sorted(j.rendu.ordreArbres.begin(),j.rendu.ordreArbres.end())&&
             std::is_sorted(j.rendu.ordrePlantes.begin(),j.rendu.ordrePlantes.end()),
             "Tri des lots et des ombres de la route");
    verifier(!j.piste().stations.empty()&&j.route.coteStation&&j.route.distanceBox>0,
        "Station annoncée et présente sur la première fenêtre");
    // Examiner l’accueil et la sortie du service sans modifier la simulation.
    {
        const auto pilote=j.course.pilotes[0];
        const auto telemetrie=j.physique.etats[0];
        const auto& station=j.piste().stations.front();
        auto& p=j.course.pilotes[0];
        p.s=station.debut-36.f;p.vitesse=18.f;
        j.route.distanceBox=station.sBox-p.s;j.route.station=station.debut-p.s;
        j.route.coteStation=station.cote;
        j.physique.etats[0].essence=11.4f;j.reserve.etat=ReserveRoute::Prochaine;
        image("station-entree");
        p.s=station.sBox;p.d=station.dBox;p.vitesse=0;
        j.route.distanceBox=0;j.route.ecartBox=0;j.route.station=station.debut-p.s;
        j.physique.etats[0].stand=2;j.physique.etats[0].reste=7.6f;
        image("station-service");
        j.course.pilotes[0]=pilote;
        j.physique.etats[0]=telemetrie;
    }
    verifier(j.rendu.grainMateriau.width==1024&&j.rendu.foret==foretCircuit&&
             foretCircuit.width==2048&&foretCircuit.height==2048&&foretCircuit.arrayLength==4,
             "Quatre essences à pleine définition conservées du circuit à la route");
    {
        const Monde scene(j.piste());
        verifier(!scene.arbres.empty()&&j.rendu.bosquet.length==scene.arbres.size()*sizeof(Plante),
                 "Nombre d’arbres de la route");
        const auto* plantes=static_cast<const Plante*>(j.rendu.bosquet.contents);
        size_t suivant=0;
        for(auto indice:j.rendu.lots.arbres){
            const auto& lot=j.rendu.lots[indice];
            verifier(lot.feuilles>0,"Lot sans feuilles dans l’index des arbres");
            verifier(lot.arbres==suivant&&suivant+lot.feuilles<=scene.arbres.size(),"Plage de feuillage incomplète");
            for(size_t i=0;i<lot.feuilles;++i,++suivant){
                const auto& t=plantes[suivant];
                const auto& attendu=scene.arbres[suivant];
                verifier(simd_equal(t.p,attendu.p)&&simd_equal(t.d,attendu.d),
                         "Position, phase ou essence modifiée lors du tri");
                verifier(t.d.w==0.f||t.d.w==1.f||t.d.w==2.f,"Essence de la route inconnue");
            }
        }
        verifier(suivant==scene.arbres.size(),"Arbre de la route perdu entre deux lots");
    }
    appuyer(53);appuyer(53);verifier(!j.sansFin,"Fin route");
    cliquer(803,180);verifier(j.page==Saisons,"Saisons");ligne(1);
    verifier(j.coupe.active()&&j.page==Conditions,"Création du championnat");cliquer(1346,93);
    attendre(240);appuyer(53);cliquer(200,j.physique.stands?734:598);
    verifier(j.coupe.index()==1&&j.phase==Phase::Arrivee,"Abandon classé");image("coupe");
    verifier(!j.sansFin&&j.rendu.foret==foretCircuit,"Texture commune de retour en championnat");
    appuyer(36);verifier(j.numero==j.coupe.circuit()&&j.phase==Phase::Piste,"Manche suivante");
    appuyer(53);appuyer(53);cliquer(551,199);j.choisir(7);j.nbTours=1;j.commencer();
    double debut=CACurrentMediaTime();
    j.miseAJour(true,debut);
    for(int i=1;i<=60;++i){
        j.miseAJour(true,debut+i/60.+(i%2?-.000002:.000002));
        verifier(j.pasImage==i*2,"Deux pas réguliers au balayage à 60 Hz");
    }
    j.miseAJour(true,debut+.9); // date plus ancienne après changement de moniteur
    j.miseAJour(true,debut+1.+1./120);
    verifier(j.pasImage==121,"Raccord à 120 Hz sans reculer");
    j.miseAJour(true,debut+1.+5./120);
    verifier(j.pasImage==125,"Rattrapage des quatre pas sur une présentation manquée");
    attendre(120*160-125);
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
