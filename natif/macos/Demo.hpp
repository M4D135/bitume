// Membres de Jeu. La démonstration a son propre monde physique. Elle ne
// touche ni aux chronos, ni à la coupe, ni au salon, ni aux touches de jeu.
    std::unique_ptr<Physique> demonstration;
    Course defilement{};
    double gesteAccueil=0,instantDemo=0,resteDemo=0;
    bool geste(double maintenant=heure()){
        gesteAccueil=maintenant;
        if(!demonstration)return false;
        demonstration.reset();rendu.historique={};rendu.glaces={};
        sale=true;
        return true;
    }
    void animerAccueil(bool visible,double maintenant=heure()){
        if(!visible||!prefs.image.demo||phase!=Phase::Choix||page!=Accueil||
           physique.salon.ouvert||sansFin||reprise.active||calculClassement||!gesteAccueil){
            geste(maintenant);return;
        }
        if(maintenant-gesteAccueil<5)return;
        if(!demonstration||defilement.fini){
            chargerSelection();
            demonstration=std::make_unique<Physique>(ressources);
            demonstration->saison=prefs.saison;demonstration->vent=prefs.vent;
            demonstration->difficulte=2;
            demonstration->depart(defilement,piste(),12,1,pluie);
            instantDemo=maintenant;resteDemo=0;
        }
        resteDemo+=std::clamp(maintenant-instantDemo,0.,.2);
        instantDemo=maintenant;
        while(resteDemo>=1./120&&!defilement.fini){
            demonstration->pas(defilement,{},pluie,true);resteDemo-=1./120;
        }
        for(int i=0;i<defilement.participants;++i)
            defilement.pilotes[i].gomme=demonstration->etats[i].pneus;
        sale=true;
    }
