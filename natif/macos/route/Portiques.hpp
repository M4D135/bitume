#pragma once
#include "../Monde.hpp"
#include "../Pilotage.hpp"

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
        const size_t debut=monde.sol.size();
        // Faces planes, couleur linéaire et intensité des bandeaux lumineux.
        auto boite=[&](V centre,V taille,V teinte,float eclat=0.f,bool collee=false){
            V axes[3]={collee?cadre.a:avant,collee?cadre.h:haut,collee?cadre.d:droit};
            auto face=[&](V p,V a,V b,V n){
                auto sommet=[&](V pos){
                    monde.sol.push_back({vec(pos,teinte.x),vec(n,teinte.y),V4{5,teinte.z,0,eclat}});
                };
                sommet(p-a-b);sommet(p+a-b);sommet(p+a+b);
                sommet(p-a-b);sommet(p+a+b);sommet(p-a+b);
            };
            for(int i=0;i<3;i++){
                int j=(i+1)%3,k=(i+2)%3;
                for(float sens:{-1.f,1.f}){
                    const V n=axes[i]*sens;
                    face(centre+n*(taille[i]*.5f),axes[j]*(taille[j]*.5f),axes[k]*(taille[k]*.5f*sens),n);
                }
            }
        };
        const float largeur=point.demiLargeur,pied=largeur+1.8f;
        const V ambre={.98f,.74f,.14f},anthracite={.10f,.12f,.15f};
        for(float signe:{-1.f,1.f}){
            const V base=cadre.p+droit*(pied*signe);
            const float sol=cadre.d.y*(pied*signe)-.4f;
            boite(base+haut*((6.8f+sol)*.5f),V{.55f,6.8f-sol,.55f},V{.16f,.19f,.23f});
            boite(base+haut*2.6f,V{.66f,.42f,.66f},ambre,.4f);
        }
        const V centre=cadre.p+haut*6.9f;
        boite(centre,V{.78f,1.05f,2*pied+.7f},V{.11f,.14f,.18f});
        boite(centre-avant*.42f,V{.06f,.62f,2*pied+.2f},ambre,1.4f);
        boite(centre+avant*.42f,V{.06f,.62f,2*pied+.2f},V{.24f,.92f,.56f},1.f);
        float pas=(2*largeur-.8f)/10;
        for(int k=0;k<10;k++){
            float d=.4f-largeur+(k+.5f)*pas;
            boite(cadre.p+cadre.d*d+cadre.h*.016f,V{.85f,.024f,pas},k%2?ambre:anthracite,0,true);
        }
        monde.lots.push_back({cadre.p,18,debut,monde.sol.size()-debut,monde.arbres.size(),0,monde.prairie.size(),0,0});
    }
}
}
