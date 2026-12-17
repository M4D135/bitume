#include "Tour.hpp"
#include <iostream>

using namespace bitume;
int main(){
    @autoreleasepool {
        try{
            TourTV tv;
            Circuit piste;piste.longueur=1200;
            Course c;
            std::array<Telemetrie,12> t{};
            // Le joueur part dernier. Des intervalles irréguliers distinguent
            // l'écart de la voiture précédente de celui de la tête.
            for(int i=0;i<12;i++){
                t[i].position=i?i:12;
                t[i].pneus=i%4;
            }
            auto suivre=[&](int debut,int fin){
                for(int k=debut;k<=fin;k++){
                    c.temps=k/120.;
                    for(auto& e:t){
                        double delai=(e.position-1)*.317+(e.position==12?.211:0);
                        e.progression=47.83*(c.temps-delai)-2.;
                    }
                    tv.suivre(c,piste,t);
                }
            };
            suivre(0,0);
            auto a=tv.classement();
            verifier(a.titre=="DÉPART"&&a.n==5&&a.lignes[3].rang==11&&a.lignes[4].id==0,"Grille");
            suivre(1,10);
            verifier(tv.classement().lignes[1].intervalle=="—","Chronométrage prématuré");
            suivre(11,700);
            a=tv.classement();
            verifier(a.lignes[0].intervalle=="TÊTE"&&a.lignes[1].intervalle=="+0,317"&&
                     a.lignes[3].intervalle=="+0,317"&&a.lignes[4].intervalle=="+0,528","Boucles de passage");
            std::swap(t[0].position,t[8].position);
            t[0].pneus=2;
            t[7].stand=1;
            t[9].abandon=true;
            tv.suivre(c,piste,t);
            a=tv.classement();
            verifier(a.n==6&&a.lignes[3].intervalle=="Stand"&&a.lignes[4].id==0&&a.lignes[4].gomme==2
                   &&a.lignes[4].fleche==1&&a.lignes[5].intervalle=="Abandon","Voisins, pneus et stands");
            tv.reset();
            t[7].stand=0;t[9].abandon=false;
            std::swap(t[0].position,t[8].position);
            for(int k=0;k<=7200;k++){
                c.temps=k/120.;
                t[1].progression=c.temps*50.-1;
                t[2].progression=c.temps*25.-1;
                tv.suivre(c,piste,t);
            }
            c.pilotes[1].tour=3;
            tv.suivre(c,piste,t);
            a=tv.classement();
            verifier(a.titre=="DERNIER TOUR"&&a.lignes[1].intervalle=="+1 tour","Voiture doublée");
            t[1].tempsFinal=72.02;t[2].tempsFinal=74.133;c.temps=74.2;
            tv.suivre(c,piste,t);
            a=tv.classement();
            verifier(a.titre=="ARRIVÉE"&&a.lignes[1].intervalle=="+2,113","Temps officiel à l'arrivée");
            tv.reset();piste.ouvert=true;
            for(auto& e:t)e.tempsFinal=-1;
            suivre(0,700);
            a=tv.classement();
            verifier(a.titre=="CLASSEMENT"&&a.lignes[4].intervalle=="+0,528","Parcours ouvert");
            std::cout<<"Tour TV validée à 120 Hz, intervalles, pneus, rangs et arrivée\n";
        }catch(const std::exception& e){std::cerr<<e.what()<<'\n';return 1;}
    }
}
