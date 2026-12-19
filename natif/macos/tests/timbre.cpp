// Timbre des sources reprises du graphe Web, hors ligne et sans sortie audio.
// xcrun clang++ -O3 -std=c++20 -Wall -Wextra -Werror -I natif/macos natif/macos/tests/timbre.cpp \
//     -framework AudioToolbox -o "$BUILD/timbre"
// Sous Windows : -include SonWin.hpp, comme tests/son.cpp.
#ifndef _WIN32
#include "../Son.hpp"
#endif
#include <chrono>
#include <complex>
#include <memory>
#include <stdexcept>
#include <vector>

namespace {
using namespace bitume;
using namespace bitume::acoustique;
using Mix=std::vector<float>;
constexpr double pi=3.14159265358979323846;
void exiger(bool ok,const char* s){if(!ok)throw std::runtime_error(s);}
bool proche(double a,double b,double tolerance){return std::abs(a-b)<=tolerance;}

Mix rendre(const Consigne& c,unsigned trames=2*frequence,unsigned bloc=taille){
    auto s=std::make_unique<Synthese>();
    Mix x(2*trames);
    for(unsigned i=0;i<trames;){
        const unsigned n=std::min(bloc,trames-i);
        s->rendre(x.data()+2*i,n,c);
        i+=n;
    }
    return x;
}
// Amplitude à la fréquence f sur la dernière seconde du canal gauche,
// fenêtre de Hann, résolution de 1 Hz.
double raie(const Mix& s,double f){
    const unsigned debut=unsigned(s.size()/2)-frequence;
    double x=0,y=0;
    for(unsigned j=0;j<frequence;++j){
        const double a=2*pi*j/frequence,v=s[2*(debut+j)]*(1-std::cos(a));
        x+=v*std::cos(a*f);y+=v*std::sin(a*f);
    }
    return std::hypot(x,y)*2/frequence;
}
// Spectre de la dernière seconde du canal gauche, fenêtre de Hann, complétée
// de zéros jusqu'à 65 536 points. energie(de, a) somme la bande [de, a[ :
// une raie pure d'amplitude A y pèse 1,5 A².
struct Spectre {
    static constexpr unsigned n=65536;
    std::vector<double> puissance;
    explicit Spectre(const Mix& s):puissance(n/2+1){
        std::vector<std::complex<double>> z(n);
        const unsigned debut=unsigned(s.size()/2)-frequence;
        for(unsigned j=0;j<frequence;++j)z[j]=s[2*(debut+j)]*(1-std::cos(2*pi*j/frequence));
        for(unsigned i=1,j=0;i<n;++i){
            unsigned bit=n>>1;
            for(;j&bit;bit>>=1)j^=bit;
            j^=bit;
            if(i<j)std::swap(z[i],z[j]);
        }
        for(unsigned l=2;l<=n;l<<=1){
            const std::complex<double> w=std::polar(1.,-2*pi/l);
            for(unsigned i=0;i<n;i+=l){
                std::complex<double> k=1;
                for(unsigned j=0;j<l/2;++j,k*=w){
                    const auto u=z[i+j],v=z[i+j+l/2]*k;
                    z[i+j]=u+v;z[i+j+l/2]=u-v;
                }
            }
        }
        const double echelle=4./(double(frequence)*frequence)*frequence/n;
        for(unsigned i=0;i<=n/2;++i)puissance[i]=std::norm(z[i])*echelle;
    }
    double energie(double de,double a)const{
        double e=0;
        for(unsigned i=unsigned(std::ceil(de*n/frequence));i<a*n/frequence&&i<=n/2;++i)e+=puissance[i];
        return e;
    }
};
// Passe-haut de Butterworth d'ordre 4 à 300 Hz : petits haut-parleurs.
Mix petitsHautParleurs(Mix y){
    for(double q:{.54119610,1.30656296}){
        const double w=2*pi*300/frequence,c=std::cos(w),alpha=std::sin(w)/(2*q);
        const double b0=(1+c)/2/(1+alpha),b1=-(1+c)/(1+alpha),a1=-2*c/(1+alpha),a2=(1-alpha)/(1+alpha);
        for(int canal=0;canal<2;++canal){
            double x1=0,x2=0,y1=0,y2=0;
            for(size_t i=canal;i<y.size();i+=2){
                const double v=y[i],s=b0*v+b1*x1+b0*x2-a1*y1-a2*y2;
                x2=x1;x1=v;y2=y1;y1=s;y[i]=float(s);
            }
        }
    }
    return y;
}

void onde(){
    // Relevés sur src/son.js : spectreMoteur(64) en Float32, puis l'onde de
    // ondeMoteur() sommée en double sur 4 096 points et ramenée à une crête
    // de 1, comme createPeriodicWave.
    const auto& o=OndeMoteur::banque();
    constexpr unsigned rangs[]={1,2,4,6,12,24,64};
    constexpr double spectre[]={.10476496070623398,.2812996804714203,.44059503078460693,.9660904407501221,
        .6824178099632263,.252532958984375,.08726629614830017};
    for(int i=0;i<7;++i)exiger(proche(o.spectre[rangs[i]],spectre[i],1e-7),"Spectre du cycle différent du Web");
    constexpr unsigned positions[]={0,1,100,777,1024,2048,3000,4095};
    constexpr double valeurs[]={-.627762392,-.603053875,.178455832,-.638507128,.339583442,-.620784466,
        -.175926137,-.651301377};
    for(int i=0;i<8;++i)exiger(proche(o.cycle[positions[i]],valeurs[i],2e-6),"Onde du cycle différente du Web");
    double pic=0,puissance=0;
    for(unsigned i=0;i<OndeMoteur::points;++i)pic=std::max(pic,std::abs(double(o.cycle[i])));
    for(unsigned k=1;k<=OndeMoteur::harmoniques;++k)puissance+=.5*o.spectre[k]*o.spectre[k];
    exiger(proche(pic,1,1e-6)&&proche(o.efficace,.47987284854534795,1e-6)&&
           proche(std::sqrt(puissance)/o.efficace,2.2588805830813037,1e-5)&&o.cycle[OndeMoteur::points]==o.cycle[0],
           "Normalisation de l'onde différente du Web");
    // Les demi-ordres (6, 18…) et les ordres d'allumage (12, 24…) dominent.
    for(unsigned k=1;k<=OndeMoteur::harmoniques;++k)
        exiger(o.spectre[k]<=o.spectre[6]&&(k%6==0||o.spectre[k]<o.spectre[12]),"Hiérarchie des harmoniques");
    // courbeTanh(2,2) lue comme un WaveShaper : bornes, symétrie, valeur médiane.
    exiger(o.saturer(3)==1&&o.saturer(-3)==-1&&proche(o.saturer(0),0,2e-6)&&
           proche(o.saturer(.5f),std::tanh(1.1)/std::tanh(2.2),2e-6)&&
           proche(o.saturer(-.25f),-std::tanh(.55)/std::tanh(2.2),2e-6),"Saturation différente du Web");
    std::puts("Onde du cycle, spectre de 64 harmoniques et saturation identiques au Web.");
}
void filtres(){
    // Valeurs attendues des nœuds BiquadFilter aux points où la formule
    // donne un gain exact.
    Biquad f;
    f.regler(Biquad::Crete,210,.9,6.5);
    exiger(proche(f.reponse(210),std::pow(10,6.5/20),1e-4)&&proche(f.reponse(4),1,1e-3)&&proche(f.reponse(12000),1,2e-3),"Crête");
    f.regler(Biquad::PasseBas,3000,.7);
    exiger(proche(f.reponse(3000),std::pow(10,.7/20),1e-4)&&proche(f.reponse(20),1,1e-3)&&f.reponse(12000)<.05,"Passe-bas");
    f.regler(Biquad::PasseHaut,32,.7);
    exiger(proche(f.reponse(32),std::pow(10,.7/20),2e-3)&&proche(f.reponse(2000),1,1e-3)&&f.reponse(4)<.02,"Passe-haut");
    f.regler(Biquad::PasseBande,2600,.9);
    exiger(proche(f.reponse(2600),1,1e-4)&&f.reponse(260)<.12&&f.reponse(20000)<.12,"Passe-bande");
    f.regler(Biquad::PlateauAigu,4200,.7,-4);
    exiger(proche(f.reponse(4200),std::pow(10,-2./20),1e-4)&&proche(f.reponse(23990),std::pow(10,-4./20),1e-3)&&
           proche(f.reponse(60),1,1e-3),"Plateau aigu");
    // La cellule transposée suit la réponse calculée, même après un glissement.
    f.regler(Biquad::PasseBas,900,.7);
    for(int i=0;i<4000;++i)f.filtrer(float(std::sin(2*pi*1500*i/frequence)));
    f.regler(Biquad::PasseBas,3000,.7);
    for(double hz:{1000.,3000.,6000.}){
        double x=0,y=0;
        for(int i=0;i<2*int(frequence);++i){
            const double a=2*pi*hz*i/frequence,v=f.filtrer(float(std::sin(a)));
            if(i>=int(frequence)){x+=v*std::cos(a);y+=v*std::sin(a);}
        }
        exiger(proche(std::hypot(x,y)*2/frequence,f.reponse(hz),2e-4),"Cellule biquadratique");
    }
    // Voix d'un rival, chaîne linéaire : chaque harmonique vaut le spectre du
    // Web multiplié par les réponses de la crête à 170 Hz et du passe-bas.
    const auto& o=OndeMoteur::banque();
    const float regime=8160,gaz=.55f;
    Voix v;
    Mix x(2*2*frequence);
    v.melanger(x.data(),2*frequence,{regime,1,1,gaz},o);
    Biquad corps,pb;
    corps.regler(Biquad::Crete,170,1.1,5);
    pb.regler(Biquad::PasseBas,.75*std::clamp(700+2600*gaz+.22*regime,600.,6500.),.8);
    for(unsigned k:{2u,6u,12u,24u,48u}){
        const double hz=k*regime/120.,prevu=o.spectre[k]/2.2588805830813037*.9*niveauRival*corps.reponse(hz)*pb.reponse(hz);
        exiger(proche(raie(x,hz)/prevu,1,2e-3),"Voix de rival différente du graphe Web");
    }
    // Rival qui approche : le Doppler monte la hauteur de 9 %, le passe-bas
    // reste celui du régime réel, comme la coupure du Web.
    Voix approche;
    Mix y(2*2*frequence);
    approche.melanger(y.data(),2*frequence,{regime*1.09f,1,1,gaz,regime},o);
    for(unsigned k:{6u,12u,24u,48u}){
        const double hz=k*regime*1.09/120.,prevu=o.spectre[k]/2.2588805830813037*.9*niveauRival*corps.reponse(hz)*pb.reponse(hz);
        exiger(proche(raie(y,hz)/prevu,1,3e-3),"Coupure du rival déplacée par le Doppler");
    }
    std::puts("Cinq types de filtres Web et voix de rival conformes au graphe, Doppler compris.");
}
// Niveau d'une raie pure après la sortie, en décibels.
double sortie(double hz,float aigus,bool portable){
    Equilibre e;
    Mix x(2*frequence);
    for(unsigned i=0;i<frequence;++i)x[2*i]=x[2*i+1]=.1f*float(std::sin(2*pi*hz*i/frequence));
    for(unsigned i=0;i<frequence;i+=taille)e.appliquer(x.data()+2*i,std::min(taille,frequence-i),aigus,portable);
    double a=0,b=0;
    for(unsigned i=frequence/2;i<frequence;++i){a+=x[2*i]*std::cos(2*pi*hz*i/frequence);b+=x[2*i]*std::sin(2*pi*hz*i/frequence);}
    return 20*std::log10(std::hypot(a,b)*4/frequence/.1);
}
void equilibre(){
    // Neutre : les échantillons passent sans la moindre retouche.
    Equilibre e;
    Mix x(2*4096);
    for(size_t i=0;i<x.size();++i)x[i]=float(std::sin(.37*double(i)))*.8f;
    const Mix avant=x;
    e.appliquer(x.data(),4096,1,false);
    exiger(x==avant,"Sortie retouchée sans réglage");
    // Portable : grave inchangé, première octave rendue plus haut, aigu retenu.
    exiger(proche(sortie(60,1,true),0,.2)&&proche(sortie(380,1,true),Equilibre::renfort,.4)&&
           proche(sortie(10000,1,true),-Equilibre::compensation,.3),"Équilibre du portable");
    // Curseur au minimum : l'aigu tombe, le corps du moteur reste.
    exiger(proche(sortie(150,0,false),0,.3)&&proche(sortie(12000,0,false),-Equilibre::attenuation,.4)&&
           sortie(4000,.5f,false)<sortie(4000,.8f,false)-2,"Réglage des aigus");
    // Réglage changé en pleine lecture : aucun saut d'un échantillon au suivant.
    Mix y(2*frequence);
    for(unsigned i=0;i<frequence;++i)y[2*i]=y[2*i+1]=.5f*float(std::sin(2*pi*200*i/frequence));
    for(unsigned i=0;i<frequence;i+=taille)
        e.appliquer(y.data()+2*i,std::min(taille,frequence-i),(i/taille)%16<8?1.f:.3f,(i/taille)%24<8);
    float saut=0;
    for(unsigned i=1;i<frequence;++i)saut=std::max(saut,std::abs(y[2*i]-y[2*i-2]));
    // La pente de la sinusoïde, 3 dB de renfort compris, ne dépasse pas 0,0185.
    exiger(saut<.0195f,"Claquement au changement de réglage");
    // Retour au neutre : de nouveau aucune retouche.
    e.appliquer(y.data(),frequence,1,false);
    x=avant;e.appliquer(x.data(),4096,1,false);
    exiger(x==avant,"Retour au neutre incomplet");
    std::puts("Équilibre de sortie : neutre exact, portable et curseur des aigus conformes, sans claquement.");
}
void moteur(){
    Course course;
    course.participants=1;
    Contact sol;
    sol.gaz=1;
    auto& p=course.pilotes[0];
    for(int rpm:{6000,12000}){
        p.regime=float(rpm);
        auto c=ecouter(course,0,true,1,1000,&sol);
        c.effets=0;
        const auto son=rendre(c);
        const Spectre brut(son),petit(petitsHautParleurs(son));
        const int tour=rpm/60; // fréquence du vilebrequin, deux fois celle du cycle
        auto bande=[&](const Spectre& s,double hz){
            const double demi=hz*.012+2;
            return s.energie(hz-demi,hz+demi);
        };
        // Demi-ordres d'un banc à l'autre (harmoniques 6 et 18 du cycle) et
        // ordres d'allumage (12 et 24) : ordres 3, 9, 6 et 12 du vilebrequin.
        const double total=brut.energie(20,16000);
        for(int ordre:{3,9,6,12}){
            const double part=bande(brut,ordre*tour)/total;
            std::printf("V12 %d tr/min, ordre %d du vilebrequin (%d Hz) : %.2f %% de l'énergie\n",rpm,ordre,ordre*tour,100*part);
            exiger(part>.004,"Demi-ordre ou ordre d'allumage absent");
        }
        // Pente : l'énergie décroît d'octave en octave au-dessus de 500 Hz.
        constexpr int bornes[]={500,1000,2000,4000,8000,16000};
        double octaves[5];
        for(int i=0;i<5;++i)octaves[i]=brut.energie(bornes[i],bornes[i+1])/total;
        std::printf("V12 %d tr/min, énergie par octave de 500 Hz à 16 kHz : %.3f %.3f %.4f %.5f %.6f %%\n",rpm,
                    100*octaves[0],100*octaves[1],100*octaves[2],100*octaves[3],100*octaves[4]);
        for(int i=1;i<5;++i)exiger(octaves[i]<octaves[i-1],"Pente spectrale du V12");
        // Passe-bas du moteur à 7,8 kHz au plus : presque rien au-dessus de 8 kHz.
        exiger(octaves[3]<.08&&octaves[4]<.1*octaves[3]&&octaves[4]<.005,"Aigu du V12 hors de la bande utile");
        // Rien au-delà : ni repliement de la saturation, ni raie isolée.
        double residu=0;
        for(unsigned i=unsigned(12000.*Spectre::n/frequence);i<=Spectre::n/2;++i)residu=std::max(residu,std::sqrt(brut.puissance[i]));
        std::printf("V12 %d tr/min, plus forte composante au-delà de 12 kHz : %.1f dB sous la crête du mélange\n",
                    rpm,20*std::log10(.15/residu));
        exiger(residu<.15*1e-3,"Composante au-dessus de la bande utile");
        // Petits haut-parleurs : les trois raies de l'ancienne synthèse
        // (ordres 3, 6 et 12) ne portent plus toute l'énergie. Les ordres
        // intermédiaires gardent la hauteur perçue au tour du vilebrequin.
        const double filtre=petit.energie(20,16000);
        double anciennes=0,intermediaires=0;
        for(int ordre=1;ordre*tour<4000;++ordre){
            const double e=bande(petit,ordre*tour);
            (ordre==3||ordre==6||ordre==12?anciennes:intermediaires)+=e;
        }
        std::printf("V12 %d tr/min derrière 300 Hz : ordres 3, 6 et 12 %.1f %%, autres ordres entiers %.1f %% de l'énergie\n",
                    rpm,100*anciennes/filtre,100*intermediaires/filtre);
        exiger(intermediaires>.15*filtre&&anciennes<.85*filtre,"Énergie concentrée dans les anciennes raies");
        // Deux ordres consécutifs au moins au-dessus de 300 Hz : leur écart
        // donne la fondamentale manquante.
        int voisins=0;
        for(int ordre=1;ordre*tour<3000;++ordre)
            if(ordre*tour>=300&&bande(petit,ordre*tour)>.01*filtre&&bande(petit,(ordre+1)*tour)>.01*filtre)++voisins;
        exiger(voisins>=2,"Aucune paire d'ordres voisins derrière 300 Hz");
    }
    // Gaz coupé : moins de niveau et moins d'aigu qu'à pleine charge.
    p.regime=9000;
    auto plein=ecouter(course,0,true,1,1000,&sol);
    sol.gaz=0;
    auto coupe=ecouter(course,0,true,1,1000,&sol);
    plein.effets=coupe.effets=0;
    const Spectre a(rendre(plein)),b(rendre(coupe));
    const double ea=a.energie(20,12000),eb=b.energie(20,12000);
    const double aiguA=a.energie(2000,12000)/ea,aiguB=b.energie(2000,12000)/eb;
    std::printf("V12 9000 tr/min, gaz coupé : %.1f dB sous le plein gaz, aigu %.2f %% contre %.2f %%\n",
                10*std::log10(ea/eb),100*aiguB,100*aiguA);
    exiger(eb<.45*ea&&aiguB<aiguA,"Le passe-bas ne suit pas les gaz");
    // Depuis l'extérieur : plus d'échappement à 210 Hz, moins d'admission.
    sol.gaz=1;p.regime=5040; // harmonique 5 du cycle à 210 Hz
    auto dedans=ecouter(course,0,true,1,1000,&sol,true),dehors=ecouter(course,0,true,1,1000,&sol,false);
    dedans.effets=dehors.effets=0;
    exiger(dedans.dedans&&!dehors.dedans,"Écoute intérieure non transmise");
    const Spectre i(rendre(dedans,3*frequence)),e(rendre(dehors,3*frequence));
    std::printf("V12 5040 tr/min, bande de 180 à 240 Hz : %.2f dB de plus dehors que dedans\n",
                10*std::log10(e.energie(180,240)/i.energie(180,240)));
    exiger(e.energie(180,240)>1.2*i.energie(180,240),"Résonance d'échappement extérieure");
    std::puts("V12 : demi-ordres, pente, bande utile, petits haut-parleurs, gaz et écoute validés.");
}
void bruits(){
    Course course;
    course.participants=1;
    Contact sol;
    auto& p=course.pilotes[0];
    p.regime=9600;p.vitesse=60;sol.gaz=1;
    auto effets=[&](float pluie=0){
        auto c=ecouter(course,pluie,true,1,1000,&sol);c.moteurs=0;return c;
    };
    auto ecart=[](Mix a,const Mix& b){for(size_t i=0;i<a.size();++i)a[i]-=b[i];return a;};
    const auto vent=rendre(effets()),vent3=rendre(effets(),3*frequence);
    // Air au casque : large bande au-dessus de 110 Hz, plus seulement un grondement.
    const Spectre sv(vent);
    const double ev=sv.energie(20,16000);
    const double grave=sv.energie(20,250)/ev,medium=sv.energie(250,4500)/ev,haut=sv.energie(8000,16000)/ev;
    std::printf("Vent à 60 m/s : %.1f %% sous 250 Hz, %.1f %% de 250 à 4 500 Hz, %.2f %% au-delà de 8 kHz\n",100*grave,100*medium,100*haut);
    exiger(grave<.25&&medium>.7&&haut<.02,"Vent hors de sa bande");
    // Pluie : grondement, souffle médium et crépitement aigu ensemble.
    const Spectre pluie(ecart(rendre(effets(1)),vent));
    const double ep=pluie.energie(20,20000);
    const double basse=pluie.energie(20,500)/ep,milieu=pluie.energie(500,2500)/ep,aigue=pluie.energie(2500,12000)/ep,
                 sifflement=pluie.energie(12000,20000)/ep;
    std::printf("Pluie : %.1f %% sous 500 Hz, %.1f %% de 500 à 2 500 Hz, %.1f %% de 2 500 à 12 000 Hz, %.1f %% au-delà\n",
                100*basse,100*milieu,100*aigue,100*sifflement);
    exiger(basse>.005&&milieu>.08&&aigue>.4&&sifflement<.25,"Pluie sans ses trois bandes");
    {
        // Les trois bandes lisent trois bruits indépendants, comme les trois
        // lectures décalées du Web : leurs puissances s'ajoutent. Filtrées
        // dans le même bruit, elles se retrancheraient de 4 dB entre 250 et
        // 500 Hz, où le grondement et le souffle sont en opposition.
        Biquad aigu,medium,grave;
        aigu.regler(Biquad::PasseBande,4600,.35);
        medium.regler(Biquad::PasseBande,1300,.45);
        grave.regler(Biquad::PasseBas,420,.7);
        const double ga=.32+.22,gm=.1+.3,gg=.04+.3;
        auto prevue=[&](double de,double a){
            double e=0;
            for(double f=de+.5;f<a;f+=1){
                const double x=ga*aigu.reponse(f),y=gm*medium.reponse(f),z=gg*grave.reponse(f);
                e+=x*x+y*y+z*z;
            }
            return e;
        };
        const double reference=pluie.energie(100,16000)/prevue(100,16000);
        constexpr int bornes[]={100,250,500,1000,2000,4000,8000,16000};
        std::printf("Pluie, écart au graphe Web par bande de 100 Hz à 16 kHz :");
        for(int i=0;i<7;++i){
            const double ecartDb=10*std::log10(pluie.energie(bornes[i],bornes[i+1])/(reference*prevue(bornes[i],bornes[i+1])));
            std::printf(" %+.2f",ecartDb);
            exiger(std::abs(ecartDb)<1,"Bandes de la pluie corrélées ou mal dosées");
        }
        std::puts(" dB");
    }
    // Eau chassée par les pneus : bande médium, plus sourde depuis le poste.
    sol.roulement=1;
    const Spectre mouille(ecart(rendre(effets()),vent));
    sol.roulement=0;
    const double em=mouille.energie(20,20000);
    std::printf("Route mouillée : %.1f %% de 700 à 8 000 Hz, %.1f %% au-delà de 12 kHz\n",
                100*mouille.energie(700,8000)/em,100*mouille.energie(12000,20000)/em);
    exiger(mouille.energie(700,8000)>.6*em&&mouille.energie(12000,20000)<.15*em,"Eau chassée hors de sa bande");
    // Gomme : deux bandes de crête unitaire dans le même bruit, comme
    // bruitPneus. Le niveau suit le gain du Web et la largeur de la bande.
    auto bande=[](double centre,double q){
        Biquad f;
        f.regler(Biquad::PasseBande,centre,q);
        double e=0;
        for(double hz=.5;hz<frequence/2;hz+=1){const double h=f.reponse(hz);e+=h*h;}
        // Bruit uniforme de valeur efficace 1/√3, gain 0,15 du mixeur.
        return .15*niveauGomme*std::sqrt(e/(frequence/2)/3);
    };
    auto efficace=[](const Mix& g){
        double e=0;
        for(size_t k=g.size()/2;k<g.size();++k)e+=double(g[k])*g[k];
        return std::sqrt(e/(g.size()/2));
    };
    struct Cas { float derive,patinage,blocage;int centre;double q,gain,web; };
    double pleine=0;
    // Dernière colonne : niveau du graphe Web rapporté à la dérive pleine.
    for(auto cas:{Cas{1.65f,0,0,1630,4.8,1,0},Cas{0,1,0,850,4,.41/.515,-3.96},Cas{0,0,1,3200,4,.39/.515,1.09}}){
        sol.derive=cas.derive;sol.patinage=cas.patinage;sol.blocage=cas.blocage;
        const auto c=effets();
        exiger(std::abs((cas.derive>0?c.frequenceGomme:c.frequenceLongitudinale)-cas.centre)<1,"Centre de la bande de gomme");
        const auto g=ecart(rendre(c,3*frequence),vent3);
        const Spectre sg(g);
        const double eg=sg.energie(100,12000),coeur=sg.energie(cas.centre*.75,cas.centre*1.33)/eg;
        double raieMax=0;
        for(unsigned k=unsigned(cas.centre*.75*Spectre::n/frequence);k<cas.centre*1.33*Spectre::n/frequence;++k)
            raieMax=std::max(raieMax,std::sqrt(sg.puissance[k]*Spectre::n/frequence));
        const double niveau=efficace(g),prevu=cas.gain*bande(cas.centre,cas.q);
        if(!pleine)pleine=prevu;
        std::printf("Gomme à %d Hz : %.1f %% de l'énergie dans la bande, niveau %.4f pour %.4f prévu "
                    "(%+.2f dB sur la dérive pleine, Web %+.2f), plus forte raie %.5f\n",
                    cas.centre,100*coeur,niveau,prevu,20*std::log10(prevu/pleine),cas.web,raieMax);
        exiger(coeur>.55&&raieMax<.25*niveau,"Gomme hors bande ou note tenue");
        exiger(std::abs(20*std::log10(niveau/prevu))<.7,"Niveau de la gomme différent du graphe");
        exiger(std::abs(20*std::log10(prevu/pleine)-cas.web)<.05,"Loi de niveau de la gomme différente du Web");
    }
    {
        // Freinage en dérive : les deux bandes s'entendent ensemble.
        sol.derive=1.65f;sol.patinage=0;sol.blocage=1;
        const auto c=effets();
        exiger(c.crissement>.99f&&c.longitudinal>.75f,"Efforts latéral et longitudinal confondus");
        const Spectre deux(ecart(rendre(c,3*frequence),vent3));
        const double e=deux.energie(100,12000),lateral=deux.energie(1630*.85,1630*1.18)/e,
                     longitudinal=deux.energie(3200*.85,3200*1.18)/e;
        std::printf("Dérive et blocage ensemble : %.1f %% de l'énergie autour de 1 630 Hz, %.1f %% autour de 3 200 Hz\n",
                    100*lateral,100*longitudinal);
        exiger(lateral>.2&&longitudinal>.2,"Une seule bande de gomme à la fois");
        sol.derive=sol.blocage=0;
    }
    std::puts("Vent large bande, pluie à trois bandes indépendantes, eau chassée et gomme à deux bandes validés.");
}
void charge(){
    // Douze voitures à 13 000 tr/min, pluie, dérive, vibreurs, impacts,
    // claquements, cinq klaxons et la radio : ni écrêtage ni valeur non finie.
    Course course;
    for(int i=0;i<12;i++){
        auto& p=course.pilotes[i];
        p.regime=13000;p.s=i*2;p.d=i%2==0?1:-1;p.vitesse=75;
    }
    Contact sol{1,1.8f,0,1,1,1,0,1,0};
    for(int station:{0,2}){
        auto s=std::make_unique<Synthese>();
        std::array<float,2*taille> b;
        float pic=0;
        double best=1e30;
        for(int essai=0;essai<3;++essai){
            constexpr int blocs=1000;
            const auto debut=std::chrono::steady_clock::now();
            for(int i=0;i<blocs;++i){
                course.pilotes[0].s=i%24;sol.numero=i/10;
                if(i%10==0)for(auto& p:course.pilotes){
                    auto& e=p.echappement;
                    ++e.numero;e.genre=1+i/10%3;e.variante=i/10%7;e.force=1;
                }
                if(i%100==0)for(int k=0;k<5;++k)s->klaxons.jouer(1+k%3,1,k*.4f-.8f);
                auto c=ecouter(course,1,true,1,1000,&sol);
                c.station=station;
                s->rendre(b.data(),taille,c);
                for(float x:b){
                    exiger(std::isfinite(x),"Valeur non finie");
                    pic=std::max(pic,std::abs(x));
                }
            }
            best=std::min(best,std::chrono::duration<double,std::micro>(std::chrono::steady_clock::now()-debut).count()/blocs);
        }
        const double part=best*frequence*1e-4/taille;
        std::printf("Pleine charge %s : crête %.4f, %.1f µs par bloc (%.2f %% du temps réel)\n",
                    station?"avec la radio":"sans radio",pic,best,part);
        // Mixeur borné à 0,15 par tanh, radio bornée à −6 dBFS par son limiteur.
        exiger(station?pic<.67f:pic<=.15f,"Écrêtage à pleine charge");
        exiger(pic>.1f,"Pleine charge silencieuse");
        exiger(part<3,"Synthèse trop coûteuse");
    }
    std::puts("Pleine charge sans écrêtage et coût sous 3 % validés.");
}
// Six secondes de course dont la consigne change à chaque image (800 trames) :
// passages de rapport, glisse, vibreur, impacts, claquements, klaxon, trois
// rivaux dont un qui sort de portée et un qui arrive, radio, une pause et un
// silence demandé par le jeu. Les blocs de la sortie ne coupent pas aux
// mêmes endroits d'une taille à l'autre ; seules les images sont communes.
Mix scenario(unsigned bloc){
    constexpr unsigned image=800,images=360;
    auto s=std::make_unique<Synthese>();
    Course course;
    course.participants=4;
    Contact sol;
    Mix x(2*size_t(image)*images);
    unsigned position=0;
    for(unsigned k=0;k<images;++k){
        const float t=k/60.f,cycle=std::fmod(t,1.5f);
        auto& p=course.pilotes[0];
        p.regime=cycle<.05f?12600-3800*(cycle/.05f):8800+3800*((cycle-.05f)/1.45f);
        p.coupure=cycle<.05f&&k>10?.05f:0;
        p.vitesse=40+5*t;p.s=100+50*t;p.lacet=.1f*std::sin(t);
        sol=Contact{};
        sol.gaz=t>=4&&t<4.3f?0:1;sol.roulement=.7f;
        if(t>=.2f&&t<.5f)sol.patinage=.8f;
        if(t>=1&&t<1.6f)sol.derive=1.4f;
        if(t>=4&&t<4.3f)sol.blocage=1;
        if(t>=1.8f&&t<2.1f)sol.vibreurG=1;
        sol.numero=t>=5?2:t>=2.9f?1:0;sol.choc=.8f;
        auto& e=p.echappement;
        e.numero=unsigned(t/1.5f)+(t>=4?1:0);e.genre=t>=4&&t<4.1f?2:1;e.force=1;e.variante=int(e.numero%4);e.hauteur=1;
        auto& r1=course.pilotes[1];
        r1.s=p.s-30+10*t;r1.d=-3;r1.regime=9000+2500*std::sin(2*t);r1.vitesse=p.vitesse+10;
        r1.coupure=t>=2.5f&&t<2.55f?.05f:0;r1.feuStop=t>=3.6f&&t<4;
        r1.echappement.numero=t>=2.5f?1:0;r1.echappement.genre=1;r1.echappement.force=1;
        auto& r2=course.pilotes[2];
        r2.s=p.s+5+(t>3?40*(t-3):0);r2.d=3;r2.regime=10500;r2.vitesse=p.vitesse+(t>3?40:0);
        auto& r3=course.pilotes[3];
        r3.s=p.s+(t<4.5f?200:60-30*(t-4.5f));r3.d=-1;r3.regime=7600+300*t;r3.vitesse=p.vitesse-30;
        auto c=ecouter(course,.6f,!(t>=2.2f&&t<2.6f),1,4000,&sol,!(t>=1.5f&&t<3.5f));
        c.station=t>=3?1:0;c.general=1;
        if(t>=4.8f&&t<5.3f){c.gain=0;c.general=0;c.changement=false;} // Son::taire
        if(k==30||k==200)s->klaxons.jouer(1+k%3,1,k==30?-.5f:.5f);
        for(unsigned fait=0;fait<image;){
            const unsigned n=std::min(bloc-position%bloc,image-fait);
            s->rendre(x.data()+2*size_t(position),n,c);
            position+=n;fait+=n;
        }
    }
    return x;
}
void blocs(){
    const auto reference=scenario(512);
    double energie=0;
    unsigned muets=0;
    for(size_t i=0;i<reference.size();i+=2){
        exiger(std::isfinite(reference[i])&&std::isfinite(reference[i+1]),"Valeur non finie");
        energie+=double(reference[i])*reference[i];
        muets+=reference[i]==0&&reference[i+1]==0;
    }
    // La pause (2,2 à 2,6 s) et le silence demandé (4,8 à 5,3 s) rendent
    // des zéros une fois leur fondu de 124 ms terminé.
    std::printf("Scénario de 6 s : %.3f s de zéros.\n",double(muets)/frequence);
    exiger(energie>0&&muets>.4*frequence&&muets<.9*frequence,"Scénario sans son ou sans pause");
    for(unsigned bloc:{480u,441u,117u,37u,1u})
        exiger(scenario(bloc)==reference,"Rendu dépendant de la taille des blocs");
    std::puts("Rendu identique en blocs de 512, 480, 441, 117, 37 et 1 trame, pause et reprise comprises.");
}
}
int main()try{
    onde();filtres();equilibre();moteur();bruits();charge();blocs();return 0;
}catch(const std::exception& e){std::fprintf(stderr,"%s\n",e.what());return 1;}
