// xcrun clang++ -O3 -std=c++20 -Wall -Wextra -Werror -I. tests/radio.cpp -framework AudioToolbox -o "$build/test-radio"
// Hors ligne, sans création d'AudioQueue ni sortie vers un périphérique.
#include "../Son.hpp"
#include <chrono>
#include <cstdio>
#include <stdexcept>
#include <string_view>

namespace {
using namespace bitume;
using namespace bitume::acoustique;
using Bloc=std::array<float,2*taille>;
void exiger(bool ok,const char* message){if(!ok)throw std::runtime_error(message);}
struct Partition {
    uint32_t empreinte=2166136261u;
    int total=0,pas=0,tempo=126;
    void inscrire(std::initializer_list<int> valeurs){
        ++total;
        for(int x:valeurs)empreinte=(empreinte^uint32_t(x))*16777619u;
    }
    void frappe(char sorte){inscrire({2,pas,sorte});}
    void note(Radio::Onde onde,int midi,float duree,float niveau,float coupure,float attaque=.008f,
              bool echo=false,float cents=0){
        inscrire({1,pas,int(onde),midi,int(std::round(100*duree*tempo/15)),int(std::round(100*niveau)),
                  int(coupure),int(std::round(attaque*1000)),echo,int(cents)});
    }
};
void boucle(int canal,int tempo,int evenements,uint32_t reference){
    // Relevés sur src/son.js jouerPas(i,i) et jouerRadio(i,i,15/tempo).
    // FNV-1a sur la suite ordonnée ci-dessus. Millisecondes pour l'attaque,
    // centièmes de double croche pour la durée. La hauteur est en MIDI.
    Partition p;
    p.tempo=tempo;
    for(;p.pas<256;++p.pas)Radio::partition(p,canal,p.pas);
    exiger(p.total==evenements&&p.empreinte==reference,"Partition différente du jeu Web");
    Synthese s;
    Consigne c{};
    c.station=canal;
    c.moteurs=c.effets=0;
    Bloc b;
    const unsigned depart=frequence*6/100,pulsation=frequence*15;
    const unsigned duree=depart+(256*pulsation+tempo-1)/tempo+1;
    double energie=0;
    float pic=0;
    const auto debut=std::chrono::steady_clock::now();
    for(unsigned i=0;i<duree;){
        unsigned n=std::min(taille,duree-i);
        s.rendre(b.data(),n,c);
        for(unsigned j=0;j<n;++j){
            float x=b[2*j];
            exiger(std::isfinite(x)&&fabsf(x)<1&&x==b[2*j+1],"Sortie de musique invalide");
            if(i+j<depart)exiger(x==0,"Départ anticipé");
            energie+=x*x;
            pic=std::max(pic,fabsf(x));
        }
        i+=n;
        unsigned notes=i<=depart?0:1+(i-depart-1)*tempo/pulsation;
        exiger(s.radio.prochainPas()==notes%256,"Dérive du séquenceur ou boucle interrompue");
    }
    double micros=std::chrono::duration<double,std::micro>(std::chrono::steady_clock::now()-debut).count()*taille/duree;
    exiger(pic>.11f&&energie/duree>1e-5,"Musique absente");
    std::printf("%s, %d BPM, %d événements, crête %.4f, %.1f µs par bloc de %u trames\n",
                canal==Radio::titre?"Titre":Son::stationRadio(canal),tempo,p.total,pic,micros,taille);
    c.station=0;
    for(int i=0;i<49;i++)s.rendre(b.data(),taille,c);
    for(float x:b)exiger(x==0,"Le thème déborde sur la course");
}
void groupes(){
    Synthese a,b;
    Consigne c{};
    c.station=1;
    Bloc g,d;
    for(int i=0;i<160;++i){
        a.rendre(g.data(),taille,c);
        b.rendre(d.data(),117,c);
        b.rendre(d.data()+234,taille-117,c);
        exiger(g==d,"La taille des blocs déplace le rythme");
    }
    c.general=0;
    for(int i=0;i<6;++i)a.rendre(g.data(),taille,c);
    for(float x:g)exiger(x==0,"Le volume général ne coupe pas la musique");
    c.general=1;
    c.station=3;
    // Une transition de 20 ms avant le démarrage du nouveau programme.
    a.rendre(g.data(),512,c);a.rendre(g.data(),448,c);
    Synthese neuf;
    for(int i=0;i<90;++i){
        a.rendre(g.data(),taille,c);neuf.rendre(d.data(),taille,c);
        exiger(g==d,"Écho résiduel ou redémarrage incomplet après changement de station");
    }
    c.station=0;a.rendre(g.data(),taille,c);
    c.station=3;a.rendre(g.data(),512,c);a.rendre(g.data(),448,c);
    a.rendre(g.data(),taille,c);
    for(float x:g)exiger(x==0,"Une pause brève doit relancer le poste au premier temps");
    Course course;
    course.pilotes[0].regime=11450;course.pilotes[0].vitesse=67;
    Consigne route=ecouter(course,1,true);
    route.station=2;
    Synthese moteur,effets;
    for(int i=0;i<70;++i){
        route.moteurs=1;route.effets=0;moteur.rendre(g.data(),taille,route);
        route.moteurs=0;route.effets=1;effets.rendre(d.data(),taille,route);
    }
    exiger(g!=d,"Les réglages moteur et effets n'agissent plus avec la radio");
    route.moteurs=route.effets=0;
    moteur.rendre(g.data(),taille,route);effets.rendre(d.data(),taille,route);
    exiger(g==d&&std::any_of(g.begin(),g.end(),[](float x){return fabsf(x)>.0001f;}),
           "Les réglages moteur et effets doivent rester indépendants de la radio");
}
}
int main()try{
    static_assert(Radio::selection(true,3)==Radio::titre);
    static_assert(Radio::selection(false,-1)==0&&Radio::selection(false,4)==0);
    static_assert(std::string_view(Son::stationRadio(0))=="Éteinte");
    boucle(Radio::titre,126,654,0xd6478a01u);
    boucle(1,108,368,0x3d0876d9u);
    boucle(2,126,384,0x9b6405b5u);
    boucle(3,96,352,0x420b2bb1u);
    groupes();
    return 0;
}catch(const std::exception& e){std::fprintf(stderr,"%s\n",e.what());return 1;}
