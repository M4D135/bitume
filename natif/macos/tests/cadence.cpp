#include "Cadence.hpp"
#include <cassert>
#include <cstdio>
int main(){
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
    puts("Présentations à 30 et 60 Hz, retards, interruptions et ordre des rappels vérifiés");
}
