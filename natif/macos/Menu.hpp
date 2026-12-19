#pragma once
#include "Tableau.hpp"
#include "Definition.hpp"
#include "ManetteCommune.hpp"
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
    int niveau=1,rivaux=1,aide=-1,boite=0,sensibilite=10,champ=58,secousses=20,gouttes=100;
    int musiqueTitre=1,stationRadio=0,vertical=0;
    int volume=16,moteurs=20,effets=20,aigus=20,vibrations=1,force=10,zone=12;
    int saison=2,moment=1,meteo=1,intensite=4,vent=0,livree=0,ghost=1,info=1;
    int ombres=2,retro=2,reflets=2,pluvio=2;
    int materiaux=2,vegetation=2;
    int carte=1,coin=0,tailleCarte=1,instruments=1,annonces=0;
    int recherche=1;    // mise à jour cherchée au lancement
    std::array<int,4> cameras={0,1,1,1},gommes={-1,-1,-1,-1};
    std::array<manette::Profil,4> profilsManette={
        manette::Profil::defaut(),manette::Profil::defaut(),
        manette::Profil::defaut(),manette::Profil::defaut()
    };
    Definition image;
    // Un seul enregistrement par geste au lieu de centaines de notifications
    // de changement de préférences. En test, le magasin est un dictionnaire local.
    void stocker(bool ecrire,NSMutableDictionary* memoire=nil){
        NSString* archive=@"BITUME.options.reglages";
        id magasin=memoire?(id)memoire:(id)NSUserDefaults.standardUserDefaults;
        NSDictionary* valeurs=[magasin objectForKey:archive];
        if(![valeurs isKindOfClass:NSDictionary.class])valeurs=nil;
        NSMutableDictionary* sortie=ecrire?[NSMutableDictionary dictionary]:nil;
        auto appliquer=[&](NSString* k,int& valeur,int min,int max){
            if(ecrire){sortie[k]=@(valeur);return;}
            id objet=valeurs?valeurs[k]:[magasin objectForKey:[@"BITUME.options." stringByAppendingString:k]];
            if(![objet isKindOfClass:NSNumber.class])return;
            double n=[objet doubleValue];
            if(n>=min&&n<=max&&n==std::floor(n))valeur=int(n);
        };
        // Les réglages 0.2.1 étaient gradués par dixièmes.
        if(!ecrire&&!valeurs){
            int v=volume/2,t=secousses/2;
            appliquer(@"volume",v,0,10);appliquer(@"secousses",t,0,10);
            volume=v*2;secousses=t*2;
        }
        appliquer(@"realisme",niveau,0,2);appliquer(@"rivaux",rivaux,0,2);
        appliquer(@"aide",aide,-1,2);appliquer(@"boite",boite,0,1);appliquer(@"general",volume,0,20);
        appliquer(@"partageVertical",vertical,0,1);
        appliquer(@"musiqueTitre",musiqueTitre,0,1);appliquer(@"stationRadio",stationRadio,0,3);
        appliquer(@"moteurs",moteurs,0,20);appliquer(@"effets",effets,0,20);
        appliquer(@"aigus",aigus,0,20);
        appliquer(@"sensibilite",sensibilite,1,20);appliquer(@"champ",champ,45,105);
        appliquer(@"amplitude",secousses,0,20);appliquer(@"gouttes",gouttes,0,200);
        appliquer(@"livree",livree,0,11);appliquer(@"vibrations",vibrations,0,1);
        appliquer(@"force",force,0,20);appliquer(@"zone",zone,0,40);
        appliquer(@"fantome",ghost,0,1);appliquer(@"info",info,0,1);
        appliquer(@"carte",carte,0,1);appliquer(@"coin",coin,0,3);
        appliquer(@"tailleCarte",tailleCarte,0,2);appliquer(@"instruments",instruments,0,1);
        appliquer(@"annonces",annonces,0,2);appliquer(@"recherche",recherche,0,1);
        appliquer(@"ombres",ombres,0,2);appliquer(@"retros",retro,0,2);
        appliquer(@"reflets",reflets,0,2);appliquer(@"pluvio",pluvio,0,2);
        appliquer(@"materiaux",materiaux,0,2);appliquer(@"vegetation",vegetation,0,2);
        if(!ecrire&&!valeurs[@"image.filtre"]){
            int ancien=-1;appliquer(@"anisotropie",ancien,0,3);
            if(ancien>=0)image.filtre=image.autre.filtre=ancien+1;
        }
        // Avant la 0.2.16, le Mac ne faisait pas vibrer les manettes et gardait
        // « Non » par défaut. Le Web et Windows les font vibrer : s'aligner une fois.
        if(!ecrire){
            int profils=-1;appliquer(@"manette0.0",profils,0,200);
            if(profils<0)vibrations=1;
        }
        for(int i=0;i<4;i++){
            appliquer([NSString stringWithFormat:@"gomme%d",i],gommes[i],-1,3);
            appliquer([NSString stringWithFormat:@"vue%d",i],cameras[i],0,7);
            if(cameras[i]==2)cameras[i]=i?1:0; // 2 = caméra de présentation
            for(int a=0;a<manette::nbActions;a++){
                int code=profilsManette[i].liaisons[a].encoder();
                appliquer([NSString stringWithFormat:@"manette%d.%d",i,a],code,0,200);
                if(!ecrire)profilsManette[i].liaisons[a]=manette::Liaison::decoder(code);
            }
        }
        image.stocker(appliquer);
        if(ecrire&&![sortie isEqualToDictionary:valeurs])[magasin setObject:sortie forKey:archive];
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
    Peintre p(gpu,CadreMenu(W,H));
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
    p.avatar(1338,910,11);p.label(bitume::signature::pseudo,1356,916,17);
    return p.sortie((W-p.w)*.5f,(H-p.h)*.5f,W,H);
}
}
#include "Instruments.hpp"
#include "OptionsMenu.hpp"
#include "Controles.hpp"
