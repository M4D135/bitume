#pragma once
#include "Navigation.hpp"
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <locale>
#include <map>
#include <sstream>
#include <system_error>
#include <type_traits>

namespace bitume::ui {
// Même liste de champs au chargement et à l'enregistrement. Les commandes
// transitoires (départ, pause, auto-pilotage de test…) ne sont pas rétablies.
template<class Champ> void parcourirReglages(Navigation& n,Champ champ){
    champ("qualite",n.profil,0,4);champ("anticrenelage",n.aa,1,2);
    champ("definition",n.definition,1,4);champ("cadence",n.cadence,30,120);
    champ("pleinEcran",n.pleinEcran,0,1);champ("compteur",n.afficherFps,0,1);champ("demo",n.demo,0,1);
    champ("recherche",n.chercherAuLancement,0,1);
    champ("route",n.reflets,0,2);champ("ombres",n.ombres,0,3);champ("glaces",n.glaces,0,3);
    champ("densite",n.densite,0,4);champ("horizon",n.horizon,0,2);champ("detail",n.detail,0,3);
    champ("faune",n.faune,0,4);champ("public",n.public3d,0,1);champ("matieres",n.matieres,0,1);
    champ("optimisations",n.optimisations,0,3);champ("halo",n.halo,0,1);champ("pluie3d",n.pluvio,0,2);
    champ("gouttes",n.gouttes,0,200);champ("materiaux",n.materiaux,0,2);champ("anisotropie",n.anisotropie,0,4);
    champ("fov",n.champ,45,105);champ("secousses",n.secousses,0,2);
    champ("instruments",n.instruments,0,1);champ("carte",n.carte,0,1);champ("classement",n.classement,0,1);
    champ("fantome",n.fantome,0,1);champ("livree",n.livree,0,11);
    champ("realisme",n.realisme,0,2);champ("aide",n.aide,-1,2);champ("boiteAuto",n.boiteAuto,0,1);
    champ("difficulte",n.difficulte,0,2);champ("vent",n.vent,0,4);champ("saison",n.saison,0,3);
    champ("moment",n.moment,0,4);champ("intensite",n.intensitePluie,.12,1);
    champ("vertical",n.vertical,0,1);champ("volume",n.volume,0,1);champ("station",n.station,0,3);
    champ("moteurs",n.volumeMoteurs,0,1);champ("effets",n.volumeEffets,0,1);champ("aigus",n.aigus,0,1);
    champ("zoneMorte",n.zoneMorte,0,.4);champ("vibrations",n.vibrations,0,1);
    champ("force",n.force,0,1);champ("sensibilite",n.sensibilite,.1,2);
    champ("championnat.actif",n.saisonEnCours,0,1);
    champ("championnat.coupe",n.coupeSauvee,0,2);champ("championnat.manche",n.mancheSauvee,0,9);
    champ("championnat.tours",n.toursSauves,1,5);
    for(int j=0;j<12;j++)champ("championnat.score."+std::to_string(j),n.classementSauve[j],0,234);
    for(int j=0;j<4;j++){
        champ("plan."+std::to_string(j),j?n.plans[j]:n.plan,0,7);
        champ("pneu."+std::to_string(j),j?n.gommes[j]:n.gomme,-1,3);
    }
    auto textures=[&](TexturesImage& t,const std::string& nom){
        champ(nom+"proche",t.proche,0,500);champ(nom+"loin",t.loin,1,5000);
        champ(nom+"source",t.source,0,8192);champ(nom+"budget",t.budget,-1,8192);
        auto groupe=[&](auto& valeurs,const std::string& prefixe){
            for(size_t i=0;i<valeurs.size();i++){
                auto& s=valeurs[i];std::string cle=nom+prefixe+std::to_string(i)+".";
                champ(cle+"active",s.propre,0,1);champ(cle+"taille",s.taille,0,8192);
                champ(cle+"motif",s.motif,25,400);champ(cle+"pres",s.pres,-8,12);champ(cle+"loin",s.loin,-8,12);
            }
        };
        groupe(t.familles,"famille.");groupe(t.couches,"matiere.");
    };
    textures(n.image,"image.");textures(n.image.autre,"autre.");
}
inline void normaliser(Navigation& n){
    int manches=n.coupeSauvee==0?4:n.coupeSauvee==1?7:n.nombreCircuits;
    if(n.mancheSauvee<=0||n.mancheSauvee>=manches)n.saisonEnCours=false;
    if(n.toursSauves==4)n.toursSauves=3;
    if(n.cadence!=30&&n.cadence!=60&&n.cadence!=120)n.cadence=60;
    n.intensitePluie=pluies[cranPluie(n.intensitePluie)];
    n.plans[0]=n.plan;n.gommes[0]=n.gomme;
    for(int& plan:n.plans)if(plan==2)plan=0;
    n.plan=n.plans[0];
    auto textures=[](TexturesImage& t){
        t.loin=std::max(t.loin,t.proche+1);
        t.source=Definition::niveau(t.source);
        if(t.budget!=-1&&(t.budget<128||!Definition::niveau(t.budget)))t.budget=0;
        for(auto& q:t.couches)q.taille=Definition::niveau(q.taille);
        for(auto& q:t.familles)q.taille=Definition::niveau(q.taille);
    };
    textures(n.image);textures(n.image.autre);
}
inline bool fichierReglages(Navigation& n,const std::filesystem::path& fichier,bool sauvegarder){
    namespace fs=std::filesystem;
    if(fichier.empty())return false;
    if(!sauvegarder){
        std::ifstream f(fichier);
        if(!f)return false;
        std::map<std::string,double> valeurs;
        std::string ligne;
        for(int i=0;i<1024&&std::getline(f,ligne);++i){
            auto pos=ligne.find('=');
            if(pos==std::string::npos||pos>80||ligne.size()>128)continue;
            std::istringstream entree(ligne.substr(pos+1));entree.imbue(std::locale::classic());
            double v=0;char reste;
            if(entree>>v&&std::isfinite(v)&&!(entree>>reste))valeurs[ligne.substr(0,pos)]=v;
        }
        if(f.bad())return false;
        parcourirReglages(n,[&](const std::string& nom,auto& val,double bas,double haut){
            auto it=valeurs.find(nom);if(it==valeurs.end())return;
            double v=it->second;if(v<bas||v>haut)return;
            using Type=std::remove_reference_t<decltype(val)>;
            if constexpr(std::is_integral_v<Type>)if(v!=std::trunc(v))return;
            val=static_cast<Type>(v);
        });
        for(int j=0;j<4;j++)for(int a=0;a<manette::nbActions;a++){
            auto it=valeurs.find("manette."+std::to_string(j)+"."+std::to_string(a));
            if(it==valeurs.end())continue;
            double v=it->second;
            if(v>=0&&v<=200&&v==std::trunc(v))n.profilsManette[j].liaisons[a]=manette::Liaison::decoder(int(v));
        }
        normaliser(n);return true;
    }
    std::error_code ec;
    if(!fichier.parent_path().empty())fs::create_directories(fichier.parent_path(),ec);
    if(ec)return false;
    auto temporaire=fichier;temporaire+=".tmp";
    std::ofstream f(temporaire,std::ios::trunc);if(!f)return false;
    f.imbue(std::locale::classic());
    f<<std::setprecision(7);
    parcourirReglages(n,[&](const std::string& nom,auto val,double,double){f<<nom<<'='<<val<<'\n';});
    for(int j=0;j<4;j++)for(int a=0;a<manette::nbActions;a++)
        f<<"manette."<<j<<'.'<<a<<'='<<n.profilsManette[j].liaisons[a].encoder()<<'\n';
    f.close();
    if(f)fs::rename(temporaire,fichier,ec);
    if(!f||ec){fs::remove(temporaire,ec);return false;}
    return true;
}
}
