#pragma once
#include "Cadence.hpp"
#include <cstdio>
#include <vector>

namespace bitume {
// Les rappels CAMetalDrawable sont traités sur la file principale.
// Seules les commandes soumises peuvent manquer de rappel à l'expiration.
struct Presentation {
    struct Soumission {
        double cible;
        size_t filePleine;
    };
    std::vector<double> temps;
    std::vector<Soumission> soumissions;
    const int hz;
    size_t soumises=0,terminees=0;
    size_t filePleine=0,fileRattrapee=0,sansDrawable=0;
    explicit Presentation(size_t nombre,int frequence=60):temps(nombre,-1.),soumissions(nombre),hz(frequence){}
    bool arrivee=false;
    bool pleine()const{return arrivee||soumises>=temps.size();}
    size_t soumettre(double cible){
        // Figer ces deux valeurs avant la soumission. Le rappel peut arriver
        // plusieurs balayages plus tard, après d'autres refus de la file.
        soumissions[soumises]={std::isfinite(cible)&&cible>0?cible:0.,filePleine};
        return soumises++;
    }
    bool finirCourse(){
        arrivee=true;
        return terminees==soumises;
    }
    bool noter(size_t indice,double t){
        if(indice>=soumises||indice>=temps.size()||temps[indice]>=0)return false;
        temps[indice]=std::isfinite(t)&&t>0?t:0.;
        ++terminees;
        return pleine()&&terminees==soumises;
    }
    struct Bilan {
        size_t presentees=0,absentes=0,nonSoumises=0,sansRappel=0,sansPresentation=0;
        size_t initiales=0,internes=0,terminales=0,intervallesLongs=0,vblanksManques=0;
        double mediane=0,p95=0,cadence=0,maximum=0,duree=0;
    };
    Bilan mesures()const{
        Bilan m;
        std::vector<double> horloge,ecarts;
        // Classer les absences dans l'ordre des soumissions, même lorsque
        // les rappels arrivent dans le désordre. Sans première présentation
        // toutes les absences sont initiales. Une image non soumise ne compte pas.
        m.initiales=soumises;
        for(size_t i=0;i<soumises;i++)if(temps[i]>0){
            if(horloge.empty())m.initiales=i;
            m.terminales=soumises-i-1;
            horloge.push_back(temps[i]);
        }
        m.presentees=horloge.size();
        m.absentes=soumises-m.presentees;
        m.internes=m.absentes-m.initiales-m.terminales;
        m.nonSoumises=temps.size()-soumises;
        m.sansRappel=soumises-terminees;
        m.sansPresentation=terminees-m.presentees;
        if(m.presentees<2)return m;
        // Les intervalles viennent exclusivement des dates du compositeur.
        // Garder les attentes longues et les trous entre deux dates valides.
        std::sort(horloge.begin(),horloge.end());
        m.duree=horloge.back()-horloge.front();
        if(m.duree>0)m.cadence=(m.presentees-1)/m.duree;
        for(size_t i=1;i<horloge.size();++i){
            const double dt=horloge[i]-horloge[i-1];
            ecarts.push_back(dt*1000.);
            if(horloge[i]>horloge[i-1]+1.5/hz){
                ++m.intervallesLongs;
                // Un seul intervalle de trois périodes représente deux
                // balayages manqués estimés, indépendamment des absences.
                m.vblanksManques+=size_t(std::llround(dt*hz)-1);
            }
        }
        std::sort(ecarts.begin(),ecarts.end());
        m.mediane=medianeTriee(ecarts);
        m.p95=ecarts[rang95(ecarts.size())];
        m.maximum=ecarts.back();
        return m;
    }
    void bilan(bool expiration)const{
        const auto m=mesures();
        for(size_t i=0;i<soumises;i++)
            printf("{\"image\":%zu,\"presented_time_s\":%.9f,\"cible_affichage_s\":%.9f,\"file_pleine_cumul\":%zu}\n",
                   i+1,temps[i],soumissions[i].cible,soumissions[i].filePleine);
        printf("{\"demandes\":%zu,\"soumises\":%zu,\"presentees\":%zu,\"absentes\":%zu,"
               "\"non_soumises\":%zu,\"sans_rappel\":%zu,\"sans_presentation\":%zu,"
               "\"file_pleine\":%zu,\"file_rattrapee\":%zu,\"sans_drawable\":%zu,\"expiration\":%s,\"arrivee\":%s,"
               "\"intervalle_mediane_ms\":%.4f,\"intervalle_p95_ms\":%.4f,\"images_s\":%.3f,"
               "\"absentes_initiales\":%zu,\"absentes_internes\":%zu,\"absentes_terminales\":%zu,"
               "\"frequence_cible_hz\":%d,\"duree_presentee_s\":%.9f,\"intervalle_max_ms\":%.6f,"
               "\"intervalles_longs\":%zu,\"vblanks_manques\":%zu}\n",
               temps.size(),soumises,m.presentees,m.absentes,m.nonSoumises,m.sansRappel,m.sansPresentation,
               filePleine,fileRattrapee,sansDrawable,expiration?"true":"false",arrivee?"true":"false",m.mediane,m.p95,m.cadence,
               m.initiales,m.internes,m.terminales,hz,m.duree,m.maximum,m.intervallesLongs,m.vblanksManques);
        fflush(stdout);
    }
};
}
