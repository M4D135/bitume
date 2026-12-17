    // Connexion uniquement après validation explicite du joueur.
    int locaux=1;
    std::string codeSalon;
    void connexion(const std::string& code){
        if(!interactif)return;
        codeSalon=code;
        physique.pneusDepart=prefs.gommes;
        physique.ouvrirSalon("Pilote Mac",code,locaux);
        if(code.empty())physique.annoncer(numero,piste().ouvert?1:nbTours,prefs.rivaux,pluie,prefs.saison,prefs.vent,prefs.moment);
        ouvrir(Salon);ligne=3;
    }
    std::string resumeSalon(const EtatSalon& s)const{
        auto nb=std::to_string(s.pilotes)+" / 4";
        if(s.reconnexion)return "Reconnexion "+std::to_string(s.reconnexion)+"/3";
        if(s.hote||!s.connecte)return nb;
        return nb+(s.synchronise?" · "+std::to_string(s.rtt)+" ms":" · synchro");
    }
    std::string actionSalon(const EtatSalon& s)const{
        if(!s.ouvert)return codeSalon.empty()?"Recréer un salon":"Réessayer";
        if(!s.connecte)return "Attente des pilotes";
        if(!s.hote&&!s.synchronise)return "Synchronisation…";
        if(!s.hote&&!s.confirmation)return "Attente de l’hôte";
        return s.pret?"Annuler ma validation":s.hote?"Proposer le départ":"Je suis prêt";
    }
    void validerSalon(){
        if(!physique.salon.ouvert)connexion(codeSalon);
        else physique.pretSalon();
    }
    bool saisirSalon(NSString* saisie,int touche){
        if(page!=Saisie||touche==36||touche==76||touche==53||touche>=123)return false;
        if(touche==51){
            if(!codeSalon.empty())codeSalon.pop_back();
        }else if(saisie.length==1&&codeSalon.size()<4){
            unichar c=[saisie.uppercaseString characterAtIndex:0];
            if(c>='A'&&c<='Z'&&c!='I'&&c!='O')codeSalon.push_back(char(c));
        }
        ligne=0;sale=true;return true;
    }
    void actualiserSalon(){
        auto& s=physique.salon;
        if(!s.ouvert&&page!=Salon)return;
        bool avant=s.course;
        if(physique.actualiserSalon())sale=true;
        if(avant&&!s.course){
            // La perte du relais termine la participation en ligne. Comme
            // sur le Web, les autres pilotes sont maintenant conduits par l’IA.
            if(phase==Phase::Piste){dernier=0;accu=0;sale=true;return;}
            if(phase==Phase::Arrivee)return;
            choisir(numero);ouvrir(Salon);ligne=4;return;
        }
        if(page==Salon&&s.depart){
            mode=GrandPrix;participants=12;
            joueurs=std::clamp(s.joueurs,1,2);
            nbTours=s.tours;prefs.rivaux=s.difficulte;prefs.saison=s.saison;
            prefs.vent=s.vent;prefs.moment=s.moment;pluie=s.pluie;prefs.meteo=pluie>0?1:0;
            choisir(s.circuit);commencer();
        }
    }
