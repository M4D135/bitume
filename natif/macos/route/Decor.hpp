#pragma once
#include "../Rendu.hpp"
#include "Generateur.hpp"
#include "Portiques.hpp"

namespace bitume {
// Le worker possède la prochaine scène jusqu’à sa remise au fil de rendu.
// Le GPU et sa file de commandes sont les seuls objets Metal partagés.
inline route::Installation preparerDecorRoute(Rendu& rendu,const Circuit& c){
    Monde monde(c);
    portiquesRoute(monde,c);
    auto sol=rendu.charger(monde.sol);
    auto arbres=rendu.charger(monde.arbres);
    auto herbe=rendu.charger(monde.prairie);
    auto foret=rendu.motif(Ramure(monde.climat==2||monde.climat==4).image,Ramure::taille);
    auto gazon=vec(monde.gazon,0),feuillage=vec(monde.feuillage,float(monde.climat));
    return [&rendu,sol,arbres,herbe,foret,gazon,feuillage,lots=std::move(monde.lots)]()mutable{
        rendu.sol=sol;rendu.bosquet=arbres;rendu.gazon=herbe;rendu.foret=foret;
        rendu.teinteSol=gazon;rendu.teinteArbre=feuillage;
        rendu.lots=std::move(lots);
        // Le même soleil éclaire les tronçons successifs.
    };
}
}
