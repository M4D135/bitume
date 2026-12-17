#include "Cadence.hpp"
#include "Presentation.hpp"
#include <cassert>
#include <cstdio>
#include <limits>

static void bilanPresentation(){
    using bitume::rang95;
    static_assert(rang95(1)==0&&rang95(2)==1&&rang95(19)==18);
    static_assert(rang95(20)==18&&rang95(21)==19&&rang95(22)==20&&rang95(900)==854);
    bitume::Presentation p(5);
    auto vide=p.mesures();
    assert(!vide.presentees&&!vide.absentes&&vide.nonSoumises==5&&!vide.cadence&&!vide.p95);
    p.soumises=3;
    assert(!p.noter(1,0.)&&!p.noter(2,1.003));
    assert(!p.noter(1,1.002)&&!p.noter(3,1.004)&&p.terminees==2);
    auto partiel=p.mesures();
    assert(partiel.presentees==1&&partiel.absentes==2&&partiel.nonSoumises==2);
    assert(partiel.sansRappel==1&&partiel.sansPresentation==1&&!partiel.cadence);
    p.soumises=5;
    assert(p.pleine()&&!p.noter(4,1.013)&&!p.noter(0,1.));
    assert(p.noter(3,1.006)&&!p.noter(3,1.006));
    const auto m=p.mesures();
    assert(m.presentees==4&&m.absentes==1&&!m.sansRappel&&!m.nonSoumises);
    assert(std::abs(m.mediane-3.)<1.e-6&&std::abs(m.p95-7.)<1.e-6);
    assert(std::abs(m.cadence-3./.013)<1.e-6);
    bitume::Presentation fin(6);
    fin.soumises=3;
    assert(!fin.noter(1,1.04)&&!fin.finirCourse()&&fin.pleine());
    assert(!fin.noter(0,1.02)&&fin.noter(2,1.06));
    assert(fin.mesures().nonSoumises==3&&!fin.mesures().absentes);
    bitume::Presentation q(4);
    q.soumises=4;
    q.noter(0,1.);q.noter(1,1.01);q.noter(2,1.04);
    assert(q.noter(3,std::numeric_limits<double>::quiet_NaN()));
    assert(q.temps[3]==0.&&q.mesures().sansPresentation==1);
    assert(std::abs(q.mesures().mediane-20.)<1.e-6&&std::abs(q.mesures().p95-30.)<1.e-6);
}

static void ordreAutomatique(){
    bitume::CadenceAuto a;
    a.regler(60);
    for(int i=1;i<=180;i+=3){
        for(int j:{2,1,0})a.noter(a.serie,(i+j)/60.);
    }
    assert(a.cible==60&&std::abs(a.dernier-178./60.)<1.e-6);
    const auto ancienne=a.serie;
    a.regler(120);
    a.noter(ancienne,10.);a.noter(a.serie,0.);
    assert(!a.taille&&!a.dernier);
    for(int i=0;i<240;i++)a.noter(a.serie,4.+(i^1)/120.);
    assert(a.cible==120);
    for(int i=0;i<120;i++)a.noter(a.serie,6.+(i^1)/60.);
    assert(a.cible==60);
}

int main(){
    bilanPresentation();
    ordreAutomatique();
    bitume::CadenceAuto a;a.regler(120);
    for(int i=1;i<=90;i++)a.noter(a.serie,i/60.);
    assert(a.cible==60);
    double t=90./60;
    for(int i=0;i<1100;i++){t+=1./a.cible;a.noter(a.serie,t);}
    assert(a.cible==60);
    for(int i=0;i<220;i++){t+=1./a.cible;a.noter(a.serie,t);}
    assert(a.cible==120);
    a.regler(0);assert(a.cible==0);
    bitume::CadenceEcran c;
    c.reinitialiser(true);
    for(int i=0;i<620;++i)c.noter(c.serie,2.+(i^1)/60.);
    assert(std::abs(c.fps-60.)<1.e-6&&std::abs(c.p95-1000./60)<1.e-6);
    c.noter(c.serie,0.);
    assert(c.absentes==1);
    for(int i=0;i<130;++i)c.noter(c.serie,13.+i/30.);
    assert(std::abs(c.fps-30.)<1.e-6&&std::abs(c.p95-1000./30)<1.e-6);
    unsigned avant=c.serie;
    c.reinitialiser(true);
    c.noter(avant,100.);assert(c.taille==0);
    for(int i=0;i<240;++i)c.noter(c.serie,2.+(i+i/9)/60.);
    assert(c.fps>53.&&c.fps<55.&&c.p95>33.&&c.p95<34.);
    c.reinitialiser(false);
    c.noter(c.serie,2.);assert(c.taille==0&&c.absentes==0);
    puts("Présentations, percentiles, expirations et cadence Auto de 30 à 120 Hz vérifiés");
}
