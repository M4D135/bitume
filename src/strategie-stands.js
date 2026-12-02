/* BITUME — 12F4 : décision et conduite des arrêts IA, sans écrire la pose ni réparer la voiture.
   creer() préalloue le plan et ses commandes ; course.js le place dans v.ia.stand.
   commandes(course, v, sortie?) rend des commandes, ou null pour conserver l'IA ordinaire.
   autorise(course, v) ouvre seulement le service existant d'une IA locale réellement engagée.
   servicePossible(course, v) relit l'occupation avant l'admission ; un service commencé reste à course.js.
   La décision au repos est lue à 2 Hz ; le guidage engagé suit le pas de simulation. */
(function (B) {
  'use strict';
  // feu : une voiture qui brûle (src/feu-moteur.js, e.feu) rentre au box, où la poudre l'éteint (lot D1, course musclée)
  const PARAMS = Object.freeze({ usure: .72, gainMonte: .12, dureeMonte: 8, decision: .5,
    attente: 25, tempsMaximum: 90, vitesseVoie: 9.5, intervalle: 9, margeArret: 2,
    reculDistance: 5, reculDuree: 6, reculEssais: 2 });
  const SURFACE = {};
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ramener = (x, l) => ((x % l) + l) % l;
  const ecart = (c, a, b) => B.circuit.ecart(c, a, b);
  function rampe(s,a,b) { const t=clamp((s-a)/(b-a),0,1); return t*t*(3-2*t); }
  // Première section de sortie où le bord de la voie rejoint celui de la piste.
  // Cherchée une fois sur la géométrie effective de la bretelle détachée.
  const jonctions=new WeakMap();
  function jonctionSortie(c,S) {
    if (jonctions.has(S)) return jonctions.get(S);
    const cote=S.cote || 1, bord=c.largeur/2+S.demi+.8;
    let a=S.mur1,b=S.fin;
    for (let i=0;i<20;i++) {
      const m=(a+b)/2;
      if (cote*B.circuit.axeStands(c,m)>bord) a=m;
      else b=m;
    }
    jonctions.set(S,b); return b;
  }
  function lire(c, tab, s) {
    const f = c.ouvert ? clamp(s/c.pas,0,c.n-1) : ramener(s, c.longueur) / c.pas;
    const i = Math.floor(f), j = c.ouvert ? Math.min(i+1,c.n-1) : (i+1)%c.n;
    return tab[i % c.n] + (tab[j] - tab[i % c.n]) * (f - i);
  }
  function creer() {
    return { phase: 'repos', motif: '', pneus: '', candidat: '', dureeCandidat: 0,
      prochaineDecision: 0, derniereDecision: 0, attendre: 0, passageAttente: -2,
      debut: 0, revision: 0, vuStand: false, reussi: false, admission: false,
      recul: 0, reculS: 0, reculD: 0, reculDebut: 0, reculEssais: 0, contourne: false, bloqueur: -1,
      commande: { gaz: 0, frein: 0, volant: 0, derive: false, haut: false, bas: false,
        boite: 'auto', aide: .35, guidage: 0, marcheArriere: false } };
  }
  function eligible(co, v) {
    return !!(co && !co.termine && co.mode === 'course' && co.c?.stands && Array.isArray(co.voitures) && v && v.ia?.stand &&
      co.voitures.includes(v) && !v.distant && !v.fini && !v.abandon &&
      ((!v.joueur && !v.humain) || v.reprise) && v.etat && Number.isFinite(v.etat.s) &&
      Number.isFinite(v.etat.d) && Number.isFinite(v.etat.v));
  }
  function autorise(co, v) {
    if (!eligible(co, v)) return false;
    const p = v.ia.stand;
    const x = ecart(co.c, co.c.stands.debut, v.etat.s);
    return p.phase === 'approche' && x >= 0 && (v.arriveeApresStand || co.phase === 'course' && co.drapeau == null) ||
      p.phase === 'voie' || p.phase === 'service' ||
      p.phase === 'sortie' && !!v.etat.stands;
  }
  // Appelé après les contacts : l'admission ne repose jamais sur le cache du guidage précédent.
  function servicePossible(co, v) {
    if (!eligible(co, v)) return false;
    const phase = v.ia.stand.phase;
    if (phase !== 'voie' && phase !== 'service') return false;
    const c = co.c, S = c.stands, x = ecart(c, S.debut, v.etat.s), g0 = S.garage0 - S.debut, g1 = S.garage1 - S.debut;
    for (let i = 0; i < co.voitures.length; i++) {
      const o = co.voitures[i]; if (o === v) continue;
      const e = o.etat, p = o.ia?.stand, ox = ecart(c, S.debut, e.s);
      if (Math.abs(e.d - (S.dBox ?? S.d)) < 2.8 && ox >= g0 - 12 && ox <= g1 + 6 &&
        (e.stands?.phase === 'service' || (o.joueur || o.humain) && !o.reprise && (e.stands || Math.abs(e.v) < 13))) return false;
      if (p && !o.distant && !o.fini && !o.abandon && p.phase !== 'repos' && p.phase !== 'degager' &&
        ox <= (p.phase === 'sortie' ? g1 + 12 : S.fin - S.debut + 12) &&
        (ox > x + .25 || Math.abs(ox - x) <= .25 && o.id < v.id)) return false;
    }
    return true;
  }
  function passage(v) { return Number.isFinite(v.maxPassages) ? v.maxPassages : v.passages || 0; }
  function finir(co, v) {
    const p = v.ia.stand;
    p.phase = 'repos'; p.attendre = co.temps + PARAMS.attente; p.passageAttente = passage(v);
    p.vuStand = false; p.admission = false; p.candidat = ''; p.dureeCandidat = 0;
    p.recul = 0; p.contourne = false; p.bloqueur = -1;
    p.prochaineDecision = p.attendre;
    v.ia.cible = -1; v.ia.cote = 0; v.ia.decalVise = 0; v.ia.decalDep = 0;
  }
  function engager(co, v, p, S, surface, maintenant) {
    if (maintenant < p.prochaineDecision) return false;
    const duree = clamp(maintenant - p.derniereDecision, 0, PARAMS.decision * 2);
    p.derniereDecision = maintenant; p.prochaineDecision = maintenant + PARAMS.decision;
    // En feu, elle n'attend ni le délai ni le passage suivant d'un arrêt précédent.
    const e = v.etat, feu = e.feu > 0 || e.integriteMoteur < 1;
    if (co.phase !== 'course' || co.drapeau != null || maintenant < 5 || e.standsSortie ||
      !feu && (maintenant < p.attendre || passage(v) <= p.passageAttente)) return false;
    if (!B.pneus.estJouable(e.pneus) || !Array.isArray(e.etatPneus) || e.etatPneus.length !== 4 || e.v < 0) return false;
    let usure = 0;
    for (let i = 0; i < 4; i++) {
      if (!Number.isFinite(e.etatPneus[i]?.usure)) return false;
      usure = Math.max(usure, e.etatPneus[i].usure);
    }
    B.chaussee.lire(co.c, e.s, undefined, surface);
    let conseil = e.pneus;
    if (!surface.abri) {
      conseil = B.conduite.pneusConseilles(surface);
      const gain = B.conduite.adherencePneus(conseil, surface) /
        Math.max(.05, B.conduite.adherencePneus(e.pneus, surface)) - 1;
      if (conseil !== e.pneus && gain >= PARAMS.gainMonte) {
        p.dureeCandidat = p.candidat === conseil ? p.dureeCandidat + duree : 0;
        p.candidat = conseil;
      } else { p.candidat = ''; p.dureeCandidat = 0; }
    }
    const use = usure >= PARAMS.usure, inadapte = p.dureeCandidat >= PARAMS.dureeMonte;
    const c=co.c, distance=ecart(c,e.s,S.debut), derniers=co.toursTotal-Math.max(0,v.tours);
    const restant=c.ouvert ? (c.arrivee ?? c.longueur)-e.s : derniers*c.longueur-e.s;
    const avantProchain=c.ouvert ? restant : Math.min(restant,c.longueur+Math.max(0,distance));
    // À la charge maximale la voiture consomme 0,72 L/km, plus le ralenti. Conserver la marge
    // d'approche jusqu'à l'arrivée (spéciale) ou à la prochaine entrée accessible (circuit).
    const essence=Number.isFinite(e.carburant) && e.carburant < Math.max(0,avantProchain)*.00076+.25;
    // Un moteur à réparer justifie un arrêt, y compris au dernier tour.
    if (!feu && !essence && (!(use || inadapte) || (c.ouvert ? restant < 1500 : derniers <= 1))) return false;
    // Une décision prise sous abri ne choisit jamais des slicks à cause du seul toit du tunnel (en feu, elle garde
    // sa monte : le conseil reste la monte actuelle sous abri).
    if (surface.abri && !feu) return false;
    const adhesion = Math.max(.25, B.conduite.adherenceVoiture(e, surface));
    const freinage = Math.max(0, e.v * e.v - S.vitesse * S.vitesse) / (12 * adhesion) + 1.5 * e.v + 35;
    const portee = Math.min(co.c.longueur * .4, Math.max(350, freinage + 100));
    if (distance < 35 || distance > portee || distance < freinage * .8) return false;
    p.phase = 'approche'; p.motif = feu ? 'feu' : essence ? 'carburant' : use ? 'usure' : 'monte'; p.pneus = inadapte ? p.candidat : use ? conseil : e.pneus;
    p.debut = maintenant; p.revision = e.servicePneus; p.vuStand = false; p.reussi = false;
    p.recul = 0; p.reculEssais = 0; p.contourne = false; p.bloqueur = -1;
    e.pneusProchainArret = p.pneus;
    v.ia.cible = -1; v.ia.cote = 0; v.ia.decalVise = 0; v.ia.decalDep = 0;
    v.ia.sillage = -1; v.ia.defend = 0; v.ia.presse = -1; v.ia.bloque = 0; v.ia.degagement = 0;
    return true;
  }
  function commandes(co, v, sortie) {
    if (!eligible(co, v)) return null;
    const c = co.c, S = c.stands, e = v.etat, p = v.ia.stand, maintenant = co.temps;
    if (e.recuperation || e.accident || e.saut || e.reparation || e.degats?.casse) {
      if (p.phase !== 'repos') finir(co, v);
      return null;
    }
    if (p.phase === 'repos' && !engager(co, v, p, S, SURFACE, maintenant)) return null;
    const st = e.stands;
    if (!st && !v.arriveeApresStand && p.phase === 'approche' && (co.drapeau != null || co.phase !== 'course')) p.phase = 'degager';
    if (st && p.phase !== 'degager') {
      p.vuStand = true;
      if (st.phase === 'voie') p.phase = 'voie';
      else if (st.phase === 'service') p.phase = 'service';
      else if (st.phase === 'sortie') { p.phase = 'sortie'; p.reussi = true; }
    } else if (p.vuStand && p.phase !== 'sortie' && p.phase !== 'degager') p.phase = 'degager';
    const x = ecart(c, S.debut, e.s), garage0 = S.garage0 - S.debut, garage1 = S.garage1 - S.debut;
    if ((p.phase === 'approche' || p.phase === 'voie') &&
      (x > garage1 || maintenant - p.debut > PARAMS.tempsMaximum)) p.phase = 'degager';
    const cmd = sortie || p.commande;
    cmd.gaz = 0; cmd.frein = 0; cmd.volant = 0; cmd.derive = false; cmd.haut = false; cmd.bas = false;
    cmd.boite = 'auto'; cmd.aide = .35; cmd.guidage = 0; cmd.marcheArriere = false;
    if (p.phase === 'service') { cmd.frein = 1; return cmd; }
    B.chaussee.lire(c, e.s, undefined, SURFACE);
    const adhesion = Math.max(.20, B.conduite.adherenceVoiture(e, SURFACE));
    const vitesse = Math.max(0, e.v), deceleration = 4 * adhesion, freinage = 6 * adhesion;
    let sortieStand = p.phase === 'sortie' || p.phase === 'degager';
    const regard = p.phase === 'degager' || p.contourne ? 4 + .25 * vitesse : 8 + .45 * vitesse;
    const ligne = lire(c, c.ligne, e.s + regard), courbure = lire(c, c.courbure, e.s);
    const h = e.psi + e.beta, moiLat = 2.475 * Math.abs(Math.sin(h)) + 1.01 * Math.abs(Math.cos(h));
    const moiLong = 2.475 * Math.abs(Math.cos(h)) + 1.01 * Math.abs(Math.sin(h));
    const utile = Math.max(.5, c.largeur / 2 - moiLat - .25);
    const separe = Number.isFinite(S.dBox), w = c.largeur / 2, cote = S.cote || 1;
    const sVue = S.debut + x + regard, sIci = S.debut+x;
    const axe = separe ? B.circuit.axeStands(c,sVue) : S.d;
    const jonction=S.detachee ? jonctionSortie(c,S) : S.mur1;
    const surBretelle=S.detachee && (sVue>S.debut && sIci<S.mur0 || sVue>S.mur1 && sIci<S.fin);
    let dVise = axe, cible = PARAMS.vitesseVoie, rang = 0, humainAuGarage = false, fusionLibre = true;
    const V = co.voitures;
    // Réservation dérivée de l'ordre réel : aucune file invisible, aucun déplacement d'une autre voiture.
    for (let i = 0; i < V.length; i++) {
      const o = V[i]; if (o === v) continue;
      const oe = o.etat, op = o.ia?.stand, ox = ecart(c, S.debut, oe.s), ds = ecart(c, e.s, oe.s);
      if (op && !o.distant && !o.fini && !o.abandon && op.phase !== 'repos' && op.phase !== 'degager' &&
        ox <= (op.phase === 'sortie' ? garage1 + 12 : S.fin - S.debut + 12) &&
        (ox > x + .25 || Math.abs(ox - x) <= .25 && o.id < v.id)) rang++;
      if ((o.joueur || o.humain) && !o.reprise && Math.abs(oe.d - (S.dBox ?? S.d)) < 2.8 &&
        ox >= garage0 - 12 && ox <= garage1 + 6 && (oe.stands || Math.abs(oe.v) < 13)) humainAuGarage = true;
      if (ds > 0 && ds < 30 && Math.abs(oe.d - e.d) < 2.8 && Math.abs(oe.v) < .5) p.bloqueur = o.id;
      // Même après un service payé, une sortie obstruée doit pouvoir rejoindre la piste avant le bout de la voie.
      if (p.phase === 'sortie' && ds > 0 && ds < 25 && Math.abs(oe.d - e.d) < 2.8 && Math.abs(oe.v) < .5) p.contourne = true;
      // La disponibilité vaut aussi pour une décision de dégagement prise plus bas dans ce même pas.
      const surLigneFusion=S.detachee ? oe.d*cote<w+1.5 : (oe.d-S.d)*cote < -1.8;
      if (surLigneFusion && ds > -Math.max(14, (oe.v - vitesse) * 3 + 10) && ds < 12) fusionLibre = false;
    }
    const obstacle = V[p.bloqueur]?.etat;
    const distanceObstacle = obstacle ? ecart(c, e.s, obstacle.s) : Infinity;
    // Un véhicule garé dans la voie de circulation condamne aussi l'entrée du box.
    const voieBloquee = separe && obstacle && Math.abs(obstacle.v) < .5 && distanceObstacle > 0 &&
      distanceObstacle < 25 && Math.abs(obstacle.d - axe) < 2.8 && x >= garage0 - 12 && x <= garage1;
    p.admission = rang === 0 && !humainAuGarage && !voieBloquee;
    if (!sortieStand && !p.admission && x >= garage0 - 1) { p.phase = 'degager'; sortieStand = true; }
    if (separe && sIci >= S.mur0 && sIci <= S.mur1 && (e.d - S.dMur) * cote < 0 && !st) {
      // Entrée manquée : une IA sur la piste ne tente pas de traverser le muret.
      finir(co,v); return null;
    }
    const contourner = p.phase === 'degager' || p.contourne;
    if (sortieStand) {
      // Dès que l'on a franchi la jonction physique, s'arrêter pour céder à
      // une voiture derrière soi bloquerait les deux files sur la piste même.
      if (S.detachee && sIci>=jonction) fusionLibre=true;
      const finRabattement = c.ouvert && !S.detachee ? S.fin : S.fin + moiLong;
      const peutRentrer = separe ? sIci > finRabattement : contourner || x > S.fin - S.debut - 25;
      if (separe) {
        const part = 1 - rampe(sVue,S.sBox,S.garage1+8);
        if (p.reussi && sIci < S.garage1+8) dVise = axe + (S.dBox-axe)*part;
        const debutRabattement = S.detachee ? jonction : S.fin;
        if (peutRentrer && fusionLibre) dVise += (ligne-dVise)*rampe(sVue,debutRabattement,S.fin+8);
      } else if (peutRentrer && fusionLibre) dVise = contourner ? Math.min(ligne, 0) : ligne;
      const rejoint = !separe && contourner ? Math.abs(e.d - S.d) > S.demi + 1 : Math.abs(e.d - ligne) < .6;
      const degagementFini = !contourner || !p.vuStand || x > garage1 + 12;
      const bloqueur = V[p.bloqueur], be = bloqueur?.etat, bh = be && be.psi + be.beta;
      const margeBloqueur = be ? moiLong + 2.475 * Math.abs(Math.cos(bh)) + 1.01 * Math.abs(Math.sin(bh)) + 2 : 0;
      const depasse = !be || ecart(c, be.s, e.s) > margeBloqueur;
      // Un joueur reparti assez loin ne bloque plus cette manœuvre. Ne pas le poursuivre indéfiniment
      // à l'allure des stands pour satisfaire une obligation de dépassement devenue sans objet.
      const reparti = be && be.v > 2 && ecart(c, e.s, be.s) >
        Math.max(20, margeBloqueur + Math.max(0, e.v - be.v) * 3);
      if (!st && !p.recul && e.v >= 0 && peutRentrer && fusionLibre && rejoint && degagementFini &&
        (!contourner || depasse || reparti) && Math.abs(e.psi) < .12) {
        finir(co, v); return null;
      }
      cible = Math.min(18, lire(c, c.vitesse, e.s) * Math.sqrt(adhesion) * .8);
      if (!peutRentrer || !fusionLibre) cible = PARAMS.vitesseVoie;
      if (separe && !fusionLibre && sIci < S.fin) {
        const finVoie = c.ouvert ? S.fin : S.mur1;
        const arret = S.detachee ? jonction - moiLong - 1 : finVoie + 5;
        cible = Math.min(cible,Math.sqrt(2*deceleration*Math.max(0,arret-sIci)));
        if (sIci >= S.mur1-8) dVise = S.detachee ? axe : S.d;
      }
    } else {
      const attente = rang > 0 || humainAuGarage;
      const arret = attente ? S.garage0 - PARAMS.intervalle * Math.max(1, rang) : (S.garage0 + S.garage1) / 2;
      const restant = ecart(c, e.s, arret);
      if (separe && !attente) dVise += (S.dBox-axe)*rampe(sVue,S.sBox-42,S.sBox-7);
      cible = Math.min(PARAMS.vitesseVoie, Math.sqrt(2 * deceleration * Math.max(0, restant - (separe && !attente ? .45 : PARAMS.margeArret))));
      // Préparer la vitesse sur la vraie route ; le décalage se fait progressivement dans la ligne droite.
      if (x < -20) {
        cible = Math.min(lire(c, c.vitesse, e.s) * Math.sqrt(adhesion) * .85,
          Math.sqrt(PARAMS.vitesseVoie ** 2 + 2 * freinage * Math.max(0, -x - 25)));
        const debut = Math.max((c.ligneDroite?.debut ?? S.debut-230) - S.debut + 20, -210);
        const f = clamp((x - debut) / Math.max(30, -25 - debut), 0, 1);
        dVise = ligne + ((separe ? cote*(w-1.6) : S.d) - ligne) * f;
      }
      if (restant < -3 && x > garage1) p.phase = 'degager';
    }
    const bord = separe ? B.circuit.bordStands(c,sVue,cote) : w;
    const portee = Math.max(utile,bord-moiLat-.20);
    let dMin = cote < 0 ? -portee : -utile, dMax = cote > 0 ? portee : utile;
    if (surBretelle && cote*axe>w+S.demi+.8) {
      // La largeur utile est celle du ruban oblique. Un évitement local ne
      // peut choisir un point de la pelouse même si la chaussée principale est libre.
      const garde=Math.min(moiLat+.2,S.demi+.75);
      dMin=Math.max(dMin,axe-S.demi-.8+garde);
      dMax=Math.min(dMax,axe+S.demi+.8-garde);
    }
    let espaceAvant = Infinity, espaceArriere = Infinity;
    if (separe && sIci >= S.mur0-moiLong && sIci <= S.mur1+moiLong && (e.d-S.dMur)*cote > 0) {
      const butee = S.dMur + cote*(.21+moiLat+.15);
      if (cote > 0) dMin = butee;
      else dMax = butee;
    }
    if (separe && contourner && obstacle && Math.abs(obstacle.v) < .5 && distanceObstacle > -7 && distanceObstacle < 30) {
      // Dans l’aire élargie, passer du côté de l’axe si le box est occupé,
      // ou du côté du box si la voie est occupée. Le mur borne les deux choix.
      const ecartement = moiLat + 2.475 * Math.abs(Math.sin(obstacle.psi)) + 1.01 * Math.abs(Math.cos(obstacle.psi)) + 1;
      const direction = (obstacle.d - axe) * cote > 2 ? -cote : cote;
      dVise = clamp(obstacle.d + direction * ecartement, dMin, dMax);
    }
    // Les voitures devant réduisent le couloir admissible en marche avant. Garder
    // à part les bords fixes pour juger un recul, avec sa propre garde arrière.
    const bordReculMin = dMin, bordReculMax = dMax;
    // Les mêmes emprises que l'IA ordinaire : garder un intervalle réel avant de se rabattre ou d'avancer.
    for (let i = 0; i < V.length; i++) {
      const o = V[i]; if (o === v) continue;
      const oe = o.etat, oh = oe.psi + oe.beta, ds = ecart(c, e.s, oe.s);
      const lat = 2.475 * Math.abs(Math.sin(oh)) + 1.01 * Math.abs(Math.cos(oh));
      const long = 2.475 * Math.abs(Math.cos(oh)) + 1.01 * Math.abs(Math.sin(oh));
      const largeur = moiLat + lat + .4;
      if (Math.abs(oe.d - e.d) < largeur + .5) {
        if (ds > 0 && Math.abs(oe.v) < .5) espaceAvant = Math.min(espaceAvant, ds - moiLong - long);
        // Marge de fermeture : une voiture qui arrive derrière interdit le recul avant d'être au contact.
        if (ds <= 0) espaceArriere = Math.min(espaceArriere, -ds - moiLong - long - Math.max(0, oe.v) * 2);
      }
      if (Math.abs(ds) < moiLong + long + 2) {
        if (oe.d >= e.d) dMax = Math.min(dMax, oe.d - largeur);
        else dMin = Math.max(dMin, oe.d + largeur);
      }
      if (ds > 0 && ds < 160 && (Math.abs(oe.d - dVise) < largeur || Math.abs(oe.d - e.d) < largeur)) {
        const gap = Math.max(0, ds - moiLong - long - 3), ov = Math.max(0, oe.v);
        let limite = Math.min(ov + gap * .65, Math.sqrt(ov * ov + 2 * deceleration * gap));
        // Le couloir visé est libre : garder une très faible avance pour pouvoir braquer, sans consommer
        // la vraie distance entre les caisses. À l'arrêt complet, aucun déplacement latéral n'est possible.
        if (contourner && fusionLibre && Math.abs(oe.d - dVise) >= largeur) {
          const espaceReel = Math.max(0, ds - moiLong - long - .7);
          limite = Math.max(limite, Math.min(1.5, espaceReel * .8));
        }
        cible = Math.min(cible, limite);
      }
    }
    dVise = dMin > dMax ? e.d : clamp(dVise, dMin, dMax);
    // Une file serrée ne laisse pas assez de distance pour braquer en avançant. Reculer brièvement dans la
    // voie libère cette distance, sans modifier pose, vitesse ni pneus. Les commandes normales font tout.
    // Le frein arrière propulse : arrêter le recul exige de retirer explicitement son autorisation.
    if (!p.recul && contourner && Math.abs(e.v) < .35 && espaceAvant < 9 &&
      fusionLibre && Math.abs(dVise-e.d) > 1.5 && espaceArriere > PARAMS.reculDistance + 2 &&
      p.reculEssais < PARAMS.reculEssais) {
      p.recul = 1; p.reculS = e.s; p.reculD = e.d; p.reculDebut = maintenant; p.reculEssais++;
    }
    if (p.recul) {
      const parcouru = Math.max(0, -ecart(c, p.reculS, e.s));
      const vitesseRecul = Math.max(0, -e.v), distanceFreinage = vitesseRecul * vitesseRecul / 8;
      const bordLibre = e.d > bordReculMin+.25 && e.d < bordReculMax-.25;
      if (p.recul === 1 && (parcouru + distanceFreinage >= PARAMS.reculDistance ||
        maintenant - p.reculDebut >= PARAMS.reculDuree || espaceArriere < distanceFreinage + 2 || !bordLibre)) p.recul = 2;
      if (p.recul === 2 && e.v >= 0 && e.rapport !== -1) p.recul = 0;
      else {
        cmd.volant = clamp(2 * (e.psi + e.beta) - .3 * (e.d - p.reculD), -.6, .6);
        // Faible vitesse de recul ; retirer l'autorisation au-dessus de 1 m/s utilise le vrai frein moteur.
        cmd.marcheArriere = p.recul === 1 && vitesseRecul < 1;
        cmd.frein = cmd.marcheArriere ? 1 : 0; cmd.gaz = p.recul === 2 ? .5 : 0;
        v.ia.bloque = 0; v.ia.retourBloque = false;
        return cmd;
      }
    }
    let ouverture=Math.min(contourner ? .65 : .30,Math.asin(Math.min(1,4/Math.max(vitesse,1))));
    if (surBretelle) {
      // Sur 124 m, la voie se décale de 50,25 m. Au milieu, sa tangente
      // atteint 31° : un plafond de 17° forçait la voiture hors de la voie.
      const angle=Math.atan2(axe-B.circuit.axeStands(c,sIci),regard);
      ouverture=Math.max(ouverture,Math.abs(angle)+.12);
      if (Math.abs(angle)>.01) cible=Math.min(cible,4/Math.abs(Math.sin(angle)));
    }
    const psi = clamp(Math.atan2(dVise - e.d, regard), -ouverture, ouverture);
    const k = courbure / Math.max(1 - courbure * e.d, .3) +
      2.2 * (psi - e.psi) * Math.max(vitesse, 5) / (10 * Math.max(vitesse, 3));
    cmd.volant = B.conduite.volantPour(e, k);
    // Au pas, le moteur interprète le volant en angle mécanique ; la conversion dynamique en v² devient
    // presque nulle. Employer ici le braquage géométrique, puis rejoindre progressivement la loi de course.
    if ((separe || contourner) && vitesse < 5) {
      const f = clamp((5 - vitesse) / 3, 0, 1), P = B.conduite.PARAMS;
      const mecanique = clamp(Math.atan(P.empattement * k) / P.braquageMeca, -1, 1);
      cmd.volant += (mecanique - cmd.volant) * f;
    }
    if (cible < .05) cmd.frein = 1;
    else if (vitesse > cible + .15) cmd.frein = clamp((vitesse - cible) * .45, 0, 1);
    else cmd.gaz = clamp((cible - vitesse + .15) * .35, 0, .75);
    v.ia.bloque = 0; v.ia.retourBloque = false;
    return cmd;
  }
  B.strategieStands = Object.freeze({ PARAMS, creer, commandes, autorise, servicePossible });
})(globalThis.BITUME = globalThis.BITUME || {});
