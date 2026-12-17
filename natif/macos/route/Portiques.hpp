#pragma once
#include "Stations.hpp"

namespace bitume {
// Éléments de src/decor.js, repérés à l’abscisse absolue des portes de
// src/route-sans-fin-fenetre.js, dans chaque fenêtre qui les contient.
inline void portiquesRoute(Monde& monde,const Circuit& c){
    const float origine=c.points.front().distance;
    int numero=std::max(1,int(std::ceil((origine+10)/1500)));
    for(float s=1500.f*numero-origine;s<c.longueur-8.f;s+=1500.f){
        auto point=positionPiste(c,s);
        const auto cadre=repere(point,axe(positionPiste(c,s+1))-axe(positionPiste(c,s-1)));
        V haut={0,1,0},droit=simd_normalize(V{cadre.d.x,0,cadre.d.z}),avant=simd_cross(haut,droit);
        station::Ouvrage porte{monde,cadre.p,avant,haut,droit};
        const float largeur=point.demiLargeur;
        float gauche=largeur+1.8f,droite=largeur+1.8f;
        // Une porte de contrôle peut chevaucher une bretelle. Garder la
        // traverse au-dessus des deux voies et le poteau hors de l'atelier.
        for(const auto& st:c.stations)if(s>=st.debut&&s<=st.fin){
            float& pied=st.cote<0?gauche:droite;
            pied=st.bord(s,largeur)+1.8f;
            if(fabsf(s-st.sBox)<12.f)pied=std::max(pied,fabsf(st.dBox)+11.f);
        }
        const V ambre={.98f,.74f,.14f},anthracite={.10f,.12f,.15f};
        for(float pied:{-gauche,droite}){
            const float sol=cadre.d.y*pied-.4f;
            porte.bloc({0,(6.8f+sol)*.5f,pied},{.55f,6.8f-sol,.55f},{.16f,.19f,.23f});
            porte.bloc({0,2.6f,pied},{.66f,.42f,.66f},ambre,.4f);
        }
        float centre=(droite-gauche)*.5f,longueur=gauche+droite;
        porte.bloc({0,6.9f,centre},{.78f,1.05f,longueur+.7f},{.11f,.14f,.18f});
        porte.bloc({-.42f,6.9f,centre},{.06f,.62f,longueur+.2f},ambre,1.4f);
        porte.bloc({.42f,6.9f,centre},{.06f,.62f,longueur+.2f},{.24f,.92f,.56f},1.f);
        porte.finSolides();
        porte.a=cadre.a;porte.h=cadre.h;porte.d=cadre.d;
        float pas=(2*largeur-.8f)/10;
        for(int k=0;k<10;k++){
            float d=.4f-largeur+(k+.5f)*pas;
            porte.bloc({0,.016f,d},{.85f,.024f,pas},k%2?ambre:anthracite);
        }
        float rayon=std::max(18.f,std::max(gauche,droite)+6.f);
        monde.lots.push_back({cadre.p,rayon,porte.debut,monde.sol.size()-porte.debut,monde.arbres.size(),0,monde.prairie.size(),0,0});
        monde.lots.back().solides=porte.solides;
    }
    station::installer(monde,c);
}
}
