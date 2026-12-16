// Mission Spark SOLS-COCKPIT 10/12/2026 (partie B, cockpit) : les bras du pilote en vue cockpit.
// Contrats mesurés sur la vraie géométrie de src/voiture.js, pas au jugé :
//   - longueurs des os du modèle 126CK, bras 33 cm et avant-bras 27 cm ;
//   - depuis les manches rigides, les sections de la surface suivent le segment coude–poignet.
//     On relève les anneaux de la pièce rendue et la pénétration réelle sous le gant ;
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
// Les cotes POSTE_126CK correspondent à la carrosserie longue. La version courte utilise
// un axe reculé et une autre géométrie de manches dans le poste de pilotage actif.
const model = V.modele({ robe: 'ancienne', couleur: [.82, .12, .08], combinaison: [.88, .84, .72], numero: 27 });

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

// Le modèle actuel enregistre un seul segment par os. Son axe Y court du coude au
// poignet et se prolonge de 15 mm sous la manchette. On déduit l'axe des angles envoyés
// au moteur et les plans de coupe des sommets, indépendamment de l'IK de référence.
function sectionsManche(h) {
  const piece = model.objetsRendu.pilote.cockpit.pieces.find(p => p.role === 'avant-bras-' + h);
  const o = piece.objet, f = V.FORMES['pilote-avant-bras'];
  assert.equal(o.shape, f.nom);
  assert.deepEqual(Array.from(o.s), Array.from(f.taille), 'manche sans étirement');
  const axe = V.euler(...o.r)[1], anneaux = new Map();
  for (const t of f.tri) for (const v of t.slice(0, 3)) {
    const y = v[1] * o.s[1] + f.centre[1];
    if (y < -1e-10) continue; // calotte du coude, en amont du pivot
    if (!anneaux.has(y)) anneaux.set(y, []);
    anneaux.get(y).push(v);
  }
  return [...anneaux].sort(([a],[b]) => a-b).map(([y, points]) => {
    for (const k of [0,2]) {
      const valeurs = points.map(p => p[k] * o.s[k]);
      assert(Math.abs(Math.max(...valeurs) + Math.min(...valeurs)) < 1e-9, 'centre de section');
      assert(Math.max(...valeurs) > .03, 'épaisseur réelle du membre');
    }
    return Array.from(o.p, (p, k) => p + axe[k] * (y - f.centre[1]));
  });
}

test('les sections des deux manches rigides suivent le coude et entrent sous le gant', () => {
  for (const volant of [-1, -.5, 0, .5, 1]) {
    const H = habite(pose(volant));
    for (let h = 0; h < 2; h++) {
      const coude = H.articulations.slice(h*9 + 3, h*9 + 6), poignet = H.mains[h].poignet;
      const points = sectionsManche(h);
      assert(points.length >= 14);
      assert(dist(points[0], coude) < 1e-9);
      assert(dist(points.at(-2), poignet) < 1e-9);
      assert(Math.abs(dist(points.at(-1), poignet) - .015) < 1e-9);
      let somme = 0;
      for (let i = 1; i < points.length; i++) {
        assert(versSegment(points[i], coude, points.at(-1)) < 1e-9);
        somme += dist(points[i-1], points[i]);
      }
      assert(Math.abs(somme - .285) < 1e-9, 'ni étirement ni repli');
    }
  }
});

test('la main qui s’ouvre garde une manche rigide solidaire du coude et du poignet', () => {
  const initiale = habite(pose(0)).mains[0].pieces[0].objet.shape;
  const H = habite(pose(0, { geste: 'majeur', gesteCote: -1, gesteIntensite: .5, gestePhase: .5 }));
  assert.notEqual(H.mains[0].pieces[0].objet.shape, initiale);
  const points = sectionsManche(0);
  assert(dist(points[0], H.articulations.slice(3,6)) < 1e-9);
  assert(dist(points.at(-2), H.mains[0].poignet) < 1e-9);
  // Les plis sont sculptés dans la manche du poste photo, contrôlée ci-dessous.
  // Les anciens six tubes déformés en sinus ont été remplacés par des os rigides.
  for (const p of points) assert(versSegment(p, points[0], points.at(-1)) < 1e-9);
});

test('les plis du poste photo restent en relief sur les deux avant-bras', () => {
  const registres = new Map(), poste = vm.createContext({console,window:{FRender:{
    forme(nom, tri) { registres.set(nom, tri); }
  }}});
  for (const nom of ['carene.js','poste/coque.js','poste/volant.js','poste/gants.js','poste-pilotage.js']) {
    vm.runInContext(fs.readFileSync(path.join(racine,'src',nom),'utf8'),poste,{filename:nom});
  }
  const m = poste.BITUME.postePilotage.creer({});
  for (const cote of ['g','d']) {
    // Pour chaque anneau on suit le sommet le plus éloigné de l'axe du bras.
    // Les plis en relief locaux survivent même quand le bras reste droit.
    const rayons = new Map();
    for (const {o, objet, g} of m.pieces) {
      if (g.nom !== 'avant-bras-' + cote) continue;
      for (const t of registres.get(objet.shape)) for (const p of t.slice(0,3)) {
        const [x,y,z] = p.map((v,k) => o[k]+v*objet.s[k]);
        if (x < .025 || x > .31) continue;
        const cle = Math.round(x*1e6);
        rayons.set(cle,Math.max(rayons.get(cle)||0,Math.hypot(y,z)));
      }
    }
    const profil = [...rayons].sort(([a],[b]) => a-b).map(([,r]) => r);
    const cretes = profil.filter((r,i) => r > profil[i-1] && r > profil[i+1]);
    assert(profil.length >= 50, 'maillage du poignet au coude');
    assert(cretes.length >= 6, 'plis de la manche ' + cote);
  }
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
  // Même balayage de la grille, neuf échantillons par intervalle entre sections réelles.
  let pire = Infinity, pirePhase = '';
  for (const volant of [-1, 0, 1]) for (let k = 0; k <= 20; k++) {
    const t = k / 20;
    const H = habite(pose(volant, { passage: t, rapportAvant: 2 }));
    const points = sectionsManche(1);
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
