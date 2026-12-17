// Ce test n'ouvre aucune sortie audio. Compilation :
// xcrun clang++ -O3 -std=c++20 tests/son.cpp -o "$BUILD/son"
#include "../Son.hpp"
#include <chrono>
#include <stdexcept>
#include <thread>

namespace {
using namespace bitume;
using namespace bitume::acoustique;
using Bloc=std::array<float,2*taille>;
void exiger(bool ok,const char* s){if(!ok)throw std::runtime_error(s);}
float ecart(const Bloc& a,const Bloc& b,unsigned canal){
    double energie=0;
    for(unsigned i=canal;i<a.size();i+=2)energie+=(a[i]-b[i])*(a[i]-b[i]);
    return float(std::sqrt(energie/taille));
}
Bloc rendre(const Consigne& c,int n=15){
    Synthese s;
    Bloc b;
    for(int i=0;i<n;++i)s.rendre(b.data(),taille,c);
    return b;
}
void sousGroupes(){
    Consigne c{10600,.68f,.9f,.71f,1,.15f};
    c.rivaux[0]={9000,.32f,.11f};
    auto tout=rendre(c);c.moteurs=0;
    auto piste=rendre(c);c.effets=0;
    auto silence=rendre(c);c.moteurs=1;
    auto moteurs=rendre(c);
    for(float x:silence)exiger(x==0,"Les deux groupes coupés doivent rendre le silence");
    exiger(ecart(tout,piste,0)>.001f&&ecart(moteurs,tout,1)>.001f&&ecart(moteurs,piste,0)>.001f,
           "Groupes audio indépendants");
}
void passages(){
    Course course;
    auto& p=course.pilotes[0];
    auto& r=course.pilotes[1];
    p.s=4;p.regime=7300;p.vitesse=40;
    r.s=998;r.d=-3;r.regime=8100;r.vitesse=65;
    course.participants=1;
    auto seul=rendre(ecouter(course,0,true));
    course.participants=2;
    exiger(rendre(ecouter(course,0,true))==seul,"Raccourci sur une piste ouverte");
    auto approche=ecouter(course,0,true,1,1000);
    exiger(approche.rivaux[0].regime>r.regime,"Doppler en approche");
    r.s=10;
    auto sortie=ecouter(course,0,true,1,1000);
    exiger(sortie.rivaux[0].regime<r.regime,"Doppler en sortie");
    r.s=4;
    auto gauche=rendre(ecouter(course,0,true,1,1000));
    r.d=3;
    auto droite=rendre(ecouter(course,0,true,1,1000));
    exiger(ecart(gauche,seul,0)>3*ecart(gauche,seul,1)&&ecart(droite,seul,1)>3*ecart(droite,seul,0),
           "Rival mal localisé");
    course.participants=12;
    for(int i=2;i<12;i++){
        course.pilotes[i]=r;
        course.pilotes[i].s=course.participants-i+p.s;
    }
    const auto peloton=ecouter(course,0,true,1,1000);
    int sources=0;
    for(auto& q:peloton.rivaux)if(q.regime>0)sources++;
    exiger(sources==3&&peloton.rivaux[0].regime&&peloton.rivaux[10].regime&&peloton.rivaux[9].regime,
           "Priorité aux moteurs proches");
    std::printf("Dépassement gauche, régime perçu %.0f puis %.0f tr/min, écart G/D %.5f/%.5f\n",
                approche.rivaux[0].regime,sortie.rivaux[0].regime,ecart(gauche,seul,0),ecart(gauche,seul,1));
}
void surfaces(){
    Course course;
    auto& p=course.pilotes[0];
    course.participants=1;p.regime=9800;p.vitesse=51;p.volant=1;
    Contact sol;
    sol.gaz=.9f;
    auto cible=[&](){return ecouter(course,0,true,1,1000,&sol);};
    auto sec=rendre(cible());
    exiger(cible().crissement==0,"Braquage confondu avec la glisse");
    sol.vibreurG=1;
    auto gauche=rendre(cible());
    exiger(ecart(gauche,sec,0)>.004f&&ecart(gauche,sec,0)>3*ecart(gauche,sec,1),"Vibreur gauche");
    sol.vibreurG=0;sol.vibreurD=1;
    auto droite=rendre(cible());
    exiger(ecart(droite,sec,1)>3*ecart(droite,sec,0),"Vibreur droit");
    p.vitesse=0;
    exiger(cible().vibreurD==0,"Vibreur actif à l'arrêt");
    p.vitesse=51;
    sol.vibreurD=0;sol.derive=1.6f;
    exiger(ecart(rendre(cible()),sec,0)>.005f,"Dérive silencieuse");
    sol.derive=0;sol.patinage=1;
    exiger(cible().crissement>.7f&&cible().frequenceGomme<900,"Patinage absent");
    sol.patinage=0;sol.blocage=1;
    exiger(cible().crissement>.7f&&cible().frequenceGomme>=2700,"Blocage absent");
    sol.blocage=0;
    auto pluie=rendre(ecouter(course,1,true,1,1000,&sol));
    sol.roulement=1;
    auto eau=rendre(ecouter(course,1,true,1,1000,&sol));
    exiger(ecart(pluie,sec,0)>.001f&&ecart(eau,pluie,1)>.001f,"Pluie ou eau au sol absente");
    exiger(ecart(eau,sec,0)>ecart(pluie,sec,0),"Chaussée trempée sans bruit de roulement");
    sol.roulement=0;
    auto avant=cible();
    sol.choc=1;sol.numero=1;
    Synthese s,temoin;
    Bloc b,t;
    float debut=0;
    for(int i=0;i<80;i++){
        s.rendre(b.data(),taille,cible());
        temoin.rendre(t.data(),taille,avant);
        if(!i)debut=ecart(b,t,0);
    }
    exiger(debut>.01f&&ecart(b,t,0)<.00001f,"Impact absent ou répété");
    sol.numero++;
    s.rendre(b.data(),taille,cible());
    temoin.rendre(t.data(),taille,avant);
    exiger(ecart(b,t,1)>.01f,"Second impact absent");
    for(int i=0;i<20;++i)s.rendre(b.data(),taille,ecouter(course,0,false));
    exiger(b==Bloc{},"Silence en pause");
    s.rendre(b.data(),taille,cible());
    exiger(s.impact==0,"Impact rejoué à la reprise");
    std::printf("Écarts efficaces du vibreur G/D %.5f/%.5f, pluie %.5f, chaussée %.5f, choc %.5f\n",
                ecart(gauche,sec,0),ecart(gauche,sec,1),ecart(pluie,sec,0),ecart(eau,pluie,0),debut);
}
void avertisseurs(){
    // Mesures de BITUME.son.synthKlaxons(48000). La longueur du timbre
    // ancien reprend Math.ceil(.56 * 48000), soit 26 881 échantillons.
    constexpr size_t longueurs[]={20160,26881,46080};
    constexpr double efficaces[]={.26338794045544,.341368788274,.311031490310};
    constexpr size_t positions[]={110,428,2500,5100,9111,11008,16432,20000};
    constexpr float valeurs[][8]={
        {-.1324099f,-.0021059f,-.0517186f,.3328482f,-.5883667f,.0266637f,-.1528799f,.0004925f},
        {-.0013700f,.1538896f,-.1260869f,.1514418f,-.1050839f,-.1184172f,-.8450263f,-.3246588f},
        {-.2065430f,.0007509f,-.0316304f,.0097302f,.0285543f,.1480824f,.7874250f,-.0080648f}};
    const auto& sons=Pavillons::banque().sons;
    Klaxons k;
    Bloc b{};
    for(int i=0;i<3;i++){
        const auto& d=sons[i];
        exiger(d.size()==longueurs[i]&&d.front()==0&&d.back()==0,"Durée ou enveloppe incorrecte");
        double energie=0;float pic=0;
        for(double x:d){energie+=x*x;pic=std::max(pic,float(std::abs(x)));}
        exiger(std::abs(std::sqrt(energie/d.size())-efficaces[i])<1e-6&&std::abs(pic-.85f)<1e-6f,
               "Niveau du klaxon différent du Web");
        for(int j=0;j<8;j++)exiger(std::abs(d[positions[j]]-valeurs[i][j])<1e-6f,"Timbre différent du Web");
        exiger(k.jouer(i+1,1,-1),"Impulsion refusée");
        for(size_t j=0;j<d.size()+taille;j+=taille){
            b.fill(0);k.melanger(b.data(),taille,true);
            for(unsigned x=0;x<taille;x++){
                const float attendu=j+x<d.size()?.32f*d[j+x]:0;
                exiger(b[2*x]==attendu&&b[2*x+1]==0,"Klaxon répété, décalé ou mal localisé");
            }
        }
    }
    exiger(!k.jouer(0)&&!k.jouer(4)&&!k.jouer(2,0),"Commande de klaxon invalide acceptée");
    Synthese s,temoin;
    Bloc identique;
    Consigne cible{5000,.4f,.6f,0,.7f,.15f};
    for(int i=0;i<5;i++)exiger(s.klaxons.jouer(3),"Cinq voix simultanées attendues");
    exiger(!s.klaxons.jouer(2),"Sixième voix surnuméraire");
    s.rendre(b.data(),taille,cible);temoin.rendre(identique.data(),taille,cible);
    exiger(ecart(b,identique,0)>.005f&&ecart(b,identique,1)>.005f,"Klaxons absents du mélange stéréo");
    for(float x:b)exiger(std::abs(x)<=.15f,"Budget du mélange dépassé");
    cible.gain=0;
    s.rendre(b.data(),taille,cible);temoin.rendre(identique.data(),taille,cible);
    cible.gain=.15f;
    s.rendre(b.data(),taille,cible);temoin.rendre(identique.data(),taille,cible);
    exiger(b==identique,"Sonnerie différée à la reprise");
    std::puts("Trois timbres Web, cinq voix, impulsion unique, panoramique et coupure validés.");
}
void transmission(){
    Transmission t;
    constexpr int n=100000;
    std::atomic<bool> fini=false;
    std::thread jeu([&]{
        for(int i=1;i<=n;++i){
            Consigne c{};
            c.numero=i;c.choc=i;c.rivaux[10].droite=-i;
            t.publier(c);
        }
        fini=true;
    });
    bool ordonne=true;
    uint64_t dernier=0;
    for(;;){
        const bool fin=fini.load();
        const auto& c=t.lire();
        ordonne&=c.numero>=dernier&&c.numero==uint64_t(c.choc)&&c.choc==-c.rivaux[10].droite;
        dernier=c.numero;
        if(fin)break;
    }
    jeu.join();
    exiger(ordonne&&dernier==n,"Trame audio déchirée ou désordonnée");
}
void budget(){
    Course course;
    for(int i=0;i<12;i++){
        auto& p=course.pilotes[i];
        p.regime=13000;p.s=i*2;p.d=i%2==0?1:-1;p.vitesse=75;
    }
    Contact sol{1,1.8f,0,1,1,1,0,1,0};
    Synthese s;
    Bloc b;
    constexpr int blocs=1000;
    const auto debut=std::chrono::steady_clock::now();
    float pic=0;
    for(int i=0;i<blocs;++i){
        course.pilotes[0].s=i%24;sol.numero=i/10;
        s.rendre(b.data(),taille,ecouter(course,1,true,1,1000,&sol));
        for(auto x:b){
            exiger(std::isfinite(x)&&std::abs(x)<=.15f,"Saturation du mélange");
            pic=std::max(pic,std::abs(x));
        }
    }
    const double us=std::chrono::duration<double,std::micro>(std::chrono::steady_clock::now()-debut).count()/blocs;
    exiger(pic>.05f,"Peloton silencieux");
    std::printf("12 voitures, pluie et impacts, crête %.4f, %.1f µs par bloc de %.2f ms (%.2f %% du temps réel)\n",
                pic,us,1000.*taille/frequence,us*frequence*1e-4/taille);
}
}
int main()try{
    sousGroupes();passages();surfaces();avertisseurs();transmission();budget();return 0;
}catch(const std::exception& e){std::fprintf(stderr,"%s\n",e.what());return 1;}
