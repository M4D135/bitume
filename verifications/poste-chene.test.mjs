// Mission 11 : chêne autonome, cotes en mètres, budgets et invariants de maillage.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const fichier = new URL('../src/poste/chene.js', import.meta.url);
const source = readFileSync(fichier, 'utf8');
const programme = new vm.Script(source, { filename: fichier.pathname });
const budgets = [9000, 1600, 180];
const graines = [0, 1, 42, 12345];
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
let reussis = 0, echecs = 0;

function verifier(nom, f) {
  try { f(); reussis++; console.log(`ok  ${nom}`); }
  catch (erreur) { echecs++; console.error(`FAIL ${nom}: ${erreur.message}`); }
}

function charger() {
  const repere = {}, posteExistant = {};
  const contexte = { BITUME: { repere, poste: { existant: posteExistant } } };
  const interdit = nom => () => { throw new Error(`API interdite : ${nom}`); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  contexte.Math = math;
  for (const nom of ['document', 'window', 'navigator', 'fetch', 'XMLHttpRequest', 'WebSocket',
    'Image', 'Audio', 'Worker', 'require', 'module', 'process', 'Date', 'performance']) {
    Object.defineProperty(contexte, nom, { get: interdit(nom) });
  }
  vm.createContext(contexte);
  programme.runInContext(contexte, { timeout: 2000 });
  assert.equal(contexte.BITUME.repere, repere, 'espace BITUME conservé');
  assert.equal(contexte.BITUME.poste.existant, posteExistant, 'autres pièces conservées');
  assert.equal(typeof contexte.BITUME.poste.chene?.creer, 'function', 'API creer présente');
  return contexte.BITUME.poste.chene;
}

const C = charger();
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const nombre = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const sous = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cle = p => p.map(v => Math.round(v * 1e8)).join(',');
const unitaire = n => { const l = Math.hypot(...n); return n.map(v => v / l); };

function boite(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of pieces) for (const t of p.tri) for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], t[i][k]); max[k] = Math.max(max[k], t[i][k]); }
  }
  return { min, max, taille: max.map((v, k) => v - min[k]) };
}

function contrat(pieces, niveau) {
  assert.ok(Array.isArray(pieces) && pieces.length > 0, 'tableau de pièces non vide');
  const noms = new Set();
  for (const p of pieces) {
    assert.ok(typeof p.nom === 'string' && /^poste-chene-.+/.test(p.nom), 'préfixe des pièces');
    assert.ok(!noms.has(p.nom), `nom unique : ${p.nom}`); noms.add(p.nom);
    assert.equal(p.groupe, 'chene', `${p.nom} : groupe`);
    assert.ok(matieres.has(p.mat), `${p.nom} : matière autorisée`);
    assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3, `${p.nom} : couleur RGB unique`);
    assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), `${p.nom} : couleur linéaire bornée`);
    assert.ok(Array.isArray(p.tri) && p.tri.length > 0, `${p.nom} : triangles non vides`);
    for (let j = 0; j < p.tri.length; j++) {
      const t = p.tri[j], label = `${p.nom}, triangle ${j}`;
      assert.ok(Array.isArray(t) && t.length === 6, `${label} : six vecteurs`);
      for (const v of t) {
        assert.ok(Array.isArray(v) && v.length === 3, `${label} : vecteur 3D`);
        assert.ok(v.every(Number.isFinite), `${label} : NaN/infini interdit`);
      }
      const face = croix(sous(t[1], t[0]), sous(t[2], t[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-10, `${label} : triangle dégénéré`);
      for (let i = 3; i < 6; i++) {
        assert.ok(Math.abs(Math.hypot(...t[i]) - 1) < 1e-6, `${label} : normale non unitaire`);
        assert.ok(scal(face, t[i]) / aireDouble > 1e-7, `${label} : normale opposée à la face`);
      }
    }
  }
  assert.ok(nombre(pieces) <= budgets[niveau], `${nombre(pieces)} triangles > budget ${budgets[niveau]}`);
  const feuillage = pieces.filter(p => p.mat === 27), bois = pieces.filter(p => p.mat !== 27);
  assert.ok(feuillage.length > 0 && bois.length > 0, 'bois et feuillage distincts');
}

function cotes(pieces) {
  const b = boite(pieces), f = boite(pieces.filter(p => p.mat === 27));
  assert.ok(Math.abs(b.min[1]) < 1e-6, `pied au sol y=0, reçu ${b.min[1]}`);
  assert.ok(b.max[1] >= 19.7 && b.max[1] <= 20.3, `hauteur 20 m, reçu ${b.max[1]}`);
  for (const k of [0, 2]) {
    assert.ok(f.taille[k] >= 13.5 && f.taille[k] <= 23, `houppier large axe ${k}, reçu ${f.taille[k]} m`);
    assert.ok(b.taille[k] <= 23, `encombrement axe ${k} <= 23 m`);
  }
  assert.ok(f.taille[1] >= 5, 'houppier en volume, pas une plaque horizontale');
  assert.ok(f.min[1] >= 3, 'charpente du bas dégagée');
}

// Une normale lissée doit être partagée entre des faces réellement non coplanaires.
// Les bouchons et arêtes franches peuvent garder leur normale propre.
function verifierLissage(pieces) {
  const sommets = new Map();
  let lisses = 0;
  for (const p of pieces) for (const t of p.tri) {
    const face = unitaire(croix(sous(t[1], t[0]), sous(t[2], t[0])));
    for (let i = 0; i < 3; i++) {
      const k = cle(t[i]), n = t[i + 3], precedents = sommets.get(k) || [];
      if (precedents.some(v => scal(v.n, n) > 1 - 1e-8 && scal(v.face, face) < .999)) lisses++;
      precedents.push({ n, face }); sommets.set(k, precedents);
    }
  }
  assert.ok(lisses >= 5, `normales lissées partagées : ${lisses}`);
}

// Vérification indépendante du signe des volumes fermés, même si leurs faces
// sont réparties entre plusieurs matières/couleurs. Les feuilles ouvertes sont admises.
function verifierVolumes(pieces) {
  const tris = pieces.flatMap(p => p.tri), parents = tris.map((_, i) => i), aretes = new Map();
  function racine(i) { while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; } return i; }
  for (let i = 0; i < tris.length; i++) for (let j = 0; j < 3; j++) {
    const a = cle(tris[i][j]), b = cle(tris[i][(j + 1) % 3]);
    const k = a < b ? `${a}|${b}` : `${b}|${a}`, sens = a < b ? 1 : -1;
    if (aretes.has(k)) {
      const e = aretes.get(k); parents[racine(i)] = racine(e.face); e.nombre++; e.sens += sens;
    } else aretes.set(k, { face: i, nombre: 1, sens });
  }
  const composantes = new Map();
  for (let i = 0; i < tris.length; i++) {
    const r = racine(i);
    if (!composantes.has(r)) composantes.set(r, { faces: [], fermee: true });
    composantes.get(r).faces.push(tris[i]);
  }
  for (const e of aretes.values()) {
    if (e.nombre !== 2 || e.sens !== 0) composantes.get(racine(e.face)).fermee = false;
  }
  let fermes = 0;
  for (const c of composantes.values()) if (c.fermee) {
    const origine = c.faces[0][0];
    const volume = c.faces.reduce((s, t) => s + scal(sous(t[0], origine),
      croix(sous(t[1], origine), sous(t[2], origine))) / 6, 0);
    assert.ok(volume > 1e-12, `volume fermé orienté vers l'intérieur ou nul : ${volume}`);
    fermes++;
  }
  assert.ok(fermes > 0, 'au moins un volume fermé pour le bois ou les bouquets');
}

const modeles = new Map();
for (const graine of graines) for (let niveau = 0; niveau < 3; niveau++) {
  const pieces = C.creer({ graine, niveau }); modeles.set(`${graine}/${niveau}`, pieces);
  verifier(`graine ${graine}, niveau ${niveau} : contrat, NaN, normales, faces et budget`, () => contrat(pieces, niveau));
  verifier(`graine ${graine}, niveau ${niveau} : cotes et houppier en volume`, () => cotes(pieces));
}

for (let niveau = 0; niveau < 3; niveau++) {
  verifier(`niveau ${niveau} : normales lissées`, () => verifierLissage(modeles.get(`42/${niveau}`)));
  verifier(`niveau ${niveau} : volumes fermés orientés vers l'extérieur`, () => verifierVolumes(modeles.get(`42/${niveau}`)));
  verifier(`niveau ${niveau} : déterminisme et variation de la graine`, () => {
    const C2 = charger();
    for (const graine of graines) {
      const attendu = empreinte(modeles.get(`${graine}/${niveau}`));
      assert.equal(empreinte(C.creer({ graine, niveau })), attendu, `répétition graine ${graine}`);
      assert.equal(empreinte(C2.creer({ graine, niveau })), attendu, `nouveau contexte graine ${graine}`);
    }
    assert.equal(new Set(graines.map(g => empreinte(modeles.get(`${g}/${niveau}`)))).size, graines.length,
      'les quatre graines produisent quatre arbres différents');
  });
}

verifier('budgets strictement décroissants sans déplacer l’arbre', () => {
  for (const graine of graines) {
    const niveaux = [0, 1, 2].map(n => modeles.get(`${graine}/${n}`));
    assert.ok(nombre(niveaux[0]) > nombre(niveaux[1]) && nombre(niveaux[1]) > nombre(niveaux[2]));
    const b0 = boite(niveaux[0]);
    for (const pieces of niveaux.slice(1)) {
      const b = boite(pieces);
      for (const k of [0, 2]) {
        assert.ok(Math.abs((b.min[k] + b.max[k] - b0.min[k] - b0.max[k]) / 2) < 2,
          `centre du houppier stable, axe ${k}`);
      }
    }
  }
});

verifier('options omises/nulles et niveaux non finis : défaut sain', () => {
  const defaut = empreinte(C.creer());
  assert.equal(empreinte(C.creer({})), defaut);
  assert.equal(empreinte(C.creer(null)), defaut);
  for (const niveau of [undefined, NaN, Infinity, -Infinity]) {
    assert.equal(empreinte(C.creer({ graine: 42, niveau })), empreinte(modeles.get('42/0')));
  }
  assert.equal(empreinte(C.creer({ graine: 42, niveau: -3 })), empreinte(modeles.get('42/0')));
  assert.equal(empreinte(C.creer({ graine: 42, niveau: 9 })), empreinte(modeles.get('42/2')));
});

verifier('graine normalisée sur 32 bits', () => {
  for (let niveau = 0; niveau < 3; niveau++) {
    assert.equal(empreinte(C.creer({ graine: 4294967297, niveau })), empreinte(modeles.get(`1/${niveau}`)));
    assert.equal(empreinte(C.creer({ graine: 42.8, niveau })), empreinte(modeles.get(`42/${niveau}`)));
    assert.equal(empreinte(C.creer({ graine: -1, niveau })), empreinte(C.creer({ graine: 4294967295, niveau })));
  }
});

verifier('options intactes et résultats indépendants entre appels', () => {
  const options = Object.freeze({ graine: 42, niveau: 0 }), attendu = empreinte(modeles.get('42/0'));
  const pieces = C.creer(options);
  assert.equal(empreinte(pieces), attendu);
  pieces[0].tri[0][0][0] += 100;
  pieces[0].couleur[0] = 1;
  assert.equal(empreinte(C.creer(options)), attendu, 'aucune mémoire mutable partagée');
  assert.deepEqual(options, { graine: 42, niveau: 0 });
});

const triangles = [0, 1, 2].map(n => nombre(modeles.get(`42/${n}`)));
console.log(`\n${reussis}/${reussis + echecs} vérifications chêne réussies — triangles N0/N1/N2 : ${triangles.join(' / ')}`);
if (echecs) process.exitCode = 1;
