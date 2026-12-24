#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <simd/simd.h>
#include <vector>

namespace bitume {
struct Abri {
    float debut,fin,demiLargeur,galerie;
};
struct BandeHerbe {simd_float3 a,b,c,d;};
// Quatre saisons, chacune avec les quatre pigments FERRO du quadrilatère ABCD.
using PigmentsHerbe=std::array<simd_uint4,4>;
static_assert(sizeof(PigmentsHerbe)==64);
// Pied et hauteur, puis angle, largeur relative, graine et essence.
struct Plante { simd_float4 p,d; };
// Essence de l'épicéa décoré : Piste.metal ne le montre qu'en hiver.
constexpr float sapinDeNoel=1.25f;
// Décors de fête exportés par fetes.cjs, dans l'ordre des saisons du jeu.
inline const char* suffixeFete(int saison){
    constexpr const char* noms[]={"-printemps.btd","-ete.btd","-automne.btd","-hiver.btd"};
    return noms[saison];
}
struct Abords {
    std::vector<BandeHerbe> bandes;
    std::vector<PigmentsHerbe> pigments;
    std::vector<Abri> abris;
    std::vector<float> altitudes;
    std::vector<Plante> arbres; // ceux du décor affiché, pour les postes de caméra
    std::vector<simd_float3> reserves; // x, z et rayon à laisser libres de sous-bois
    int nx=0,nz=0;
    float x0=0,z0=0,pas=0;
    bool stands(float s,float marge=0)const{
        for(auto& a:abris)if(a.galerie==2&&s>=a.debut-marge&&s<a.fin+marge)return true;
        return false;
    }
    bool couvert(float s,float marge=0)const{
        for(auto& a:abris)if(a.galerie!=2&&s>=a.debut-marge&&s<a.fin+marge)return true;
        return false;
    }
    // Facteur de lumière naturelle et d'humidité près des entrées de tunnel.
    float dehors(float s,float marge=6)const{
        float part=1;
        for(auto& a:abris){
            if(a.galerie==2)continue;
            float d=std::min(s-a.debut,a.fin-s);
            float k=std::clamp(.5f-d/(2.f*marge),0.f,1.f);
            part=std::min(part,k*k*(3.f-2.f*k));
        }
        return part;
    }
    float altitude(float x,float z)const{
        if(nx<2||nz<2)return -1e5f;
        float fx=(x-x0)/pas,fz=(z-z0)/pas;
        if(fx<0||fz<0||fx>=nx-1||fz>=nz-1)return -1e5f;
        int i=int(fx),j=int(fz);
        float u=fx-i,v=fz-j;
        const float* h=altitudes.data()+j*nx+i;
        if(std::min({h[0],h[1],h[nx],h[nx+1]})< -90000.f)return -1e5f;
        // Même diagonale alternée que solRendu du décor organique FERRO.
        if((i+j)&1)return u+v<=1?h[0]+(h[1]-h[0])*u+(h[nx]-h[0])*v
                                    :h[nx+1]+(h[nx]-h[nx+1])*(1-u)+(h[1]-h[nx+1])*(1-v);
        return u>=v?h[0]+(h[1]-h[0])*u+(h[nx+1]-h[1])*v
                   :h[0]+(h[nx+1]-h[nx])*u+(h[nx]-h[0])*v;
    }
};
}
