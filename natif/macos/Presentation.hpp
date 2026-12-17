#pragma once
#include "Monde.hpp"
#include <cstdio>

namespace bitume {
// Les rappels CAMetalDrawable sont réordonnés sur la file principale avant bilan.
// Un horodatage nul est rapporté comme non présenté et reste dans le dénominateur.
struct Presentation {
    std::vector<double> temps;
    size_t soumises=0,terminees=0;
    explicit Presentation(size_t nombre):temps(nombre,-1.){}
    bool pleine()const{return soumises>=temps.size();}
    bool noter(size_t indice,double t){
        if(indice>=temps.size()||temps[indice]>=0)return false;
        temps[indice]=t;
        return ++terminees==temps.size();
    }
    void bilan(bool expiration)const{
        std::vector<double> horloge,ecarts;
        for(size_t i=0;i<temps.size();i++){
            if(temps[i]>0)horloge.push_back(temps[i]);
            printf("{\"image\":%zu,\"presented_time_s\":%.9f}\n",i+1,temps[i]);
        }
        std::sort(horloge.begin(),horloge.end());
        for(size_t i=1;i<horloge.size();++i)ecarts.push_back((horloge[i]-horloge[i-1])*1000.);
        std::sort(ecarts.begin(),ecarts.end());
        double duree=horloge.size()>1?horloge.back()-horloge.front():0;
        double cadence=duree>0?(horloge.size()-1)/duree:0;
        printf("{\"soumises\":%zu,\"presentees\":%zu,\"absentes\":%zu,\"expiration\":%s,\"intervalle_mediane_ms\":%.4f,\"intervalle_p95_ms\":%.4f,\"images_s\":%.3f}\n",
               soumises,horloge.size(),temps.size()-horloge.size(),expiration?"true":"false",
               ecarts.empty()?0:ecarts[ecarts.size()/2],ecarts.empty()?0:ecarts[(ecarts.size()-1)*95/100],cadence);
        fflush(stdout);
    }
};
}
