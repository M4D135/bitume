#pragma once
#include "Tableau.hpp"
#include <array>

namespace bitume {
enum Page {Accueil,Conditions,Garage,Reglages,Partage,Saisons,Classement,Arret,CommandesPage,ImagePage,EnLigne,Saisie,Salon,Parcours,SonPage};
enum Discipline {GrandPrix,ChampionnatMode,Chrono,Infini};
inline constexpr const char* pneus[]={"Slicks","Intermédiaires","Pluie","Neige"};
inline constexpr const char* formules[]={"europe","monde","integral"};
inline constexpr const char* vues[]={"Cockpit","Poursuite","","Nez","Arceau","Poursuite haute","Arrière","Tribune"};
inline int boucle(int n,int limite){return ((n%limite)+limite)%limite;}
inline int vueSuivante(int plan,int sens=1){
    plan=boucle(plan+sens,8);
    return plan==2?plan+sens:plan;
}
struct Preferences {
    int niveau=1,rivaux=1,boite=0,volume=8,sensibilite=10,champ=70,secousses=10;
    int saison=2,moment=1,meteo=1,intensite=4,vent=0,livree=0,ghost=1,info=1;
    int ombres=2,retro=2,reflets=2,pluvio=2;
    int materiaux=2,vegetation=2,anisotropie=2;
    std::array<int,4> gommes={-1,-1,-1,-1};
    void stocker(bool ecrire){
        auto prefs=NSUserDefaults.standardUserDefaults;
        auto appliquer=[&](NSString* k,int& valeur,int min,int max){
            NSString* cle=[@"BITUME.options." stringByAppendingString:k];
            if(ecrire)[prefs setInteger:valeur forKey:cle];
            else if([prefs objectForKey:cle]){
                NSInteger n=[prefs integerForKey:cle];
                if(n>=min&&n<=max)valeur=int(n);
            }
        };
        appliquer(@"realisme",niveau,0,2);appliquer(@"rivaux",rivaux,0,2);
        appliquer(@"boite",boite,0,1);appliquer(@"volume",volume,0,10);
        appliquer(@"sensibilite",sensibilite,1,20);appliquer(@"champ",champ,45,105);
        appliquer(@"secousses",secousses,0,10);appliquer(@"livree",livree,0,11);
        appliquer(@"fantome",ghost,0,1);appliquer(@"info",info,0,1);
        appliquer(@"ombres",ombres,0,2);appliquer(@"retros",retro,0,2);
        appliquer(@"reflets",reflets,0,2);appliquer(@"pluvio",pluvio,0,2);
        appliquer(@"materiaux",materiaux,0,2);appliquer(@"vegetation",vegetation,0,2);
        appliquer(@"anisotropie",anisotropie,0,2);
        for(int i=0;i<4;i++)appliquer([NSString stringWithFormat:@"gomme%d",i],gommes[i],-1,3);
    }
    float eau(double temps)const{
        constexpr float pluies[]={.12f,.28f,.5f,.75f,1};
        if(!meteo)return 0;
        return pluies[intensite]*(meteo==1?1.f:std::clamp(.42f+.66f*sinf(.042f*temps)+.2f*cosf(.093f*temps),0.f,1.f));
    }
};
struct Ligne { std::string nom,valeur; bool action=false; };
using Lignes=std::vector<Ligne>;
inline const char* titre(Page page){
    switch(page){
        case Conditions:return "Conditions de course";
        case Garage:return "Garage et pilotes";
        case Reglages:return "Réglages";
        case SonPage:return "Son";
        case Partage:return "Multijoueur";
        case EnLigne:return "Course en ligne";
        case Saisie:return "Code de la partie";
        case Salon:return "Salon de course";
        case Saisons:return "Championnat";
        case Classement:return "Classement";
        case Arret:return "Pause";
        case CommandesPage:return "Commandes";
        case ImagePage:return "Image et effets";
        default:return "BITUME";
    }
}
inline constexpr int debutListe=176,pasListe=73;
inline Carte panneau(id<MTLDevice> gpu,Page page,const Lignes& liste,int ligne,float W,float H,const std::string& note){
    float e=std::min(W/1512.f,H/950.f);
    Peintre p(gpu,e,1512,950);
    p.voile(0,220,.72f,.0f);p.voile(664,950,0,.84f);
    p.label("BITUME",54,61,36,creme,true);
    p.label(titre(page),59,135,54,creme,true,false,712);
    p.couleur(ocre);CGContextSetLineWidth(p.ctx,2);
    CGContextMoveToPoint(p.ctx,238,51);CGContextAddCurveToPoint(p.ctx,427,52,471,14,850,17);
    CGContextStrokePath(p.ctx);
    for(int i=0;i<int(liste.size());i++){
        auto& l=liste[i];float y=debutListe+i*pasListe;
        p.ruban(-42,y,800-i*4,65,8,i==ligne);
        p.label(l.nom,60,y+45,27,creme,true,false,347);
        p.label(l.valeur,452,y+43,24,i==ligne?creme:0xffd3a0,true,false,197);
        if(!l.action)p.fleche(418,y+34,-1);
        p.fleche(698-i*4,y+34,1);
    }
    if(!note.empty())p.label(note,58,865,23,ocre,true,false,1380);
    p.label("←   Retour",55,916,23,creme,true);
    p.label("↑  ↓   Parcourir          ←  →   Régler          Entrée   Valider",287,916,21,creme,false,true);
    p.label("F E R R O",1356,916,17);
    return p.sortie((W-p.w)*.5f,(H-p.h)*.5f,W,H);
}
}
#include "Controles.hpp"
