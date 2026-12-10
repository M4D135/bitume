// X3 — mission du 10 décembre 2026 : éjection en piste, chocs FATALS uniquement (cœur de mission :
// src/course.js, src/conduite.js, src/physique.js). Contrats vérifiés ici :
// - quand B.feuMoteur.enflammer rend vrai (choc ≥ 36 m/s) en mode course : v.abandon, v.tAbandon =
//   course.horloge, v.causeAbandon = 'explosion', événement { type: 'abandon', id, cause: 'explosion' } ;
//   la voiture ne passe JAMAIS par replacer (ni minuteur, ni retour manuel, ni secours de src/jeu.js) ;
// - état d'épave etat.epave = { t0 } traité dans B.conduite.pas AVANT immobiliser/recuperer : moteur
//   coupé, frein à 1, aucun minuteur de remise en piste — l'épave glisse et s'arrête où la physique la
//   laisse ; elle fume encore (feu moteur) et n'est jamais réparée ;
// - périmètre : mode course seulement (solo, championnat, écran partagé, démo). Chrono, Route sans fin
//   et course en ligne (voiture distante) : comportement actuel conservé ;
// - interrupteur options.ejection = { ia, joueur } : rivaux toujours fatals ; le joueur aussi, sauf au
//   niveau de réalisme arcade (joueur: false) où il garde la remise en piste en moins d'une seconde ;
// - drapeaux : une épave abandonnée compte tant qu'elle est sur la chaussée (|d| < largeur/2 + 1 m),
//   jaune puis voiture de sécurité selon les règles DRAPEAU existantes ; après 25 s les commissaires
//   la poussent hors de la chaussée (≤ 1,5 m/s, jusqu'à largeur/2 + 4 m, borné par limite et rail) et
//   les drapeaux retombent par la grâce existante ;
// - classement : l'abandon est classé en dernier et ne marque aucun point au championnat.
// Les chocs sont réels : une caisse posée en travers près du rail, à 38 (ou 31) m/s, l'aborde ; la force
// normale au rail passe par src/degats.js (casse ≥ 30) et src/feu-moteur.js (explosion ≥ 36). Pas de
// Chrome, pas de PhysX : ces contrôles courent la simulation Frenet de production.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const ici = path.dirname(fileURLToPath(import.meta.url));
const charger = f => createRequire(import.meta.url)(path.join(ici, '..', 'src', f));
charger('circuit.js');
charger('conduite.js');
charger('degats.js');
charger('contacts.js');
charger('course.js');
charger('feu-moteur.js');
charger('championnat.js');
const B = globalThis.BITUME;

let nbOk = 0;
function verifier(nom, f) {
  try { f(); nbOk++; console.log('ok  ' + nom); } catch (e) {
    console.error('KO  ' + nom); console.error(e); process.exit(1);
  }
}

const NEUTRE = { gaz: 0, frein: 0, volant: 0, derive: false, haut: false, bas: false, boite: 'auto', aide: 0 };
const circuit = () => B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
const EJECTION = Object.freeze({ ia: true, joueur: true });

// Une course passée au vert, deux voitures, avec l'interrupteur d'éjection passé directement.
function courseJetable(o = {}) {
  const c = circuit();
  const co = B.course.creer(c, Object.assign({ mode: 'course', graine: 77, rivaux: 1, difficulte: 0, placeJoueur: 1, tours: 3, ejection: EJECTION }, o));
  let t = 0;
  while (!co.feux.vert && t < 20) { B.course.pas(co, NEUTRE, co.dt); t += co.dt; }
  assert.ok(co.feux.vert, 'le vert arrive');
  return { c, co };
}

// Choc réel au rail : la caisse est posée en travers (cap à 90°), près du rail, à `vit` m/s. Elle
// l'aborde au pas suivant ; la force normale est `vit` moins la traînée de quelques mètres d'herbe.
// À 38 m/s : casse franche (≥ 30) et explosion (≥ 36). À 31 m/s : casse et feu, pas d'explosion.
function versLeRail(c, v, vit, s = 1000) {
  const lim = B.conduite.limiteCote(c, s, 1);
  Object.assign(v.etat, { s, d: lim - 2.7, v: vit, psi: Math.PI / 2, beta: 0, omega: 0 });
}

// Joue `secondes` pas en ramassant les événements et les horodatages demandés.
function jouer(co, c, secondes, ids) {
  const sorties = { explosion: new Map(), abandon: new Map(), casse: new Map(), retour: new Map() };
  const evs = [];
  const n = Math.round(secondes / co.dt);
  for (let k = 0; k < n; k++) {
    const ev = B.course.pas(co, NEUTRE, co.dt, evs);
    for (const x of ev) {
      const cle = ids.has(x.id) ? x.id : null;
      if (cle === null) continue;
      for (const type of ['explosion', 'abandon', 'casse', 'retour'])
        if (x.type === type && !sorties[type].has(cle)) sorties[type].set(cle, co.horloge);
    }
  }
  return sorties;
}

verifier('36 m/s : abandon, explosion, épave — aucun replacer après 2 s, arrêt tenue à moins de 3 m', () => {
  const { c, co } = courseJetable();
  const v = co.voitures[1];                       // rival : « rivaux toujours fatals »
  versLeRail(c, v, 38);
  const ids = new Set([v.id]);
  const s = jouer(co, c, 4, ids);                 // 4 s : 2 s sans replacer, puis arrêt et dérive
  assert.ok(s.explosion.has(v.id), 'événement explosion au choc de 38 m/s');
  assert.ok(s.abandon.has(v.id), "événement { type: 'abandon', cause: 'explosion' }");
  assert.equal(v.abandon, true, 'abandon marqué');
  assert.equal(v.causeAbandon, 'explosion', 'cause consignée');
  assert.equal(v.tAbandon, s.explosion.get(v.id), 'tAbandon écrit à l’horloge de la course');
  assert.ok(v.etat.epave && v.etat.epave.t0 === s.explosion.get(v.id), "état d'épave etat.epave = { t0 }");
  assert.equal(v.etat.repositionnements, 0, 'aucun replacement en 4 s');
  assert.equal(s.retour.has(v.id), false, 'aucun événement retour');
  assert.equal(v.etat.recuperation, null, 'aucun minuteur de remise en piste');
  // l'épave est arrêtée : son point d'arrêt tient, à moins de 3 m
  let arret = null;
  for (let k = 0; k < 240 && arret === null; k++) {
    B.course.pas(co, NEUTRE, co.dt);
    if (Math.abs(v.etat.v) < .05) arret = { s: v.etat.s, d: v.etat.d };
  }
  assert.ok(arret, "l'épave s'arrête");
  for (let k = 0; k < 120; k++) B.course.pas(co, NEUTRE, co.dt);
  const derive = Math.hypot(B.circuit.ecart(c, arret.s, v.etat.s), v.etat.d - arret.d);
  assert.ok(derive < 3, "l'épave reste à moins de 3 m de son point d'arrêt (" + derive.toFixed(3) + ' m)');
  // le retour manuel est refusé pour l'épave (contrat : elle ne passe jamais par replacer)
  const sAvant = v.etat.s, dAvant = v.etat.d;
  const refuses = B.course.replacer(co, v);
  assert.equal(refuses.length, 0, 'replacer manuel refusé pour l’épave');
  assert.equal(v.etat.s, sAvant); assert.equal(v.etat.d, dAvant);
  assert.equal(v.etat.repositionnements, 0, 'toujours aucun replacement');
  // elle fume encore et n'est jamais réparée
  assert.ok(v.etat.feu > 0, "l'épave fume encore (feu moteur)");
  assert.ok(v.degats.casse, "la casse reste : jamais réparée");
});

verifier('31 m/s : feu sans explosion — remise en piste ordinaire inchangée, en moins d’une seconde', () => {
  const { c, co } = courseJetable();
  const v = co.voitures[1];
  versLeRail(c, v, 31);
  const ids = new Set([v.id]);
  const s = jouer(co, c, 4, ids);
  assert.ok(s.casse.has(v.id), 'à 31 m/s la caisse casse quand même (seuil 30 m/s)');
  assert.equal(s.explosion.has(v.id), false, "pas d'explosion sous 36 m/s");
  assert.equal(s.abandon.has(v.id), false, "pas d'abandon sous 36 m/s");
  assert.equal(v.abandon, false);
  assert.equal(v.etat.epave, undefined, "pas d'état d'épave");
  assert.ok(v.etat.feu > 0, 'le moteur prend feu (seuil 30 m/s)');
  assert.ok(s.retour.has(v.id), 'retour en piste ordinaire');
  const duree = s.retour.get(v.id) - s.casse.get(v.id);
  assert.ok(duree < 1, 'remise en piste en moins d’une seconde (' + duree.toFixed(3) + ' s)');
  assert.ok(v.etat.repositionnements >= 1, 'replacement ordinaire');
});

verifier('chrono inchangé : choc fatal sans éjection, remise en piste ordinaire', () => {
  const c = circuit();
  const co = B.course.creer(c, { mode: 'chrono', graine: 77, rivaux: 0, ejection: EJECTION });
  assert.equal(co.drapeaux, null, 'le chrono n’a pas de drapeaux');
  const v = co.joueur;
  versLeRail(c, v, 38);
  const ids = new Set([v.id]);
  const s = jouer(co, c, 4, ids);
  assert.equal(v.abandon, false, 'aucun abandon en chrono');
  assert.equal(v.etat.epave, undefined);
  assert.equal(s.abandon.has(v.id), false);
  assert.ok(s.retour.has(v.id), 'la remise en piste ordinaire tient');
  assert.ok(s.retour.get(v.id) - s.casse.get(v.id) < 1, 'en moins d’une seconde');
});

verifier('Route sans fin inchangée : choc fatal sans éjection, son modèle d’épave gardé', () => {
  const c = circuit();
  const co = B.course.creer(c, { mode: 'sans-fin', graine: 77, checkpoints: [{ s: 500 }], ejection: EJECTION });
  let t = 0;
  while (!co.feux.vert && t < 20) { B.course.pas(co, NEUTRE, co.dt); t += co.dt; }
  const v = co.joueur;
  versLeRail(c, v, 38);
  const ids = new Set([v.id]);
  const s = jouer(co, c, 4, ids);
  assert.equal(v.abandon, false, 'aucun abandon fatal en Route sans fin');
  assert.equal(v.etat.epave, undefined);
  assert.equal(s.abandon.has(v.id), false);
  assert.ok(s.retour.has(v.id), 'la remise en piste ordinaire tient');
});

verifier('course en ligne avec voiture distante : comportement actuel conservé', () => {
  const c = circuit();
  const co = B.course.creer(c, {
    mode: 'course', graine: 77, rivaux: 1, tours: 3, ejection: EJECTION,
    humains: { noms: ['Hôte', 'Invité'], locaux: [0], hote: true, enLigne: true }
  });
  assert.equal(co.voitures[1].distant, true, 'la seconde voiture humaine est distante');
  let t = 0;
  while (!co.feux.vert && t < 20) { B.course.pas(co, NEUTRE, co.dt); t += co.dt; }
  const v = co.voitures[0];
  versLeRail(c, v, 38);
  const ids = new Set([v.id]);
  const s = jouer(co, c, 4, ids);
  assert.equal(v.abandon, false, 'dès qu’une voiture est distante, pas d’éjection');
  assert.equal(v.etat.epave, undefined);
  assert.ok(s.retour.has(v.id), 'la remise en piste ordinaire tient');
});

verifier('joueur arcade (ejection.joueur false) : remise en piste ; rivaux toujours fatals', () => {
  const { c, co } = courseJetable({ ejection: { ia: true, joueur: false } });
  const j = co.joueur, r = co.voitures[1];
  versLeRail(c, j, 38);
  let ids = new Set([j.id]);
  let s = jouer(co, c, 3, ids);
  assert.equal(j.abandon, false, 'au niveau arcade le joueur garde la remise en piste');
  assert.equal(j.etat.epave, undefined);
  assert.ok(s.retour.has(j.id), 'retour du joueur');
  assert.ok(s.retour.get(j.id) - s.casse.get(j.id) < 1, 'remise en piste en moins d’une seconde');
  // même choc, même course : le rival, lui, est fatal
  versLeRail(c, r, 38);
  ids = new Set([r.id]);
  s = jouer(co, c, 3, ids);
  assert.equal(r.abandon, true, 'rival toujours fatal');
  assert.equal(r.causeAbandon, 'explosion');
  assert.ok(r.etat.epave && r.etat.epave.t0 > 0, 'état d’épave du rival');
  assert.equal(r.etat.repositionnements, 0, 'le rival ne repasse jamais par replacer');
});

verifier('tAbandon écrit, abandon classé en dernier, 0 point au championnat', () => {
  const { c, co } = courseJetable();
  const v = co.voitures[1];
  versLeRail(c, v, 38);
  const ids = new Set([v.id]);
  const s = jouer(co, c, 3, ids);
  assert.equal(v.tAbandon, s.explosion.get(v.id), 'tAbandon écrit');
  assert.ok(v.tAbandon > 0, 'tAbandon est une heure de course');
  assert.equal(co.classement[co.classement.length - 1], v.id, "l'abandon est classé en dernier");
  const coupe = B.championnat.creer('integral', [{ id: 'a' }, { id: 'b' }],
    { pilotes: co.voitures.map(x => ({ id: x.id, nom: x.nom, joueur: x.joueur })) });
  const ordre = co.classement.map(id => co.voitures[id]);
  B.championnat.enregistrerCourse(coupe, ordre.map(x => ({
    id: x.id, nom: x.nom, couleur: x.couleur, joueur: x.joueur, abandon: x.abandon, meilleurTour: x.meilleur
  })), null);
  const res = coupe.manches[0].resultats;
  const perdant = res.find(r => r.id === v.id);
  assert.equal(perdant.rang, res.length, 'dernier au championnat');
  assert.equal(perdant.points, 0, "0 point pour l'abandon par explosion");
  const gagne = res[0];
  assert.ok(gagne.points > 0, 'les autres marquent leurs points');
});

verifier('drapeaux X3 : l’épave compte sur la chaussée, les commissaires la dégagent, puis le vert', () => {
  const { c, co } = courseJetable();
  const v = co.voitures[0], autre = co.voitures[1];
  const t0 = co.horloge;
  // même contrat que le choc fatal de 38 m/s : abandon, tAbandon, cause, épave, casse, feu, arrêt
  v.abandon = true; v.tAbandon = t0; v.causeAbandon = 'explosion';
  v.etat.epave = { t0, poussee: 0 };
  v.etat.degats.casse = true;
  v.etat.feu = 1;                                  // l'épave fume encore
  v.etat.v = 0; v.etat.d = 2;                      // arrêtée sur la chaussée
  // l'autre voiture est figée loin de l'épave : ni contact, ni danger de sa part
  const sAutre = v.etat.s + 600;
  const figer = () => Object.assign(autre.etat, { s: sAutre, d: 0, v: 0, psi: 0, beta: 0, omega: 0 });
  figer();
  const demi = c.largeur / 2;
  const evs = [], drapeauxVus = [];
  let vertAvantDegasement = false, degage = false, pasMax = 0, dPrecedent = v.etat.d;
  for (let k = 0; k < 120 * 40; k++) {
    B.course.pas(co, NEUTRE, co.dt, evs);
    figer();
    for (const x of evs) if (x.type === 'drapeau') drapeauxVus.push(x.etat);
    const d = v.etat.d;
    if (co.horloge - t0 >= B.course.DEGAGEMENT.delai) pasMax = Math.max(pasMax, Math.abs(d - dPrecedent));
    dPrecedent = d;
    if (Math.abs(d) >= demi + 1) degage = true;
    if (co.drapeaux.etat === 'vert') { if (!degage) vertAvantDegasement = true; else break; }
  }
  assert.ok(drapeauxVus.includes('jaune'), "l'épave sur la chaussée lève le jaune");
  assert.equal(vertAvantDegasement, false, 'pas de vert tant que l’épave occupe la chaussée');
  assert.ok(co.horloge - t0 >= B.course.DEGAGEMENT.delai, 'dégagement après 25 s');
  assert.ok(degage, "l'épave est poussée hors de la chaussée (|d| ≥ largeur/2 + 1)");
  assert.ok(Math.abs(v.etat.d) <= demi + B.course.DEGAGEMENT.portee + .05,
    "bornée à largeur/2 + 4 m (|d| = " + Math.abs(v.etat.d).toFixed(2) + ')');
  assert.ok(pasMax <= B.course.DEGAGEMENT.vitesse * co.dt + 1e-9,
    'glissement lent : au plus 1,5 m/s (' + (pasMax / co.dt).toFixed(2) + ' m/s)');
  assert.equal(v.etat.epave.poussee, 0, 'poussée terminée');
  assert.ok(drapeauxVus.includes('vert'), 'drapeaux retombés après le dégagement');
  assert.ok(v.etat.feu > 0, "l'épave fume encore après le dégagement");
  assert.equal(v.etat.repositionnements, 0, "l'épave n'est jamais réparée ni replacee");
});

console.log('---');
console.log(nbOk + ' vérifications X3 éjection en piste réussies');