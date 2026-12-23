#pragma once
#include "Menu.hpp"
#include "MiseAJour.hpp"

namespace bitume {
// Les rangées partagent les mêmes valeurs, bornes et pas à l'affichage,
// au clic et lors d'une commande par flèche ou par manette.
struct FicheOptions {
    struct Champ {
        int position=0,crans=0;
        std::vector<std::string> etiquettes;
    };
    Lignes lignes;
    std::vector<Champ> champs;
    std::string conseil;
    std::vector<std::string> notes;   // texte sous les rangées, titre en premier
};
struct OptionsMenu {
    int section=0,famille=0,matiere=0,joueurManette=0;
    int actionCapture=-1,demandeCapture=-1;
    bool confirmer=false;
    // Mise à jour : ce que la page montre, et le bouton pressé à transmettre.
    maj::Suivi maj;
    std::string installee;
    bool enCourse=false,demandeMaj=false;
    static std::vector<std::string> rubriques(Page page){
        if(page==ImagePage)return {"Profil","Décor","Éclairage","Finesse","Textures","Matières"};
        if(page==Reglages)return {"Pilotage","Caméras","Instruments","Mise à jour"};
        if(page==CommandesPage)return {"Clavier","Manettes","Conduite","Actions"};
        return {};
    }
    bool compose(Page page)const{
        return page==ImagePage||(section&&(page==Reglages||page==CommandesPage));
    }
    FicheOptions lire(Page page,const Preferences& options,int machine)const{
        OptionsMenu copie=*this;
        Preferences p=options;
        return copie.regler(page,p,machine);
    }
    FicheOptions regler(Page page,Preferences& p,int machine,int cible=-1,int d=0){
        FicheOptions f;
        auto actif=[&](){return cible==int(f.lignes.size());};
        auto choix=[&](std::string titre,int& valeur,std::vector<std::string> noms,int minimum=0){
            if(actif())valeur=minimum+boucle(valeur-minimum+d,int(noms.size()));
            f.lignes.push_back({titre,noms.at(valeur-minimum)});
            f.champs.push_back({valeur-minimum,0,std::move(noms)});
        };
        auto curseur=[&](std::string titre,int& valeur,int bas,int haut,int pas,const char* format,bool quart=false){
            if(actif())valeur=std::clamp(valeur+d*pas,bas,haut);
            auto v=quart?texte("%+.2f",.25*valeur):texte(format,valeur);
            std::replace(v.begin(),v.end(),'.',',');
            f.lignes.push_back({titre,v});f.champs.push_back({(valeur-bas)/pas,(haut-bas)/pas,{}});
        };
        auto action=[&](std::string titre,std::string valeur){
            bool validation=actif();
            f.lignes.push_back({titre,valeur,true});f.champs.emplace_back();
            return validation;
        };
        auto& a=p.image;
        auto pixels=[&](std::string nom,int& n,std::string origine){
            int k=0;
            std::vector<std::string> noms={origine};
            for(int taille=64;taille<=8192;taille*=2){
                if(n==taille)k=int(noms.size());
                noms.push_back(texte("%d px",taille));
            }
            choix(nom,k,noms);n=k?64<<(k-1):0;
        };
        if(page==ImagePage&&section==0){
            const std::vector<std::string> niveaux={"Légère","Moyenne","Auto","Fine","Maximale"};
            int profil=a.qualite;
            choix("Qualité générale",profil,niveaux);
            if(profil!=a.qualite)a.selectionnerProfil(profil);
            choix("Définition maximale 3D",a.definition,{"Profil","720p","1080p","1440p","Native"});
            choix("Cadence",a.cadence,{"Auto","Écran","120 Hz","60 Hz","30 Hz"});
            choix("Anticrénelage",a.aa,{"Profil","Sans","MSAA 4×","TAA"});
            choix("Allègement automatique",a.allegement,{"Profil","Non","Oui"},-1);
            choix("Démo sur l’accueil",a.demo,{"Jamais","Après 5 s"});
            if(action("Détection du Mac","Appliquer  ·  "+niveaux.at(machine)))a.selectionnerProfil(machine,true);
            f.conseil="Le profil règle les options marquées « Profil ». Le texte garde la définition de l’écran.";
        }else if(page==ImagePage&&section==1){
            choix("Distance d’affichage",a.horizon,{"Profil","Couloir","Étendu","Complet"},-1);
            choix("Détail du décor",a.detail,{"Profil","Léger","Moyen","Fin","Maximal"},-1);
            choix("Végétation",a.densite,{"Profil","Sans herbes","Légère","Moyenne","Dense","Extrême"},-1);
            choix("Faune",a.faune,{"Profil","Aucune","Discrète","Modérée","Abondante","Très abondante"},-1);
            choix("Public des tribunes",a.public3d,{"Profil","Tribunes vides","Spectateurs 3D"},-1);
            choix("Matières et rochers",a.matieres,{"Profil","Allégés","Détaillés"},-1);
            choix("Rendu fovéal et raycast",a.optimisations,{"Profil","Les deux","Raycast","Fovéal","Aucun"},-1);
            f.conseil="Le mode complet porte la distance d’affichage à 3,6 km.";
        }else if(page==ImagePage&&section==2){
            choix("Ombres et pénombre",a.penombre,{"Profil","Sans","Moyennes","Fines","PCSS"},-1);
            choix("Reflets sur route humide",a.route,{"Profil","Sans","Planaires","SSR"},-1);
            choix("Halo lumineux",a.halo,{"Profil","Non","Oui"},-1);
            choix("Pluie extérieure",a.pluie,{"Profil","Légère","Moyenne","Dense"},-1);
            choix("Intensité de la pluie 3D",p.pluvio,{"50 %","75 %","100 %"});
            choix("Image des rétroviseurs",a.glaces,{"Profil","Simple","Éco","Réelle","Pleine"},-1);
            f.conseil="Pour la pluie, la neige et le soleil sur la visière, ouvrez Pilotage.";
        }else if(page==ImagePage&&section==3){
            choix("Ombres",p.ombres,{"1024 px","2048 px","3072 px"});
            choix("Rétroviseurs",p.retro,{"50 %","75 %","100 %"});
            choix("Reflets de la chaussée",p.reflets,{"50 %","75 %","100 %"});
            choix("Grain auto",p.materiaux,{"256 px","512 px","1024 px"});
            choix("Feuillage",p.vegetation,{"512 px","1024 px","2048 px"});
            choix("Filtrage anisotrope",a.filtre,{"Auto","1×","2×","4×","8×","16×"},-1);
            if(action("Réglages d’image",confirmer?"Confirmer la remise à zéro":"Réinitialiser")){
                if(confirmer){
                    a=Definition{};p.ombres=p.retro=p.reflets=p.pluvio=p.materiaux=p.vegetation=2;
                }
                confirmer=!confirmer;
            }
            f.conseil=texte("Filtrage appliqué  ·  %d×       Textures  ·  %s",1<<a.filtreEffectif(machine),a.qualite==4?"Maximale":"Profils standard");
        }else if(page==ImagePage&&section==4){
            constexpr int budgets[]={0,-1,128,256,512,1024,2048,4096,8192};
            int k=0;
            for(int i=0;i<9;i++)if(a.budget==budgets[i])k=i;
            choix("Budget mémoire",k,{"Auto","Libre","128 Mio","256 Mio","512 Mio","1 Gio","2 Gio","4 Gio","8 Gio"});
            a.budget=budgets[k];
            pixels("Définition de la source",a.source,"Auto");
            curseur("Transition dès",a.proche,0,500,1,"%d m");
            a.loin=std::max(a.loin,a.proche+1);
            curseur("Plein effet à",a.loin,a.proche+1,5000,1,"%d m");
            if(action("Textures et matières",confirmer?"Confirmer la remise à zéro":"Réinitialiser")){
                if(confirmer){
                    static_cast<TexturesImage&>(a)={};
                }
                confirmer=!confirmer;
            }
            f.conseil=a.qualite==4?"Ces réglages et les 47 matières sont propres à la qualité Maximale.":
                "Ces réglages et les 47 matières sont partagés entre les profils hors Maximale.";
        }else if(page==ImagePage){
            int precedente=famille;
            choix("Famille",famille,{std::begin(nomsFamilles),std::end(nomsFamilles)});
            if(precedente!=famille)matiere=0;
            std::vector<std::string> noms={"Toute la famille"};
            std::vector<int> indices;
            for(int i=0;i<int(a.couches.size());i++)if(familleMatiere[i]==famille){
                indices.push_back(i);noms.push_back(nomsMatieres[i]);
            }
            choix("Matière",matiere,noms);
            auto& base=a.familles[famille];
            auto& couche=matiere?a.couches[indices[matiere-1]]:base;
            SurfaceImage s=matiere?a.surface(indices[matiere-1]):base;
            const auto avant=s;
            pixels("Définition du matériau",s.taille,"Comme la source");
            curseur("Taille du motif",s.motif,25,400,5,"%d %%");
            curseur("Netteté de près",s.pres,-8,12,1,nullptr,true);
            curseur("Netteté au loin",s.loin,-8,12,1,nullptr,true);
            if(s.taille!=avant.taille||s.motif!=avant.motif||s.pres!=avant.pres||s.loin!=avant.loin){
                s.propre=matiere!=0;couche=s;
            }
            if(matiere){
                int propre=couche.propre;
                choix("Réglages de la matière",propre,{"Hériter","Personnaliser"});
                if(couche.propre!=propre){
                    couche=propre?base:SurfaceImage{};
                    couche.propre=propre;
                }
                f.conseil=couche.propre?"Les réglages de cette matière sont indépendants de sa famille.":
                    "La première modification personnalise la matière. « Hériter » rétablit les valeurs de sa famille.";
            }else{
                if(action("Réglages de la famille",confirmer?"Confirmer la remise à zéro":"Réinitialiser")){
                    if(confirmer)base={};
                    confirmer=!confirmer;
                }
                f.conseil="Les réglages de la famille s’appliquent à toutes les matières qui en héritent.";
            }
        }else if(page==Reglages&&section==1){
            const std::vector<std::string> noms={vues[0],vues[1],vues[3],vues[4],vues[5],vues[6],vues[7]};
            for(int i=0;i<4;i++){
                auto& n=p.cameras[i];int k=n-(n>2);
                choix(texte("Vue du pilote %d",i+1),k,noms);n=k+(k>=2);
            }
            f.conseil="En course, V change la vue du pilote 1. F2, F3 et F4 changent celle des autres pilotes.";
        }else if(page==Reglages&&section==3){
            if(action(maj.titre(),maj.bouton(enCourse)))demandeMaj=true;
            choix("Rechercher au lancement",p.recherche,{"Non","Oui"});
            f.conseil=maj.conseil();
            if(!maj.notes.empty())f.notes.push_back("Nouveautés de la version "+maj.version.texte());
            for(const auto& note:maj.notes)f.notes.push_back("•   "+note);
            f.notes.push_back("Version installée    "+installee);
        }else if(page==Reglages){
            choix("Instruments de course",p.info,{"Masqués","Affichés"});
            choix("Tableau en cockpit",p.instruments,{"Planche seule","Compteurs en plus"});
            choix("Annonces des virages",p.annonces,{"Non","Écran","Écran et voix"});
            choix("Carte du circuit",p.carte,{"Masquée","Affichée"});
            choix("Position de la carte",p.coin,{"Bas gauche","Bas droite","Haut gauche","Haut droite"});
            choix("Taille de la carte",p.tailleCarte,{"Petite","Normale","Grande"});
            f.conseil="La voix française, si elle est disponible sur le Mac, guide le premier pilote.";
        }else if(page==CommandesPage&&section==0){
            f.notes={"↑ accélérer      ↓ ou Espace freiner      ← → braquer",
                     "E ou A changer de rapport      Maj dérive      B replacer",
                     "V caméra      H klaxon      P pause      M soleil ou pluie",
                     "En solo, Z Q S D conduisent aussi."};
            f.conseil="Les touches du clavier sont fixes. Les manettes se règlent dans les onglets suivants.";
        }else if(page==CommandesPage&&section==1){
            curseur("Zone morte du stick",p.zone,0,40,1,"%d %%");
            choix("Vibrations de conduite",p.vibrations,{"Non","Oui"});
            curseur("Puissance des vibrations",p.force,0,20,1,"%d");
            f.lignes.back().valeur=texte("%d %%",p.force*5);
            choix("Pilote à régler",joueurManette,{"J1","J2","J3","J4"});
            if(action("Boutons du pilote",confirmer?"Confirmer la remise à zéro":"Réinitialiser")){
                if(confirmer)p.profilsManette[joueurManette].reinitialiser();
                confirmer=!confirmer;
            }
            f.conseil="Vibrations en course seulement. Ouvrez Conduite ou Actions pour régler chaque bouton ou axe.";
        }else if(page==CommandesPage&&(section==2||section==3)){
            choix("Pilote",joueurManette,{"J1","J2","J3","J4"});
            const int debut=section==2?0:5,fin=section==2?5:10;
            for(int a=debut;a<fin;a++){
                auto act=manette::ActionConduite(a);
                std::string val=actionCapture==a?"Appuyez… (B : annuler)":p.profilsManette[joueurManette].liaisons[a].nom();
                if(action(manette::nomAction(act),val))demandeCapture=a;
            }
            if(section==3){
                if(action("Réglages du pilote",confirmer?"Confirmer la remise à zéro":"Réinitialiser")){
                    if(confirmer)p.profilsManette[joueurManette].reinitialiser();
                    confirmer=!confirmer;
                }
            }
            f.conseil=actionCapture>=0?"Actionnez un bouton ou un axe sur la manette. B ou Menu annule.":
                "Validez une ligne avec A ou Entrée pour lui affecter un bouton ou un axe.";
        }else{
            curseur("Zone morte du stick",p.zone,0,40,1,"%d %%");
            choix("Vibrations de conduite",p.vibrations,{"Non","Oui"});
            curseur("Puissance des vibrations",p.force,0,20,1,"%d");
            f.lignes.back().valeur=texte("%d %%",p.force*5);
            f.conseil="Les vibrations nécessitent une manette compatible.";
        }
        f.lignes.push_back({"Retour","",true});
        return f;
    }
};
}
