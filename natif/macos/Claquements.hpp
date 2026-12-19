#pragma once
#include "Types.hpp"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <numbers>

namespace bitume::acoustique {
// synthEchappement de src/son.js. La banque entière est construite sur le
// fil du jeu avant l'ouverture d'AudioQueue. Seule la lecture est temps réel.
struct TimbresEchappement {
    static constexpr unsigned hz=48000;
    enum Type { Bas, Haut, Bande };
    struct Filtre {
        double b0=1,b1=0,b2=0,a0=1,a1=0,a2=0,x1=0,x2=0,y1=0,y2=0;
        Filtre()=default;
        Filtre(Type type,double f,double q){
            const double w=2*std::numbers::pi*f/hz,c=std::cos(w),alpha=std::sin(w)/(2*q);
            b0=type==Bas?(1-c)/2:type==Haut?(1+c)/2:alpha;
            b1=type==Bas?1-c:type==Haut?-(1+c):0;
            b2=type==Bande?-alpha:b0;
            a0=1+alpha;a1=-2*c;a2=1-alpha;
        }
        double appliquer(double v){
            const double y=(b0*v+b1*x1+b2*x2-a1*y1-a2*y2)/a0;
            x2=x1;x1=v;y2=y1;y1=y;
            return y;
        }
    };
    struct Tampon {
        std::array<float,8160> onde{};
        unsigned n=0;
        void crete(double cible){
            float pic=0;
            for(unsigned i=0;i<n;++i)pic=std::max(pic,std::abs(onde[i]));
            if(pic>0)for(unsigned i=0;i<n;++i)onde[i]*=cible/pic;
        }
    };
    std::array<Tampon,13> sons{};
    TimbresEchappement(){
        uint32_t graine=0x2F6B1D35u;
        auto bruit=[&]{
            graine^=graine<<13;graine^=graine>>17;graine^=graine<<5;
            return graine/2147483648.-1;
        };
        // Biquads en double et sommes arrondies dans les mêmes Float32
        // que le jeu Web, y compris entre deux composantes du même coup.
        Tampon piste;
        auto ajouter=[&](Tampon& d,double gain,Filtre f,auto enveloppe,Filtre g=Filtre{}){
            piste.n=d.n;
            for(unsigned i=0;i<d.n;++i)
                piste.onde[i]=g.appliquer(f.appliquer(bruit()))*enveloppe(double(i)/hz);
            piste.crete(1);
            for(unsigned i=0;i<d.n;++i)d.onde[i]+=gain*piste.onde[i];
        };
        auto coup=[](double t,double a,double b){return t<0?0.:(1-std::exp(-t/a))*std::exp(-t/b);};
        for(int v=0;v<4;++v){
            auto& d=sons[v];d.n=8160;
            const double second=.016+.006*v;
            auto env=[&](double a,double b){
                return [&,a,b](double t){return coup(t,a,b)+(v%2?.55*coup(t-second,a,b*.8):0);};
            };
            ajouter(d,.75,{Bas,85.+22*v,2.2},env(.0015,.045));
            ajouter(d,.30,{Bande,380.+70*((v*3)%4),3},env(.001,.022));
            ajouter(d,.40,{Haut,900,.7},[&](double t){
                return std::exp(-t/.005)+(v%2 && t>second?.6*std::exp(-(t-second)/.004):0);
            },{Bas,5200,.7});
            d.crete(.95);
        }
        for(int v=0;v<6;++v){
            auto& d=sons[4+v];d.n=3360;
            double instants[4]{};
            const int clics=2+v%3;
            for(int j=1;j<clics;++j)instants[j]=instants[j-1]+.004+.012*(bruit()*.5+.5);
            ajouter(d,.6,{Bande,1600.+450*v,1.2},[&](double t){
                double e=0;
                for(int j=0;j<clics;++j)if(t>=instants[j])e+=std::pow(.7,j)*std::exp(-(t-instants[j])/.0012);
                return e;
            });
            ajouter(d,.5,{Bas,230.+40*v,1.5},[&](double t){return coup(t,.001,.012);});
            d.crete(.9);
        }
        for(int v=0;v<3;++v){
            auto& d=sons[10+v];d.n=6240;
            ajouter(d,.85,{Bas,160.+40*v,1.8},[&](double t){return coup(t,.004,.05);});
            ajouter(d,.20,{Bande,700.+150*v,.8},[&](double t){return coup(t,.002,.02);});
            d.crete(.9);
        }
    }
    static const TimbresEchappement& banque(){static const TimbresEchappement t;return t;}
};

struct Claquement {
    uint64_t numero=0;
    unsigned timbre=0;
    float niveau=0,pan=0,coupe=0,hauteur=1;
};
inline Claquement ecouterEchappement(const Echappement& e,bool dedans,float distance=0,float pan=0){
    constexpr float niveaux[]={.42f,.24f,.30f};
    constexpr unsigned debut[]={0,4,10},nombre[]={4,6,3};
    Claquement c;
    c.numero=e.numero;
    if(!e.numero || e.genre<1 || e.genre>3 || !(distance>=0) || !std::isfinite(pan) || !std::isfinite(e.hauteur))return c;
    const int k=e.genre-1;
    const float attenuation=1+distance/14;
    const float niveau=niveaux[k]*std::clamp(e.force,0.f,1.2f)*(dedans?.7f:1/(attenuation*attenuation));
    if(!(niveau>=.004f))return c;
    c.niveau=niveau;
    c.timbre=debut[k]+unsigned(e.variante)%nombre[k];
    c.hauteur=std::clamp(e.hauteur,.8f,1.25f);
    c.pan=dedans?0:.9f*std::clamp(pan,-1.f,1.f);
    c.coupe=dedans?2600.f:std::clamp(9500.f/(1+distance/35),700.f,9500.f);
    return c;
}

class Claquements {
    struct Voix {
        const TimbresEchappement::Tampon* son=nullptr;
        TimbresEchappement::Filtre filtre;
        float gauche=0,droite=0,hauteur=1,position=0,niveau=0;
    };
    const TimbresEchappement& banque=TimbresEchappement::banque();
    std::array<Voix,6> voix{};
    std::array<uint64_t,12> lus{};
    Voix* disponible(float niveau){
        Voix* faible=nullptr;
        float reste=.7f*niveau;
        for(auto& v:voix){
            if(!v.son)return &v;
            const float energie=v.niveau*(1-v.position/v.son->n);
            if(energie<reste){reste=energie;faible=&v;}
        }
        return faible;
    }
public:
    // Les rangs changent de voiture : repartir de leurs derniers coups.
    void suivre(const std::array<Claquement,12>& sources){
        for(unsigned j=0;j<sources.size();++j)lus[j]=sources[j].numero;
    }
    void melanger(float* stereo,unsigned n,const std::array<Claquement,12>& sources,float volume){
        if(!(volume>0))voix={};
        unsigned departs=0;
        for(unsigned j=0;j<sources.size();++j){
            const auto& c=sources[j];
            if(c.numero<=lus[j])continue;
            // Une impulsion masquée ou reçue en pause est consommée aussi.
            lus[j]=c.numero;
            if(!(volume>0) || !c.niveau || departs==voix.size())continue;
            auto* v=disponible(c.niveau);
            if(!v)continue;
            const float angle=(1+c.pan)*std::numbers::pi_v<float>*.25f;
            v->son=&banque.sons[c.timbre];
            v->filtre={TimbresEchappement::Bas,c.coupe,.7};
            v->gauche=c.niveau*std::cos(angle);v->droite=c.niveau*std::sin(angle);
            v->niveau=c.niveau;v->position=0;v->hauteur=c.hauteur;
            ++departs;
        }
        for(auto& v:voix)if(v.son){
            const auto& d=*v.son;
            for(unsigned i=0;i<n && v.position<d.n;++i){
                const unsigned k=unsigned(v.position);
                const float a=d.onde[k],b=k+1<d.n?d.onde[k+1]:0;
                const float x=volume*float(v.filtre.appliquer(a+(b-a)*(v.position-k)));
                stereo[2*i]+=x*v.gauche;stereo[2*i+1]+=x*v.droite;
                v.position+=v.hauteur;
            }
            if(v.position>=d.n)v.son=nullptr;
        }
    }
};
}
