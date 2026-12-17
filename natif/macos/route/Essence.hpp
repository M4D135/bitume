#pragma once
#include <algorithm>
#include <cmath>

namespace bitume {
// Même estimation prudente que essenceSansFin de src/jeu.js.
// Toujours en coordonnées absolues pour traverser les raccords du décor.
struct ReserveRoute {
    enum Etat { Normal,Prochaine,Insuffisant,Vide };
    Etat etat=Normal;
    double taux=.013,dernier=-1,litres=0,precedent=0,cle=-1;
    static Etat niveau(double l,double portee,double garage1,double garage2){
        return l<=0?Vide:portee<garage1?Insuffisant:portee<garage2?Prochaine:Normal;
    }
    void actualiser(double s,double l,double station,double box,double suivant){
        if(l<0||!std::isfinite(l)||!std::isfinite(s))return;
        const bool plein=l>precedent+.05;
        precedent=l;
        if(dernier<0||l>litres+.05||s<dernier){dernier=s;litres=l;}
        else if(s-dernier>=25){
            double poids=std::min(1.,(s-dernier)/600.);
            taux=std::clamp(taux+(std::clamp((litres-l)/(s-dernier),0.,.05)-taux)*poids,.004,.05);
            dernier=s;litres=l;
        }
        // Le garage commence 2,35 m avant le centre du box. Comme sur le
        // Web, limiter à 5 km la recherche de la station qui le suit.
        const double a=box-2.35,b=suivant>=5000.?5000.:suivant-2.35;
        const double portee=.88*l/taux,entree=s+station;
        auto brut=niveau(l,portee,a,b);
        if(plein||std::abs(entree-cle)>1.){
            cle=entree;etat=brut;
        }else if(brut>etat)etat=brut;
        else if(brut<etat){
            auto prudent=niveau(l,.95*portee,a,b);
            if(prudent<etat)etat=std::max(Prochaine,prudent);
        }
    }
};
}
