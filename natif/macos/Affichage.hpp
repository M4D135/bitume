// Membres de Jeu. Un même état physique par image, y compris à quatre.
    std::string indication()const{
        switch(page){
          case Garage:return "Caméra du garage   ·   Tournez la voiture avec les flèches";
          case Conditions:return piste().nom;
          case Reglages:if(phase==Phase::Pause)return "Le niveau de réalisme se choisit avant le départ";
            return "Les préférences sont conservées sur ce Mac";
          case EnLigne:return "Les parties en ligne utilisent le relais BITUME. La connexion commence à la création ou à la saisie du code.";
          case Saisie:return "Clavier ou manette : ↑ ↓ lettre · ← → position · A ou Entrée valider.";
          case Salon:return physique.salon.message;
          case Partage:return "Un clavier partagé ou une manette par pilote   ·   Jusqu’à quatre pilotes";
          case Arret:return sansFin&&physique.stands?"Choisissez vos pneus, puis arrêtez-vous dans le cadre au sol à la prochaine station.":physique.stands?"Entrez dans la voie puis immobilisez la voiture au box pour changer les pneus.":piste().nom;
          case CommandesPage:return "Manette   ·   Gâchettes pour les pédales, stick gauche pour le volant, LB et RB pour les rapports";
          case ImagePage:return "Réglages du rendu Metal";
          case SonPage:return "Moteur, roulement, vent et pluie";
          default:return "";
        }
    }
    struct CacheInfo {
        std::array<int,11> cle{};
        Carte carte{};
    };
    std::array<CacheInfo,4> infos{};
    Carte infoCourse(float W,float H,int j){
        auto& t=physique.etats[j];
        float e=std::min(W/1512.f,H/950.f);
        auto& cache=infos[j];
        const std::array<int,11> cle={int(W),int(H),t.pneus,int(std::nearbyint(t.sante*100)),int(std::nearbyint(t.essence)),
            int(std::nearbyint(t.usure*100)),int(t.tourValide),int(t.usures[0]*100),int(t.usures[1]*100),
            int(t.usures[2]*100),int(t.usures[3]*100)};
        if(!t.stand&&cache.cle==cle&&cache.carte.image)return cache.carte;
        Peintre p(rendu.gpu,e,392,62);
        p.cadre(CGRectMake(0,0,392,62),12,0x0c1219,.81f);
        if(t.stand){
            auto& v=physique.voie;
            p.label(t.stand==2?texte("SERVICE    %.1f s",t.reste):t.stand==1?"VOIE DES STANDS":"SORTIE DES STANDS",14,24,17,ocre,true);
            p.label(texte("Box   %+.0f m    /    Limite   %.0f km/h",std::remainder(v.sBox-course.pilotes[j].s,piste().longueur),v.vitesse*3.6),14,49,18);
        }else{
            int g=std::clamp(t.pneus,0,3);
            p.label(texte("J%d    %s",j+1,pneus[g]),15,26,19,ocre,true,false,174);
            p.label(texte("Santé   %.0f %%",t.sante*100),197,25,16);
            p.label(texte("Usure max.   %.0f %%",t.usure*100),16,49,15);
            p.label(t.essence>=0?texte("Essence   %.0f L",t.essence):t.tourValide?"Tour valide":"Tour annulé",197,49,15);
            for(int i=0;i<4;i++)p.cadre(CGRectMake(350+i*8,13,5,36),2,0x454954);
            for(int i=0;i<4;i++){
                float h=36*std::clamp(1-t.usures[i],0.f,1.f);
                if(h>0)p.cadre(CGRectMake(350+i*8,49-h,5,h),2,t.usures[i]>.7?0xf04736:ocre);
            }
        }
        auto carte=p.sortie(24*e,130*e,W,H);
        if(!t.stand)cache={cle,carte};
        return carte;
    }
    Toile toileRoute;
    Carte infoRoute(float W,float H,bool fin){
        float e=std::min(W/1512.f,H/950.f);
        Peintre p(rendu.gpu,e,609,fin?264:186,&toileRoute);
        p.cadre(CGRectMake(0,0,609,fin?264:186),18,0x0c1219,.87f);
        p.label(fin?"FIN DU PARCOURS":"ROUTE SANS FIN",22,35,22,ocre,true);
        p.label(texte("%.2f km",route.distance*.001),20,88,42,creme,true,false,234);
        p.label(texte("%.1f s",route.restant),275,83,32,route.restant<10?0xff7347:creme,true,false,145);
        p.label(texte("%d km/h",int(course.pilotes[0].vitesse*3.6)),454,83,26,creme,true,false,133);
        p.label(texte("Contrôles   %d     /     Prochain   %.0f m",int(route.checkpoints),std::max(0.,double(route.prochain-route.distance))),257,34,17,creme,false,false,330);
        if(!fin){
            const auto& t=physique.etats[0];
            float litres=std::clamp(t.essence,0.f,72.f);
            uint32_t accent=reserve.etat>=ReserveRoute::Insuffisant?0xff7748:reserve.etat==ReserveRoute::Prochaine?ocre:creme;
            p.cadre(CGRectMake(22,103,565,1),0,0x615044,.72f);
            p.label(texte("Essence   %.1f L",litres),22,131,18,accent,true);
            p.cadre(CGRectMake(22,149,152,7),3,0x454954);
            if(litres>0)p.cadre(CGRectMake(22,149,152*litres/72,7),3,accent);
            std::string action,conseil;
            bool proche=route.station<240&&route.distanceBox>=-2.35;
            if(t.stand==2){
                action=texte("Service    %.1f s",std::max(0.f,t.reste));
                conseil="Attendez le feu vert";
            }else if(t.stand==3||(t.stand==1&&route.distanceBox< -2.35)){
                action=t.stand==3?"Sortie de station":"Box dépassé";
                conseil="Rejoignez la route sous le limiteur";
            }else if(t.stand==1||(proche&&route.station<=0)){
                double d=route.distanceBox,x=route.ecartBox;
                action=d>2.35?texte("Box dans %.0f m",d):"Immobilisez la voiture";
                conseil=std::abs(x)>1.15?
                    texte("%.1f m à %s",std::abs(x),x>0?"droite":"gauche"):
                    "Restez dans l’axe";
                conseil+="    ·    40 km/h max.";
            }else{
                std::string cote=route.coteStation<0?"gauche":"droite";
                if(!route.coteStation)action="Station au-delà de 5 km";
                else if(route.distanceBox< -2.35)action="Station dépassée";
                else if(route.station>=1000)action=texte("Station à %s    %.1f km",cote.c_str(),route.station*.001);
                else action=texte("Station à %s    %.0f m",cote.c_str(),std::max(0.,route.station));
                if(reserve.etat==ReserveRoute::Vide)conseil="Réservoir vide";
                else if(reserve.etat==ReserveRoute::Insuffisant)conseil="Autonomie insuffisante";
                else if(reserve.etat==ReserveRoute::Prochaine)conseil="Faites le plein à la prochaine station";
                else if(proche)conseil="Ralentissez avant l’entrée";
                else conseil=texte("F8    Radio     %s",Son::stationRadio(prefs.stationRadio));
            }
            p.label(action,211,131,20,proche||t.stand?ocre:accent,true,false,375);
            p.label(conseil,211,163,17,accent,false,true,375);
        }else{
            NSInteger rec=interactif?[NSUserDefaults.standardUserDefaults integerForKey:@"BITUME.p65.distance"]:route.score();
            p.label(texte("Record personnel    %ld m",long(rec)),25,158,24,ocre,false,false,330);
            const auto& c=route.cause;
            p.label(c=="panne"?"Panne sèche":c=="temps"?"Temps écoulé":c=="feu"?"Incendie":"",365,158,21,creme,true,false,218);
            p.label("Entrée   Rejouer             Échap   Retour",26,224,21);
        }
        return p.sortie(fin?(W-p.w)*.5f:24*e,fin?(H-p.h)*.5f:22*e,W,H);
    }
    CadenceEcran cadence;
    Carte compteurCadence{};
    unsigned compteurRevision=0;
    int compteurLargeur=0,compteurHauteur=0;
    Carte cadenceAffichee(int w,int h){
        if(compteurRevision==cadence.revision&&w==compteurLargeur&&h==compteurHauteur&&compteurCadence.image)
            return compteurCadence;
        float e=std::min(w/1512.f,h/950.f);
        Peintre p(rendu.gpu,e,379,40);
        p.cadre(CGRectMake(0,0,379,40),10,0x0c1219,.85f);
        p.label(cadence.fps>0?texte("%.1f i/s",cadence.fps):"Mesure…",14,27,19,ocre,true);
        p.label(texte("P95   %.1f ms",cadence.p95),122,26,15);
        p.label(texte("%d × %d",w,h),250,26,15);
        compteurRevision=cadence.revision;compteurLargeur=w;compteurHauteur=h;
        return compteurCadence=p.sortie(.5f*(w-p.w),15*e,w,h);
    }
#include "Demo.hpp"
    // Mise à jour à proposer ou en cours, en haut à droite de l'accueil.
    Cartouche rappelMaj;
    bool surMaj(float x,float y,float W,float H)const{
        const float e=std::min(W/1512.f,H/950.f);
        return phase==Phase::Choix&&page==Accueil&&!demonstration&&!reprise.active&&!optionsMenu.maj.annonce().empty()&&
            x>=W-378*e&&x<=W-24*e&&y>=24*e&&y<=74*e;
    }
    void annoncerMaj(std::vector<Carte>& cartes,float W,float H,float e){
        const auto annonce=optionsMenu.maj.annonce();
        if(annonce.empty())return;
        cartes.push_back(cartouche(rappelMaj,annonce,W,H,[&]{
            Peintre p(rendu.gpu,e,354,50);
            p.cadre(CGRectMake(0,0,354,50),12,0x100c09,.8f);
            p.cadre(CGRectMake(0,10,4,30),2,ocre);
            p.label(annonce,22,32,20,creme,true,false,262);
            p.cadre(CGRectMake(305,11,32,28),6,ocre);
            p.label("U",314,32,20,0x100c09,true);
            return p.sortie(W-p.w-24*e,24*e,W,H);
        }));
    }
    // Drapeaux de course, sous l'annonce de feu s'il y en a une.
    std::array<Cartouche,4> drapeaux;
    void annoncerDrapeau(std::vector<Carte>& cartes,const Course& c,bool dessous,float W,float H,float e,int j){
        const auto a=alerteDrapeau(c,c.pilotes[0],j);
        if(!a.etat)return;
        const int autre=c.bleus[size_t(j)]-1;
        const std::string qui=a.etat!=4?"":autre<joueurs?texte("J%d",autre+1):TourTV::code(autre);
        cartes.push_back(cartouche(drapeaux[j],std::string(a.titre)+qui+(dessous?"/":""),W,H,[&]{
            Peintre p(rendu.gpu,e,600,84);
            p.cadre(CGRectMake(0,0,600,84),14,0x100c09,.88f);
            p.cadre(CGRectMake(20,20,64,44),5,a.couleur);
            if(a.etat==2)p.label("SC",34,51,25,0x100c09,true);
            p.label(a.titre,106,38,27,a.couleur,true,false,470);
            p.label(qui+a.consigne,106,68,19,creme,false,false,470);
            return p.sortie((W-p.w)*.5f,(dessous?196:92)*e,W,H);
        }));
    }
    // Moteur trop chaud, voiture abîmée, feu, explosion : ce qui se passe et
    // ce qu'il reste à faire, en haut de la vue du pilote concerné.
    std::array<Cartouche,4> alertes;
    void annoncerFeu(std::vector<Carte>& cartes,const Pilote& p,float W,float H,float e,int j){
        const auto& t=physique.etats[j];
        const auto a=alerteFeu(p,t.sante,t.stand==2,sansFin,physique.stands,
                               !physique.salon.course&&explosionFinale(course,joueurs));
        if(!a.etat)return;
        cartes.push_back(cartouche(alertes[j],std::string(a.titre)+a.consigne,W,H,[&]{
            Peintre p(rendu.gpu,e,600,96);
            p.cadre(CGRectMake(0,0,600,96),14,a.grave?0x2a0805:0x100c09,.88f);
            p.cadre(CGRectMake(0,14,6,68),3,a.grave?0xff4326:ocre);
            p.label(a.titre,28,43,30,a.grave?0xff6a45:ocre,true,false,550);
            p.label(a.consigne,28,76,20,creme,false,false,550);
            // Sur la Route sans fin, le tableau de gauche s'étend jusqu'à 633.
            return p.sortie(std::max((W-p.w)*.5f,sansFin?657*e:0.f),92*e,W,H);
        }));
    }
    void vueJoueur(Commande cmd,Texture cible,int j,bool divise){
        int camera=j?plans[j]:plan;
        float W=cible.width,H=cible.height,e=std::min(W/1512.f,H/950.f);
        // La caméra et ses repères doivent rester sur les mêmes maillages
        // tant que seules les miniatures du sélecteur changent.
        const auto& decorVue=demonstration?pisteDemo():page==Parcours&&numeroDecor>=0?circuits[numeroDecor]:piste();
        Course etat=reprise.active?reprise.instant().course:course;
        float eau=reprise.active?reprise.instant().pluie:pluie;
        if(reprise.active&&!j){
            const float dt=float(etat.temps)-rendu.gerbes.temps();
            if(std::abs(dt)>.15f){
                rendu.gerbes.effacer();
                for(int i=0;i<etat.participants;++i)
                    rendu.gerbes.amorcerVoiture(decorVue,rendu.decor.abords,etat,i,eau,niveauPluie(),estNeige());
            }else if(dt>=Gerbes::pas*.995f){
                rendu.gerbes.noter(decorVue,rendu.decor.abords,etat,eau,niveauPluie(),0,estNeige());
            }
            rendu.feux.noter(decorVue,etat);
        }
        // Écran de 75 ou 144 Hz : la fraction de pas encore due à cette image.
        if(phase==Phase::Piste&&!reprise.active)prolonger(etat,piste().longueur,piste().ouvert,accu);
        auto& tableau=divise?compteurs[j]:hud;
        std::vector<Carte> cartes;
        if(j){std::swap(etat.pilotes[0],etat.pilotes[j]);etat.position=physique.etats[j].position;}
        if(demonstration){
            etat=courseFilmee(resteDemo);eau=pluieDemo;
            camera=realisateur.courant().camera();
            rendu.sujet=realisateur.courant().sujet;
            if(camera==8)rendu.poste=realisateur.cadrer(etat,W/H);
            if(realisateur.coupes!=coupeVue){coupeVue=realisateur.coupes;rendu.couper();}
        }else if(phase==Phase::Choix){
            // Présentation en bord de forêt, sans les stands sur le capot.
            bool foret=decorVue.id=="forets-du-pacifique";
            etat.pilotes[0].s=foret?1642.f:std::min(decorVue.longueur*.39f,650.f);
            etat.pilotes[0].d=foret?3.40f:0.f;
            etat.pilotes[0].gomme=prefs.gommes[0];
        }else camera=cameraEpave(camera,etat.pilotes[0]);
        if(demonstration){
            habillerDemo(cartes,W,H,e);
        }else if(calculClassement){
            Peintre p(rendu.gpu,e,520,95);
            p.cadre(CGRectMake(0,0,520,95),16,fond,.9f);
            p.label("Arrivée    /    Classement en cours",41,58,25,ocre,true);
            cartes.push_back(p.sortie((W-p.w)*.5f,(H-p.h)*.5f,W,H));
        }else if(reprise.active){
            Peintre p(rendu.gpu,e,910,60);
            p.cadre(CGRectMake(0,0,910,60),15,fond,.87f);
            p.label(reprise.lecture?"REPLAY":"ARRÊT SUR IMAGE",19,37,20,ocre,true);
            p.label(chrono(etat.temps),233,37,22);
            p.label("←  →   ±1 s      Espace   Lecture      V   Vue      Échap   Retour",388,37,17);
            p.cadre(CGRectMake(5,54,900*(reprise.curseur+1)/reprise.bande.size(),3),1,ocre);
            cartes.push_back(p.sortie((W-p.w)*.5f,H-p.h-26*e,W,H));
        }else if(page==Classement||(enCoupe&&phase==Phase::Arrivee)){
            cartes.push_back(tableauCoupe(rendu.gpu,coupe,circuits,W,H,page!=Classement));
        }else if(phase==Phase::Arrivee&&!sansFin&&participants>1){
            cartes.push_back(tableauArrivee(rendu.gpu,course,piste(),physique.etats,W,H,joueurs));
        }else if(page==Parcours){
            cartes.push_back(diorama.dessiner(rendu.gpu,circuits,numero,W,H));
        }else if(pageSpeciale(page)){
            Peintre p(rendu.gpu,CadreMenu(W,H));
            auto liste=lignes();
            CommandesMenu m(&p,liste,prefs,ligne,phase==Phase::Pause);
            disposition(m);
            cartes.push_back(p.sortie((W-p.w)*.5f,(H-p.h)*.5f,W,H));
        }else if(page!=Accueil){
            cartes.push_back(panneau(rendu.gpu,page,lignes(),ligne,W,H,indication()));
        }else if(sansFin){
            cartes.push_back(infoRoute(W,H,phase==Phase::Arrivee));
        }else if(phase!=Phase::Piste||prefs.info){
            if(interactif&&phase==Phase::Choix&&(mode==GrandPrix||mode==Chrono))
                diorama.anticiper(rendu.gpu,circuits,numero,W,H);
            if(sale)tableau.choix=-1;
            cartes=tableau.peindre(rendu.gpu,circuits,etat,numero,eau,phase,W,H,camera,record,mode,joueurs,physique.manuelle,
                                    double(physique.pasEffectues)/120.,selectionAccueil);
            if(phase==Phase::Piste){
                cartes.push_back(infoCourse(W,H,j));
                if(participants==12&&joueurs==1)cartes.push_back(tourTV.dessiner(rendu.gpu,W,H));
                appliquerHUD(cartes,camera,W,H,e,etat,j);
            }
        }
        if(phase==Phase::Piste&&!demonstration&&!reprise.active){
            const size_t avant=cartes.size();
            annoncerFeu(cartes,etat.pilotes[0],W,H,e,j);
            annoncerDrapeau(cartes,etat,cartes.size()>avant,W,H,e,j);
        }
        if(phase==Phase::Choix&&page==Accueil&&!demonstration){annoncerMaj(cartes,W,H,e);annoncerDemo(cartes,W,H,e);}
        if((demonstration?!routeDemo():!sansFin&&phase==Phase::Piste)&&physique.feuxAllumes>=0){
            Peintre p(rendu.gpu,e,310,68);p.cadre(CGRectMake(0,0,310,68),14,fond,.9f);
            for(int i=0;i<5;i++){
                p.couleur(i<physique.feuxAllumes?0xff2e17:0x432528);
                CGContextFillEllipseInRect(p.ctx,CGRectMake(13+59*i,10,48,48));
            }
            cartes.push_back(p.sortie(.5f*(W-p.w),64*e,W,H));
        }
        rendu.masquerVoiture=page==Parcours;
        rendu.joueur=j;rendu.livree=prefs.livree;
        rendu.orbite=page==Garage?rotation*.017453293f:0;
        rendu.saison=prefs.saison;rendu.moment=prefs.moment;rendu.vent=prefs.vent;
        rendu.fov=prefs.champ;rendu.secousses=prefs.secousses*.05f;
        rendu.materiaux=prefs.materiaux;rendu.vegetation=prefs.vegetation;rendu.anisotropie=prefs.image.filtreEffectif(rendu.profilMachine());
        rendu.regler(prefs.image,prefs.gouttes);
        rendu.qualite(prefs.ombres,prefs.retro,prefs.reflets,prefs.pluvio,divise);
        rendu.avecFantome=record.actif&&prefs.ghost&&!record.meteoChangee&&phase==Phase::Piste&&
            fantome.chercher(etat.tempsTour,piste().longueur,piste().ouvert,rendu.fantome);
        if(!divise&&cadence.visible&&(demonstration||phase==Phase::Piste)&&!reprise.active)
            cartes.push_back(cadenceAffichee(W,H));
        // La pluie, le vent et la faune vivent aussi sous les feux de départ.
        const bool accueil=phase==Phase::Choix&&!demonstration;
        // En démonstration le même moteur physique tourne : la scène s'y affiche.
        // Seule la relecture (historique sans table de scène) la coupe.
        rendu.sceneAnimee=!accueil&&!reprise.active?&physique.scene:nullptr;
        rendu.dessiner(cmd,cible,decorVue,etat,accueil?2:camera,float(etat.temps+(accueil?0:physique.attenteDepart)),eau,cartes);
    }
    Commande image(Texture sortie){
        auto cmd=[rendu.file commandBuffer];
        rendu.debutImage(cmd,prefs.image);
        if(phase==Phase::Piste&&joueurs>1){
            int colonnes=joueurs==2&&!prefs.vertical?1:2;
            int rangees=joueurs==2&&prefs.vertical?1:2;
            int W=sortie.width,H=sortie.height,w=(W+colonnes-1)/colonnes,h=(H+rangees-1)/rangees;
            for(int j=0;j<joueurs;j++){
                if(ecrans[j].width!=NSUInteger(w)||ecrans[j].height!=NSUInteger(h))ecrans[j]=rendu.cible(format,w,h,1);
                vueJoueur(cmd,ecrans[j],j,true);
            }
            if(!assembler)assembler=rendu.programme(@"tableau",@"pixel",1,2);
            if(fondEcran.width!=sortie.width||fondEcran.height!=sortie.height)
                fondEcran=rendu.cible(profondeur,W,H,1,true);
            auto pass=[MTLRenderPassDescriptor renderPassDescriptor];
            auto couleur=pass.colorAttachments[0];couleur.texture=sortie;
            couleur.loadAction=MTLLoadActionClear;couleur.storeAction=MTLStoreActionStore;
            couleur.clearColor=MTLClearColorMake(.022,.016,.012,1);
            pass.depthAttachment.texture=fondEcran;pass.depthAttachment.loadAction=MTLLoadActionDontCare;
            pass.depthAttachment.storeAction=MTLStoreActionDontCare;
            auto enc=[cmd renderCommandEncoderWithDescriptor:pass];
            [enc setRenderPipelineState:assembler];[enc setDepthStencilState:rendu.toujours];
            auto dessiner=[&](Texture image,V4 rect){
                [enc setVertexBytes:&rect length:sizeof(rect) atIndex:0];[enc setFragmentTexture:image atIndex:0];
                [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:6];
            };
            for(int j=0;j<joueurs;j++)
                dessiner(ecrans[j],V4{float(j%colonnes)/colonnes,float(j/colonnes)/rangees,1.f/colonnes,1.f/rangees});
            if(joueurs==3){
                float e=std::min(w/500.f,h/420.f);
                Peintre carte(rendu.gpu,e,500,420);carte.label(piste().nom,30,45,28,creme,true,false,440);
                carte.circuit(piste(),CGRectMake(54,78,392,310),&course);
                auto q=carte.sortie(W*.75f-carte.w*.5f,H*.75f-carte.h*.5f,W,H);
                dessiner(q.image,q.rect);
            }
            if(cadence.visible&&!reprise.active){auto q=cadenceAffichee(W,H);dessiner(q.image,q.rect);}
            [enc endEncoding];
        }else{
            ecrans={};fondEcran=nil;
            vueJoueur(cmd,sortie,0,false);
        }
        // Les overlays immobiles restent dans le compositeur jusqu'à un changement.
        hud.W=sortie.width;hud.H=sortie.height;hud.choix=numero;hud.phase=phase;
        hud.camera=plan;hud.participants=course.participants;hud.meteo=pluie;hud.tours=course.tours;
        sale=false;
        return cmd;
    }
