// Suivi du passage de rapport, commun à macOS et à Windows. Sans fenêtre,
// GPU ni simulation : seul l'état du pilote de Types.hpp est exercé.
#include "Types.hpp"
#include <cmath>
#include <cstdio>
#include <cstdlib>

namespace {
using namespace bitume;
void verifier(bool ok,const char* quoi) {
    if (!ok) {std::fprintf(stderr,"Échec : %s\n",quoi);std::exit(1);}
}
// Un pas de simulation de 1/120 s avec le rapport annoncé par la trame.
void pas(Pilote& p,int rapport,int n=1) {for (int i=0;i<n;i++) suivreBoite(p,rapport,true);}
}

int main() {
    // Premier relevé : la référence est posée sans geste, comme jeu.js.
    Pilote p;
    suivreBoite(p,3,false);
    verifier(p.rapport==3 && p.passage==1,"le départ ne déclenche aucun geste");
    pas(p,3,240);
    verifier(p.passage==1 && p.rapportAvant==1,"rapport constant sans geste");

    // Montée de rapport : le geste part de zéro et dure 0,36 s.
    pas(p,4);
    verifier(p.rapport==4 && p.rapportAvant==3 && p.passage==0,"déclenchement à la montée");
    pas(p,4,21);
    verifier(std::abs(p.passage-21/43.2f)<1e-4f,"avancement au pas de simulation");

    // Second changement pendant le geste : la cible change, sans relance.
    const float avant=p.passage;
    pas(p,5);
    verifier(p.rapport==5 && p.rapportAvant==3 && p.passage>avant,"pas de relance pendant le geste");

    // Pause, replacement, classement : aucun pas réel, le geste est figé.
    const float fige=p.passage;
    suivreBoite(p,5,false);
    verifier(p.passage==fige,"geste figé sans pas de simulation");
    suivreBoite(p,2,false);
    verifier(p.rapport==2 && p.passage==fige && p.rapportAvant==3,"replacement sans geste");

    // Fin du geste au bout de 44 pas, puis nouveau départ possible.
    pas(p,2,44);
    verifier(p.passage==1,"fin du geste");
    pas(p,1);
    verifier(p.rapportAvant==2 && p.passage==0,"rétrogradage après le geste");
    int duree=0;
    while (p.passage<1) {pas(p,1);++duree;}
    verifier(duree==44,"durée de 0,36 s, soit 44 pas à 120 Hz");

    // Marche arrière et point mort déclenchent le même geste.
    pas(p,-1);
    verifier(p.rapport==-1 && p.rapportAvant==1 && p.passage==0,"marche arrière");

    // L'état voyage avec le pilote : écran partagé et relecture copient Course.
    Course a;
    pas(a.pilotes[1],2);
    pas(a.pilotes[1],2,10);
    Course b=a;
    std::swap(b.pilotes[0],b.pilotes[1]);
    verifier(b.pilotes[0].passage==a.pilotes[1].passage && b.pilotes[0].rapportAvant==1 &&
             b.pilotes[1].passage==1,"état propre à chaque pilote");
    std::puts("Passage de rapport : déclenchement, durée, pause et copies vérifiés");
}
