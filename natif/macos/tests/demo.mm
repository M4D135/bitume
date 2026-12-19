// Démonstration de l'accueil dans le vrai jeu, avec le vrai rendu, sans
// fenêtre, sans sortie audio ni accès aux préférences du joueur.
//   demo <ressources>                          enchaînements et retour à l'accueil
//   demo <ressources> <dossier> <circuit 0-9> [plans] [pluie 0-1] [moment]
//                                              une image par plan, pour l'œil
//   demo <ressources> <dossier> -1             l'accueil, les feux et l'arrivée
#define main DemarrerBitumeDemo
#include "BITUME.mm"
#undef main

namespace {
struct Essai {
    Jeu& j;
    Texture cible;
    double t=10;
    Essai(Jeu& jeu,int w,int h):j(jeu),cible(jeu.rendu.cible(format,w,h,1)){}
    void image(){
        @autoreleasepool{
            auto c=j.image(cible);[c commit];[c waitUntilCompleted];
            verifier(c.status==MTLCommandBufferStatusCompleted,erreur(c.error));
        }
    }
    // Un balayage de l'écran, dans l'ordre de BITUME.mm.
    void balayage(){
        t+=1./60;
        j.animerAccueil(true,t,t);
        j.miseAJour(false,t);
    }
    double lancer(int circuit){
        j.tournee.reste={circuit};
        j.geste(t);
        while(!j.chargementDemo)balayage();
        const double debut=heure();
        balayage();
        verifier(j.demonstration&&!j.chargementDemo&&j.circuitDemo==circuit,"Démonstration non lancée");
        return 1000*(heure()-debut);
    }
};
void enchainer(Jeu& j){
    for(int i=1;i<12;++i)verifier(std::string(Championnat::pilote(i))==regie::pilotes[i],"Pilotes différents du championnat");
    Essai e(j,960,600);
    e.image();
    // Le délai ne court qu'après le premier affichage, et se relance au geste.
    verifier(j.prefs.image.demo==1,"Démonstration absente des réglages de départ");
    j.attenteDemo={};
    j.animerAccueil(true,500);verifier(!j.demonstration&&!j.chargementDemo,"Départ au premier affichage");
    j.geste(10);j.animerAccueil(true,10.1);verifier(j.compteDemo==5,"Compte à rebours absent");
    e.image();
    j.effleurer(12);j.animerAccueil(true,16.9);verifier(j.compteDemo==1&&!j.chargementDemo,"Souris ignorée");
    j.prefs.image.demo=0;j.animerAccueil(true,30);j.animerAccueil(true,60);
    verifier(!j.compteDemo&&!j.chargementDemo,"Réglage « Jamais » ignoré");
    j.prefs.image.demo=1;
    const int numero=j.numero;
    const auto course=j.course.pilotes[0].s;
    e.t=100;
    for(int circuit:{7,regie::routeSansFin,0}){
        const double ms=e.lancer(circuit);
        verifier(j.physique.feuxAllumes>=0&&j.tourTV.suivie>=0,"Feux de départ absents");
        e.image();
        unsigned coupes=j.realisateur.coupes;
        std::array<bool,9> cameras{};
        int changements=0;
        for(int k=0;k<60*24;++k){
            e.balayage();
            if(k%90==0||j.realisateur.coupes!=coupes)e.image();
            if(j.realisateur.coupes!=coupes){coupes=j.realisateur.coupes;++changements;}
            cameras[size_t(j.realisateur.courant().camera())]=true;
            if(j.chargementDemo)break;
        }
        verifier(changements>=2&&std::count(cameras.begin(),cameras.end(),true)>=2,"Plans immobiles");
        verifier(j.defilement.temps>12||circuit==regie::routeSansFin,"Course de démonstration arrêtée");
        // Les secondes passées sous les feux datent la pluie et le vent, puis n'augmentent plus.
        verifier(circuit==regie::routeSansFin||(j.physique.attenteDepart>3&&j.physique.attenteDepart<14&&
                 std::abs(j.physique.attenteDepart+j.defilement.temps-double(j.physique.pasEffectues)/120)<.02),
                 "Horloge de l'image");
        verifier(j.course.temps==0&&j.course.pilotes[0].s==course&&j.phase==Phase::Choix&&j.numero==numero,"Sélection du joueur modifiée");
        // Une touche ramène à l'accueil, sans autre effet.
        j.effleurer(e.t);verifier(j.demonstration,"Un mouvement de souris arrête la course");
        verifier(j.geste(e.t)&&!j.demonstration&&!j.chargementDemo,"Retour à l'accueil");
        verifier(!j.geste(e.t)&&j.numeroDecor==numero&&j.rendu.sujet==-1&&j.physique.graine==42,"Accueil non rétabli");
        verifier(circuit!=regie::routeSansFin||j.route.piste().points.empty(),"Route sans fin encore active");
        e.image();
        std::printf("Démonstration %d : %d changements de plan, chargement %.0f ms\n",circuit,changements,ms);
        std::fflush(stdout);
    }
    // Jusqu'au drapeau, puis le circuit suivant, sans geste.
    e.lancer(7);
    j.tournee.reste={3};
    int pas=0;
    while(!j.chargementDemo&&pas<120*400){j.avancerDemo(2);pas+=2;j.chargementDemo=j.realisateur.terminee(j.defilement);}
    verifier(j.chargementDemo&&j.realisateur.annonce().pilote>=0,"Fin de course sans vainqueur");
    e.image();
    e.balayage();
    verifier(j.demonstration&&!j.chargementDemo&&j.circuitDemo==3&&j.defilement.temps<.1,"Circuit suivant non enchaîné");
    e.image();
    // Fenêtre cachée : retour à l'accueil, rien ne tourne derrière.
    j.animerAccueil(false,e.t);
    verifier(!j.demonstration&&j.numeroDecor==numero,"Démonstration active fenêtre cachée");
    // Une vraie course garde ses propres réglages.
    j.commencer();
    for(int i=0;i<240;++i)j.pas(true);
    verifier(j.phase==Phase::Piste&&std::abs(j.course.temps-2)<1e-6&&j.course.participants==12&&
             j.physique.difficulte==j.prefs.rivaux&&j.physique.graine==42,"Course du joueur après la démonstration");
    e.image();
}
// L'accueil et son compte à rebours, le chargement, puis l'arrivée.
void photographierAccueil(Jeu& j,const fs::path& dossier){
    Essai e(j,1920,1080);
    auto prendre=[&](const char* nom){e.image();e.image();capturer(j,e.cible,dossier/nom);};
    j.geste(e.t);
    while(j.compteDemo!=3)e.balayage();
    prendre("accueil-compte.png");
    j.tournee.reste={3};
    while(!j.chargementDemo)e.balayage();
    prendre("accueil-chargement.png");
    e.balayage();
    while(j.physique.feuxAllumes<3)e.balayage();
    prendre("demo-feux.png");
    while(std::string(j.realisateur.annonce().titre)!="Départ")j.avancerDemo(2);
    j.avancerDemo(60);
    prendre("demo-depart.png");
    while(j.realisateur.annonce().pilote<0)j.avancerDemo(2);
    j.avancerDemo(90);
    prendre("demo-arrivee.png");
    j.avancerDemo(5*120);
    prendre("demo-honneur.png");
    j.geste(e.t);
    prendre("accueil-retour.png");
}
void photographier(Jeu& j,const fs::path& dossier,int circuit,int plans){
    Essai e(j,1280,720);
    e.lancer(circuit);
    unsigned coupes=j.realisateur.coupes;
    double prise=.8;
    int n=0;
    for(int k=0;k<60*900&&n<plans&&!j.chargementDemo;++k){
        e.balayage();
        if(j.realisateur.coupes!=coupes){coupes=j.realisateur.coupes;prise=j.realisateur.temps()+.8;}
        if(prise<0||j.realisateur.temps()<prise)continue;
        prise=-1;
        e.image();e.image();
        constexpr const char* noms[]={"tele","cockpit","poursuite","arceau","arriere","sol","peloton"};
        char nom[80];
        std::snprintf(nom,sizeof nom,"c%d-%03d-%05.1f-%s.png",circuit,n++,j.realisateur.temps(),noms[int(j.realisateur.courant().vue)]);
        capturer(j,e.cible,dossier/nom);
    }
    j.geste(e.t);
}
}
int main(int argc,char** argv){
    @autoreleasepool{
        try{
            if(argc!=2&&argc<4)return 2;
            Options o(1,argv);
            o.ressources=argv[1];o.interactif=false;o.muet=true;
            if(argc>=4){
                if(argc>5)o.pluie=std::stof(argv[5]);else o.pluie=0;
                if(argc>6)o.moment=std::stoi(argv[6]);
            }
            Jeu j(o);
            if(argc==2){enchainer(j);std::puts("Démonstration de l'accueil : départ, plans, enchaînement et retour conformes");}
            else{
                fs::create_directories(argv[2]);
                j.cadence.reinitialiser(false);
                const int circuit=std::stoi(argv[3]);
                if(circuit<0)photographierAccueil(j,argv[2]);
                else photographier(j,argv[2],circuit,argc>4?std::stoi(argv[4]):12);
            }
        }catch(const std::exception& e){std::fprintf(stderr,"%s\n",e.what());return 1;}
    }
    return 0;
}
