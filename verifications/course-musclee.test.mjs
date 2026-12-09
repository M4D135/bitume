// Lot D1 (David, 29/11 : « le coté arcade du jeu avec conduite musclee ») : la combativité de la course rend les rivaux
// combatifs (src/course.js, MUSCLE). À 0, rien ne change ; à 1, un rival agressif vise plus près de celui qu'il
// attaque et fait parfois une faute de freinage, tirée de la graine, bornée et reproductible ; src/jeu.js la tire du
// niveau des rivaux.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root = process.env.BITUME_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const req = createRequire(import.meta.url);
for (const f of ['circuit', 'conduite', 'degats', 'contacts', 'obstacles', 'course']) req(path.join(root, 'src', f + '.js'));
const B = globalThis.BITUME, DT = 1 / 120;
const NEUTRE = { gaz: 0, frein: 0, volant: 0, derive: false, boite: 'auto', aide: 0, guidage: 0 };
let nbOk = 0;
function verifier(nom, f) {
  try { f(); nbOk++; console.log('ok  ' + nom); } catch (e) { console.error('KO  ' + nom); console.error(e); process.exit(1); }
}

const circuit = B.circuit.creer(31, { theme: 'foret', longueur: 4200 });
function course(o = {}) {
  // Lot p64 (piste vivante) : chaque course conduit sa propre chaussée — comme dans le jeu, une
  // séance une chaussée, et la chaussée vit des dépôts. Tracé jumeau (même graine, même relief) :
  // mêmes fautes, mêmes états. Aucune assertion n'est relâchée.
  const co = B.course.creer(o.circuit || B.circuit.creer(31, { theme: 'foret', longueur: 4200 }),
    { rivaux: o.rivaux ?? 6, graine: o.graine ?? 31, tours: 5, difficulte: 2, combativite: o.combativite });
  co.phase = 'course'; co.feux.vert = true; co.temps = 30;
  for (const v of co.voitures) { v.etat.recuperation = null; v.etat.accident = null; v.etat.reparation = null; }
  return co;
}
function placer(co, id, s, d, v) {
  const e = co.voitures[id].etat;
  Object.assign(e, { s, d, v, psi: 0, beta: 0, omega: 0, tangage: 0, roulis: 0, bond: 0, saut: null });
  e.recuperation = null; e.accident = null; e.reparation = null; e.immunite = 0;
  if (e.degats) B.degats.reparer(e.degats);
  return e;
}

verifier('la combativité vaut 0 par défaut et reste entre 0 et 1', () => {
  assert.equal(course().combativite, 0);
  assert.equal(course({ combativite: .6 }).combativite, .6);
  assert.equal(course({ combativite: 3 }).combativite, 1);
  assert.equal(course({ combativite: -1 }).combativite, 0);
  assert.equal(course({ combativite: 'beaucoup' }).combativite, 0);
  assert.ok(Object.isFrozen(B.course.MUSCLE), 'les réglages de la course musclée sont figés');
});

verifier('src/jeu.js tire la combativité du niveau des rivaux (faciles 0, normaux 0,6, coriaces 1)', () => {
  const jeu = fs.readFileSync(path.join(root, 'src', 'jeu.js'), 'utf8');
  assert.match(jeu, /const COMBATIVITE = Object\.freeze\(\[0, \.6, 1\]\);/);
  assert.match(jeu, /combativite: COMBATIVITE\[enl \? enl\.difficulte : auto \? 2 : reglages\.difficulte\]/);
});

// Course complète : chaque pas, les fautes en cours sont relevées (voiture, excès).
function rouler(co, secondes) {
  const fautes = [];
  for (let k = 0, n = Math.round(secondes / DT); k < n; k++) {
    B.course.pas(co, NEUTRE, DT);
    for (const v of co.voitures) if (v.ia && v.ia.fauteFin > v.ia.t) fautes.push([v.id, v.ia.fauteExces]);
  }
  return fautes;
}
function caracteres(co, agressivite, regularite) {
  for (const v of co.voitures) if (!v.joueur) { v.ia.agressivite = agressivite; v.ia.regularite = regularite; }
  return co;
}

verifier('à 0, aucune faute ni état de course musclée', () => {
  const co = caracteres(course(), 1, .6);
  assert.equal(rouler(co, 60).length, 0);
  for (const v of co.voitures) if (v.ia) for (const cle of ['fautes', 'fauteFin', 'freineVirage']) assert.equal(v.ia[cle], undefined, cle + ' posé à 0');
});

const fautesDe = co => co.voitures.map(v => (v.ia && v.ia.fautes) || 0);
verifier('combatifs, ils font des fautes de freinage bornées et reproductibles', () => {
  const a = caracteres(course({ combativite: 1, rivaux: 11 }), 1, .6), b = caracteres(course({ combativite: 1, rivaux: 11 }), 1, .6);
  const fa = rouler(a, 150), fb = rouler(b, 150);
  const total = fautesDe(a).reduce((s, x) => s + x, 0);
  assert.ok(total >= 2, 'trop peu de fautes en 150 s : ' + total);
  assert.ok(total <= 60, 'trop de fautes en 150 s : ' + total);
  const M = B.course.MUSCLE, bas = 1 + M.exces * .6 - 1e-9, haut = 1 + M.exces * 1.4 + 1e-9;
  for (const [, x] of fa) assert.ok(x >= bas && x <= haut, 'excès hors bornes : ' + x);
  assert.deepEqual(fautesDe(a), fautesDe(b), 'mêmes fautes à graine égale');
  assert.deepEqual(fa, fb, 'mêmes excès, aux mêmes pas');
  assert.equal(fautesDe(a)[a.joueur.id], 0, 'la voiture du joueur ne fait pas de faute imposée');
});

verifier('un rival paisible (agressivité 0,25) reste propre même dans une course combative', () => {
  const co = caracteres(course({ combativite: 1, rivaux: 11 }), .25, .6);
  assert.equal(rouler(co, 90).length, 0);
});

verifier('combatif, il vise plus près de la voiture qu’il attaque', () => {
  const vise = combativite => {
    const co = course({ combativite, graine: 22 }), attaquant = co.voitures[4], cible = co.voitures[3];
    attaquant.ia.agressivite = 1;
    placer(co, 3, 1000, 0, 33); placer(co, 4, 976, 0, 42);
    placer(co, 0, 2600, 0, 60);
    for (const v of co.voitures) if (![0, 3, 4].includes(v.id)) placer(co, v.id, 300 + v.id * 7, 0, 30);
    for (let k = 0; k < 1200; k++) {
      B.course.pas(co, NEUTRE, DT);
      if (attaquant.ia.cible === cible.id && attaquant.ia.attaque) return { k, cote: attaquant.ia.cote, decal: attaquant.ia.decalVise };
    }
    assert.fail('aucune attaque à combativité ' + combativite);
  };
  const calme = vise(0), musclé = vise(1);
  assert.equal(musclé.k, calme.k, 'l’attaque part au même pas');
  assert.equal(musclé.cote, calme.cote, 'du même côté');
  assert.ok(Math.abs((calme.decal - musclé.decal) * calme.cote - B.course.MUSCLE.attaque) < 1e-9,
    'écart de visée ' + (calme.decal - musclé.decal) * calme.cote);
});

console.log(nbOk + ' vérifications passées');
