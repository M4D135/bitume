// Exercice portable de Chrono.hpp. Exécuter partage.cjs avant de compiler.
// Aucun accès aux préférences ou aux records de la session de jeu.
#include "Chrono.hpp"
#include "Lecture.hpp"
#include <chrono>
#include <stdexcept>
using namespace bitume;
namespace fs=std::filesystem;

struct Dossier {
    fs::path nom=fs::temp_directory_path()/("bitume-chrono-"+std::to_string(
        std::chrono::steady_clock::now().time_since_epoch().count()));
    Dossier(){if(!fs::create_directory(nom))throw std::runtime_error("Dossier d'essai indisponible");}
    ~Dossier(){std::error_code e;fs::remove_all(nom,e);}
};
static void verifierTest(bool ok,const char* message){if(!ok)throw std::runtime_error(message);}
int main()try{
    Dossier dossier;
    struct {float pluie=0;int niveau=1;bool chronoParti=true;} sim;
    Circuit circuit;circuit.longueur=500;circuit.id="ovale-des-forges";
    Chrono chrono;Course c;Pilote pose;
    auto depart=[&]{
        c={};c.participants=1;
        chrono.depart(c,circuit,sim,true,dossier.nom);
    };
    auto jouer=[&](int n){
        for(int i=1;i<=n;++i){
            c.temps=c.tempsTour=i/120.;
            c.pilotes[0].s=500.f*i/n;
            c.fini=i==n;
            if(c.fini)c.meilleur=c.temps;
            chrono.noter(c,sim,false);
        }
    };
    depart();jouer(1200);
    verifierTest(chrono.record.nouveau&&chrono.record.temps==10,"Premier record");
    auto trace=dossier.nom/"BITUME.p65.ovale-des-forges.sec.1.0.trace";
    verifierTest(fs::file_size(trace)==200*sizeof(Fantome::Echantillon),"Trace à 20 Hz");
    depart();c.tempsTour=2.125;
    verifierTest(chrono.chercher(c,pose)&&std::abs(pose.s-106.25f)<.01f,"Interpolation");
    jouer(1320);
    verifierTest(!chrono.record.nouveau&&chrono.record.temps==10,"Temps plus lent");
    depart();jouer(1080);
    verifierTest(chrono.record.nouveau&&chrono.record.temps==9,"Amélioration");
    sim.chronoParti=false;depart();c.tempsTour=1;
    verifierTest(!chrono.chercher(c,pose),"Avant la ligne de départ");
    sim.chronoParti=true;sim.pluie=.28f;depart();
    verifierTest(!chrono.record.temps,"Séparation du mouillé et du sec");
    chrono.noter(c,sim,true);jouer(1200);
    verifierTest(!chrono.record.actif&&!chrono.record.temps,"Exclusion du pilote automatique");
    depart();sim.pluie=0;chrono.noter(c,sim,false);sim.pluie=.28f;jouer(1200);
    verifierTest(chrono.record.meteoChangee&&!chrono.record.temps,"Météo modifiée");
    depart();jouer(1200);
    verifierTest(chrono.record.nouveau&&fs::exists(dossier.nom/"BITUME.p65.ovale-des-forges.pluie.1.1.trace"),
                 "Record pluie");
    sim.pluie=0;fs::resize_file(trace,21);depart();c.tempsTour=.04;
    verifierTest(chrono.record.temps==9&&!chrono.chercher(c,pose),"Trace corrompue");
    circuit.ouvert=true;circuit.id="marseille";sim.chronoParti=false;
    depart();jouer(960);
    verifierTest(chrono.record.nouveau&&chrono.record.temps==8,"Point à point");
    c.participants=2;chrono.depart(c,circuit,sim,true,dossier.nom);
    verifierTest(!chrono.record.actif,"Multijoueur hors chrono");
    struct Interface {
        enum class Page {Piste,Pause,Resultats};
        Page page=Page::Piste;
        bool reprise=false,lecture=false;
        struct {bool course=false;} salon;
        int mode=0,plan=0,joueurs=1;
        int plans[4]{};
        double dureeReprise=0,curseurReprise=0;
        void suspendre(){page=Page::Pause;}
        bool pause()const{return page==Page::Pause||page==Page::Resultats;}
    } ui;
    Lecture lecture;
    c={};
    for(int i=0;i<120*32;i++){
        c.temps=i/120.;
        lecture.noter(c,i<120*5?.5f:0);
    }
    verifierTest(lecture.touche(ui,'L')&&ui.reprise&&ui.lecture&&ui.pause(),"Ouverture de la reprise");
    verifierTest(lecture.course(c).temps==2&&lecture.pluie(0)==.5f,"Tampon de 30 secondes");
    lecture.avancer(ui,.5);
    verifierTest(lecture.course(c).temps==2.5,"Cadence de la reprise");
    lecture.touche(ui,39);
    verifierTest(!ui.lecture&&lecture.course(c).temps==3.5,"Avance image par image");
    lecture.touche(ui,'V');lecture.touche(ui,'V');
    verifierTest(ui.plans[0]==3,"Caméra de reprise");
    lecture.touche(ui,32);lecture.avancer(ui,40);
    verifierTest(!ui.lecture&&ui.curseurReprise==ui.dureeReprise,"Fin de la bande");
    lecture.touche(ui,27);
    verifierTest(!ui.reprise && &lecture.course(c)==&c && ui.pause(),"Retour au jeu en pause");
    ui.page=Interface::Page::Piste;ui.joueurs=3;
    verifierTest(!lecture.touche(ui,'L')&&!ui.pause(),"L réservé au troisième pilote");
    ui.joueurs=1;ui.salon.course=true;
    verifierTest(!lecture.touche(ui,'L')&&!ui.pause(),"Pas de pause en salon");
    ui.salon.course=false;lecture.effacer(ui);
    verifierTest(!lecture.touche(ui,'L'),"Pas de reprise après changement de piste");
    std::puts("Chrono, fantôme à 20 Hz, interpolation, invalidation, sauvegarde et reprise validés.");
    return 0;
}catch(const std::exception& e){std::fprintf(stderr,"%s\n",e.what());return 1;}
