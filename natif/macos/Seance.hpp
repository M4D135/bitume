// Inclus dans l'espace bitume après les options de lancement.
struct Jeu {
    Rendu rendu;
    std::vector<Circuit> circuits;
    Tableau hud;
    Diorama diorama;
    TourTV tourTV;
    Course course{};
    Physique physique;
    RouteSansFin route{physique};
    ReserveRoute reserve;
    Championnat coupe;
    Preferences prefs;
    OptionsMenu optionsMenu;
    Reprise reprise;
    Fantome fantome;
    Phase phase=Phase::Choix;
    Page page=Accueil;
    Discipline mode=GrandPrix;
    int numero,plan,participants,nbTours,joueurs,ligne=0,saisonCoupe=0,rotation=0,selectionAccueil=0,lettreSalon=0;
    int numeroDecor=-1; // Dans Parcours, le diorama peut devancer le décor 3D.
    float pluie;
    const bool interactif;
    const fs::path ressources;
    bool sale=true,enCoupe=false,sansFin=false,confirmer=false;
    int pasImage=0;
    std::array<int,4> plans{0,1,1,1};
    RecordChrono record;
    std::array<bool,128> touches{};
    Son son;
    bool sonActif=true;
    std::array<Manette,4> manettes;
    std::array<RetourManette,4> vibrations;
    std::array<__weak GCController*,4> attributionManettes{};
    manette::Capture captureManette{};
    std::array<GuideVirages,4> guides{};
    std::vector<ViragePilote> virages;
    VoixVirage voix;
    bool voixPermise=false;
    void silence(){
        voix.silence();
        for(auto& moteur:vibrations)moteur.arreter();
    }
    std::array<LectureManette,4> pads{};
    std::array<Texture,4> ecrans{};
    std::array<Tableau,4> compteurs;
    Programme assembler=nil;
    Texture fondEcran=nil;
    double dernier=0,accu=0;
    explicit Jeu(const Options& o):rendu(MTLCreateSystemDefaultDevice(),o.ressources),
       circuits(catalogue(o.ressources)),physique(o.ressources),numero(o.circuit),plan(o.plan),participants(o.participants),
       nbTours(o.tours),joueurs(o.joueurs),pluie(o.pluie),interactif(o.interactif),ressources(o.ressources){
        voixPermise=interactif&&!o.muet;
        if(interactif){
            prefs.stocker(false);coupe.charger(circuits);
            auto args=NSProcessInfo.processInfo.arguments;
            plans=prefs.cameras;
            if(![args containsObject:@"--vue"]&&![args containsObject:@"--poursuite"])plan=plans[0];
            const fs::path app=NSBundle.mainBundle.bundlePath.fileSystemRepresentation;
            if(auto v=maj::versionDe(app)){
                systemeMaj=std::make_shared<maj::SystemeMac>(app);
                miseur=std::make_unique<maj::Miseur>("macos",*v,systemeMaj);
                optionsMenu.installee=v->texte()+" ("+std::to_string(v->build)+")";
            }
        }
        prefs.saison=o.saison;prefs.moment=o.moment;prefs.meteo=pluie>0;
        prefs.intensite=std::clamp(int(round(pluie*4)),0,4);
        mode=o.route?Infini:o.coupe>=0?ChampionnatMode:participants==1?Chrono:GrandPrix;
        if(o.coupe>=0){
            saisonCoupe=o.coupe;
            verifier(coupe.creer(formules[saisonCoupe],circuits),"Calendrier incomplet");
            numero=coupe.circuit();
        }
        choisir(numero);ouvrir(o.page);
    }
    const Circuit& piste()const{return sansFin?route.piste():circuits[numero];}
    int niveauPluie()const{return niveauGerbes(prefs.image.resoudre(rendu.profilMachine()));}
    bool estNeige()const{return tombeNeige(int(rendu.teinteArbre.w),prefs.saison);}
    void chargerSelection(){
        if(page==Parcours)diorama.fermer();
        if(sansFin||numeroDecor==numero)return;
        rendu.chargerCircuit(circuits[numero]);
        numeroDecor=numero;
    }
    void ouvrir(Page p){
        relacher();piloteStand=0;refusPneu=false;
        captureManette.active=false;optionsMenu.actionCapture=-1;optionsMenu.demandeCapture=-1;
        // Retour, Conditions et Garage valident la sélection courante.
        if(page==Parcours&&p!=Parcours)chargerSelection();
        page=p;ligne=0;sale=true;confirmer=false;
        optionsMenu.section=0;optionsMenu.confirmer=false;optionsMenu.enCourse=phase==Phase::Pause;
        if(p==Garage)rotation=0;
        if(p==Saisie)lettreSalon=std::clamp(int(codeSalon.size()),0,3);
        if(p==Reglages&&phase==Phase::Pause)ligne=1;
    }
    void choisir(int n){
        silence();calculClassement=false;
        if(sansFin){route.arreter();sansFin=false;}
        if(enCoupe){coupe.annuler();enCoupe=false;}
        reprise.effacer();record={};fantome={};
        numero=boucle(n,int(circuits.size()));chargerSelection();
        depart(course,piste(),participants,nbTours);phase=Phase::Choix;touches.fill(false);
        dernier=0;accu=0;ouvrir(Accueil);
    }
    void discipline(int n,bool options=true){
        mode=Discipline(boucle(n,4));participants=mode==Chrono?1:12;
        if(mode!=GrandPrix)joueurs=1;
        nbTours=mode==Chrono?1:3;
        depart(course,piste(),participants,nbTours);ouvrir(mode==ChampionnatMode&&options?Saisons:Accueil);
    }
    void changerTours(int sens=1){
        if(piste().ouvert||mode==Infini)return;
        // La touche N conserve les raccourcis 1 → 3 → 5. Deux tours se
        // choisissent également dans la page Conditions.
        if(page==Conditions){
            constexpr int choix[]={1,2,3,5};
            nbTours=choix[boucle((nbTours==5?3:nbTours-1)+sens,4)];
        }else nbTours=nbTours==5?1:nbTours==1?3:5;
        depart(course,piste(),participants,nbTours);sale=true;
    }
    NSString* cleRecord()const{
        return [NSString stringWithFormat:@"BITUME.p65.%@.%@.%d.%d",@(piste().id.c_str()),record.pluie?@"pluie":@"sec",
                prefs.niveau,record.pluie?prefs.intensite:0];
    }
    NSString* cleFantome()const{return [cleRecord() stringByAppendingString:@".trace"];}
    void commencer(){
        silence();guides={};virages.clear();
        calculClassement=false;
        if(mode==ChampionnatMode){
            if(!coupe.active()||coupe.termine()){ouvrir(Saisons);return;}
            if(numero!=coupe.circuit())choisir(coupe.circuit());
            enCoupe=true;participants=12;
        }
        if(sansFin)route.arreter();
        sansFin=mode==Infini;
        physique.saison=prefs.saison;physique.vent=prefs.vent;
        physique.feux=interactif&&participants>1&&!physique.salon.depart;physique.niveau=prefs.niveau;physique.aide=prefs.aide;physique.manuelle=prefs.boite;
        physique.difficulte=prefs.rivaux;physique.joueurs=joueurs;physique.pneusDepart=prefs.gommes;
        physique.haut={};physique.bas={};physique.derive={};physique.analogique={};
        if(sansFin){
            reserve={};
            route.charger(ressources);
            route.preparer=[this](Monde& monde){return preparerDecorRoute(rendu,monde);};
            route.demarrer(course,interactif?arc4random():1,pluie);rendu.chargerCircuit(route.piste());
            numeroDecor=-1;
        }else{
            // Le raccourci Départ peut sauter les pages Conditions et Garage.
            chargerSelection();
            physique.depart(course,piste(),participants,nbTours,pluie);
        }
        if(!sansFin)for(int j=0;j<course.participants;j++)course.pilotes[j].gomme=physique.etats[j].pneus;
        rendu.traces={};rendu.gerbes.effacer();rendu.feux.effacer();
        tourTV.reset();tourTV.livree=prefs.livree;
        if(!sansFin&&participants==12&&joueurs==1)tourTV.suivre(course,piste(),physique.etats);
        if(enCoupe)coupe.demarrer(course,piste());
        phase=Phase::Piste;ouvrir(Accueil);reprise.effacer();touches.fill(false);pasImage=0;
        record={};fantome={};
        if(interactif&&!sansFin&&course.participants==1){
            record.actif=true;record.pluie=pluie>0;record.meteoChangee=prefs.meteo==2;
            const double t=[NSUserDefaults.standardUserDefaults doubleForKey:cleRecord()];
            if(std::isfinite(t)&&t>0&&t<86400){record.temps=t;fantome.charger(cleFantome());}
            if(piste().ouvert||physique.chronoParti)fantome.noter(course,false,false);
        }
        dernier=0;accu=0;
    }
    void changerMeteo(){
        if(record.actif&&(phase==Phase::Piste||phase==Phase::Pause))record.meteoChangee=true;
        prefs.meteo=pluie>0?0:1;pluie=prefs.eau(course.temps);sale=true;
    }
    bool calculClassement=false;
    void validerCoupe(bool abandon){
        if(enCoupe&&coupe.valider(course,piste(),pluie,abandon,physique.etats)&&interactif)coupe.sauver();
    }
    void terminer(bool abandon=false){
        silence();phase=Phase::Arrivee;ouvrir(Accueil);son.musique(false);son.emettre(course,pluie,false);
        calculClassement=!abandon&&!sansFin&&!physique.salon.course&&participants>1&&!physique.finirClassement(course,16);
        if(!calculClassement)validerCoupe(abandon);
        if(sansFin&&interactif){
            auto a=NSUserDefaults.standardUserDefaults;
            if(route.score()>[a integerForKey:@"BITUME.p65.distance"])[a setInteger:route.score() forKey:@"BITUME.p65.distance"];
        }
        if(!record.actif||record.meteoChangee||record.pluie!=(pluie>0))return;
        const double t=course.meilleur;
        if(!std::isfinite(t)||t<=0||t>=86400||(record.temps>0&&t>=record.temps))return;
        [NSUserDefaults.standardUserDefaults setDouble:t forKey:cleRecord()];
        fantome.sauver(cleFantome());record.temps=t;record.nouveau=true;
    }
    void pause(){
        silence();relacher();touches.fill(false);if(physique.salon.course)return;
        if(phase==Phase::Piste){phase=Phase::Pause;ouvrir(Arret);}
        reprise.lecture=false;son.musique(false);son.emettre(course,pluie,false);
    }
    #include "Salon.hpp"
    void reprendre(){
        phase=Phase::Piste;dernier=0;ouvrir(Accueil);touches.fill(false);
    }
    Lignes lignes()const{
        static constexpr const char* niveau[]={"Arcade","Sport","Simulation"},*ia[]={"Faciles","Normaux","Coriaces"};
        static constexpr const char* saisons[]={"Printemps","Été","Automne","Hiver"};
        static constexpr const char* moments[]={"Aube","Crépuscule","Jour","Nuit","Cycle jour / nuit"};
        static constexpr const char* meteo[]={"Soleil","Pluie","Variable"};
        static constexpr const char* intensite[]={"Bruine","Légère","Modérée","Forte","Déluge"};
        static constexpr const char* vent[]={"Naturel","Calme","Brise","Fort","Tempête"};
        static constexpr const char* livrees[]={"Rouge et ivoire","Outremer","Vert anglais","Safran","Prune","Argent",
                "Orange","Graphite","Bordeaux","Azur","Olive","Sarcelle"};
        const auto& p=prefs;
        auto gomme=[](int n){return n<0||n>3?"Auto":pneus[n];};
        const Ligne retour={"Retour","",true};
        if(optionsMenu.compose(page))return optionsMenu.lire(page,prefs,rendu.profilMachine()).lignes;
        switch(page){
          case Conditions:return {
            {"Distance",mode==Infini?"Sans fin":piste().ouvert?"Point à point":texte(nbTours==1?"%d tour":"%d tours",nbTours)},
            {"Rivaux",mode==Chrono?"Solo":mode==Infini?"Trafic":ia[p.rivaux]},
            {"Saison",saisons[p.saison]},{"Moment de la course",moments[p.moment]},
            {"Météo",meteo[p.meteo]},{"Intensité de la pluie",intensite[p.intensite]},{"Vent",vent[p.vent]},
            {"Garage et pilotes","",true},{"Départ","",true}};
          case Garage:{
              Lignes l={{"Monoplace",livrees[p.livree]},{"Tourner la voiture",texte("%d°",rotation)},{"Caméra",vues[plan]}};
              for(int i=0;i<joueurs;i++)l.push_back({texte("Pneus du pilote %d",i+1),gomme(p.gommes[i])});
              l.push_back({"Conditions","",true});l.push_back({"Départ","",true});return l;
          }
          case Reglages:return {{"Niveaux de réalisme",niveau[p.niveau]},{"Boîte",p.boite?"Manuelle":"Automatique"},
            {"Aide au volant",p.aide<0?"Profil":p.aide==2?"Forte":p.aide==1?"Légère":"Aucune"},
            {"Champ du cockpit",texte("%d°",p.champ)},{"Secousses",texte("%d %%",p.secousses*5)},
            {"Gêne sur la visière",texte("%d %%",p.gouttes)},
            {"Sensibilité de direction",texte("%d %%",p.sensibilite*10)},{"Fantôme du chrono",p.ghost?"Visible":"Masqué"},retour};
          case SonPage:return {{"Volume général",texte("%d %%",p.volume*5)},
              {"Moteurs",texte("%d %%",p.moteurs*5)},{"Effets",texte("%d %%",p.effets*5)},
              {"Aigus",texte("%d %%",p.aigus*5)},
              {"Musique d’accueil",p.musiqueTitre?"Oui":"Non"},
              {"Radio en route",Son::stationRadio(p.stationRadio)},retour};
          case CommandesPage:return {{"Pilote 1","Flèches",true},{"Pilote 2","Z Q S D",true},{"Pilote 3","I J K L",true},
            {"Pilote 4","Pavé 8 4 5 6",true},{"Rapport +  /  −","E  /  A",true},{"Dérive","Majuscule",true},
            {"Vue  /  Météo  /  Pause","V  /  M  /  P",true},{"Revoir la course","L en pause",true},retour};
          case EnLigne:return {{"Sur ce Mac",texte("%d pilote%s",locaux,locaux==1?"":"s")},{"Créer un salon","",true},{"Rejoindre par code","",true},retour};
          case Saisie:return {{"Saisir les quatre lettres",codeSalon+std::string(4-codeSalon.size(),'-'),true},retour};
          case Salon:{
              auto& s=physique.salon;
              return {{s.hote?"Code à partager":"Code de la partie",s.code.empty()?"…":s.code,true},
                      {"Pilotes",resumeSalon(s),true},{"Prêts",texte("%d",s.prets),true},
                      {actionSalon(s),"",true},
                      {"Quitter le salon","",true}};
          }
          case Partage:return {{"Écran partagé",texte("%d pilote%s",joueurs,joueurs==1?"":"s")},{"Commandes","",true},
                              {"Garage et pilotes","",true},{"Départ local","",true},{"En ligne","",true},
                              {"À deux",p.vertical?"Côte à côte":"Haut et bas"},retour};
          case Saisons:{
              static constexpr const char* noms[]={"Europe","Monde","Intégral"};
              Lignes r;
              if(coupe.active()){
                  if(!coupe.termine())r.push_back({"Continuer",texte("Manche %d / %d",coupe.index()+1,coupe.nombre()),true});
                  r.push_back({"Classement",coupe.nom(),true});
              }
              r.push_back({"Nouvelle saison",noms[saisonCoupe]});
              r.push_back({confirmer?"Remplacer la saison ?":"Commencer",confirmer?"Confirmer":"",true});r.push_back(retour);return r;
          }
          case Arret:{
              Lignes l={{"Reprendre","",true}};
              if(physique.stands)for(int j=0;j<joueurs;j++)
                  l.push_back({texte("Au prochain arrêt   ·   J%d",j+1),gomme(physique.etats[j].prochains)});
              l.push_back({"Options de séance","",true});
              if(!sansFin)l.push_back({"Revoir la course","L",true});
              l.push_back({"Recommencer","R",true});
              if(enCoupe)l.push_back({"Abandon classé","",true});
              l.push_back({"Retour au menu","",true});return l;
          }
          default:return {};
        }
    }
    void retour(){
        if(page==Salon){physique.fermerSalon();ouvrir(EnLigne);}
        else if(page==EnLigne)ouvrir(Partage);
        else if(page==Saisie)ouvrir(EnLigne);
        else if(page==Conditions&&mode!=Infini)ouvrir(mode==ChampionnatMode?Saisons:Parcours);
        else if(page==ImagePage||page==SonPage)ouvrir(Reglages);
        else if(page==CommandesPage)ouvrir(parentCommandes);
        else if(page==Classement)ouvrir(Saisons);
        else if(phase==Phase::Pause&&page==Arret)choisir(numero);
        else if(phase==Phase::Pause)ouvrir(Arret);
        else ouvrir(Accueil);
    }
    std::shared_ptr<maj::SystemeMac> systemeMaj;
    std::unique_ptr<maj::Miseur> miseur;
    unsigned revisionMaj=0;
    bool relancer=false;        // l'application doit laisser la place à la nouvelle
    void ouvrirMaj(){ouvrir(Reglages);changerSection(3);}
    // À chaque image des menus : reprendre l'avancement du fil de travail.
    void suivreMaj(){
        if(!miseur||revisionMaj==miseur->revision())return;
        revisionMaj=miseur->revision();
        optionsMenu.maj=miseur->suivi();
        if(page==Accueil||page==Reglages)sale=true;
    }
    Page parentCommandes=Reglages;
    void changerSection(int n){
        auto noms=OptionsMenu::rubriques(page);
        if(noms.empty())return;
        relacher();captureManette.active=false;optionsMenu.actionCapture=-1;optionsMenu.demandeCapture=-1;
        optionsMenu.section=boucle(n,int(noms.size()));
        optionsMenu.confirmer=false;ligne=page==Reglages&&!optionsMenu.section&&phase==Phase::Pause?1:0;
        sale=true;
    }
    void changerCamera(int j){
        auto& vue=j?plans[j]:plan;
        vue=vueSuivante(vue);
        prefs.cameras[j]=vue;
        if(interactif)prefs.stocker(true);
    }
    void action(int d){
        auto l=lignes();
        if(ligne>=int(l.size()))return;
        auto& p=prefs;sale=true;
        auto cycle=[&](int& n,int taille){n=boucle(n+d,taille);};
        auto gomme=[&](int& n){n=boucle(n+1+d,5)-1;};
        auto& item=l[ligne];
        if(optionsMenu.compose(page)){
            if(ligne==int(l.size())-1){retour();return;}
            if(!item.action)optionsMenu.confirmer=false;
            optionsMenu.regler(page,p,rendu.profilMachine(),ligne,d);
            if(page==Reglages&&optionsMenu.section==1){
                if(ligne)plans[ligne]=p.cameras[ligne];
                else plan=p.cameras[0];
            }
            if(std::exchange(optionsMenu.demandeMaj,false)&&miseur)relancer|=miseur->agir(optionsMenu.enCourse);
            if(optionsMenu.demandeCapture>=0){
                int a=std::exchange(optionsMenu.demandeCapture,-1);
                int j=std::clamp(optionsMenu.joueurManette,0,3);
                manette::EtatBrut brut=pads[j].brut;
                if(!brut.connectee)for(const auto& pd:pads)if(pd.connectee){brut=pd.brut;break;}
                captureManette.demarrer(j,manette::ActionConduite(a),brut);
                optionsMenu.actionCapture=a;
            }
            enregistrerOptions();
            return;
        }
        switch(page){
          case Conditions:
            if(ligne==0)changerTours(d);
            if(ligne==1&&mode!=Chrono&&mode!=Infini)cycle(p.rivaux,3);
            if(ligne==2)cycle(p.saison,4);
            if(ligne==3)cycle(p.moment,5);
            if(ligne==4||ligne==5){
                if(ligne==4)cycle(p.meteo,3);
                else{p.intensite=std::clamp(p.intensite+d,0,4);if(!p.meteo)p.meteo=1;}
                pluie=p.eau(0);
            }
            if(ligne==6)cycle(p.vent,5);
            if(ligne==7)ouvrir(Garage);
            else if(ligne==8)commencer();
            break;
          case Garage:
            if(ligne==0)cycle(p.livree,12);
            else if(ligne==1)rotation=boucle(rotation+d*15,360);
            else if(ligne==2)p.cameras[0]=plan=vueSuivante(plan,d);
            else if(ligne<3+joueurs)gomme(p.gommes[ligne-3]);
            else if(ligne==3+joueurs)ouvrir(Conditions);
            else commencer();
            break;
          case Reglages:
            if(ligne==0||ligne==2){
                if(phase==Phase::Choix){
                    if(!ligne)cycle(p.niveau,3);
                    else p.aide=boucle(p.aide+1+d,4)-1;
                }
            }else if(ligne==1){cycle(p.boite,2);physique.manuelle=p.boite;}
            else if(ligne==3)p.champ=std::clamp(p.champ+d,45,105);
            else if(ligne==4)p.secousses=std::clamp(p.secousses+d,0,20);
            else if(ligne==5)p.gouttes=std::clamp(p.gouttes+10*d,0,200);
            else if(ligne==6)p.sensibilite=std::clamp(p.sensibilite+d,1,20);
            else if(ligne==7)cycle(p.ghost,2);
            else retour();
            break;
          case SonPage:
            if(ligne==0)p.volume=std::clamp(p.volume+d,0,20);
            else if(ligne==1)p.moteurs=std::clamp(p.moteurs+d,0,20);
            else if(ligne==2)p.effets=std::clamp(p.effets+d,0,20);
            else if(ligne==3)p.aigus=std::clamp(p.aigus+d,0,20);
            else if(ligne==4)cycle(p.musiqueTitre,2);
            else if(ligne==5)cycle(p.stationRadio,4);
            else retour();
            break;
          case EnLigne:
            if(!ligne)locaux=3-locaux;
            else if(ligne==1)connexion("");
            else if(ligne==2){codeSalon.clear();ouvrir(Saisie);}
            else retour();
            break;
          case Saisie:
            if(ligne)retour();
            else if(codeSalon.size()==4)connexion(codeSalon);
            else{
                if(lettreSalon>=int(codeSalon.size()))codeSalon+='A';
                if(lettreSalon<3)++lettreSalon;
            }
            break;
          case Salon:
            if(ligne==3)validerSalon();
            else if(ligne==4)retour();
            break;
          case Partage:
            if(ligne==0)joueurs=1+boucle(joueurs-1+d,4);
            else if(ligne==1){parentCommandes=Partage;ouvrir(CommandesPage);}
            else if(ligne==2)ouvrir(Garage);
            else if(ligne==3)commencer();
            else if(ligne==4)ouvrir(EnLigne);
            else if(ligne==5)cycle(p.vertical,2);
            else retour();
            break;
          case CommandesPage:retour();break;
          case Saisons:
            if(!item.action){cycle(saisonCoupe,3);confirmer=false;}
            else if(ligne==int(l.size())-1){discipline(GrandPrix);return;}
            else if(ligne==int(l.size())-2){
                if(coupe.active()&&!coupe.termine()&&!confirmer){confirmer=true;return;}
                verifier(coupe.creer(formules[saisonCoupe],circuits),"Calendrier incomplet");
                if(interactif)coupe.sauver();
                choisir(coupe.circuit());ouvrir(Conditions);
            }else if(coupe.termine()||ligne==1)ouvrir(Classement);
            else{choisir(coupe.circuit());ouvrir(Conditions);}
            break;
          case Arret:
            if(!ligne)reprendre();
            else if(!item.action){
                int j=ligne-1;
                piloteStand=j;
                refusPneu=!physique.demanderPneus(boucle(physique.etats[j].prochains+d,4),j);
            }else if(ligne==int(l.size())-1)choisir(numero);
            else if(enCoupe&&ligne==int(l.size())-2)terminer(true);
            else if(ligne==int(l.size())-2-int(enCoupe))commencer();
            else if(ligne==1+(physique.stands?joueurs:0))ouvrir(Reglages);
            else reprise.ouvrir();
            break;
          default:break;
        }
        enregistrerOptions();
    }
    void multijoueur(){
        int n=joueurs;
        if(mode!=GrandPrix)discipline(GrandPrix);
        joueurs=std::max(n,2);ouvrir(Partage);
    }
    void solo(){
        joueurs=1;
        if(mode==Infini)commencer();
        else ouvrir(mode==ChampionnatMode?Saisons:Parcours);
    }
    void parcours(int n){
        numero=boucle(n,int(circuits.size()));
        depart(course,piste(),participants,nbTours);
        ouvrir(Parcours);
    }
    int piloteStand=0;
    bool refusPneu=false;
    void onglet(int k){
        if(page!=CommandesPage)parentCommandes=Reglages;
        ouvrir(ongletsOptions[boucle(k,4)]);
    }
    void changerOnglet(int sens=1){
        for(int i=0;i<4;i++)if(page==ongletsOptions[i]){onglet(i+sens);break;}
    }
    void toucherPage(int code,bool entree){
        if(code==53){retour();return;}
        if(pageOptions(page)&&(code==48||code==30||code==33)){changerOnglet(code==33?-1:1);return;}
        if(pageOptions(page)&&(code==12||code==14||code==116||code==121)){
            changerSection(optionsMenu.section+((code==12||code==116)?-1:1));return;
        }
        auto l=lignes();
        if(l.empty())return;
        if(optionsMenu.compose(page)&&(code==115||code==119||((code==123||code==124)&&touches[56]))){
            const auto fiche=optionsMenu.lire(page,prefs,rendu.profilMachine());
            if(ligne<int(fiche.champs.size())&&fiche.champs[ligne].crans){
                auto& champ=fiche.champs[ligne];
                int grandPas=std::max(1,champ.crans/20);
                int delta=code==115?-champ.position:code==119?champ.crans-champ.position:code==123?-grandPas:grandPas;
                if(delta)action(delta);
                return;
            }
        }
        if(page==Saisie&&ligne==0&&(code==123||code==124||code==125||code==126)){
            static constexpr std::string_view lettres="ABCDEFGHJKLMNPQRSTUVWXYZ";
            if(code==123||code==124){
                lettreSalon=std::clamp(lettreSalon+(code==123?-1:1),0,std::min(3,int(codeSalon.size())));
            }else{
                if(lettreSalon>=int(codeSalon.size()))codeSalon+='A';
                else{
                    int idx=int(lettres.find(codeSalon[lettreSalon]));
                    codeSalon[lettreSalon]=lettres[boucle((idx<0?0:idx)+(code==126?1:-1),int(lettres.size()))];
                }
            }
            return;
        }
        if(code==125||code==126||code==48){
            if(page==CommandesPage&&!optionsMenu.section){ligne=int(l.size())-1;return;}
            optionsMenu.confirmer=false;
            int d=code==126?-1:1;
            do{
                ligne=boucle(ligne+d,int(l.size()));
            }while((page==Reglages&&!optionsMenu.section&&phase==Phase::Pause&&(ligne==0||ligne==2))||
                   (page==Conditions&&((ligne==0&&(piste().ouvert||mode==Infini))||
                                       (ligne==1&&(mode==Chrono||mode==Infini)))));
            if(page==Arret&&!l[ligne].action){piloteStand=ligne-1;refusPneu=false;}
            confirmer=false;
        }else if(entree||((code==123||code==124)&&!l[ligne].action))action(code==123?-1:1);
    }
    void disposition(CommandesMenu& m)const{
        if(page==Conditions)m.conditions(piste().nom,nbTours,piste().ouvert||mode==Infini,
            mode==Chrono||mode==Infini,mode==ChampionnatMode);
        else if(page==Arret)m.pause(piloteStand,physique.etats[piloteStand].prochains,
            physique.stands?joueurs:0,refusPneu?"Changement de pneus indisponible pendant le service":indication());
        else m.options(page,indication(),optionsMenu,rendu.profilMachine());
    }
    void touche(int code,bool bas){
        if(code<0||code>=int(touches.size()))return;
        if(code==100&&bas&&touches[code])return;
        touches[code]=bas;
        if(!bas)return;
        // Un changement de valeur au clavier ou à la manette met fin à la
        // prise précédente, y compris si une relecture recouvre les réglages.
        relacher();
        sale=true;
        bool entree=code==36||code==76;
        if(captureManette.active){
            if(code==53){captureManette.annuler();optionsMenu.actionCapture=-1;}
            return;
        }
        if(calculClassement)return;
        if(code==100&&sansFin&&(phase==Phase::Piste||phase==Phase::Pause)){
            prefs.stationRadio=(prefs.stationRadio+1)%4;
            if(interactif)prefs.stocker(true);
            return;
        }
        if(physique.salon.course){
            if(code==53||(phase==Phase::Arrivee&&entree)){physique.fermerSalon();choisir(numero);return;}
            if(code==35||code==15||code==11||code==46||code==41)return;
        }
        if(page==Salon||page==Saisie){if(code==46||code==41||code==9)return;}
        if(reprise.active){
            if(code==53||code==37||entree){reprise.active=false;return;}
            if(code==49)reprise.lecture=!reprise.lecture;
            if(code==123||code==124){reprise.lecture=false;reprise.avancer(code==124?60:-60);}
            if(code==9)plan=vueSuivante(plan);
            return;
        }
        if(code==9){changerCamera(0);return;}
        if(phase==Phase::Piste&&joueurs>1){
            if(code==120)changerCamera(1);
            if(code==99)changerCamera(2);
            if(code==118)changerCamera(3);
        }
        if((code==46||code==41)&&phase!=Phase::Arrivee){changerMeteo();return;}
        if(phase==Phase::Piste){
            if(code==53||code==35)pause();
            else if(code==15)commencer();
            else if(code==11){if(sansFin)route.replacer(course);else physique.replacer(course);}
            else if(code==5||(code>=18&&code<=20))son.klaxon(code==5?1:code-17,prefs.volume*.05f);
            else if(code==14)physique.haut[0]=true;
            else if(code==12)physique.bas[0]=true;
            // L'explosion se regarde quelques secondes. Entrée la passe.
            else if(entree&&!physique.salon.course&&explosionFinale(course,joueurs)){course.fini=true;terminer();}
            return;
        }
        if((phase==Phase::Arrivee||phase==Phase::Pause)&&code==37&&!sansFin){reprise.ouvrir();return;}
        if(phase==Phase::Pause&&code==35){reprendre();return;}
        if(phase==Phase::Pause&&code==15){commencer();return;}
        if(page==Parcours){
            if(code==53)retour();
            if(code==124||code==125)parcours(numero+1);
            if(code==123||code==126)parcours(numero-1);
            if(entree||code==8)ouvrir(Conditions);
            if(code==5)ouvrir(Garage);
            if(code==2)commencer();
            return;
        }
        if(page==Classement){if(entree&&!coupe.termine())commencer();else if(code==53||entree)retour();return;}
        if(page!=Accueil){toucherPage(code,entree);return;}
        if(phase==Phase::Choix){
            if(code==17)discipline(mode==Chrono?GrandPrix:Chrono);
            if(code==48)discipline(mode+1,false);
            if(code==45)changerTours();
            if(code==8)ouvrir(Conditions);
            if(code==5)ouvrir(Garage);
            if(code==38)multijoueur();
            if(code==43)ouvrir(Reglages);
            if(code==32){ouvrirMaj();return;}
            if(mode!=Infini&&mode!=ChampionnatMode){
                constexpr int chiffres[]={18,19,20,21,23,22,26,28,25};
                for(int i=0;i<9;i++)if(code==chiffres[i]){choisir(i);return;}
                if(code==124)choisir(numero+1);
                if(code==123)choisir(numero-1);
            }else if(code==123||code==124)discipline(mode+(code==124?1:-1),false);
            if(code==125||code==126)selectionAccueil=boucle(selectionAccueil+(code==125?1:-1),3);
            if(entree){
                if(selectionAccueil==0)solo();
                else if(selectionAccueil==1)multijoueur();
                else ouvrir(Reglages);
            }
            if(code==2)commencer();
        }else if(code==53||code==35||(enCoupe&&coupe.termine()&&entree))choisir(numero);
        else if(entree||code==15)commencer();
    }
    int ligneGlissee=-1;
    float debutGlisse=0,largeurGlisse=1,ecartPrise=0;
    int crans=0,valeurGlissee=0;
    bool enregistrerAuRelachement=false;
    void enregistrerOptions(){
        if(!interactif)return;
        // Pendant un glissement le rendu suit la valeur à chaque pas, seule
        // la dernière valeur est envoyée au magasin de préférences.
        if(ligneGlissee>=0)enregistrerAuRelachement=true;
        else prefs.stocker(true);
    }
    void relacher(){
        ligneGlissee=-1;
        if(enregistrerAuRelachement){enregistrerAuRelachement=false;enregistrerOptions();}
    }
    void glisser(float x,float,float largeur,float hauteur){
        if(largeur<=0||hauteur<=0||ligneGlissee<0||ligneGlissee!=ligne||reprise.active)return;
        float pos=CadreMenu(largeur,hauteur).x(x)-ecartPrise;
        int n=int(std::lround(crans*std::clamp((pos-debutGlisse)/largeurGlisse,0.f,1.f)));
        if(n==valeurGlissee)return;
        action(n-valeurGlissee);
        valeurGlissee=n;
    }
    void clicMenu(float x,float y){
        auto l=lignes();
        CommandesMenu m(nullptr,l,prefs,ligne,phase==Phase::Pause);
        disposition(m);
        for(const auto& z:m.zones)if(z.contient(x,y)){
            sale=true;
            if(z.ligne!=ligne)optionsMenu.confirmer=false;
            switch(z.effet){
                case Effet::Retour:retour();return;
                case Effet::Onglet:onglet(z.valeur);return;
                case Effet::Section:changerSection(z.valeur);return;
                case Effet::Pilote:ligne=z.ligne;piloteStand=ligne-1;refusPneu=false;return;
                case Effet::Action:ligne=z.ligne;action(1);return;
                case Effet::Selection:
                    ligne=z.ligne;
                    if(z.valeur!=z.courant)action(z.valeur-z.courant);
                    return;
                case Effet::Glissiere:
                    ligne=ligneGlissee=z.ligne;
                    debutGlisse=z.x;largeurGlisse=z.w;crans=z.valeur;valeurGlissee=z.courant;
                    // Sur le bouton, conserver le point de prise. Sur le
                    // rail, déplacer immédiatement le bouton sous le pointeur.
                    ecartPrise=z.surPoignee(x,y)?x-z.centrePoignee():0.f;
                    glisser(x,y,1512,950);return;
            }
        }
    }
    void clic(float x,float y,float largeur,float hauteur){
        relacher();
        if(largeur<=0||hauteur<=0)return;
        if(surMaj(x,y,largeur,hauteur)){ouvrirMaj();return;}
        CadreMenu cadre(largeur,hauteur);
        x=cadre.x(x);y=cadre.y(y);
        if(phase==Phase::Piste||calculClassement)return;
        if(reprise.active){reprise.active=false;sale=true;return;}
        if(page==Parcours){
            if(y>=442&&y<=554&&x>=184&&x<=286)parcours(numero-1);
            else if(y>=442&&y<=554&&x>=1269&&x<=1371)parcours(numero+1);
            else if(y>=813&&y<=941&&x>=25&&x<=322)retour();
            else if((y>=747&&y<=887&&x>=1135&&x<=1499)||(y>=67&&y<=166&&x>=639&&x<=891))ouvrir(Conditions);
            else if(y>=68&&y<=190&&x>=892&&x<=1195)ouvrir(Garage);
            else if(y>=68&&y<=190&&x>=1196&&x<=1440)commencer();
            return;
        }
        if(page==Classement||phase==Phase::Arrivee){int code=x<355?53:36;touche(code,true);touche(code,false);return;}
        if(pageSpeciale(page)){clicMenu(x,y);return;}
        if(page!=Accueil){
            if(y>=880&&x<255){retour();return;}
            if(y<debutListe||x<0)return;
            int k=int((y-debutListe)/pasListe);
            auto l=lignes();
            if(k<int(l.size())&&x<=758-4*k){
                ligne=k;action(x<447&&!l[k].action?-1:1);
            }
            return;
        }
        int zone=AccueilFerro::cible(x,y);
        if(zone>=0&&zone<4)discipline(zone);
        else if(zone==4)solo();
        else if(zone==5)multijoueur();
        else if(zone==6)ouvrir(Reglages);
    }
    void commandesManette(bool active){
        auto liste=active?GCController.controllers:nil;
        NSMutableArray<GCController*>* etendues=[NSMutableArray array];
        for(GCController* c in liste)if(c.extendedGamepad)[etendues addObject:c];
        // Affectation stable : un contrôleur reste sur son pilote tant qu'il est connecté.
        for(int j=0;j<4;j++){
            GCController* c=attributionManettes[j];
            if(c&&![etendues containsObject:c])attributionManettes[j]=nil;
        }
        for(GCController* c in etendues){
            bool deja=false;
            for(int j=0;j<4;j++)if(attributionManettes[j]==c)deja=true;
            if(deja)continue;
            for(int j=0;j<4;j++)if(!attributionManettes[j]){attributionManettes[j]=c;break;}
        }
        const bool menu=phase!=Phase::Piste&&!reprise.active;
        const double t=CACurrentMediaTime();
        bool menuTraite=false;
        for(int j=0;j<4;j++){
            auto& pad=pads[j];
            manettes[j].zoneMorte=prefs.zone;
            manettes[j].profil=prefs.profilsManette[j];
            bool liee=pad.connectee;
            GCController* manette=attributionManettes[j];
            pad=manettes[j].lireDepuis(manette?@[manette]:nil,manette,menu,t);
            const bool enPiste=interactif&&prefs.vibrations&&prefs.force>0&&phase==Phase::Piste&&
                !reprise.active&&!demonstration&&!course.fini&&!calculClassement&&j<joueurs&&pad.connectee&&active;
            if(enPiste)
                vibrations[j].suivre(manettes[j].controleur(),course.pilotes[j],
                    physique.vibPiste[j],prefs.force*.05f,t);
            else if(vibrations[j].actif())vibrations[j].arreter();
            if(!pad.connectee){if(liee&&j<joueurs&&phase==Phase::Piste)pause();continue;}
        }
        if(captureManette.active){
            int j=std::clamp(captureManette.joueur,0,3);
            const manette::EtatBrut* source=pads[j].connectee?&pads[j].brut:nullptr;
            if(!source)for(const auto& pd:pads)if(pd.connectee){source=&pd.brut;break;}
            if(source&&captureManette.avancer(*source)){
                if(captureManette.terminee){
                    prefs.profilsManette[j].affecter(captureManette.action,captureManette.resultat);
                    enregistrerOptions();
                }
                optionsMenu.actionCapture=-1;sale=true;
            }
            return;
        }
        for(int j=0;j<4;j++){
            auto& pad=pads[j];
            if(!pad.connectee)continue;
            // Le stick gauche ne compte qu'au seuil du menu : quitter la
            // démonstration plus tôt déplacerait la sélection au passage.
            if((pad.navigation||pad.valider||pad.retour||pad.pause||pad.vue||pad.meteo||pad.formule||pad.tours||
               pad.commandes.gaz>.15f||pad.commandes.frein>.15f||pad.presence)&&geste())continue;
            auto impulsion=[&](int code){touche(code,true);touche(code,false);};
            if(reprise.active){
                if(pad.retour){impulsion(53);menuTraite=true;}
                else if(pad.valider||pad.pause){impulsion(49);menuTraite=true;}
                else if(pad.vue){impulsion(9);menuTraite=true;}
                else if(pad.horizontal&&pad.navigation){impulsion(pad.navigation>0?124:123);menuTraite=true;}
                if(menuTraite)break;
                continue;
            }
            if(phase==Phase::Piste){
                if(j>=joueurs)continue;
                if(pad.pause)impulsion(35);
                if(pad.vueConduite)changerCamera(j);
                if(pad.replacer){if(sansFin)route.replacer(course);else physique.replacer(course,j);}
                if(pad.klaxon)son.klaxon(1,prefs.volume*.05f);
                if(!j&&pad.meteo)changerMeteo();
                continue;
            }
            if(menuTraite)continue;
            if(pad.pause){impulsion(35);menuTraite=true;}
            else if(pad.retour){impulsion(53);menuTraite=true;}
            else if(pad.valider){impulsion(36);menuTraite=true;}
            else if(pad.navigation){
                if(pad.horizontal)impulsion(pad.navigation>0?124:123);
                else impulsion(pad.navigation>0?125:126);
                menuTraite=true;
            }
            else if(pad.formule){impulsion(page==Accueil?48:pageOptions(page)?33:123);menuTraite=true;}
            else if(pad.tours){impulsion(page==Accueil?48:pageOptions(page)?48:124);menuTraite=true;}
            else if(pad.vue){
                if((phase==Phase::Pause||phase==Phase::Arrivee)&&!sansFin)impulsion(37);
                else impulsion(pageOptions(page)?48:phase==Phase::Choix&&page==Accueil?43:9);
                menuTraite=true;
            }
            else if(pad.meteo){impulsion(pageOptions(page)?14:46);menuTraite=true;}
        }
    }
    // Des frappes ont pu aller ailleurs pendant une courte absence du clavier
    // (Presence.hpp) : reprendre les commandes de conduite réellement tenues.
    template<class Tenue> void relireConduite(Tenue tenue){
        for(int code:{126,125,123,124,13,1,0,2,34,40,38,37,91,87,86,88,49,56})touches[code]=tenue(code);
    }
    Commandes commande(int j){
        constexpr int codes[][4]={{126,125,123,124},{13,1,0,2},{34,40,38,37},{91,87,86,88}};
        auto lire=[&](int n){return touches[codes[j][n]]||(!j&&joueurs==1&&touches[codes[1][n]]);};
        Commandes clavier{float(lire(0)),float(lire(1)||(!j&&touches[49])),float(lire(3))-float(lire(2))};
        auto c=Manette::combiner(clavier,pads[j].commandes);
        c.direction=std::clamp(c.direction*prefs.sensibilite*.1f,-1.f,1.f);
        physique.analogique[j]=pads[j].connectee&&pads[j].analogique&&!clavier.direction;
        physique.derive[j]=(j==0&&touches[56])||pads[j].derive;
        physique.haut[j]|=pads[j].rapportHaut;physique.bas[j]|=pads[j].rapportBas;
        pads[j].rapportHaut=pads[j].rapportBas=false;
        return c;
    }
    void pas(bool autoPilote){
        if(phase!=Phase::Piste)return;
        if(prefs.meteo==2)pluie=prefs.eau(course.temps);
        std::array<Commandes,4> c{};
        if(!autoPilote)for(int j=0;j<joueurs;j++)c[j]=commande(j);
        else record.actif=false;
        int tour=course.pilotes[0].tour;
        double meilleur=course.meilleur;
        if(sansFin){
            route.pas(course,c[0],pluie,autoPilote);
            rendu.gerbes.noter(piste(),rendu.decor.abords,course,pluie,niveauPluie(),0,estNeige());
            reserve.actualiser(route.origine()+course.pilotes[0].s,physique.etats[0].essence,
                               route.station,route.distanceBox,route.boxSuivant);
        }else{
            physique.pas(course,c[0],pluie,autoPilote,c[1],c[2],c[3]);
            if(physique.salon.course)pluie=physique.pluiePiste;
            for(int j=0;j<course.participants;j++)course.pilotes[j].gomme=physique.etats[j].pneus;
            auto& roues=physique.sonPiste;
            rendu.traces.noter(piste(),course,std::max({roues.derive,roues.patinage,roues.blocage}),pluie);
            rendu.gerbes.noter(piste(),rendu.decor.abords,course,pluie,niveauPluie(),0,estNeige());
            if(participants==12&&joueurs==1)tourTV.suivre(course,piste(),physique.etats);
            if(enCoupe)coupe.suivre(course);
            if(record.actif&&(piste().ouvert||physique.chronoParti))fantome.noter(course,course.fini||tour!=course.pilotes[0].tour,course.meilleur!=meilleur);
            if((pasImage++&1)==0||course.fini)reprise.noter(course,pluie);
        }
        rendu.feux.noter(piste(),course);
        rendu.feux.eclaterPoint(physique.scene.flashPos,physique.scene.flashRayon,physique.scene.flashNum);
        if(course.fini)terminer();
    }
    acoustique::Detonation flashAudio()const{
        if(!physique.scene.flashNum)return {};
        const auto f=orientation(piste(),course.pilotes[0]);
        const V delta=physique.scene.flashPos-f.p;
        const float dist=simd_length(delta);
        const float pan=dist>1e-3f?std::clamp(simd_dot(delta,f.d)/dist,-.95f,.95f):0.f;
        return acoustique::ecouterExplosion(int(physique.scene.flashNum),dist,pan);
    }
    void miseAJour(bool simulation=false,double cible=0){
        son.musique(sonActif&&phase==Phase::Choix&&page==Accueil&&prefs.musiqueTitre&&!demonstration,
                    sonActif&&sansFin&&phase==Phase::Piste?prefs.stationRadio:0);
        son.dedans=plan==0;
        son.moteurs=prefs.moteurs*.05f;son.effets=prefs.effets*.05f;son.aigus=prefs.aigus*.05f;
        if(demonstration){emettreDemo();return;}
        if(calculClassement){
            calculClassement=!physique.finirClassement(course,20);
            if(!calculClassement){validerCoupe(false);sale=true;}
        }
        // Les dates du CADisplayLink et CACurrentMediaTime partagent
        // la même horloge. Les salons se recalent sur la leur.
        double t=cible>0&&std::isfinite(cible)?cible:CACurrentMediaTime();
        if(dernier>0){
            t=std::max(t,dernier);
            double dt=std::min(t-dernier,.20);
            if(phase==Phase::Piste)accu+=dt;
            else if(reprise.active&&reprise.lecture)reprise.avancer(dt*60);
        }
        dernier=t;
        // Absorber les quelques µs d’arrondi du balayage en gardant
        // le reliquat signé. Pas de dérive cumulée à 59,94 Hz ou à 120 Hz.
        int n=0;
        while(accu+1e-5>=1./120){++n;accu-=1./120;}
        auto echoLieu=[&](){
            const float s=course.pilotes[0].s;
            const bool couvert=rendu.decor.abords.couvert(s);
            const bool stand=!couvert && rendu.decor.abords.stands(s);
            return std::pair<float,float>(couvert?.55f:stand?.16f:0.f,couvert?.06f:.085f);
        };
        if(physique.salon.course&&phase==Phase::Piste){
            n=pasCommuns(n,physique.pasSalon(),physique.pasEffectues>0);
            for(int i=0;i<n&&!course.fini;++i)pas(false);
            auto [echo,delai]=echoLieu();
            const auto flash=flashAudio();
            son.emettre(course,pluie,!course.fini,prefs.volume*.05f,
                     sansFin||piste().ouvert?0.f:piste().longueur,&physique.sonPiste,false,0,0,echo,delai,&flash);return;
        }
        for(;n>0;--n)pas(simulation);
        auto [echo,delai]=echoLieu();
        const auto flash=flashAudio();
        son.emettre(course,pluie,phase==Phase::Piste,prefs.volume*.05f,
                     sansFin||piste().ouvert?0.f:piste().longueur,&physique.sonPiste,false,0,0,echo,delai,&flash);
    }
    void appliquerHUD(std::vector<Carte>& cartes,int camera,float W,float H,float e,const Course& etat,int j){
        placerInstruments(cartes,prefs,camera,W,H,e);
        if(!prefs.annonces)return;
        if(virages.empty())virages=ViragePilote::planifier(piste());
        auto& guide=guides[j];
        const auto& pilote=physique.etats[j];
        bool actif=physique.feuxAllumes<0&&!pilote.stand&&!pilote.abandon;
        bool nouveau=guide.lire(piste(),virages,etat.pilotes[0],pilote.progression,pluie,actif);
        if(guide.index<0){if(!j)voix.silence();return;}
        const auto& virage=virages[guide.index];
        cartes.push_back(guide.dessiner(rendu.gpu,W,H,e,virage));
        if(!j&&nouveau&&voixPermise&&prefs.annonces==2)
            voix.annoncer(virage.libelle(),guide.distance,prefs.volume*prefs.effets*.0025f);
    }
    #include "Affichage.hpp"
};
