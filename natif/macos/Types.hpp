#pragma once
#include <array>
#include <algorithm>
#include <cmath>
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
// Stations de src/route-sans-fin.js et src/circuit.js. Abscisses en mètres
// depuis l'origine de la fenêtre, cotes latérales signées dans son repère.
struct StationRoute {
    float debut=0,fin=0,garage0=0,garage1=0,cote=0,mur0=0,mur1=0,dMur=0;
    float sBox=0,dBox=0,d=0,demi=0,dFond=0,vitesse=0;
    static float transition(float x){
        x=std::clamp(x,0.f,1.f);
        return x*x*(3-2*x);
    }
    // bandeStands de circuit.js. Le bord réel de la chaussée reste la
    // largeur minimale, même si le tronçon dépasse les 6 m nominaux.
    float bord(float s,float demiLargeur)const{
        if(s<=debut||s>=fin)return demiLargeur;
        const float acces=transition(std::min((s-debut)/(mur0-debut),(fin-s)/(fin-mur1)));
        const float aire=transition(std::min((s-garage0+18)/18,(garage1+18-s)/18));
        const float voie=cote*d+demi+.8f;
        return std::max(demiLargeur,6+acces*(voie-6+aire*(cote*dFond-voie)));
    }
};
struct Circuit {
    std::string id, nom, biome;
    float longueur=0;
    bool ouvert=false;
    std::vector<Point> points;
    std::vector<std::pair<float,std::string>> paysages;
    std::vector<std::array<float,2>> consignes;
    std::vector<StationRoute> stations{};
    // Largeur libre au-delà du bord gauche et du bord droit, en décimètres,
    // pour chaque point de l'axe. Les caméras de la démonstration s'y posent.
    std::vector<std::array<uint8_t,2>> rails{};
    // Lignes de départ et d'arrivée. Une spéciale finit avant la fin du tracé.
    float depart=0,arrivee=0;
    float envol=0,reception=0,solBas=0;
    bool dansOuverture(float s)const{return s>envol&&s<reception;}
};
// Position apparente et vitesse radiale par rapport à la caméra de démo.
struct SourceSonore {float distance=0,pan=0,radiale=0;};
struct MicroDemo {
    std::array<SourceSonore,12> sources{};
    bool fixe=false;
};
struct Commandes {
    float gaz=0, frein=0, direction=0; // 0..1, 0..1, -1 gauche à +1 droite
};
// Les quatre sorties et la dernière impulsion sonore partagent
// la même horloge de simulation, indépendante de la présentation.
struct Flamme {
    float intensite=0,longueur=0,largeur=0,teinte=0,bouffee=0,age=0,lacet=0,tangage=0;
};
struct Echappement {
    uint64_t numero=0;
    int genre=0;
    float force=0;
    std::array<Flamme,4> sorties{};
    int variante=0;
    float hauteur=1;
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
    // Décalage des moyeux en mètres le long du haut de la coque.
    // AVG, AVD, ARG, ARD. Neutre à zéro, positif en compression.
    std::array<float,4> debattement{};
    Echappement echappement{};
    bool feuStop=false;
    // Geste de changement de rapport : rapport quitté et avancement de
    // 0 à 1 sur 0,36 s. La main est sur le volant quand passage vaut 1.
    int rapportAvant=1;
    float passage=1;
    // Feu du moteur et fumée, de 0 à 1, explosions depuis le départ, puis ce
    // qu'il reste de la voiture : 0 entière, 1 épave d'un abandon, 2 explosée,
    // en attente de son retour en piste.
    float feu=0,fumee=0;
    int explosions=0,epave=0;
    // Service aux stands ou pilote éjecté (scene.js).
    float cric=0;
    uint8_t rouesDeposees=0,piloteDehors=0;
    // Une voiture arrivée ou retirée quitte l'image. Son épave y reste.
    bool absente()const{return arrive&&epave!=1;}
};
// Même règle que jeu.js : le premier relevé pose la référence sans geste,
// un rapport reçu pendant le geste change la cible sans le relancer. Le
// geste n'avance qu'avec la simulation, donc il se fige en pause et se
// rejoue à l'identique dans la relecture.
inline void suivreBoite(Pilote& p,int rapport,bool vivant) {
    constexpr float pas=(1.f/120)/.36f;
    if (vivant && p.passage<1) p.passage=std::min(1.f,p.passage+pas);
    if (rapport==p.rapport) return;
    if (vivant && p.passage>=1) {p.rapportAvant=p.rapport;p.passage=0;}
    p.rapport=rapport;
}
struct Course {
    std::array<Pilote,12> pilotes; // [0] joueur
    int participants=12; // Seuls les premiers emplacements sont engagés, le joueur seul en chrono.
    int position=12, tours=3;
    double temps=0, tempsTour=0, meilleur=0;
    bool fini=false;
    // Drapeau : 0 aucun, 1 jaune, 2 voiture de sécurité, 3 piste libre. Bleu, par
    // joueur local : 1 + place de la voiture qui lui prend un tour, 0 aucune.
    uint8_t drapeau=0;
    std::array<uint8_t,4> bleus{};
    // Un seul nombre pour les feux stop (bits 0 à 11) et les drapeaux (course.js).
    static bool motValide(double mot,int voitures){
        return mot>=0&&mot<double(1<<30)&&mot==std::trunc(mot)&&(int(mot)&4095)<(1<<voitures);
    }
    void lireDrapeaux(int mot){
        drapeau=uint8_t(mot>>12&3);
        for(int j=0;j<4;++j)bleus[size_t(j)]=uint8_t(std::min(mot>>(14+4*j)&15,participants));
    }
};
} // namespace bitume
