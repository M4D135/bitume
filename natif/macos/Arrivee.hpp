#pragma once
#include "Tableau.hpp"
#include "Championnat.hpp"
#include <numeric>

namespace bitume {
// L’ordre, les passages interpolés et les tours valides viennent de la même
// trame de télémétrie que la course. Une voiture éliminée garde son meilleur tour.
template<class Telemetrie>
inline Carte tableauArrivee(id<MTLDevice> gpu,const Course& course,const Circuit& piste,
                            const std::array<Telemetrie,12>& etats,float W,float H,int joueurs=1){
    const int n=std::clamp(course.participants,1,12);
    std::array<int,12> ordre{};
    std::iota(ordre.begin(),ordre.end(),0);
    std::stable_sort(ordre.begin(),ordre.begin()+n,[&](int i,int j){
        return etats[i].position<etats[j].position;
    });
    int rapide=-1;
    for(int k=0;k<n;k++){
        int i=ordre[k];
        if(!etats[i].abandon&&etats[i].meilleur>0&&(rapide<0||etats[i].meilleur<etats[rapide].meilleur))rapide=i;
    }
    const double reference=etats[ordre[0]].tempsFinal;
    const auto nom=[&](int i){
        return i<joueurs&&joueurs>1?texte("Joueur %d",i+1):std::string(Championnat::pilote(i?i-joueurs+1:0));
    };
    float e=std::min(W/1512.f,H/950.f);
    Peintre p(gpu,e,1120,830);
    constexpr uint32_t doux=0xe6c6a5;
    p.cadre(CGRectMake(0,0,1120,830),33,0x170f0b,.93f);
    p.label(etats[0].abandon?"ABANDON":"ARRIVÉE",44,86,57,creme,true);
    p.label(piste.nom,49,133,26,ocre,true,false,640);
    if(rapide>=0){
        p.ruban(688,28,396,106,11,true,false);
        p.label("MEILLEUR TOUR",717,68,16,creme);
        p.label(nom(rapide)+"   "+tempsPrecis(etats[rapide].meilleur),716,108,25,creme,true,false,327);
    }
    p.cadre(CGRectMake(49,159,1022,2),1,ocre,.75f);
    p.label("POS.",52,199,15,doux);p.label("PILOTE",133,199,15,doux);
    p.label("TEMPS DE COURSE",430,199,15,doux);p.label("ÉCART",680,199,15,doux);
    p.label("MEILLEUR TOUR",887,199,15,doux);
    for(int k=0;k<n;k++){
        int i=ordre[k];const auto& t=etats[i];
        float y=242+41*k;
        const auto couleur=i<joueurs?ocre:creme;
        if(i<joueurs)p.cadre(CGRectMake(38,y-29,1043,38),9,0x9c4615,.43f);
        p.label(texte("%02d",k+1),52,y,21,doux,true);
        p.label(nom(i),133,y,24,couleur,i<joueurs,false,264);
        p.label(t.abandon?"Abandon":t.tempsFinal>0?tempsPrecis(t.tempsFinal):"Non arrivé",430,y,22,couleur);
        auto ecart=t.tempsFinal-reference;
        p.label(!t.abandon&&reference>0&&ecart>0?"+"+tempsPrecis(ecart):"—",680,y,21,doux);
        p.label(tempsPrecis(t.meilleur),887,y,23,i==rapide?ocre:couleur,i==rapide);
    }
    p.cadre(CGRectMake(49,729,1022,1),0,doux,.45f);
    p.label("Entrée   Rejouer",50,788,24,ocre,true);
    p.label("L   Replay",465,788,22,creme);
    p.label("Échap   Menu",896,788,22,creme);
    return p.sortie(.5f*(W-p.w),.5f*(H-p.h),W,H);
}
}
