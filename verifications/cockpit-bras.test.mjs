// Mission Spark SOLS-COCKPIT 10/12/2026 (partie B, cockpit) : les bras du pilote en vue cockpit.
// Contrats mesurés sur la vraie géométrie de src/voiture.js, pas au jugé :
//   - os longs humanoïmes : bras 33 cm, avant-bras 27 cm (les 27/29 précédaient étaient trop courts) ;
//   - avant-bras droit : les six points de la manche suivent le segment manchette (+1,7 cm dans son
//     axe) → coude articulé ; l'ancien tracé de Bézier en 6 tronçons pliait comme un élastique ;
//   - distance épaule–poignet sous 0,58 m sur tout le braquage (sinon avancer PILOTE_EPAULES) ;
//   - dégagements du levier et plis de manche conservés ;
//   - prise des mains : le poignet reste rigidement attaché à la jante sur tout le braquage.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const c = vm.createContext({ console });
vm.runInContext('globalThis.window=globalThis;', c);
for (const file of ['moteur/renderer.js', 'carene.js', 'main.js', 'world/ferro-human.js', 'pilote-anatomie.js',
  'ferro/vehicle-dynamics.js', 'pneus.js', 'usure-pneus.js', 'chaussee.js', 'conduite.js', 'cockpit-matieres.js', 'voiture.js'])
  vm.runInContext(fs.readFileSync(path.join(racine, 'src', file), 'utf8'), c, { filename: file });
const V = c.BITUME.voiture;
const model = V.modele({ couleur: [.82, .12, .08], combinaison: [.88, .84, .72], numero: 27 });

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// Distance d'un point au segment [a, b].
function versSegment(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l2 = dx * dx + dy * dy + dz * dz;
  let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy + (p[2] - a[2]) * dz) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy, p[2] - a[2] - t * dz);
}
function habite(ev) {
  V.cockpit(model, ev, [], ev.pilote);
  return model.objetsRendu.habitacle;
}
function etat(volant, extra) {
  return { volant, rapport: 3, rapportAvant: 3, passage: 1, regime: 3000, kmh: 0, ...extra };
}
function pose(volant, extra) {
  const pilote = etat(volant, extra);
  return { p: [0, 0, 0], cap: 0, tangage: 0, roulis: 0, braquage: volant * .12, roule: 0, v: 0, pilote };
}

test('os longs : bras 33 cm et avant-bras 27 cm exacts sur tout le braquage', () => {
  for (let i = 0; i <= 20; i++) {
    const volant = -1 + i * .1;
    const A = Array.from(habite(pose(volant)).articulations);
    for (let h = 0; h < 2; h++) {
      const j = h * 9;
      const e = [A[j], A[j + 1], A[j + 2]], co = [A[j + 3], A[j + 4], A[j + 5]], p = [A[j + 6], A[j + 7], A[j + 8]];
      assert(Math.abs(dist(e, co) - .33) < 1e-9, `bras ${dist(e, co).toFixed(6)} m à volant ${volant.toFixed(2)}`);
      assert(Math.abs(dist(co, p) - .27) < 1e-9, `avant-bras ${dist(co, p).toFixed(6)} m à volant ${volant.toFixed(2)}`);
    }
  }
  console.log('os : bras 0,330 m, avant-bras 0,270 m exacts aux 21 braquages des deux mains');
});

test('distance épaule–poignet sous 0,58 m sur tout le braquage et au passage au levier', () => {
  let maxBraquage = 0, volantPire = 0;
  for (let i = 0; i <= 40; i++) {
    const volant = -1 + i * .05;
    const A = Array.from(habite(pose(volant)).articulations);
    for (let h = 0; h < 2; h++) {
      const j = h * 9;
      const d = dist([A[j], A[j + 1], A[j + 2]], [A[j + 6], A[j + 7], A[j + 8]]);
      if (d > maxBraquage) { maxBraquage = d; volantPire = volant; }
    }
  }
  let maxPassage = 0;
  for (const volant of [-1, 0, 1]) for (let k = 0; k <= 20; k++) {
    const A = Array.from(habite(pose(volant, { passage: k / 20, rapportAvant: 2 })).articulations);
    maxPassage = Math.max(maxPassage, dist([A[9], A[10], A[11]], [A[15], A[16], A[17]]));
  }
  console.log(`épaule–poignet : braquage max ${maxBraquage.toFixed(4)} m (volant ${volantPire.toFixed(2)}), passage max ${maxPassage.toFixed(4)} m`);
  assert(maxBraquage < .58, `distance épaule–poignet ${maxBraquage.toFixed(4)} m ≥ 0,58 m : il faut avancer PILOTE_EPAULES`);
  assert(maxPassage < .58, `passage au levier : ${maxPassage.toFixed(4)} m ≥ 0,58 m`);
});

test('avant-bras droit : les six points de la manche suivent le segment manchette–coude', () => {
  // Le dégagement du levier (conservé tel quel) repousse les points intérieurs de la main droite
  // quand le segment passe dans la boîte du levier ; partout ailleurs, et pour la main gauche,
  // le segment est strict. La boîte et la garde sont celles du code (PILOTE_LEVIER exporté).
  const boite = q => {
    const wx = q[0], wy = q[1], wz = q[2];
    const lx = Math.max(V.PILOTE_LEVIER[0] - .024 * V.K, Math.min(V.PILOTE_LEVIER[0] + .024 * V.K, wx));
    const lz = Math.max(V.PILOTE_LEVIER[2] - .017 * V.K, Math.min(V.PILOTE_LEVIER[2] + .017 * V.K, wz));
    const dx = wx - lx, dy = wy - V.PILOTE_LEVIER[1], dz = wz - lz;
    return Math.sqrt(dx * dx + Math.max(0, dy) ** 2 + dz * dz);
  };
  for (const volant of [-1, -.5, 0, .5, 1]) {
    const H = habite(pose(volant));
    for (let h = 0; h < 2; h++) {
      const main = H.mains[h], A = H.articulations, j = h * 9;
      const coude = [A[j + 3], A[j + 4], A[j + 5]], poignet = Array.from(main.poignet);
      const points = main.boules.map(b => Array.from(b.o));
      // La dernière boule est le coude articulé ; la première, 1,7 cm (construction) entrés dans la
      // manchette dans son axe ; le premier tronçon garde l'axe de la manchette.
      assert(dist(points[5], coude) < 1e-9, `manche ${h} à volant ${volant} : la dernière boule n'est pas le coude`);
      assert(Math.abs(dist(points[0], poignet) - .017 * V.K) < 1e-9, `manche ${h} : l'entrée de manchette n'est pas de 1,7 cm`);
      const axe = main.tubes[0].rep.m, entree = points[0].map((v, k) => (v - poignet[k]) / (.017 * V.K));
      for (let k = 0; k < 3; k++) assert(Math.abs(axe[k + 3] - entree[k]) < 1e-9, `manche ${h} : le premier tronçon ne suit pas l'axe de la manchette`);
      // Prise fermée (naturel 1) : aucun creux. Chaque point intérieur est sur le segment, ou a été
      // repoussé par le dégagement du levier : il quitte alors le segment vers l'extérieur de la boîte.
      const rPom = H.pommeau.objet.s[0] * .5;
      let pousse = false;
      for (let n = 1; n <= 4; n++) {
        const t = n / 5;
        const ideal = points[0].map((v, k) => v + (points[5][k] - v) * t);
        // Le code prend le rayon du tube suivant (tubes[n + 1] pour ICI n + 1), comme lui.
        const garde = main.tubes[n + 1].objet.s[0] * .5 + rPom + .007;
        const dansLaBoite = h === 1 && boite(ideal) < garde;
        const ecart = versSegment(points[n], points[0], points[5]);
        if (dansLaBoite) {
          pousse = true;
          assert(ecart > 0 && ecart < .13, `main droite à volant ${volant} : repoussement ${ecart.toFixed(4)} m hors budget du levier`);
          assert(boite(points[n]) >= boite(ideal) - 1e-9, `main droite à volant ${volant} : le repoussement rapproche de la boîte du levier`);
        } else assert(ecart < 1e-9, `manche ${h} à volant ${volant} : le point ${n + 1} quitte le segment (${ecart.toExponential(2)} m)`);
      }
      // Les six tronçons mesurent la longueur de la manche ; sans repoussement, leur somme est exactement
      // le tracé droit (manchette +1,7 cm → coude) ; avec, elle ne peut que s'allonger.
      let somme = 0;
      for (let n = 0; n < 6; n++) somme += dist(n === 0 ? poignet : points[n - 1], points[n]);
      const droit = dist(points[0], points[5]) + .017 * V.K;
      assert(somme >= droit - 1e-9, `manche ${h} : tracé plus court que le segment (${somme} < ${droit})`);
      if (!pousse) assert(Math.abs(somme - droit) < 1e-9, `manche ${h} : tracé non droit (${somme} pour ${droit})`);
    }
  }
  console.log('avant-bras : segments droits confirmés aux 5 braquages des deux mains ; repoussements du levier mesurés et bornés (élastique de 27/29 cm corrigé)');
});

test('plis de manche gardés : maillage plissé et creux doux centré quand la main s\'ouvre', () => {
  const H = habite(pose(0));
  for (const main of H.mains) for (const tube of main.tubes)
    assert(tube.objet.shape === V.FORMES['manche-plis'].nom, 'la manche doit garder son maillage plissé MANCHE_PLI');
  // Geste « majeur » à la main gauche, intensité médiane : doigts ouverts (naturel 0), la manche
  // creuse de 1,9 cm (construction) au centre du segment, nul aux deux extrémités. La main gauche
  // n'a pas de dégagement de levier (réservé à la droite) : le creux est mesuré sans interférence.
  const HG = habite(pose(0, { geste: 'majeur', gesteCote: -1, gesteIntensite: .5, gestePhase: .5 }));
  const main = HG.mains[0], points = main.boules.map(b => Array.from(b.o));
  const a = points[0], b = points[5];
  for (let n = 1; n <= 4; n++) {
    const t = n / 5, p = points[n];
    const segment = a[1] + (b[1] - a[1]) * t;
    const creux = -.019 * Math.sin(Math.PI * t) * V.K;
    assert(Math.abs((p[1] - segment) - creux) < 1e-9,
      `creux du point ${n} : ${((p[1] - segment) / V.K).toExponential(3)} au lieu de ${(-.019 * Math.sin(Math.PI * t)).toExponential(3)} (construction)`);
    assert(p[1] < segment, `le pli doit creuser vers le bas au point ${n}`);
  }
  console.log('plis : MANCHE_PLI conservé aux 12 tubes ; creux de 1,9 cm (construction) au centre, nul aux extrémités');
});

test('prise des mains : poignet rigidement attaché à la jante et ruban de 12 h sur la jante', () => {
  const centre = V.POSTE_126CK.volant;
  const inclinaison = V.VOLANT.inclinaison;
  const wn = [-Math.cos(inclinaison), Math.sin(inclinaison), 0];
  const distances = [[], []];
  for (let i = 0; i <= 20; i++) {
    const volant = -1 + i * .1;
    const H = habite(pose(volant));
    for (let h = 0; h < 2; h++) distances[h].push(dist(Array.from(H.mains[h].poignet), centre));
    // Le ruban jaune de 12 h reste sur le cercle de la jante, dans son plan, quel que soit le braquage.
    const r = Array.from(H.ruban.o).map((v, k) => v - centre[k]);
    assert(Math.abs(dist(Array.from(H.ruban.o), centre) - V.K * V.VOLANT.rayon) < 1e-9, `ruban hors jante à volant ${volant}`);
    assert(Math.abs(r[0] * wn[0] + r[1] * wn[1] + r[2] * wn[2]) < 1e-9, `ruban hors du plan de la jante à volant ${volant}`);
  }
  for (let h = 0; h < 2; h++) {
    const etale = Math.max(...distances[h]) - Math.min(...distances[h]);
    assert(etale < 1e-9, `poignet ${h} : écart ${(etale * 1e6).toFixed(3)} µm — la main glisse sur la jante`);
    console.log(`main ${h} : poignet à ${distances[h][0].toFixed(4)} m du centre de la jante, constant aux 21 braquages`);
  }
});

test('dégagements du levier conservés : la manche droite ne traverse pas le pommeau au passage', () => {
  // Balayage du passage (t de 0 à 1) aux braquages extrêmes et au neutre : chaque échantillon de
  // la polyligne de la manche droite (manchette → 6 points → coude) doit rester hors du pommeau
  // (sphère du levier) et de la grille ; les points intérieurs sont repoussés par les dégagements.
  let pire = Infinity, pirePhase = '';
  for (const volant of [-1, 0, 1]) for (let k = 0; k <= 20; k++) {
    const t = k / 20;
    const H = habite(pose(volant, { passage: t, rapportAvant: 2 }));
    const main = H.mains[1], points = [Array.from(main.poignet), ...main.boules.map(b => Array.from(b.o))];
    const pommeau = Array.from(H.pommeau.o), rayonPommeau = H.pommeau.objet.s[0] * .5;
    for (let n = 0; n < points.length - 1; n++) for (let s = 0; s <= 8; s++) {
      const q = points[n].map((v, i) => v + (points[n + 1][i] - v) * s / 8);
      const d = dist(q, pommeau) - rayonPommeau;
      if (d < pire) { pire = d; pirePhase = `volant ${volant}, t ${t.toFixed(2)}, tronçon ${n}`; }
    }
  }
  console.log(`dégagement pommeau : marge minimale ${pire.toExponential(3)} m (${pirePhase})`);
  assert(pire > 0, `la manche droite traverse le pommeau (${pire.toExponential(3)} m, ${pirePhase})`);
});
