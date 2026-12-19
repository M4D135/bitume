#pragma once
#include <algorithm>
#include <vector>
// Lanceurs d'ombre utiles à l'image, communs à Metal et Direct3D.
// Une ombre s'étire du lanceur jusqu'au fond de la carte, dans l'axe du
// soleil. Si ce volume n'entre dans aucune des vues dessinées avec la carte,
// aucun point affiché ne lit ses texels : le lanceur ne se dessine pas.
namespace bitume {
struct Ombrage {
    // Vide : garder tous les lanceurs.
    std::vector<Champ> vues;
    V centre{},soleil{};
    bool utile(V p,float rayon)const{
        if(vues.empty())return true;
        // La carte couvre 120 m de part et d'autre de son centre.
        const V fin=p-(std::max(0.f,simd_dot(p-centre,soleil)+120.f)+rayon)*soleil;
        // eclat() décale le récepteur d'au plus 10 cm le long de sa normale
        // et lit à moins de 3 texels, soit 40 cm avec la carte la plus petite.
        const float marge=rayon+1.f;
        return std::any_of(vues.begin(),vues.end(),[&](const Champ& c){
            return std::none_of(c.plans.begin(),c.plans.end(),[&](V n){
                return simd_dot(p-c.oeil,n)<-marge&&simd_dot(fin-c.oeil,n)<-marge;
            });
        });
    }
};
}
