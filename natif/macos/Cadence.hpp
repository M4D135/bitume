#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>

namespace bitume {
// Indice à partir de zéro du rang supérieur de 95 % des observations.
// n - n/20 vaut exactement ceil(0,95 n), même pour les petites séries.
inline constexpr size_t rang95(size_t n){return n?n-1-n/20:0;}
template<class Serie> double medianeTriee(const Serie& t){
    const auto n=t.size();
    return n ? .5*(t[(n-1)/2]+t[n/2]) : 0.;
}
// Garder la même échéance absolue lorsque la physique recouvre la fin
// des commandes précédentes. Un rappel tardif peut utiliser un créneau
// déjà libre, sans attendre davantage ni emprunter une troisième toile.
inline double echeanceFile(double debut,double cible,long hz){
    if(hz<1||!std::isfinite(cible)||cible<=debut)return debut;
    return std::min(cible,debut+.75/hz);
}
// Course en ligne : l'horloge commune dit combien de pas de 1/120 s sont dus,
// l'écran combien tiennent dans une image. Obéir à la seule horloge donnait,
// plus d'une fois par seconde à 60 Hz, une image d'un pas puis une de trois.
// Suivre l'écran et se recaler d'un pas par image. Au-delà de quatre pas
// d'écart, et avant le premier pas de la course, l'horloge commune décide.
// `dus` négatif : la machine est en avance, l'image attend au lieu d'avancer.
inline int pasCommuns(int ecran,int dus,bool partie){
    const int ecart=dus-ecran;
    if(std::abs(ecart)>4||(dus<=0&&!partie))return std::max(0,dus);
    return std::abs(ecart)>1?std::max(0,ecran+(ecart>0?1:-1)):ecran;
}
// À 75, 90, 100, 144 ou 165 Hz, une image ne dure pas un nombre entier de pas :
// elle en reçoit un, puis deux. Avancer la seule pose affichée des `du`
// secondes encore dues rend l'avance régulière. La simulation n'en sait rien.
template<class Course> void prolonger(Course& course,float longueur,bool ouvert,double du){
    if(!(du>1e-6)||course.fini||!(longueur>0))return;
    const float t=float(du);
    course.temps+=du;course.tempsTour+=du;
    for(int i=0;i<course.participants;++i){
        auto& p=course.pilotes[size_t(i)];
        if(p.arrive)continue;
        p.s+=p.vitesse*t*std::cos(p.lacet);p.rotation+=p.vitesse*t/.345f;
        p.s=ouvert?std::min(p.s,longueur-1):std::fmod(p.s+longueur,longueur);
    }
}
// En Auto, le contrôleur suit uniquement les images présentées. Une chute
// isolée n'engage aucun changement. Aucun effet ni pixel ne dépend de ce choix.
struct CadenceAuto {
    int ecran=0,cible=0;
    double dernier=0,depart=0,stable=0;
    int retard=0,total=0;
    unsigned serie=0;
    std::array<double,3> dates{};
    size_t taille=0;
    void commencer(int hz){
        ++serie;cible=hz;dernier=depart=stable=0;retard=total=0;taille=0;
    }
    void regler(int hz){
        if(hz==ecran)return;
        ecran=hz;commencer(hz);
    }
    void noter(unsigned epoch,double temps){
        if(epoch!=serie||!cible||!std::isfinite(temps)||temps<=dernier)return;
        // Comme le compteur, garder les deux dates les plus récentes en
        // attente. Un rappel tardif peut encore se glisser avant elles.
        for(size_t i=0;i<taille;++i)if(temps==dates[i])return;
        dates[taille++]=temps;
        for(size_t i=taille-1;i&&dates[i]<dates[i-1];--i)std::swap(dates[i],dates[i-1]);
        if(taille<dates.size())return;
        temps=dates[0];dates[0]=dates[1];dates[1]=dates[2];--taille;
        if(!dernier||temps-dernier>.25){
            depart=dernier=stable=temps;retard=total=0;return;
        }
        if((temps-dernier)*cible>1.5){++retard;stable=temps;}
        dernier=temps;++total;
        if(temps-depart<1.)return;
        int suivant=cible;
        if(retard*10>=total)suivant=std::max(30,cible>60?60:cible/2);
        else if(temps-stable>=20.)suivant=std::min(ecran,2*cible);
        if(suivant!=cible){commencer(suivant);return;}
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
        auto rang=t.begin()+rang95(n);
        std::nth_element(t.begin(),rang,t.begin()+n);
        p95=*rang;dernier=fin;++revision;
    }
};
}
