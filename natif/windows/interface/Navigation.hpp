#pragma once
#include "../../macos/Types.hpp"
#include "../../macos/Definition.hpp"
#include "../../macos/MiseAJour.hpp"
#include "../../macos/ManetteCommune.hpp"
#include "../Record.hpp"
#include "../SalonWin.hpp"
#include "Traces.hpp"
#include <cstdio>
#include <functional>
#include <string>
#include <string_view>

namespace bitume::ui {
template<class... A> std::string fmt(const char* modele,A... args){
    char chaine[180];std::snprintf(chaine,sizeof(chaine),modele,args...);return chaine;
}
inline int cycle(int n,int limite){return ((n%limite)+limite)%limite;}
inline int vue(int n,int d){int i=cycle(n+d,8);return i==2?i+d:i;}
inline const char* vues[]={"Cockpit","Poursuite","","Nez","Arceau","Poursuite haute","Arrière","Tribune"};
inline const char* pneus[]={"Slicks","Intermédiaires","Pluie","Neige"};
inline const char* modes[]={"Course","Championnat","Chrono","Route sans fin"};
inline const char* onglets[]={"Image","Pilotage","Son","Commandes"};
inline constexpr float pluies[]={.12f,.28f,.5f,.75f,1.f};
inline int cranPluie(float x){
    return int(std::min_element(std::begin(pluies),std::end(pluies),[x](float a,float b){return std::abs(x-a)<std::abs(x-b);})-std::begin(pluies));
}
inline const char* saisons[]={"Coupe d’Europe","Tour du Monde","Grand Championnat intégral"};
enum class Page { Accueil,Parcours,Conditions,Garage,Options,Partage,Coupe,Piste,Pause,Resultats,Salon,MiseAJour };
enum class CommandeSalon { Aucune, Creer, Rejoindre, Pret, Fermer };
inline constexpr std::string_view lettresSalon="ABCDEFGHJKLMNPQRSTUVWXYZ";
struct Ligne {
    std::string nom,valeur;
    std::vector<std::string> liste;
    int index=0,maximum=0;
    std::function<void(int)> regler;
    bool defilant()const{
        return nom!="Livrée"&&(liste.size()>5||std::any_of(liste.begin(),liste.end(),[](auto& t){return t.size()>16;}));
    }
    bool curseur()const{return liste.empty()&&maximum>0;}
};
struct EtatPilote {int rang=0,gomme=0,prochaine=0,stand=0;float usure=0,sante=1,essence=-1,reste=0;double distance=0,temps=-1,meilleur=0;bool abandon=false;std::array<float,4> usures{};bool tourValide=true;};
struct Zone {
    float x,y,l,h;
    int id;
    bool contient(float u,float v)const{return u>=x&&u<=x+l&&v>=y&&v<=y+h;}
};
struct Navigation {
    int circuit=0,participants=12,joueurs=1,tours=3,saison=2,moment=1,plan=0;
    float pluie=0;
    bool depart=false,quitter=false,suite=false;
    int profil=4,aa=2,definition=4,reflets=2,ombres=3,glaces=3,densite=4,champ=58,cadence=60;
    int sectionImage=0,horizon=2,detail=3,faune=4,public3d=1,matieres=1,optimisations=3,halo=1,pluvio=2;
    int famille=0,matiere=0,gouttes=100,materiaux=2,anisotropie=4;
    float sensibilite=1,force=.5f,secousses=1;
    bool fantome=true,reprise=false,lecture=false;
    double curseurReprise=0,dureeReprise=0;
    RecordChrono record{};
    EtatSalon salon;
    CommandeSalon commandeSalon=CommandeSalon::Aucune;
    int locauxSalon=1,ongletSalon=0,lettreSalon=0;
    bool editionCode=false;
    std::string codeSalon;
    bool codeValide()const{return codeSalon.size()==4&&codeSalon.find_first_not_of(lettresSalon)==std::string::npos;}
    void fermerSalon(){
        if(salon.ouvert||commandeSalon!=CommandeSalon::Aucune)commandeSalon=CommandeSalon::Fermer;
        editionCode=false;ouvrir(Page::Partage);
    }
    void demanderSalon(CommandeSalon demande){
        if(commandeSalon==CommandeSalon::Aucune)commandeSalon=demande;
    }
    void changerLettre(int d){
        if(lettreSalon>=int(codeSalon.size()))codeSalon+='A';
        else{
            int i=int(lettresSalon.find(codeSalon[lettreSalon]));
            codeSalon[lettreSalon]=lettresSalon[cycle(i+d,int(lettresSalon.size()))];
        }
    }
    bool saisirSalon(int key){
        if(salon.ouvert||ongletSalon!=1)return false;
        if(!editionCode&&ligne!=2)return false;
        if(key>='A'&&key<='Z'){
            if(lettresSalon.find(char(key))==std::string_view::npos)return true;
            editionCode=true;
            if(lettreSalon<int(codeSalon.size()))codeSalon[lettreSalon]=char(key);else codeSalon+=char(key);
            if(lettreSalon<3)++lettreSalon;else{editionCode=false;ligne=3;}
            return true;
        }
        if(key==8){
            if(!codeSalon.empty())codeSalon.pop_back();
            lettreSalon=int(codeSalon.size());editionCode=true;return true;
        }
        if(!editionCode)return false;
        if(key==27){editionCode=false;return true;}
        if(key==13||key==32){editionCode=false;if(codeValide())ligne=3;return true;}
        if(key==37||key==39)lettreSalon=std::clamp(lettreSalon+(key==37?-1:1),0,std::min(3,int(codeSalon.size())));
        if(key==38||key==40)changerLettre(key==38?1:-1);
        return true;
    }
    Definition image;
    int gomme=-1,livree=0,realisme=1,aide=1,difficulte=1,mode=0,vent=0,station=0;
    bool pleinEcran=true,boiteAuto=true,instruments=true,afficherFps=false,vertical=false;
    bool vibrations=true,piloteAuto=false,multiActif=true,championnatActif=true,routeActive=true;
    float volume=.8f,volumeMoteurs=1,volumeEffets=1,aigus=1,zoneMorte=.12f,intensitePluie=1;
    std::array<int,4> plans{0,1,1,1},gommes{-1,-1,-1,-1};
    std::array<manette::Profil,4> profilsManette{
        manette::Profil::defaut(),manette::Profil::defaut(),
        manette::Profil::defaut(),manette::Profil::defaut()
    };
    int sectionCommandes=0,joueurManette=0,actionCapture=-1,demandeCapture=-1;
    unsigned revisionManette=0;
    int pneusDemandes=-2,piloteStand=0,selectionStand=0,manche=0,coupe=0;
    bool attenteClassement=false,passerExplosion=false,stands=false;
    std::array<int,4> strategie{};
    std::array<int,12> scores{};
    bool finChampionnat=false,saisonEnCours=false;
    int coupeSauvee=0,mancheSauvee=0,toursSauves=3,toursCoupe=3;
    std::array<int,12> classementSauve{};
    bool carte=true,classement=true;
    bool demo=true;           // l'accueil laissé seul lance la démonstration
    bool demonstration=false; // en cours : la voiture 0 n'est pas au joueur
    maj::Suivi maj;
    std::string installee;
    bool chercherAuLancement=true,demandeMaj=false;
    unsigned revisionMaj=0;
    Page retourMaj=Page::Accueil;
    Page page=Page::Accueil;
    int ligne=0,tab=0,selection=0,choixPneus=0,feux=-1,nombreCircuits=9;
    bool enPause=false;
    // Horloge du voyant de passage : celle de la simulation, qui tourne aussi
    // sous les feux de départ.
    double horlogeTemoin=0;
    std::array<EtatPilote,12> infos{};
    float distanceRoute=0,prochain=0,restant=0,distanceBox=-1;
    int coteStation=0,checkpoints=0;
    float avantStation=0,ecartBox=0,sBox=0,vitesseStand=0;std::string cause;
    bool accueil()const{return !enCourse();}
    bool enCourse()const{return enPause||page==Page::Piste||page==Page::Resultats;}
    bool pause()const{return enPause||page==Page::Resultats;}
    bool departSimple()const{return mode==0||mode==2;}
    bool pointAPoint()const{return circuit==1;}
    int nombreManches()const{return coupe==0?4:coupe==1?7:nombreCircuits;}
    int pisteManche(int i)const{
        constexpr int liste[2][7]={{0,1,4,5},{0,1,2,4,5,3,6}};
        return coupe==2?cycle(i,nombreCircuits):liste[coupe==1][cycle(i,nombreManches())];
    }
    template<class Simulation> void telemetrie(const Simulation& sim){
        for(int i=0;i<12;++i){
            auto& e=sim.etats[i];
            infos[i]={e.position,e.pneus,e.prochains,e.stand,float(e.usure),float(e.sante),float(e.essence),float(e.reste),
                      e.progression,e.tempsFinal,e.meilleur,bool(e.abandon)};
            if constexpr(requires {e.usures;e.tourValide;}){infos[i].usures=e.usures;infos[i].tourValide=e.tourValide;}
        }
        if constexpr(requires {sim.voie.sBox;sim.voie.vitesse;}){sBox=sim.voie.sBox;vitesseStand=sim.voie.vitesse;}
        if constexpr(requires {sim.route.station;sim.route.ecartBox;sim.route.cause;sim.route.checkpoints;}){
            avantStation=float(sim.route.station);ecartBox=float(sim.route.ecartBox);cause=sim.route.cause;
            checkpoints=sim.route.checkpoints;
        }
        if constexpr(requires {sim.stands;})stands=sim.stands;
        feux=sim.feux?sim.feuxAllumes:-1;
        if constexpr(requires {sim.pasEffectues;})horlogeTemoin=double(sim.pasEffectues)/120.;
        if constexpr(requires {sim.route.distance;sim.route.prochain;sim.route.restant;sim.route.distanceBox;sim.route.coteStation;}){
            distanceRoute=float(sim.route.distance);prochain=float(sim.route.prochain);restant=float(sim.route.restant);
            distanceBox=float(sim.route.distanceBox);coteStation=int(sim.route.coteStation);
        }
    }
    void appliquerProfil(int choix){
        if((profil==4)!=(choix==4))std::swap(static_cast<TexturesImage&>(image),image.autre);
        profil=choix;
        Definition source;
        source.qualite=choix;
        auto p=source.resoudre(3);
        aa=p.aa;definition=p.definition;ombres=p.penombre;reflets=p.route;glaces=p.glaces;densite=p.densite;
        horizon=p.horizon;detail=p.detail;faune=p.faune;public3d=p.public3d;matieres=p.matieres;
        optimisations=p.optimisations;halo=p.halo;pluvio=p.pluie;
    }
    ProfilImage profilImage()const{
        ProfilImage p;
        p.qualite=profil==2?3:profil;
        p.definition=definition;p.cadence=cadence==30?4:cadence==60?3:2;p.aa=aa;
        p.horizon=horizon;p.detail=detail;p.densite=densite;p.faune=faune;p.public3d=public3d;
        p.penombre=ombres;p.route=reflets;p.halo=halo;p.pluie=pluvio;p.matieres=matieres;
        p.glaces=glaces;p.allegement=0;p.optimisations=optimisations;
        return p;
    }
    void ouvrir(Page p,int l=0){page=p;ligne=l;survole=-1;glisse=-1;actionCapture=-1;demandeCapture=-1;}
    void commencer(){
        attenteClassement=false;enPause=false;ouvrir(Page::Piste);plans[0]=plan;gommes[0]=gomme;feux=-1;
    }
    void changerPiloteStand(int j){
        selectionStand=cycle(j,joueurs);choixPneus=strategie[selectionStand];
    }
    void demanderPneus(){
        piloteStand=selectionStand;pneusDemandes=choixPneus;strategie[piloteStand]=choixPneus;
    }
    void suspendre(){
        if(page==Page::Piste&&!attenteClassement&&!salon.course){
            for(int i=0;i<joueurs;i++)strategie[i]=std::clamp(infos[i].prochaine,0,3);
            enPause=true;changerPiloteStand(0);ouvrir(Page::Pause);
        }
    }
    void terminer(){attenteClassement=false;enPause=false;ouvrir(Page::Resultats);}
    void retourAccueil(){
        attenteClassement=false;enPause=false;depart=false;suite=false;pneusDemandes=-2;ouvrir(Page::Accueil);selection=0;
    }
    void enregistrerManche(){
        saisonEnCours=!finChampionnat;
        coupeSauvee=coupe;mancheSauvee=manche+1;toursSauves=toursCoupe;classementSauve=scores;
    }
    void reprendreSaison(){
        if(!saisonEnCours)return;
        coupe=coupeSauvee;manche=mancheSauvee;tours=toursCoupe=toursSauves;scores=classementSauve;
        finChampionnat=false;mode=1;circuit=pisteManche(manche);
        participants=12;joueurs=1;pneusDemandes=-2;suite=false;depart=true;commencer();
    }
    void lancer(bool suivante=false){
        if(!disponible(mode))return;
        if(mode!=0)joueurs=1;
        participants=mode==2?1:12;
        if(mode==1&&!suivante&&accueil()){
            manche=0;finChampionnat=false;scores.fill(0);circuit=pisteManche(0);toursCoupe=tours;
        }
        if(mode==1&&!suivante)circuit=pisteManche(manche);
        if(mode==1)tours=toursCoupe;
        else if(pointAPoint()&&mode!=3)tours=1;
        pneusDemandes=-2;suite=suivante;depart=true;commencer();
    }
    void retour(){
        switch(page){
          case Page::Accueil:quitter=true;break;
          case Page::Salon:fermerSalon();break;
          case Page::Piste:suspendre();break;
          case Page::Pause:case Page::Resultats:
            if(salon.course)commandeSalon=CommandeSalon::Fermer;
            retourAccueil();break;
          case Page::Garage:ouvrir(Page::Conditions,7);break;
          case Page::Conditions:
            ouvrir(mode==3?Page::Accueil:mode==1?Page::Coupe:Page::Parcours);break;
          case Page::Options:ouvrir(enPause?Page::Pause:Page::Accueil,enPause?2:0);break;
          case Page::MiseAJour:ouvrir(retourMaj,retourMaj==Page::Options?8:0);break;
          default:ouvrir(Page::Accueil);break;
        }
    }
    bool disponible(int i)const{return !(i==1&&!championnatActif)&&!(i==3&&!routeActive);}
    void discipline(int i){
        if(!disponible(i))return;
        if(mode!=i)tours=i==2?1:3;
        mode=i;participants=mode==2?1:12;
        if(mode!=0)joueurs=1;
    }
    void changerMode(int d){
        int i=mode;do{i=cycle(i+d,4);}while(!disponible(i));discipline(i);
    }
    void parcours(int d){circuit=cycle(circuit+d,nombreCircuits);}
    void choixCircuit(){ouvrir(mode==1?Page::Coupe:mode==3?Page::Conditions:Page::Parcours);}
    void reglages(int k){tab=cycle(k,4);sectionImage=0;sectionCommandes=0;actionCapture=-1;demandeCapture=-1;ouvrir(Page::Options);}
    void ouvrirMaj(Page depuis=Page::Accueil){retourMaj=depuis;ouvrir(Page::MiseAJour);}
    void partage(){if(multiActif){discipline(0);joueurs=std::max(2,joueurs);ouvrir(Page::Partage);}}
    // Les lignes décrivent ensemble la valeur affichée, son action et la plage de
    // saisie. Flèches, clic et glissement empruntent ainsi le même réglage.
    std::vector<Ligne> lignes(){
        std::vector<Ligne> v;
        auto choix=[&](std::string titre,int k,std::vector<std::string> noms,std::function<void(int)> modifier){
            k=std::clamp(k,0,int(noms.size())-1);
            v.push_back({titre,noms[k],std::move(noms),k,0,std::move(modifier)});
        };
        auto entier=[&](std::string titre,int& champ,std::vector<std::string> noms,int debut=0){
            choix(titre,champ-debut,std::move(noms),[&champ,debut](int k){champ=k+debut;});
        };
        auto oui=[&](std::string titre,bool& b){
            choix(titre,b,{"Non","Oui"},[&b](int k){b=k!=0;});
        };
        auto action=[&](std::string titre,std::string valeur,std::function<void()> f){
            v.push_back({titre,valeur,{},0,0,[f](int){f();}});
        };
        auto fixe=[&](std::string titre,std::string valeur){v.push_back({titre,valeur,{},0,0,{}});};
        auto pourcent=[&](std::string titre,float& e,int max=20,int pas=5){
            int k=std::clamp(int(std::lround(100*e/pas)),0,max);
            v.push_back({titre,fmt("%d %%",k*pas),{},k,max,[&e,pas](int i){e=i*pas*.01f;}});
        };
        auto continuer=[&](){action("Continuer","Garage et pilotes",[this]{ouvrir(Page::Garage);});};
        auto partir=[&](){action("Départ","Prendre la piste",[this]{lancer();});};
        switch(page){
          case Page::Conditions:
            if(mode==3||pointAPoint())fixe("Tours",mode==3?"Sans fin":"Point à point");
            else choix("Tours",tours==5?3:tours-1,{"1","2","3","5"},[this](int i){tours=i==3?5:i+1;});
            if(mode==2||mode==3)fixe("Rivaux",mode==2?"Aucun":"Trafic");
            else entier("Rivaux",difficulte,{"Faciles","Normaux","Coriaces"});
            entier("Saison",saison,{"Printemps","Été","Automne","Hiver"});
            entier("Moment",moment,{"Aube","Crépuscule","Jour","Nuit","Cycle"});
            choix("Météo",pluie>0,{"Soleil","Pluie"},[this](int k){pluie=k?intensitePluie:0;});
            v.push_back({"Intensité de la pluie",fmt("%.0f %%",100*intensitePluie),{},cranPluie(intensitePluie),4,
                         [this](int i){intensitePluie=pluies[i];pluie=intensitePluie;}});
            entier("Vent",vent,{"Naturel","Calme","Brise","Fort","Tempête"});continuer();break;
          case Page::Garage:
            entier("Livrée",livree,{"Rouge","Bleu","Vert","Jaune","Violet","Argent","Orange","Noir","Bordeaux","Azur","Citron","Turquoise"});
            for(int j=0;j<joueurs;j++){
                entier(fmt("Pneus   J%d",j+1),j?gommes[j]:gomme,{"Auto","Slicks","Intermédiaires","Pluie","Neige"},-1);
            }
            entier("Réalisme",realisme,{"Arcade","Sport","Simulation"});
            choix("Boîte de vitesses",!boiteAuto,{"Automatique","Manuelle"},[this](int i){boiteAuto=!i;});partir();break;
          case Page::Coupe:
            entier("Saison",coupe,{saisons[0],saisons[1],saisons[2]});
            action("Nouvelle saison",fmt("%d manches",nombreManches()),[this]{circuit=pisteManche(0);ouvrir(Page::Conditions);});
            if(saisonEnCours)action("Reprendre",fmt("%s · %02d",saisons[coupeSauvee],mancheSauvee+1),[this]{reprendreSaison();});
            break;
          case Page::Partage:
            entier("Pilotes locaux",joueurs,{"2","3","4"},2);
            if(joueurs==2)choix("Écran partagé",vertical,{"Haut et bas","Côte à côte"},[this](int i){vertical=i!=0;});
            for(int i=0;i<joueurs;i++){
                choix(fmt("Caméra   J%d",i+1),(i?plans[i]:plan)>1?(i?plans[i]:plan)-1:(i?plans[i]:plan),
                      {vues[0],vues[1],vues[3],vues[4],vues[5],vues[6],vues[7]},
                      [this,i](int n){plans[i]=n>1?n+1:n;if(!i)plan=n>1?n+1:n;});
            }
            action("Circuit","Choisir",[this]{ouvrir(Page::Parcours);});
            action("En ligne","Salon réseau",[this]{editionCode=false;ouvrir(Page::Salon);});break;
          case Page::Salon:
            if(!salon.ouvert){
                choix("Salon",ongletSalon,{"Créer","Rejoindre"},[this](int k){ongletSalon=k;editionCode=false;});
                entier("Pilotes sur ce PC",locauxSalon,{"1","2"},1);
                if(ongletSalon){
                    action("Code d’invitation",codeSalon+std::string(4-codeSalon.size(),'_'),[this]{
                        lettreSalon=std::min(int(codeSalon.size()),3);editionCode=true;
                    });
                    if(codeValide())action("Connexion","Rejoindre le salon",[this]{demanderSalon(CommandeSalon::Rejoindre);});
                    else fixe("Connexion","Saisissez les quatre lettres");
                }else{
                    std::vector<std::string> pistes;
                    for(int i=0;i<nombreCircuits;i++)pistes.push_back(fmt("Circuit %d",i+1));
                    entier("Circuit",circuit,std::move(pistes));
                    if(pointAPoint())fixe("Tours","Point à point");
                    else choix("Tours",tours==5?3:tours-1,{"1","2","3","5"},[this](int i){tours=i==3?5:i+1;});
                    entier("Saison",saison,{"Printemps","Été","Automne","Hiver"});
                    entier("Moment",moment,{"Aube","Crépuscule","Jour","Nuit","Cycle"});
                    choix("Météo",pluie>0,{"Soleil","Pluie"},[this](int k){pluie=k?intensitePluie:0;});
                    entier("Rivaux",difficulte,{"Faciles","Normaux","Coriaces"});
                    action("Création","Créer le salon",[this]{demanderSalon(CommandeSalon::Creer);});
                }
            }else{
                fixe("Code d’invitation",salon.code);
                fixe("Pilotes",fmt("%d / 4     ·     %d prêts",salon.pilotes,salon.prets));
                fixe("Machines",fmt("%d     ·     %d ms",salon.machines,salon.rtt));
                fixe("Circuit",fmt("Circuit %d",salon.circuit+1));
                fixe("Conditions",fmt("%d tour%s     ·     %s",salon.tours,salon.tours>1?"s":"",salon.pluie>0?"Pluie":"Soleil"));
                if(salon.connecte&&!salon.depart&&(salon.hote||(salon.confirmation&&salon.synchronise)))
                    action("Course",salon.pret?"Annuler ma validation":salon.hote&&!salon.confirmation?"Proposer le départ":"Je suis prêt",
                           [this]{demanderSalon(CommandeSalon::Pret);});
                else fixe("Course",salon.depart?"Départ imminent":salon.synchronise?"En attente de l’hôte":"Synchronisation…");
                if(!salon.depart)action("Retour","Quitter le salon",[this]{fermerSalon();});
            }
            break;
          case Page::Options:
            if(tab==0){
                choix("Section",sectionImage,{"Écran","Décor","Effets","Textures","Matière"},[this](int k){sectionImage=k;});
                if(sectionImage==0){
                    choix("Qualité générale",profil,{"Légère","Moyenne","Auto","Fine","Maximale"},[this](int k){appliquerProfil(k);});
                    entier("Définition 3D",definition,{"720p","1080p","1440p","Native"},1);
                    choix("Cadence",cadence==30?0:cadence==60?1:2,{"30 Hz","60 Hz","120 Hz"},[this](int k){cadence=30<<k;});
                    entier("Anticrénelage",aa,{"Sans","MSAA 4×"},1);
                    oui("Plein écran",pleinEcran);oui("Cadence affichée",afficherFps);
                    choix("Démo sur l’accueil",demo,{"Jamais","Après 5 s"},[this](int k){demo=k!=0;});
                    action("Mise à jour","Ouvrir",[this]{ouvrirMaj(Page::Options);});
                }else if(sectionImage==1){
                    entier("Distance d’affichage",horizon,{"Couloir","Étendu","Complet"});
                    entier("Détail du décor",detail,{"Léger","Moyen","Fin","Maximal"});
                    entier("Végétation",densite,{"Sans herbe","Légère","Moyenne","Dense","Extrême"});
                    entier("Faune",faune,{"Aucune","Discrète","Modérée","Abondante","Très dense"});
                    entier("Public des tribunes",public3d,{"Tribunes vides","Spectateurs 3D"});
                    entier("Matières et rochers",matieres,{"Allégés","Détaillés"});
                    entier("Rendu fovéal et raycast",optimisations,{"Les deux","Raycast","Fovéal","Aucun"});
                }else if(sectionImage==2){
                    entier("Ombres",ombres,{"Sans","Moyennes","Fines","PCSS"});
                    entier("Reflets de la chaussée",reflets,{"Sans","Planaires","SSR"});
                    entier("Halo lumineux",halo,{"Non","Oui"});
                    entier("Pluie extérieure",pluvio,{"Légère","Moyenne","Dense"});
                    entier("Rétroviseurs",glaces,{"Simples","15 Hz","30 Hz","Pleine cadence"});
                    v.push_back({"Gouttes sur la visière",fmt("%d %%",gouttes),{},gouttes/5,40,[this](int i){gouttes=5*i;}});
                }else if(sectionImage==3){
                    entier("Grain auto",materiaux,{"256 px","512 px","1024 px"});
                    entier("Filtrage anisotrope",anisotropie,{"1×","2×","4×","8×","16×"});
                    static constexpr int budgets[]={0,-1,128,256,512,1024,2048,4096,8192};
                    int k=0;for(int i=0;i<9;i++)if(image.budget==budgets[i])k=i;
                    choix("Budget mémoire",k,{"Auto","Libre","128 Mio","256 Mio","512 Mio","1 Gio","2 Gio","4 Gio","8 Gio"},
                          [this](int i){image.budget=budgets[i];});
                    choix("Définition de la source",image.source?int(std::log2(image.source))-5:0,
                          {"Auto","64 px","128 px","256 px","512 px","1024 px","2048 px","4096 px","8192 px"},
                          [this](int i){image.source=i?32<<i:0;});
                    v.push_back({"Distance proche",fmt("%d m",image.proche),{},image.proche,500,[this](int i){
                        image.proche=i;image.loin=std::max(i+1,image.loin);
                    }});
                    v.push_back({"Distance lointaine",fmt("%d m",image.loin),{},image.loin,5000,[this](int i){
                        image.loin=std::max(image.proche+1,i);
                    }});
                    action("Familles et matières","Personnaliser",[this]{sectionImage=4;ligne=1;});
                }else{
                    choix("Famille",famille,{std::begin(nomsFamilles),std::end(nomsFamilles)},[this](int k){famille=k;matiere=0;});
                    std::vector<std::string> noms{"Toute la famille"};std::vector<int> indices;
                    for(int i=0;i<47;i++)if(familleMatiere[i]==famille){noms.push_back(nomsMatieres[i]);indices.push_back(i);}
                    entier("Matière",matiere,std::move(noms));
                    auto& base=image.familles[famille];
                    auto& cible=matiere?image.couches[indices[matiere-1]]:base;
                    auto s=matiere?image.surface(indices[matiere-1]):base;
                    auto changer=[&cible,individuel=matiere!=0](SurfaceImage q){q.propre=individuel;cible=q;};
                    choix("Définition du matériau",s.taille?int(std::log2(s.taille))-5:0,
                          {"Comme la source","64 px","128 px","256 px","512 px","1024 px","2048 px","4096 px","8192 px"},
                          [changer,s](int k)mutable{s.taille=k?32<<k:0;changer(s);});
                    v.push_back({"Taille du motif",fmt("%d %%",s.motif),{},(s.motif-25)/5,75,
                                 [changer,s](int k)mutable{s.motif=25+k*5;changer(s);}});
                    v.push_back({"Netteté de près",fmt("%+.2f",.25*s.pres),{},s.pres+8,20,
                                 [changer,s](int k)mutable{s.pres=k-8;changer(s);}});
                    v.push_back({"Netteté au loin",fmt("%+.2f",.25*s.loin),{},s.loin+8,20,
                                 [changer,s](int k)mutable{s.loin=k-8;changer(s);}});
                    if(matiere)choix("Réglages de la matière",cible.propre,{"Hériter","Personnaliser"},[&cible,&base](int k){
                        if(cible.propre!=k){cible=k?base:SurfaceImage{};cible.propre=k;}
                    });
                    else action("Réglages de la famille","Réinitialiser",[&base]{base={};});
                }
            }else if(tab==1){
                entier("Niveau de réalisme",realisme,{"Arcade","Sport","Simulation"});
                choix("Boîte",!boiteAuto,{"Automatique","Manuelle"},[this](int i){boiteAuto=!i;});
                entier("Aide au volant",aide,{"Profil","Aucune","Légère","Forte"},-1);
                v.push_back({"Champ du cockpit",fmt("%d°",champ),{},champ-45,60,[this](int i){champ=i+45;}});
                oui("Instruments",instruments);oui("Carte du circuit",carte);oui("Classement",classement);oui("Fantôme du chrono",fantome);pourcent("Secousses",secousses,40);
            }else if(tab==2){
                pourcent("Volume général",volume);pourcent("Moteurs",volumeMoteurs);pourcent("Effets",volumeEffets);
                pourcent("Aigus",aigus);
                entier("Radio de la Route",station,{"Éteinte","Nuit","Crête","Port"});
            }else{
                choix("Section",sectionCommandes,{"Général","Conduite","Actions"},[this](int k){
                    sectionCommandes=k;actionCapture=-1;demandeCapture=-1;++revisionManette;
                });
                if(sectionCommandes==0){
                    pourcent("Zone morte du stick",zoneMorte,40,1);oui("Vibrations",vibrations);pourcent("Force des vibrations",force);
                    v.push_back({"Sensibilité",fmt("%.0f %%",100*sensibilite),{},int(std::lround(10*sensibilite))-1,19,
                                 [this](int i){sensibilite=.1f*(i+1);}});
                    oui("Pilote automatique",piloteAuto);
                    fixe("Direction / accélération","←  →   /   ↑");fixe("Frein / dérive","↓ ou Espace  /  Maj");
                    fixe("Rapports  + / −   ·   Replacer","E   /   A     ·     B");
                    fixe("Caméra · Météo · Pause · Rejouer","V     ·     M     ·     P     ·     R");
                }else{
                    choix("Pilote",joueurManette,{"J1","J2","J3","J4"},[this](int k){
                        joueurManette=k;actionCapture=-1;demandeCapture=-1;++revisionManette;
                    });
                    const int debut=sectionCommandes==1?0:5,fin=sectionCommandes==1?5:10;
                    for(int a=debut;a<fin;a++){
                        std::string val=actionCapture==a?"Appuyez… (B : annuler)":
                            profilsManette[joueurManette].liaisons[a].nom();
                        action(manette::nomAction(manette::ActionConduite(a)),std::move(val),[this,a]{
                            demandeCapture=a;actionCapture=a;++revisionManette;
                        });
                    }
                    action("Boutons du pilote","Réinitialiser",[this]{
                        profilsManette[joueurManette].reinitialiser();
                        actionCapture=-1;demandeCapture=-1;++revisionManette;
                    });
                }
            }
            break;
          case Page::Pause:
            action("Reprendre","",[this]{commencer();});
            entier("Stratégie de stand",choixPneus,{pneus[0],pneus[1],pneus[2],pneus[3]});
            action("Options de séance","",[this]{reglages(1);});
            action("Recommencer","",[this]{lancer();});
            action("Retour à l’accueil","",[this]{retourAccueil();});break;
          case Page::MiseAJour:
            action(maj.titre(),maj.bouton(enPause),[this]{demandeMaj=true;});
            oui("Rechercher au lancement",chercherAuLancement);
            action("Retour",retourMaj==Page::Options?"Réglages":"Accueil",[this]{retour();});
            break;
          default:break;
        }
        return v;
    }
    static constexpr Zone annonceMaj(){return {1134,64,354,50,0};}
    // Les lignes spéciales de la météo ont leur propre disposition sur l’écran.
    static Zone zone(Page p,int i){
        if(p==Page::Conditions){
            const Zone z[]={{196,173,244,48,0},{565,173,391,48,1},{348,299,571,48,2},
                {323,432,571,48,3},{309,565,537,48,4},{368,647,325,42,5},{224,719,605,48,6},{660,829,439,109,7}};
            return z[i];
        }
        if(p==Page::Pause)return {14,236+float(i)*124,494,99,i};
        if(p==Page::Options||p==Page::MiseAJour)return {444-i*4.f,206+i*67.f,586,49,i};
        return {452-i*4.f,184+i*73.f,470,55,i};
    }
    void appliquer(int i,int k){
        auto v=lignes();if(i<0||i>=int(v.size())||!v[i].regler)return;
        ligne=i;
        if(!v[i].liste.empty())k=cycle(k,int(v[i].liste.size()));
        else if(v[i].curseur())k=std::clamp(k,0,v[i].maximum);
        v[i].regler(k);
        if(page==Page::Pause&&i==1)demanderPneus();
        if(page==Page::Coupe)circuit=pisteManche(0);
    }
    void modifier(int d){
        auto v=lignes();
        if(ligne>=0&&ligne<int(v.size())&&(v[ligne].curseur()||!v[ligne].liste.empty()))appliquer(ligne,v[ligne].index+d);
    }
    void deplacer(int d){
        auto v=lignes();int n=int(v.size());
        for(int i=0;i<n;++i){ligne=cycle(ligne+d,n);if(v[ligne].regler)return;}
    }
    void valider(){
        if(page==Page::Accueil){
            if(selection==0){joueurs=1;choixCircuit();}
            if(selection==1)partage();
            if(selection==2)reglages(0);
        }else if(page==Page::Parcours)ouvrir(Page::Conditions);
        else if(page==Page::Conditions)ouvrir(Page::Garage);
        else if(page==Page::Garage)lancer();
        else if(page==Page::Partage){
            if(ligne==int(lignes().size())-1)appliquer(ligne,0);else ouvrir(Page::Parcours);
        }else if(page==Page::Salon){
            auto v=lignes();if(ligne<0||ligne>=int(v.size()))return;
            if(v[ligne].liste.empty())appliquer(ligne,0);else modifier(1);
        }
        else if(page==Page::Coupe){
            if(ligne==2&&saisonEnCours)reprendreSaison();
            else{circuit=pisteManche(0);ouvrir(Page::Conditions);}
        }
        else if(page==Page::Resultats){
            if(salon.course){commandeSalon=CommandeSalon::Fermer;retourAccueil();}
            else if(mode==1&&finChampionnat)retourAccueil();
            else lancer(mode==1);
        }else if(page==Page::Pause&&ligne==1){demanderPneus();commencer();}
        else if(page==Page::Options||page==Page::MiseAJour){
            auto v=lignes();
            if(ligne>=0&&ligne<int(v.size())){
                if(v[ligne].liste.empty()&&!v[ligne].curseur())appliquer(ligne,0);else modifier(1);
            }
        }
        else if(page==Page::Pause)appliquer(ligne,0);
    }
    void etapeMenu(int i){
        if(!i)choixCircuit();
        if(i==1)ouvrir(Page::Conditions);
        if(i==2)ouvrir(Page::Garage);
        if(i==3)lancer();
    }
    void touche(int key){
        if(actionCapture>=0){
            if(key==27){actionCapture=-1;demandeCapture=-1;++revisionManette;}
            return;
        }
        if(attenteClassement||(page==Page::Salon&&salon.depart))return;
        if(salon.course&&page==Page::Piste){
            if(key==27){commandeSalon=CommandeSalon::Fermer;retourAccueil();return;}
            if(key=='P'||key=='M'||key=='R'||key==120)return;
        }
        if(page==Page::Salon){
            if(saisirSalon(key))return;
            if(key==9&&!salon.ouvert){editionCode=false;appliquer(0,1-ongletSalon);return;}
        }
        if(page==Page::Pause&&key==9&&joueurs>1){ligne=1;changerPiloteStand(selectionStand+1);return;}
        survole=-1;
        if(key==27){retour();return;}
        if(key==122||key=='F'){pleinEcran=!pleinEcran;return;}
        if(key==123){afficherFps=!afficherFps;return;}
        if(key==121){cadence=cadence==60?120:60;return;}
        if(key==120){piloteAuto=!piloteAuto;return;}
        if(key==119){station=cycle(station+1,4);return;}
        if((key=='R')&&enCourse()&&page!=Page::Resultats){lancer();return;}
        if(key=='P'&&enCourse()&&page!=Page::Resultats){
            if(pause())commencer();else suspendre();return;
        }
        if(page==Page::Piste){
            if(key=='V')plans[0]=plan=vue(plan,1);
            if(key>=113&&key<=115)plans[key-112]=vue(plans[key-112],1);
            if(key=='M')pluie=pluie>0?0:intensitePluie;
            // L'explosion se regarde quelques secondes. Entrée la passe.
            if(key==13)passerExplosion=true;
            return;
        }
        if(key==13||key==32){valider();return;}
        if(page==Page::Resultats)return;
        int d=key==37||key==38?-1:key==39||key==40?1:0;
        if(page==Page::Accueil||page==Page::Parcours){
            if(key>='1'&&key<='9'&&key-'1'<nombreCircuits)circuit=key-'1';
            if(key==9)changerMode(1);
            if(key=='T')discipline(mode==2?0:2);
            if(key=='C')ouvrir(Page::Conditions);
            if(key=='G')ouvrir(Page::Garage);
            if(key=='J')partage();
            if(key=='D')lancer();
            if(key=='M')pluie=pluie>0?0:intensitePluie;
            if(page==Page::Accueil&&key=='U'){ouvrirMaj(Page::Accueil);return;}
            if(page==Page::Accueil&&d&&(key==38||key==40)){
                do{selection=cycle(selection+d,3);}while(selection==1&&!multiActif);
            }else if(d)parcours(d);
            return;
        }
        if(page==Page::Options){
            if(key==9||key=='E'||key==34){reglages(tab+1);return;}
            if(key=='A'||key==33){reglages(tab-1);return;}
            if(key==36||key==35){
                auto v=lignes();
                if(v[ligne].curseur())appliquer(ligne,key==36?0:v[ligne].maximum);
                return;
            }
        }
        if(key==38||key==40)deplacer(d);
        else if(d)modifier(d);
    }
    int survole=-1,glisse=-1;
    void pointeur(float x,float y,bool validerClic){
        if(attenteClassement||(page==Page::Salon&&salon.depart))return;
        survole=-1;
        if(page==Page::Pause&&joueurs>1&&x>=547&&x<547+joueurs*106&&y>442&&y<491){
            ligne=1;if(validerClic)changerPiloteStand(int((x-547)/106));return;
        }
        if(page==Page::Accueil){
            if(!maj.annonce().empty()&&annonceMaj().contient(x,y)){
                survole=7;if(validerClic)ouvrirMaj(Page::Accueil);
                return;
            }
            for(int i=0;i<4;i++)if(onglet(i).contient(x,y)){
                if(disponible(i)){survole=i;if(validerClic)discipline(i);}
                return;
            }
            if(x>=465&&x<1405&&y-arche(x)>=-22&&y-arche(x)<=91){
                int i=std::clamp(int((x-486+(y-arche(x))*.31f)/226),0,3);
                if(disponible(i)){survole=i;if(validerClic)discipline(i);}
                return;
            }
            for(int i=0;i<3;i++)if(lame(i).contient(x,y)){
                if(i==1&&!multiActif)return;
                survole=4+i;selection=i;if(validerClic)valider();return;
            }
            if(validerClic&&y>877&&y<943&&x>=22&&x<514){
                if(x<192)valider();else if(x<313)changerMode(1);else lancer();
            }
            return;
        }
        if(page==Page::Piste)return;
        if(page==Page::Salon&&editionCode){
            if(!validerClic)return;
            editionCode=false;
        }
        if(page==Page::Resultats){if(validerClic&&y>=812){if(x<590)retour();else valider();}return;}
        if(y>840&&x<286&&page!=Page::Pause){if(validerClic)retour();return;}
        if(page==Page::Parcours||page==Page::Conditions||page==Page::Garage){
            for(int i=0;i<4;i++)if(etape(i,page!=Page::Parcours).contient(x,y)){survole=i;if(validerClic)etapeMenu(i);return;}
        }
        if(page==Page::Parcours){
            if(y>=444&&y<=551){
                for(int d:{-1,1})if(std::abs(x-(d<0?235:1320))<=51){
                    survole=d<0?4:5;if(validerClic)parcours(d);return;
                }
            }
            if(y>728&&y<902&&x>1144&&x<1494){survole=6;if(validerClic)valider();return;}
            if(y>298&&y<752){
                if(x<184&&validerClic)parcours(-1);
                if(x>1351&&validerClic)parcours(1);
            }
            return;
        }
        if(page==Page::Options&&y>53&&y<159&&x>421&&x<1381){
            if(validerClic)reglages(int((x-421)/240));return;
        }
        if(page==Page::Pause&&x>=517&&x<1469&&y>136&&y<439){
            ligne=1;if(validerClic)appliquer(1,int((x-517)/238));return;
        }
        auto v=lignes();
        for(int i=0;i<int(v.size());++i){
            auto z=zone(page,i);bool dessus=z.contient(x,y);
            if(v[i].curseur()&&y>=z.y&&y<=z.y+z.h&&x>=z.x-30&&x<=z.x+z.l+30)dessus=true;
            if(!dessus&&page!=Page::Pause&&page!=Page::Conditions&&page!=Page::Salon)
                dessus=x>=21&&x<z.x&&y>=z.y-4&&y<=z.y+z.h+5;
            if(!dessus||!v[i].regler)continue;
            ligne=i;
            if(page==Page::Salon&&!salon.ouvert&&ongletSalon&&i==2&&validerClic){
                lettreSalon=std::min(int(codeSalon.size()),std::clamp(int((x-z.x)/117),0,3));editionCode=true;return;
            }
            if(validerClic){
                if(v[i].curseur()){glisse=i;reglerGlissiere(x);}
                else if(page==Page::Pause){if(i==1)modifier(1);else appliquer(i,0);}
                else if(!v[i].liste.empty()){
                    if(v[i].defilant())modifier(x>=z.x&&x<z.x+z.l*.5f?-1:1);
                    else if(x<z.x)modifier(1);
                    else appliquer(i,std::min(int(v[i].liste.size())-1,int((x-z.x)/z.l*v[i].liste.size())));
                }else appliquer(i,0);
            }
            return;
        }
    }
    void reglerGlissiere(float x){
        auto v=lignes();if(glisse<0||glisse>=int(v.size())||!v[glisse].curseur())return;
        auto z=zone(page,glisse);float largeur=z.l-(page==Page::Options?117.f:0.f);
        appliquer(glisse,int(std::lround((x-z.x)/largeur*v[glisse].maximum)));
    }
    void clic(int x,int y,int w,int h){
        if(w<=0||h<=0)return;
        Cadre c(w,h);glisse=-1;
        pointeur((x-c.x)/c.sx,(y-c.y)/c.sy,true);
    }
    void survol(int x,int y,int w,int h,bool maintenu=false){
        if(w<=0||h<=0)return;
        Cadre c(w,h);
        if(maintenu&&glisse>=0){reglerGlissiere((x-c.x)/c.sx);return;}
        glisse=-1;pointeur((x-c.x)/c.sx,(y-c.y)/c.sy,false);
    }
};
}
