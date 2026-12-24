// Lecture bornée de la table de scène (Scene.hpp), conversion des grains et
// déclenchement des retours de flamme (Feux.hpp, Deflagrations.hpp).
#include "Scene.hpp"
#include "Deflagrations.hpp"
#include <cstdio>
#include <cstdlib>
#include <limits>
#include <vector>

namespace {
using namespace bitume;
void exiger(bool ok,const char* quoi){
    if(!ok){std::fprintf(stderr,"Échec scene : %s\n",quoi);std::exit(1);}
}
struct Table {
    static constexpr size_t F=12;
    std::vector<float> v=std::vector<float>(SceneAnimee::tailleAttendue(F),0.f);
    Table(){v[3]=float(F);}
    size_t debutPieces()const{return SceneAnimee::debutLots+2*F;}
    size_t debutGrains()const{return debutPieces()+SceneAnimee::maxPieces*SceneAnimee::largeurPiece;}
    void remplirNormale(){
        std::fill(v.begin(),v.end(),0.f);
        v[0]=7.f;v[1]=3.f;v[2]=3.f;v[3]=float(F);
        v[4]=2.f;v[5]=12.f;v[6]=1.5f;v[7]=-3.f;v[8]=2.2f;
        // Voiture 0 : cric 0,11 m, roues AVG et ARD déposées (1|8=9), pilote au stand (1).
        v[16]=.11f;v[17]=9.f;v[18]=1.f;v[19]=0.f;
        // Voiture 4 : pilote éjecté (2).
        v[16+4*4+2]=2.f;
        // Lots : 1 pièce de la forme 0, 0 de la forme 1, 2 de la forme 6, reste vide.
        size_t cur=0;
        for(size_t f=0;f<F;++f){
            const size_t n=f==0?1:f==6?2:0;
            v[SceneAnimee::debutLots+2*f]=float(cur);
            v[SceneAnimee::debutLots+2*f+1]=float(n);
            cur+=n;
        }
        auto poserPiece=[&](size_t i,float x,float y,float z,float r,float g,float b,float mat){
            float* p=v.data()+debutPieces()+i*20;
            p[0]=x;p[1]=y;p[2]=z;p[3]=1.f;
            p[4]=1.f;p[8]=1.f;p[12]=1.f; // repère identité (diagonale a.x, b.y, c.z)
            p[5]=p[6]=p[7]=p[9]=p[10]=p[11]=p[13]=p[14]=p[15]=0.f;
            p[16]=r;p[17]=g;p[18]=b;p[19]=mat;
        };
        poserPiece(0,1.f,2.f,3.f,.5f,.2f,.1f,24.f);
        poserPiece(1,4.f,5.f,6.f,.8f,.4f,.2f,16.f);
        poserPiece(2,7.f,8.f,9.f,.1f,.3f,.9f,7.f);
        auto poserGrain=[&](size_t i,float x,float y,float z,float rad,float r,float g,float b,float opa){
            float* p=v.data()+debutGrains()+i*8;
            p[0]=x;p[1]=y;p[2]=z;p[3]=rad;p[4]=r;p[5]=g;p[6]=b;p[7]=opa;
        };
        // Proche : fumée/poudre (opa > 0) ; milieu : flamme (opa < 0) ; loin : braise fine (opa < 0, r < 0.04).
        poserGrain(0,0.f,1.f,5.f,.3f,.9f,.9f,.9f,.6f);
        poserGrain(1,0.f,1.f,15.f,.25f,1.f,.35f,.05f,-.8f);
        poserGrain(2,0.f,1.f,25.f,.015f,1.f,.8f,.3f,-.9f);
    }
};
void verifierConservee(const SceneAnimee& s){
    exiger(s.trame==7u&&s.formes==12&&s.nbPieces==3&&s.nbGrains==3,"trame valide préservée");
    exiger(s.flashNum==2u&&s.flashPos.x==12.f&&s.flashRayon==2.2f,"flash préservé");
    exiger(s.voitures[0].cric==.11f&&s.voitures[0].rouesDeposees==9&&s.voitures[0].piloteDehors==1,"voiture 0 préservée");
    exiger(s.voitures[4].piloteDehors==2,"voiture 4 préservée");
    exiger(s.lots[0].premier==0&&s.lots[0].nombre==1&&s.lots[6].premier==1&&s.lots[6].nombre==2,"lots préservés");
    exiger(s.pieces[2].p.x==7.f&&s.pieces[2].teinte.w==7.f,"pièce préservée");
    exiger(s.grains[1].opacite==-.8f&&s.grains[2].rayon==.015f,"grain préservé");
}
} // namespace

int main(){
    static_assert(sizeof(PieceScene)==80);
    static_assert(sizeof(GrainScene)==32);
    SceneAnimee s;
    Table base;
    base.remplirNormale();
    exiger(s.lire(base.v.data(),base.v.size()),"lecture table normale");
    verifierConservee(s);

    // Table vide (même état que vider() dans scene.js).
    {
        Table vide;
        vide.v[0]=8.f;
        SceneAnimee sv;
        exiger(sv.lire(vide.v.data(),vide.v.size()),"lecture table vide");
        exiger(sv.vide()&&sv.trame==8u&&sv.formes==12&&sv.nbPieces==0&&sv.nbGrains==0,"scène vide");
    }
    // Tables tronquées ou nulles : ignorées sans écraser l'état valide.
    {
        exiger(!s.lire(nullptr,0),"pointeur nul");
        exiger(!s.lire(base.v.data(),0),"longueur nulle");
        exiger(!s.lire(base.v.data(),63),"en-tête tronqué");
        exiger(!s.lire(base.v.data(),base.debutPieces()),"lots seuls");
        exiger(!s.lire(base.v.data(),base.v.size()-1),"table tronquée d'un flottant");
        verifierConservee(s);
    }
    // Compteurs aberrants et incohérents.
    auto rejeter=[&](auto muter,const char* quoi){
        Table t=base;
        muter(t);
        exiger(!s.lire(t.v.data(),t.v.size()),quoi);
        verifierConservee(s);
    };
    rejeter([](Table& t){t.v[3]=0.f;},"F nul");
    rejeter([](Table& t){t.v[3]=float(SceneAnimee::maxFormes+1);},"F au-dessus du plafond");
    rejeter([](Table& t){t.v[3]=2.5f;},"F fractionnaire");
    rejeter([](Table& t){t.v[0]=-1.f;},"trame négative");
    rejeter([](Table& t){t.v[0]=1.25f;},"trame fractionnaire");
    rejeter([](Table& t){t.v[1]=float(SceneAnimee::maxPieces+1);},"nbPieces au-dessus du plafond");
    rejeter([](Table& t){t.v[2]=float(SceneAnimee::maxGrains+1);},"nbGrains au-dessus du plafond");
    rejeter([](Table& t){t.v[4]=-2.f;},"flash négatif");
    rejeter([](Table& t){t.v[8]=-.5f;},"rayon de flash négatif");
    rejeter([](Table& t){t.v[8]=100.f;},"rayon de flash aberrant");
    rejeter([](Table& t){t.v[9]=1.5f;},"glace au sol au-delà de 1");
    rejeter([](Table& t){t.v[10]=-.1f;},"eau de fonte négative");
    rejeter([&](Table& t){t.v[11]=nan;},"NaN en force de grêle");
    rejeter([](Table& t){t.v[16]=-.1f;},"cric négatif");
    rejeter([](Table& t){t.v[16]=1.5f;},"cric aberrant");
    rejeter([](Table& t){t.v[17]=16.f;},"masque de roues hors domaine");
    rejeter([](Table& t){t.v[17]=1.5f;},"masque de roues fractionnaire");
    rejeter([](Table& t){t.v[18]=3.f;},"pilote dehors hors domaine");
    rejeter([](Table& t){t.v[SceneAnimee::debutLots+1]=2.f;},"somme des lots != nbPieces");
    rejeter([](Table& t){t.v[SceneAnimee::debutLots+2*6]=2.f;},"lot non contigu");
    rejeter([](Table& t){t.v[SceneAnimee::debutLots+2*6+1]=5.f;},"lot débordant");
    rejeter([](Table& t){t.v[t.debutGrains()+3]=0.f;},"rayon de grain nul");
    rejeter([](Table& t){t.v[t.debutGrains()+3]=25.f;},"rayon de grain aberrant");
    rejeter([](Table& t){t.v[t.debutGrains()+7]=1.5f;},"opacité de grain > 1");
    rejeter([](Table& t){t.v[t.debutGrains()+7]=-1.2f;},"opacité de grain < -1");

    // Valeurs non finies (NaN, +Inf, -Inf) dans chaque section.
    const float nan=std::numeric_limits<float>::quiet_NaN();
    const float inf=std::numeric_limits<float>::infinity();
    rejeter([&](Table& t){t.v[0]=nan;},"NaN en trame");
    rejeter([&](Table& t){t.v[1]=inf;},"Inf en nbPieces");
    rejeter([&](Table& t){t.v[5]=nan;},"NaN en position de flash");
    rejeter([&](Table& t){t.v[8]=-inf;},"-Inf en rayon de flash");
    rejeter([&](Table& t){t.v[16+4*2]=-inf;},"-Inf en cric voiture 2");
    rejeter([&](Table& t){t.v[16+4*3+3]=nan;},"NaN dans champ réservé voiture 3");
    rejeter([&](Table& t){t.v[t.debutPieces()+19]=nan;},"NaN dans pièce");
    rejeter([&](Table& t){t.v[t.debutPieces()+20+4]=inf;},"Inf dans pièce");
    rejeter([&](Table& t){t.v[t.debutGrains()+2]=nan;},"NaN dans grain");
    rejeter([&](Table& t){t.v[t.debutGrains()+8+5]=-inf;},"-Inf dans couleur de grain");

    // Extraction et tri des grains du plus loin au plus proche.
    {
        std::array<GrainFeu,SceneAnimee::maxGrains> sortie{};
        const size_t n=s.extraireGrains(sortie,V{0,1,0},V{0,0,1},100.f,[](V,float,float){return true;});
        exiger(n==3,"trois grains extraits");
        exiger(sortie[0].p.z==25.f&&int(sortie[0].forme.x+.5f)==Feux::Eclair,"braise lointaine en premier");
        exiger(sortie[1].p.z==15.f&&int(sortie[1].forme.x+.5f)==Feux::Boule,"flamme au milieu");
        exiger(sortie[2].p.z==5.f&&int(sortie[2].forme.x+.5f)==Feux::Fumee,"fumée proche en dernier");
        exiger(sortie[2].teinte.z>.85f&&sortie[2].teinte.x==.6f,"clarté et opacité de poudre");
        exiger(sortie[1].teinte.x==.8f&&sortie[0].teinte.x==.9f,"opacité des grains lumineux");
        for(size_t i=0;i<n;++i){
            const float* f=reinterpret_cast<const float*>(&sortie[i]);
            for(int k=0;k<16;++k)exiger(std::isfinite(f[k]),"GrainFeu fini");
        }
        const size_t coupe=s.extraireGrains(sortie,V{0,1,0},V{0,0,1},20.f,[](V,float,float){return true;});
        exiger(coupe==2,"portée des grains");
    }
    // Retour de flamme : une seule explosion de Feux et une seule voix audio par numéro.
    {
        Feux feux;
        exiger(!feux.eclaterPoint(V{1,1,1},2.2f,0u),"numéro nul ignoré");
        exiger(feux.eclaterPoint(V{1,1,1},2.2f,1u)&&feux.actives()>0,"premier retour de flamme");
        exiger(!feux.eclaterPoint(V{1,1,1},2.2f,1u),"numéro déjà joué ignoré");
        exiger(feux.eclaterPoint(V{2,1,1},1.5f,2u),"nouveau retour de flamme");
        exiger(!feux.eclaterPoint(V{nan,0,0},2.2f,3u),"position non finie ignorée");
        feux.effacer();
        exiger(feux.eclaterPoint(V{1,1,1},2.2f,1u),"numéro rejouable après effacement");

        acoustique::Deflagrations son;
        const auto d=acoustique::ecouterExplosion(1,5.f,0.f);
        son.ecouterFlash(d);
        exiger(son.actives(),"détonation de retour de flamme déclenchée");
        son.taire();
        son.ecouterFlash(d);
        exiger(!son.actives(),"même numéro de flash silencieux");
        son.suivreFlash(acoustique::ecouterExplosion(2,5.f,0.f));
        son.ecouterFlash(acoustique::ecouterExplosion(2,5.f,0.f));
        exiger(!son.actives(),"flash suivi sans déclenchement");
    }
    std::printf("Scene : table normale, vide, tronquée, compteurs aberrants, valeurs non finies, tri des grains et retour de flamme vérifiés.\n");
}
