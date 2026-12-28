(function (B) {
  'use strict';
  // BITUME — réalisateur de la démo. Plan après plan, il choisit la voiture filmée et la caméra. Il ne lit que la
  // course (course.js) et un tirage à graine : même course et même graine, mêmes plans. Les caméras elles-mêmes sont
  // dans jeu.js.
  //
  //   const R = B.realisateur.creer(graine);
  //   B.realisateur.signaler(R, course, evenements);  // à chaque pas : contacts et accidents appellent l'action
  //   const plan = B.realisateur.tenir(R, course);   // à chaque image : { vue, sujet, debut, fin, motif, n, cote, ralenti }
  //
  // Le plan rendu reste le même objet jusqu'à la coupe ; `n` compte les plans, `motif` dit pourquoi il a été choisi
  // ('grille', 'depart', 'duel', 'tete', 'depassement', 'action', 'abandon', 'sprint', 'arrivee', 'honneur' ; 'route'
  // sur la Route sans fin). `cote` (−1, 1) place les caméras latérales du côté du milieu de la piste ; `ralenti`
  // (horloge de course) ralentit l'action.
  //
  // David (21/11/2026) : la route, le circuit et son lieu emblématique sont les seuls sujets.
  // Les voitures donnent l'échelle et le rythme ; aucun gros plan autonome roue, pilote ou nature.
  const VUES = ['tele', 'cockpit', 'poursuite', 'aileron', 'arriere', 'sol'];
  const DUREES = { tele: 7, cockpit: 6, poursuite: 5, aileron: 6, arriere: 5, sol: 4, peloton: 5 };
  const POIDS = { tele: 12, cockpit: 12, poursuite: 14, aileron: 11, arriere: 6, sol: 12, peloton: 12 };
  const VUES_CINEMA = Object.freeze(['peloton']);
  // Caméras portées : jamais sur une voiture lente.
  const PORTEES = new Set(['cockpit', 'poursuite', 'aileron', 'arriere']);
  const APRES_VERT = 2.5;      // la grille reste à l'image le temps que le peloton s'élance
  const DUEL = 30;             // mètres : en dessous, deux voitures se battent
  const ALLURE = 15;           // m/s : en dessous, pas de caméra portée
  const ARRET = 6;             // m/s : une voiture filmée de près qui s'arrête fait couper
  const SPRINT = 300;          // mètres : la tête arrive au drapeau, on monte à son bord et on ne coupe plus
  const PRES_TETE = 150;       // mètres : une explosion fatale (éjection en piste, mission X3) à moins de cela de
                               // la tête a l'image : 4 s sur la caméra TV la plus proche
  const RALENTI = 1, RALENTI_DUREE = 0;        // vitesse normale conservée lors des chocs (pas de ralenti vidéo)

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const dePres = vue => PORTEES.has(vue);

  function creer(graine, { passageUnique = false } = {}) {
    return { passageUnique, alea: mulberry32((graine >>> 0) + 0x51ED270B), plan: null, n: 0, vert: -1, vainqueur: -1, sprint: false,
      vus: {}, ordre: null, action: null, cinema: null, plansCourse: 0, natureTour: 0, natureDerniere: -1e9, dernierFreinage: -Infinity, dernierPlanPluie: -Infinity };
  }

  // côté du milieu de la piste, vu de la voiture : les caméras latérales s'y placent, loin des arbres et des rails
  const coteMilieu = (co, id) => co.voitures[id].etat.d > 0 ? -1 : 1;
  function couper(R, co, vue, sujet, duree, motif, extra) {
    // La démo réserve un seul poste au défilé qui suit la grille.
    // Les autres émissions (dont la relecture TV) gardent leur montage.
    const passage = R.passageUnique && (motif === 'depart' || motif === 'route' && R.plan?.motif === 'grille');
    if (passage) vue = 'tele';
    else if (R.passageUnique && (vue === 'tele' || vue === 'sol'))
      vue = motif === 'honneur' ? 'aileron' : 'poursuite';
    R.vus[vue] = R.n + 1;
    R.plan = Object.assign({ vue, sujet, debut: co.horloge, fin: co.horloge + duree, motif, n: ++R.n, cote: coteMilieu(co, sujet), angle: R.alea() * Math.PI * 2 }, extra);
    if (passage) R.plan.passage = { poste: null, file: new Map(), dernier: null };
    if (R.plan.nature) { R.plansCourse = 0; R.natureDerniere = co.horloge; }
    else if (motif !== 'grille') R.plansCourse++;
    return R.plan;
  }

  // Le son se prolonge après le dernier passage. Mesurer sur le tracé
  // pour distinguer la voie basse du tremplin et le retour à la ligne.
  function attendrePeloton(plan, co) {
    const p = plan.passage, t = co.horloge;
    if (!p.poste) return false;
    let proche = Infinity, attente = false;
    for (const v of co.voitures) {
      const e = v.etat;
      if (co.sansFin && v !== co.joueur || v.abandon || v.fini || e.epave || e.stands) continue;
      let suivi = p.file.get(v.id);
      if (!suivi) p.file.set(v.id, suivi = { passe: false, arret: null });
      if (Math.abs(e.v) < 1) suivi.arret ??= t; else suivi.arret = null;
      if (suivi.arret !== null && t - suivi.arret > 5) continue;
      const d = B.circuit.ecart(co.c, p.poste.s, e.s);
      if (!suivi.passe && d >= 4) { suivi.passe = true; p.dernier = t; }
      if (!suivi.passe) attente = true;
      proche = Math.min(proche, Math.abs(d));
    }
    if (attente) return true;
    p.dernier ??= t;
    return t - p.dernier < 2.6 || proche < 85;
  }

  // Tirage pondéré dans une liste de [valeur, poids].
  function tirer(R, liste) {
    let total = 0;
    for (const x of liste) total += x[1];
    let u = R.alea() * total;
    for (const x of liste) { u -= x[1]; if (u <= 0) return x[0]; }
    return liste[liste.length - 1][0];
  }
  // une caméra pas vue depuis longtemps pèse plus lourd : toutes servent
  const poids = (R, v) => POIDS[v] * (1 + .45 * Math.min(8, R.n + 1 - (R.vus[v] || 0)));

  // un poursuivant à moins de DUEL mètres ?
  function chasse(co, id) {
    const v = co.voitures[id];
    return co.voitures.some(o => o !== v && !o.fini && v.progression - o.progression > 0 && v.progression - o.progression < DUEL);
  }

  // Une voiture qui freine à l'entrée d'un virage, filmée depuis celle qui la suit.
  // Une coupure de réalisation suffit : aucune recherche dans le pas de conduite ni dans le rendu.
  function filmerFreinage(R, co, enPiste) {
    if (!R.cinema || co.horloge - R.dernierFreinage < 18) return null;
    const virages = B.virages?.planifier(co.c);
    if (!virages?.length) return null;
    for (let i = 1; i < enPiste.length; i++) {
      const devant = enPiste[i-1], suit = enPiste[i], e = devant.etat, f = suit.etat;
      const ecart = devant.progression - suit.progression;
      if (!(e.frein >= .18 && e.v > ALLURE && f.v > ALLURE && ecart >= 5 && ecart <= 32)) continue;
      if (e.stands || f.stands || e.recuperation || f.recuperation || e.accident || f.accident) continue;
      const virage = virages.find(v => {
        let distance = v.sommet - e.s;
        if (!co.c.ouvert && distance < -8) distance += co.c.longueur;
        return distance >= -8 && distance < Math.min(125, e.v * 2.5);
      });
      if (!virage) continue;
      R.dernierFreinage = co.horloge;
      const vue = R.plan?.vue === 'cockpit' ? 'poursuite' : 'cockpit';
      return couper(R, co, vue, suit.id, 4.5, 'freinage', { rival: devant.id, virage: virage.id, label: virage.libelle });
    }
    return null;
  }

  function suivant(R, co, positionPeloton) {
    const avant = R.plan, V = co.voitures;
    const enPiste = co.classement.map(id => V[id]).filter(v => !v.fini && !v.abandon);
    if (!enPiste.length) return couper(R, co, 'tele', co.classement[0], DUREES.tele, 'tete');
    const freinage = filmerFreinage(R, co, enPiste); if (freinage) return freinage;

    // Les duels : la voiture qui chasse, pour que celle de devant soit à l'image. La tête de course pèse plus lourd,
    // l'écart court aussi ; on évite de reprendre la voiture du plan précédent.
    const duels = [];
    for (let r = 1; r < enPiste.length; r++) {
      const ecart = enPiste[r - 1].progression - enPiste[r].progression;
      if (ecart < DUEL && enPiste[r].etat.v > ALLURE) duels.push([enPiste[r].id, (1 + (DUEL - ecart) / DUEL) / (1 + (r - 1) * .35)]);
    }
    const autre = liste => { const l = liste.filter(x => !avant || x[0] !== avant.sujet); return l.length ? l : liste; };
    let sujet, motif;
    const tete = enPiste[0], dernierTour = tete.tours >= co.toursTotal - 1;
    if (dernierTour && R.alea() < .6) {
      // dernier tour : on ne quitte guère la tête, ou celui qui la menace
      const menace = enPiste[1] && tete.progression - enPiste[1].progression < DUEL ? enPiste[1] : null;
      sujet = (menace && R.alea() < .6 ? menace : tete).id; motif = 'tete';
    } else if (duels.length) { sujet = tirer(R, autre(duels)); motif = 'duel'; }
    else { sujet = tirer(R, autre(enPiste.slice(0, 4).map((v, r) => [v.id, 4 - r]))); motif = 'tete'; }

    // la caméra : jamais la même deux fois ; l'arrière seulement si quelqu'un suit ; rien de porté sur une voiture lente
    const lente = V[sujet].etat.v <= ALLURE;
    // La caméra réelle reçoit la pluie, les gouttes et les reflets déjà calculés pour la course.
    if (!lente && R.cinema?.options?.pluie >= .25 && co.horloge - R.dernierPlanPluie >= 24) {
      R.dernierPlanPluie = co.horloge;
      const vue = avant?.vue === 'cockpit' ? 'poursuite' : 'cockpit';
      return couper(R, co, vue, sujet, DUREES[vue], 'pluie');
    }
    const catalogue = R.cinema ? VUES.concat(['peloton']) : VUES;
    const vues = catalogue.filter(v => !(R.passageUnique && (v === 'tele' || v === 'sol')) && (!avant || v !== avant.vue) && !(v === 'arriere' && !chasse(co, sujet)) && !(lente && dePres(v)));
    const vue = vues.length ? tirer(R, vues.map(v => [v, poids(R, v)])) : 'poursuite';
    return couper(R, co, vue, sujet, DUREES[vue] - 1 + 2 * R.alea(), motif);
  }

  // Contacts et accidents de la course : le plus fort, s'il touche une voiture qui roulait vite, appelle l'action.
  // Une explosion fatale près de la tête (éjection en piste, mission X3) pèse plus qu'un choc : la coupe TV y va.
  function signaler(R, co, evenements) {
    if (co.phase !== 'course' || co.drapeau !== null || R.sprint) return;
    for (const e of evenements) {
      let id = -1, force = 0, abandon = false;
      if (e.type === 'contact' && e.force > 3) { id = co.voitures[e.a].etat.v >= co.voitures[e.b].etat.v ? e.a : e.b; force = e.force; }
      else if (e.type === 'choc' && e.id !== undefined && e.force > 8) { id = e.id; force = e.force; }
      else if ((e.type === 'tonneau' || e.type === 'casse' || e.type === 'roue') && e.id !== undefined) { id = e.id; force = 25; }
      else if (e.type === 'explosion' && e.id !== undefined) { id = e.id; force = 30; }   // une voiture saute : l'image y va
      else if (e.type === 'abandon' && e.cause === 'explosion' && e.id !== undefined) {
        const tete = co.voitures[co.classement[0]], v = co.voitures[e.id];
        if (tete && v && tete.progression - v.progression < PRES_TETE) { id = e.id; force = 40; abandon = true; }
      }
      if (id >= 0 && (!R.action || force > R.action.force)) R.action = { id, force, t: co.horloge, abandon };
    }
  }

  // Route sans fin (démo, David, 28/11 : « montre le circuit infini ») : une seule voiture, aucune arrivée. La route et
  // ses paysages qui défilent sont le sujet : postes au bord de la route, caméras de la voiture, jamais deux fois la
  // même de suite, sans sprint ni drapeau. La grille et le départ comme en course ; lente, la voiture se filme de dehors.
  const VUES_ROUTE = Object.freeze(['tele', 'sol', 'poursuite', 'aileron', 'cockpit']);
  function tenirRoute(R, co) {
    const t = co.horloge, p = R.plan, v = co.joueur || co.voitures[co.classement[0]];
    if (co.phase === 'grille' || co.phase === 'feux')
      return p && p.motif === 'grille' ? p : couper(R, co, 'aileron', v.id, 1e9, 'grille');
    if (p && p.motif === 'grille') {
      if (R.vert < 0) R.vert = t;
      if (t - R.vert < APRES_VERT) return p;
    }
    if (p?.passage) {
      if (attendrePeloton(p, co)) return p;
      p.fin = t;
    }
    const lente = v.etat.v <= ALLURE;
    if (p && p.motif !== 'grille' && t < p.fin && !(dePres(p.vue) && lente && t - p.debut > 1.5)) return p;
    const vues = VUES_ROUTE.filter(x => !(R.passageUnique && (x === 'tele' || x === 'sol')) && (!p || x !== p.vue) && !(lente && dePres(x)));
    const vue = vues.length ? tirer(R, vues.map(x => [x, poids(R, x)])) : 'poursuite';
    return couper(R, co, vue, v.id, DUREES[vue] - 1 + 2 * R.alea(), 'route');
  }

  function tenir(R, co, cinema = null, expressions = null, positionPeloton) {
    R.cinema = cinema;
    if (co.sansFin) return tenirRoute(R, co);
    const t = co.horloge, p = R.plan, V = co.voitures;
    // La première découverte tient dans le délai existant : les feux et le départ restent en temps réel.
    if (co.phase === 'grille' || co.phase === 'feux') {
      return p && p.motif === 'grille' ? p : couper(R, co, 'aileron', co.classement[co.classement.length - 1], 1e9, 'grille');
    }
    // Le drapeau : le vainqueur au bord de la piste, puis vu d'en haut jusqu'à la fin de la séance.
    if (co.drapeau !== null) {
      if (R.vainqueur < 0) {
        let premier = null;
        for (const v of V) if (v.fini && (!premier || v.tempsFinal < premier.tempsFinal)) premier = v;
        R.vainqueur = premier ? premier.id : co.classement[0];
        return couper(R, co, 'tele', R.vainqueur, 6, 'arrivee');
      }
      return t < p.fin ? p : couper(R, co, 'sol', R.vainqueur, 1e9, 'honneur');
    }
    if (!p) { R.ordre = co.classement.slice(); return suivant(R, co, positionPeloton); }
    if (p.passage) {
      R.action = null;
      R.ordre = co.classement.slice();
      if (attendrePeloton(p, co)) return p;
      p.fin = t;
    }
    // Les 300 derniers mètres de la tête : on finit avec elle, de près, et le plan tient jusqu'au drapeau.
    const tete = V[co.classement[0]];
    const ligneArrivee = co.c.ouvert ? (co.c.arrivee ?? co.c.longueur) - (co.c.depart || 0) : co.toursTotal * co.c.longueur;
    if (!R.sprint && ligneArrivee - tete.progression < SPRINT) {
      R.sprint = true;
      if (p.sujet !== tete.id || p.nature || (p.vue !== 'cockpit' && p.vue !== 'poursuite')) {
        return couper(R, co, p.vue === 'poursuite' ? 'cockpit' : 'poursuite', tete.id, 1e9, 'sprint');
      }
      p.fin = 1e9;
    }
    if (p.motif === 'grille') {
      if (R.vert < 0) R.vert = t;
      return t - R.vert < APRES_VERT ? p : couper(R, co, 'tele', co.classement[0], DUREES.tele, 'depart');
    }
    // Un plan de circuit garde sa durée tant que sa trajectoire est disponible.
    // Un sprint ou le drapeau garde toujours la priorité ci-dessus.
    if (p.nature && !R.sprint) return B.cinema.disponible(cinema, p.ancre, t) && t < p.fin ? p : suivant(R, co, positionPeloton);
    if (!R.sprint) {
      // L'action : un choc fort, filmé de dehors, à vitesse réelle (sans ralenti)
      const a = R.action; R.action = null;
      if (a && t - a.t < 1.2 && p.motif !== 'action' && p.motif !== 'abandon' && t - p.debut > .8 && !V[a.id].fini) {
        // Éjection en piste (mission X3) : l'explosion fatale près de la tête coupe 4 s sur la caméra TV la plus
        // proche — le poste se replace près de l'épave abandonnée (cameraTele de src/jeu.js).
        if (a.abandon) return couper(R, co, 'tele', a.id, 4, 'abandon');
        const vue = tirer(R, ['tele', 'sol'].filter(v => v !== p.vue).map(v => [v, 1]));
        return couper(R, co, vue, a.id, 4.2, 'action');
      }
      // Un dépassement dans les huit premiers : on coupe sur celui qui vient de passer
      const ordre = co.classement;
      if (R.ordre && p.motif !== 'action' && p.motif !== 'depassement' && t - p.debut > 2.5) {
        for (let r = 0; r < Math.min(8, ordre.length); r++) {
          const id = ordre[r], avantRang = R.ordre.indexOf(id);
          if (avantRang > r && !V[id].fini && V[id].etat.v > ALLURE && R.alea() < .7) {
            R.ordre = ordre.slice();
            const vue = tirer(R, ['poursuite', 'arriere', 'tele', 'aileron'].filter(v => !(R.passageUnique && v === 'tele') && v !== p.vue && !(v === 'arriere' && !chasse(co, id))).map(v => [v, poids(R, v)]));
            return couper(R, co, vue, id, DUREES[vue], 'depassement');
          }
        }
      }
      R.ordre = ordre.slice();
    }
    const s = V[p.sujet];
    const arrete = dePres(p.vue) && p.motif !== 'action' && t - p.debut > 1.5 && s.etat.v < ARRET;
    return t < p.fin && !s.fini && !arrete ? p : suivant(R, co, positionPeloton);
  }

  // Une caméra mobile devenue masquée change réellement de plan : le numéro et les filtres repartent ensemble.
  function replier(R, co, vue = 'tele', sujet = R.plan?.sujet) {
    if (!VUES.includes(vue)) vue = 'tele';
    const sprint = R.sprint && co.drapeau === null;
    // Le terrain peut imposer une autre caméra, jamais une nouvelle respiration pendant l'arrivée.
    if (sprint) sujet = co.classement[0];
    if (!co.voitures[sujet]) sujet = co.classement[0];
    return couper(R, co, vue, sujet, sprint ? 1e9 : DUREES[vue], sprint ? 'sprint' : 'cadre');
  }

  // facteur de vitesse de la démo : toujours 1 (pas de ralenti lors des crash)
  function vitesse() {
    return 1;
  }

  B.realisateur = { creer, tenir, replier, signaler, vitesse, VUES, VUES_CINEMA, VUES_ROUTE, DUREES, PORTEES, PRES_TETE };
})(globalThis.BITUME = globalThis.BITUME || {});
