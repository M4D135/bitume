#pragma once
#include "Types.hpp"
#include <simd/simd.h>

namespace bitume {
// Les deux empreintes du train arrière sont reliées entre leurs positions
// mesurées à 30 Hz. Un saut, une remise en piste ou une coupure de caméra
// ne relie jamais deux points qui ne se touchent plus.
struct Empreinte {simd_float4 a,b,d0,d1;};
struct Traces {
    std::array<Empreinte,512> gomme{};
    struct Axe {simd_float3 p={},d={};float vitesse=0;bool contact=false;};
    std::array<Axe,12> precedent{};
    int nombre=0,index=0;
    float dernier=-1;
    void noter(const Circuit& piste,const Course& c,float glisse,float eau){
        if(c.temps-dernier<1./30-1e-5)return;
        float dt=c.temps-dernier;dernier=c.temps;
        for(int i=0;i<c.participants;i++){
            const Pilote& p=c.pilotes[i];auto& r=precedent[i];
            auto f=solVoiture(piste,p);
            V q=f.p-f.a*1.02f+f.h*.012f;
            float frein=std::clamp(((r.vitesse-p.vitesse)/dt-9.f)*.043f,0.f,.67f);
            float intensite=std::max(frein,i==0?glisse:0.f);
            const float hauteur=piste.dansOuverture(p.s)?orientation(piste,p).p.y-f.p.y:p.hauteur;
            bool touche=hauteur>-.15f&&hauteur<.04f&&!p.arrive&&p.vitesse>3;
            float pas=simd_distance(q,r.p);
            if(touche&&r.contact&&intensite>.17f&&pas>.06f&&pas<4.2f&&simd_dot(f.d,r.d)>.88f){
                gomme[index]={vec(r.p,dernier),vec(q,intensite*(1.f-.71f*eau)),vec(r.d,0),vec(f.d,0)};
                index=(index+1)%int(gomme.size());
                nombre=std::min(nombre+1,int(gomme.size()));
            }
            r={q,f.d,p.vitesse,touche};
        }
    }
};
}
