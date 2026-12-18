#pragma once
#include <string>

namespace bitume {

// Instantané du salon pour l'interface et le fil du jeu. Le module p65
// arbitre les conditions de course, les validations et le départ commun.
struct EtatSalon {
    bool ouvert=false,hote=false,connecte=false,confirmation=false,pret=false,depart=false,course=false;
    std::string code,message;
    bool synchronise=false;
    int rtt=0,reconnexion=0;
    int pilotes=0,machines=0,prets=0,joueurs=1,circuit=0,tours=3,difficulte=1,saison=2,vent=0,moment=1;
    float pluie=1;
};

} // namespace bitume
