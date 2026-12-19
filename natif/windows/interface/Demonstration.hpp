#pragma once
#include "Instruments.hpp"

namespace bitume::ui {
// Habillage de la démonstration de l'accueil, celui de macos/Demo.hpp.
struct Filme {
    std::string plan,titre,detail;  // bandeau, annonce de course et sa précision
    int sujet=0;                    // voiture filmée, surlignée dans la tour
    bool tour=true;                 // sans objet sur la Route sans fin
};
inline std::string millieme(double t){
    const auto ms=std::llround(std::max(0.,t)*1000);
    return fmt("%lld:%02lld,%03lld",ms/60000,ms/1000%60,ms%1000);
}
// « Démo dans 3 s » sous l'accueil, puis l'annonce du chargement.
inline void attenteDemo(Peintre& p,const std::string& texte,int w,int h){
    const float e=std::min(w/1512.f,h/950.f);
    p.repere(Matrice::Scale(e,e)*Matrice::Translation(.5f*(w-232*e),h-62*e));
    p.cadre(0,0,232,38,11,0x100c09,.76f);p.cadre(0,8,4,22,2,ocre);
    p.label(texte,20,25,16,creme,false,200);
}
inline void demonstration(Peintre& p,Ecarts& ecarts,const Navigation& n,const Circuit& c,const Course& course,
                          const Filme& f,int w,int h){
    const float e=std::min(w/1512.f,h/950.f),l=w/e,b=h/e;
    const auto ecran=Matrice::Scale(e,e);
    p.repere(ecran);
    if(f.tour){
        ecarts.suivre(course,c,n.infos);
        classement(p,n,course,ecarts,f.sujet);
    }
    p.local(.5f*(l-760),b-88);
    p.cadre(0,0,760,64,14,0x100c09,.8f);p.cadre(12,13,92,38,6,ocre);
    p.label("DÉMO",26,40,22,0x100c09,false,66);
    p.label(f.plan,122,29,18,creme,false,622);
    p.label("Appuyez sur une touche pour revenir à l’accueil",122,51,14,creme,true,622,false,false);
    if(!f.titre.empty()){
        const float haut=f.detail.empty()?62.f:94.f;
        p.repere(ecran);p.local(.5f*(l-460),150);
        p.cadre(0,0,460,haut,14,fond,.86f);p.cadre(0,0,7,haut,3,ocre);
        p.label(f.titre,28,42,30,ocre,false,404);
        p.label(f.detail,28,76,19,creme,false,404,false,false);
    }
    feuxDepart(p,n,w,h);
}
}
