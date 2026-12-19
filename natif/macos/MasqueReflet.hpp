#pragma once
#include "Etalement.hpp"
#include <algorithm>
#include <array>
#include <cmath>
// Part du reflet que personne ne lit, commune à Metal et Direct3D.
// Dans l'habitacle, la coque et les pneus avant du joueur cachent un bon tiers
// de la chaussée. La passe du reflet y dessinait pourtant les arbres, les murs
// et le ciel. Ces polygones sont inscrits dans la silhouette opaque de
// cockpit.bin, puis rentrés de l'étendue d'une lecture de filmEau() : aucun
// pixel affiché ne change. tests/reflet.mm vérifie les deux.
namespace bitume {
struct MasqueReflet {
    struct Place {float x,y;};
    // Polygone convexe, sommets dans le sens direct.
    struct Contour {
        std::array<Place,80> points;
        size_t n=0;
        void ajouter(Place p){if(n<points.size())points[n++]=p;}
    };
    // Triangles au plan proche, devant tout le reflet.
    std::array<V4,240> sommets;
    size_t nombre=0;

    // Coque : tangentes de la caméra de l'habitacle, à 8 mm au moins du bord.
    static constexpr Place capot[]={{-.592f,-.55f},{.592f,-.55f},{.592f,-.54f},{.246f,-.22f},{.186f,-.17f},{.120f,-.13f},
                                    {.045f,-.09f},{-.045f,-.09f},{-.120f,-.13f},{-.186f,-.17f},{-.246f,-.22f},{-.592f,-.54f}};
    static constexpr Place cuve[]={{-.30f,-1.2f},{.30f,-1.2f},{.39f,-.86f},{.39f,-.36f},{-.39f,-.36f},{-.39f,-.86f}};
    // Moitié haute d'un cylindre inscrit dans le pneu avant, sous l'arrondi des
    // épaules. Un vibreur ou un virage relevé passe devant la moitié basse.
    static constexpr float rayon=.335f,demiLargeur=.13f;
    // Au-delà, on voit le jour entre la jante et le pneu extérieur.
    static constexpr float braquageMaximal=.2f;

    void vider(){nombre=0;}
    // « marge » : étendue d'une lecture, en coordonnées d'écran de -1 à 1.
    void preparer(const Vue& v,const Objet& o,Place marge){
        nombre=0;
        auto ecran=[&](float x,float y){return Place{x*v.droit.w+v.decalage.x,y*v.haut.w+v.decalage.y};};
        auto coque=[&](const Place* p,size_t n){
            Contour c;
            for(size_t i=0;i<n;++i)c.ajouter(ecran(p[i].x,p[i].y));
            poser(c,marge);
        };
        coque(capot,std::size(capot));coque(cuve,std::size(cuve));
        const float braquage=o.pilote.y;
        if(std::abs(braquage)>braquageMaximal)return;
        const float c=std::cos(braquage),s=std::sin(braquage);
        constexpr size_t pas=12;
        for(int roue=0;roue<2;++roue){
            std::array<Place,2*pas> nuage;
            bool devant=true;
            for(size_t i=0;i<nuage.size();++i){
                const float tour=3.1415927f*float(i/2)/float(pas-1);
                const float x=rayon*std::cos(tour),y=rayon*std::sin(tour),z=i%2?demiLargeur:-demiLargeur;
                // Même pivot que articuler() dans Piste.metal.
                const V p=o.p.xyz+(1.35f+x*c-z*s)*o.a.xyz+(.345f+y+o.debattement[roue])*o.h.xyz+
                          ((roue?.85f:-.85f)+z*c+x*s)*o.d.xyz-v.oeil.xyz;
                const float w=simd_dot(p,v.axe.xyz);
                devant=devant&&w>.2f;
                nuage[i]=ecran(simd_dot(p,v.droit.xyz)/w,simd_dot(p,v.haut.xyz)/w);
            }
            if(devant)poser(enveloppe(nuage),marge);
        }
    }
private:
    static float aire(Place a,Place b,Place c){return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);}
    // Projection d'un volume convexe : le contour de ses points.
    template<size_t N> static Contour enveloppe(std::array<Place,N> p){
        std::sort(p.begin(),p.end(),[](Place a,Place b){return a.x<b.x||(a.x==b.x&&a.y<b.y);});
        Contour c;
        for(int sens=0;sens<2;++sens){
            const size_t debut=c.n;
            for(size_t i=0;i<N;++i){
                const Place q=sens?p[N-1-i]:p[i];
                while(c.n>=debut+2&&aire(c.points[c.n-2],c.points[c.n-1],q)<=0)--c.n;
                c.ajouter(q);
            }
            --c.n;
        }
        return c;
    }
    // Rentrer chaque côté de l'étendue du filtre, puis trianguler en éventail.
    void poser(const Contour& c,Place marge){
        Contour reste=c;
        for(size_t i=0;i<c.n;++i){
            const Place a=c.points[i],b=c.points[(i+1)%c.n];
            const float x=a.y-b.y,y=b.x-a.x;
            const float seuil=x*a.x+y*a.y+std::abs(x)*marge.x+std::abs(y)*marge.y;
            Contour coupe;
            for(size_t k=0;k<reste.n;++k){
                const Place p=reste.points[k],q=reste.points[(k+1)%reste.n];
                const float dp=x*p.x+y*p.y-seuil,dq=x*q.x+y*q.y-seuil;
                if(dp>=0)coupe.ajouter(p);
                if((dp>=0)!=(dq>=0)){
                    const float t=dp/(dp-dq);
                    coupe.ajouter({p.x+(q.x-p.x)*t,p.y+(q.y-p.y)*t});
                }
            }
            reste=coupe;
        }
        for(size_t k=2;k<reste.n&&nombre+3<=sommets.size();++k)
            for(size_t i:{size_t(0),k-1,k})sommets[nombre++]=V4{reste.points[i].x,reste.points[i].y,1.f,1.f};
    }
};
}
