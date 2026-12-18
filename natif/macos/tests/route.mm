// Simulation CPU. Les deux contextes JSC et les ressources sont ceux du jeu.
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
        debut+=porte.nb;++nb;
    }
    exiger(nb>0&&scene.lots.size()==lot+nb+4*c.stations.size(),"nombre de portiques ou de stations");
    size_t physiques=nb*7*36;
    for(size_t i=lot+nb;i<scene.lots.size();i++){
        const auto& l=scene.lots[i];
        constexpr size_t boites[]={1,1,7,0};
        exiger(l.debut==debut&&l.solides<=l.nb&&l.solides==boites[(i-lot-nb)%4]*36,"lot de station incomplet");
        physiques+=l.solides;
        debut+=l.nb;
    }
    exiger(debut==scene.sol.size(),"sommets de station hors lot");
    route::Profil profil;
    profil.extraire(scene);
    exiger(profil.faces[4].size()==physiques*3,"poteau absent ou damier en relief dans PhysX");
    for(int i=0;i<4;i++)exiger(!profil.faces[i].empty(),"famille de triangles absente de PhysX");
    const auto& piste=profil.faces[0];
    exiger(piste.size()>=(c.points.size()-1)*6*3,"chaussée de collision tronquée");
    for(size_t i=0;i<piste.size();i+=9){
        auto point=[&](size_t k){return V{piste[k],piste[k+1],piste[k+2]};};
        auto n=simd_cross(point(i+3)-point(i),point(i+6)-point(i));
        exiger(n.y>0,"face de chaussée retournée");
    }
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
// Tenir une trajectoire avec le volant du joueur. Aucun déplacement de
// la caisse par le test, y compris au moment d'entrer dans le garage.
float braquer(const Circuit& piste,const Pilote& p,float regard,float cible){
    const auto a=positionPiste(piste,p.s),b=positionPiste(piste,p.s+regard);
    const float k=pilotage::courbure(a,b,regard)+2*(cible-p.d-regard*p.lacet)/(regard*regard);
    return std::clamp(k/pilotage::butee(p.vitesse,0),-1.f,1.f);
}
void plein(RouteSansFin& r,Physique& physique,Course& co,int graine,int cote){
    r.demarrer(co,graine);
    const auto& p=co.pilotes[0];
    const auto& e=physique.etats[0];
    const StationRoute st=r.piste().stations.at(0);
    exiger(st.cote==cote&&r.coteStation==cote&&r.boxSuivant>=r.distanceBox+1799,"station ou alerte essence absente");
    double avant=0,duree=0;
    exiger(physique.stands&&physique.demanderPneus(1),"demande de pneus route");
    int phase=0;
    for(int k=0;k<120*70&&!co.fini;k++){
        if(p.s<st.debut-275){r.pas(co,{},0,true);continue;}
        const float x=p.s-st.debut,v=p.vitesse,regard=8+.24f*v,loin=x+regard;
        const float cible=st.cote*(4.4f*StationRoute::transition((loin+35)/35)+
            5.4f*StationRoute::transition(loin/35)+6.4f*StationRoute::transition((loin-58)/32)-
            6.4f*StationRoute::transition((loin-110)/30)-8.8f*StationRoute::transition((loin-175)/32));
        exiger(std::abs(r.station+x)<.01&&std::abs(r.distanceBox+p.s-st.sBox)<.01&&
               std::abs(r.ecartBox+p.d-st.dBox)<.01,"distance de station ou de garage incohérente");
        const float vise=std::max(9.f,std::sqrt(17.f*std::max(0.f,-x-30)));
        Commandes cmd{pilotage::limite((vise-v)*.5f+.18f),pilotage::limite((v-vise)*.5f),braquer(r.piste(),p,regard,cible)};
        if(x>96&&x<104&&phase!=3)cmd={0,.6f,0};
        r.pas(co,cmd,0);
        if(phase==e.stand)continue;
        exiger(e.stand==(phase+1)%4,"entrée, service ou sortie de station interrompus");
        phase=e.stand;
        if(phase==2){
            avant=r.restant;
            exiger(std::abs(r.distanceBox)<=2.35&&std::abs(r.ecartBox)<=1.15&&
                   e.essence<71&&!physique.demanderPneus(2),"box, consommation ou verrouillage des pneus");
        }else if(phase==3){
            duree=avant-r.restant;
            exiger(std::abs(duree-12)<.02&&e.essence==72&&e.pneus==1&&e.usure<.01,
                   "durée, essence ou pneus après service");
        }else if(!phase){
            exiger(!r.chocsRail&&!r.chocsCivil&&r.cause.empty()&&x>175,"sortie de voie obstruée");
            std::cout<<"Station "<<(cote>0?"droite":"gauche")<<" à "<<st.debut<<" m, pneus et plein en "<<duree<<" s.\n";
            return;
        }
    }
    exiger(false,"service incomplet");
}
void panne(RouteSansFin& r,Physique& physique,Course& co){
    r.demarrer(co,42);
    const auto& p=co.pilotes[0];
    const auto& e=physique.etats[0];
    for(int k=0;k<120*300&&!co.fini;k++){
        const float v=p.vitesse;
        Commandes cmd{pilotage::limite((43-v)*.5f+.45f),pilotage::limite((v-43)*.5f),braquer(r.piste(),p,8+.24f*v,0)};
        if(e.essence==0)cmd={0,1,0};
        r.pas(co,cmd,0);
    }
    exiger(co.fini&&r.cause=="panne"&&r.restant>0&&e.essence==0&&std::abs(p.vitesse)<.5,"panne sèche");
    std::cout<<"Panne sèche à "<<r.score()<<" m, "<<r.restant<<" s restantes.\n";
}
void conduite(const fs::path& dossier){
    Course co;
    std::atomic<int> prepares=0;
    int poses=0;
    const auto principal=std::this_thread::get_id();
    Physique physique(dossier);
    RouteSansFin r(physique);
    r.charger(dossier);
    plein(r,physique,co,42,1);
    plein(r,physique,co,1,-1);
    panne(r,physique,co);
    // Les deux rives de Monde ont des enroulements opposés. Les heurter
    // toutes les deux avec les commandes du joueur, sans injection de pose.
    for(int sens:{-1,1}){
        r.demarrer(co,1,1);
        exiger(physique.corps==1&&physique.trianglesSol>1000&&physique.pasEffectues==0,"monde PhysX absent");
        const auto initial=physique.sonPiste.numero;
        for(int k=0;k<480&&!r.chocsRail;++k)r.pas(co,{1,0,float(sens)},1);
        const auto& p=co.pilotes[0];
        const float bord=positionPiste(r.piste(),p.s).demiLargeur;
        exiger(r.chocsRail>0&&p.d*sens>bord&&p.d*sens<bord+3.3f,"contact de glissière absent ou mal placé");
        exiger(physique.sonPiste.numero>initial&&physique.sonPiste.choc>0,"choc de glissière inaudible");
        exiger(p.gomme==2&&physique.etats[0].pneus==2&&physique.etats[0].usure>0,"pneus pluie sans usure");
        double avant=r.distance;
        exiger(r.replacer(co)&&std::abs(p.d)<.1f&&std::abs(p.vitesse)<.01f&&r.distance==avant,
               "retour manuel hors chaussée ou gain de distance");
    }
    physique.manuelle=true;
    r.demarrer(co,3);
    const auto& joueur=co.pilotes[0];
    for(int k=0;k<960&&!r.chocsCivil;++k){
        if(k==480)physique.haut[0]=true;
        double ancien=r.distance;
        r.pas(co,k<120?Commandes{0,1,0}:Commandes{1,0,0},0);
        exiger(r.distance>=ancien&&r.distance-ancien<1.2,"saut du compteur absolu au changement de sens");
        if(k==119)exiger(joueur.rapport==-1&&joueur.vitesse<0&&joueur.s<10,"marche arrière indisponible");
        if(k==479)exiger(joueur.rapport==1&&joueur.vitesse>25,"première manuelle ou reprise");
        if(k==481)exiger(joueur.rapport==2&&joueur.coupure>0,"montée du rapport ignorée");
    }
    exiger(r.chocsCivil&&physique.sonPiste.choc>0,"contact physique avec le trafic absent");
    physique.manuelle=false;
    r.demarrer(co,3);
    for(int k=0;k<1200;k++)r.pas(co,{0,1,0},0);
    exiger(joueur.s>=2&&joueur.s<6&&std::abs(joueur.hauteur)<.1f&&r.distance<10.1,"chute en bout de fenêtre");
    std::cout<<"Contacts gauche/droite et civil, pneus pluie, marche arrière, boîte et replacement validés.\n";
    r.preparer=[&](Monde& monde){
        exiger(std::this_thread::get_id()!=principal&&!monde.sol.empty(),"préparation dans le fil du jeu");
        ++prepares;
        return [&](){exiger(std::this_thread::get_id()==principal,"pose en arrière-plan");++poses;};
    };
    // La graine 7 traverse tous les reliefs sans collision fatale avec
    // un civil. Les chocs sont exercés séparément ci-dessus.
    r.demarrer(co,7);
    exiger(r.lancement==220&&r.restant==60&&r.prochain==1500&&r.biome()=="Plage","départ lancé");
    double avant=r.distance;
    std::set<std::string> reliefs;
    std::set<int> modeles;
    int bascules=0;
    float vmax=0;
    for(int k=0;k<120*600&&!co.fini&&r.distance<18000;k++){
        const bool prete=r.prete;
        const Pilote initial=joueur;
        const auto& etat=physique.etats[0];
        const float usure=etat.usure;
        auto position=[](const Circuit& c,const Pilote& p){
            const auto pt=positionPiste(c,p.s);
            return axe(pt)+droite(pt)*p.d+V{0,p.hauteur,0};
        };
        const V precedent=position(r.piste(),initial);
        auto debut=std::chrono::steady_clock::now();
        if(r.pas(co,{},0,true)){
            ++bascules;
            exiger(prete,"prochaine fenêtre PhysX en retard");
            exiger(simd_distance(precedent,position(r.piste(),joueur))<1&&
                   std::abs(joueur.vitesse-initial.vitesse)<1&&std::abs(joueur.lacet-initial.lacet)<.03,
                   "discontinuité de pose ou vitesse au raccord");
            exiger(etat.appuis>0&&etat.usure>=usure&&etat.usure>0,"suspension ou usure perdue au raccord");
            for(int i=0;i<4;i++)exiger(joueur.debattement[i]==etat.suspensions[i],"Débattement perdu au raccord");
            double ms=std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-debut).count();
            std::cout<<"Raccord p65 "<<r.origine()<<" m, "<<ms<<" ms, prêt "<<prete<<" à "<<r.score()<<" m"<<std::endl;
        }
        exiger(physique.pasEffectues==uint64_t(k+1),"rupture du pas p65 à 120 Hz");
        exiger(etat.essence==72,"consommation en pilotage automatique");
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
    exiger(co.fini&&r.restant==0&&r.cause=="temps","fin du temps");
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
            bool pilote=argc==3&&std::string(argv[2])=="--conduite";
            exiger(argc==2||herbe||pilote,"test-route DOSSIER_RESSOURCES [--herbe | --conduite]");
            if(!pilote)raccords(argv[1]);
            if(!herbe){modeles(argv[1]);conduite(argv[1]);}
            std::cout<<"Route sans fin validée.\n";return 0;
        }catch(const std::exception& e){std::cerr<<"Échec de la Route sans fin, "<<e.what()<<"\n";return 1;}
    }
}
