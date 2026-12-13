// Collines boisées : contrat autonome, cotes, raccords et déterminisme.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import test from 'node:test';

const source = readFileSync(new URL('../src/poste/lointains.js', import.meta.url), 'utf8');
const maths = Object.create(Math);
maths.random = () => { throw new Error('Le générateur ne doit pas utiliser Math.random'); };
const contexte = vm.createContext({ Math: maths, BITUME: { temoin: 17 } });
vm.runInContext(source, contexte, { filename: 'lointains.js', timeout: 5000 });
const creer = contexte.BITUME.poste.lointains.creer;
const plans = creer();
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const base = empreinte(plans);
const soustraire = (a, b) => a.map((v, i) => v - b[i]);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scalaire = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cle = p => p.map(v => Math.round(v * 1e7)).join(',');
const ecartAngle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const degre = Math.PI / 180;

function sommets(piece) {
  const uniques = new Map();
  for (const tri of piece.tri) for (let i = 0; i < 3; i++) uniques.set(cle(tri[i]), tri[i]);
  return [...uniques.values()];
}

test('chargement autonome et trois pièces conformes au contrat', () => {
  assert.equal(contexte.BITUME.temoin, 17);
  assert.equal(typeof creer, 'function');
  assert.equal(plans.length, 3);
  assert.equal(new Set(plans.map(p => p.nom)).size, 3);
  const couleurs = [[0.060, 0.066, 0.022], [0.085, 0.086, 0.045], [0.125, 0.120, 0.095]];
  for (const [i, piece] of plans.entries()) {
    assert.match(piece.nom, /^poste-lointains-/);
    assert.equal(piece.groupe, 'lointains');
    assert.equal(piece.mat, [27.25, 27.25, 18][i]);
    assert.deepEqual(Array.from(piece.couleur), couleurs[i]);
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0);
  }
});

test('budget global de 26 000 triangles', () => {
  const total = plans.reduce((s, piece) => s + piece.tri.length, 0);
  assert.ok(total > 0 && total <= 26000, `${total} triangles`);
});

test('aucune coordonnée non finie, aucun triangle dégénéré, normales unitaires et orientées', () => {
  for (const piece of plans) for (const tri of piece.tri) {
    assert.equal(tri.length, 6);
    for (const vecteur of tri) {
      assert.equal(vecteur.length, 3);
      assert.ok(vecteur.every(Number.isFinite), 'vecteur non fini');
    }
    const normaleFace = croix(soustraire(tri[1], tri[0]), soustraire(tri[2], tri[0]));
    assert.ok(Math.hypot(...normaleFace) > 1e-8, 'triangle dégénéré');
    for (let i = 3; i < 6; i++) {
      assert.ok(Math.abs(Math.hypot(...tri[i]) - 1) < 1e-9, 'normale non unitaire');
      assert.ok(scalaire(normaleFace, tri[i]) > 0, 'normale opposée au sens direct de la face');
    }
  }
});

test('normales lissées aux sommets partagés de la pente', () => {
  let partages = 0;
  for (const piece of plans) {
    const normales = new Map();
    for (const tri of piece.tri) for (let i = 0; i < 3; i++) {
      // Une fermeture sous le terrain peut conserver une arête de pied nette.
      if (tri[i][1] <= 0) continue;
      const k = cle(tri[i]);
      const precedente = normales.get(k);
      if (precedente) {
        assert.ok(scalaire(precedente, tri[i + 3]) > 1 - 1e-9, `rupture de normale à ${k}`);
        partages++;
      } else normales.set(k, tri[i + 3]);
    }
  }
  assert.ok(partages > 1000, 'la pente doit partager et lisser ses sommets');
});

test('déterminisme, variation des graines et absence de cache mutable partagé', () => {
  const options = Object.freeze({ graine: 4294967295, rayon: 420, hauteur: 100, secteur: 1.15 });
  const premier = creer(options);
  const attendu = empreinte(premier);
  assert.equal(empreinte(creer(options)), attendu);
  assert.notEqual(empreinte(creer({ ...options, graine: 42 })), attendu);
  assert.equal(empreinte(creer()), base);
  premier[0].tri[0][0][0] += 10;
  premier[0].couleur[0] = 0;
  assert.equal(empreinte(creer(options)), attendu, 'un appel antérieur ne doit pas altérer un suivant');
  assert.equal(empreinte(plans), base);
});

test('raccord continu sur 360 degrés, sans couture ouverte au-dessus du pied', () => {
  for (const piece of plans) {
    const aretes = new Map();
    const cases = new Uint8Array(72);
    let volume = 0;
    for (const tri of piece.tri) volume += scalaire(tri[0], croix(tri[1], tri[2])) / 6;
    assert.ok(volume > 0, 'le volume signé doit être positif : faces vers l’extérieur');
    for (const tri of piece.tri) for (let i = 0; i < 3; i++) {
      const a = tri[i], b = tri[(i + 1) % 3];
      const ka = cle(a), kb = cle(b);
      const k = ka < kb ? `${ka}>${kb}` : `${kb}>${ka}`;
      const entree = aretes.get(k) || { nombre: 0, sens: 0, a, b };
      entree.nombre++;
      entree.sens += ka < kb ? 1 : -1;
      aretes.set(k, entree);
      const angle = (Math.atan2(a[2], a[0]) + 2 * Math.PI) % (2 * Math.PI);
      cases[Math.min(71, Math.floor(angle / (5 * degre)))] = 1;
    }
    assert.ok(cases.every(Boolean), 'une portion angulaire de la couronne manque');
    for (const arete of aretes.values()) {
      assert.ok(arete.nombre <= 2, 'arête non-manifold');
      assert.equal(arete.nombre, 2, 'la couronne et son dessous doivent être fermés');
      assert.equal(arete.sens, 0, 'faces voisines orientées dans le même sens le long de leur arête');
    }
  }
});

test('cotes des trois plans en mètres : rayons 420 / 620 / 900 et hauteurs bornées', () => {
  for (const [i, piece] of plans.entries()) {
    const points = sommets(piece), rayon = [420, 620, 900][i];
    const rayons = points.map(p => Math.hypot(p[0], p[2]));
    const ys = points.map(p => p[1]);
    assert.ok(Math.abs(Math.min(...rayons) - rayon * 0.78) < 1e-6, 'pied intérieur');
    assert.ok(Math.abs(Math.max(...rayons) - rayon * 1.22) < 1e-6, 'pied extérieur');
    assert.equal(Math.min(...ys), -12);
    assert.ok(Math.max(...ys) >= 35 && Math.max(...ys) <= 120, 'crêtes entre 35 et 120 m');
    const crete = Array(360).fill(-Infinity);
    for (const p of points) {
      const angle = (Math.atan2(p[2], p[0]) + 2 * Math.PI) % (2 * Math.PI);
      const secteur = Math.min(359, Math.floor(angle / degre));
      crete[secteur] = Math.max(crete[secteur], p[1]);
    }
    assert.ok(crete.every(h => h >= 35 && h <= 120), 'la crête reste dans ses cotes sur 360°');
    assert.ok(Math.max(...crete) - Math.min(...crete) > 8, 'reliefs irréguliers attendus');
  }
});

test('rayon et plafond de hauteur personnalisables, sans dépasser le budget', () => {
  const personnalise = creer({ graine: 7123, rayon: 630, hauteur: 60, secteur: -2.2 });
  assert.ok(personnalise.reduce((n, p) => n + p.tri.length, 0) <= 26000);
  for (const [i, piece] of personnalise.entries()) {
    const points = sommets(piece), rayon = [420, 620, 900][i] * 1.5;
    for (const p of points) {
      assert.ok(p.every(Number.isFinite));
      const r = Math.hypot(p[0], p[2]);
      assert.ok(r >= rayon * 0.78 - 1e-6 && r <= rayon * 1.22 + 1e-6);
      assert.ok(p[1] >= -12 && p[1] <= 60 + 1e-9, 'plafond de 60 m');
    }
  }
});

test('creux solaire local sur environ 25°, commun aux trois plans, en radians depuis +X', () => {
  const a = creer({ graine: 173, secteur: 0 });
  const b = creer({ graine: 173, secteur: Math.PI });
  for (let plan = 0; plan < 3; plan++) {
    let plusGrandEcart = 0, abaissement = 0, modifications = 0;
    for (let t = 0; t < a[plan].tri.length; t++) for (let v = 0; v < 3; v++) {
      const p = a[plan].tri[t][v], q = b[plan].tri[t][v];
      const angle = Math.atan2(p[2], p[0]);
      const d0 = Math.abs(ecartAngle(angle, 0));
      const d180 = Math.abs(ecartAngle(angle, Math.PI));
      if (Math.abs(p[1] - q[1]) > 1e-7) {
        assert.ok(Math.min(d0, d180) <= 12.6 * degre, 'le creux déborde de son secteur');
        if (d0 < Math.PI / 2) {
          plusGrandEcart = Math.max(plusGrandEcart, d0);
          modifications++;
        }
      }
      if (d0 < 1 * degre) abaissement = Math.max(abaissement, q[1] - p[1]);
    }
    assert.ok(modifications > 30, 'creux absent');
    assert.ok(2 * plusGrandEcart >= 22 * degre && 2 * plusGrandEcart <= 25.2 * degre,
      `largeur du creux ${(2 * plusGrandEcart / degre).toFixed(2)}°`);
    assert.ok(abaissement > 8, `plan ${plan + 1} : le soleil exige un creux réel`);
  }
});

test('paramètres non finis ramenés aux valeurs par défaut', () => {
  const invalide = creer({ graine: NaN, rayon: Infinity, hauteur: NaN, secteur: NaN });
  assert.equal(empreinte(invalide), base);
  const petit = creer({ rayon: -1, hauteur: -1 });
  for (const [i, piece] of petit.entries()) {
    const rayon = [420, 620, 900][i] * 200 / 420;
    for (const tri of piece.tri) for (let v = 0; v < 3; v++) {
      assert.ok(tri[v].every(Number.isFinite));
      assert.ok(Math.hypot(tri[v][0], tri[v][2]) <= 1.22 * rayon + 1e-6);
      assert.ok(tri[v][1] <= 35 + 1e-9);
    }
  }
});

test('normales orientées aussi aux rayons et hauteurs limites, avec plusieurs graines', () => {
  // Les petites couronnes raidissent les cimes ; les très grandes aplatissent
  // les pieds. Ces deux cas exposent des défauts invisibles au rayon par défaut.
  const cas = [
    { graine: 0, rayon: 200, hauteur: 35, secteur: Math.PI - 1e-10 },
    { graine: 1, rayon: 200, hauteur: 120, secteur: -Math.PI + 1e-10 },
    { graine: 42, rayon: 5000, hauteur: 35, secteur: -2 * Math.PI },
    { graine: 4294967295, rayon: 200, hauteur: 120, secteur: 17 * Math.PI },
    { graine: 7721, rayon: 5000, hauteur: 120, secteur: 1e10 }
  ];
  for (const options of cas) for (const piece of creer(options)) for (const tri of piece.tri) {
    const normaleFace = croix(soustraire(tri[1], tri[0]), soustraire(tri[2], tri[0]));
    assert.ok(Math.hypot(...normaleFace) > 1e-8);
    for (const vecteur of tri) assert.ok(vecteur.every(Number.isFinite));
    for (let i = 3; i < 6; i++) {
      assert.ok(Math.abs(Math.hypot(...tri[i]) - 1) < 1e-9);
      assert.ok(scalaire(normaleFace, tri[i]) > 0,
        `normale opposée : ${piece.nom}, options ${JSON.stringify(options)}`);
    }
  }
});

test('le creux et ses normales restent continus au passage de −π à +π', () => {
  const avant = creer({ graine: 42, secteur: Math.PI - 1e-10 });
  const apres = creer({ graine: 42, secteur: -Math.PI + 1e-10 });
  for (let p = 0; p < avant.length; p++) for (let t = 0; t < avant[p].tri.length; t++) {
    for (let v = 0; v < 6; v++) for (let axe = 0; axe < 3; axe++) {
      assert.ok(Math.abs(avant[p].tri[t][v][axe] - apres[p].tri[t][v][axe]) < 1e-6,
        'rupture à la coupure angulaire');
    }
  }
  assert.equal(empreinte(creer({ secteur: Math.PI })), empreinte(creer({ secteur: -Math.PI })));
});
