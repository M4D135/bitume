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
    // Le Doppler déplace la hauteur, pas le régime qui règle le passe-bas.
    exiger(approche.rivaux[0].tours==r.regime,"Régime réel du rival");
    // Gaz ouverts en grand, fermés au freinage et au passage du rapport.
    exiger(approche.rivaux[0].gaz==1,"Gaz du rival");
    r.feuStop=true;
    exiger(ecouter(course,0,true,1,1000).rivaux[0].gaz==0,"Gaz du rival au freinage");
    r.feuStop=false;r.coupure=.05f;
    exiger(ecouter(course,0,true,1,1000).rivaux[0].gaz==0,"Gaz du rival pendant la coupure");
    r.coupure=0;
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
    exiger(sources==5&&peloton.rivaux[0].regime&&peloton.rivaux[10].regime&&peloton.rivaux[9].regime,
           "Priorité aux moteurs proches");
    MicroDemo micro;
    micro.fixe=true;
    micro.sources[0]={80,.5f,-50};
    micro.sources[1]={6,-.9f,45};
    micro.sources[2]={8,.9f,-45};
    auto bord=ecouter(course,0,true,1,1000,nullptr,false,&micro);
    exiger(bord.pose&&bord.propre<.1f&&bord.propreG<bord.propreD&&bord.regime>p.regime,"Sujet au bord de piste");
    exiger(bord.rivaux[0].gauche>bord.propre*3&&bord.rivaux[1].droite>bord.propre*3,"Passages à gauche et à droite");
    exiger(bord.rivaux[0].regime<r.regime&&bord.rivaux[1].regime>r.regime,"Doppler des rivaux");
    exiger(std::all_of(bord.rivaux.begin(),bord.rivaux.end(),[](auto x){return x.regime>0;}),"Peloton incomplet en démo");
    micro.sources[0]={180,0,50};
    exiger(ecouter(course,0,true,1,1000,nullptr,false,&micro).propre==0,"Sujet lointain encore audible");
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
    // Bande serrée du sifflement en travers, comme reglerPneus du jeu Web.
    exiger(std::abs(cible().finesseGomme-(1.4f+3.4f*.6f/.65f))<1e-4f&&
           std::abs(cible().frequenceGomme-(440+1190*.6f/.65f))<.01f,"Bande de la dérive");
    sol.derive=.8f;
    exiger(std::abs(cible().finesseGomme-1.4f)<1e-6f&&cible().frequenceGomme<440,"Bande du frottement à la limite");
    exiger(cible().longitudinal==0,"Bande longitudinale sans patinage ni blocage");
    // Seconde bande de reglerPneus : râpe des roues motrices, crissement
    // des roues bloquées, gains du Web rapportés à la dérive pleine.
    sol.derive=0;sol.patinage=1;
    exiger(cible().crissement==0&&std::abs(cible().longitudinal-.41f/.515f)<1e-6f&&
           std::abs(cible().frequenceLongitudinale-850)<.01f,"Patinage absent");
    exiger(ecart(rendre(cible()),sec,0)>.003f,"Patinage silencieux");
    sol.patinage=0;sol.blocage=1;
    exiger(cible().crissement==0&&std::abs(cible().longitudinal-.39f/.515f)<1e-6f&&
           std::abs(cible().frequenceLongitudinale-3200)<.01f,"Blocage absent");
    exiger(ecart(rendre(cible()),sec,0)>.003f,"Blocage silencieux");
    // Les deux efforts coexistent : freinage en dérive, centre entre les deux.
    sol.derive=1.6f;sol.patinage=.5f;sol.blocage=.5f;
    exiger(cible().crissement>.8f&&std::abs(cible().longitudinal-.41f*.5f/.515f)<1e-6f&&
           std::abs(cible().frequenceLongitudinale-.5f*(750+2950))<.01f,"Efforts latéral et longitudinal ensemble");
    sol.derive=sol.patinage=sol.blocage=0;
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
void echappements(){
    // Mesures de BITUME.son.synthEchappement(48000), dans l'ordre des
    // quatre détonations, six crépitements et trois ratés du rupteur.
    constexpr double efficaces[]={.245593815,.225000645,.161622664,.227228983,
        .152995875,.143511679,.142652102,.114103612,.122831702,.138898271,
        .217405049,.235598419,.221121321};
    constexpr float attaque[]={-.32235011f,.52110183f,-.23374461f,.46362641f,
        -.20333774f,.09866188f,-.00935850f,-.07426547f,-.17898245f,-.46688253f,
        -.44965166f,-.14673777f,.19325978f};
    const auto& sons=TimbresEchappement::banque().sons;
    for(unsigned j=0;j<sons.size();++j){
        const auto& d=sons[j];
        exiger(d.n==(j<4?8160u:j<10?3360u:6240u),"Durée des claquements");
        double energie=0;
        for(unsigned i=0;i<d.n;++i)energie+=double(d.onde[i])*d.onde[i];
        exiger(std::abs(std::sqrt(energie/d.n)-efficaces[j])<1e-6 &&
               std::abs(d.onde[172]-attaque[j])<1e-6f,"Timbre d'échappement différent du Web");
    }
    Course course;
    course.participants=1;
    auto& p=course.pilotes[0];
    p.regime=11700;p.s=4;p.vitesse=60;
    auto& e=p.echappement;
    e.numero=1;e.genre=1;e.force=1;e.variante=5;e.hauteur=1.08f;
    auto cible=[&](bool actif=true,bool dedans=true){return ecouter(course,0,actif,1,1000,nullptr,dedans);};
    exiger(cible().dedans&&!cible(true,false).dedans,"Écoute du poste non transmise");
    const auto proche=cible().echappements[0],dehors=cible(true,false).echappements[0];
    exiger(proche.timbre==1&&proche.hauteur==e.hauteur&&proche.coupe==2600&&dehors.coupe==9500&&
           std::abs(proche.niveau-.294f)<1e-6f&&dehors.niveau==.42f,"Masquage cockpit");
    {
        Claquements groupe,seul;
        std::array<Claquement,12> tirs{};
        Bloc douze{},un{};
        tirs.fill(proche);
        groupe.melanger(douze.data(),taille,tirs,1);
        tirs={};tirs[0]=proche;
        seul.melanger(un.data(),taille,tirs,1);
        for(unsigned i=0;i<un.size();++i)
            exiger(std::abs(douze[i]-6*un[i])<1e-6f,"Budget des six voix d'échappement");
    }
    {
        // La coupure de 40 ms libère l'attaque du coup dans le mix final.
        // Elle se termine même si la même consigne arrive plusieurs fois.
        Synthese moteur,mix;
        Bloc avant{},apres{};
        auto c=cible();
        c.effets=0;c.echappements={};
        for(int i=0;i<10;i++){
            moteur.rendre(avant.data(),taille,c);mix.rendre(apres.data(),taille,c);
        }
        p.coupure=.05f;
        c=cible();c.effets=0;
        p.coupure=0;
        auto seul=c;seul.echappements={};
        for(int i=0;i<2;i++){
            moteur.rendre(avant.data(),taille,seul);mix.rendre(apres.data(),taille,c);
        }
        exiger(ecart(avant,Bloc{},0)<.00001f&&ecart(apres,avant,0)>.01f,
               "Attaque masquée par le V12 en cockpit");
        for(int i=0;i<6;i++)moteur.rendre(avant.data(),taille,seul);
        exiger(ecart(avant,Bloc{},0)>.01f,"Coupure moteur prolongée");
    }
    Synthese s,temoin;
    Bloc b{},t{};
    auto comparer=[&](Consigne a){
        a.effets=0;
        s.rendre(b.data(),taille,a);
        a.echappements={};
        temoin.rendre(t.data(),taille,a);
        return ecart(b,t,0);
    };
    exiger(comparer(cible())>.0001f,"Détonation absente du bus moteur");
    for(int i=0;i<20;++i)comparer(cible());
    exiger(b==t,"Détonation répétée sans événement");
    ++e.numero;e.genre=2;
    exiger(comparer(cible())>.0001f,"Crépitement absent");
    ++e.numero;e.genre=3;
    comparer(cible(false));
    exiger(comparer(cible())==0,"Claquements rejoués après la pause");
    ++e.numero;
    exiger(comparer(cible())>.0001f,"Raté absent");
    ++e.numero;
    auto muet=cible();muet.moteurs=0;
    exiger(comparer(muet)==0&&comparer(cible())==0,"Échappement différé après coupure des moteurs");
    course.participants=5;
    for(int i=1;i<=3;++i){course.pilotes[i].regime=8000;course.pilotes[i].s=4+i;}
    auto& r=course.pilotes[4];
    r.s=998;r.d=-6;r.regime=9000;r.echappement=e;r.echappement.genre=1;
    auto gauche=cible();
    exiger(gauche.echappements[4].pan<-.6f&&gauche.echappements[4].niveau>.15f,
           "Quatrième moteur ou raccord de boucle incorrect");
    comparer(gauche);
    exiger(ecart(b,t,0)>2*ecart(b,t,1)&&ecart(b,t,0)>.0001f,"Panoramique échappement gauche");
    ++r.echappement.numero;r.d=6;
    comparer(cible(false));++r.echappement.numero;comparer(cible());
    exiger(ecart(b,t,1)>2*ecart(b,t,0)&&ecart(b,t,1)>.0001f,"Panoramique échappement droit");
    ++r.echappement.numero;r.civil=1;
    exiger(!cible().echappements[4].niveau,"Échappement attribué à un civil");
    r.civil=0;r.s=400;
    exiger(!cible().echappements[4].niveau,"Détonation lointaine non masquée");
    comparer(cible(false));++r.echappement.numero;comparer(cible());
    r.s=p.s;
    exiger(comparer(cible())==0,"Détonation ancienne entendue au rapprochement");
    {
        // Coupe de la démonstration : une autre voiture prend la première place.
        // Ses coups passés ne rejouent pas, le suivant s'entend.
        auto autre=cible();
        for(auto& c:autre.echappements)c.numero+=7;
        ++autre.oreille;
        exiger(comparer(autre)==0,"Claquements rejoués au changement de voiture écoutée");
        ++autre.echappements[0].numero;
        exiger(comparer(autre)>.0001f,"Claquement perdu après le changement de voiture");
    }
    std::puts("Échappement, 13 timbres Web, cockpit, distance, panoramique et coupure validés.");
}
void transmission(){
    Transmission t;
    constexpr int n=100000;
    std::atomic<bool> fini=false;
    std::thread jeu([&]{
        for(int i=1;i<=n;++i){
            Consigne c{};
            c.numero=i;c.choc=i;c.rivaux[10].droite=-i;
            c.echappements[11].numero=i;
            t.publier(c);
        }
        fini=true;
    });
    bool ordonne=true;
    uint64_t dernier=0;
    for(;;){
        const bool fin=fini.load();
        const auto& c=t.lire();
        ordonne&=c.numero>=dernier&&c.numero==uint64_t(c.choc)&&c.choc==-c.rivaux[10].droite&&c.numero==c.echappements[11].numero;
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
        if(i%10==0)for(auto& p:course.pilotes){
            auto& e=p.echappement;
            ++e.numero;e.genre=1+i/10%3;e.variante=i/10%7;e.force=1;
        }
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
// Explosion et incendie d'une voiture.
void explosions(){
    Course course;
    course.participants=2;
    auto& p=course.pilotes[0];auto& r=course.pilotes[1];
    p.regime=9000;p.s=10;p.vitesse=50;r.s=353;r.regime=0;
    auto cible=[&](bool actif=true){return ecouter(course,0,actif,1,4000,nullptr,true);};
    // Crête de chaque bloc, en regard d'un témoin qui n'entend rien sauter.
    Synthese s,temoin;
    Bloc b{},t{};
    auto ecartBloc=[&]{
        const auto c=cible();
        auto muet=c;muet.explosions={};muet.feu={};
        s.rendre(b.data(),taille,c);temoin.rendre(t.data(),taille,muet);
        float e=0;
        for(unsigned i=0;i<b.size();++i)e=std::max(e,std::abs(b[i]-t[i]));
        for(float x:b)exiger(std::isfinite(x)&&std::abs(x)<=.46f,"Explosion trop forte");
        return e;
    };
    for(int i=0;i<30;++i)exiger(ecartBloc()==0,"Un son sans explosion ni feu");
    // À 343 mètres, le son met une seconde : 93 blocs de 512 trames.
    r.explosions=1;
    float tot=0,tard=0;
    for(int i=0;i<90;++i)tot=std::max(tot,ecartBloc());
    for(int i=0;i<60;++i)tard=std::max(tard,ecartBloc());
    exiger(tot==0&&tard>.005f,"Retard du son d'une explosion lointaine");
    for(int i=0;i<340;++i)ecartBloc();
    exiger(ecartBloc()==0,"Explosion sans fin");
    // Sa propre voiture : plus fort que tout le reste, et une seule fois.
    p.explosions=1;p.epave=1;
    float propre=0;
    for(int i=0;i<40;++i)propre=std::max(propre,ecartBloc());
    exiger(propre>.15f&&propre>6*tard,"Explosion de sa voiture trop faible");
    for(int i=0;i<340;++i)ecartBloc();
    float moteur=0;
    for(float x:b)moteur=std::max(moteur,std::abs(x));
    exiger(ecartBloc()==0&&moteur<.02f,"Moteur d'une épave encore en marche");
    p.feu=1;
    float feu=0;
    for(int i=0;i<90;++i)feu=std::max(feu,ecartBloc());
    exiger(feu>.004f&&feu<.12f,"Ronflement de l'incendie");
    p.feu=0;
    for(int i=0;i<500;++i)ecartBloc();
    exiger(ecartBloc()==0,"Feu éteint encore audible");
    // Rien ne rejoue après une pause ni en changeant de voiture écoutée.
    p.explosions=2;
    for(int i=0;i<40;++i)s.rendre(b.data(),taille,cible(false));
    for(float x:b)exiger(x==0,"Explosion pendant la pause");
    for(int i=0;i<40;++i)temoin.rendre(t.data(),taille,cible(false));
    exiger(ecartBloc()==0,"Explosion rejouée à la reprise");
    p.explosions=3;
    auto c=cible();c.oreille=1;
    auto muet=c;muet.explosions={};
    s.rendre(b.data(),taille,c);temoin.rendre(t.data(),taille,muet);
    exiger(ecart(b,t,0)==0&&ecart(b,t,1)==0,"Ancienne explosion rejouée pour une autre voiture");
    // Hors de portée, elle est comptée sans être entendue.
    r.s=1500;r.explosions=2;
    c=cible();exiger(c.explosions[1].numero==2&&c.explosions[1].gauche==0,"Portée d'une explosion");
    std::printf("Explosion : crête %.3f sur sa voiture, %.4f à 343 m ; feu %.4f\n",propre,tard,feu);
}
}
int main()try{
    sousGroupes();passages();surfaces();avertisseurs();echappements();explosions();transmission();budget();return 0;
}catch(const std::exception& e){std::fprintf(stderr,"%s\n",e.what());return 1;}
