#pragma once
// Ce qui gêne le pilote derrière sa visière, en vue cockpit (David, 19/12 : « neige, reflets du soleil au lever, au
// coucher, il faut que ça dérange quand même un peu »). Commun à macOS et Windows ; le dessin est dans Piste.metal.
#include <algorithm>
#include <cmath>

namespace bitume {
// Rang du voile de soleil dans la passe « visiere » : il suit les 608 gouttes ou flocons du profil le plus élevé.
inline constexpr int rangVoile=152*4;
// Gêne du soleil avant la lecture de la carte d'ombre, faite par la carte graphique. Entière au ras de l'horizon,
// réduite en plein jour, moins en été qu'aux autres saisons. Nulle la nuit, sous un tunnel, dos au soleil et réglage à
// zéro : la passe n'est alors pas dessinée.
template<class Vue> inline float eblouissement(const Vue& v){
    const float face=v.axe.x*v.soleil.x+v.axe.y*v.soleil.y+v.axe.z*v.soleil.z;
    const float bas=1.f-(v.climat.z==1.f?.15f:.72f)*std::clamp((v.climat.w-.214f)/.706f,0.f,1.f);
    return face<=.25f?0.f:v.climat.x*v.gazon.w*v.pluieOptions.x*(1.f-.85f*v.temps.w)*bas;
}
}
