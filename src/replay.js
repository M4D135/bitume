(function (B) {
  'use strict';
  // BITUME — « Revoir » (idée LibreCorsa du 28/11/2026, L7, réécrite ici). La course étant déterministe au
  // pas fixe de 1/120 s, enregistrer suffit : un anneau d'états borné en mémoire (Float32Array, l'ancien
  // instantané écrasé en premier) suffit à la relecture. Pas de re-simulation : la relecture lit par
  // interpolation entre deux instantanés ; le ralenti fait avancer l'horloge de relecture d'une fraction
  // du pas, le retour arrière la fait reculer. Rien n'est simulé ici et aucun hasard n'y entre : la course
  // garde son mulberry32 à graine, même enregistrement, même relecture, même télémétrie.
  // La relecture n'écrit jamais dans l'anneau ; c'est src/jeu.js qui pose les états interpolés dans la
  // course gelée, puis les restitue à la sortie.

  const PARAMS = Object.freeze({ pas: 4, duree: 40 });   // un instantané tous les 4 pas (30 Hz), anneau borné à 40 s
  const PAS_SIM = 1 / 120;
  const EN_TETE = 2;              // horloge de course et temps de course, par instantané
  // valeurs relevées par voiture, dans cet ordre fixe (13 par voiture) :
  const CHAMPS = Object.freeze(['s', 'd', 'v', 'cap', 'rapport', 'frein', 'gaz', 'position', 'progression', 'tours', 'roule', 'braquage', 'etats']);
  const NC = CHAMPS.length;
  const G = 9.81;

  function creer(o = {}) {
    const nb = Math.max(1, (o.nb | 0) || 12);
    const pas = Math.max(1, o.pas != null ? o.pas | 0 : PARAMS.pas);
    const period = pas * PAS_SIM;
    const duree = Math.max(period, o.duree != null ? +o.duree : PARAMS.duree);
    const capacite = Math.max(2, Math.round(duree / period));
    return {
      nb, pas, capacite, period, stride: EN_TETE + NC * nb,
      donnees: new Float32Array(capacite * (EN_TETE + NC * nb)),
      n: 0, dernierT: 0, compteur: 0
    };
  }

  // Appelée à chaque pas de simulation (src/jeu.js, pasSimulation) : ne écrit qu'un instantané tous les
  // `pas` pas. Une course terminée n'ajoute plus rien. Lecture pure de la course : aucun état n'est écrit.
  function enregistrer(anneau, co) {
    if (!anneau || !co || co.termine) return;
    const A = anneau;
    if (A.compteur++ % A.pas) return;
    const D = A.donnees, st = A.stride, nb = Math.min(A.nb, co.voitures.length);
    const base = (A.n % A.capacite) * st;
    D[base] = co.horloge; D[base + 1] = co.temps;
    for (let k = 0; k < nb; k++) {
      const v = co.voitures[k], e = v.etat, o = base + EN_TETE + NC * k;
      D[o] = e.s; D[o + 1] = e.d; D[o + 2] = e.v; D[o + 3] = e.psi + e.beta;
      D[o + 4] = e.rapport; D[o + 5] = e.frein || 0; D[o + 6] = e.gaz || 0;
      D[o + 7] = v.position; D[o + 8] = v.progression; D[o + 9] = v.tours;
      D[o + 10] = v.roule || 0; D[o + 11] = e.braquage || 0;
      D[o + 12] = (v.fini ? 1 : 0) | (v.abandon ? 2 : 0);
    }
    A.n++;
    A.dernierT = co.horloge;
  }

  function nbEcrits(anneau) { return Math.min(anneau.n, anneau.capacite); }
  function premier(anneau) { return anneau.n < anneau.capacite ? 0 : anneau.n % anneau.capacite; }
  function tASlot(anneau, j) { return anneau.donnees[((premier(anneau) + j) % anneau.capacite) * anneau.stride]; }
  function debut(anneau) { return anneau && anneau.n ? tASlot(anneau, 0) : 0; }
  function fin(anneau) { return anneau ? anneau.dernierT : 0; }

  // Relecture : null si l'anneau est trop vide (moins de deux instantanés, ou moins de 0,4 s).
  // `retour` (s) : combien de secondes avant la fin on commence ; `vitesse` : allure initiale (ralenti).
  function ouvrir(anneau, o = {}) {
    if (!anneau || anneau.n < 2) return null;
    const t0 = debut(anneau), t1 = fin(anneau);
    if (t1 - t0 < .4) return null;
    const retour = Math.min(o.retour != null ? +o.retour : 10, t1 - t0);
    const vitesse = o.vitesse != null ? +o.vitesse : .25;
    return { anneau, t: t1 - retour, vitesse, vitesseMemo: vitesse || .25, vue: 'tv',
      voiture: {}, niveauMemo: null, tel: null, classement: [], sauve: null, real: null };
  }

  // Avance l'horloge de relecture (secondes de course, signées), bornée à l'anneau. Ralenti : dt fractionné ;
  // retour arrière : dt négatif.
  function avance(R, dt) {
    const A = R.anneau, min = debut(A), max = fin(A);
    const t = R.t + dt;
    R.t = t < min ? min : (t > max ? max : t);
    return R.t;
  }

  // Instantanés encadrant t : slots a et b, et le poids u dans l'intervalle (borné). Les instantanés sont
  // à période fixe ; l'indice est calculé, puis corrigé par les horloges réellement posées.
  function paire(R, t) {
    const A = R.anneau, m = nbEcrits(A), st = A.stride;
    const t0 = tASlot(A, 0);
    let j = Math.round((t - t0) / A.period);
    if (!(j >= 0)) j = 0;
    if (j > m - 2) j = m - 2;
    const p = premier(A), a = ((p + j) % A.capacite) * st, b = ((p + j + 1) % A.capacite) * st;
    const ta = A.donnees[a], tb = A.donnees[b];
    let u = tb > ta ? (t - ta) / (tb - ta) : 0;
    if (!(u > 0)) u = 0; else if (u > 1) u = 1;
    return { a, b, u };
  }

  // Voiture k à l'instant t (celui de la relecture s'il est omis), interpolée vers `sortie` (objets rendus,
  // aucun alloué par appel). Les valeurs discrètes (rapport, place, tours, état) viennent de l'instantané
  // gauche ; `s` et `cap` traversent la ligne et ±π par le plus court chemin, circuit fourni.
  function voiture(R, k, c, sortie, t) {
    const A = R.anneau, D = A.donnees, st = A.stride;
    const { a, b, u } = paire(R, t != null ? t : R.t);
    const o = EN_TETE + NC * k;
    const s = sortie || R.voiture[k] || (R.voiture[k] = {});
    const lerp = (i, j) => D[i] + (D[j] - D[i]) * u;
    const sa = D[a + o], sb = D[b + o];
    if (c && c.longueur && B.circuit && B.circuit.ecart) {
      let sVal = sa + B.circuit.ecart(c, sa, sb) * u;
      const L = c.longueur;
      s.s = sVal < 0 ? ((sVal % L) + L) % L : (sVal > L ? sVal % L : sVal);
    } else s.s = sa + (sb - sa) * u;
    s.d = lerp(a + o + 1, b + o + 1);
    s.v = lerp(a + o + 2, b + o + 2);
    let dc = D[b + o + 3] - D[a + o + 3];
    if (dc > Math.PI) dc -= 2 * Math.PI; else if (dc < -Math.PI) dc += 2 * Math.PI;
    s.cap = D[a + o + 3] + dc * u;
    s.rapport = D[a + o + 4];
    s.frein = lerp(a + o + 5, b + o + 5);
    s.gaz = lerp(a + o + 6, b + o + 6);
    s.position = D[a + o + 7];
    s.progression = lerp(a + o + 8, b + o + 8);
    s.tours = D[a + o + 9];
    s.roule = lerp(a + o + 10, b + o + 10);
    s.braquage = lerp(a + o + 11, b + o + 11);
    const etats = D[a + o + 12];
    s.fini = (etats & 1) !== 0; s.abandon = (etats & 2) !== 0;
    return s;
  }

  // Classement de l'instantané : les identifiants rangés par place enregistrée (tableau rendu, tri par
  // insertion, stable — douze voitures au plus).
  function classement(R, co, sortie) {
    const A = R.anneau, st = A.stride;
    const { a } = paire(R, R.t);
    const ids = sortie && sortie.length === A.nb ? sortie : (R.classement.length === A.nb ? R.classement : new Array(A.nb));
    const o = EN_TETE;
    for (let k = 0; k < A.nb; k++) ids[k] = k;
    for (let i = 1; i < A.nb; i++) {
      const id = ids[i], place = A.donnees[a + o + NC * id + 7];
      let j = i - 1;
      while (j >= 0 && A.donnees[a + o + NC * ids[j] + 7] > place) { ids[j + 1] = ids[j]; j--; }
      ids[j + 1] = id;
    }
    return ids;
  }

  // Niveaux de course (horloge, temps de course) interpolés à l'instant t.
  function niveau(R, t, sortie) {
    const A = R.anneau, D = A.donnees;
    const { a, b, u } = paire(R, t != null ? t : R.t);
    const n = sortie || R.niveauMemo || (R.niveauMemo = {});
    n.t = D[a] + (D[b] - D[a]) * u;
    n.temps = D[a + 1] + (D[b + 1] - D[a + 1]) * u;
    return n;
  }

  // Télémétrie de la voiture k : vitesse en km/h, cap en degrés (0 à 360), g longitudinal (dérivée de la
  // vitesse) et latéral (v² × courbure), rapport, place. Circuit fourni pour le cap absolu et la courbure ;
  // objet rendu, aucune allocation par appel.
  function telemetrie(R, c, k, sortie) {
    const T = R.tel || (R.tel = { courant: {}, avant: {}, arriere: {}, q: {}, qs: {}, sortie: {} });
    const h = .1;
    const cur = voiture(R, k, c, T.courant);
    voiture(R, k, c, T.arriere, R.t - h);
    voiture(R, k, c, T.avant, R.t + h);
    const o = sortie || T.sortie;
    o.vitesse = cur.v * 3.6;
    o.gLong = (T.avant.v - T.arriere.v) / (2 * h) / G;
    let cap = cur.cap;
    if (c && B.circuit && B.circuit.echantillon) {
      const q = B.circuit.echantillon(c, cur.s, T.qs);
      cap += q.cap || 0;
      o.gLat = cur.v * cur.v * (q.courbure || 0) / G;
    } else o.gLat = 0;
    cap = cap * 180 / Math.PI;
    o.cap = ((cap % 360) + 360) % 360;
    o.rapport = cur.rapport;
    o.position = cur.position;
    o.fini = cur.fini; o.abandon = cur.abandon;
    return o;
  }

  function etat(R) {
    if (!R) return null;
    const A = R.anneau;
    return { t: R.t, debut: debut(A), fin: fin(A), vitesse: R.vitesse, vue: R.vue,
      ecrits: nbEcrits(A), capacite: A.capacite, duree: fin(A) - debut(A) };
  }

  B.replay = { PARAMS, CHAMPS, NC, creer, enregistrer, ouvrir, avance, voiture, classement, niveau, telemetrie, debut, fin, etat };
})(globalThis.BITUME = globalThis.BITUME || {});