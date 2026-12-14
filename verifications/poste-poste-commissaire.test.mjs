import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const fichier = new URL('../src/poste/poste-commissaire.js', import.meta.url);
const source = readFileSync(fichier, 'utf8');
const PREFIXE = 'poste-poste-commissaire-';
const EPS = 1e-8;

// Aucun environnement de navigateur ou service extérieur ne doit être nécessaire,
// y compris pour la création du module et pour ses deux niveaux de détail.
function charger() {
  const temoin = Object.freeze({ intact: true });
  const registre = { temoin };
  const B = { poste: registre, temoin };
  const maths = Object.create(null, Object.getOwnPropertyDescriptors(Math));
  Object.defineProperty(maths, 'random', {
    value() { throw new Error('Math.random interdit'); },
  });
  const contexte = { BITUME: B, Math: Object.freeze(maths) };
  for (const nom of [
    'window', 'document', 'navigator', 'Image', 'ImageBitmap', 'ImageData',
    'OffscreenCanvas', 'fetch', 'XMLHttpRequest', 'WebSocket', 'Worker',
    'localStorage', 'sessionStorage', 'requestAnimationFrame', 'setTimeout',
    'setInterval', 'Date', 'performance', 'crypto', 'require', 'module', 'process',
  ]) {
    Object.defineProperty(contexte, nom, {
      enumerable: true,
      get() { throw new Error(`${nom} interdit dans la géométrie`); },
    });
  }
  const cles = Object.keys(contexte).sort();
  vm.createContext(contexte, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext(source, contexte, { filename: fichier.pathname, timeout: 5000 });
  assert.equal(contexte.BITUME, B, 'le registre BITUME existant est conservé');
  assert.equal(B.poste, registre, 'les autres modules poste sont conservés');
  assert.equal(B.poste.temoin, temoin);
  assert.equal(B.temoin, temoin);
  assert.deepEqual(Object.keys(contexte).sort(), cles, 'aucune autre globale');
  assert.deepEqual(Object.keys(B.poste).sort(), ['poste-commissaire', 'temoin']);
  const api = B.poste['poste-commissaire'];
  assert.deepEqual(Object.keys(api), ['creer']);
  assert.equal(typeof api.creer, 'function');
  return api;
}

function bilan(pieces) {
  let triangles = 0;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of pieces) {
    triangles += p.tri.length;
    for (const tri of p.tri) {
      for (let i = 0; i < 3; i++) {
        for (let k = 0; k < 3; k++) {
          min[k] = Math.min(min[k], tri[i][k]);
          max[k] = Math.max(max[k], tri[i][k]);
        }
      }
    }
  }
  return { triangles, min, max };
}

function approx(obtenu, attendu, message) {
  assert.ok(Math.abs(obtenu - attendu) <= EPS,
    `${message} : ${obtenu}, attendu ${attendu}`);
}

const api = charger();
const modeles = [0, 1].map(niveau => api.creer(Object.freeze({ niveau })));
const bilans = modeles.map(bilan);

test('module autonome, sans dépendance, image, DOM, réseau ni hasard ambiant', () => {
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n\r]*/g, '');
  assert.doesNotMatch(code, /\b(?:import|export)\s|\brequire\s*\(/);
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  const autonome = {};
  vm.runInNewContext(source, autonome, { timeout: 5000 });
  assert.equal(typeof autonome.BITUME.poste['poste-commissaire'].creer, 'function');
  assert.deepEqual(Object.keys(autonome), ['BITUME']);
  for (const niveau of [0, 1]) {
    assert.ok(charger().creer(Object.freeze({ niveau })).length > 0);
  }
});

test('niveau 0 par défaut, sans modification des options', () => {
  assert.equal(JSON.stringify(api.creer()), JSON.stringify(modeles[0]));
  const options = Object.freeze({ niveau: 1 });
  assert.equal(JSON.stringify(api.creer(options)), JSON.stringify(modeles[1]));
  assert.deepEqual(options, { niveau: 1 });
});

for (const niveau of [0, 1]) {
  const pieces = modeles[niveau];
  test(`niveau ${niveau} : format des pièces et couleurs linéaires`, () => {
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set();
    for (const p of pieces) {
      assert.deepEqual(Object.keys(p).sort(), ['couleur', 'groupe', 'mat', 'nom', 'tri']);
      assert.equal(typeof p.nom, 'string');
      assert.ok(p.nom.startsWith(PREFIXE) && p.nom.length > PREFIXE.length, p.nom);
      assert.ok(!noms.has(p.nom), `nom dupliqué : ${p.nom}`);
      noms.add(p.nom);
      assert.equal(p.groupe, 'poste-commissaire');
      assert.equal(typeof p.mat, 'number');
      assert.ok(Number.isFinite(p.mat));
      assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3);
      for (const c of p.couleur) {
        assert.ok(Number.isFinite(c) && c >= 0 && c <= 1, `${p.nom} : couleur`);
      }
      assert.ok(Array.isArray(p.tri) && p.tri.length > 0, `${p.nom} : triangles`);
    }
  });

  test(`niveau ${niveau} : coordonnées finies, normales unitaires et sens direct`, () => {
    for (const p of pieces) {
      for (const [i, tri] of p.tri.entries()) {
        const lieu = `${p.nom} triangle ${i}`;
        assert.ok(Array.isArray(tri) && tri.length === 6, lieu);
        for (const v of tri) {
          assert.ok(Array.isArray(v) && v.length === 3, lieu);
          for (const x of v) assert.ok(Number.isFinite(x), `${lieu} : NaN/infini`);
        }
        const [a, b, c] = tri;
        const u = b.map((v, k) => v - a[k]);
        const v = c.map((w, k) => w - a[k]);
        const face = [
          u[1] * v[2] - u[2] * v[1],
          u[2] * v[0] - u[0] * v[2],
          u[0] * v[1] - u[1] * v[0],
        ];
        const aireDouble = Math.hypot(...face);
        assert.ok(aireDouble > 1e-12, `${lieu} : triangle dégénéré`);
        for (const n of tri.slice(3)) {
          assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6,
            `${lieu} : normale non unitaire`);
          const produit = face[0] * n[0] + face[1] * n[1] + face[2] * n[2];
          assert.ok(produit > aireDouble * 1e-7,
            `${lieu} : normale contraire au sens direct`);
        }
      }
    }
  });

  test(`niveau ${niveau} : budget et emprise de 3 × 2 m, pieds au sol`, () => {
    const { triangles, min, max } = bilans[niveau];
    assert.ok(triangles > 0 && triangles <= [8000, 900][niveau],
      `${triangles} triangles pour un plafond de ${[8000, 900][niveau]}`);
    approx(min[0], -1.5, 'bord gauche');
    approx(max[0], 1.5, 'bord droit');
    approx(min[2], -1, 'bord avant');
    approx(max[2], 1, 'bord arrière');
    approx(min[1], 0, 'pieds à y=0');
    assert.ok(max[1] >= 2.2 && max[1] <= 2.8, 'hauteur cohérente en mètres');
  });

  test(`niveau ${niveau} : matières principales et accessoires présents`, () => {
    const palettes = new Set(pieces.map(p => `${p.mat}:${p.couleur.join(',')}`));
    for (const [mat, couleur] of [
      [14.25, [0.56, 0.52, 0.45]],
      [14.25, [0.36, 0.035, 0.02]],
      [0.25, [0.27, 0.27, 0.265]],
      [7.25, [0.040, 0.036, 0.032]],
    ]) {
      assert.ok(palettes.has(`${mat}:${couleur.join(',')}`),
        `matière/couleur manquante : ${mat} [${couleur}]`);
    }
    const noms = pieces.map(p => p.nom).join(' ');
    for (const accessoire of ['tole', 'garde-corps', 'extincteur', 'pneu', 'sangle', 'drapeau']) {
      assert.ok(noms.includes(accessoire), `accessoire manquant : ${accessoire}`);
    }
  });

  test(`niveau ${niveau} : déterminisme entre appels, niveaux et contextes`, () => {
    const attendu = JSON.stringify(pieces);
    assert.equal(JSON.stringify(api.creer({ niveau })), attendu);
    api.creer({ niveau: 1 - niveau });
    assert.equal(JSON.stringify(api.creer({ niveau })), attendu);
    assert.equal(JSON.stringify(charger().creer({ niveau })), attendu);
  });

  test(`niveau ${niveau} : aucune mutation partagée entre créations`, () => {
    const instance = charger();
    const a = instance.creer({ niveau });
    const b = instance.creer({ niveau });
    const attendu = JSON.stringify(b);
    assert.notEqual(a, b);
    assert.notEqual(a[0], b[0]);
    assert.notEqual(a[0].tri, b[0].tri);
    assert.notEqual(a[0].couleur, b[0].couleur);
    a[0].tri[0][0][0] += 100;
    a[0].tri[0][3][0] += 10;
    a[0].couleur[0] = 0.123456;
    a[0].tri.pop();
    a.pop();
    assert.equal(JSON.stringify(b), attendu, 'la seconde création reste intacte');
    assert.equal(JSON.stringify(instance.creer({ niveau })), attendu,
      'les créations suivantes restent intactes');
  });

  test(`niveau ${niveau} : ouverture du poste tournée vers −z`, () => {
    // Intersections de trois rayons parallèles à z à hauteur d'observation.
    // Le dos ferme l'abri ; la façade centrale reste ouverte au-dessus du garde-corps.
    for (const x of [-0.3, 0, 0.3]) {
      const y = 1.55;
      const impacts = [];
      for (const p of pieces) {
        for (const [a, b, c] of p.tri) {
          const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
          if (Math.abs(den) < 1e-12) continue;
          const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / den;
          const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / den;
          const w = 1 - u - v;
          if (Math.min(u, v, w) >= -EPS) impacts.push(u * a[2] + v * b[2] + w * c[2]);
        }
      }
      assert.ok(impacts.some(z => z > 0.3), `dos absent à x=${x}`);
      assert.ok(!impacts.some(z => z < -0.2), `façade obstruée à x=${x}`);
    }
  });
}

test('niveau 1 allégé sans changement de dimensions', () => {
  assert.ok(bilans[1].triangles < bilans[0].triangles);
  for (let k = 0; k < 3; k++) {
    approx(bilans[1].min[k], bilans[0].min[k], `minimum axe ${k}`);
    approx(bilans[1].max[k], bilans[0].max[k], `maximum axe ${k}`);
  }
});
