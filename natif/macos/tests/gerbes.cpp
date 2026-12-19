// Calcul partagé des gerbes d’eau (Gerbes.hpp), commun à macOS et à Windows.
// Sans fenêtre ni GPU : vérifie le sec, les abris, le plafond par profil,
// les trois familles de particules et le déterminisme.
#include "Gerbes.hpp"
#include <cmath>
#include <cstdio>
#include <cstdlib>

namespace {
using namespace bitume;
void exiger(bool ok,const char* quoi){
    if(!ok){std::fprintf(stderr,"Échec gerbes : %s\n",quoi);std::exit(1);}
}
Circuit pisteDroite(){
    Circuit c;
    c.id="essai";c.ouvert=false;c.longueur=1200.f;
    for(int i=0;i<600;++i)c.points.push_back({2.f*i,0,0,7.f,0,0,1,2.f*i});
    return c;
}
Course peloton(int n,float s0,float vitesse){
    Course co;
    co.participants=n;co.temps=0.;
    for(int i=0;i<n;++i){
        auto& p=co.pilotes[size_t(i)];
        p.s=s0+float(i)*7.f;
        p.d=(i&1)?1.8f:-1.8f;
        p.vitesse=vitesse;
    }
    return co;
}
}

int main(){
    const Circuit c=pisteDroite();
    Abords abords;
    abords.abris={{200.f,400.f,7.f,0.f},{600.f,750.f,7.f,1.f},{20.f,120.f,7.f,2.f}};
    auto toutVisible=[](V,float,float){return true;};

    // 1. Rien sur le sec, même lancé à 250 km/h en peloton.
    {
        Gerbes g;
        Course co=peloton(12,40.f,250.f/3.6f);
        for(int k=1;k<=60;++k){
            co.temps=k*double(Gerbes::pas);
            for(int i=0;i<12;++i)co.pilotes[size_t(i)].s=pilotage::ramener(c,co.pilotes[size_t(i)].s+co.pilotes[size_t(i)].vitesse*Gerbes::pas);
            g.noter(c,abords,co,0.f,3);
            exiger(g.actives()==0,"aucune particule sur piste sèche");
        }
        std::array<GrainEau,Gerbes::maxTotal> sortie;
        exiger(g.extraire(sortie,float(co.temps),V{0,2,0},Gerbes::pose(c,co.pilotes[0]),1,0,3,toutVisible)==0,
               "extraction vide sur piste sèche");
    }

    // 2. Rien à l’arrêt ni en vol.
    {
        Gerbes g;
        Course arret=peloton(12,40.f,0.f);
        for(int k=1;k<=30;++k){arret.temps=k*double(Gerbes::pas);g.noter(c,abords,arret,1.f,3);}
        exiger(g.actives()==0,"aucune particule à l’arrêt");
        Course vol=peloton(4,40.f,70.f);
        for(int i=0;i<4;++i)vol.pilotes[size_t(i)].hauteur=.25f;
        for(int k=1;k<=30;++k){vol.temps=k*double(Gerbes::pas);g.noter(c,abords,vol,1.f,3);}
        exiger(g.actives()==0,"aucune particule en vol");
    }

    // 3. Rien dans un tunnel ni sous une galerie ; stands latéraux (galerie 2) permis.
    {
        Gerbes g;
        Course tunnel=peloton(4,240.f,70.f);
        for(int k=1;k<=30;++k){
            tunnel.temps=k*double(Gerbes::pas);
            g.noter(c,abords,tunnel,1.f,3);
            exiger(g.actives()==0,"aucune particule dans un tunnel");
        }
        g.amorcerVoiture(c,abords,tunnel,0,1.f,3);
        exiger(g.actives()==0,"amorçage silencieux dans un tunnel");

        Course galerie=peloton(2,640.f,70.f);
        for(int k=1;k<=30;++k){
            galerie.temps=k*double(Gerbes::pas);
            g.noter(c,abords,galerie,1.f,3);
            exiger(g.actives()==0,"aucune particule sous une galerie");
        }

        // Voiture 0 dans le tunnel, voiture 1 dehors à portée (devant les stands, galerie 2) : seule 1 émet.
        Course mixte=peloton(2,240.f,70.f);
        mixte.pilotes[1].s=100.f;
        g.effacer();
        for(int k=1;k<=40;++k){
            mixte.temps=k*double(Gerbes::pas);
            g.noter(c,abords,mixte,1.f,3);
        }
        exiger(g.actives()>20,"la voiture hors tunnel émet même devant les stands");
        for(const auto& m:g.brumes)if(m.actif)exiger(m.voiture==1,"aucune brume issue du tunnel");
        for(const auto& m:g.gouttes)if(m.actif)exiger(m.voiture==1,"aucune goutte issue du tunnel");
    }

    // 4. Plafond respecté pour chaque profil (Léger, Moyen, Fin, Max) et baisse en cours de route.
    {
        int precedents=0;
        std::array<GrainEau,Gerbes::maxTotal> sortie;
        for(int niveau=0;niveau<4;++niveau){
            const BudgetGerbes b=budgetGerbes(niveau);
            Gerbes g;
            Course co=peloton(12,800.f,250.f/3.6f);
            int maxVu=0;
            for(int k=1;k<=120;++k){
                co.temps=k*double(Gerbes::pas);
                for(int i=0;i<12;++i)co.pilotes[size_t(i)].s=800.f+float(i)*7.f;
                g.noter(c,abords,co,1.f,niveau);
                exiger(g.activesBrume()<=b.maxBrume,"plafond de brume dépassé");
                exiger(g.activesGouttes()<=b.maxGouttes,"plafond de gouttes dépassé");
                exiger(g.actives()<=b.maxTotal,"plafond global dépassé");
                maxVu=std::max(maxVu,g.actives());
            }
            const size_t n=g.extraire(sortie,float(co.temps),V{794.f,2.3f,0.f},
                                      Gerbes::pose(c,co.pilotes[0]),1,0,niveau,toutVisible);
            exiger(int(n)<=b.maxTotal&&n>0,"extraction bornée par le plafond du profil");
            exiger(maxVu>precedents,"quantité croissante du profil Léger au profil Max");
            precedents=maxVu;
            // Descente dynamique vers Léger : réduction immédiate.
            if(niveau==3){
                co.temps+=double(Gerbes::pas);
                g.noter(c,abords,co,1.f,0);
                exiger(g.actives()<=budgetGerbes(0).maxTotal,"descente immédiate vers le plafond Léger");
            }
        }
    }

    // 5. Trois familles présentes, roues avant visibles en cockpit, intensité selon vitesse et eau,
    // déterminisme strict et lecture seule de extraire().
    {
        Gerbes g100,g250,g250Bis;
        Course c100=peloton(1,820.f,100.f/3.6f),c250=peloton(1,820.f,250.f/3.6f);
        g100.amorcerVoiture(c,abords,c100,0,1.f,3);
        g250.amorcerVoiture(c,abords,c250,0,1.f,3);
        g250Bis.amorcerVoiture(c,abords,c250,0,1.f,3);
        std::array<GrainEau,Gerbes::maxTotal> s100,s250,s250b,sCockpit;
        const auto pose=Gerbes::pose(c,c250.pilotes[0]);
        const size_t n100=g100.extraire(s100,float(c100.temps),pose.p-pose.a*6.75f+pose.h*2.36f,pose,1,0,3,toutVisible);
        const size_t n250=g250.extraire(s250,float(c250.temps),pose.p-pose.a*6.75f+pose.h*2.36f,pose,1,0,3,toutVisible);
        const size_t n250b=g250Bis.extraire(s250b,float(c250.temps),pose.p-pose.a*6.75f+pose.h*2.36f,pose,1,0,3,toutVisible);
        exiger(n100>0&&n250>n100,"davantage de gerbes à 250 km/h qu’à 100 km/h");
        exiger(n250==n250b,"déterminisme du nombre de particules");
        int genres[3]{};
        for(size_t i=0;i<n250;++i){
            const auto& a=s250[i],&b=s250b[i];
            exiger(a.p.x==b.p.x&&a.p.y==b.p.y&&a.p.z==b.p.z&&a.teinte.x==b.teinte.x,"déterminisme des particules");
            exiger(std::isfinite(a.p.x+a.p.y+a.p.z+a.p.w+a.axe.x+a.axe.y+a.axe.z+a.axe.w+a.teinte.x),
                   "particule finie");
            const int k=std::clamp(int(std::lround(a.forme.x)),0,2);
            ++genres[k];
        }
        exiger(genres[0]>0&&genres[1]>0&&genres[2]>0,"brume, filets et éclaboussures présents");
        const size_t nCockpit=g250.extraire(sCockpit,float(c250.temps),pose.p-pose.a*.61f+pose.h*.779f,
                                            pose,0,0,3,toutVisible);
        exiger(nCockpit>0,"éclaboussures des roues avant visibles depuis le cockpit");
        // Vérifier que les profils de Definition.hpp correspondent aux quatre niveaux.
        Definition def;
        int prec=-1;
        for(int q:{0,1,3,4}){
            def.selectionnerProfil(q);
            const int niv=niveauGerbes(def.resoudre(4));
            exiger(niv>prec,"quatre niveaux distincts Léger, Moyen, Fin, Max");
            prec=niv;
        }
    }

    std::puts("Gerbes d’eau : sec, abris, plafonds des 4 profils, 3 familles et déterminisme vérifiés");
    return 0;
}
