// Même programme hors ligne sous macOS et Windows. Ne crée aucune sortie.
// Tient la hauteur du V12 (fondamentale du cycle moteur : régime/120, comme
// frequenceCycle du jeu Web), le centre de la bande de gomme et l'identité
// du rendu quelle que soit la taille des blocs demandés par la sortie.
#ifdef _WIN32
#include "SonWin.hpp"
#else
#include "Son.hpp"
#endif
#include <cmath>
#include <memory>
#include <stdexcept>
#include <vector>
#include <cstdio>

namespace {
using namespace bitume;
using namespace bitume::acoustique;
// Pas d'assert : le contrôle doit tenir aussi quand NDEBUG est défini.
void exiger(bool ok,const char* cause){if(!ok)throw std::runtime_error(cause);}
std::vector<float> rendre(const Consigne& c,unsigned tailleBloc,unsigned secondes=2){
    auto synthese=std::make_unique<Synthese>();
    const unsigned trames=secondes*frequence;
    std::vector<float> sortie(2*size_t(trames));
    for(unsigned i=0;i<trames;){
        unsigned n=std::min(tailleBloc,trames-i);
        synthese->rendre(sortie.data()+2*size_t(i),n,c);
        i+=n;
    }
    return sortie;
}
double pic(const std::vector<float>& s,int freq){
    // Deuxième seconde, un canal, résolution 1 Hz.
    double x=0,y=0;
    for(unsigned j=0;j<frequence;++j){
        auto a=6.283185307179586*freq*j/frequence;
        const double f=s[2*(frequence+j)];
        x+=f*std::cos(a);y+=f*std::sin(a);
    }
    return std::hypot(x,y)*2/frequence;
}
// Les deux bancs désaccordés de 9 cents et le vibrato étalent chaque raie
// sur quelques hertz : mesurer l'énergie et le centre d'une petite bande.
// Fenêtre de Hann : les fuites d'une raie voisine ne remplissent pas les creux.
double raie(const std::vector<float>& s,int freq,unsigned seconde=1){
    double x=0,y=0;
    for(unsigned j=0;j<frequence;++j){
        const double a=6.283185307179586*j/frequence;
        const double f=s[2*(size_t(seconde)*frequence+j)]*(1-std::cos(a));
        x+=f*std::cos(a*freq);y+=f*std::sin(a*freq);
    }
    return std::hypot(x,y)*2/frequence;
}
struct Bande { double amplitude=0,centre=0; };
// Secondes de « debut » à « fin » exclue : une raie se mesure sur une seule,
// un bruit se moyenne sur plusieurs.
Bande bande(const std::vector<float>& s,int freq,int demi,unsigned debut=1,unsigned fin=2){
    double energie=0,moment=0;
    for(unsigned seconde=debut;seconde<fin;++seconde)for(int f=freq-demi;f<=freq+demi;++f){
        const double a=raie(s,f,seconde);
        energie+=a*a;moment+=a*a*f;
    }
    // Trois cases de Hann portent 1,5 fois l'énergie d'une raie pure.
    return {std::sqrt(energie/(1.5*(fin-debut))),moment/energie};
}
}
int main()try{
    static_assert(frequence==48000&&taille==512);
    Course course{};
    course.pilotes[0].regime=6000;
    Consigne c=ecouter(course,0,true,.8f);
    auto sortie=rendre(c,512);
    exiger(sortie==rendre(c,480)&&sortie==rendre(c,117),"Moteur dépendant de la taille des blocs");
    // Centre attendu d'une raie sur la seconde mesurée (de 1 à 2 s) : le banc
    // B, à +9 cents, porte 0,45² de l'énergie des deux bancs, et la crête du
    // vibrato lent (7 cents à 0,83 Hz) tombe au milieu de la fenêtre de Hann.
    double poids=0,cents=0;
    for(unsigned j=0;j<frequence;++j){
        const double t=1+double(j)/frequence,w=1-std::cos(6.283185307179586*j/frequence);
        cents+=w*w*(5*std::sin(6.283185307179586*5.7*t)+7*std::sin(6.283185307179586*.83*t));
        poids+=w*w;
    }
    const double accord=std::exp2((cents/poids+9*.45*.45/(.55*.55+.45*.45))/1200);
    std::printf("Centre attendu des raies : %+.2f %% (%+.1f cents).\n",100*(accord-1),1200*std::log2(accord));
    // Cycle de 50 Hz à 6 000 tr/min. Harmoniques 2 (vilebrequin), 6 (demi-ordre
    // d'un banc à l'autre) et 12 (allumage) : 100, 300 et 600 Hz. Les deux
    // dernières sont à la hauteur attendue à 0,25 % près (4 cents) ; la
    // première contient aussi le sous-grave du vilebrequin, sans désaccord ni
    // vibrato, qui la retient entre 100 Hz juste et la hauteur des bancs.
    // Entre deux harmoniques, seule reste la râpe.
    for(auto f:{100,300,600}){
        const auto raie=bande(sortie,f,f/100+2),creux=bande(sortie,f+25,f/100+2);
        std::printf("V12 6000 tr/min, %d Hz : %.6f, centre %.2f Hz (%+.2f %%), creux %.6f.\n",f,raie.amplitude,raie.centre,
                    100*(raie.centre/f-1),creux.amplitude);
        exiger(raie.amplitude>.008&&raie.amplitude>10*creux.amplitude,"Raie du V12 absente");
        exiger(f==100?raie.centre/f>.9995&&raie.centre/f<accord+.0005:std::abs(raie.centre/f-accord)<.0025,"Hauteur du V12");
    }
    // Les harmoniques impaires du cycle, plus faibles, signent la fondamentale
    // à régime/120 : sans elles le moteur sonnerait une octave plus haut.
    for(int f:{150,250,350,450}){
        const auto impaire=bande(sortie,f,5),voisine=bande(sortie,f+25,5);
        std::printf("V12 6000 tr/min, harmonique impaire à %d Hz : %.6f, creux %.6f.\n",f,impaire.amplitude,voisine.amplitude);
        exiger(impaire.amplitude>.0005&&impaire.amplitude>5*voisine.amplitude,"Harmonique impaire du cycle absente");
    }
    // Rien au-dessus de la bande utile : passe-bas du moteur et décimation.
    double aigu=0;
    for(int f=12000;f<24000;f+=97){const double a=pic(sortie,f);aigu=std::max(aigu,a);}
    std::printf("V12 6000 tr/min, plus forte composante au-delà de 12 kHz : %.8f.\n",aigu);
    exiger(aigu<.00002,"Composante au-dessus de la bande utile");
    // Gomme : bruit en bande centré sur la consigne, sans note tenue.
    c.moteurs=0;c.crissement=1;c.frequenceGomme=880;
    exiger(rendre(c,512)==rendre(c,480),"Gomme dépendante de la taille des blocs");
    // Bruit : huit secondes moyennées, sinon la mesure d'une seule seconde
    // s'écarte de 6 % d'un tirage à l'autre.
    sortie=rendre(c,512,9);
    const auto gomme=bande(sortie,880,100,1,9),octave=bande(sortie,1760,100,1,9),grave=bande(sortie,440,100,1,9);
    std::printf("Gomme 880 Hz : %.6f, centre %.1f Hz, 1 760 Hz %.6f, 440 Hz %.6f.\n",
                gomme.amplitude,gomme.centre,octave.amplitude,grave.amplitude);
    // Passe-bande de facteur 2,4 : à une octave du centre, la réponse
    // théorique vaut 1/√(1+2,4²×1,5²), soit 3,74 fois moins. Moyennée sur
    // ±100 Hz, la bande du centre pèse 3,5 fois celles des deux octaves.
    exiger(gomme.amplitude>.005&&std::abs(gomme.centre-880)<10,"Centre de la bande de gomme");
    for(double rapport:{gomme.amplitude/octave.amplitude,gomme.amplitude/grave.amplitude}){
        std::printf("Gomme, rapport du centre à l'octave : %.2f.\n",rapport);
        exiger(rapport>3.2&&rapport<3.8,"Forme de la bande de gomme");
    }
    double note=0;
    for(int f=780;f<=980;++f)note=std::max(note,pic(sortie,f));
    exiger(note<.25*gomme.amplitude,"Note tenue dans la gomme");
    for(int canal:{-1,1,2,3}){
        Consigne radio{};
        radio.station=canal;
        auto ref=rendre(radio,512);
        exiger(ref==rendre(radio,480)&&ref==rendre(radio,117),"Musique dépendante de la taille des blocs");
        exiger(pic(ref,200)>.0000001,"Musique absente");
    }
    std::puts("Titre, trois radios, moteur et pneus validés.");
    return 0;
}catch(const std::exception& e){std::fprintf(stderr,"%s\n",e.what());return 1;}
