// Un choc violent, du mur aux résultats : plein gaz sans tourner le volant,
// dans la vraie séance du jeu, sans fenêtre, sans audio et sans préférences.
//   explosion <ressources> [dossier de captures]
#define main DemarrerBitume
#include "BITUME.mm"
#undef main
int main(int argc,char** argv){
 @autoreleasepool {
  try{
    verifier(argc==2||argc==3,"Dossier de ressources et répertoire de captures facultatif");
    Options o(1,argv);o.ressources=argv[1];o.interactif=false;
    Jeu j(o);
    auto cible=j.rendu.cible(format,1512,950,1);
    auto image=[&](const std::string& nom){
        @autoreleasepool {
            auto cmd=j.image(cible);[cmd commit];[cmd waitUntilCompleted];
            verifier(cmd.status==MTLCommandBufferStatusCompleted,erreur(cmd.error));
            if(argc==3)capturer(j,cible,fs::path(argv[2])/(nom+".png"));
        }
    };
    auto entree=[&]{j.touche(36,true);j.touche(36,false);};
    auto& joueur=j.course.pilotes[0];
    // Vrai si la voiture saute avant la limite.
    auto foncer=[&](int circuit,int niveau,double limite){
        j.choisir(circuit);j.nbTours=1;j.prefs.niveau=niveau;j.commencer();
        verifier(j.phase==Phase::Piste&&joueur.explosions==0&&joueur.feu==0,"Départ d'une voiture neuve");
        for(int k=0;k<int(limite*120)&&j.phase==Phase::Piste;++k){
            j.touches[126]=true;j.pas(false);
            if(joueur.explosions>0)return true;
        }
        return false;
    };
    auto attendre=[&](double secondes){for(int k=0;k<int(secondes*120+.5)&&j.phase==Phase::Piste;++k)j.pas(false);};
    // Premier circuit dont le premier mur est fatal.
    auto chercher=[&](int niveau){
        for(int c=0;c<int(j.circuits.size());++c)if(foncer(c,niveau,18))return c;
        throw std::runtime_error("Aucun choc fatal en 18 s de plein gaz");
    };
    const int mur=chercher(2);
    std::printf("%s : explosion à %.1f s\n",j.piste().id.c_str(),j.course.temps);
    verifier(joueur.epave==1&&joueur.feu>0&&joueur.fumee>0&&!joueur.absente(),"Épave en flammes");
    verifier(explosionFinale(j.course,1)&&cameraEpave(0,joueur)==5,"Vue de l'épave");
    attendre(.25);image("choc");attendre(3.75);
    verifier(j.phase==Phase::Piste,"Résultats affichés avant la fin de l'explosion");image("epave");
    attendre(1.5);
    verifier(j.phase==Phase::Arrivee,"Résultats absents après l'explosion");
    for(int k=0;k<4000&&j.calculClassement;++k)j.miseAJour();
    verifier(!j.calculClassement,"Classement après une explosion");image("resultats");
    // Entrée passe l'explosion.
    verifier(foncer(mur,2,18),"Même choc, même explosion");
    attendre(.5);entree();
    verifier(j.phase==Phase::Arrivee,"Entrée ne passe pas l'explosion");
    // Une nouvelle course repart avec une voiture neuve ; en arcade, elle
    // explose puis revient en piste.
    chercher(0);
    verifier(joueur.epave==2&&!explosionFinale(j.course,1),"Explosion sans abandon");
    attendre(.3);image("arcade");
    for(int k=0;k<120*12&&(joueur.epave||joueur.feu>0);++k)j.pas(false);
    verifier(j.phase==Phase::Piste&&joueur.epave==0&&joueur.feu==0&&joueur.explosions==1&&!joueur.arrive,"Retour en piste d'une voiture neuve");
    attendre(3);image("retour");
    std::puts("Explosion validée : épave, spectacle, résultats, passage par Entrée et retour en piste.");
    return 0;
  }catch(const std::exception& e){fprintf(stderr,"Explosion : %s\n",e.what());return 1;}
 }
}
