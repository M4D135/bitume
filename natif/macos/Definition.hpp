#pragma once
#ifdef __OBJC__
#import <Foundation/Foundation.h>
#endif
#include <array>
#include <algorithm>
#include <cstdint>

namespace bitume {
// Identifiants persistants de src/textures.js, dont le granulat virtuel 43.
inline constexpr const char* nomsFamilles[]={
    "Asphalte et gravier","Sol, roche et neige","Feuilles et écorces",
    "Pneus et plastiques","Cuir et textiles","Métaux et carbone",
    "Façades, dalles et bois"};
inline constexpr const char* nomsMatieres[]={
    "Sable","Terre","Roche","Prairie","Gravier",
    "Neige","Écorce en plaques","Écorce fissurée","Feuilles","Aiguilles de pin",
    "Enduit","Moellons","Pierre de taille","Tuiles canal","Calcaire",
    "Gomme des pneus","Plastique grainé","Acier galvanisé","Fibre de carbone","Suédine",
    "Harnais","Combinaison","Inox brossé","Inox poli","Béton",
    "Dalles calcaires","Pavés","Brique","Bois grisé","Planches",
    "Bois peint","Aluminium brossé","Acier rouillé","Tôle peinte","Denim",
    "Jersey","Laine","Cuir grainé","Zinc","Ardoise",
    "Tuiles de Marseille","Palmier","Olivier","Granulat du bitume","Litière forestière",
    "Argile ocre","Sable corallien"};
inline constexpr int familleMatiere[]={
    1,1,1,1,1,1,2,2,2,2,6,6,6,6,1,3,3,5,
    5,4,4,4,5,5,6,6,6,6,6,6,6,5,5,5,4,4,
    4,4,6,6,6,2,2,0,1,1,1};
struct SurfaceImage {
    int taille=0,motif=100,pres=0,loin=0,propre=0;
};
struct ProfilImage {
    int qualite=4,definition=4,cadence=3,aa=2;
    int horizon=2,detail=3,densite=4,faune=4,public3d=1,penombre=3,route=2;
    int halo=1,pluie=2,matieres=1,glaces=3,allegement=0,optimisations=0;
    int portee()const{return horizon==2?3600:horizon==1?1400:510;}
    bool raycast()const{return optimisations==0||optimisations==1;}
    bool foveal()const{return optimisations==0||optimisations==2;}
};
struct TexturesImage {
    int filtre=-1,budget=0,source=0,proche=5,loin=120;
    std::array<SurfaceImage,7> familles{};
    std::array<SurfaceImage,47> couches{};
    const SurfaceImage& surface(int i)const{
        return couches[i].propre?couches[i]:familles[familleMatiere[i]];
    }
};
struct Definition : TexturesImage {
    int qualite=4,definition=0,cadence=3,aa=0;
    int horizon=-1,detail=-1,densite=-1,faune=-1,public3d=-1,penombre=-1,route=-1;
    int halo=-1,pluie=-1,matieres=-1,glaces=-1,allegement=-1,optimisations=-1;
    int demo=1;
    // Le navigateur sépare textures et texturesMax. L'ensemble actif est
    // accessible au moteur sans indirection, le second reste en réserve.
    TexturesImage autre{};
    int filtreEffectif(int machine)const{
        if(filtre>=0)return filtre;
        return qualite==4?4:qualite==0||(qualite==2&&machine==0)?2:3;
    }
    void selectionnerProfil(int nouveau,bool detection=false){
        const bool maxi=nouveau==4,precedent=qualite==4;
        if(maxi!=precedent)std::swap(static_cast<TexturesImage&>(*this),autre);
        // Liste de graphismes.MAXIMALE. En quittant ce profil, conserver
        // toute dérogation apportée depuis son activation. Les glaces et la
        // cadence restent indépendantes, quel que soit le choix du joueur.
        auto regler=[&](int& n,int haut,int profil=-1){
            if(maxi)n=haut;
            else if(detection||(precedent&&n==haut))n=profil;
        };
        regler(aa,2,0);regler(definition,4,0);regler(penombre,3);regler(densite,4);
        regler(faune,4);regler(horizon,2);regler(route,2);regler(halo,1);
        regler(optimisations,3);regler(matieres,1);regler(public3d,1);
        regler(allegement,0);regler(detail,3);regler(pluie,2);
        qualite=nouveau;
    }
    static int niveau(int n){
        return n>=64&&n<=8192&&(n&(n-1))==0?n:0;
    }
    ProfilImage resoudre(int machine)const{
        // Auto reste réductible. Le palier Fine est son plafond, Maximale
        // est réservé à une demande explicite du joueur.
        int q=qualite==2?std::min(machine,3):qualite;
        auto choisir=[&](int n,int a,int b,int c,int d){return n>=0?n:q==0?a:q==1?b:q==3?c:d;};
        ProfilImage p;
        p.qualite=q;p.cadence=cadence;
        p.definition=choisir(definition-1,0,1,3,3)+1;
        p.aa=aa?aa:choisir(-1,1,2,2,2);
        p.horizon=choisir(horizon,0,1,2,2);p.detail=choisir(detail,0,1,2,3);
        p.densite=choisir(densite,1,2,3,4);p.faune=choisir(faune,1,2,3,4);
        p.public3d=choisir(public3d,0,1,1,1);
        p.penombre=choisir(penombre,0,1,3,3);p.route=choisir(route,0,0,2,2);
        p.halo=choisir(halo,route==2?1:0,1,1,1);p.pluie=choisir(pluie,0,1,2,2);
        p.matieres=choisir(matieres,0,1,1,1);p.glaces=choisir(glaces,0,1,2,3);
        p.allegement=choisir(allegement,1,1,1,0);
        p.optimisations=choisir(optimisations,0,0,0,3);
        return p;
    }
    // Une source de microrelief partagée, mips et quatre silhouettes de canopée.
    // Les couches de surface sont des paramètres et non 47 copies du grain.
    int tailleSource(int base,uint64_t memoire,int canopee)const{
        int choisi=source?source:base;
        if(!source)for(int i=0;i<47;i++)choisi=std::max(choisi,surface(i).taille);
        uint64_t plafond=budget>0?uint64_t(budget)<<20:memoire/5;
        if(budget==-1||(qualite==4&&!budget))return choisi;
        uint64_t atlas=4ull*canopee*canopee*16/3;
        while(choisi>64&&atlas+uint64_t(choisi)*choisi*16/3>plafond)choisi/=2;
        return choisi;
    }
#ifdef __OBJC__
    template<typename Appliquer>void stocker(Appliquer appliquer){
        auto champ=[&](NSString* cle,int& x,int bas,int haut){
            appliquer([@"image." stringByAppendingString:cle],x,bas,haut);
        };
        champ(@"qualite",qualite,0,4);champ(@"definition",definition,0,4);
        champ(@"cadence",cadence,0,4);champ(@"aa",aa,0,3);
        champ(@"horizon",horizon,-1,2);champ(@"detail",detail,-1,3);
        champ(@"densite",densite,-1,4);champ(@"faune",faune,-1,4);
        champ(@"public3d",public3d,-1,1);champ(@"penombre",penombre,-1,3);
        champ(@"route",route,-1,2);champ(@"halo",halo,-1,1);
        champ(@"pluie",pluie,-1,2);champ(@"matieres",matieres,-1,1);
        champ(@"glaces",glaces,-1,3);champ(@"allegement",allegement,-1,1);
        champ(@"optimisations",optimisations,-1,3);champ(@"demoAccueil",demo,0,1);
        auto textures=[&](TexturesImage& t,NSString* prefixe){
            auto lire=[&](NSString* nom,int& x,int bas,int haut){
                champ([prefixe stringByAppendingString:nom],x,bas,haut);
            };
            lire(@"filtre",t.filtre,-1,4);lire(@"budget",t.budget,-1,8192);
            lire(@"source",t.source,0,8192);
            if(t.budget!=-1&&(t.budget<128||!niveau(t.budget)))t.budget=0;
            t.source=niveau(t.source);
            lire(@"proche",t.proche,0,500);lire(@"loin",t.loin,1,5000);
            t.loin=std::max(t.proche+1,t.loin);
            auto groupe=[&](auto& valeurs,NSString* debut){
                int i=0;
                for(auto& o:valeurs){
                    auto parametre=[&](NSString* nom,int& x,int bas,int haut){
                        lire([NSString stringWithFormat:@"%@.%d.%@",debut,i,nom],x,bas,haut);
                    };
                    parametre(@"active",o.propre,0,1);parametre(@"taille",o.taille,0,8192);
                    parametre(@"motif",o.motif,25,400);parametre(@"pres",o.pres,-8,12);parametre(@"loin",o.loin,-8,12);
                    o.taille=niveau(o.taille);++i;
                }
            };
            groupe(t.familles,@"famille");groupe(t.couches,@"matiere");
        };
        textures(*this,@"");textures(autre,@"autre.");
    }
#endif
};
}
