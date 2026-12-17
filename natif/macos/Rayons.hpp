#pragma once
#include <simd/simd.h>

namespace bitume {
// Les cinq plans du champ laissent passer des sphères en dehors des
// angles. Quand une sphère franchit deux bords adjacents, tester le rayon
// commun aux deux plans. Ne jamais refuser une sphère à cheval sur le
// plan proche ni une parcelle de prairie (contrat indépendant du profil).
struct Rayons {
    V avant,droite,haut;
    float largeur,hauteur;
    explicit Rayons(const Vue& v):avant(v.axe.xyz),droite(v.droit.xyz),haut(v.haut.xyz),
        largeur((1.f+fabsf(v.decalage.x))/v.droit.w),hauteur((1.f+fabsf(v.decalage.y))/v.haut.w){}
    bool atteint(V q,float rayon)const{
        float z=simd_dot(q,avant);
        if(z<=rayon)return true;
        float x=fabsf(simd_dot(q,droite));
        if(x<=largeur*z)return true;
        float y=fabsf(simd_dot(q,haut));
        if(y<=hauteur*z)return true;
        // Si le point du rayon le plus proche reste sur les deux faces
        // extérieures, le minimum sur le cône est atteint sur cette arête.
        float t=(z+x*largeur+y*hauteur)/(1+largeur*largeur+hauteur*hauteur);
        if(x<largeur*t||y<hauteur*t)return true;
        V ecart=V{x,y,z}-V{largeur,hauteur,1}*t;
        return simd_length_squared(ecart)<=(rayon+.02f)*(rayon+.02f);
    }
};
}
