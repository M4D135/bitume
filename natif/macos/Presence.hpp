#pragma once
// Le joueur est-il devant le jeu ? David, 22/12/2026 : « le jeu se met en pause
// tout seul en cours de partie ». Chaque programme lancé ailleurs sur le Mac
// passe un contrôle de sécurité qui prend le clavier de 11 à 41 ms, sans que la
// fenêtre quitte le premier plan. Une perte du clavier ne compte donc que si
// elle dure ; une autre application passée devant compte tout de suite.
#include <utility>

namespace bitume {
struct Presence {
    static constexpr double delai=.35;
    bool la=false;          // le jeu écoute le joueur
    double perdu=-1;        // heure de la perte en cours, -1 sans perte
    // Le clavier s'en va, peut-être pour quelques millisecondes.
    void partir(double t){if(la&&perdu<0)perdu=t;}
    // Il revient. Vrai si la perte est restée inaperçue : des frappes ont pu
    // aller ailleurs entre-temps.
    bool revenir(){
        const bool breve=la&&perdu>=0;
        la=true;perdu=-1;
        return breve;
    }
    // Départ certain. Vrai s'il n'était pas encore constaté.
    bool quitter(){perdu=-1;return std::exchange(la,false);}
    // Vrai une seule fois, dès que la perte a duré.
    bool echue(double t){return perdu>=0&&t-perdu>=delai&&quitter();}
};
}
