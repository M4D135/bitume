// Chronométrage façon télévision (src/chronometrage.js) : secteurs, couleurs, boucles et écarts.
// 1. Voitures fictives à vitesse connue : temps des secteurs et du tour, couleurs violet / vert / jaune / invalide,
//    écart aux boucles, tours de retard, replacement.
// 2. Vraie course à douze voitures sur deux tours : les secteurs font le tour, les meilleurs de la séance sont tenus,
//    les écarts aux boucles suivent l'estimation de course.js, l'écart à l'arrivée est celui des heures sur la ligne.
// 3. Affichage seulement : la même course sans le module donne exactement les mêmes tours, temps et classement.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const ici = path.dirname(fileURLToPath(import.meta.url));
const charger = f => createRequire(import.meta.url)(path.join(ici, '..', 'src', f));
charger('circuit.js');
charger('conduite.js');
charger('course.js');
const B = globalThis.BITUME;
const CH = B.chronometrage, { jaune: JAUNE, vert: VERT, violet: VIOLET, invalide: INVALIDE } = CH.COULEURS;

let nbOk = 0;
function verifier(nom, f) {
  try { f(); nbOk++; console.log('ok  ' + nom); }
  catch (e) { console.error('KO  ' + nom); console.error(e); process.exit(1); }
}
const proche = (a, b, tol, quoi) => assert.ok(Math.abs(a - b) <= tol, quoi + ' : ' + a + ' au lieu de ' + b);

// ------------------------------------------------------------------ voitures fictives
// Reproduit la boucle de course.js : passages de ligne, passageLigne (tour compté depuis le vert), puis avancer.
function piste(L, voitures, duree, dt = 1 / 120) {
  const T = CH.creer(voitures.length, L);
  const V = voitures.map((o, id) => ({ id, s: o.s0, vitesse: o.vitesse, passages: -1, maxPassages: -1, debutTour: 0, tours: 0,
    tourValide: true, fini: false, abandon: false, meilleur: null, tempsTours: [] }));
  for (let t0 = 0; t0 < duree - 1e-9; t0 += dt) {
    for (const v of V) {
      const a = ((v.s % L) + L) % L;
      v.s += v.vitesse(t0) * dt;
      const b = ((v.s % L) + L) % L;
      if (a > .75 * L && b < .25 * L) {
        v.passages++;
        if (v.passages > v.maxPassages) {
          v.maxPassages = v.passages;
          if (v.passages > 0) {
            const tp = t0 + dt * (L - a) / (L - a + b), temps = tp - v.debutTour, valide = v.tourValide !== false;
            const meilleur = valide && (v.meilleur === null || temps < v.meilleur);
            v.debutTour = tp; v.tours++; v.tempsTours.push(temps);
            if (meilleur) v.meilleur = temps;
            CH.ligne(T, v, tp, temps, valide, meilleur);
            v.tourValide = true;
          }
        }
      }
      CH.avancer(T, v, a, b, t0, dt);
    }
  }
  return { T, V };
}

verifier('secteurs, tours et couleurs à vitesse connue', () => {
  const L = 3000;
  // A accélère un peu (chaque secteur bat le précédent), B ralentit un peu, C est lent (doublé)
  const { T, V } = piste(L, [
    { s0: L - 30, vitesse: t => 60 + .02 * t },
    { s0: L - 50, vitesse: t => 58 - .01 * t },
    { s0: L - 70, vitesse: () => 30 }
  ], 160);
  const [A, Bv, C] = V;
  assert.equal(A.tours, 3, 'A boucle trois tours');
  assert.equal(Bv.tours, 3, 'B boucle trois tours');
  // la somme des secteurs du dernier tour est le temps du tour
  for (const v of [A, Bv]) {
    const s = [0, 1, 2].map(k => T.dernierSecteurs[v.id * 3 + k]);
    for (const x of s) assert.ok(x > 10 && x < 25, 'secteur plausible ' + x);
    proche(s[0] + s[1] + s[2], v.tempsTours.at(-1), 1e-9, 'somme des secteurs = tour');
    proche(T.dernierTemps[v.id], v.tempsTours.at(-1), 0, 'dernier temps');
  }
  // A : premier en tout, il améliore chaque secteur à chaque tour → violet partout
  for (let k = 0; k < 3; k++) assert.equal(T.dernierCouleurs[A.id * 3 + k], VIOLET, 'A violet S' + (k + 1));
  assert.equal(T.couleurTour[A.id], VIOLET, 'tour de A violet');
  assert.equal(T.detenteurTour, A.id, 'A détient le meilleur tour');
  proche(T.meilleurTour, Math.min(...A.tempsTours), 0, 'meilleur tour de la séance');
  // B ralentit : son dernier tour est jaune, comme ses secteurs 2 et 3
  assert.equal(T.couleurTour[Bv.id], JAUNE, 'dernier tour de B jaune');
  assert.equal(T.dernierCouleurs[Bv.id * 3 + 1], JAUNE, 'B S2 jaune'); assert.equal(T.dernierCouleurs[Bv.id * 3 + 2], JAUNE, 'B S3 jaune');
  // meilleurs de la séance détenus par A
  for (let k = 0; k < 3; k++) assert.equal(T.detenteursSecteurs[k], A.id, 'S' + (k + 1) + ' à A');
  // passage marquant : le dernier de A est la ligne du tour 3, comparé au meilleur d'avant (le sien, tour 2)
  assert.equal(T.passage[A.id], CH.PASSAGES.tour); assert.equal(T.tourPassage[A.id], 3);
  proche(T.tempsPassage[A.id], A.tempsTours[2], 0, 'temps du passage');
  proche(T.refPassage[A.id], A.tempsTours[1], 0, 'référence du passage = meilleur précédent');
  assert.equal(T.detenteurPassage[A.id], A.id);
  // écart A → B aux boucles : différence des heures de passage à la dernière boucle de B, cohérente avec les
  // positions (B derrière A d'environ la distance / la vitesse)
  const e = CH.ecart(T, A.id, Bv.id);
  assert.equal(e.tours, 0); assert.ok(e.temps > 0, 'B derrière A : ' + e.temps);
  const idx = T.derniere[Bv.id];
  proche(e.temps, T.tDerniere[Bv.id] - CH.heure(T, A.id, idx), 0, 'écart par les heures');
  // C, lent, est doublé par A
  const eC = CH.ecart(T, A.id, C.id);
  assert.ok(eC.tours >= 1 && Number.isNaN(eC.temps), 'C a ' + eC.tours + ' tour(s) de retard');
});

verifier('tour lancé en chrono, replacement et tour non homologué', () => {
  const L = 2400, T = CH.creer(1, L, true);
  const v = { id: 0, passages: 0, debutTour: 0, tours: 0, tourValide: true, fini: false, abandon: false };
  assert.equal(T.prochain[0], -1, 'aucun tour avant la ligne');
  CH.avancer(T, v, 100, 900, 0, 1);   // borne 1 à 800 m : ignorée tant que le tour lancé n'a pas commencé
  assert.ok(Number.isNaN(T.secteurs[0]));
  CH.depart(T, v); v.debutTour = 10;
  CH.avancer(T, v, 700, 900, 20, 1);  // borne à 800 m franchie à mi-pas : 20,5 s, soit 10,5 s de secteur
  proche(T.secteurs[0], 10.5, 1e-12, 'S1'); assert.equal(T.couleurs[0], VIOLET);
  // replacement au-delà de la borne 2 : le secteur 2 est perdu, le tour n'est plus homologué
  v.tourValide = false; CH.replacer(T, v, 1700);
  assert.equal(T.couleurs[1], INVALIDE); assert.equal(T.prochain[0], 2);
  v.tours = 1; CH.ligne(T, v, 50, 40, false, false);
  assert.equal(T.couleurTour[0], INVALIDE, 'tour non homologué');
  assert.equal(T.couleurs[0], 0, 'tour suivant remis à zéro');
  assert.equal(T.meilleurTour, Infinity, 'un tour non homologué ne fait pas de meilleur');
  assert.equal(T.meilleursSecteurs[0], 10.5, 'le S1 valable reste le meilleur');
});

// ------------------------------------------------------------------ vraie course
const c = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
const dt = 1 / 120, NEUTRE = { gaz: 0, frein: 0, volant: 0, derive: false, haut: false, bas: false, boite: 'auto', aide: 0 };
function courir(avecChrono, suivre) {
  const sauve = B.chronometrage;
  if (!avecChrono) delete B.chronometrage;
  try {
    const course = B.course.creer(c, { mode: 'course', tours: 2, difficulte: 1, rivaux: 11, graine: 42, placeJoueur: 8 });
    let t = 0;
    while (t < 600 && !course.termine) { B.course.pas(course, NEUTRE, dt); if (suivre) suivre(course); t += dt; }
    return course;
  } finally { if (!avecChrono) B.chronometrage = sauve; }
}

let course;
const ecartsBoucles = [];
verifier('vraie course : secteurs, meilleurs et écarts aux boucles', () => {
  let prochainRelevé = 20;
  course = courir(true, co => {
    if (co.phase !== 'course' || co.temps < prochainRelevé) return;
    prochainRelevé += 5;
    const T = co.chronometrage;
    for (let r = 1; r < co.classement.length; r++) {
      const v = co.voitures[co.classement[r]], p = co.voitures[co.classement[r - 1]];
      if (v.joueur || p.joueur || v.fini || v.abandon) continue;
      const e = CH.ecart(T, p.id, v.id);
      if (e.tours === 0 && Number.isFinite(e.temps)) ecartsBoucles.push([e.temps, v.ecart]);
    }
  });
  const T = course.chronometrage;
  assert.ok(T && T.n >= 40, 'boucles tous les ~100 m : ' + (T && T.n));
  const rivaux = course.voitures.filter(v => !v.joueur && v.tours >= 2);
  assert.ok(rivaux.length >= 8, rivaux.length + ' rivaux ont bouclé deux tours');
  for (const v of rivaux) {
    const s = [0, 1, 2].map(k => T.dernierSecteurs[v.id * 3 + k]);
    proche(s[0] + s[1] + s[2], v.tempsTours[1], 1e-9, 'secteurs du tour 2 de ' + v.nom);
    assert.ok(s.every(x => x > 5), 'secteurs plausibles de ' + v.nom + ' : ' + s.map(x => x.toFixed(2)));
  }
  // le meilleur tour de la séance est le plus petit tour homologué, et son détenteur le bon
  const tous = rivaux.flatMap(v => v.tempsTours.map(t => [t, v.id]));
  const [tMin, idMin] = tous.reduce((m, x) => x[0] < m[0] ? x : m);
  proche(T.meilleurTour, tMin, 0, 'meilleur tour'); assert.equal(T.detenteurTour, idMin);
  for (let k = 0; k < 3; k++) {
    const m = Math.min(...course.voitures.map(v => T.persoSecteurs[v.id * 3 + k]));
    proche(T.meilleursSecteurs[k], m, 0, 'meilleur S' + (k + 1));
  }
  // à l'arrivée, l'écart entre deux finisseurs du même tour est celui de leurs heures de passage sur la ligne
  let finisseurs = 0;
  for (let r = 1; r < course.classement.length; r++) {
    const v = course.voitures[course.classement[r]], p = course.voitures[course.classement[r - 1]];
    if (!v.fini || !p.fini || v.tours !== p.tours) continue;
    const e = CH.ecart(T, p.id, v.id);
    assert.equal(e.tours, 0); proche(e.temps, v.tempsFinal - p.tempsFinal, 1e-9, 'écart à l’arrivée de ' + v.nom);
    finisseurs++;
  }
  assert.ok(finisseurs >= 6, finisseurs + ' écarts d’arrivée vérifiés');
  // les écarts aux boucles suivent l'estimation continue de course.js (distance / vitesse de référence)
  assert.ok(ecartsBoucles.length > 100, ecartsBoucles.length + ' écarts relevés');
  const diff = ecartsBoucles.map(([b, e]) => Math.abs(b - e)).sort((x, y) => x - y);
  const med = diff[diff.length >> 1];
  assert.ok(med < .6, 'écart médian boucles / estimation : ' + med.toFixed(3) + ' s');
});

verifier('affichage seulement : sans le module, la même course à l’identique', () => {
  const sans = courir(false);
  assert.equal(sans.chronometrage, null);
  assert.deepEqual(sans.classement, course.classement, 'classement');
  for (let i = 0; i < course.voitures.length; i++) {
    const a = course.voitures[i], b = sans.voitures[i];
    assert.deepEqual(b.tempsTours, a.tempsTours, 'tours de ' + a.nom);
    assert.equal(b.etat.s, a.etat.s, 'abscisse de ' + a.nom);
  }
});

console.log('---');
console.log(nbOk + ' tests passes');
