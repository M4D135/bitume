// Sonde p63 — adhérence directe sur grêlons : ce que la couverture granulaire ajoute par-dessus
// le lien « eau » existante (fonte → mouille, lot M2/grele-suite) et par-dessus le seul comportement
// p62 (la grêle ne mouillait pas la chaussée directement). Cinq variantes de freinage, deux de
// virage, deux de séance :
//   sec               : aucune grêle, route sèche (référence) ;
//   orage-sans (p62)  : orage qui fond, liaison NON posée — la grêle se contente de mouiller ;
//   orage-avec  (p63) : même orage, liaison posée — eau granulaire en plus de la pluie ;
//   tapis-secs-sans (p62) : tapis de grêle gelé, route sèche, liaison NON posée — en p62 la grêle
//                           au sol sur du sec ne coûtait rien ;
//   tapis-secs-avec (p63) : même tapis, liaison posée — l'écart sec↔avec ISOLE l'effet direct.
// Le tapis est gelé pour les freinages : les variantes roulent sur le MÊME dépôt. Le virage et la
// séance roulante suivent un orage mobile (le tapis naît autour de la voiture qui avance, comme
// en séance réelle) : la trajectoire et le tapis coévoluent, c'est le couplage réel.
// Tout en temps simulé (pas 1/120 s, mulberry32 à graine) : mesures reproductibles sous charge.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const RACINE = new URL('../../../../../src/', import.meta.url).pathname;
for (const f of ['circuit', 'chaussee', 'grele', 'conduite', 'degats', 'contacts', 'course'])
  require(RACINE + f + '.js');
const B = globalThis.BITUME, C = B.conduite, CH = B.chaussee, G = B.grele;
const DT = 1 / 120;
const c = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
const decorNu = {};                       // pas de sol hors route : dépôt seulement sur la chaussée
const meteoOrage = () => ({ grele: 1, pluie: .8, mouille: 0, ventX: 0, ventZ: 0 });
const meteoSec = () => ({ grele: 0, pluie: 0, mouille: 0, ventX: 0, ventZ: 0 });
const point = (s, d = 0) => B.circuit.point(c, s, d, 0);

// Orage stationnaire : la voiture reste au même point, le tapis se dépose autour qu'elle.
function orageStationnaire(duree, x, y, z) {
  const e = G.creer(c, decorNu), m = meteoOrage();
  for (let k = 0; k < Math.round(duree * 120); k++)
    G.avancer(e, { meteo: m, dt: DT, palier: 'ultra', x, y, z });
  return { e, m };
}
// Gel du tapis : seules les cellules comptent pour la lecture (couvertureGrele), pas la chute.
function gel(e) {
  const cellules = new Map();
  for (const [cle, cell] of e.cellules) cellules.set(cle, { ...cell });
  return { cellules };
}
function lix(variante, gelState, meteo) {
  CH.lierGrele(variante.endsWith('avec') && variante !== 'orage-sans' ? gelState : null);
  B.meteo = { actuel: meteo };
}
const delier = () => { CH.lierGrele(null); if (B.meteo) delete B.meteo.actuel; };

// Freinage 100–0 km/h sur la droite du départ (s = 100, courbure nulle) ; décélération max
// au cœur du dépôt et distance totale.
function freiner(variante) {
  const [x, y, z] = point(100);
  const { e, m } = orageStationnaire(30, x, y, z);
  const g = gel(e);
  const meteo = variante.startsWith('tapis-secs') ? meteoSec() : variante === 'sec' ? meteoSec() : m;
  lix(variante, g, meteo);
  const etat = C.creer(100, 0);
  Object.assign(etat, B.pneus.creerEtat('slicks', { seance: 11, voiture: 0 }));
  etat.v = 100 / 3.6; etat.rapport = 6;
  let distance = 0, decelMax = 0, couvertureDepart = 0;
  const cmd = { gaz: 0, frein: 1, volant: 0, aide: 0, guidage: 0, boite: 'auto' };
  for (let k = 0; k < 120 * 30 && etat.v > 0.5; k++) {
    if (k === 0) couvertureDepart = CH.lireGrele(c, etat.s, etat.d);
    const avant = etat.v;
    C.pas(etat, cmd, c, DT);
    distance += Math.abs(etat.v - avant);
    decelMax = Math.max(decelMax, (avant - etat.v) / DT / 9.81);
  }
  const sortie = { variante, couvertureDepart: +couvertureDepart.toFixed(4),
    distance: +distance.toFixed(2), decelMaxG: +decelMax.toFixed(3), usure: +etat.etatPneus[2].usure.toFixed(5) };
  delier();
  return sortie;
}

// Virage établi (R ≈ 83 m à s ≈ 2040) sous orage mobile : la chute suit la voiture, le tapis
// reste sous les roues. g latéral moyen des 3 dernières secondes et glisse max, p62 vs p63.
function virage(variante) {
  const etat = C.creer(1980, 0);
  Object.assign(etat, B.pneus.creerEtat('slicks', { seance: 11, voiture: 0 }));
  etat.v = 25; etat.rapport = 4;
  const e = G.creer(c, decorNu), m = meteoOrage();
  CH.lierGrele(variante === 'avec' ? e : null);
  B.meteo = { actuel: m };
  let gSomme = 0, n = 0, glisseMax = 0, couvertureSomme = 0, nCouv = 0;
  // Le virage de R ≈ 83 m tient sur ~100 m : la fenêtre de mesure est celle du virage (0,5 à 4 s).
  for (let k = 0; k < 120 * 6; k++) {
    const [x, y, z] = point(etat.s, etat.d);
    G.avancer(e, { meteo: m, dt: DT, palier: 'ultra', x, y, z });
    const kk = B.circuit.echantillon(c, etat.s).courbure;
    C.pas(etat, { gaz: etat.v < 24 ? .6 : 0, frein: 0, volant: C.volantPour(etat, kk), aide: 0, guidage: 0, boite: 'auto' }, c, DT);
    if (k >= 60 && k < 480) { gSomme += Math.abs(etat.alat) / 9.81; n++; }
    if (k % 10 === 0) { couvertureSomme += CH.lireGrele(c, etat.s, etat.d); nCouv++; glisseMax = Math.max(glisseMax, etat.glisse); }
  }
  const sortie = { variante, gLatéralMoyen: +(gSomme / n).toFixed(3), glisseMax: +glisseMax.toFixed(3),
    couvertureMoyenne: +(couvertureSomme / nCouv).toFixed(4), mouilleFinal: +m.mouille.toFixed(4) };
  delier();
  return sortie;
}

// Virage au cœur du dépôt : orage stationnaire 30 s au bord d'entrée du virage (tapis épais,
// route mouillée par la pluie de l'orage), la voiture l'aborde à 25 m/s — c'est là que la perte
// granulaire doit se lire en g latéral, à la limite d'adhérence : 120 km/h sur R ≈ 83 m demandent
// 1,33 g, au-delà de ce que la chaussée mouillée rend — la caisse est à la limite, la grêle se lit.
function virageTapis(variante) {
  const [x, y, z] = point(1990);
  const { e, m } = orageStationnaire(30, x, y, z);
  const g = gel(e);
  lix(variante, g, m);
  const etat = C.creer(1990, 0);
  Object.assign(etat, B.pneus.creerEtat('slicks', { seance: 11, voiture: 0 }));
  etat.v = 33; etat.rapport = 5;
  let gSomme = 0, n = 0, gMax = 0, glisseMax = 0, couverture = 0;
  for (let k = 0; k < 120 * 4; k++) {
    const kk = B.circuit.echantillon(c, etat.s).courbure;
    C.pas(etat, { gaz: 0, frein: 0, volant: C.volantPour(etat, kk), aide: 0, guidage: 0, boite: 'auto' }, c, DT);
    if (k === 0) couverture = CH.lireGrele(c, etat.s, etat.d);
    if (k < 360) { const g = Math.abs(etat.alat) / 9.81; gSomme += g; gMax = Math.max(gMax, g); n++; }
    glisseMax = Math.max(glisseMax, etat.glisse);
  }
  const sortie = { variante, couvertureDepart: +couverture.toFixed(4),
    gLatéralMax: +gMax.toFixed(3), gLatéralMoyen: +(gSomme / n).toFixed(3), glisseMax: +glisseMax.toFixed(3) };
  delier();
  return sortie;
}

// Séance roulante 60 s sous orage mobile : couverture réelle à vitesse de séance (mince, comme
// le constatait le rapport grele-suite) et abrasion de la grêle sur l'usure, avec vs sans liaison.
function seanceRoulante(avec) {
  const etat = C.creer(0, 0);
  Object.assign(etat, B.pneus.creerEtat('slicks', { seance: 11, voiture: 0 }));
  const e = G.creer(c, decorNu), m = meteoOrage();
  CH.lierGrele(avec ? e : null);
  B.meteo = { actuel: m };
  let couvertureSomme = 0, nCouv = 0, glisseMax = 0;
  for (let k = 0; k < 120 * 60; k++) {
    const [x, y, z] = point(etat.s, etat.d);
    G.avancer(e, { meteo: m, dt: DT, palier: 'ultra', x, y, z });
    const kk = B.circuit.echantillon(c, etat.s).courbure;
    C.pas(etat, { gaz: etat.v < 25 ? .7 : etat.v < 27 ? .2 : 0, frein: 0, volant: C.volantPour(etat, kk), aide: 0, guidage: 0, boite: 'auto' }, c, DT);
    if (k % 10 === 0) { couvertureSomme += CH.lireGrele(c, etat.s, etat.d); nCouv++; }
    glisseMax = Math.max(glisseMax, etat.glisse);
  }
  const sortie = { avec, couvertureMoyenne: +(couvertureSomme / nCouv).toFixed(4),
    mouilleFinal: +m.mouille.toFixed(4), glisseMax: +glisseMax.toFixed(3),
    usureMoyenne: +(etat.etatPneus.reduce((s, r) => s + r.usure, 0) / 4).toFixed(5) };
  delier();
  return sortie;
}

const resultat = {
  date: '2026-12-09', lot: 'physique-p63', sonde: 'adhérence grêle',
  gradients: { GRELE_PENTE: C.GRELE_PENTE, greleUsure: C.PARAMS.greleUsure, SEUIL_COVERTURE: CH.SEUIL_COVERTURE },
  freinage100: ['sec', 'orage-sans', 'orage-avec', 'tapis-secs-sans', 'tapis-secs-avec'].map(freiner),
  virageR83: ['sans', 'avec'].map(virage),
  virageTapis: ['sans', 'avec'].map(virageTapis),
  seanceRoulante: [seanceRoulante(false), seanceRoulante(true)]
};
// Déterminisme : le freinage « tapis-secs-avec » rejoué doit donner les mêmes nombres.
const rejoue = freiner('tapis-secs-avec');
resultat.determinisme = { identique: JSON.stringify(rejoue) === JSON.stringify(resultat.freinage100[4]), rejoue };
writeFileSync(new URL('./resultats-grele.json', import.meta.url), JSON.stringify(resultat, null, 1) + '\n');
console.log(JSON.stringify(resultat, null, 1));