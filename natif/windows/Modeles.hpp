#pragma once
// Modèles de voiture rangés par modeles.cjs : chaque sommet une seule fois, puis
// les indices des triangles. Même contenu que l'export macOS, seize fois moins
// de place, et plus rien à dédoublonner au lancement.
#include "Types.hpp"
#include "Inflate.hpp"
#include <cstdint>
#include <cstring>
#include <span>
#include <stdexcept>
#include <type_traits>
#include <vector>

namespace bitume {
struct ModeleRange {
    std::vector<Sommet> sommets;    // uniques, dans l'ordre d'apparition
    std::vector<uint32_t> indices;  // trois par triangle
    uint32_t controle=0;            // CRC-32 des triangles d'origine, relu par les essais
    ModeleRange()=default;
    explicit ModeleRange(std::span<const uint8_t> fichier){
        constexpr size_t pas=sizeof(Sommet);
        static_assert(pas==48&&std::is_trivially_copyable_v<Sommet>);
        auto tenir=[](bool ok){if(!ok)throw std::runtime_error("modèle de voiture invalide");};
        auto mot=[&](size_t i){uint32_t v;std::memcpy(&v,fichier.data()+i,4);return v;};
        tenir(fichier.size()>16&&!std::memcmp(fichier.data(),"MOD1",4));
        const size_t n=mot(4),total=mot(8),taille=n*pas+total*4;
        controle=mot(12);
        tenir(n&&n<=total&&total%3==0&&total<(1u<<24));
        const auto corps=Inflate::decompresser(fichier.subspan(16),taille);
        tenir(corps.size()==taille);
        sommets.resize(n);
        auto* octets=reinterpret_cast<uint8_t*>(sommets.data());
        for(size_t k=0;k<pas;++k){
            const uint8_t* colonne=corps.data()+k*n;
            uint8_t v=0;
            for(size_t i=0;i<n;++i)octets[i*pas+k]=v^=colonne[i];
        }
        indices.resize(total);
        const uint8_t* c=corps.data()+n*pas;
        uint32_t neuf=0;
        for(size_t i=0;i<total;++i){
            const uint32_t ecart=uint32_t(c[i])|uint32_t(c[total+i])<<8|uint32_t(c[2*total+i])<<16|uint32_t(c[3*total+i])<<24;
            tenir(ecart?ecart<=neuf:neuf<n);
            indices[i]=neuf-ecart;
            neuf+=!ecart;
        }
        tenir(neuf==n);
    }
};
} // namespace bitume
