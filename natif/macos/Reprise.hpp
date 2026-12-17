#pragma once
#include "Types.hpp"
#include <deque>
#include <cmath>

namespace bitume {
// Les plans et la lecture ne modifient jamais l'état vivant du simulateur.
// Le tampon contient 30 s à 60 images/s avec les douze voitures.
struct Reprise {
    struct Instant { Course course; float pluie; };
    std::deque<Instant> bande;
    bool active=false,lecture=false;
    double curseur=0;
    void effacer(){bande.clear();active=lecture=false;curseur=0;}
    void noter(const Course& c,float eau){
        if(bande.size()==1800)bande.pop_front();
        bande.push_back({c,eau});
    }
    void ouvrir(){
        if(bande.empty())return;
        curseur=0;active=lecture=true;
    }
    void avancer(double images){
        if(!active)return;
        curseur=std::clamp(curseur+images,0.,double(bande.size()-1));
        if(curseur>=bande.size()-1)lecture=false;
    }
    const Instant& instant()const{return bande.at(size_t(curseur));}
};

// Fantôme à 20 Hz. Les positions sont en mètres sur la piste, indépendantes
// de la résolution et de la fréquence de l'écran. Il ne participe ni aux
// contacts, ni au classement, ni aux projections d'ombre.
struct Fantome {
    struct Echantillon {float temps,s,d,lacet,hauteur,tangage,roulis,rotation,braquage,volant;};
    std::vector<Echantillon> trace,tour,record;
    static constexpr size_t limite=20*3600;
    void charger(NSString* cle){
        NSData* d=[NSUserDefaults.standardUserDefaults dataForKey:cle];
        if(!d.length||d.length%sizeof(Echantillon)||d.length>limite*sizeof(Echantillon))return;
        trace.resize(d.length/sizeof(Echantillon));
        [d getBytes:trace.data() length:d.length];
        float dernier=-1;
        for(auto& p:trace){
            if(!(p.temps>dernier&&p.temps<=86400&&fabs(p.s)<1e7&&fabs(p.d)<1e4&&fabs(p.hauteur)<1e4&&
               fabs(p.lacet)<1e6&&fabs(p.tangage)<1e6&&fabs(p.roulis)<1e6&&fabs(p.rotation)<1e9&&
               fabs(p.braquage)<100&&fabs(p.volant)<100)){trace.clear();return;}
            dernier=p.temps;
        }
    }
    void sauver(NSString* cle){
        if(record.empty()){[NSUserDefaults.standardUserDefaults removeObjectForKey:cle];return;}
        [NSUserDefaults.standardUserDefaults setObject:[NSData dataWithBytes:record.data()
                     length:record.size()*sizeof(Echantillon)] forKey:cle];
    }
    void noter(const Course& c,bool passage,bool meilleur){
        if(passage){
            if(meilleur)record.swap(tour);
            tour.clear();
        }
        const auto& p=c.pilotes[0];
        if(!c.fini&&tour.size()<limite&&(tour.empty()||c.tempsTour>=tour.back().temps+.049))
            tour.push_back({float(c.tempsTour),p.s,p.d,p.lacet,p.hauteur,p.tangage,p.roulis,p.rotation,p.braquage,p.volant});
    }
    bool chercher(float t,float longueur,bool ouvert,Pilote& p)const{
        auto i=std::lower_bound(trace.begin(),trace.end(),t,[](auto& a,float q){return a.temps<q;});
        if(i==trace.end()||i==trace.begin())return false;
        auto& a=*(i-1);auto& b=*i;
        const float u=(t-a.temps)/(b.temps-a.temps);
        auto interp=[&](float x,float y){return x+(y-x)*u;};
        p.s=a.s+u*(ouvert?b.s-a.s:std::remainder(b.s-a.s,longueur));
        p.hauteur=interp(a.hauteur,b.hauteur);p.d=interp(a.d,b.d);
        p.lacet=a.lacet+u*std::remainder(b.lacet-a.lacet,6.2831853f);
        p.roulis=interp(a.roulis,b.roulis);p.tangage=interp(a.tangage,b.tangage);
        p.rotation=interp(a.rotation,b.rotation);p.braquage=interp(a.braquage,b.braquage);
        p.volant=interp(a.volant,b.volant);return true;
    }
};
}
