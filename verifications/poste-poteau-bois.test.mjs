import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/poteau-bois.js', import.meta.url), 'utf8');
const graines = [...Array.from({ length: 16 }, (_, i) => i), 32, 0x80000000, 0xffffffff, 0x100000000];
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const moyenne = points => [0, 1, 2].map(k => points.reduce((s, p) => s + p[k], 0) / points.length);
const cle = p => p.map(v => Math.round(v * 1e10)).join(',');
const proche = (a, b, epsilon = 1e-8) => assert.ok(Math.abs(a - b) <= epsilon, `${a} != ${b}`);
const triangles = pieces => pieces.flatMap(p => p.tri);
const bois = pieces => triangles(pieces.filter(p => /-poteau-\d+-bois-\d+$/.test(p.nom)));
const fils = pieces => triangles(pieces.filter(p => p.nom.endsWith('-fil-fer')));
let controles = 0;
function verifier(nom, fn) { fn(); controles++; console.log('ok ' + nom); }

function charger() {
  const voisin = Object.freeze({ conserver: 73 });
  const poste = { voisin }, B = { poste, sentinelle: voisin };
  const interdit = () => { throw new Error('Ressource externe ou hasard global interdit'); };
  const contexte = vm.createContext({ BITUME: B,
    Math: Object.assign(Object.create(Math), { random: interdit }) },
  { codeGeneration: { strings: false, wasm: false } });
  for (const nom of ['document', 'window', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket',
    'navigator', 'require', 'process', 'setTimeout', 'setInterval', 'requestAnimationFrame']) {
    Object.defineProperty(contexte, nom, { get: interdit, configurable: false });
  }
  const globales = Reflect.ownKeys(contexte).sort();
  vm.runInContext(source, contexte, { filename: 'poteau-bois.js', timeout: 1000 });
  assert.equal(contexte.BITUME, B);
  assert.equal(B.poste, poste);
  assert.equal(B.sentinelle, voisin);
  assert.equal(poste.voisin, voisin);
  assert.deepEqual(Object.keys(B).sort(), ['poste', 'sentinelle']);
  assert.deepEqual(Object.keys(poste).sort(), ['poteau-bois', 'voisin']);
  assert.deepEqual(Reflect.ownKeys(contexte).sort(), globales);
  assert.equal(typeof poste['poteau-bois'].creer, 'function');
  return poste['poteau-bois'].creer;
}

function bornes(tris) {
  const b = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const t of tris) for (const p of t.slice(0, 3)) for (let k = 0; k < 3; k++) {
    b[0][k] = Math.min(b[0][k], p[k]); b[1][k] = Math.max(b[1][k], p[k]);
  }
  return b;
}

// Reconstruction topologique depuis la sortie publique, indépendante des normales
// fournies : deux faces opposées par arête et volume positif par solide fermé.
function solides(tris, etiquette) {
  const sommets = [], indices = new Map(), parents = [], aretes = new Map(), faces = [];
  function indice(p) {
    const key = cle(p);
    if (!indices.has(key)) { indices.set(key, sommets.length); parents.push(parents.length); sommets.push(p); }
    return indices.get(key);
  }
  function racine(i) { while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; } return i; }
  for (const t of tris) {
    const f = t.slice(0, 3).map(indice); faces.push(f);
    parents[racine(f[1])] = racine(f[0]); parents[racine(f[2])] = racine(f[0]);
    for (let k = 0; k < 3; k++) {
      const a = f[k], b = f[(k + 1) % 3], key = Math.min(a, b) + '/' + Math.max(a, b);
      const e = aretes.get(key) || { nombre: 0, sens: 0 };
      e.nombre++; e.sens += a < b ? 1 : -1; aretes.set(key, e);
    }
  }
  for (const e of aretes.values()) {
    assert.equal(e.nombre, 2, etiquette + ' : arête ouverte ou non-manifold');
    assert.equal(e.sens, 0, etiquette + ' : deux faces ont le même sens sur une arête');
  }
  const composants = new Map();
  faces.forEach((f, i) => {
    const key = racine(f[0]);
    if (!composants.has(key)) composants.set(key, { tri: [], ids: new Set() });
    const c = composants.get(key); c.tri.push(tris[i]); f.forEach(v => c.ids.add(v));
  });
  return [...composants.values()].map(c => {
    c.sommets = [...c.ids].map(i => sommets[i]);
    const centre = moyenne(c.sommets);
    c.volume = c.tri.reduce((s, t) => s + dot(sub(t[0], centre), cross(sub(t[1], centre), sub(t[2], centre))) / 6, 0);
    assert.ok(c.volume > 1e-12, etiquette + ' : volume nul ou faces tournées vers l’intérieur');
    return c;
  });
}

// Un fil court sur x : ses sections se retrouvent par proximité des sommets,
// sans dépendre de l'ordre des triangles ni du nombre de côtés ou de segments.
function anneaux(composant) {
  const classes = [];
  for (const p of [...composant.sommets].sort((a, b) => a[0] - b[0])) {
    const dernier = classes[classes.length - 1];
    if (!dernier || p[0] - dernier[dernier.length - 1][0] > .01) classes.push([p]);
    else dernier.push(p);
  }
  assert.ok(classes.length >= 5, 'fil : plusieurs sections décrivent sa flèche');
  for (const c of classes) assert.ok(c.length >= 3, 'fil : section volumique');
  return classes.map(points => ({ points, centre: moyenne(points) }));
}

function facesExterieuresFil(composant) {
  const sections = anneaux(composant), appartenance = new Map();
  sections.forEach((s, i) => s.points.forEach(p => appartenance.set(cle(p), i)));
  for (const t of composant.tri) {
    const ns = [...new Set(t.slice(0, 3).map(p => appartenance.get(cle(p))))].sort((a, b) => a - b);
    const n = cross(sub(t[1], t[0]), sub(t[2], t[0]));
    let dehors;
    if (ns.length === 1) {
      const i = ns[0];
      assert.ok(i === 0 || i === sections.length - 1, 'fil : bouchon seulement aux extrémités');
      dehors = sub(sections[i].centre, sections[i === 0 ? 1 : i - 1].centre);
    } else {
      assert.equal(ns.length, 2); assert.equal(ns[1] - ns[0], 1, 'fil : pas de facette croisée');
      const a = sections[ns[0]].centre, b = sections[ns[1]].centre, ab = sub(b, a), p = moyenne(t.slice(0, 3));
      const u = dot(sub(p, a), ab) / dot(ab, ab);
      dehors = sub(p, a.map((v, k) => v + u * ab[k]));
    }
    assert.ok(dot(n, dehors) > 0, 'fil : la normale géométrique doit sortir du tube');
  }
  return sections;
}

let creer;
verifier('module autonome, sans DOM, image, réseau, dépendance ni Math.random ; namespace préservé', () => { creer = charger(); });

const cas = [];
verifier('20 graines, deux niveaux : contrat, NaN, normales, aires, budgets et cotes', () => {
  for (const graine of graines) for (const niveau of [0, 1]) {
    const options = Object.freeze({ graine, niveau }), pieces = creer(options);
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set(); let lisse = false;
    for (const p of pieces) {
      assert.ok(p.nom.startsWith('poste-poteau-bois-')); assert.ok(!noms.has(p.nom)); noms.add(p.nom);
      assert.equal(p.groupe, 'poteau-bois'); assert.ok(matieres.has(p.mat));
      assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3);
      assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), 'couleur linéaire bornée');
      assert.ok(Array.isArray(p.tri) && p.tri.length > 0);
      for (const t of p.tri) {
        assert.equal(t.length, 6);
        for (const v of t) assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), p.nom + ' : vecteur fini');
        const n = cross(sub(t[1], t[0]), sub(t[2], t[0]));
        assert.ok(Math.hypot(...n) > 2e-12, p.nom + ' : aire non nulle');
        for (const normal of t.slice(3)) {
          proche(Math.hypot(...normal), 1, 1e-6);
          assert.ok(dot(n, normal) > 0, p.nom + ' : normale dans le bon hémisphère');
        }
        if (p.nom.includes('-bois-') && dot(t[3], t[4]) < .99999) lisse = true;
      }
    }
    assert.ok(lisse, 'les poteaux portent des normales lissées');
    const tris = triangles(pieces), b = bornes(tris);
    assert.ok(tris.length <= (niveau === 0 ? 1800 : 160), `budget graine ${graine}, niveau ${niveau}`);
    proche(b[0][0], -2); proche(b[1][0], 2); proche(b[0][1], 0);
    assert.ok(b[1][1] > 1 && b[1][1] <= 1.35, 'hauteur de clôture en mètres');
    assert.ok(b[0][2] >= -.15 && b[1][2] <= .15, 'épaisseur de lisière bornée');
    assert.ok(pieces.some(p => p.nom.includes('-mousse-') && p.mat === 27), 'mousse présente');
    assert.ok(fils(pieces).length > 0 && bois(pieces).length > 0, 'bois et fil de fer présents');
    cas.push({ graine, niveau, pieces, empreinte: hash(pieces) });
  }
});

verifier('poteaux, fils et agrafes fermés : arêtes orientées, volumes positifs et vrais extérieurs des tubes', () => {
  for (const c of cas) {
    c.poteaux = solides(bois(c.pieces), 'bois').sort((a, b) => moyenne(a.sommets)[0] - moyenne(b.sommets)[0]);
    assert.equal(c.poteaux.length, 3, 'trois poteaux distincts');
    for (const p of c.poteaux) { proche(bornes(p.tri)[0][1], 0); assert.ok(p.volume > .003 && p.volume < .05); }
    c.fils = solides(fils(c.pieces), 'fil').sort((a, b) => moyenne(a.sommets)[1] - moyenne(b.sommets)[1]);
    assert.equal(c.fils.length, 3, 'trois rangs de fil distincts');
    c.anneaux = c.fils.map(facesExterieuresFil);
    const agrafes = triangles(c.pieces.filter(p => p.nom.endsWith('-agrafes')));
    if (agrafes.length) assert.ok(solides(agrafes, 'agrafe').length >= 6);
  }
});

verifier('la simplification garde les poses et les appuis des fils, avec une flèche naturelle', () => {
  for (const graine of graines) {
    const fin = cas.find(c => c.graine === graine && c.niveau === 0), loin = cas.find(c => c.graine === graine && c.niveau === 1);
    assert.ok(triangles(loin.pieces).length < triangles(fin.pieces).length);
    for (let i = 0; i < 3; i++) {
      const a = bornes(fin.poteaux[i].tri), b = bornes(loin.poteaux[i].tri);
      for (let cote = 0; cote < 2; cote++) for (let axe = 0; axe < 3; axe++) proche(a[cote][axe], b[cote][axe], .025);
      const detail = fin.anneaux[i], simple = loin.anneaux[i];
      for (const s of simple) assert.ok(detail.some(q => Math.hypot(...sub(s.centre, q.centre)) < 1e-8), 'appui de fil identique entre niveaux');
      let creux = 0;
      for (let j = 1; j + 1 < simple.length; j++) {
        const a = simple[j - 1].centre, b = simple[j + 1].centre, p = simple[j].centre;
        const y = a[1] + (b[1] - a[1]) * (p[0] - a[0]) / (b[0] - a[0]);
        if (y - p[1] > .005) creux++;
      }
      assert.ok(creux >= 2, 'deux travées de fil légèrement détendues');
    }
  }
});

verifier('déterminisme intégral, ordre des appels et contexte neuf', () => {
  const neuf = charger();
  for (const c of [...cas].reverse()) {
    assert.equal(hash(creer({ graine: c.graine, niveau: c.niveau })), c.empreinte);
    assert.equal(hash(neuf({ graine: c.graine, niveau: c.niveau })), c.empreinte);
  }
  assert.notEqual(hash(creer({ graine: 0 })), hash(creer({ graine: 1 })), 'la graine varie réellement le bois');
});

verifier('sorties indépendantes : aucune référence mutable ni modification des options', () => {
  function objets(v, ensemble = new Set()) {
    if (v && typeof v === 'object' && !ensemble.has(v)) { ensemble.add(v); Object.values(v).forEach(q => objets(q, ensemble)); }
    return ensemble;
  }
  for (const niveau of [0, 1]) {
    const options = Object.freeze({ graine: 32, niveau }), a = creer(options), b = creer(options), avant = hash(b);
    const references = objets(a);
    for (const o of objets(b)) assert.ok(!references.has(o), 'référence partagée entre deux constructions');
    a[0].couleur[0] = 999; a[0].tri[0][0][0] = 999; a[0].tri[0][3][0] = 999; a[0].nom = 'modifié';
    assert.equal(hash(b), avant); assert.equal(hash(creer(options)), avant);
    assert.deepEqual(options, { graine: 32, niveau });
  }
});

verifier('valeurs omises et graines aux limites uint32 restent stables', () => {
  assert.equal(hash(creer()), hash(creer({}))); assert.equal(hash(creer(null)), hash(creer({})));
  assert.equal(hash(creer({ graine: -1 })), hash(creer({ graine: 0xffffffff })));
  assert.equal(hash(creer({ graine: 0x100000000 })), hash(creer({ graine: 0 })));
  for (const options of [{ graine: NaN }, { graine: Infinity, niveau: Infinity }, { niveau: NaN }]) {
    assert.equal(hash(creer(options)), hash(creer({})));
  }
});

console.log(`${controles} contrôles poteau-bois réussis ; ${graines.length} graines × 2 niveaux ; budgets 1800 / 160 respectés.`);
