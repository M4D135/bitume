import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/aileron-arriere.js', import.meta.url), 'utf8');
const prefixe = 'poste-aileron-arriere-';
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
let controles = 0;
function verifier(nom, fn) { fn(); controles++; console.log('ok ' + nom); }
const proche = (a, b, e = 1e-8) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b} (±${e})`);
const empreinte = valeur => createHash('sha256').update(JSON.stringify(valeur)).digest('hex');
const sub = (a, b) => a.map((v, k) => v - b[k]);
const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const cle = (p, facteur = 1e9) => p.map(v => Math.round(v * facteur)).join(',');
const sommets = pieces => pieces.flatMap(p => p.tri.flatMap(t => t.slice(0, 3)));
function bornes(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of sommets(pieces)) for (let k = 0; k < 3; k++) {
    min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]);
  }
  return { min, max, taille: max.map((v, k) => v - min[k]) };
}
function charger() {
  const interdit = () => { throw new Error('Accès externe ou non déterministe'); };
  const maths = Object.create(Math);
  Object.defineProperty(maths, 'random', { value: interdit });
  const temoin = { intact: true }, dejaPresent = { intact: true };
  const contexte = vm.createContext({ BITUME: { temoin, poste: { dejaPresent } }, Math: maths, Date: interdit });
  for (const nom of ['window', 'document', 'navigator', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket', 'require', 'performance']) {
    Object.defineProperty(contexte, nom, { get: interdit, configurable: true });
  }
  vm.runInContext(source, contexte, { filename: 'aileron-arriere.js', timeout: 5000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.dejaPresent, dejaPresent);
  assert.equal(typeof contexte.BITUME.poste['aileron-arriere'].creer, 'function');
  return { contexte, module: contexte.BITUME.poste['aileron-arriere'] };
}

// Vérification topologique par coordonnées, indépendante de la façon de créer
// les maillages. Chaque composante doit être fermée et orientée vers l'extérieur.
function verifierSolides(piece) {
  const parents = piece.tri.map((_, i) => i), aretes = new Map();
  const racine = i => { while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; } return i; };
  const reunir = (a, b) => { parents[racine(a)] = racine(b); };
  piece.tri.forEach((t, i) => {
    for (let j = 0; j < 3; j++) {
      const a = cle(t[j]), b = cle(t[(j + 1) % 3]);
      assert.notEqual(a, b, `${piece.nom} : arête nulle après quantification`);
      const nom = a < b ? a + '|' + b : b + '|' + a;
      const edge = aretes.get(nom) || { faces: [], sens: 0 };
      edge.faces.push(i); edge.sens += a < b ? 1 : -1; aretes.set(nom, edge);
    }
  });
  for (const edge of aretes.values()) {
    assert.equal(edge.faces.length, 2, `${piece.nom} : arête ouverte ou non-manifold`);
    assert.equal(edge.sens, 0, `${piece.nom} : faces adjacentes de même sens`);
    reunir(edge.faces[0], edge.faces[1]);
  }
  const composantes = new Map();
  piece.tri.forEach((t, i) => {
    const r = racine(i), c = composantes.get(r) || { origine: t[0], volume: 0, faces: 0, triangles: [] };
    c.volume += dot(sub(t[0], c.origine), cross(sub(t[1], c.origine), sub(t[2], c.origine))) / 6;
    c.faces++; c.triangles.push(t); composantes.set(r, c);
  });
  for (const c of composantes.values()) {
    assert.ok(c.faces >= 4, `${piece.nom} : solide incomplet`);
    assert.ok(c.volume > 1e-14, `${piece.nom} : volume nul ou faces rentrantes (${c.volume})`);
  }
  return [...composantes.values()];
}

// Distance géométrique point-triangle : détecte une vis suspendue lorsqu'une
// rondelle disparaît au niveau simplifié. La tolérance est de 0,3 millimètre.
function toucheTriangle(p, t, tolerance = 0.0003) {
  const [a, b, c] = t;
  for (let k = 0; k < 3; k++) if (p[k] < Math.min(a[k], b[k], c[k]) - tolerance || p[k] > Math.max(a[k], b[k], c[k]) + tolerance) return false;
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), n = cross(ab, ac);
  const d = dot(ap, n), carre = tolerance * tolerance;
  if (d * d > carre * dot(n, n)) return false;
  const aa = dot(ab, ab), cc = dot(ac, ac), bc = dot(ab, ac), pa = dot(ap, ab), pc = dot(ap, ac);
  const det = aa * cc - bc * bc, u = (cc * pa - bc * pc) / det, v = (aa * pc - bc * pa) / det;
  if (u >= 0 && v >= 0 && u + v <= 1) return true;
  for (const [debut, fin] of [[a, b], [b, c], [c, a]]) {
    const segment = sub(fin, debut), versPoint = sub(p, debut);
    const fraction = Math.max(0, Math.min(1, dot(versPoint, segment) / dot(segment, segment)));
    const ecart = versPoint.map((valeur, k) => valeur - fraction * segment[k]);
    if (dot(ecart, ecart) <= carre) return true;
  }
  return false;
}

const { contexte, module: aileron } = charger();
const niveaux = [aileron.creer({ niveau: 0 }), aileron.creer({ niveau: 1 })];
const nombres = niveaux.map(p => p.reduce((n, piece) => n + piece.tri.length, 0));
const trouver = (pieces, nom) => {
  const p = pieces.find(piece => piece.nom === prefixe + nom);
  assert.ok(p, 'Pièce absente : ' + nom); return p;
};

verifier('chargement autonome, registre conservé, construction synchrone et options par défaut', () => {
  assert.ok(niveaux.every(Array.isArray));
  const attendu = empreinte(niveaux[0]);
  for (const options of [undefined, null, {}, { niveau: undefined }]) assert.equal(empreinte(aileron.creer(options)), attendu);
  const cles = Object.keys(contexte.BITUME).sort();
  assert.deepEqual(cles, ['poste', 'temoin']);
  vm.runInContext(source, contexte, { timeout: 5000 });
  assert.equal(empreinte(contexte.BITUME.poste['aileron-arriere'].creer()), attendu);
});

verifier('niveaux invalides refusés sans modifier les appels suivants', () => {
  const attendu = empreinte(niveaux[0]);
  for (const niveau of [-1, 2, 0.5, '0', '1', null, NaN, Infinity, false]) {
    assert.throws(() => aileron.creer({ niveau }), e => e.name === 'RangeError', 'niveau=' + niveau);
  }
  assert.equal(empreinte(aileron.creer()), attendu);
});

for (let niveau = 0; niveau <= 1; niveau++) {
  const pieces = niveaux[niveau];
  verifier(`niveau ${niveau} : contrat des pièces, couleurs linéaires et budget`, () => {
    assert.ok(pieces.length >= 10);
    const noms = new Set();
    for (const p of pieces) {
      assert.match(p.nom, /^poste-aileron-arriere-[a-z0-9-]+$/);
      assert.ok(!noms.has(p.nom), 'Nom de pièce dupliqué'); noms.add(p.nom);
      assert.equal(p.groupe, 'aileron-arriere');
      assert.ok(matieres.has(p.mat), `${p.nom} : matière inconnue`);
      assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3);
      assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
      assert.ok(Array.isArray(p.tri) && p.tri.length > 0);
    }
    assert.ok(nombres[niveau] > 0 && nombres[niveau] <= [7000, 900][niveau], `${nombres[niveau]} triangles`);
    if (niveau === 1) assert.ok(nombres[1] < nombres[0], 'Le niveau 1 doit simplifier le modèle');
  });

  verifier(`niveau ${niveau} : aucun NaN, triangles non dégénérés, normales unitaires et cohérentes`, () => {
    for (const p of pieces) for (const t of p.tri) {
      assert.ok(Array.isArray(t) && t.length === 6, p.nom);
      for (const v of t) assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), p.nom);
      const normaleFace = cross(sub(t[1], t[0]), sub(t[2], t[0])), aireDouble = Math.hypot(...normaleFace);
      assert.ok(aireDouble > 1e-14, `${p.nom} : triangle dégénéré`);
      for (const n of t.slice(3)) {
        proche(Math.hypot(...n), 1);
        assert.ok(dot(normaleFace, n) / aireDouble > 1e-8, `${p.nom} : normale retournée ou tangente`);
      }
    }
  });

  verifier(`niveau ${niveau} : surfaces fermées et volume positif de chaque solide`, () => {
    for (const p of pieces) verifierSolides(p);
    assert.ok(verifierSolides(trouver(pieces, 'boulons')).length >= 8, 'La visserie ne doit pas devenir une seule forme symbolique');
  });

  verifier(`niveau ${niveau} : chaque boulon repose sur une pièce ou sa rondelle`, () => {
    const supports = pieces.filter(p => !p.nom.includes('boulon')).flatMap(p => p.tri);
    const boulons = verifierSolides(trouver(pieces, 'boulons'));
    for (let i = 0; i < boulons.length; i++) {
      const points = new Map();
      for (const t of boulons[i].triangles) for (const p of t.slice(0, 3)) points.set(cle(p), p);
      assert.ok([...points.values()].some(p => supports.some(t => toucheTriangle(p, t))), `Boulon ${i} suspendu à plus de 0,3 mm de son appui`);
    }
  });

  verifier(`niveau ${niveau} : cotes en mètres, implantation derrière l'essieu et symétrie`, () => {
    const b = bornes(pieces);
    assert.ok(b.min[0] >= -2.25 && b.min[0] <= -2.20);
    assert.ok(b.max[0] >= -1.50 && b.max[0] < -1.35);
    assert.ok(b.min[1] >= 0.27 && b.min[1] <= 0.31);
    assert.ok(b.max[1] >= 1.12 && b.max[1] <= 1.15);
    assert.ok(b.taille[2] >= 1.33 && b.taille[2] <= 1.38);
    proche(b.min[2], -b.max[2]);
    const points = sommets(pieces), ensemble = new Set(points.map(p => cle(p, 1e8)));
    for (const p of points) assert.ok(ensemble.has(cle([p[0], p[1], -p[2]], 1e8)), 'Sommet sans symétrique : ' + p);
  });

  verifier(`niveau ${niveau} : deux plans profilés, dérives arrondies, double mât et bord relevé`, () => {
    const principal = trouver(pieces, 'plan-principal'), volet = trouver(pieces, 'volet');
    const a = bornes([principal]), v = bornes([volet]), fuite = bornes([trouver(pieces, 'bord-fuite')]);
    assert.ok(a.taille[2] > 1.25 && v.taille[2] > 1.25);
    assert.ok(v.max[1] > a.max[1] + 0.04 && v.min[0] < a.min[0] - 0.08);
    assert.ok(v.max[0] < a.max[0] - 0.12, 'Le volet doit être en arrière du plan principal');
    assert.ok(fuite.max[1] > v.max[1] + 0.005 && fuite.taille[2] > 1.25);
    for (const nom of ['derive-gauche', 'derive-droite']) {
      const p = trouver(pieces, nom), b = bornes([p]);
      assert.ok(b.taille[0] > 0.45 && b.taille[0] < 0.65);
      assert.ok(b.taille[1] > 0.35 && b.taille[1] < 0.50);
      assert.ok(b.taille[2] >= 0.006 && b.taille[2] <= 0.025, 'Dérive trop épaisse');
      const profil = new Set(sommets([p]).map(s => cle([s[0], s[1], 0])));
      assert.ok(profil.size >= 8, 'Les coins des dérives doivent être arrondis');
    }
    const gauche = bornes([trouver(pieces, 'mat-gauche')]), droit = bornes([trouver(pieces, 'mat-droit')]);
    assert.ok(gauche.max[2] < -0.02 && droit.min[2] > 0.02, 'Fente centrale conservée entre les deux mâts');
    for (const b of [gauche, droit]) assert.ok(b.min[1] < 0.33 && b.max[1] > a.min[1] - 0.02);
    for (const p of [principal, volet]) {
      let lisse = 0;
      for (const t of p.tri) {
        const n = cross(sub(t[1], t[0]), sub(t[2], t[0])), longueur = Math.hypot(...n);
        if (t.slice(3).some(vv => dot(n, vv) / longueur < 0.99999)) lisse++;
      }
      assert.ok(lisse >= 12, `${p.nom} : absence de normales lissées sur le profil`);
    }
  });

  verifier(`niveau ${niveau} : déterminisme, options intactes et résultats indépendants`, () => {
    const attendu = empreinte(pieces), options = Object.freeze({ niveau, temoin: Object.freeze({ valeur: 23 }) });
    const avant = JSON.stringify(options);
    assert.equal(empreinte(aileron.creer(options)), attendu);
    assert.equal(empreinte(charger().module.creer({ niveau })), attendu);
    assert.equal(JSON.stringify(options), avant);
    const modifiable = aileron.creer(options);
    modifiable[0].tri[0][0][0] = 123;
    modifiable[0].tri[0][3][1] = -999;
    modifiable[0].couleur[0] = -1;
    modifiable.pop();
    assert.equal(empreinte(aileron.creer(options)), attendu, 'Un appel ne doit pas partager ses tableaux avec le suivant');
  });
}

verifier('la simplification conserve les enveloppes des éléments principaux', () => {
  for (const nom of ['plan-principal', 'volet', 'derive-gauche', 'derive-droite', 'mat-gauche', 'mat-droit', 'bord-fuite']) {
    const a = bornes([trouver(niveaux[0], nom)]), b = bornes([trouver(niveaux[1], nom)]);
    for (let k = 0; k < 3; k++) { proche(a.min[k], b.min[k], 0.01); proche(a.max[k], b.max[k], 0.01); }
  }
});

console.log(`Aileron arrière : ${controles} contrôles réussis ; niveau 0 = ${nombres[0]}, niveau 1 = ${nombres[1]} triangles.`);
