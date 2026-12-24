// Feuilles mortes de l'automne (Feuilles.hpp), communes à macOS et à Windows.
// Sans fenêtre ni GPU : même tapis à chaque tour, envol au passage des
// voitures, retour au sol, abris, budgets, déterminisme et coût d'un pas.
#include "Feuilles.hpp"
#include <chrono>
#include <cstdio>
#include <cstdlib>

namespace {
using namespace bitume;
using Image=std::array<GrainEau,Feuilles::maxTotal>;
void exiger(bool ok,const char* quoi){
    if(!ok){std::fprintf(stderr,"Échec feuilles : %s\n",quoi);std::exit(1);}
}
// Anneau de 1 533,4 m : une longueur qui ne tombe pas juste.
Circuit anneau(bool ouvert=false){
    Circuit c;
    c.id="essai";c.ouvert=ouvert;c.longueur=1533.4f;
    const float r=c.longueur/6.2831853f;
    for(int i=0;i<766;++i){
        const float s=2.f*i,a=s/r;
        c.points.push_back({r*std::sin(a),0,r*(1.f-std::cos(a)),6.f,-std::sin(a),0,std::cos(a),s});
    }
    return c;
}
Course peloton(int n,float s,float vitesse){
    Course co;
    co.participants=n;co.temps=0.;
    for(int i=0;i<n;++i){
        auto& p=co.pilotes[size_t(i)];
        p.s=s+7.f*i;p.d=(i&1)?1.6f:-1.6f;p.vitesse=vitesse;
    }
    return co;
}
struct Essai {
    Circuit c=anneau();
    Abords abords;
    Feuilles f;
    Course co=peloton(1,300.f,0.f);
    float temps=0,eau=0,vent=2,densite=1;
    int niveau=3;
    bool bois=false;
    void avancer(int pas){
        for(int k=0;k<pas;++k){
            for(int i=0;i<co.participants;++i){
                auto& p=co.pilotes[size_t(i)];
                p.s=pilotage::ramener(c,p.s+p.vitesse*Feuilles::pas);
            }
            f.noter(c,abords,co,temps,eau,vent,niveau,densite,bois);
            temps+=Feuilles::pas;
        }
    }
    size_t voir(Image& image)const{
        const V oeil=axe(positionPiste(c,co.pilotes[0].s))+V{0,2,0};
        return f.extraire(image,f.dernier,oeil,niveau,[](V,float,float){return true;});
    }
    int volantes()const{
        int n=0;
        for(const auto& x:f.feuilles)n+=x.etat==Feuilles::Volante;
        return n;
    }
    int presentes()const{
        int n=0;
        for(const auto& x:f.feuilles)n+=x.etat!=Feuilles::Absente;
        return n;
    }
};
bool egaux(const V4& a,const V4& b){return a.x==b.x&&a.y==b.y&&a.z==b.z&&a.w==b.w;}
bool pareilles(const Image& a,const Image& b,size_t n){
    for(size_t i=0;i<n;++i)
        if(!egaux(a[i].p,b[i].p)||!egaux(a[i].axe,b[i].axe)||!egaux(a[i].forme,b[i].forme))return false;
    return true;
}
}

int main(){
    static Image a,b;
    {
        Essai e;e.densite=0;e.avancer(3);
        exiger(e.f.vide()&&!e.voir(a),"aucune feuille hors de l'automne");
        e.densite=1;e.avancer(2);
        exiger(!e.f.vide()&&e.voir(a)>300,"tapis semé dès la première image");
        e.densite=0;e.avancer(1);
        exiger(e.f.vide()&&!e.voir(a),"tapis retiré avec la saison");
    }
    for(int niveau=0;niveau<4;++niveau){
        Essai e;e.niveau=niveau;e.bois=true;e.avancer(60);
        const int n=e.presentes();
        exiger(n<=Feuilles::budget(niveau)&&n>Feuilles::budget(niveau)/2,"budget de chaque niveau");
    }
    {
        // Sans voiture lancée, rien ne bouge. Un tour plus tard, même tapis.
        Essai e;e.avancer(5);
        const size_t n=e.voir(a);
        e.avancer(40);
        exiger(e.voir(b)==n&&pareilles(a,b,n),"tapis immobile à l'arrêt");
        for(float s=300.f;s<300.f+e.c.longueur;s+=25.f){e.co.pilotes[0].s=pilotage::ramener(e.c,s);e.avancer(1);}
        e.co.pilotes[0].s=300.f;e.avancer(1);
        exiger(e.voir(b)==n&&pareilles(a,b,n),"même tapis au tour suivant");
    }
    auto passage=[](float eau){
        Essai e;e.eau=eau;e.co=peloton(3,300.f,62.f);
        int haut=0;
        for(int k=0;k<90;++k){
            e.avancer(1);haut=std::max(haut,e.volantes());
            for(const auto& x:e.f.feuilles)if(x.etat){
                exiger(std::isfinite(x.p.x+x.p.y+x.p.z+x.v.x+x.v.y+x.v.z),"positions finies");
                exiger(x.p.y>=x.sol+Feuilles::garde-1e-4f&&x.p.y<x.sol+12.f,"ni sous le sol ni dans le ciel");
            }
        }
        for(int i=0;i<3;++i)e.co.pilotes[size_t(i)].vitesse=0;
        e.avancer(330);
        exiger(!e.volantes(),"les feuilles soulevées se reposent");
        return haut;
    };
    const int sec=passage(0.f),mouille=passage(.8f);
    exiger(sec>25,"envol au passage des voitures");
    exiger(mouille*2<sec,"feuilles mouillées plus lourdes");
    {
        Essai x,y;x.bois=y.bois=true;x.co=y.co=peloton(4,900.f,55.f);
        x.avancer(200);y.avancer(200);
        const size_t n=x.voir(a);
        exiger(n&&y.voir(b)==n&&pareilles(a,b,n),"deux courses identiques, mêmes feuilles");
        exiger(x.volantes()>40,"des feuilles tombent des arbres");
        x.temps=0;x.avancer(3);
        exiger(x.voir(a)>0,"retour en arrière sans perte du tapis");
    }
    {
        Essai e;e.bois=true;e.abords.abris={{250.f,420.f,7.f,0.f}};e.co=peloton(1,330.f,0.f);e.avancer(30);
        exiger(!e.presentes(),"rien sous un tunnel");
        e.co.pilotes[0].s=pilotage::ramener(e.c,-3.f);e.avancer(2);
        exiger(e.presentes()>400,"tapis continu à la ligne de départ");
    }
    {
        // Tracé ouvert : aucune feuille avant le départ ni après l'arrivée.
        Essai e;e.c=anneau(true);e.co=peloton(1,4.f,0.f);e.avancer(3);
        for(const auto& x:e.f.feuilles)if(x.etat)exiger(x.s>=0.f&&x.s<100.f,"feuilles dans le tracé ouvert");
    }
    {
        // Route sans fin : la fenêtre suivante décale l'abscisse, pas la route.
        const auto fenetre=[](double origine){
            Circuit c;
            c.id="sans-fin";c.ouvert=true;c.longueur=2000.f;
            for(int i=0;i<=1000;++i){
                const double s=origine+2.*i;
                c.points.push_back({float(s-7000.),0,0,6.f,0,0,1,float(s)});
            }
            return c;
        };
        Essai e;e.c=fenetre(6000.);e.bois=true;e.co=peloton(3,1200.f,40.f);e.avancer(60);
        exiger(e.presentes()>1000,"feuilles loin du départ de la Route sans fin");
        static Feuilles avant;avant=e.f;
        e.c=fenetre(7000.);
        for(int i=0;i<3;++i)e.co.pilotes[size_t(i)].s-=1000.f;
        e.f.noter(e.c,e.abords,e.co,e.f.dernier,0.f,2.f,3,1.f,true);
        int ecarts=0;
        for(size_t i=0;i<e.f.feuilles.size();++i){
            const auto &x=avant.feuilles[i],&y=e.f.feuilles[i];
            ecarts+=x.etat!=y.etat||simd_distance(x.p,y.p)>.01f||(x.etat&&std::abs(x.s-1000.f-y.s)>.01f);
        }
        exiger(!ecarts,"aucune feuille ne saute au changement de fenêtre");
        // Nouvelle partie ailleurs, à la même heure : tout est semé à nouveau.
        e.c=fenetre(0.);e.f.noter(e.c,e.abords,e.co,e.f.dernier,0.f,2.f,3,1.f,true);
        const V ici=axe(positionPiste(e.c,e.co.pilotes[0].s));
        for(const auto& x:e.f.feuilles)if(x.etat)exiger(simd_distance(x.p,ici)<130.f,"tapis près de la voiture après un saut");
    }
    Essai e;e.bois=true;e.co=peloton(12,300.f,70.f);e.avancer(30);
    double cout=1e9;
    for(int serie=0;serie<5;++serie){
        const auto t=std::chrono::steady_clock::now();
        e.avancer(200);
        cout=std::min(cout,std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-t).count()/200);
    }
    exiger(cout<.6,"coût d'un pas avec douze voitures");
    std::printf("Feuilles : tapis, tours, envols (%d au sec, %d sous la pluie), chutes et abris vérifiés, %.3f ms par pas.\n",sec,mouille,cout);
}
