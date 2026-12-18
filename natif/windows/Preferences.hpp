#pragma once
#include "Interface.hpp"
#include "interface/Reglages.hpp"
#include "Rendu.hpp"

namespace bitume {
inline void preferences(Interface& menu,const std::filesystem::path& fichier,bool sauvegarder){
    if(!ui::fichierReglages(menu,fichier,sauvegarder)&&sauvegarder)
        OutputDebugStringW(L"BITUME : impossible d’enregistrer les préférences.\n");
}
inline void configurer(Interface& n,Rendu& r){
    r.profil=n.profilImage();
    r.fov=float(n.champ);r.secousses=n.secousses;r.gouttes=n.gouttes;
    r.saison=n.saison;r.moment=n.moment;r.vent=n.vent;r.livree=n.livree;
    r.materiaux=n.materiaux;r.anisotropie=n.anisotropie;
    r.image.qualite=n.profil;
    static_cast<TexturesImage&>(r.image)=n.image;
}
}
