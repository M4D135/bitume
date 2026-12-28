// La démonstration de l'accueil, sans image : vraie physique, vrais bords de
// piste, vrais terrains. Contrôle chaque plan, chaque poste et chaque cadrage.
// Usage : realisateur <ressources> [secondes par circuit] [--journal]
#include "../Decor.hpp"
#include "../Physique.hpp"
#include "../Route.hpp"
#include "../Cadence.hpp"
#include "../Realisateur.hpp"
#include <chrono>
#include <cstdio>
#include <map>
#include <set>

namespace {
using namespace bitume;
using regie::Vue;
using regie::Motif;

void passage(const Circuit& piste){
    regie::Passage plan;
    regie::Releve r;r.nombre=12;
    const float s=piste.ouvert?300.f:3.f;
    auto placer=[&](int i,float d){r.voitures[i].s=pilotage::ramener(piste,s+d);r.voitures[i].vitesse=40;};
    for(int i=0;i<12;++i)placer(i,-30-i*5);
    verifier(plan.tenir(piste,r,s,0,0),"Poste quitté avant la file");
    for(int i=0;i<11;++i){
        placer(i,110);
        verifier(plan.tenir(piste,r,s,i+1,1),"Coupe pendant le peloton");
    }
    verifier(plan.tenir(piste,r,s,18,7),"Dernier pilote oublié");
    placer(11,10);
    verifier(plan.tenir(piste,r,s,19,1),"Coupe au passage du dernier");
    placer(11,83);
    verifier(plan.tenir(piste,r,s,22,3),"Dernier moteur encore proche");
    placer(11,95);
    verifier(!plan.tenir(piste,r,s,22.5,.5),"Plan prolongé après éloignement");
    plan={};
    placer(10,-5);placer(11,-35);
    r.voitures[11].abandon=true;
    plan.tenir(piste,r,s,0,0);
    placer(10,95);
    verifier(plan.tenir(piste,r,s,3,3)&&plan.tenir(piste,r,s,5.55,2.55),"Fin du passage tronquée");
    verifier(!plan.tenir(piste,r,s,5.61,.06),"Abandon bloquant le poste");
    r.voitures[11].abandon=false;r.voitures[11].vitesse=0;
    plan={};
    plan.tenir(piste,r,s,0,0);
    verifier(plan.tenir(piste,r,s,4,4)&&!plan.tenir(piste,r,s,6,2),"Voiture arrêtée bloquant la caméra");
}
void tirages(){
    // Première suite de mulberry32(1), calculée par src/circuit.js.
    regie::Tirage t{1};
    const double attendus[]={.6270739405881613,.002735721180215478,.5274470399599522,.9810509674716741};
    for(double a:attendus)verifier(std::abs(t()-a)<1e-15,"mulberry32 différent du Web");
    for(uint32_t graine=0;graine<400;++graine){
        regie::Tournee tournee{{graine*2654435761u}};
        int avant=-1;
        for(int tour=0;tour<4;++tour){
            std::set<int> vus;
            for(int i=0;i<=regie::routeSansFin;++i){
                const int n=tournee.suivante();
                verifier(n>=0&&n<=regie::routeSansFin&&n!=avant,"Circuit hors liste ou répété");
                avant=n;vus.insert(n);
            }
            verifier(vus.size()==size_t(regie::routeSansFin+1),"Circuit oublié dans la tournée");
        }
    }
    regie::Attente a;
    verifier(!a.echue(1e6),"Démonstration partie avant le premier affichage");
    a.geste(10);
    verifier(a.secondes(10)==5&&a.secondes(10.2)==5&&a.secondes(11.01)==4&&a.secondes(14.99)==1&&!a.echue(14.999)&&a.echue(15),
             "Compte à rebours");
    a.geste(14);
    verifier(!a.echue(18.9)&&a.echue(19),"Un geste ne relance pas l'attente");
}

struct Bilan {
    std::map<int,int> vues,motifs;
    int plans=0,coupes=0;
    // En secondes, et la coupe la plus lente en millisecondes.
    double court=1e9,horsCadre=0,voilee=0,poste=0,portee=0,egaree=0,lente=0;
    std::string journal;
};
const char* vues[]={"tele","cockpit","poursuite","arceau","arriere","sol","peloton"};
const char* motifs[]={"grille","depart","duel","tete","depassement","action","abandon","freinage","pluie","sprint",
                      "arrivee","honneur","route"};

// Course affichée, telle que les deux applications la préparent.
Course montrer(const Course& c,const std::array<Telemetrie,12>& etats,const Circuit& piste,int sujet,bool route){
    Course vue=c;
    if(!route)for(int i=0;i<c.participants;++i)vue.pilotes[i].arrive=etats[i].abandon;
    prolonger(vue,piste.longueur,piste.ouvert,.004);
    std::swap(vue.pilotes[0],vue.pilotes[sujet]);
    return vue;
}
void controler(const Circuit& piste,const Abords& abords,const regie::Realisateur& r,const Course& vue,Bilan& b){
    const auto& plan=r.courant();
    if(plan.camera()!=8)return;
    const auto q=r.cadrer(vue,16.f/9);
    const V oeil=q.oeil,axeVue=simd_normalize(q.cible-oeil);
    verifier(std::isfinite(oeil.x+oeil.y+oeil.z+axeVue.x+axeVue.y+axeVue.z+q.angle),"Cadrage non fini");
    verifier(q.angle>.1f&&q.angle<1.3f,"Champ hors limites");
    // La caméra se tient hors de la chaussée et au-dessus du sol.
    const auto p=positionPiste(piste,q.s);
    const float plat=std::hypot(p.droitX,p.droitZ),d=((oeil.x-p.x)*p.droitX+(oeil.z-p.z)*p.droitZ)/plat,demi=p.demiLargeur*plat;
    verifier(std::abs(d)>demi+.3f&&std::abs(d)<demi+3.4f,"Caméra sur la chaussée ou trop loin");
    verifier(oeil.y>p.y+std::clamp(d,-demi,demi)*p.droitY/plat+.4f&&oeil.y>abords.altitude(oeil.x,oeil.z)+.4f,"Caméra sous le sol");
    verifier(!abords.couvert(q.s),"Caméra dans un tunnel");
    // Une caméra fixe ne suit pas la tête au loin. Contrôler le cadre
    // quand une voiture traverse la zone centrale du plan.
    const V droit=simd_normalize(simd_cross(axeVue,V{0,1,0})),haut=simd_cross(droit,axeVue);
    V vers{};
    float cadre=1e6f;
    bool present=false;
    for(int i=0;i<(r.passagePeloton()?vue.participants:1);++i){
        const auto& v=vue.pilotes[i];
        if(r.passagePeloton()&&(v.arrive||std::abs(pilotage::ecart(piste,v.s-q.s+5))>2))continue;
        present=true;
        const auto m=positionPiste(piste,v.s);
        const V rayon=axe(m)+v.d*droite(m)+V{0,.5f+v.hauteur,0}-oeil;
        const float avant=simd_dot(rayon,axeVue);
        if(avant<=0)continue;
        const float x=simd_dot(rayon,droit)/(avant*q.angle),y=simd_dot(rayon,haut)/(avant*q.angle*9/16);
        const float score=std::max(std::abs(x),std::abs(y));
        if(score<cadre){cadre=score;vers=rayon;}
    }
    if(!present)return;
    const bool dedans=cadre<.92f;
    b.poste+=1./60;
    if(!dedans)b.horsCadre+=1./60;
    // Les branches ne la cachent pas : deux rayons sur trois la touchent.
    int coupes=0;
    for(float u:{-.9f,0.f,.9f}){
        const V rayon=vers+u*droit+V{0,.15f,0};
        for(const auto& t:abords.arbres)
            if(std::hypot(t.p.x-oeil.x,t.p.z-oeil.z)<60)
                if(const float k=regie::Ramure(t,oeil).traversee(rayon);k>0&&k<1){++coupes;break;}
    }
    if(coupes>1)b.voilee+=1./60;
}
// Les arbres que les deux applications plantent au bord de ce circuit.
void planter(const Circuit& c,Decor& decor){
    Monde monde(c,&decor.abords);
    decor.abords.arbres=std::move(monde.arbres);
    decor.abords.arbres.insert(decor.abords.arbres.end(),decor.allee.begin(),decor.allee.end());
}
void noter(const Circuit& piste,const regie::Realisateur& r,const regie::Plan& plan,double debut,Bilan& b,bool journal,
           const Course& c,const std::array<Telemetrie,12>& etats){
    ++b.plans;++b.vues[int(plan.vue)];++b.motifs[int(plan.motif)];
    if(!journal)return;
    char ligne[200];
    const auto q=plan.camera()==8?r.cadrer(montrer(c,etats,piste,plan.sujet,piste.id=="sans-fin"),16.f/9):PosteCamera{};
    std::snprintf(ligne,sizeof ligne,"  %7.2f s  %-11s %-10s voiture %2d  rang %2d  s %7.1f  %s",
        debut,motifs[int(plan.motif)],vues[int(plan.vue)],plan.sujet,etats[plan.sujet].position,c.pilotes[plan.sujet].s,plan.virage);
    b.journal+=ligne;
    if(plan.camera()==8){
        const auto p=positionPiste(piste,q.s);
        std::snprintf(ligne,sizeof ligne,"  poste s %7.1f  d %+5.1f  h %.2f",q.s,
            ((q.oeil.x-p.x)*p.droitX+(q.oeil.z-p.z)*p.droitZ)/std::hypot(p.droitX,p.droitZ),q.oeil.y-p.y);
        b.journal+=ligne;
    }
    b.journal+="\n";
}
void afficher(const Circuit& piste,const Bilan& b,const Course& c,double fin){
    std::printf("%-20s %6.1f s, %3d plans, %3d coupes, plus court %.2f s, %.0f s de bord de piste, hors cadre %.1f %%, sous les branches %.1f %%, "
                "%.0f s portées, %.1f s arrêtée ou dans le décor, coupe la plus lente %.1f ms\n  ",
        piste.id.c_str(),fin,b.plans,b.coupes,b.court,b.poste,b.poste?100*b.horsCadre/b.poste:0,b.poste?100*b.voilee/b.poste:0,
        b.portee,b.egaree,b.lente);
    for(auto [v,n]:b.vues)std::printf("%s %d  ",vues[v],n);
    std::printf("| ");
    for(auto [m,n]:b.motifs)std::printf("%s %d  ",motifs[m],n);
    std::printf("| course %s\n%s",c.fini?"finie":"en cours",b.journal.c_str());
    std::fflush(stdout);
}

void courir(Physique& physique,const Circuit& piste,const Abords& abords,uint32_t graine,float pluie,double limite,bool journal,
            std::string* trace=nullptr){
    Course c;
    physique.feux=true;physique.difficulte=regie::difficulte;physique.graine=graine;
    physique.depart(c,piste,12,regie::tours,pluie);
    regie::Realisateur r;
    const bool flocons=piste.biome=="baikal";
    r.commencer(piste,abords,graine,flocons);
    const unsigned premiere=r.coupes;
    unsigned coupes=premiere;
    Bilan b;
    regie::Plan avant{};
    double debut=0;
    bool depuis=false,arrivee=false;
    while(!r.terminee(c)&&r.temps()<limite){
        physique.pas(c,{},pluie,2);
        physique.pas(c,{},pluie,2);
        const auto releve=regie::relever(c,physique.etats,physique.feuxAllumes,false,pluie);
        const auto avantCoupe=std::chrono::steady_clock::now();
        const bool enPassage=r.passagePeloton();
        const auto cadre=r.cadrer(c,16.f/9);
        const auto plan=r.tenir(releve,2);
        if(enPassage&&r.coupes==coupes){
            const auto pose=r.cadrer(c,16.f/9);
            verifier(r.passagePeloton()&&simd_distance(cadre.oeil,pose.oeil)==0&&
                     simd_distance(cadre.cible,pose.cible)==0&&cadre.angle==pose.angle,"Caméra déplacée pendant le passage");
        }
        b.lente=std::max(b.lente,std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-avantCoupe).count());
        if(r.coupes!=coupes){
            if(depuis&&avant.debut!=plan.debut){
                const double duree=r.temps()-debut;
                if(avant.motif!=Motif::Grille)b.court=std::min(b.court,duree);
                if(duree<=.75&&avant.motif!=Motif::Grille&&plan.motif!=Motif::Arrivee&&plan.motif!=Motif::Sprint){
                    noter(piste,r,plan,r.temps(),b,true,c,physique.etats);
                    afficher(piste,b,c,r.temps());
                    throw std::runtime_error("Plan trop bref");
                }
            }
            if(!depuis||avant.debut!=plan.debut){
                noter(piste,r,plan,r.temps(),b,journal,c,physique.etats);
                debut=r.temps();
            }else if(journal){
                char ligne[80];std::snprintf(ligne,sizeof ligne,"  %7.2f s    poste déplacé, %s\n",r.temps(),vues[int(plan.vue)]);
                b.journal+=ligne;
            }
            verifier(!depuis||plan.motif==Motif::Grille||plan.sujet>=0,"Sujet absent");
            coupes=r.coupes;avant=plan;depuis=true;
            if(trace)*trace+=std::to_string(int(plan.vue))+":"+std::to_string(plan.sujet)+":"+std::to_string(r.temps())+" ";
        }
        if(plan.motif==Motif::Arrivee)arrivee=true;
        // Une caméra portée ne s'attarde pas sur une voiture arrêtée ou sortie.
        if(const auto& f=releve.voitures[size_t(plan.sujet)];regie::embarquee(plan.vue)&&!releve.feux&&!f.stands){
            b.portee+=1./60;
            if(f.vitesse<6||std::abs(f.d)>positionPiste(piste,f.s).demiLargeur+2.5f)b.egaree+=1./60;
        }
        const auto vue=montrer(c,physique.etats,piste,plan.sujet,false);
        controler(piste,abords,r,vue,b);
        verifier(!plan.virage[0]||plan.motif==Motif::Freinage,"Virage annoncé sans freinage");
        verifier(plan.motif!=Motif::Pluie||r.legende().starts_with(flocons?"Sous la neige · ":"Sous la pluie · "),"Légende sans rapport avec le ciel");
        verifier(!r.legende().empty(),"Légende absente");
    }
    b.coupes=int(r.coupes-premiere);
    if(!trace)afficher(piste,b,c,r.temps());
    verifier(b.plans>=3&&b.motifs[int(Motif::Grille)]==1&&b.motifs[int(Motif::Depart)]==1,"Grille ou départ manquant");
    verifier(b.vues[int(Vue::Tele)]==1&&!b.vues[int(Vue::Sol)]&&b.poste>0,"Il faut un seul passage visible par course");
    verifier(b.horsCadre<.03*b.poste+.2,"Voiture filmée hors du cadre");
    verifier(b.voilee<.04*b.poste+.3,"Voiture filmée cachée par les arbres");
    if(r.temps()<limite){
        verifier(arrivee&&b.motifs[int(Motif::Arrivee)]==1,"Drapeau non filmé");
        verifier(std::string(r.annonce().titre)=="Drapeau à damier"&&r.annonce().pilote>=0,"Vainqueur non annoncé");
    }
    physique.feux=false;physique.graine=42;
}
void rouler(Physique& physique,const fs::path& ressources,uint32_t graine,double limite,bool journal){
    RouteSansFin route(physique);
    route.charger(ressources);
    Course c;
    physique.feux=true;
    route.demarrer(c,graine,.6f);
    Abords abords;
    regie::Realisateur r;
    r.commencer(route.piste(),abords,graine);
    unsigned coupes=r.coupes;
    Bilan b;
    regie::Plan avant{};
    int glissements=0;
    while(!r.terminee(c)&&r.temps()<limite){
        for(int k=0;k<2;++k){
            const double origine=route.origine();
            if(route.pas(c,{},.6f,2)){r.glisser(float(route.origine()-origine));++glissements;}
        }
        const auto plan=r.tenir(regie::relever(c,physique.etats,physique.feuxAllumes,true,.6f),2);
        verifier(plan.sujet==0,"La Route sans fin ne filme que sa voiture");
        if(r.coupes!=coupes){
            if(!b.plans||avant.debut!=plan.debut)noter(route.piste(),r,plan,r.temps(),b,journal,c,physique.etats);
            coupes=r.coupes;avant=plan;++b.coupes;
        }
        controler(route.piste(),abords,r,montrer(c,physique.etats,route.piste(),0,true),b);
    }
    afficher(route.piste(),b,c,r.temps());
    std::printf("  %.2f km, %d fenêtres, cause « %s »\n",route.distance*.001,glissements,route.cause.c_str());
    verifier(b.plans>=3&&b.horsCadre<.03*b.poste+.2,"Plans de la Route sans fin");
    route.arreter();
    physique.feux=false;
}
}
int main(int argc,char** argv){
    @autoreleasepool {
        try{
            verifier(argc>=2,"Usage : realisateur <ressources> [secondes] [--journal] [--circuit n] [--graine n]");
            const fs::path ressources=argv[1];
            double limite=75;
            bool journal=false;
            int seul=-1;
            uint32_t graine=7;
            for(int i=2;i<argc;++i){
                const std::string o=argv[i];
                if(o=="--journal")journal=true;
                else if(o=="--circuit"&&i+1<argc)seul=std::stoi(argv[++i]);
                else if(o=="--graine"&&i+1<argc)graine=uint32_t(std::stoul(argv[++i]));
                else limite=std::stod(o);
            }
            tirages();
            auto circuits=catalogue(ressources);
            Physique physique(ressources);
            Decor formes;
            formes.charger(nil,ressources/"formes.btd");
            for(size_t i=0;i<circuits.size();++i){
                if(seul>=0&&size_t(seul)!=i)continue;
                Decor decor;
                decor.charger(nil,ressources/(circuits[i].id+".btd"),formes.nombreIndices);
                planter(circuits[i],decor);
                passage(circuits[i]);
                courir(physique,circuits[i],decor.abords,graine+uint32_t(i),i%3==1?.6f:0.f,limite,journal);
            }
            if(seul<0||seul==regie::routeSansFin)rouler(physique,ressources,graine,std::max(limite,70.),journal);
            if(seul<0){
                // Même graine et même course, mêmes plans.
                Decor decor;
                const auto& ovale=circuits[7];
                decor.charger(nil,ressources/(ovale.id+".btd"),formes.nombreIndices);
                planter(ovale,decor);
                std::string a,b;
                courir(physique,ovale,decor.abords,11,0,30,false,&a);
                courir(physique,ovale,decor.abords,11,0,30,false,&b);
                verifier(!a.empty()&&a==b,"Plans différents pour une même graine");
            }
            std::puts("Réalisateur de la démonstration : plans, postes, cadrages et tournée conformes");
        }catch(const std::exception& e){std::fprintf(stderr,"%s\n",e.what());return 1;}
    }
    return 0;
}
