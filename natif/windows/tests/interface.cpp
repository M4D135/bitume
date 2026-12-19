// Ce test du modèle de navigation et des tracés ne crée ni fenêtre ni ressource GPU.
// clang++ -std=c++20 tests/interface.cpp -o test-interface
#include "../interface/Plan.hpp"
#include "../interface/Ecarts.hpp"
#include "../interface/Reglages.hpp"
#include <cassert>
#include <chrono>
#include <iostream>

using namespace bitume;
using namespace bitume::ui;

static void menu(int w,int h){
    Navigation n;Cadre c(w,h);
    auto clic=[&](float x,float y){n.clic(int(std::lround(x*c.sx+c.x)),int(std::lround(y*c.sy+c.y)),w,h);};
    auto cliquerEtape=[&](int i,bool compact){
        auto [x,y,l,dy,hauteur]=Etape(i,compact);clic(x+l*.5f,y+dy*.5f+hauteur*.5f);
    };
    for(int k=0;k<4;k++){
        float x=595.f+226*k;
        clic(x,arche(x)+36);assert(n.mode==k);
    }
    clic(598,219);clic(203,369);
    assert(n.page==Page::Parcours&&n.circuit==0);
    clic(235,498);assert(n.circuit==8);
    clic(1320,498);assert(n.circuit==0);
    cliquerEtape(1,false);assert(n.page==Page::Conditions);
    clic(407,197);assert(n.tours==5); // le quatrième bouton doit rester libre sous l’onglet Circuit
    clic(724,590);assert(n.pluie==1.f);
    clic(368,668);assert(n.pluie==.12f);
    n.survol(int(std::lround(692*c.sx+c.x)),int(std::lround(668*c.sy+c.y)),w,h,true);
    assert(n.pluie==1.f);clic(437,587);assert(n.pluie==0);
    cliquerEtape(2,true);assert(n.page==Page::Garage);
    clic(537,208);assert(n.livree==2);
    cliquerEtape(3,true);assert(n.enCourse()&&n.depart&&n.joueurs==1);
    n.depart=false;n.touche(27);assert(n.pause());
    clic(1112,213);assert(n.choixPneus==2&&n.pneusDemandes==2);
    clic(282,549);assert(n.pause()&&n.page==Page::Options);
    n.touche(27);assert(n.page==Page::Pause);
    n.touche('P');assert(!n.pause()&&!n.depart);
    n.touche('V');assert(n.plan==1);n.touche('V');assert(n.plan==3);
    n.touche('R');assert(n.depart);
    n.touche('P');n.touche(27);assert(n.accueil());
    clic(179,660);assert(n.page==Page::Options);
    clic(769,106);assert(n.tab==1);
    clic(568,428);assert(n.champ>=62&&n.champ<=64);
    n.touche(36);assert(n.champ==45);n.touche(35);assert(n.champ==105);
    n.touche(27);clic(235,510);assert(n.page==Page::Partage);
    n.touche(39);n.touche(39);assert(n.joueurs==4);
    for(int i=0;i<4;i++)n.touche(13);
    assert(n.depart&&n.joueurs==4&&n.participants==12);
    n.depart=false;n.suspendre();n.touche(9);n.touche(39);
    assert(n.piloteStand==1&&n.pneusDemandes==1);
    clic(908,468);clic(1340,272);assert(n.piloteStand==3&&n.pneusDemandes==3);
    n.touche('P');n.attenteClassement=true;
    for(int key:{13,27,32,82,80})n.touche(key);
    n.suspendre();assert(!n.pause()&&!n.depart&&n.page==Page::Piste);
    n.terminer();assert(n.page==Page::Resultats&&!n.attenteClassement);
    n.touche(27);assert(n.accueil()&&n.page==Page::Accueil);
}
static void graphismes(){
    Navigation n;n.reglages(0);
    n.appliquer(1,0);auto bas=n.profilImage();
    assert(bas.densite==1&&bas.aa==1&&bas.penombre==0);
    n.appliquer(1,4);auto haut=n.profilImage();
    assert(haut.densite==4&&haut.aa==2&&haut.penombre==3&&haut.glaces==3&&haut.route==2);
    n.appliquer(0,3);n.appliquer(3,8);n.appliquer(4,8);
    assert(n.image.source==8192&&n.image.budget==8192);
    n.appliquer(5,500);n.appliquer(6,4);assert(n.image.loin==501);
    n.appliquer(0,4);n.appliquer(1,0);n.appliquer(3,5);
    assert(n.image.surface(43).taille==1024);
    n.appliquer(2,1);n.appliquer(4,25);assert(n.image.surface(43).motif==150);
    n.appliquer(3,8);assert(n.image.surface(43).taille==8192);
    n.appliquer(7,0);assert(n.image.surface(43).motif==100&&n.image.surface(43).taille==1024);
    int total=0;
    for(int i=0;i<7;i++){
        n.appliquer(1,i);auto v=n.lignes();total+=int(v[2].liste.size())-1;
        for(int k=1;k<int(v[2].liste.size());k++){
            n.appliquer(2,k);n.appliquer(6,19);assert(n.lignes()[6].index==19);
        }
    }
    assert(total==47);
    n.appliquerProfil(0);assert(n.image.source==0);
    n.appliquerProfil(4);assert(n.image.source==8192);
}
static void demonstration(){
    Navigation n;n.reglages(0);
    auto ligne=n.lignes().at(7);
    assert(n.demo&&ligne.nom=="Démo sur l’accueil"&&ligne.index==1&&ligne.liste.size()==2);
    n.appliquer(7,0);assert(!n.demo&&n.lignes()[7].valeur=="Jamais");
    n.appliquer(7,1);assert(n.demo);
    const auto z=Navigation::zone(Page::Options,7);assert(z.y+z.h<840);
}
static void reprise(){
    namespace fs=std::filesystem;
    auto fichier=fs::temp_directory_path()/("bitume-ui-"+std::to_string(std::chrono::steady_clock::now().time_since_epoch().count())+".ini");
    Navigation n;n.touche(9);n.touche(13);
    assert(n.page==Page::Coupe);n.appliquer(0,1);n.tours=5;
    n.valider();n.valider();n.valider();assert(n.mode==1&&n.depart);
    n.depart=false;n.scores[0]=26;n.enregistrerManche();
    n.terminer();n.touche(13);assert(n.depart&&n.suite);
    n.touche('P');n.touche(27);assert(n.accueil());
    n.image.couches[43]={8192,145,3,7,1};
    n.image.source=4096;n.demo=false;n.chercherAuLancement=false;n.fantome=false;n.volume=.75f;n.aigus=.4f;n.vibrations=false;n.plan=6;
    assert(!fichierReglages(n,fichier,false));
    assert(fichierReglages(n,fichier,true));n.livree=8;
    assert(fichierReglages(n,fichier,true));
    Navigation m;assert(fichierReglages(m,fichier,false));
    assert(!m.demo&&!m.chercherAuLancement&&m.fantome==false&&m.volume==.75f&&m.aigus==.4f&&!m.vibrations&&m.plan==6&&m.plans[0]==6&&m.livree==8);
    assert(m.image.surface(43).taille==8192&&m.image.surface(43).motif==145&&m.image.source==4096);
    m.touche(9);m.touche(13);m.touche(38);m.touche(13);
    assert(m.mode==1&&m.manche==1&&m.circuit==1&&m.tours==5&&m.coupe==1&&m.scores[0]==26&&m.depart&&!m.suite);
    m.finChampionnat=true;m.enregistrerManche();assert(!m.saisonEnCours);
    std::ofstream(fichier,std::ios::trunc)<<"livree=-1\nsaison=12\ncadence=35\nplan.0=2\nimage.source=700\nforce=NaN\nzoneMorte=0.1abc\nrecherche=2\n";
    Navigation test;assert(fichierReglages(test,fichier,false));
    assert(test.livree==0&&test.saison==2&&test.cadence==60&&test.plan==0&&test.image.source==0&&test.force==.5f&&test.zoneMorte==.12f&&test.chercherAuLancement);
    fs::remove(fichier);
}
static void projection(){
    for(int cas=0;cas<3;cas++){
        Circuit c;c.ouvert=cas!=0;
        for(int i=0;i<900;i++){
            float a=i*.007f;Point pt{};pt.x=cas==0?std::cos(a)*280:0;pt.y=cas==2?0:std::sin(a)*20;pt.z=cas==2?0:std::sin(a)*190;
            c.points.push_back(pt);
        }
        Plan plan(c);assert(plan.ruban.size()==c.points.size());
        for(auto q:plan.ruban)assert(std::abs(q.x)<413&&std::abs(q.y)<167&&plan.bord.contient(q.x,q.y));
    }
}
static void classement(){
    Course course;course.participants=2;
    Circuit c;c.longueur=1200;
    std::array<EtatPilote,12> etats;
    etats[0].rang=2;etats[1].rang=1;etats[0].distance=-12;etats[1].distance=-2;
    Ecarts e;e.suivre(course,c,etats);assert(e.intervalle(0).empty());
    course.temps=.25;etats[1].distance=3;etats[0].distance=-7;e.suivre(course,c,etats);
    assert(e.intervalle(0)=="TÊTE"&&e.intervalle(1)=="—");
    course.temps=.75;etats[1].distance=13;etats[0].distance=3;e.suivre(course,c,etats);
    assert(e.intervalle(1)=="+0,500");
    course.temps=1;etats[0].rang=1;etats[1].rang=2;e.suivre(course,c,etats);
    assert(e.pilotes[0].sens==1&&e.pilotes[1].sens==-1&&e.intervalle(1)=="—");
    etats[0].temps=72.14;etats[1].temps=72.3;e.suivre(course,c,etats);
    assert(e.intervalle(1)=="+0,160");
    course.temps=0;e.suivre(course,c,etats);assert(e.intervalle(0).empty());
}
static void salonLocal(){
    Navigation n;
    n.touche('J');n.touche(38);n.touche(13);
    assert(n.page==Page::Salon&&n.commandeSalon==CommandeSalon::Aucune);
    n.touche(9);n.touche(40);n.touche(40);
    for(char key:std::string("BIOFHZ"))n.touche(key);
    assert(n.codeSalon=="BFHZ"&&n.ligne==3&&n.commandeSalon==CommandeSalon::Aucune);
    n.touche(13);assert(n.commandeSalon==CommandeSalon::Rejoindre);
    n.commandeSalon=CommandeSalon::Aucune;n.salon.ouvert=true;n.salon.synchronise=true;n.salon.connecte=true;
    n.appliquer(5,0);assert(n.commandeSalon==CommandeSalon::Aucune);
    n.salon.confirmation=true;n.appliquer(5,0);assert(n.commandeSalon==CommandeSalon::Pret);
    n.commandeSalon=CommandeSalon::Aucune;n.touche(27);assert(n.commandeSalon==CommandeSalon::Fermer);
    n.commandeSalon=CommandeSalon::Aucune;n.salon={};n.ouvrir(Page::Salon);n.touche(9);
    assert(n.ongletSalon==0&&n.commandeSalon==CommandeSalon::Aucune);
    n.touche(38);n.touche(13);assert(n.commandeSalon==CommandeSalon::Creer);
    n.commandeSalon=CommandeSalon::Aucune;n.salon.ouvert=true;n.salon.hote=true;n.salon.connecte=true;
    n.appliquer(5,0);assert(n.commandeSalon==CommandeSalon::Pret);
    n.commandeSalon=CommandeSalon::Aucune;n.salon.depart=true;n.touche(27);assert(n.commandeSalon==CommandeSalon::Aucune);
    n.salon.course=true;n.commencer();
    n.touche('P');n.touche('R');n.touche('M');assert(!n.pause()&&!n.depart&&n.pluie==0);
    n.touche(27);assert(n.commandeSalon==CommandeSalon::Fermer&&n.accueil());
}
static void miseAJour(){
    Navigation n;Cadre c(1920,1080);
    auto clic=[&](float x,float y){n.clic(int(std::lround(x*c.sx+c.x)),int(std::lround(y*c.sy+c.y)),1920,1080);};
    const auto zAnnonce=Navigation::annonceMaj();
    // L'annonce ne recouvre ni le compteur d'images (1354..1488, 15..52) ni les onglets (y >= 145).
    assert(zAnnonce.y>52&&zAnnonce.y+zAnnonce.h<145);
    // Sans annonce, le clic en haut à droite reste sans effet.
    clic(zAnnonce.x+zAnnonce.l*.5f,zAnnonce.y+zAnnonce.h*.5f);
    assert(n.page==Page::Accueil);
    // Touche U sur l'accueil -> page Mise à jour -> Échap ramène à l'accueil.
    n.touche('U');assert(n.page==Page::MiseAJour&&n.lignes().size()==3);
    assert(n.lignes()[0].nom=="Mise à jour"&&n.lignes()[1].nom=="Rechercher au lancement"&&n.lignes()[2].nom=="Retour");
    n.touche(13);assert(n.demandeMaj);n.demandeMaj=false;
    n.touche(40);n.touche(37);assert(!n.chercherAuLancement);
    n.touche(13);assert(n.chercherAuLancement);
    n.touche(40);n.touche(13);assert(n.page==Page::Accueil);
    // Clic sur l'annonce de l'accueil.
    n.maj.etape=maj::Etape::Disponible;n.maj.version={{0,2,15},12};n.maj.octets=42000000;
    clic(zAnnonce.x+zAnnonce.l*.5f,zAnnonce.y+zAnnonce.h*.5f);
    assert(n.page==Page::MiseAJour&&n.lignes()[0].nom=="Version 0.2.15");
    auto z0=Navigation::zone(Page::MiseAJour,0);
    clic(z0.x+z0.l*.5f,z0.y+z0.h*.5f);assert(n.demandeMaj);n.demandeMaj=false;
    auto z1=Navigation::zone(Page::MiseAJour,1);
    clic(z1.x+z1.l*.25f,z1.y+z1.h*.5f);assert(!n.chercherAuLancement);
    clic(120,900);assert(n.page==Page::Accueil);
    // Accès depuis Options › Image › Écran, y compris pendant une course en pause.
    n.lancer();n.depart=false;n.suspendre();assert(n.enPause&&n.enCourse());
    n.touche(40);n.touche(40);n.touche(13);assert(n.page==Page::Options&&n.enPause);
    n.reglages(0);
    auto vOpt=n.lignes();
    assert(vOpt.size()==9&&vOpt[8].nom=="Mise à jour"&&vOpt[8].valeur=="Ouvrir");
    const auto zOpt=Navigation::zone(Page::Options,8);assert(zOpt.y+zOpt.h<840);
    n.maj.etape=maj::Etape::Prete;
    clic(zOpt.x+zOpt.l*.5f,zOpt.y+zOpt.h*.5f);
    assert(n.page==Page::MiseAJour&&n.enPause&&n.enCourse());
    assert(n.lignes()[0].valeur==n.maj.bouton(true));
    n.touche(27);assert(n.page==Page::Options&&n.enPause&&n.enCourse()&&n.ligne==8);
    n.touche(27);assert(n.page==Page::Pause&&n.enPause&&n.enCourse());
}
int main(){
    menu(1280,720);menu(1920,1080);menu(3440,1440);menu(3420,2146);menu(1024,768);
    graphismes();demonstration();reprise();projection();classement();salonLocal();miseAJour();
    std::cout<<"Interface BITUME · navigation, partage, championnats, persistance, matières, projection, chronométrage, salon et mise à jour OK\n";
}
