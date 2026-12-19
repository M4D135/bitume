#pragma once
// Étalement du reflet sur la chaussée mouillée, commun à Metal et Direct3D.
// Les valeurs suivent filmEau() de Piste.metal.
#include <algorithm>
#include <cmath>
namespace bitume {
// Niveaux réduits de l'image réfléchie.
constexpr int niveauxReflet=6;
// Portée du filtrage autour d'un point lu, en texels du reflet. filmEau()
// choisit son niveau sur la hauteur de l'image, même quand le reflet est réduit.
inline float filtreReflet(float image){
    const float texels=std::max(1.f,.8f*(.056f+.056f)/8*image);
    return 1.5f*std::exp2(std::ceil(std::log2(texels)))+4.f;
}
// Lignes à dessiner au-dessus du plus haut point mouillé. `pic` est sa hauteur
// à l'écran, `horizon` celle de l'horizon, de -1 à 1. La lecture remonte de
// 0,056 image au plus et ne dépasse pas l'horizon de plus de 0,003. S'ajoutent
// les ondulations, 1,25 × 0,5 × (0,011 + 0,006), et le filtrage. Les points
// situés sous le pic lisent jusqu'à la même ligne, avec un filtre plus large :
// compter le plus large. `hauteur` est celle du reflet, `image` celle de
// l'image affichée.
inline float margeReflet(float pic,float horizon,float hauteur,float image){
    const float monte=std::min(.056f,std::max(0.f,.5f*(horizon-pic)))+.003f;
    return (monte+.0107f)*hauteur+filtreReflet(image);
}
// Colonnes et lignes lues de part et d'autre d'un pixel mouillé. En largeur,
// les ondulations seules : 0,80 × 0,5 × (0,011 + 0,006).
inline float colonnesReflet(float largeur,float image){return .0068f*largeur+filtreReflet(image);}
inline float lignesReflet(float hauteur,float image){return (.059f+.0107f)*hauteur+filtreReflet(image);}
}
