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
    auto aucun=p.mesures();
    assert(aucun.initiales==3&&!aucun.internes&&!aucun.terminales&&aucun.sansRappel==3);
    assert(!aucun.duree&&!aucun.maximum&&!aucun.intervallesLongs&&!aucun.vblanksManques);
    assert(!p.noter(1,0.)&&!p.noter(2,1.003));
    assert(!p.noter(1,1.002)&&!p.noter(3,1.004)&&p.terminees==2);
    auto partiel=p.mesures();
    assert(partiel.presentees==1&&partiel.absentes==2&&partiel.nonSoumises==2);
    assert(partiel.sansRappel==1&&partiel.sansPresentation==1&&!partiel.cadence);
    assert(partiel.initiales==2&&!partiel.internes&&!partiel.terminales&&!partiel.maximum);
    p.soumises=5;
    assert(p.pleine()&&!p.noter(4,1.013)&&!p.noter(0,1.));
    assert(p.noter(3,1.006)&&!p.noter(3,1.006));
    const auto m=p.mesures();
    assert(m.presentees==4&&m.absentes==1&&!m.sansRappel&&!m.nonSoumises);
    assert(!m.initiales&&m.internes==1&&!m.terminales);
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
    assert(q.mesures().terminales==1&&q.mesures().vblanksManques==1);
    assert(std::abs(q.mesures().mediane-20.)<1.e-6&&std::abs(q.mesures().p95-30.)<1.e-6);
}

static void absencesPresentation(){
    // Arrivée après dix soumissions, avec deux rappels encore attendus.
    // Des numéros d'image manquent sans trou sur l'horloge de l'écran.
    bitume::Presentation p(12,60);
    p.soumises=10;
    p.noter(7,3.+3./60);p.noter(0,0.);p.noter(5,3.+2./60);p.noter(3,0.);
    p.noter(4,3.+1./60);p.noter(8,-1.);p.noter(2,3.);p.noter(6,0.);
    assert(!p.finirCourse());
    const auto m=p.mesures();
    assert(m.presentees==4&&m.absentes==6&&m.nonSoumises==2);
    assert(m.initiales==2&&m.internes==2&&m.terminales==2);
    assert(m.sansRappel==2&&m.sansPresentation==4);
    assert(!m.intervallesLongs&&!m.vblanksManques&&std::abs(m.cadence-60.)<1.e-6);
    assert(!p.noter(1,0.)&&p.noter(9,3.+4./60));
    const auto fin=p.mesures();
    assert(fin.initiales==2&&fin.internes==3&&!fin.terminales&&!fin.sansRappel);
}

static void ciblesPresentation(){
    bitume::Presentation p(3,60);
    const auto a=p.soumettre(1.);
    ++p.filePleine;
    const auto b=p.soumettre(1.+2./60);
    p.filePleine+=2;
    const auto c=p.soumettre(1.+5./60);
    assert(a==0&&b==1&&c==2&&p.pleine());
    p.noterCPU(a,.9,.91,.92,.93,.94);
    p.noterGPU(c,1.1,1.2);p.noterGPU(a,.96,.98);p.noterGPU(b,2.,1.);
    assert(p.soumissions[c].etapes.finGPU==1.2&&p.soumissions[a].etapes.avantCommit==.94);
    assert(p.soumissions[a].etapes.debutGPU==.96&&!p.soumissions[b].etapes.finGPU);
    assert(!p.noter(c,2.+2./60)&&!p.noter(a,2.)&&p.noter(b,2.+1./60));
    assert(p.soumissions[a].filePleine==0&&p.soumissions[b].filePleine==1&&p.soumissions[c].filePleine==3);
    assert(p.soumissions[a].cible==1.&&p.soumissions[b].cible==1.+2./60&&p.soumissions[c].cible==1.+5./60);
    // Les dates visées ne doivent jamais remplacer les présentations mesurées.
    const auto m=p.mesures();
    assert(!m.intervallesLongs&&!m.vblanksManques&&std::abs(m.cadence-60.)<1.e-6);
}

static void retardsPresentation(){
    for(int hz:{30,60,120}){
        bitume::Presentation seuil(3,hz);
        seuil.soumises=3;
        const double limite=1.+1.5/hz;
        seuil.noter(0,1.);seuil.noter(1,limite);
        assert(!seuil.mesures().intervallesLongs);
        seuil.noter(2,limite+1.5/hz+.000001);
        assert(seuil.mesures().intervallesLongs==1&&seuil.mesures().vblanksManques==1);

        // Une demi-seconde sans présentation doit rester visible même si
        // la médiane et le 95e percentile correspondent à la cadence cible.
        bitume::Presentation p(101,hz);
        p.soumises=101;
        double t=554421.;
        p.noter(0,t);
        for(int i=1;i<=100;++i){
            const int periodes=i==5?3:i==10?2:i==20?hz/2:1;
            t+=double(periodes)/hz;
            p.noter(i,t);
        }
        const auto m=p.mesures();
        assert(!m.absentes&&m.intervallesLongs==3&&m.vblanksManques==size_t(hz/2+2));
        assert(std::abs(m.maximum-500.)<1.e-6&&std::abs(m.p95-1000./hz)<1.e-6);
        assert(std::abs(m.duree-(102./hz+.5))<1.e-6&&std::abs(m.cadence-100./m.duree)<1.e-6);
    }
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

// Les cas chiffrés, écran par écran, sont dans windows/tests/cadencement.cpp.
static void regulariteEnLigne(){
    using bitume::pasCommuns;
    // Rien avant le départ commun, puis les pas de l'écran, recalés un à un.
    assert(pasCommuns(2,0,false)==0&&pasCommuns(2,2,false)==2);
    assert(pasCommuns(2,1,true)==2&&pasCommuns(2,3,true)==2);
    assert(pasCommuns(2,4,true)==3&&pasCommuns(2,0,true)==1&&pasCommuns(1,0,true)==1);
    assert(pasCommuns(2,24,true)==24);
    // En avance : l'image attend, à 120 Hz comme à 60, sans jamais reculer.
    assert(pasCommuns(1,-1,true)==0&&pasCommuns(2,-1,true)==1&&pasCommuns(0,-3,true)==0);
    assert(pasCommuns(1,-18,true)==0&&pasCommuns(1,-5,false)==0);
    // Deux pas par image à 60 Hz, un seul à 120 Hz ; l'horloge commune avance
    // ou retarde d'un millième, puis recule de 30 ms en pleine course.
    for(int ecran:{1,2})for(double derive:{1.001,.999}){
        long faits=0,irreguliers=0,attentes=0;
        for(int i=0;i<10800;++i){
            const double commune=ecran*derive*i-30.4-(i>5400?3.6:0);
            const int dus=std::clamp(int(std::floor(commune)-double(faits)),faits?-24:0,24),n=pasCommuns(ecran,dus,faits>0);
            irreguliers+=faits>0&&n!=ecran;attentes+=faits>0&&!n;faits+=n;
            assert(n>=0&&(faits==0||std::abs(i>5400&&i<5408?0:commune-double(faits))<3));
        }
        assert(irreguliers<ecran*11+8);
        if(derive<1&&ecran==1)assert(attentes>8);
    }
}

int main(){
    for(int hz:{30,60,120}){
        const double debut=10., pas=1./hz;
        const double borne=bitume::echeanceFile(debut,debut+pas,hz);
        assert(std::abs(borne-(debut+.75*pas))<1e-10);
        assert(bitume::echeanceFile(debut,debut+.5*pas,hz)==debut+.5*pas);
        assert(bitume::echeanceFile(debut,debut-pas,hz)==debut);
        assert(bitume::echeanceFile(debut,0,hz)==debut);
    }
    regulariteEnLigne();
    bilanPresentation();
    absencesPresentation();
    ciblesPresentation();
    retardsPresentation();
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
