#pragma once
#include <algorithm>
#include <array>
#include <cstdint>
#include <span>
#include <vector>

namespace bitume {
// Chaque base est le minimum réel de la tranche, car des triangles
// tardifs peuvent encore réutiliser un sommet du début du modèle.
struct PlagesIndices {
    struct Plage {uint32_t debut,fin,base;};
    std::array<Plage,2> plages{};
    unsigned nombre=0;

    // Un résultat vide conserve le tampon 32 bits. Ne jamais scinder un
    // triangle, déplacer un sommet ni employer 0xffff comme indice local.
    std::vector<uint16_t> compacter(std::span<const uint32_t> indices){
        nombre=0;
        if(indices.empty()||indices.size()%3||indices.size()>UINT32_MAX)return {};
        uint32_t debut=0,bas=UINT32_MAX,haut=0;
        for(uint32_t i=0;i<indices.size();i+=3){
            auto [mini,maxi]=std::minmax({indices[i],indices[i+1],indices[i+2]});
            if(maxi-mini>=UINT16_MAX)return {};
            if(std::max(haut,maxi)-std::min(bas,mini)>=UINT16_MAX){
                if(debut)return {};
                plages[0]={debut,i,bas};
                debut=i;bas=mini;haut=maxi;
            }else{
                bas=std::min(bas,mini);haut=std::max(haut,maxi);
            }
        }
        nombre=debut?2:1;
        plages[nombre-1]={debut,uint32_t(indices.size()),bas};
        std::vector<uint16_t> courts(indices.size());
        for(unsigned j=0;j<nombre;j++){
            const auto& p=plages[j];
            for(uint32_t i=p.debut;i<p.fin;++i)courts[i]=uint16_t(indices[i]-p.base);
        }
        return courts;
    }

    // Opaques et vitres sont deux appels indépendants, y compris si la
    // séparation entre les deux plages tombe au milieu d'une des passes.
    template<class Dessin> void parcourir(uint32_t debut,uint32_t fin,Dessin dessiner)const{
        if(!nombre){if(debut<fin)dessiner(debut,fin-debut,0u);return;}
        for(unsigned j=0;j<nombre;j++){
            const auto& p=plages[j];
            uint32_t a=std::max(debut,p.debut),b=std::min(fin,p.fin);
            if(a<b)dessiner(a,b-a,p.base);
        }
    }
};
}
