#include "Feux.hpp"
#include <cstdio>
#include <cstdlib>
#include <cstring>

// Incendies et explosions partagés par macOS et Windows : déterminisme,
// limites, une seule gerbe par explosion, sauts de l'horloge et remise à zéro.
using namespace bitume;
static void exiger(bool ok,const char* s){if(!ok){std::fprintf(stderr,"%s\n",s);std::exit(1);}}

static Circuit droite(){
    Circuit c;
    c.id="essai";c.ouvert=true;c.longueur=1200;
    for(int i=0;i<600;++i)c.points.push_back({2.f*i,0,0,7.f,0,0,1,2.f*i});
    return c;
}
struct Scene {
    Circuit piste=droite();
    Course course;
    Feux feux;
    std::array<GrainFeu,Feux::maxTotal> grains{};
    size_t nombre=0;
    float recul=9;
    V oeil{},regard{};
    Scene(){
        course.participants=2;
        for(int i=0;i<2;++i){
            auto& p=course.pilotes[size_t(i)];
            p.s=100+30.f*i;p.d=0;p.vitesse=0;
        }
    }
    Cadre cadre(int i)const{
        const auto& p=course.pilotes[size_t(i)];
        return {V{p.s,.35f,p.d},V{0,0,1},V{0,1,0},V{1,0,0}};
    }
    void avancer(float duree){
        const int n=int(duree*120+.5f);
        for(int i=0;i<n;++i){course.temps+=1./120;feux.noter(piste,course);}
    }
    size_t voir(int propre=-1,int niveau=1){
        const auto c=cadre(0);
        oeil=c.p-c.a*recul+V{0,2.5f,0};regard=simd_normalize(c.p-oeil);
        nombre=feux.extraire(grains,course,course.participants,oeil,regard,
            [&](int i){return cadre(i);},propre,0.f,niveau,600.f,[](V,float,float){return true;});
        for(size_t i=0;i<nombre;++i){
            const auto& g=grains[i];
            const float* v=reinterpret_cast<const float*>(&g);
            for(int k=0;k<16;++k)exiger(std::isfinite(v[k]),"Valeur non finie");
            exiger(g.p.w>0&&g.p.w<30&&g.axe.w>0&&g.axe.w<30,"Taille d'un grain");
            exiger(g.teinte.x>=0&&g.teinte.x<=1.001f,"Opacité d'un grain");
            exiger(g.forme.x>=0&&g.forme.x<=7&&g.forme.y>=0&&g.forme.y<=1.001f,"Genre ou âge d'un grain");
        }
        return nombre;
    }
    int compter(int genre)const{
        int n=0;
        for(size_t i=0;i<nombre;++i)n+=int(grains[i].forme.x+.5f)==genre;
        return n;
    }
};

int main(){
    static_assert(sizeof(GrainFeu)==64);
    {
        // Rien ne brûle : aucun travail, aucun grain.
        Scene s;s.avancer(2);
        exiger(s.feux.vide(s.course,2)&&s.voir()==0,"Des grains sans feu");
    }
    {
        // Moteur trop chaud : fumée seule. En feu : langues, puis suie.
        Scene s;s.course.pilotes[0].fumee=.8f;s.avancer(2);
        exiger(!s.feux.vide(s.course,2)&&s.voir()>0,"Fumée du moteur absente");
        exiger(s.compter(Feux::Fumee)>0&&s.compter(Feux::Langue)==0,"Des flammes avant l'incendie");
        s.course.pilotes[0].feu=1;s.avancer(2);s.voir();
        const int dehors=s.compter(Feux::Langue);
        exiger(dehors>0&&s.compter(Feux::Fumee)>4,"Incendie sans flammes ou sans fumée");
        s.voir(0);
        exiger(s.compter(Feux::Langue)<dehors,"Flammes de sa voiture devant le poste de pilotage");
        // Éteint : les flammes cessent, la fumée se dissipe.
        s.course.pilotes[0].feu=s.course.pilotes[0].fumee=0;s.avancer(12);
        exiger(s.feux.vide(s.course,2)&&s.voir()==0,"Feu éteint encore visible");
    }
    {
        // Une explosion : boule, éclair et débris une fois, puis plus rien.
        Scene s;s.avancer(1);
        s.course.pilotes[1].explosions=1;s.avancer(.1f);s.voir();
        exiger(s.compter(Feux::Boule)>0&&s.compter(Feux::Eclat)>0,"Explosion invisible");
        const int boules=s.compter(Feux::Boule);
        s.avancer(.1f);s.voir();
        exiger(s.compter(Feux::Boule)<=boules+2,"Explosion répétée");
        s.avancer(14);
        exiger(s.voir()==0,"Explosion sans fin");
    }
    {
        // Rejoindre une course où une voiture a déjà sauté ne rejoue rien.
        Scene s;s.course.temps=40;s.course.pilotes[1].explosions=1;
        s.avancer(1);
        exiger(s.voir()==0,"Ancienne explosion rejouée");
        s.course.pilotes[1].explosions=2;s.avancer(.1f);
        exiger(s.voir()>0,"Seconde explosion manquée");
        s.feux.effacer();
        exiger(s.voir()==0,"Effacement incomplet");
    }
    {
        // Même course, mêmes grains, quel que soit le rythme des images.
        Scene a,b;
        for(auto* s:{&a,&b}){s->course.pilotes[0].feu=1;s->course.pilotes[0].fumee=1;}
        a.avancer(3);b.avancer(3);
        a.course.pilotes[1].explosions=b.course.pilotes[1].explosions=1;
        a.avancer(.5f);
        for(int i=0;i<10;++i)b.avancer(.05f);
        a.voir();b.voir();
        exiger(a.nombre==b.nombre&&a.nombre>0&&!std::memcmp(a.grains.data(),b.grains.data(),a.nombre*sizeof(GrainFeu)),
               "Deux courses identiques, deux incendies différents");
        // La qualité sobre allège, sans rien supprimer.
        const auto plein=a.nombre;
        exiger(a.voir(-1,0)<=plein&&a.nombre>0,"Qualité sobre");
    }
    {
        // Un saut de la reprise reconstruit la fumée des voitures en feu.
        Scene s;s.course.pilotes[0].feu=1;s.course.pilotes[0].fumee=1;s.avancer(3);
        s.voir();const auto avant=s.nombre;
        s.course.temps=90;s.feux.noter(s.piste,s.course);s.voir();
        exiger(s.nombre>avant/3,"Fumée absente après un saut");
        s.course.temps=20;s.feux.noter(s.piste,s.course);s.voir();
        exiger(s.nombre>avant/3,"Fumée absente après un retour en arrière");
    }
    {
        // Douze voitures en feu qui sautent ensemble tiennent dans la réserve.
        Scene s;s.course.participants=12;
        for(int i=0;i<12;++i){auto& p=s.course.pilotes[size_t(i)];p={};p.s=100+7.f*i;p.vitesse=60;p.feu=p.fumee=1;}
        for(int k=0;k<6;++k){
            s.avancer(.5f);
            for(auto& p:s.course.pilotes)++p.explosions;
            s.avancer(.2f);
            exiger(s.voir()<=size_t(Feux::maxTotal)&&s.nombre>50,"Réserve de grains");
            // Du plus loin au plus près de l'œil : la fumée se mélange dans l'ordre.
            float loin=1e9f;
            for(size_t i=0;i<s.nombre;++i){
                const auto& g=s.grains[i];
                if(int(g.forme.x+.5f)!=int(Feux::Fumee))continue;
                const float z=simd_dot(V{g.p.x,g.p.y,g.p.z}-s.oeil,s.regard);
                exiger(z<=loin+.01f,"Ordre des grains");loin=z;
            }
        }
        std::printf("Feux : %zu grains au plus fort, %zu octets par vue\n",s.nombre,s.nombre*sizeof(GrainFeu));
    }
    // Annonces du tableau de bord.
    Pilote p;
    exiger(!alerteFeu(p,1,false,false,true,false).etat&&alerteFeu(p,.2f,false,false,true,false).etat==1,"Alerte de santé");
    p.fumee=.5f;exiger(alerteFeu(p,1,false,false,true,false).etat==1,"Alerte de chauffe");
    p.feu=1;exiger(alerteFeu(p,1,false,false,true,false).grave,"Alerte de feu");
    p.epave=2;p.arrive=false;exiger(alerteFeu(p,0,false,false,true,false).etat==3&&p.absente()==false,"Alerte d'explosion");
    p.epave=1;p.arrive=true;exiger(!p.absente(),"Épave invisible");
    Course c;c.pilotes[0]=p;
    exiger(explosionFinale(c,1)&&!explosionFinale(c,2)&&cameraEpave(0,p)==5&&cameraEpave(1,p)==1,"Fin par explosion");
    // Drapeaux : lecture du mot commun aux feux stop, puis annonce de chaque pilote.
    const auto mot=[](int freins,int etat,int j1,int j3){return double(freins|etat<<12|j1<<14|j3<<22);};
    exiger(Course::motValide(mot(4095,3,12,12),12)&&!Course::motValide(mot(16,0,0,0),4)&&
           !Course::motValide(-1,12)&&!Course::motValide(double(1<<30),12)&&!Course::motValide(1.5,12),"Mot des drapeaux");
    c={};c.lireDrapeaux(int(mot(5,2,0,3)));
    exiger(c.drapeau==2&&!c.bleus[0]&&!c.bleus[1]&&c.bleus[2]==3&&!c.bleus[3],"Lecture des drapeaux");
    exiger(alerteDrapeau(c,c.pilotes[0],0).etat==2&&alerteDrapeau(c,c.pilotes[2],2).etat==2,"Voiture de sécurité");
    c.lireDrapeaux(int(mot(0,3,0,3)));
    exiger(alerteDrapeau(c,c.pilotes[0],0).etat==3&&alerteDrapeau(c,c.pilotes[2],2).etat==4,"Drapeaux vert et bleu");
    c.pilotes[2].epave=1;exiger(!alerteDrapeau(c,c.pilotes[2],2).etat,"Drapeau montré à une épave");
    c.lireDrapeaux(0);exiger(!alerteDrapeau(c,c.pilotes[0],0).etat,"Drapeau sans raison");
    std::puts("Incendies, explosions et drapeaux conformes");
}
