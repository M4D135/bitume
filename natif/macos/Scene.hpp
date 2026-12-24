#pragma once
#include "Feux.hpp"
#include <cstring>

namespace bitume {
// Pièce instanciée au format exact de PieceSite (Piste.metal : p, a, b, c, teinte).
struct PieceScene {
    V4 p,a,b,c,teinte;
};
static_assert(sizeof(PieceScene)==80);

// État de scène lu pour une voiture, dans l'ordre des pilotes C++.
struct EtatSceneVoiture {
    float cric=0;
    uint8_t rouesDeposees=0; // bit k = roue k déposée (0..3 : AVG, AVD, ARG, ARD)
    uint8_t piloteDehors=0;  // 0 dedans, 1 au stand, 2 éjecté
};
struct LotScene {
    uint32_t premier=0,nombre=0;
};
struct GrainScene {
    float x=0,y=0,z=0,rayon=0,r=0,g=0,b=0,opacite=0; // <0 lumineux, >0 fumée/poudre
};
static_assert(sizeof(GrainScene)==32);

// Lecture bornée de la table Float32Array exposée par physiqueMetal.scene
// (natif/macos/physique/scene.js), commune à macOS et Windows.
//   [0] numéro de trame ; [1] nombre de pièces ; [2] nombre de grains ; [3] F ;
//   [4] numéro du dernier retour de flamme, [5..7] position, [8] rayon ;
//   [9] part du sol couverte de grêlons, [10] eau de leur fonte, [11] force
//   de la grêle qui tombe (0 à 1) ;
//   [16+4*i] i=0..11 : hauteur du cric (m), masque roues, pilote dehors, 0 ;
//   [64+2*f] f=0..F-1 : première pièce de la forme f, nombre ;
//   [64+2*F ..] pièces (20 flottants, max 1536, groupées par forme) ;
//   [64+2*F+1536*20 ..] grains (8 flottants, max 512).
// Tableaux fixes : aucune allocation après construction.
struct SceneAnimee {
    static constexpr size_t maxFormes=64;
    static constexpr size_t maxPieces=1536;
    static constexpr size_t maxGrains=512;
    static constexpr size_t largeurPiece=20;
    static constexpr size_t largeurGrain=8;
    static constexpr size_t maxVoitures=12;
    static constexpr size_t debutVoitures=16;
    static constexpr size_t debutLots=64;
    static constexpr uint32_t maxEntier=16777216u;

    uint32_t trame=0;
    size_t formes=0,nbPieces=0,nbGrains=0;
    uint32_t flashNum=0;
    V flashPos{};
    float flashRayon=0,glaceSol=0,eauFonte=0,chuteGrele=0;
    std::array<EtatSceneVoiture,maxVoitures> voitures{};
    std::array<LotScene,maxFormes> lots{};
    std::array<PieceScene,maxPieces> pieces{};
    std::array<GrainScene,maxGrains> grains{};
    mutable std::array<std::pair<float,uint16_t>,maxGrains> rangs{};

    void effacer(){
        trame=0;formes=0;nbPieces=0;nbGrains=0;
        flashNum=0;flashPos={};flashRayon=0;glaceSol=0;eauFonte=0;chuteGrele=0;
        voitures={};lots={};
    }
    bool vide()const{return !nbPieces&&!nbGrains;}
    // Les trois parts dans le seul mot libre de la vue (decalage.w) : 256 × la chute
    // sur 15, la glace au sol sur 255, l'eau de fonte en fraction. Relues par Grele
    // (Piste.metal).
    float grele()const{return 256.f*std::ceil(chuteGrele*15.f)+std::floor(glaceSol*255.f)+.98f*eauFonte;}
    static bool entierBorne(float x,uint32_t max,uint32_t& out){
        if(!std::isfinite(x)||x<0.f||x>float(max)||x!=std::trunc(x))return false;
        out=uint32_t(x);
        return true;
    }
    static size_t tailleAttendue(size_t F){
        return debutLots+2*F+maxPieces*largeurPiece+maxGrains*largeurGrain;
    }
    // Valide toute la trame avant de modifier l'état : une table nulle,
    // tronquée, incohérente ou non finie est ignorée sans planter.
    bool lire(const float* t,size_t longueur){
        if(!t||longueur<debutLots)return false;
        uint32_t nvTrame=0,F=0,nPieces=0,nGrains=0,fNum=0;
        if(!entierBorne(t[0],maxEntier,nvTrame))return false;
        if(!entierBorne(t[3],uint32_t(maxFormes),F)||F==0)return false;
        if(!entierBorne(t[1],uint32_t(maxPieces),nPieces))return false;
        if(!entierBorne(t[2],uint32_t(maxGrains),nGrains))return false;
        const size_t debutPieces=debutLots+2*size_t(F);
        const size_t debutGrains=debutPieces+maxPieces*largeurPiece;
        if(longueur<tailleAttendue(F))return false;
        if(!entierBorne(t[4],maxEntier,fNum))return false;
        V fPos{};
        float fRayon=0;
        if(fNum!=0){
            if(!std::isfinite(t[5])||!std::isfinite(t[6])||!std::isfinite(t[7])||
               !std::isfinite(t[8])||!(t[8]>=0.f&&t[8]<=50.f))return false;
            fPos={t[5],t[6],t[7]};fRayon=t[8];
        }
        for(int k=9;k<12;++k)if(!(t[k]>=0.f&&t[k]<=1.f))return false;
        std::array<EtatSceneVoiture,maxVoitures> nvVoitures{};
        for(size_t i=0;i<maxVoitures;++i){
            const float* v=t+debutVoitures+4*i;
            if(!std::isfinite(v[0])||!std::isfinite(v[1])||!std::isfinite(v[2])||!std::isfinite(v[3]))return false;
            if(v[0]<0.f||v[0]>1.f)return false;
            uint32_t masque=0,dehors=0;
            if(!entierBorne(v[1],15u,masque)||!entierBorne(v[2],2u,dehors))return false;
            nvVoitures[i]={v[0],uint8_t(masque),uint8_t(dehors)};
        }
        std::array<LotScene,maxFormes> nvLots{};
        size_t totalLots=0;
        for(size_t f=0;f<F;++f){
            uint32_t premier=0,nombre=0;
            if(!entierBorne(t[debutLots+2*f],uint32_t(maxPieces),premier)||
               !entierBorne(t[debutLots+2*f+1],uint32_t(maxPieces),nombre))return false;
            if(size_t(premier)+size_t(nombre)>nPieces)return false;
            if(nombre&&premier!=totalLots)return false;
            totalLots+=nombre;
            nvLots[f]={premier,nombre};
        }
        if(totalLots!=nPieces)return false;
        const float* pData=t+debutPieces;
        for(size_t k=0;k<size_t(nPieces)*largeurPiece;++k)
            if(!std::isfinite(pData[k]))return false;
        const float* gData=t+debutGrains;
        for(size_t i=0;i<size_t(nGrains);++i){
            const float* g=gData+i*largeurGrain;
            for(size_t k=0;k<largeurGrain;++k)if(!std::isfinite(g[k]))return false;
            if(!(g[3]>0.f&&g[3]<=20.f)||std::abs(g[7])>1.f)return false;
        }
        trame=nvTrame;formes=F;nbPieces=nPieces;nbGrains=nGrains;
        flashNum=fNum;flashPos=fPos;flashRayon=fRayon;glaceSol=t[9];eauFonte=t[10];chuteGrele=t[11];
        voitures=nvVoitures;
        lots={};
        for(size_t f=0;f<F;++f)lots[f]=nvLots[f];
        if(nPieces)std::memcpy(pieces.data(),pData,size_t(nPieces)*sizeof(PieceScene));
        if(nGrains)std::memcpy(grains.data(),gData,size_t(nGrains)*sizeof(GrainScene));
        return true;
    }
    // Convertit les grains visibles en instances GrainFeu triées du plus loin
    // au plus proche (même convention de profondeur que Feux::extraire).
    template<class Visible>
    size_t extraireGrains(std::array<GrainFeu,maxGrains>& sortie,const V& oeil,const V& regard,
                          float portee,Visible visible)const{
        size_t n=0;
        for(size_t i=0;i<nbGrains;++i){
            const auto& g=grains[i];
            const float opa=std::clamp(std::abs(g.opacite),0.f,1.f);
            if(opa<=.004f||g.rayon<=0.f)continue;
            const V p={g.x,g.y,g.z};
            if(simd_distance(p,oeil)>portee||!visible(p,g.rayon,portee))continue;
            rangs[n]={simd_dot(p-oeil,regard),uint16_t(i)};
            ++n;
        }
        std::sort(rangs.begin(),rangs.begin()+std::ptrdiff_t(n),
                  [](const auto& a,const auto& b){return a.first!=b.first?a.first>b.first:a.second<b.second;});
        for(size_t k=0;k<n;++k){
            const auto idx=rangs[k].second;
            const auto& g=grains[idx];
            const bool lumineux=g.opacite<0.f;
            const float opa=std::clamp(std::abs(g.opacite),0.f,1.f);
            const float r=std::clamp(g.r,0.f,1.f),gr=std::clamp(g.g,0.f,1.f),b=std::clamp(g.b,0.f,1.f);
            const float graine=float((idx*73u+19u)%101u)/101.f;
            // Relever la hauteur passée à incendie() pour ne pas rogner le bas
            // des bouffées proches du sol (smoothstep(-0.03, 0.40, uv.z)).
            const float haut=std::max(1.f,g.rayon+.4f);
            if(lumineux){
                const bool braise=g.rayon<.04f;
                const float chaleur=std::clamp(.45f+.60f*(gr/std::max(.05f,r)),.30f,1.f);
                sortie[k]={V4{g.x,g.y,g.z,g.rayon},
                           braise?vec(regard,1.f):V4{0.f,1.f,0.f,g.rayon},
                           V4{float(braise?Feux::Eclair:Feux::Boule),.25f,graine,graine*6.2831853f},
                           V4{opa,chaleur,.02f,haut}};
            }else{
                const float clarte=.2126f*r+.7152f*gr+.0722f*b;
                sortie[k]={V4{g.x,g.y,g.z,g.rayon},
                           V4{0.f,1.f,0.f,g.rayon},
                           V4{float(Feux::Fumee),.35f,graine,graine*6.2831853f},
                           V4{opa,0.f,clarte,haut}};
            }
        }
        return n;
    }
};
} // namespace bitume
