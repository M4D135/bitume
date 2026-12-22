// Membres de Jeu. Démonstration de l'accueil : après cinq secondes sans geste,
// l'ordinateur court une épreuve entière, puis une autre, sur les neuf
// circuits et la Route sans fin. Realisateur.hpp choisit la voiture et la
// caméra. Elle emprunte le moteur physique, libre dans les menus, avec sa
// propre Course : ni les chronos, ni la coupe, ni la sélection n'en savent rien.
    bool demonstration=false;   // la scène de la démonstration est à l'image
    bool chargementDemo=false;  // annoncé sur cette image, fait avant la suivante
    regie::Attente attenteDemo;
    regie::Tournee tournee{{arc4random()}};
    regie::Realisateur realisateur;
    Course defilement{};
    int circuitDemo=0,compteDemo=0,voitureEcoutee=-1;
    unsigned coupeVue=0;
    float pluieDemo=0;
    double instantDemo=0,resteDemo=0;
    struct Cartouche {std::string cle;Carte carte{};};
    Cartouche bandeauDemo,messageDemo,compteAccueil;

    bool routeDemo()const{return circuitDemo==regie::routeSansFin;}
    const Circuit& pisteDemo()const{return routeDemo()?route.piste():circuits[circuitDemo];}
    // Un geste relance l'attente. Pendant la démonstration, il ramène à
    // l'accueil et ne commande rien d'autre.
    bool geste(double maintenant=heure()){
        // Le jeu passe la main à sa nouvelle version, déjà posée à sa place.
        if(optionsMenu.maj.etape==maj::Etape::Relance)return true;
        attenteDemo.geste(maintenant);
        if(!demonstration&&!chargementDemo)return false;
        quitterDemo();
        return true;
    }
    // Déplacer la souris montre une présence sans interrompre la course.
    void effleurer(double maintenant=heure()){
        if(!demonstration&&!chargementDemo)attenteDemo.geste(maintenant);
    }
    void quitterDemo(){
        son.taire();
        if(demonstration&&routeDemo())route.arreter();
        demonstration=chargementDemo=false;
        physique.graine=42;physique.feux=false;
        rendu.sujet=-1;rendu.traces={};rendu.gerbes.effacer();rendu.feux.effacer();rendu.couper();
        tourTV.reset();tourTV.suivre(0);
        ++son.oreille;voitureEcoutee=-1;
        chargerSelection();
        sale=true;
    }
    void lancerDemo(){
        son.taire();silence();
        if(demonstration&&routeDemo())route.arreter();
        chargementDemo=false;
        circuitDemo=tournee.suivante();
        defilement={};
        pluieDemo=prefs.meteo==2?prefs.eau(0):pluie;
        physique.saison=prefs.saison;physique.vent=prefs.vent;
        physique.niveau=1;physique.aide=-1;physique.manuelle=false;
        physique.joueurs=1;physique.difficulte=regie::difficulte;physique.feux=true;
        physique.pneusDepart={-1,-1,-1,-1};physique.graine=arc4random();
        physique.haut={};physique.bas={};physique.derive={};physique.analogique={};
        if(routeDemo()){
            route.charger(ressources);
            route.preparer=[this](Monde& monde){return preparerDecorRoute(rendu,monde);};
            route.demarrer(defilement,physique.graine,pluieDemo);
            rendu.chargerCircuit(route.piste());numeroDecor=-1;
        }else{
            if(numeroDecor!=circuitDemo){rendu.chargerCircuit(circuits[circuitDemo]);numeroDecor=circuitDemo;}
            physique.depart(defilement,circuits[circuitDemo],12,regie::tours,pluieDemo);
        }
        demonstration=true;
        realisateur.commencer(pisteDemo(),rendu.decor.abords,physique.graine,tombeNeige(int(rendu.teinteArbre.w),prefs.saison));
        rendu.traces={};rendu.gerbes.effacer();rendu.feux.effacer();tourTV.reset();tourTV.livree=prefs.livree;
        instantDemo=resteDemo=0;
        avancerDemo(1);
    }
    void avancerDemo(int pas){
        const auto& piste=pisteDemo();
        for(;pas>0&&!defilement.fini;--pas){
            if(prefs.meteo==2)pluieDemo=prefs.eau(defilement.temps);
            if(routeDemo()){
                const double origine=route.origine();
                if(route.pas(defilement,{},pluieDemo,2))realisateur.glisser(float(route.origine()-origine));
                rendu.gerbes.noter(pisteDemo(),rendu.decor.abords,defilement,pluieDemo,niveauPluie(),0,estNeige());
            }else{
                physique.pas(defilement,{},pluieDemo,2);
                for(int j=0;j<defilement.participants;++j)defilement.pilotes[j].gomme=physique.etats[j].pneus;
                const auto& roues=physique.sonPiste;
                rendu.traces.noter(piste,defilement,std::max({roues.derive,roues.patinage,roues.blocage}),pluieDemo);
                rendu.gerbes.noter(piste,rendu.decor.abords,defilement,pluieDemo,niveauPluie(),realisateur.courant().sujet,estNeige());
                tourTV.suivre(defilement,piste,physique.etats);
            }
            rendu.feux.noter(pisteDemo(),defilement);
            realisateur.tenir(regie::relever(defilement,physique.etats,physique.feuxAllumes,routeDemo(),pluieDemo),1);
        }
    }
    // À chaque image de l'accueil. Les attentes se comptent à l'horloge des
    // gestes, la course suit l'instant d'affichage promis par l'écran.
    void animerAccueil(bool visible,double maintenant=heure(),double cible=0){
        if(!visible||!prefs.image.demo||phase!=Phase::Choix||page!=Accueil||
           physique.salon.ouvert||sansFin||reprise.active||calculClassement||!attenteDemo.armee){
            if(compteDemo){compteDemo=0;sale=true;}
            geste(maintenant);return;
        }
        if(chargementDemo)lancerDemo();
        else if(!demonstration){
            if(attenteDemo.echue(maintenant)){compteDemo=0;chargementDemo=sale=true;return;}
            const int n=attenteDemo.secondes(maintenant);
            if(n!=compteDemo){compteDemo=n;sale=true;}
            return;
        }
        const double t=cible>0&&std::isfinite(cible)?cible:maintenant;
        if(instantDemo>0)resteDemo+=std::clamp(t-instantDemo,0.,.2);
        instantDemo=t;
        int n=0;
        while(resteDemo+1e-5>=1./120){++n;resteDemo-=1./120;}
        avancerDemo(n);
        chargementDemo=realisateur.terminee(defilement);
        sale=true;
    }
    // Les caméras embarquées, le cockpit et le son suivent la première place :
    // la voiture filmée l'occupe. Une voiture arrivée roule encore et se voit.
    Course courseFilmee(double du=0){
        Course etat=defilement;
        if(!routeDemo())for(int i=0;i<etat.participants;++i)etat.pilotes[i].arrive=physique.etats[i].abandon;
        prolonger(etat,pisteDemo().longueur,pisteDemo().ouvert,du);
        const int sujet=realisateur.courant().sujet;
        std::swap(etat.pilotes[0],etat.pilotes[sujet]);
        etat.position=physique.etats[sujet].position;
        return etat;
    }
    void emettreDemo(){
        const auto& plan=realisateur.courant();
        if(plan.sujet!=voitureEcoutee){voitureEcoutee=plan.sujet;++son.oreille;}
        son.dedans=plan.vue==regie::Vue::Cockpit;
        // David, 19/12/2026 : « les bruits dans les vues de passage c'est pas
        // ça, on a le bruit d'une seule bagnole ». Depuis un poste fixe
        // (télé, ras du sol), l'oreille est à la caméra et la voiture filmée
        // devient une source à distance, pannée et atténuée comme les autres.
        const bool pose=regie::posee(plan.vue);
        float avant=0,cote=0;
        const auto& etat=courseFilmee();
        if(pose){
            const auto& piste=pisteDemo();
            const auto& v=etat.pilotes[0];
            const V oeil=realisateur.oeilPoste();
            const Point pv=positionPiste(piste,v.s);
            const float ca=std::cos(v.lacet),sa=std::sin(v.lacet);
            const float rx=oeil.x-pv.x,rz=oeil.z-pv.z;
            avant=rx*ca+rz*sa;cote=-rx*sa+rz*ca;
        }
        // Écho du lieu : tunnel/couvert franc, ou légère réverbération des
        // tribunes quand la caméra est posée près d'une zone de stands.
        const auto& piste=pisteDemo();
        const float sEcho=etat.pilotes[0].s;
        const bool couvert=rendu.decor.abords.couvert(sEcho);
        float echo=couvert?.55f:0.f,delai=.06f;
        if(!couvert && pose && rendu.decor.abords.stands(realisateur.sPoste())){echo=.18f;delai=.085f;}
        // Les efforts aux roues ne sont connus que pour la voiture 0.
        son.emettre(etat,pluieDemo,!chargementDemo&&!defilement.fini,prefs.volume*.05f,
                    piste.ouvert?0.f:piste.longueur,plan.sujet?nullptr:&physique.sonPiste,
                    pose,avant,cote,echo,delai);
    }
    Carte cartouche(Cartouche& c,const std::string& cle,float W,float H,const std::function<Carte()>& peindre){
        auto entiere=cle+texte("|%.0f|%.0f",W,H);
        if(!c.carte.image||c.cle!=entiere){c.carte=peindre();c.cle=std::move(entiere);}
        return c.carte;
    }
    // « Démo dans 3 s » sous l'accueil, puis l'annonce du chargement.
    void annoncerDemo(std::vector<Carte>& cartes,float W,float H,float e){
        if(!compteDemo&&!chargementDemo)return;
        const auto ligne=chargementDemo?std::string("Chargement de la démo"):texte("Démo dans %d s",compteDemo);
        cartes.push_back(cartouche(compteAccueil,ligne,W,H,[&]{
            Peintre p(rendu.gpu,e,232,38);
            p.cadre(CGRectMake(0,0,232,38),11,0x100c09,.76f);
            p.cadre(CGRectMake(0,8,4,22),2,ocre);
            p.label(ligne,20,25,16,creme,true,false,200);
            return p.sortie(.5f*(W-p.w),H-p.h-24*e,W,H);
        }));
    }
    void habillerDemo(std::vector<Carte>& cartes,float W,float H,float e){
        const std::string lieu=routeDemo()?"Route sans fin":circuits[circuitDemo].nom;
        const auto plan=lieu+"   ·   "+(chargementDemo?"Circuit suivant":realisateur.legende());
        if(!routeDemo()){
            tourTV.suivre(realisateur.courant().sujet,true);
            cartes.push_back(tourTV.dessiner(rendu.gpu,W,H));
        }
        cartes.push_back(cartouche(bandeauDemo,plan,W,H,[&]{
            Peintre p(rendu.gpu,e,760,64);
            p.cadre(CGRectMake(0,0,760,64),14,0x100c09,.8f);
            p.cadre(CGRectMake(12,13,92,38),6,ocre);
            p.label("DÉMO",26,40,22,0x100c09,true,false,66);
            p.label(plan,122,29,18,creme,true,false,622);
            p.label("Appuyez sur une touche pour revenir à l’accueil",122,51,14,creme,false,true,622);
            return p.sortie(.5f*(W-p.w),H-p.h-24*e,W,H);
        }));
        const auto annonce=realisateur.annonce();
        if(!annonce.titre[0])return;
        std::string detail;
        if(annonce.pilote>=0)detail=std::string(regie::pilotes[annonce.pilote])+"   ·   "+
            tempsPrecis(physique.etats[annonce.pilote].tempsFinal);
        cartes.push_back(cartouche(messageDemo,annonce.titre+detail,W,H,[&]{
            const int h=detail.empty()?62:94;
            Peintre p(rendu.gpu,e,460,h);
            p.cadre(CGRectMake(0,0,460,h),14,fond,.86f);
            p.cadre(CGRectMake(0,0,7,h),3,ocre);
            p.label(annonce.titre,28,42,30,ocre,true,false,404);
            if(!detail.empty())p.label(detail,28,76,19,creme,false,false,404);
            return p.sortie(.5f*(W-p.w),150*e,W,H);
        }));
    }
