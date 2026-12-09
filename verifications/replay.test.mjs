// « Revoir » (lot L7 du 9 décembre 2026) : anneau borné, relecture déterministe par état, ralenti,
// retour arrière, télémétrie. La course étant déterministe au pas fixe, le même enregistrement donne
// toujours la même relecture — c'est la preuve demandée, ici sans navigateur.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const ici = path.dirname(fileURLToPath(import.meta.url));
const charger = f => createRequire(import.meta.url)(path.join(ici, '..', 'src', f));
charger('circuit.js');
charger('replay.js');
const B = globalThis.BITUME;
const DT = 1 / 120;
const L = 4200;

let nbOk = 0;
function verifier(nom, f) {
  try { f(); nbOk++; console.log('ok  ' + nom); }
  catch (e) { console.error('KO  ' + nom); console.error(e); process.exit(1); }
}

// course factice : trois voitures, états tenus à la main, horloge au pas fixe
function courseFactice(nb = 3) {
  return {
    horloge: 0, temps: 0, termine: false,
    voitures: Array.from({ length: nb }, (_, k) => ({
      id: k, position: k + 1, progression: 100 + k, tours: 0, roule: 0, fini: false, abandon: false,
      etat: { s: 100 + k, d: 0, v: 10 + k, psi: 0, beta: 0, rapport: 4, frein: 0, gaz: 1, braquage: 0 }
    })),
    c: { longueur: L }
  };
}
// avance la course factice d'un pas et l'enregistre (un instantané tous les 4 pas, comme dans le jeu)
function pasFactice(co, anneau, k) {
  co.horloge = (k + 1) * DT; co.temps = co.horloge;
  for (const v of co.voitures) {
    const e = v.etat;
    e.s = (e.s + e.v * DT) % L;
    v.roule += e.v * DT;
    v.progression = e.s;
  }
  if (co.voitures[2]) co.voitures[2].etat.frein = k % 120 < 60 ? 1 : 0;
  B.replay.enregistrer(anneau, co);
}
const circuitFactice = () => ({ longueur: L });

verifier('l’anneau est borné : capacité fixe, l’ancien instantané écrasé, mémoire constante', () => {
  const anneau = B.replay.creer({ nb: 3, pas: 4, duree: 2 });
  assert.equal(anneau.capacite, Math.round(2 / (4 * DT)), 'capacité = durée / période');
  const octets = anneau.donnees.byteLength;
  const co = courseFactice();
  let dernier = 0;
  for (let k = 0; k < 300; k++) {
    pasFactice(co, anneau, k);
    if (k % 4 === 0) dernier = co.horloge;
    assert.equal(anneau.donnees.byteLength, octets, 'la mémoire ne grandit jamais');
  }
  assert.equal(anneau.n, 75, 'un instantané tous les 4 pas : 300/4');
  assert.equal(B.replay.fin(anneau), dernier, 'la fin est le dernier instantané écrit');
  assert.ok(B.replay.debut(anneau) > dernier - 2.5, 'le début a avancé : les anciens instantanés sont écrasés');
  assert.ok(B.replay.debut(anneau) >= dernier - anneau.capacite * 4 * DT - 1e-6, 'l’anneau ne déborde pas sa durée');
});

verifier('même enregistrement : même relecture, bit à bit', () => {
  const produire = () => {
    const anneau = B.replay.creer({ nb: 3, pas: 4, duree: 10 });
    const co = courseFactice();
    for (let k = 0; k < 600; k++) pasFactice(co, anneau, k);
    return anneau;
  };
  const un = produire(), deux = produire();
  assert.equal(un.n, deux.n);
  assert.deepEqual(Array.from(un.donnees), Array.from(deux.donnees), 'les instantanés sont identiques');
  const relire = anneau => {
    const R = B.replay.ouvrir(anneau, { retour: 4, vitesse: 0 });
    const ech = [];
    for (let i = 0; i <= 40; i++) {
      B.replay.avance(R, i * .1);
      for (let k = 0; k < 3; k++) ech.push(Object.assign({}, B.replay.voiture(R, k, circuitFactice())));
    }
    return ech;
  };
  assert.deepEqual(relire(un), relire(deux), 'deux relectures du même anneau, même échantillonnage');
});

verifier('ralenti et retour arrière : l’horloge avance fractionnée, bornée aux deux extrémités', () => {
  const anneau = B.replay.creer({ nb: 2, pas: 4, duree: 10 });
  const co = courseFactice(2);
  for (let k = 0; k < 600; k++) pasFactice(co, anneau, k);
  const R = B.replay.ouvrir(anneau, { retour: 5, vitesse: .25 });
  const t0 = R.t;
  for (let k = 0; k < 120; k++) B.replay.avance(R, DT * .25);
  assert.ok(Math.abs(R.t - t0 - 120 * DT * .25) < 1e-9, 'ralenti : un quart du pas par pas');
  B.replay.avance(R, -1000);
  assert.equal(R.t, B.replay.debut(anneau), 'le retour arrière s’arrête au début de l’anneau');
  B.replay.avance(R, 10000);
  assert.equal(R.t, B.replay.fin(anneau), 'l’avance s’arrête à la fin de l’anneau');
  assert.equal(B.replay.ouvrir(B.replay.creer({ nb: 2 }), {}), null, 'un anneau vide ne s’ouvre pas');
});

verifier('interpolation : s traverse la ligne sans saut, les discrètes tiennent leur instantané', () => {
  // circuit factice cohérent avec le bouclage de la course factice (même longueur) : ecart y mesure le
  // plus court chemin sur ce cercle-là
  const c = circuitFactice();
  const anneau = B.replay.creer({ nb: 1, pas: 4, duree: 10 });
  const co = courseFactice(1);
  const v = co.voitures[0];
  v.etat.v = 30; v.etat.s = L - .5;
  for (let k = 0; k < 60; k++) {
    if (k === 52) { v.etat.rapport = 6; v.position = 2; v.tours = 1; }
    pasFactice(co, anneau, k);
  }
  const R = B.replay.ouvrir(anneau, { retour: 1, vitesse: 0 });
  assert.ok(R, 'la relecture s’ouvre');
  // échantillonnage serré sur toute la relecture : aucun saut de presque L entre deux instants proches
  let avant = null, sautMax = 0;
  const t0 = B.replay.debut(anneau), t1 = B.replay.fin(anneau);
  for (let i = 0; i <= 200; i++) {
    B.replay.avance(R, (t0 + i * (t1 - t0) / 200) - R.t);
    const s = B.replay.voiture(R, 0, c).s;
    if (avant != null) sautMax = Math.max(sautMax, Math.min(Math.abs(s - avant), L - Math.abs(s - avant)));
    avant = s;
  }
  assert.ok(sautMax < 1, 'pas de saut de ligne dans l’interpolation, saut max = ' + sautMax.toFixed(3));
  // à la fin, les valeurs discrètes (rapport, place, tours) viennent de l’instantané gauche de la paire
  B.replay.avance(R, t1 - R.t);
  const p = B.replay.voiture(R, 0, c);
  assert.equal(p.rapport, 6); assert.equal(p.position, 2); assert.equal(p.tours, 1);
});

verifier('télémétrie : vitesse en km/h, cap dans [0, 360), g longitudinal nul à allure constante', () => {
  const c = B.circuit.creer(11, { theme: 'foret', longueur: L });
  const anneau = B.replay.creer({ nb: 1, pas: 4, duree: 10 });
  const co = courseFactice(1);
  const v = co.voitures[0];
  v.etat.v = 50; v.etat.psi = .1;
  for (let k = 0; k < 300; k++) pasFactice(co, anneau, k);
  const R = B.replay.ouvrir(anneau, { retour: 3, vitesse: 0 });
  B.replay.avance(R, B.replay.fin(anneau) - R.t);
  const tel = B.replay.telemetrie(R, c, 0);
  assert.ok(Math.abs(tel.vitesse - 180) < 1, 'vitesse en km/h : ' + tel.vitesse);
  assert.ok(tel.cap >= 0 && tel.cap < 360, 'cap dans [0, 360) : ' + tel.cap);
  assert.ok(Math.abs(tel.gLong) < .05, 'g longitudinal nul à allure constante : ' + tel.gLong);
  assert.ok(Number.isFinite(tel.gLat), 'g latéral fini : ' + tel.gLat);
  assert.equal(tel.rapport, 4);
});

verifier('classement : les places enregistrées rangent les identifiants', () => {
  const anneau = B.replay.creer({ nb: 3, pas: 4, duree: 10 });
  const co = courseFactice(3);
  for (let k = 0; k < 200; k++) {
    if (k === 192) { co.voitures[0].position = 3; co.voitures[1].position = 1; co.voitures[2].position = 2; }
    pasFactice(co, anneau, k);
  }
  const R = B.replay.ouvrir(anneau, { retour: .5, vitesse: 0 });
  B.replay.avance(R, B.replay.fin(anneau) - R.t);
  assert.deepEqual(Array.from(B.replay.classement(R, co)), [1, 2, 0], 'rangés par place enregistrée');
});

verifier('course réelle : l’anneau se remplit depuis B.course.pas et se relit sans un NaN', () => {
  charger('conduite.js');
  charger('course.js');
  const c = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
  const course = B.course.creer(c, { mode: 'course', graine: 42, placeJoueur: 8 });
  const anneau = B.replay.creer({ nb: course.voitures.length });
  const cmd = { gaz: 0, frein: 0, volant: 0, derive: false, haut: false, bas: false, boite: 'auto', aide: 0 };
  let t = 0;
  while (t < 9) { B.course.pas(course, cmd, DT); B.replay.enregistrer(anneau, course); t += DT; }
  assert.ok(anneau.n > 50, 'des instantanés pendant grille, feux et départ');
  const R = B.replay.ouvrir(anneau, { retour: 2, vitesse: 0 });
  assert.ok(R, 'la relecture s’ouvre sur la course réelle');
  const vus = new Set();
  for (const t2 of [B.replay.debut(anneau), (B.replay.debut(anneau) + B.replay.fin(anneau)) / 2, B.replay.fin(anneau)]) {
    B.replay.avance(R, t2 - R.t);
    vus.clear();
    for (let k = 0; k < course.voitures.length; k++) {
      const p = B.replay.voiture(R, k, c);
      for (const cle of ['s', 'd', 'v', 'cap', 'rapport', 'frein', 'gaz', 'position', 'progression', 'tours', 'roule', 'braquage'])
        assert.ok(Number.isFinite(p[cle]), 'champ ' + cle + ' fini pour la voiture ' + k + ' à t=' + t2.toFixed(2));
      assert.ok(p.s >= 0 && p.s < c.longueur, 's dans le circuit : ' + p.s);
      vus.add(p.position);
    }
    assert.equal(vus.size, course.voitures.length, 'douze places distinctes');
    const rang = B.replay.classement(R, course);
    assert.equal(rang.length, course.voitures.length);
    assert.equal(new Set(rang).size, course.voitures.length, 'classement : une fois chaque identifiant');
    const tel = B.replay.telemetrie(R, c, course.joueur.id);
    assert.ok(Number.isFinite(tel.vitesse) && Number.isFinite(tel.cap) && Number.isFinite(tel.gLat), 'télémétrie finie');
  }
});

verifier('les hooooks de src/jeu.js existent : enregistrement à chaque pas, anneau par séance, touche V', () => {
  const jeu = readFileSync(path.join(ici, '..', 'src', 'jeu.js'), 'utf8');
  assert.match(jeu, /if \(S\.replayAnneau\) B\.replay\.enregistrer\(S\.replayAnneau, co\);/, 'enregistrement dans pasSimulation');
  assert.match(jeu, /S\.replayAnneau = B\.replay\.creer\(\{ nb: course\.voitures\.length \}\)/, 'anneau créé par séance de course seule');
  assert.match(jeu, /if \(S\.replay\) \{ pasReplay\(S\); return; \}/, 'pasSimulation cède la main à la relecture');
  assert.match(jeu, /lettre === 'v' && enCourse\(\)/, 'la touche V ouvre la relecture');
  assert.match(jeu, /B\.realisateur\.tenir\(S\.replay\.real, co, null, null,/, 'les caméras TV passent par le réalisateur existant');
  assert.match(jeu, /function fermerReplay/, 'la sortie restitue la course');
});

console.log('---');
console.log(nbOk + ' tests passes');
process.exit(0);