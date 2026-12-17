// Simulation sans Metal. Les quatre sources du jeu sont chargées depuis
// les ressources de BITUME.app par le même contexte JSC que dans l’application.
#include "Route.hpp"
#include "route/Portiques.hpp"
#include <atomic>
#include <chrono>
#include <iostream>
#include <set>
#include <thread>
using namespace bitume;
namespace {
void exiger(bool ok,const char* raison){if(!ok)throw std::runtime_error(raison);}
void modeles(const fs::path& dossier){
    for(auto nom:{"compacte.bin","break.bin"}){
        auto v=flux<Sommet>(dossier/nom);
        exiger(v.size()==448*3,"géométrie civile incomplète");
        bool transparent=false;
        for(auto& p:v){
            if(p.a<1)transparent=true;
            exiger(!transparent||p.a<1,"ordre du vitrage");
            exiger(std::abs(p.x)<2.25&&p.y>=0&&p.y<1.53&&std::abs(p.z)<.93,"volume civil");
            exiger(std::abs(p.nx*p.nx+p.ny*p.ny+p.nz*p.nz-1)<1e-5,"normale civile");
        }
        exiger(transparent,"vitres absentes");
    }
}
void portes(const route::Fenetre& f){
    const auto& c=f.piste;
    Monde scene(c);
    auto debut=scene.sol.size(),lot=scene.lots.size();
    portiquesRoute(scene,c);
    int nb=0;
    for(const auto& pt:c.points){
        if(pt.distance<=f.origine+8||pt.distance>=f.origine+c.longueur-8||std::fmod(pt.distance,f.checkpoint)!=0)continue;
        const auto& porte=scene.lots.at(lot+nb);
        exiger(simd_length(porte.centre-axe(pt))<.001f&&porte.debut==debut&&porte.nb==612,"portique hors repère");
        for(size_t j=debut;j<debut+porte.nb;j++){
            auto& v=scene.sol.at(j);
            exiger(v.c.x==5&&simd_length(v.p.xyz-porte.centre)<porte.rayon,"matière ou enveloppe du portique");
            exiger(std::abs(simd_length(v.n.xyz)-1)<1e-5,"normale du portique");
        }
        exiger(scene.sol[debut+5*36].c.w>1&&scene.sol[debut+6*36].c.w==1,"bandeaux lumineux");
        for(int i=0;i<10;i++)
            exiger((scene.sol[debut+(7+i)*36].p.w>.9f)==(i%2!=0),"damier");
        for(int sens:{-1,1}){
            Pilote p;
            p.s=pt.distance-f.origine;p.d=sens*(pt.demiLargeur+1.75f);p.vitesse=40;
            circulation::portique(p,c,f.origine,f.checkpoint);
            exiger(sens*p.d>0&&sens*p.d+pilotage::emprise(p)<=pt.demiLargeur+1.526f&&p.vitesse<40,"traversée du montant");
            p.vitesse=40;
            circulation::portique(p,c,f.origine,f.checkpoint);
            exiger(p.vitesse==40,"double choc du montant");
        }
        debut+=porte.nb;++nb;
    }
    exiger(nb>0&&scene.lots.size()==lot+nb&&debut==scene.sol.size(),"nombre de portiques");
}
// Mêmes entrées que le vertex shader herbe de Piste.metal. Comparer les
// semis réels ET le numéro de graine effectif, pas les seuls points de piste.
struct Prairie {
    std::vector<Semis> semis;
    std::vector<Lot> lots;
    V gazon,feuillage;
    int climat;
    explicit Prairie(const Circuit& c){
        Monde monde(c);
        gazon=monde.gazon;feuillage=monde.feuillage;climat=monde.climat;
        semis=std::move(monde.prairie);lots=std::move(monde.lots);
    }
    std::vector<bool> dessines(V oeil)const{
        std::vector<bool> v(semis.size());
        for(auto& l:lots)if(l.brins&&simd_distance(oeil,l.centre)<=145.f+l.rayonHerbe)
            for(size_t k=l.prairie;k<l.prairie+l.brins;k++)v.at(k)=true;
        return v;
    }
};
float alea(uint32_t x){
    x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;
    return float(x>>8u)/16777216.f;
}
struct Brin {V racine,pointe;};
Brin brin(const Semis& t,uint32_t inst,uint32_t lame){
    uint32_t j=lame+(inst+uint32_t(t.db.w))*269u;
    float z=alea(j*3),u=alea(j*3+1),r=alea(j*3+2);
    V d=t.d.xyz+u*t.db.xyz;
    V p=t.p.xyz+d*(t.p.w+z*4.3f)+u*t.a.xyz;
    float h=.058f+.197f*r;
    return {p,p+V{0,h,0}+V{.5f-u,0,.5f-z}*.42f*h};
}
struct AuditPrairie {
    size_t semis=0,proches=0,absents=0,deplaces=0,visibles=0,teintes=0;
    void comparer(const route::Fenetre& f,const Prairie& a,const route::Fenetre& g,const Prairie& b){
        const auto& c=f.piste;
        V oeil=axe(positionPiste(c,f.bascule))+V{0,.779f,0};
        auto da=a.dessines(oeil),db=b.dessines(oeil);
        // Une maille de 2 m donne trois semis sur chacune des deux rives.
        size_t delta=3*size_t(g.origine-f.origine),total=3*size_t(f.origine+c.longueur-g.origine);
        if(!simd_all(a.gazon==b.gazon)||!simd_all(a.feuillage==b.feuillage)||a.climat!=b.climat)++teintes;
        if(a.semis.size()!=3*size_t(c.longueur)||b.semis.size()!=3*size_t(g.piste.longueur)){
            std::cout<<"Semis manquants "<<f.origine<<" m "<<f.troncons.front().theme<<" → "<<g.troncons.front().theme<<"\n";
            absents+=total;return;
        }
        size_t anciens=deplaces,vu=visibles;
        for(size_t j=0;j<total;j++){
            size_t i=j+delta;
            const Semis& u=a.semis.at(i);const Semis& v=b.semis.at(j);
            ++semis;
            // Une racine et sa pointe sont uniques à géométrie et graine
            // identiques. La largeur ne dépend plus que de la distance à l’œil.
            bool change=i+uint32_t(u.db.w)!=j+uint32_t(v.db.w)||!simd_all(u.p==v.p)||
                        !simd_all(u.d==v.d)||!simd_all(u.a==v.a)||!simd_all(u.db.xyz==v.db.xyz);
            for(unsigned k=0;k<234;k++){
                const auto x=brin(u,i,k),y=brin(v,j,k);
                bool bouge=change||!simd_all(x.racine==y.racine)||!simd_all(x.pointe==y.pointe);
                if(bouge)++deplaces;
                if(std::min(simd_distance(x.racine,oeil),simd_distance(y.racine,oeil))<=145){
                    ++proches;
                    if(!da[i]||!db[j])++absents;
                    if(bouge)++visibles;
                }
            }
        }
        std::cout<<"Raccord "<<g.origine<<" m "<<f.troncons.front().theme<<" → "<<g.troncons.front().theme<<", semis "<<total
                 <<", brins modifiés "<<deplaces-anciens<<" dont "<<visibles-vu<<" à 145 m\n";
    }
    void bilan()const{
        std::cout<<"Prairie "<<semis<<" semis communs, "<<semis*234<<" brins dont "<<proches
                 <<" à 145 m, "<<absents<<" absents, "<<deplaces<<" modifiés dont "<<visibles
                 <<" à 145 m, "<<teintes<<" changements de palette.\n";
        exiger(proches>0&&!deplaces&&!absents&&!teintes,"discontinuité de prairie");
    }
};
void raccords(const fs::path& dossier){
    route::Generateur generateur(dossier);
    auto avant=generateur.construire(@[@1]);
    exiger(avant.origine==0&&avant.piste.longueur==4228&&avant.checkpoint==1500,"origine ou premier tronçon");
    portes(avant);
    Prairie herbe(avant.piste);
    AuditPrairie audit;
    size_t communs=0;
    for(int i=0;i<10;i++){
        @autoreleasepool {
            auto apres=generateur.construire(@[]);
            if(i==0)portes(apres);
            exiger(apres.origine>avant.origine&&apres.piste.points.size()<=10000,"fenêtre non bornée");
            const int saut=int((apres.origine-avant.origine)/2);
            exiger(saut>0&&saut<int(avant.piste.points.size()),"origine hors fenêtre");
            for(size_t j=size_t(saut);j<avant.piste.points.size();j++){
                const auto& a=avant.piste.points[j];const auto& b=apres.piste.points.at(j-saut);
                exiger(a.x==b.x&&a.y==b.y&&a.z==b.z&&a.distance==b.distance,"discontinuité au raccord");
                ++communs;
            }
            Prairie suite(apres.piste);
            audit.comparer(avant,herbe,apres,suite);
            herbe=std::move(suite);
            avant=std::move(apres);
        }
    }
    audit.bilan();
    std::cout<<communs<<" échantillons communs identiques sur 10 bascules, origine "<<avant.origine<<" m\n";
}
void conduite(const fs::path& dossier){
    Course co;
    std::atomic<int> prepares=0;
    int poses=0;
    const auto principal=std::this_thread::get_id();
    RouteSansFin r;
    r.charger(dossier);
    r.preparer=[&](const Circuit& c){
        exiger(std::this_thread::get_id()!=principal&&c.id=="sans-fin","préparation dans le fil du jeu");
        ++prepares;
        return [&](){exiger(std::this_thread::get_id()==principal,"pose en arrière-plan");++poses;};
    };
    r.demarrer(co);
    exiger(r.lancement==220&&r.restant==60&&r.prochain==1500&&r.biome()=="Plage","départ lancé");
    double avant=r.distance;
    std::set<std::string> reliefs;
    std::set<int> modeles;
    int bascules=0;
    float vmax=0;
    for(int k=0;k<120*600&&!co.fini&&r.distance<18000;k++){
        if(r.pas(co,r.automatique(co,0),0))++bascules;
        const auto& p=co.pilotes[0];
        exiger(r.distance>=avant&&r.distance-avant<1.2,"saut du compteur absolu");
        avant=r.distance;
        exiger(r.checkpoints==int(avant/1500)&&r.prochain==1500.*(1+r.checkpoints),"checkpoint manqué ou doublé");
        exiger(std::abs(r.restant+co.temps-60-35*r.checkpoints)<.01,"prime ou décompte");
        if(r.lancement>0){exiger(co.temps==0,"temps de départ compté");vmax=std::max(vmax,p.vitesse);}
        exiger(co.participants>=1&&co.participants<=12&&p.civil==0,"participants");
        for(int i=1;i<co.participants;++i){
            auto& v=co.pilotes[i];
            if(v.arrive)continue;
            exiger(v.s>0&&v.s<r.piste().longueur&&v.vitesse>=14&&v.vitesse<=20,"trafic hors piste");
            exiger((v.lacet>3)==(v.d<0),"circulation à contresens sur la mauvaise voie");
            modeles.insert(v.civil);
        }
        reliefs.insert(r.biome());
    }
    std::cout<<"Course "<<r.score()<<" m, "<<r.checkpoints<<" portes, "<<bascules<<" bascules, "<<co.temps
             <<" s, lancement "<<vmax*3.6<<" km/h, "<<r.restant<<" s restantes"<<std::endl;
    exiger(bascules>=4&&poses==bascules&&prepares>=poses,"bascule de décor manquante");
    exiger(reliefs.size()==4&&modeles==std::set<int>{1,2},"biomes ou véhicules absents");
    exiger(vmax>26&&vmax<28.5&&r.checkpoints==12,"limiteur ou distance");
    // Maintenir le frein jusqu'à la fin, puis vérifier le gel du score.
    for(int i=0;i<120*600&&!co.fini;i++)r.pas(co,{0,1,0},0);
    exiger(co.fini&&r.restant==0,"fin du temps");
    const auto score=r.score();const double t=co.temps;
    r.pas(co,{1,0,0},0);
    exiger(r.score()==score&&co.temps==t,"course après élimination");
    r.arreter();
    const int precedent=poses;
    r.demarrer(co,2);
    exiger(!co.fini&&!r.checkpoints&&r.restant==60&&r.origine()==0,"état conservé au redémarrage");
    r.arreter();
    exiger(poses==precedent,"ancienne scène installée après sortie de séance");
    depart(co,Circuit{});
    for(auto& pilote:co.pilotes)exiger(!pilote.civil,"trafic conservé en course classique");
}
}
int main(int argc,char** argv){
    @autoreleasepool {
        try{
            bool herbe=argc==3&&std::string(argv[2])=="--herbe";
            exiger(argc==2||herbe,"test-route DOSSIER_RESSOURCES [--herbe]");
            raccords(argv[1]);
            if(!herbe){modeles(argv[1]);conduite(argv[1]);}
            std::cout<<"Route sans fin validée.\n";return 0;
        }catch(const std::exception& e){std::cerr<<"Échec de la Route sans fin, "<<e.what()<<"\n";return 1;}
    }
}
