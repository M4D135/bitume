#pragma once
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <numbers>
#include <vector>

namespace bitume::acoustique {
// Même pavillon, enveloppes, graines et spectre que synthKlaxons dans
// src/son.js. Le calcul en double accumule dans des tampons mono de 32 bits.
struct Pavillons {
    static constexpr unsigned hz=48000;
    using Sonnerie=std::vector<float>;
    std::array<Sonnerie,3> sons;
    static void ajouter(Sonnerie& d,double debut,double duree,double note,double niveau,uint32_t graine){
        constexpr double trompe[]={.62,.95,.72,.44,.28,.18,.12,.075,.05,.03,.018,.01};
        constexpr double mecanique[]={1,.82,.76,.54,.39,.28,.20,.14,.09,.055,.03,.018};
        constexpr double pi=std::numbers::pi,tau=2*pi;
        const bool ancien=note==0;
        const auto& spectre=ancien?mecanique:trompe;
        // À 48 kHz les douze partiels des trois avertisseurs sont audibles.
        static_assert(12*784<hz*.45);
        const double a=1-std::exp(-tau*4200/hz),b=1-std::exp(-tau*650/hz);
        const size_t fin=std::min(d.size(),size_t(std::ceil((debut+duree)*hz)));
        double phase=0,souffle=0,grave=0;
        for(size_t i=size_t(std::ceil(debut*hz));i<fin;++i){
            const double t=double(i)/hz-debut;
            graine=graine*1664525u+1013904223u;
            souffle+=a*(graine/2147483648.-1-souffle);
            grave+=b*(souffle-grave);
            const double pression=std::exp(-t/.008);
            const double f=ancien?225+110*(1-std::exp(-t/.025))*std::exp(-t/.3):note*(1-.012*pression);
            phase+=tau*f*(1+.001*grave)/hz;
            if(phase>=tau)phase-=tau;
            const double s=std::sin(phase),c=std::cos(phase);
            double sn=s,cn=c,onde=0;
            for(double amplitude:spectre){
                onde+=amplitude*sn;
                const double suivant=sn*c+cn*s;cn=cn*c-sn*s;sn=suivant;
            }
            const double contact=(.025+.14*pression)*(souffle-grave);
            const double x=std::min({1.,t/(ancien?.018:.006),(duree-t)/(ancien?.055:.022)});
            const double enveloppe=t<=0||t>=duree?0:.5-.5*std::cos(pi*x);
            d[i]+=niveau*(onde*(1+.018*grave)+contact)*enveloppe;
        }
    }
    Pavillons(){
        constexpr double durees[]={.42,.56,.96};
        for(int i=0;i<3;i++)sons[i].resize(size_t(std::ceil(durees[i]*hz)));
        ajouter(sons[0],0,.42,400,.55,0x40c11);
        ajouter(sons[0],.006,.42-.006,500,.45,0x50c11);
        ajouter(sons[1],0,.56,0,1,0xa009a);
        constexpr double mariage[][3]={{0,.115,392},{.16,.115,493.88},{.32,.19,587.33},{.56,.36,783.99}};
        uint32_t graine=0x6a71a9e;
        for(const auto& note:mariage)ajouter(sons[2],note[0],note[1],note[2],1,graine++);
        for(auto& d:sons){
            float pic=0;
            for(float x:d)pic=std::max(pic,std::abs(x));
            for(auto& x:d)x*=.85/pic;
            d.front()=d.back()=0;
        }
    }
    static const Pavillons& banque(){static const Pavillons p;return p;}
};

class Klaxons {
    // Une voix vide appartient au jeu. Une fois le timbre publié, seul le
    // fil audio en lit les paramètres et la libère à la fin de l'impulsion.
    struct Voix {
        std::atomic<int> timbre{0};
        size_t position=0;
        float gauche=0,droite=0;
    };
    static_assert(std::atomic<int>::is_always_lock_free);
    std::array<Voix,5> voix;
    const Pavillons& banque=Pavillons::banque();
public:
    bool jouer(int timbre,float niveau=1,float pan=0){
        if(timbre<1||timbre>3||!(niveau>0)||!std::isfinite(niveau)||!std::isfinite(pan))return false;
        for(auto& v:voix)if(!v.timbre.load(std::memory_order_acquire)){
            const float a=(1+std::clamp(pan,-1.f,1.f))*std::numbers::pi_v<float>*.25f;
            const float g=.32f*std::min(1.f,niveau);
            v.position=0;v.gauche=g*std::cos(a);v.droite=g*std::sin(a);
            v.timbre.store(timbre,std::memory_order_release);
            return true;
        }
        return false;
    }
    void melanger(float* stereo,unsigned n,bool actif){
        for(auto& v:voix){
            const int type=v.timbre.load(std::memory_order_acquire);
            if(!type)continue;
            const auto& d=banque.sons[type-1];
            if(actif){
                const size_t fin=std::min<size_t>(n,d.size()-v.position);
                for(size_t i=0;i<fin;++i){
                    const float x=d[v.position++];
                    stereo[2*i]+=x*v.gauche;stereo[2*i+1]+=x*v.droite;
                }
            }
            if(!actif||v.position==d.size())v.timbre.store(0,std::memory_order_release);
        }
    }
};
}
