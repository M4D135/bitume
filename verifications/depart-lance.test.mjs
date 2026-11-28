// Départ lancé de la Route sans fin (David, 28/11 : « depart lancé pour course illimité c sympa ») : les voitures
// roulent bridées à 100 km/h jusqu'à la ligne, trois feux comptent les trois dernières secondes, le vert tombe quand
// la tête franchit la ligne. Avant le vert, ni compte à rebours de la route, ni chrono, ni essence.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const req = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const m of ['circuit', 'route-sans-fin', 'chaussee', 'pneus', 'usure-pneus', 'conduite', 'degats', 'contacts', 'strategie-stands', 'course'])
  req(path.join(ROOT, 'src', m + '.js'));
const B = globalThis.BITUME, R = B.routeSansFin, L = B.course.LANCE;
let n = 0;
const verifier = (nom, f) => { f(); n++; console.log('ok ' + nom); };
const DT = 1 / 120;
const GAZ = { gaz: 1, frein: 0, volant: 0, derive: false };
const RIEN = { gaz: 0, frein: 0, volant: 0, derive: false };

function creerCourse(o = {}) {
  const c = B.circuit.creerDepuisTrace(R.creerTrace(0, 4, 4242), { topologie: 'ouvert' });
  B.circuit.preparerParcours(c);
  return B.course.creer(c, Object.assign({
    mode: 'sans-fin', rivaux: 0, graine: 7, checkpoints: [{ s: 1500 }, { s: 3000 }], departLance: true,
    humains: { noms: ['A', 'B'], locaux: [0, 1], hote: true, enLigne: false },
    sansFin: { temps: 20, bonus: 15 },
  }, o));
}
// avance jusqu'à ce que arret(co) soit vrai ou que le temps soit écoulé ; rend les événements datés
function rouler(co, cmds, secondes, arret = () => false) {
  const ev = [], sortie = [];
  for (let i = 0; i < Math.round(secondes / DT) && !arret(co); i++) {
    B.course.pas(co, cmds, DT, sortie);
    for (const e of sortie) ev.push(Object.assign({ h: co.horloge }, e));
  }
  return ev;
}
const kmh = v => v * 3.6;

verifier('la Route sans fin part lancée : bridée à 100 km/h, rien ne décompte avant la ligne', () => {
  const co = creerCourse(), A = co.voitures[0], B2 = co.voitures[1];
  assert.equal(co.phase, 'lance');
  const essence = A.etat.carburant;
  let vMax = 0;
  const ev = [], sortie = [];
  for (let i = 0; i < Math.round(6 / DT); i++) {
    B.course.pas(co, [GAZ, GAZ], DT, sortie); ev.push(...sortie);
    vMax = Math.max(vMax, A.etat.v, B2.etat.v);
  }
  assert.equal(co.phase, 'lance', 'le vert est tombé trop tôt');
  assert.ok(kmh(vMax) > 95, 'les voitures n’ont pas atteint le limiteur : ' + kmh(vMax).toFixed(1));
  assert.ok(kmh(vMax) < 101.5, 'le limiteur laisse passer ' + kmh(vMax).toFixed(1) + ' km/h');
  assert.equal(A.sansFin.restant, 20, 'le compte à rebours a tourné avant le vert');
  assert.equal(co.temps, 0, 'le chrono a tourné avant le vert');
  assert.equal(A.etat.carburant, essence, 'l’essence a baissé avant le vert');
  assert.equal(ev.filter(e => e.type === 'lance').length, 1, 'annonce du départ lancé');
  assert.equal(ev.find(e => e.type === 'lance').vitesse, L.vitesse);
});

verifier('trois feux à trois, deux et une seconde de la ligne, puis le vert à la ligne : la route décompte', () => {
  const co = creerCourse(), A = co.voitures[0];
  const ev = rouler(co, [GAZ, GAZ], 40, x => x.phase === 'course');
  assert.equal(co.phase, 'course');
  const feux = ev.filter(e => e.type === 'feu'), vert = ev.find(e => e.type === 'vert');
  assert.deepEqual(feux.map(e => e.compte), [3, 2, 1]);
  assert.ok(feux.every(e => e.lance) && vert.lance);
  // à 100 km/h tenus, une seconde entre deux feux, une seconde du dernier au vert
  const pas = [feux[1].h - feux[0].h, feux[2].h - feux[1].h, vert.h - feux[2].h];
  for (const p of pas) assert.ok(Math.abs(p - 1) < .15, 'cadence des feux : ' + pas.map(x => x.toFixed(2)));
  assert.ok(Math.max(...co.voitures.map(v => v.sansFin.sMax)) >= co.lance.ligne - 1e-9, 'vert avant la ligne');
  assert.equal(co.feux.allumes, 0);
  const restant = A.sansFin.restant;
  const apres = rouler(co, [GAZ, GAZ], 6);
  assert.ok(A.sansFin.restant < restant - 5, 'le compte à rebours ne part pas au vert');
  assert.ok(co.temps > 5.9, 'le chrono ne part pas au vert');
  assert.ok(kmh(A.etat.v) > 110, 'le limiteur reste après le vert : ' + kmh(A.etat.v).toFixed(1));
  assert.equal(apres.filter(e => e.type === 'feu' || e.type === 'vert').length, 0);
});

verifier('à l’arrêt, le vert attend : aucun feu, aucune seconde perdue', () => {
  const co = creerCourse();
  const ev = rouler(co, [RIEN, RIEN], 20);
  assert.equal(co.phase, 'lance');
  assert.equal(ev.filter(e => e.type === 'feu').length, 0);
  assert.equal(co.voitures[0].sansFin.restant, 20);
  assert.ok(co.lance.reste > L.ligne - 1);
});

verifier('la tête donne le vert : la voiture de derrière ne l’attend pas', () => {
  const co = creerCourse(), A = co.voitures[0], B2 = co.voitures[1];
  const tete = A.sansFin.sMax >= B2.sansFin.sMax ? A : B2;
  rouler(co, tete === A ? [GAZ, RIEN] : [RIEN, GAZ], 40, x => x.phase === 'course');
  assert.equal(co.phase, 'course');
  assert.ok((tete === A ? B2 : A).sansFin.sMax < co.lance.ligne - 100, 'l’autre voiture n’était pas restée derrière');
});

verifier('sans l’option, et en ligne, la Route sans fin garde la grille et les feux', () => {
  assert.equal(creerCourse({ departLance: undefined }).phase, 'grille');
  assert.equal(creerCourse({ humains: { noms: ['A', 'B'], locaux: [0], hote: true, enLigne: true } }).phase, 'grille');
  assert.equal(creerCourse({ mode: 'course', tours: 2 }).phase, 'grille', 'un circuit ne part pas lancé');
});

console.log(n + ' contrôles du départ lancé');
