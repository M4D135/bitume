/* Pont vers les modules de BITUME. Le moteur, les IA, l'horloge des tours,
   les suspensions, les dégâts et le service restent ceux du jeu. */
(function(B) {
  'use strict';
  const DT = 1 / 120, TYPES = B.pneus.TYPES_JOUABLES;
  const phases = ['','voie','service','sortie'];
  const niveaux = B.niveauxRealisme.NIVEAUX;
  const ev = [], commandes = [], saisies = Array.from({length:4}, () => ({}));
  const cmdIA = Array.from({length:4}, () => ({})), ventPas = [0,0,0,0];
  const saisons = ['printemps','ete','automne','hiver'];
  const vents = ['naturel','calme','brise','fort','tempete'];
  let co, locaux, tours, meteo, ordre, enLigne, pasClassement, echappement;
  // Une seule traversée JSCore par pas, aucun JSON ni objet Objective-C par roue.
  // Entête 0..15, 4 commandes de 4 doubles en 16..31, voie en 32..47.
  // Les 12 lignes de pilote suivent. Le format miroir est dans Physique.hpp.
  const AUDIO = 48 + 12 * 40, POTS = AUDIO + 10;
  const FEUX_STOP = POTS + 12 * B.potsMetal.TAILLE;
  const VIB = FEUX_STOP + 1, TAILLE_VIB = 18;
  // Feu de chaque voiture, à la suite : flammes et fumée de 0 à 1 (la fumée est
  // claire tant que rien ne brûle), nombre d'explosions, puis ce qu'il reste de
  // la voiture : 1 épave d'un abandon, 2 explosée, en attente de son retour.
  const FEUX = VIB + 4 * TAILLE_VIB, TAILLE_FEU = 4;
  const table = new Float64Array(FEUX + 12 * TAILLE_FEU);
  // Une explosion qui finit la course se regarde : secondes gardées avant les
  // résultats. Entrée les passe.
  const SPECTACLE = 5;
  let sautee = null, finDrapeau = -1, vuBleu = [];
  const sol = {};
  let choc = 0;
  const vibEtat = Array.from({length:4}, () => ({chocForce:0, chocNum:0, atterrissageNum:0, casseNum:0, rapportNum:0}));
  const posesScene = Array.from({length:12}, () => ({x:0,y:0,z:0,cap:0,tangage:0,roulis:0}));
  function remplirPosesScene() {
    if (!co) return;
    const hCric = B.equipeStands ? B.equipeStands.hauteurCric : null;
    for (let i = 0; i < co.voitures.length; i++) {
      const v = co.voitures[i], e = v.etat, ph = e._physx;
      if (!ph) continue;
      let p = posesScene[v.id];
      if (!p) p = posesScene[v.id] = {x:0,y:0,z:0,cap:0,tangage:0,roulis:0};
      p.x = ph.x; p.z = ph.z;
      p.y = ph.y + (hCric && e.stands?.phase === 'service' ? hCric(e.stands) : 0);
      p.cap = ph.cap; p.tangage = e.tangage || 0; p.roulis = e.roulis || 0;
    }
  }

  // Lecture des appuis réels de J1, y compris si sa machine est invitée.
  // Le compteur survit à la fin de course pour ne pas rejouer le choc
  // précédent ou perdre une impulsion entre deux images de rendu.
  function acoustique(v) {
    const e=v.etat, ph=e._physx, pr=B.conduite.params(e);
    let gauche=0,droite=0,piste=0;
    if(!e.recuperation && e.stands?.phase!=='service' && ph.groundCount>0){
      for(let i=0;i<ph.contacts.length;i++){
        const r=ph.contacts[i];
        if(!(r.load>0))continue;
        if(r.surface==='vibreur'){
          if(r.roue.cote>0)droite++;else gauche++;
          piste++;
        }else if(r.surface==='piste')piste++;
      }
    }
    const contact=piste>0 && e.rapport>0;
    table[AUDIO]=e.gaz||0;
    table[AUDIO+1]=contact?Math.max(Math.abs(e.deriveAv||0)/pr.alphaAv,Math.abs(e.deriveAr||0)/pr.alphaAr):0;
    table[AUDIO+2]=contact?e.patinage||0:0;
    table[AUDIO+3]=contact?e.blocage||0:0;
    table[AUDIO+4]=piste?B.chaussee.lire(co.c,e.s,meteo,sol).eau*piste/4:0;
    table[AUDIO+5]=gauche/2;
    table[AUDIO+6]=droite/2;
    table[AUDIO+8]=choc;
  }
  function impacts(id){
    let force=0;
    for(const x of ev){
      if(x.type==='contact' && (x.a===id || x.b===id))
        force=Math.max(force,Math.min(.8,Math.max(.12,(x.force??3)/10)));
      else if(x.id===id){
        if(x.type==='choc')force=Math.max(force,Math.min(1,Math.max(.2,(x.force??8)/12)));
        if(x.type==='reception')force=Math.max(force,Math.min(.7,.3+(x.force??1)/8));
        if(x.type==='casse' || x.type==='tonneau' || x.type==='explosion')force=1;
      }
    }
    if(force>0){table[AUDIO+7]=force;choc++;}
    for(let i=0;i<locaux;i++){
      const vid=ordre[i], ve=vibEtat[i];
      let chocF=0, att=false, cas=false, rap=false;
      for(const x of ev){
        if(x.type==='contact' && (x.a===vid || x.b===vid)) chocF=Math.max(chocF, x.force??0);
        else if(x.id===vid){
          if(x.type==='choc') chocF=Math.max(chocF, x.force??0);
          else if(x.type==='reception') att=true;
          else if(x.type==='roue' || x.type==='casse' || x.type==='explosion') cas=true;
          else if(x.type==='rapport') rap=true;
        }
      }
      if(chocF>0){ve.chocForce=chocF;ve.chocNum++;}
      if(att)ve.atterrissageNum++;
      if(cas)ve.casseNum++;
      if(rap)ve.rapportNum++;
    }
    for(const x of ev)if(x.type==='explosion' && ordre.indexOf(x.id)<locaux)sautee=co.horloge;
  }

  function circuit(id) {
    const k = catalogueMetal.find(k => k.id === id);
    if (!k) throw new Error('Circuit inconnu ' + id);
    const c = k.troncons ? B.raccords.creer(k) : k.id === 'marseille'
      ? B.marseille.creer(k.graine)
      : B.circuit.creer(k.graine, {theme:k.theme,longueur:k.longueur,nom:k.nom,partition:k.partition});
    c.nom = k.nom;
    c.reliefAdouci = B.circuit.adoucirRelief(c, c.croisement ?
      {garder:[{debut:c.croisement.haut-63,fin:c.croisement.haut+63}]} : undefined);
    if (k.sauts) B.circuit.poserSauts(c, typeof k.sauts === 'number' ? {nombre:k.sauts} : k.sauts);
    if (!c.ouvert) B.bords.limites(c, B.bords.planifier(c));
    return c;
  }

  function liberer() {
    B.sceneMetal.liberer();
    B.chaussee.lierGrele(null);
    if(echappement)B.echappement.liberer(echappement);
    echappement=null;
    B.routePhysique.liberer();
    if (co) B.physique.liberer(co);
    co = null;
    commandes.length = ev.length = 0;
  }
  function depart(id, longueur, participants, nombreTours, pluie, joueurs, niveau, difficulte, pneus, graine, feux, saison, vent, profilRoute) {
    liberer();
    pasClassement=0;
    sautee=null;finDrapeau=-1;vuBleu=[];
    const route = id === 'sans-fin';
    enLigne = !route && globalThis.salonMetal?.prochain();
    if (enLigne) {
      graine=enLigne.graine;
      feux=true;
    }
    if(route) B.routePhysique.preparer(profilRoute);
    const montagePrepare=route?B.routePhysique.prendre(longueur,0):null;
    const c=route?montagePrepare.c:circuit(id);
    if (Math.abs(c.longueur - longueur) > .01) throw new Error('Longueur de piste différente du rendu Metal');
    const decor = route ? null : B.decor.construire(c, {qualite:'high',vegetation:false,saison:'automne',arbres:0,organique:true,
      matieres:true,solsProceduraux:true,pierresProcedurales:true,herbierWasm:false});
    if (!route) c.obstacles = B.obstacles.creer(decor.obstacles);
    const profil = B.saisons.profil(saisons[saison],c.theme);
    const forcePluie = pluie <= .3 ? 'fine' : pluie < .65 ? 'moderee' : pluie < .9 ? 'forte' : 'tres_forte';
    const climat = B.conditionsCourse.climatDe(saisons[saison],pluie?'pluie':'soleil',forcePluie);
    meteo = B.meteo.actuel = enLigne ? salonMetal.meteo(enLigne) : B.chaussee.preparer({
      pluie,mouille:profil.neige?0:pluie,fixe:true,grele:climat.grele,vent:climat.vent,
      ventChoisi:B.conditionsCourse.VENTS[vents[vent]],capVent:B.meteo.capVent(graine)
    },profil);
    const chrono = participants === 1;
    locaux = Math.min(participants,joueurs);
    tours = c.ouvert ? 1 : nombreTours;
    const humains = enLigne ? {noms:enLigne.humains.map(h=>h.nom),locaux:enLigne.locaux,
      hote:enLigne.role==='hote',enLigne:true} : locaux > 1 ? {noms:['J1','J2','J3','J4'].slice(0,locaux),
      locaux:[0,1,2,3].slice(0,locaux),hote:true,enLigne:false} : null;
    co = route ? B.routePhysique.depart(c,graine,difficulte) : B.course.creer(c, {mode:chrono?'chrono':'course', tours, graine, difficulte,
      combativite:[0,.6,1][difficulte], rivaux:participants-1, placeJoueur:enLigne?8:participants,
      humains, ejection:chrono||enLigne?undefined:{ia:true,joueur:niveaux[niveau]!=='arcade'}});
    if(enLigne)co.meteo=meteo;
    if (co.voitures.length !== participants) throw new Error('Grille de départ incomplète');
    ordre=co.voitures.map(v=>v.id);
    // L'écran de J1 est toujours en tête, y compris si cette machine est invitée.
    if (enLigne) ordre=[...enLigne.locaux,...ordre.filter(id=>!enLigne.locaux.includes(id))];
    if (!route && !feux) { co.phase='course'; co.feux.vert=true; }
    const conseil = B.conduite.pneusConseilles(B.chaussee.lire(null,0,meteo));
    for (const v of co.voitures) {
      const gomme = enLigne ? enLigne.pneus[v.id]||conseil : v.joueur ? TYPES[pneus[v.id]] || conseil : conseil;
      v.etat.pneus = v.etat.pneusProchainArret = v.livree.pneus = gomme;
    }
    const p = B.physique.installer(co,decor,{montagePrepare});
    if(route)B.traficCivil.actualiser(co);
    if (p.backend !== 'PhysX' || p.voitures.some(ph => ph.distant!==!!ph.v.distant) || p.voitures.length !== participants ||
        FPhysX.status().worlds !== 1 || !p.solids.statistiques.trianglesSol)
      throw new Error('Monde PhysX incomplet');
    if (enLigne) salonMetal.commencer(co,enLigne);
    table.fill(0);table[AUDIO+9]=-1;
    echappement=B.echappement.creer(co.voitures.length,graine);
    for(let i=0;i<ordre.length;i++)table[POTS+i*B.potsMetal.TAILLE+4]=1;
    table[13]=p.solids.statistiques.trianglesSol;
    table[14]=p.voitures.length;
    const S = c.stands;
    if (S) table.set([1,S.debut,S.fin,S.garage0,S.garage1,S.sBox,S.dBox,S.d,S.demi,
      S.dFond,S.dMur,S.mur0,S.mur1,S.vitesse,S.cote],32);
    transmettre();
    B.sceneMetal.preparer(co, decor);
    remplirPosesScene();
    B.sceneMetal.animer(co, ordre, locaux, posesScene, true);
  }
  // Drapeaux de src/course.js : ils brident toutes les voitures, celle du joueur
  // comprise. Bits 12 et 13 du mot des feux stop : 1 jaune, 2 voiture de sécurité,
  // 3 piste libre depuis moins de trois secondes. Puis quatre bits par joueur
  // local : 1 + place, dans la trame, de la voiture qui lui prend un tour. La
  // simulation tient ce drapeau bleu presque un tour ; il ne sert au pilote que
  // si l'autre arrive derrière lui, à moins de 120 m.
  function drapeaux() {
    const d=co.drapeaux;
    if(!d)return 0;
    let mot=d.etat==='jaune'?1:d.etat==='securite'?2:0;
    if(mot)finDrapeau=co.horloge;
    else if(finDrapeau>=0 && co.horloge-finDrapeau<3)mot=3;
    for(let i=0;i<locaux;i++){
      const qui=d.bleu[ordre[i]],L=co.c.longueur;
      if(qui>=0 && ((co.voitures[ordre[i]].etat.s-co.voitures[qui].etat.s)%L+L)%L<120)
        vuBleu[i]={qui,fin:co.horloge+1.5};
      if(vuBleu[i] && co.horloge<vuBleu[i].fin)mot|=(1+ordre.indexOf(vuBleu[i].qui))<<(2+4*i);
    }
    return mot*4096;
  }
  function transmettre() {
    const j = co.joueur;
    acoustique(co.voitures[ordre[0]]);
    let actifs = 0;
    for (let i=0;i<locaux;i++) {
      const v = co.voitures[ordre[i]];
      if (!v.fini && !v.abandon && v.tours < tours) actifs++;
    }
    if(!enLigne){
      B.meteo.ventJeu(co.horloge,0,ventPas,meteo.vent,meteo.ventChoisi??undefined,meteo.capVent);
      meteo.ventX=ventPas[0];meteo.ventZ=ventPas[1];
    }
    table[12]=meteo.ventX;table[15]=meteo.ventZ;table[47]=meteo.pluie;
    table[0]=co.temps;
    table[1]=co.mode==='chrono' && !co.chronoParti && !co.c.ouvert ? 0 : co.temps-j.debutTour;
    table[2]=j.meilleur??0;
    table[3]=j.position;
    // La course s'arrête avec le dernier joueur. La démonstration (2) n'en a
    // pas : elle court jusqu'au drapeau, même si la voiture 0 abandonne.
    const spectacle=sautee!==null && co.horloge-sautee<SPECTACLE;
    table[4]=co.termine || (!enLigne && !actifs && !spectacle && table[10]!==2);
    table[5]=co.physique.pas;
    table[6]=co.feux.vert ? -1 : co.feux.allumes;
    table[7]=co.chronoParti;
    if(co.sansFin)B.routePhysique.transmettre(co,table);
    let feuxStop=0;
    for (let i=0;i<co.voitures.length;i++) {
      const v=co.voitures[ordre[i]], e=v.etat, ph=e._physx, st=e.stands;
      // Même règle que poseRendu dans jeu.js. Le bit suit la pose à l'écran,
      // y compris quand le premier joueur local est l'invité du salon.
      if((e.rapport<0 && !e.boiteH ? e.gaz : e.frein)>.01)feuxStop|=1<<i;
      const k=48+i*40;
      table[k]=e.s;
      table[k+1]=e.v;
      table[k+2]=e.volant;
      table[k+3]=e.regime;
      table[k+4]=e.braquage;
      table[k+5]=e.rapport;
      table[k+6]=e.coupure;
      table[k+7]=Math.min(tours,v.tours+1);
      table[k+8]=v.fini || v.abandon || v.tours>=tours;
      table[k+9]=ph.velocity[1];
      for (let a=0;a<3;a++) {
        table[k+10+a]=ph.pose[a];
        table[k+13+a]=ph.forward[a];
        table[k+16+a]=ph.right[a];
      }
      table[k+19]=TYPES.indexOf(e.pneus);
      table[k+20]=TYPES.indexOf(e.pneusProchainArret);
      table[k+21]=st?phases.indexOf(st.phase):0;
      table[k+22]=v.position;
      table[k+23]=ph.groundCount;
      table[k+24]=B.degats.sante(e.degats)*B.feuMoteur.jauge(e,!!v.sansFin);
      table[k+25]=e.carburant??-1;
      table[k+26]=st?.phase==='service'?Math.max(0,st.duree-st.t):0;
      for (let a=0;a<4;a++) {
        table[k+27+a]=e.etatPneus[a].usure;
        table[k+31+a]=ph.offsets[a];
      }
      table[k+35]=v.abandon;
      table[k+36]=v.tourValide;
      table[k+37]=v.progression;
      table[k+38]=v.tempsFinal??-1;
      table[k+39]=v.meilleur??0;
      const f=FEUX+i*TAILLE_FEU;
      table[f]=e.feu||0;
      table[f+1]=B.feuMoteur.fumee(e);
      table[f+2]=e.explosions||0;
      table[f+3]=v.abandon && (e.epave || v.sansFin?.cause==='feu') ? 1 : e.explosee ? 2 : 0;
    }
    table[FEUX_STOP]=feuxStop+drapeaux();
    for(let i=0;i<4;i++){
      const b=VIB+i*TAILLE_VIB;
      if(i>=locaux){for(let q=0;q<TAILLE_VIB;q++)table[b+q]=0;continue;}
      const v=co.voitures[ordre[i]], e=v.etat, ph=e._physx, pr=B.conduite.params(e), ve=vibEtat[i];
      const auSol=ph?ph.groundCount>0:!(e.bond>.03);
      let vibreur=ph?false:!!e.vibreur;
      if(ph&&auSol)for(let r=0;r<ph.contacts.length;r++){
        const c=ph.contacts[r];
        if(c.load>0&&c.surface==='vibreur'){vibreur=true;break;}
      }
      table[b]=e.gaz||0;
      table[b+1]=pr.ralenti||3000;
      table[b+2]=pr.maxUtile||12500;
      table[b+3]=auSol?1:0;
      table[b+4]=e.surface==='herbe'?1:0;
      table[b+5]=vibreur?1:0;
      table[b+6]=e.patinage||0;
      table[b+7]=e.blocage||0;
      table[b+8]=e.glisseAr||0;
      table[b+9]=e.glisseAv||0;
      table[b+10]=e.derive?.actif?1:0;
      table[b+11]=e.derive?.niveau||0;
      table[b+12]=e.derive?.fenetre||0;
      table[b+13]=ve.chocForce;
      table[b+14]=ve.chocNum;
      table[b+15]=ve.atterrissageNum;
      table[b+16]=ve.casseNum;
      table[b+17]=ve.rapportNum;
    }
  }
  function pas() {
    if(enLigne && !co.distant)enLigne=null;
    if(enLigne)B.meteo.avancer(co,DT);
    else{
      meteo.pluie=table[8];
      meteo.mouille=meteo.precipitationsNeige?0:table[8];
    }
    // Démo, banc et pilote automatique ne s'arrêtent pas à la pompe.
    if(co.sansFin) co.sansFin.essenceLibre=!!table[10];
    const assistance = table[AUDIO+9];
    const aide = assistance >= 0 && assistance <= 2 ? .35 * assistance : B.niveauxRealisme.preset(niveaux[table[9]]).aide;
    for (let i=0;i<locaux;i++) {
      const cmd = saisies[i], id=ordre[i];
      if (table[10]) {
        commandes[id]=B.course.commandesIA(co,co.voitures[id],cmdIA[i]);
      } else {
        const k=16+4*i, bits=table[k+3];
        cmd.gaz=table[k];cmd.frein=table[k+1];cmd.volant=table[k+2];
        cmd.haut=!!(bits&1);cmd.bas=!!(bits&2);cmd.derive=!!(bits&4);
        cmd.guidage=bits&8?0:.15;
        cmd.aide=aide;cmd.boite=table[11]?'manuelle':'auto';
        cmd.marcheArriere=!co.sansFin || co.voitures[id].etat.s>4;
        commandes[id]=cmd;
      }
    }
    B.course.pas(co,commandes,DT,ev);
    impacts(ordre[0]);
    if(co.sansFin){
      B.routePhysique.contacts(ev);
      B.routePhysique.suivre(co,table[10]);
      B.routePhysique.avancer();
    }
    if (enLigne) salonMetal.apresPas(ev);
    B.potsMetal.pas(echappement,co,ordre,table,POTS);
    transmettre();
    remplirPosesScene();
    B.sceneMetal.animer(co,ordre,locaux,posesScene);
  }
  // Même délai et même plafond que finirClassement de jeu.js. La coque
  // native peut découper le travail en tranches pendant l'écran d'arrivée.
  function finirClassement(limitePas) {
    if (!co || enLigne || co.mode!=='course' || co.drapeau===null) return true;
    const fin=co.drapeau+Math.max(40,1.25*co.drapeau/co.toursTotal);
    const continuer=()=>pasClassement<120*240 && co.temps<fin &&
      co.voitures.some(v=>!v.fini&&!v.abandon);
    let n=0;
    while (continuer() && (!limitePas || n<limitePas)) {
      co.termine=false;
      B.course.pas(co,null,DT,ev);
      B.potsMetal.pas(echappement,co,ordre,table,POTS);
      n++;pasClassement++;
    }
    co.termine=true;
    transmettre();
    return !continuer();
  }
  function demanderPneus(gomme,joueur) {
    if (!co?.c.stands || joueur<0 || joueur>=locaux ||
        !B.course.demanderPneus(co,co.voitures[ordre[joueur]],TYPES[gomme])) return false;
    transmettre();
    return true;
  }
  function replacer(joueur) {
    if (enLigne || !co || joueur<0 || joueur>=locaux) return false;
    const v=co.voitures[ordre[joueur]];
    if (v.abandon || v.fini) return false;
    B.course.replacer(co,v);
    B.physique.replacerVoiture(co,v);
    transmettre();
    return true;
  }
  function basculerRoute(longueur,origine){
    B.routePhysique.basculer(co,longueur,origine);
    table[13]=co.physique.solids.statistiques.trianglesSol;
    // Le châssis n'a pas changé de pose. Garder les derniers appuis, les
    // courses de suspension et le son jusqu'au vrai pas suivant.
    table[48]=co.joueur.etat.s;
    B.routePhysique.transmettre(co,table);
  }
  // Crochets d'essai pour --stand et --ejecte : font jouer les vraies règles
  // du jeu jusqu'à l'instant demandé sans téléportation au box ni faux état.
  function standCapture(secondes, enFeu) {
    if (!co?.c?.stands) throw new Error('Ce circuit n’a pas de stands');
    const c = co.c, S = c.stands, v = co.voitures[ordre[0]], e = v.etat;
    co.phase = 'course'; co.feux.vert = true;
    const sEntree = ((S.debut + 4) % c.longueur + c.longueur) % c.longueur;
    const dEntree = B.circuit.axeStands ? B.circuit.axeStands(c, sEntree) : S.d;
    e.s = sEntree; e.d = dEntree; e.psi = 0; e.beta = 0; e.v = 9;
    B.physique.replacerVoiture(co, v);
    const cmdP = { gaz: 0, frein: 0, volant: 0, derive: false, haut: false, bas: false,
      boite: 'auto', aide: .35, guidage: 0, marcheArriere: false };
    let allume = false;
    const maxPas = Math.ceil((secondes + 45) * 120);
    for (let k = 0; k < maxPas; k++) {
      for (let i = 0; i < co.voitures.length; i++) {
        const w = co.voitures[i];
        if (w === v) continue;
        commandes[w.id] = B.course.commandesIA(co, w, cmdIA[i % cmdIA.length]);
      }
      const st = e.stands;
      if (enFeu && !allume && st?.phase === 'voie') {
        e.feu = 1; e.chauffe = 1; e.brasier = 0; allume = true;
      }
      if (st?.phase === 'service') {
        cmdP.gaz = 0; cmdP.frein = 1; cmdP.volant = 0;
        if (st.t >= secondes) break;
      } else {
        const sBox = Number.isFinite(S.sBox) ? S.sBox : (S.garage0 + S.garage1) / 2;
        const dBox = Number.isFinite(S.dBox) ? S.dBox : S.d;
        const restant = B.circuit.ecart(c, e.s, sBox);
        const regard = restant > 10 ? 10 : Math.max(4, restant);
        const sCible = restant > 8 ? e.s + regard : sBox;
        let dCible = B.circuit.axeStands ? B.circuit.axeStands(c, sCible) : S.d;
        if (restant < 42) {
          const u = Math.max(0, Math.min(1, (42 - restant) / 35));
          dCible += (dBox - dCible) * u * u * (3 - 2 * u);
        }
        const capVoulu = Math.atan2(dCible - e.d, Math.max(3, regard));
        cmdP.volant = Math.max(-1, Math.min(1, 2.2 * (capVoulu - (e.psi || 0))));
        const vCible = restant > 1.2 ? Math.min(9.5, Math.sqrt(2 * 4.5 * Math.max(0, restant - .8))) : 0;
        const errV = vCible - (e.v || 0);
        cmdP.gaz = restant > .8 && errV > .15 ? Math.min(1, .25 + errV * .25) : 0;
        cmdP.frein = errV < -.15 || restant <= .8 ? Math.min(1, .25 - errV * .3) : 0;
      }
      commandes[v.id] = cmdP;
      B.course.pas(co, commandes, DT, ev);
      impacts(ordre[0]);
      B.potsMetal.pas(echappement, co, ordre, table, POTS);
      if (e.stands?.phase === 'service' && e.stands.t >= secondes) break;
    }
    if (e.stands?.phase !== 'service') throw new Error('Arrêt au box non atteint (s=' + e.s.toFixed(1) + ', d=' + e.d.toFixed(2) + ', v=' + (e.v || 0).toFixed(2) + ')');
    transmettre();
    remplirPosesScene();
    B.sceneMetal.animer(co, ordre, locaux, posesScene, true);
    return true;
  }
  function ejecteCapture(secondes) {
    if (!co) throw new Error('Course non initialisée');
    const v = co.voitures[ordre[0]], e = v.etat;
    co.phase = 'course'; co.feux.vert = true;
    const vide = { gaz: 0, frein: 0, volant: 0, derive: false, haut: false, bas: false,
      boite: 'auto', aide: .35, guidage: 0, marcheArriere: false };
    for (let k = 0; k < 120; k++) {
      for (let i = 0; i < co.voitures.length; i++) {
        const w = co.voitures[i];
        commandes[w.id] = B.course.commandesIA(co, w, cmdIA[i % cmdIA.length]);
      }
      B.course.pas(co, commandes, DT, ev);
      impacts(ordre[0]);
      B.potsMetal.pas(echappement, co, ordre, table, POTS);
    }
    e.feu = 1; e.chauffe = 1; e.brasier = B.feuMoteur.PARAMS.brasierCircuit - .02;
    const maxPas = Math.ceil((secondes + 10) * 120);
    for (let k = 0; k < maxPas; k++) {
      for (let i = 0; i < co.voitures.length; i++) {
        const w = co.voitures[i];
        commandes[w.id] = w === v && v.abandon ? vide : B.course.commandesIA(co, w, cmdIA[i % cmdIA.length]);
      }
      B.course.pas(co, commandes, DT, ev);
      impacts(ordre[0]);
      B.potsMetal.pas(echappement, co, ordre, table, POTS);
      if (v.abandon && v.causeAbandon === 'explosion' && v.etat.epave &&
          co.horloge - v.etat.epave.t0 >= secondes) break;
    }
    if (!v.etat.epave) throw new Error('Explosion en piste non déclenchée');
    transmettre();
    remplirPosesScene();
    B.sceneMetal.animer(co, ordre, locaux, posesScene, true);
    return true;
  }
  globalThis.physiqueMetal={table,scene:B.sceneMetal.table,depart,pas,preparerRoute:B.routePhysique.preparer,basculerRoute,demanderPneus,replacer,liberer,finirClassement,standCapture,ejecteCapture};
  FPhysX.init().then(() => {physiqueMetal.version=FPhysX.status().version;},
    e => {physiqueMetal.erreur=String(e)+'\n'+e.stack;});
})(BITUME);
