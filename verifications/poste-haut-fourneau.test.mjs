// Mission 48 : contrat autonome, géométrie en mètres et deux niveaux du haut fourneau.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const fichier = new URL('../src/poste/haut-fourneau.js', import.meta.url);
const source = readFileSync(fichier, 'utf8');
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const difference = (a, b) => a.map((v, k) => v - b[k]);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const compter = pieces => pieces.reduce((n, piece) => n + piece.tri.length, 0);
let controles = 0;
function verifier(nom, action) {
  action();
  controles++;
  console.log('ok ' + nom);
}

function charger() {
  const temoin = Object.freeze({ intact: true });
  const poste = { temoin };
  const BITUME = { temoin, poste };
  const bac = vm.createContext({ BITUME });
  // Les accès interdits échouent pendant le chargement ET pendant la génération.
  for (const nom of ['window', 'document', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket',
    'navigator', 'performance', 'process', 'require', 'setTimeout', 'setInterval']) {
    Object.defineProperty(bac, nom, { get() { throw new Error('Dépendance interdite : ' + nom); } });
  }
  vm.runInContext("Math.random = () => { throw new Error('Hasard partagé'); }; Date = class { constructor() { throw new Error('Horloge'); } static now() { throw new Error('Horloge'); } };", bac);
  const avant = Reflect.ownKeys(bac);
  new vm.Script(source, { filename: fichier.pathname }).runInContext(bac, { timeout: 5000 });
  assert.equal(bac.BITUME, BITUME, 'le registre BITUME existant est conservé');
  assert.equal(BITUME.poste, poste, 'le registre poste existant est conservé');
  assert.equal(BITUME.temoin, temoin);
  assert.equal(poste.temoin, temoin);
  assert.deepEqual(Reflect.ownKeys(bac), avant, 'aucune nouvelle globale');
  assert.deepEqual(Object.keys(poste).sort(), ['haut-fourneau', 'temoin']);
  const module = poste['haut-fourneau'];
  assert.equal(typeof module.creer, 'function');
  assert.deepEqual(Array.from(Object.keys(module)), ['creer']);
  return module;
}

function boite(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const piece of pieces) for (const triangle of piece.tri) for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], triangle[i][k]);
      max[k] = Math.max(max[k], triangle[i][k]);
    }
  }
  return { min, max };
}

function aretesDesequilibrees(pieces) {
  const aretes = new Map();
  const cle = p => p.map(v => Math.round(v * 1e7)).join(',');
  // Multiensemble orienté global : les couleurs peuvent partager une surface,
  // et plusieurs solides peuvent se rejoindre sur une même arête. Chaque
  // occurrence a -> b doit avoir son pendant b -> a, à 0,1 micromètre près.
  for (const piece of pieces) for (const t of piece.tri) for (let i = 0; i < 3; i++) {
    const a = cle(t[i]), b = cle(t[(i + 1) % 3]);
    if (a === b) continue;
    const k = a < b ? a + '|' + b : b + '|' + a;
    const solde = (aretes.get(k) || 0) + (a < b ? 1 : -1);
    if (solde === 0) aretes.delete(k); else aretes.set(k, solde);
  }
  return aretes;
}

function coupeHorizontale(triangle, y, tolerance = 1e-7) {
  const points = [];
  function ajouter(p) {
    if (!points.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) <= tolerance)) points.push(p);
  }
  for (let i = 0; i < 3; i++) {
    const a = triangle[i], b = triangle[(i + 1) % 3], da = a[1] - y, db = b[1] - y;
    if (Math.abs(da) <= tolerance) ajouter([a[0], a[2]]);
    if ((da < -tolerance && db > tolerance) || (da > tolerance && db < -tolerance)) {
      const t = da / (da - db);
      ajouter([a[0] + t * (b[0] - a[0]), a[2] + t * (b[2] - a[2])]);
    }
  }
  return points;
}

function segmentDansTriangle(a, b, triangle, tolerance = 1e-7) {
  const det = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const signe = Math.sign(det(...triangle));
  let debut = 0, fin = 1;
  // Découpe du segment par les trois demi-plans intérieurs. Un segment qui
  // traverse une dalle est détecté même si ses deux extrémités sont dehors.
  // La marge est une distance en mètres : les simples contacts de bord passent.
  for (let i = 0; i < 3; i++) {
    const p = triangle[i], q = triangle[(i + 1) % 3];
    const longueur = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const da = signe * det(p, q, a) / longueur - tolerance;
    const db = signe * det(p, q, b) / longueur - tolerance;
    if (da <= 0 && db <= 0) return false;
    if (da <= 0) debut = Math.max(debut, -da / (db - da));
    if (db <= 0) fin = Math.min(fin, -da / (db - da));
    if (debut >= fin) return false;
  }
  return true;
}

function traversesPlatelage(pieces) {
  const plans = new Map(), tolerance = 1e-7;
  for (const piece of pieces.filter(p => p.nom.includes('passerelles-platelage'))) for (const t of piece.tri) {
    const ys = t.slice(0, 3).map(p => p[1]);
    if (Math.max(...ys) - Math.min(...ys) > tolerance) continue;
    const cle = Math.round(ys[0] / tolerance);
    if (!plans.has(cle)) plans.set(cle, { y: ys[0], triangles: [] });
    plans.get(cle).triangles.push(t.slice(0, 3).map(p => [p[0], p[2]]));
  }
  assert(plans.size >= 2, 'plans de dessus et dessous déduits des vrais platelages');
  const traverses = [];
  for (const piece of pieces.filter(p => /conduite|echelle/.test(p.nom))) for (const [i, t] of piece.tri.entries()) {
    for (const { y, triangles } of plans.values()) {
      const points = coupeHorizontale(t, y, tolerance);
      if (!points.length) continue;
      for (const dalle of triangles) {
        const traverse = points.some((p, k) => segmentDansTriangle(p, points[(k + 1) % points.length], dalle, tolerance));
        // Cas coplanaire où une grande face recouvre entièrement une dalle.
        const recouvre = points.length === 3 && segmentDansTriangle(dalle[0], dalle[1], points, tolerance);
        if (traverse || recouvre) { traverses.push({ piece: piece.nom, triangle: i, y }); break; }
      }
    }
  }
  return traverses;
}

let module;
verifier('chargement isolé et conservation des autres modules', () => { module = charger(); });

verifier('source sans import, média, réseau, DOM ni hasard partagé', () => {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  assert(!/\b(?:import|require|fetch|XMLHttpRequest|WebSocket|document|window|Image|Audio)\b/.test(code));
  assert(!/\bMath\s*\.\s*random\s*\(/.test(code));
  assert(!/\b(?:Date|performance)\b/.test(code));
  assert(!/data\s*:\s*(?:image|audio)|https?:\/\//i.test(code));
});

const modeles = [0, 1].map(niveau => module.creer(Object.freeze({ niveau })));
const boites = [];
for (const niveau of [0, 1]) {
  const pieces = modeles[niveau], budget = niveau === 0 ? 12000 : 1300;
  verifier('niveau ' + niveau + ' : pièces, noms, matériaux et couleurs linéaires', () => {
    assert(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set();
    for (const piece of pieces) {
      assert.deepEqual(Array.from(Object.keys(piece)).sort(), ['couleur', 'groupe', 'mat', 'nom', 'tri']);
      assert.match(piece.nom, /^poste-haut-fourneau-[a-z0-9-]+$/);
      assert(!noms.has(piece.nom), 'nom unique : ' + piece.nom);
      noms.add(piece.nom);
      assert.equal(piece.groupe, 'haut-fourneau');
      assert(matieres.has(piece.mat), 'matière admise : ' + piece.nom);
      assert(Array.isArray(piece.couleur) && piece.couleur.length === 3);
      assert(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
      assert(Array.isArray(piece.tri) && piece.tri.length > 0, 'pièce non vide : ' + piece.nom);
    }
  });

  verifier('niveau ' + niveau + ' : coordonnées finies et triangles non dégénérés', () => {
    for (const piece of pieces) for (const [i, t] of piece.tri.entries()) {
      const nom = piece.nom + ', triangle ' + i;
      assert(Array.isArray(t) && t.length === 6, nom);
      for (const v of t) assert(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), nom);
      const face = croix(difference(t[1], t[0]), difference(t[2], t[0]));
      assert(Math.hypot(...face) > 1e-10, 'aire non nulle : ' + nom);
    }
  });

  verifier('niveau ' + niveau + ' : normales unitaires, lissage et orientation extérieure', () => {
    let lisses = 0, volume = 0;
    for (const piece of pieces) for (const [i, t] of piece.tri.entries()) {
      const face = croix(difference(t[1], t[0]), difference(t[2], t[0]));
      const longueur = Math.hypot(...face);
      volume += produit(t[0], croix(t[1], t[2])) / 6;
      for (let k = 3; k < 6; k++) {
        assert(Math.abs(Math.hypot(...t[k]) - 1) < 1e-6, 'normale unitaire : ' + piece.nom + '/' + i);
        const alignement = produit(face, t[k]) / longueur;
        assert(alignement > 1e-6, 'face et normale cohérentes : ' + piece.nom + '/' + i);
        if (alignement < .9999) lisses++;
      }
    }
    assert(lisses > 10, 'les surfaces courbes ont des normales lissées');
    assert(volume > 0, 'volume signé positif, faces tournées vers l’extérieur');
  });

  verifier('niveau ' + niveau + ' : volumes fermés et arêtes d’orientations opposées', () => {
    const aretes = aretesDesequilibrees(pieces);
    assert.equal(aretes.size, 0, aretes.size + ' arêtes non compensées (trou ou face retournée) : ' +
      JSON.stringify([...aretes].slice(0, 3)));
  });

  verifier('niveau ' + niveau + ' : conduites et échelles hors des platelages pleins', () => {
    const traverses = traversesPlatelage(pieces);
    assert.equal(traverses.length, 0, 'surfaces traversant un plancher : ' + JSON.stringify(traverses.slice(0, 5)));
  });

  verifier('niveau ' + niveau + ' : budget de ' + budget + ' triangles', () => {
    const total = compter(pieces);
    assert(total > 0 && total <= budget, total + ' triangles, plafond ' + budget);
  });

  verifier('niveau ' + niveau + ' : hauteur de 35 m et appuis au sol', () => {
    const b = boite(pieces);
    boites[niveau] = b;
    assert(Math.abs(b.min[1]) < 1e-7, 'sol y = 0 : ' + b.min[1]);
    assert(Math.abs(b.max[1] - 35) < 1e-7, 'sommet y = 35 m : ' + b.max[1]);
    // Marges du site : écarte une erreur d’unité sans figer les détails.
    for (const [k, min, max] of [[0, -13, 14], [2, -10, 10]]) {
      assert(b.min[k] >= min && b.max[k] <= max, 'enveloppe horizontale en mètres');
      assert(b.max[k] - b.min[k] > 8, 'installation complète, non réduite à une cheminée');
    }
  });

  verifier('niveau ' + niveau + ' : les cinq ensembles restent présents', () => {
    for (const famille of ['cuve', 'cowper', 'passerelle', 'conduite', 'echelle']) {
      assert(pieces.some(piece => piece.nom.includes(famille)), 'ensemble absent : ' + famille);
    }
  });

  verifier('niveau ' + niveau + ' : déterminisme répété et dans une VM neuve', () => {
    const attendu = empreinte(pieces);
    assert.equal(empreinte(module.creer({ niveau })), attendu);
    module.creer({ niveau: 1 - niveau });
    assert.equal(empreinte(module.creer({ niveau })), attendu, 'aucun état partagé entre niveaux');
    assert.equal(empreinte(charger().creer({ niveau })), attendu);
  });

  verifier('niveau ' + niveau + ' : options inchangées et résultats indépendants', () => {
    const options = Object.freeze({ niveau });
    const a = module.creer(options), b = module.creer(options), avant = empreinte(b);
    assert.equal(options.niveau, niveau);
    a[0].couleur[0] = .987654321;
    a[0].tri[0][0][0] += 100;
    a[0].tri[0][3][1] += 1;
    a[0].tri.pop();
    assert.equal(empreinte(b), avant, 'pas de tableaux mutables partagés entre créations');
    assert.equal(empreinte(module.creer(options)), avant, 'pas de cache mutable contaminé');
  });
}

verifier('niveau absent ou invalide : détail par défaut ; niveau supérieur : version légère', () => {
  const detail = empreinte(modeles[0]), leger = empreinte(modeles[1]);
  assert.equal(empreinte(module.creer()), detail);
  assert.equal(empreinte(module.creer({})), detail);
  for (const niveau of [undefined, null, NaN, Infinity, -Infinity, '1', -1, .5]) {
    assert.equal(empreinte(module.creer({ niveau })), detail, 'niveau par défaut pour ' + String(niveau));
  }
  for (const niveau of [2, 100]) assert.equal(empreinte(module.creer({ niveau })), leger);
});

verifier('niveau 1 : simplification réelle et silhouette à même échelle', () => {
  assert(compter(modeles[1]) < compter(modeles[0]));
  for (const k of [0, 2]) for (const cote of ['min', 'max']) {
    assert(Math.abs(boites[0][cote][k] - boites[1][cote][k]) < 1.5, 'enveloppe conservée : ' + cote + '/' + k);
  }
});

console.log('haut fourneau : ' + controles + ' contrôles passés ; niveaux 0/1 : ' + modeles.map(compter).join('/') + ' triangles');
