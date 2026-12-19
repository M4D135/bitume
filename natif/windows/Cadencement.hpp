#pragma once
// Temps simulé par image. Le retour de Present tremble de quelques dixièmes de
// milliseconde autour du balayage. Compter les pas de 1/120 s sur l'horloge du
// processeur donnait, environ une fois par seconde à 60 Hz, une image d'un pas
// puis une de trois : la route saute d'un demi-mètre à 250 km/h alors que
// l'écran a bien reçu une image par balayage. Comme sur le Mac, chaque image
// avance donc d'un nombre entier de durées d'affichage.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>

namespace bitume {
// Balayages par image pour la cadence choisie sur un écran de `hz`. Zéro :
// sans attente, quand 120 Hz sont demandés à un écran plus lent.
inline int balayages(int cadence,double hz){
    if(!(hz>1))hz=60;
    if(cadence>=120&&hz<110)return 0;
    return std::clamp(int(hz/cadence+.2),1,4);
}
class Cadencement {
    // Durées des dernières images. Quatre suffisent à fondre les suites 1-2 et
    // 1-1-1-2 ; davantage ferait courir ou traîner la course quand la cadence
    // change pour de bon.
    std::array<double,4> recentes{};
    int rang=0,connues=0;
    double retard=0;                // temps réel moins temps simulé
    int tardives=0;                 // images en retard depuis que celui-ci dure
    double somme=0;int images=0;    // images régulières de suite
    bool cale=true,arret=false;
    double moyenne()const{
        double s=0;
        for(int i=0;i<connues;++i)s+=recentes[size_t(i)];
        return connues?s/connues:0;
    }
    // L'écran suit : chaque image dure `duree`.
    double caler(double dt,double duree){
        retard+=dt-duree;
        // Une image manquée isolée ne se rattrape pas : le saut s'ajouterait à
        // l'arrêt. Son retard s'oublie, de moins d'un centième du temps écoulé.
        const double oubli=.008*dt;
        retard=retard>0?std::max(0.,retard-oubli):std::min(0.,retard+oubli);
        if(std::abs(retard)<.25*duree){tardives=0;return duree;}
        tardives+=dt>1.25*duree;
        // Une avance de plus de quatre images dépasse la file de l'écran.
        if(retard<=1.5*duree&&retard>=-4*duree)return duree;
        if(retard>0&&tardives==1&&dt-duree>.75*retard){    // une longue image, seule : rattrapée aussitôt
            const double k=std::floor(retard/duree);
            retard-=k*duree;return (1+k)*duree;
        }
        // Les images manquent à répétition, ou arrivent plus vite que prévu.
        // Les rattraper une à une ferait alterner deux pas et six à 30
        // images/s : suivre leur durée moyenne.
        cale=false;retard+=duree-dt;somme=0;images=0;
        return suivre(dt,duree);
    }
    // Moyenne glissante : le temps manqué se répartit sur les images suivantes,
    // sans qu'aucune avance plus que la plus longue. Le reste se rend ensuite
    // par dixième au plus.
    double suivre(double dt,double duree){
        const double m=moyenne();
        retard+=dt;
        const double avance=m+std::clamp(.05*(retard-m),-.1*m,.1*m);
        retard-=avance;
        // Une seconde entière à la cadence choisie : se recaler sur l'écran.
        if(dt<.5*duree||dt>1.5*duree){somme=0;images=0;}
        else{somme+=dt;++images;}
        if(somme>1){
            if(std::abs(somme/(images*duree)-1)<.008)reprendre();
            somme=0;images=0;
        }
        return avance;
    }
public:
    void reprendre(){*this={};}
    // Secondes à simuler pour une image affichée pendant `duree` secondes et
    // commencée `dt` secondes après la précédente. `duree` nulle : temps réel.
    double avancer(double dt,double duree){
        if(!(duree>0)){reprendre();return dt;}
        // Un écran de 59,94 ou 60,02 Hz avance de deux pas ronds par image :
        // l'écart, d'un millième, ne se sent pas, un troisième pas toutes les
        // huit secondes se verrait.
        const double pas=duree*120,rond=std::round(pas);
        if(rond>=1&&std::abs(pas-rond)<=.005*rond)duree=rond/120;
        // Un long arrêt isolé se rattrape d'un coup et ne compte pas dans la
        // suite. Deux longues images de suite sont une cadence basse.
        arret=!arret&&dt>3*std::max(duree,cale?0.:moyenne());
        if(arret)return dt;
        recentes[size_t(rang)]=dt;rang=(rang+1)%int(recentes.size());connues=std::min(connues+1,int(recentes.size()));
        return cale?caler(dt,duree):suivre(dt,duree);
    }
};
}
