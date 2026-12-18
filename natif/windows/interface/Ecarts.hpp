#pragma once
#include "Navigation.hpp"

namespace bitume::ui {
// Même boucle de chronométrage tous les ~100 m que macos/Tour.hpp.
// Deux tours sont conservés pour chaque pilote. On ne déduit jamais un écart
// en secondes d’une distance divisée par la vitesse instantanée.
struct Ecarts {
    struct Passage {int boucle=-1;double heure=0;};
    struct Auto {
        double progression=0,arrivee=-1,changement=-4;
        int rang=0,sens=0;
        bool stand=false,abandon=false;
        Passage dernier;
    };
    int nb=0,parTour=0;
    bool ouvert=false;
    double temps=-1,longueur=0,pas=1;
    std::array<Auto,12> pilotes{};
    std::array<int,12> ordre{};
    std::vector<Passage> passages;
    int index(int i,int k)const{return i*2*parTour+k%(2*parTour);}
    void suivre(const Course& c,const Circuit& piste,const std::array<EtatPilote,12>& etats){
        if(c.temps<temps||c.participants!=nb||piste.longueur!=longueur||piste.ouvert!=ouvert){
            pilotes={};ordre={};temps=-1;
            nb=std::clamp(c.participants,1,12);
            longueur=piste.longueur;ouvert=piste.ouvert;
            parTour=std::max(12,int(std::round(longueur/100.)));
            pas=longueur/parTour;
            passages.assign(2*parTour*nb,{});
        }
        for(int i=0;i<nb;++i){
            auto& v=pilotes[i];const auto& t=etats[i];
            const double a=v.progression,b=t.distance;
            if(temps>=0&&c.temps>temps&&b>a&&b-a<.25*longueur&&!t.abandon&&v.arrivee<0){
                int premiere=std::max(0,int(std::floor(a/pas))+1);
                int fin=int(std::floor(b/pas));
                for(int k=premiere;k<=fin;k++){
                    double h=temps+(c.temps-temps)*((k*pas-a)/(b-a));
                    v.dernier={k,h};passages[index(i,k)]=v.dernier;
                }
            }
            int rang=t.rang?std::clamp(t.rang,1,nb):i+1;
            if(v.rang&&rang!=v.rang&&c.temps>0){
                v.sens=rang<v.rang?1:-1;v.changement=c.temps;
            }
            v.rang=rang;ordre[rang-1]=i;
            v.progression=b;v.abandon=t.abandon;v.arrivee=t.temps;v.stand=t.stand&&!c.pilotes[i].arrive;
        }
        temps=c.temps;
    }
    static std::string secondes(double t){
        if(t<0)return "—";
        auto ms=std::llround(t*1000);
        return fmt("+%lld,%03lld",ms/1000,ms%1000);
    }
    std::string intervalle(int r)const{
        const auto& v=pilotes[ordre[r]];
        if(v.abandon)return "Abandon";
        if(v.stand)return "Stand";
        if(temps<=0)return "";
        if(!r)return "TÊTE";
        int id=ordre[r-1];
        const auto& devant=pilotes[id];
        if(v.arrivee>0&&devant.arrivee>0)return secondes(v.arrivee-devant.arrivee);
        const int k=v.dernier.boucle;
        if(k<0||devant.dernier.boucle<k)return "—";
        int retard=ouvert?0:(devant.dernier.boucle-k)/parTour;
        if(retard>0)return fmt(retard==1?"+%d tour":"+%d tours",retard);
        const auto& passage=passages[index(id,k)];
        return passage.boucle==k?secondes(v.dernier.heure-passage.heure):"—";
    }
};
}
