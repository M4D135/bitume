#pragma once
#include "Cadence.hpp"
#include <cstdio>
#include <vector>

namespace bitume {
// Les rappels CAMetalDrawable sont traités sur la file principale.
// Seules les commandes soumises peuvent manquer de rappel à l'expiration.
struct Presentation {
    std::vector<double> temps;
    size_t soumises=0,terminees=0;
    size_t filePleine=0,sansDrawable=0;
    explicit Presentation(size_t nombre):temps(nombre,-1.){}
    bool arrivee=false;
    bool pleine()const{return arrivee||soumises>=temps.size();}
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
        size_t presentees,absentes,nonSoumises,sansRappel,sansPresentation;
        double mediane,p95,cadence;
    };
    Bilan mesures()const{
        std::vector<double> horloge,ecarts;
        for(size_t i=0;i<soumises;i++)if(temps[i]>0)horloge.push_back(temps[i]);
        std::sort(horloge.begin(),horloge.end());
        for(size_t i=1;i<horloge.size();++i)ecarts.push_back((horloge[i]-horloge[i-1])*1000.);
        std::sort(ecarts.begin(),ecarts.end());
        double duree=horloge.size()>1?horloge.back()-horloge.front():0;
        double cadence=duree>0?(horloge.size()-1)/duree:0;
        const auto n=horloge.size();
        return {n,soumises-n,temps.size()-soumises,soumises-terminees,terminees-n,
                medianeTriee(ecarts),ecarts.empty()?0:ecarts[rang95(ecarts.size())],cadence};
    }
    void bilan(bool expiration)const{
        const auto m=mesures();
        for(size_t i=0;i<soumises;i++)
            printf("{\"image\":%zu,\"presented_time_s\":%.9f}\n",i+1,temps[i]);
        printf("{\"demandes\":%zu,\"soumises\":%zu,\"presentees\":%zu,\"absentes\":%zu,"
               "\"non_soumises\":%zu,\"sans_rappel\":%zu,\"sans_presentation\":%zu,"
               "\"file_pleine\":%zu,\"sans_drawable\":%zu,\"expiration\":%s,\"arrivee\":%s,"
               "\"intervalle_mediane_ms\":%.4f,\"intervalle_p95_ms\":%.4f,\"images_s\":%.3f}\n",
               temps.size(),soumises,m.presentees,m.absentes,m.nonSoumises,m.sansRappel,m.sansPresentation,
               filePleine,sansDrawable,expiration?"true":"false",arrivee?"true":"false",m.mediane,m.p95,m.cadence);
        fflush(stdout);
    }
};
}
