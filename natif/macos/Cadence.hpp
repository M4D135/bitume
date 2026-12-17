#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>

namespace bitume {
// En Auto, le contrôleur suit uniquement les images présentées. Une chute
// isolée n'engage aucun changement. Aucun effet ni pixel ne dépend de ce choix.
struct CadenceAuto {
    int ecran=0,cible=0;
    double dernier=0,depart=0,stable=0;
    int retard=0,total=0;
    unsigned serie=0;
    void regler(int hz){
        if(hz==ecran)return;
        ++serie;cible=ecran=hz;dernier=depart=stable=0;retard=total=0;
    }
    void noter(unsigned epoch,double temps){
        if(epoch!=serie||!cible||!std::isfinite(temps)||temps<=dernier)return;
        if(!dernier||temps-dernier>.25){
            depart=dernier=stable=temps;retard=total=0;return;
        }
        if((temps-dernier)*cible>1.5){++retard;stable=temps;}
        dernier=temps;++total;
        if(temps-depart<1.)return;
        int suivant=cible;
        if(retard*10>=total)suivant=std::max(30,cible>60?60:cible/2);
        else if(temps-stable>=20.)suivant=std::min(ecran,2*cible);
        if(suivant!=cible){cible=suivant;++serie;stable=temps;}
        depart=temps;retard=total=0;
    }
};
// Les rappels arrivent depuis le compositeur, parfois hors ordre. Un trou se
// retrouve dans l'intervalle de deux présentations, même si le GPU était libre.
struct CadenceEcran {
    std::array<double,360> dates{};
    size_t debut=0,taille=0;
    unsigned revision=0,serie=0,absentes=0;
    bool visible=false;
    double fps=0,p95=0,dernier=0;
    void reinitialiser(bool active){
        ++serie;++revision;visible=active;
        debut=taille=absentes=0;
        fps=p95=dernier=0;
    }
    void noter(unsigned epoch,double temps){
        if(!visible||epoch!=serie)return;
        if(!std::isfinite(temps)||temps<=0){++absentes;return;}
        dates[debut]=temps;debut=(debut+1)%dates.size();
        taille=std::min(taille+1,dates.size());
        if(taille<4||temps-dernier<.35)return;
        std::array<double,360> t;
        std::copy_n(dates.begin(),taille,t.begin());
        std::sort(t.begin(),t.begin()+taille);
        // Les deux horodatages les plus récents peuvent encore avoir un
        // prédécesseur dans la file AppKit.
        double fin=t[taille-3];
        size_t k=std::lower_bound(t.begin(),t.begin()+taille,fin-2.)-t.begin();
        size_t n=taille-3-k;
        if(!n||fin-t[k]<.30)return;
        fps=n/(fin-t[k]);
        for(size_t i=0;i<n;++i)t[i]=1000.*(t[k+i+1]-t[k+i]);
        auto rang=t.begin()+size_t(std::ceil(n*.95))-1;
        std::nth_element(t.begin(),rang,t.begin()+n);
        p95=*rang;dernier=fin;++revision;
    }
};
}
