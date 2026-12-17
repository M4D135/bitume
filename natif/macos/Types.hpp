#pragma once
#include <array>
#include <utility>
#include <cstdint>
#include <string>
#include <vector>

namespace bitume {
struct Point {
    float x,y,z,demiLargeur, droitX,droitY,droitZ, distance;
};
struct Sommet {
    float x,y,z,nx,ny,nz,r,g,b,a,matiere,groupe;
};
static_assert(sizeof(Point)==32 && sizeof(Sommet)==48);
struct Circuit {
    std::string id, nom, biome;
    float longueur=0;
    bool ouvert=false;
    std::vector<Point> points;
    std::vector<std::pair<float,std::string>> paysages;
    std::vector<std::array<float,2>> consignes;
};
struct Commandes {
    float gaz=0, frein=0, direction=0; // 0..1, 0..1, -1 gauche à +1 droite
};
struct Pilote {
    float s=0, d=0, lacet=0, vitesse=0, volant=0, regime=0, rotation=0, braquage=0;
    // s distance sur le tracé (m), d décalage à droite (m), lacet (rad >0 à droite),
    // vitesse m/s, volant [-1,+1], régime tr/min, rotation roues en rad.
    int tour=1, rapport=1;
    float coupure=0;
    // Au-dessus de la piste (m sur Y monde), vitesse verticale (m/s),
    // attitude relative au ruban en radians (+nez levé, +droite abaissée).
    float hauteur=0, vertical=0, tangage=0, roulis=0;
    bool arrive=false;
    int gomme=-1;
    int civil=0; // 0 monoplace, 1 compacte, 2 break
};
struct Course {
    std::array<Pilote,12> pilotes; // [0] joueur
    int participants=12; // Seuls les premiers emplacements sont engagés, le joueur seul en chrono.
    int position=12, tours=3;
    double temps=0, tempsTour=0, meilleur=0;
    bool fini=false;
};
} // namespace bitume
