import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/phare.js', import.meta.url), 'utf8');
const MATIERES = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const budgets = [9000, 900];
const interdire = nom => () => { throw new Error(`API interdite : ${nom}`); };
const math = Object.create(Math);
Object.defineProperty(math, 'random', { value: interdire('Math.random') });
Object.freeze(math);

function charger(BITUME) {
  const contexte = vm.createContext({ Math: math, ...(BITUME ? { BITUME } : {}) });
  for (const nom of ['document', 'window', 'fetch', 'XMLHttpRequest', 'WebSocket', 'Image', 'require', 'process']) {
    Object.defineProperty(contexte, nom, { get: interdire(nom), configurable: false });
  }
  vm.runInContext(source, contexte, { filename: 'src/poste/phare.js', timeout: 5000 });
  return contexte;
}

let controles = 0;
function verifier(nom, action) {
  action();
  controles++;
  console.log(`ok ${controles} - ${nom}`);
}

const proche = (a, b, epsilon = 1e-8, detail = '') =>
  assert.ok(Math.abs(a - b) <= epsilon, `${detail} : ${a} ≠ ${b}`);
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const compter = pieces => pieces.reduce((n, piece) => n + piece.tri.length, 0);
const soustraire = (a, b) => a.map((v, k) => v - b[k]);
const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const croiser = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const contexte = charger();
const creer = contexte.BITUME?.poste?.phare?.creer;
const modeles = [];

verifier('enregistrement autonome et préservation des modules déjà chargés', () => {
  assert.equal(typeof creer, 'function');
  const temoin = Object.freeze({ autre: true });
  const poste = { temoin };
  const B = { poste, simulation: temoin };
  const avecRegistre = charger(B);
  assert.equal(avecRegistre.BITUME, B);
  assert.equal(B.poste, poste);
  assert.equal(B.poste.temoin, temoin);
  assert.equal(B.simulation, temoin);
  assert.deepEqual(Object.keys(B).sort(), ['poste', 'simulation']);
  assert.deepEqual(Object.keys(B.poste).sort(), ['phare', 'temoin']);
});

verifier('création sans DOM, réseau, dépendance ni hasard global, avec options immuables', () => {
  for (let niveau = 0; niveau <= 1; niveau++) {
    const options = Object.freeze({ niveau, temoin: Object.freeze({ intact: 45 }) });
    const avant = JSON.stringify(options);
    const pieces = creer(options);
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    assert.equal(JSON.stringify(options), avant);
    modeles[niveau] = pieces;
  }
  assert.equal(empreinte(creer()), empreinte(modeles[0]), 'niveau 0 par défaut');
  assert.equal(empreinte(creer({})), empreinte(modeles[0]), 'options vides');
});

for (let niveau = 0; niveau <= 1; niveau++) {
  verifier(`niveau ${niveau} : pièces, matières et couleurs linéaires valides`, () => {
    const noms = new Set();
    for (const piece of modeles[niveau]) {
      assert.equal(typeof piece.nom, 'string');
      assert.match(piece.nom, /^poste-phare-.+/);
      assert.ok(!noms.has(piece.nom), `nom dupliqué : ${piece.nom}`);
      noms.add(piece.nom);
      assert.equal(piece.groupe, 'phare');
      assert.ok(MATIERES.has(piece.mat), `${piece.nom} : matière ${piece.mat}`);
      assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3, piece.nom);
      assert.ok(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), `${piece.nom} : couleur hors [0,1]`);
      assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${piece.nom} : pièce vide`);
    }
    assert.ok(modeles[niveau].some(piece => piece.mat === 23), 'granit présent');
  });

  verifier(`niveau ${niveau} : triangles finis, sans dégénérescence, normales unitaires et winding cohérent`, () => {
    let volumeSigne = 0;
    for (const piece of modeles[niveau]) {
      for (let i = 0; i < piece.tri.length; i++) {
        const tri = piece.tri[i], detail = `${piece.nom}, triangle ${i}`;
        assert.ok(Array.isArray(tri) && tri.length === 6, detail);
        for (const vecteur of tri) {
          assert.ok(Array.isArray(vecteur) && vecteur.length === 3, detail);
          assert.ok(vecteur.every(Number.isFinite), `${detail} : NaN/Infini`);
        }
        const surface = croiser(soustraire(tri[1], tri[0]), soustraire(tri[2], tri[0]));
        volumeSigne += produit(tri[0], surface) / 6;
        const aireDouble = Math.hypot(...surface);
        assert.ok(aireDouble > 1e-12, `${detail} : triangle dégénéré`);
        const normaleFace = surface.map(v => v / aireDouble);
        let accord = 0;
        for (const normale of tri.slice(3)) {
          proche(Math.hypot(...normale), 1, 1e-6, `${detail} : normale non unitaire`);
          const cosinus = produit(normaleFace, normale);
          assert.ok(cosinus >= -1e-7, `${detail} : normale opposée à la face (${cosinus})`);
          accord += cosinus;
        }
        assert.ok(accord > .1, `${detail} : normales tangentes à la face`);
      }
    }
    assert.ok(volumeSigne > 0, 'les volumes principaux doivent être orientés vers l’extérieur');
  });

  verifier(`niveau ${niveau} : budget ${budgets[niveau]} triangles et cotes métriques du phare`, () => {
    const pieces = modeles[niveau], nombre = compter(pieces);
    assert.ok(nombre > 0 && nombre <= budgets[niveau], `${nombre} > ${budgets[niveau]}`);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    const tourMin = [Infinity, Infinity], tourMax = [-Infinity, -Infinity];
    let maison = 0, sommet = 0;
    for (const piece of pieces) for (const tri of piece.tri) {
      for (const p of tri.slice(0, 3)) {
        for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
        if (p[0] < -4 && p[1] > .2 && p[1] < 7) maison++;
        if (p[1] > 24) sommet++;
      }
      // Section du fût à mi-hauteur : reste valable si le LOD n'a aucun anneau intermédiaire.
      for (let i = 0; i < 3; i++) {
        const a = tri[i], b = tri[(i + 1) % 3];
        if (a[1] === b[1] || (a[1] - 14) * (b[1] - 14) > 0) continue;
        const t = (14 - a[1]) / (b[1] - a[1]);
        for (let k = 0; k < 2; k++) {
          const valeur = a[k * 2] + t * (b[k * 2] - a[k * 2]);
          tourMin[k] = Math.min(tourMin[k], valeur);
          tourMax[k] = Math.max(tourMax[k], valeur);
        }
      }
    }
    proche(min[1], 0, 1e-8, 'sol y = 0');
    proche(max[1], 28, 1e-8, 'hauteur totale 28 m');
    assert.ok(max[0] - min[0] < 20 && max[2] - min[2] < 20, `emprise excessive : ${min} / ${max}`);
    for (let k = 0; k < 2; k++) {
      const diametre = tourMax[k] - tourMin[k];
      assert.ok(diametre > 3 && diametre < 9, `diamètre du fût : ${diametre}`);
    }
    assert.ok(maison > 0, 'volume de la maison de gardien à l’arrière');
    assert.ok(sommet > 0, 'lanterne et couronnement présents');
  });

  verifier(`niveau ${niveau} : les deux pans du toit sont visibles depuis le dessus`, () => {
    for (const z of [-1.4, 1.4]) {
      const x = -6;
      let dessus;
      for (const piece of modeles[niveau]) for (const tri of piece.tri) {
        const [a, b, c] = tri;
        const determinant = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
        if (Math.abs(determinant) < 1e-12) continue;
        const wa = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / determinant;
        const wb = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / determinant;
        const wc = 1 - wa - wb;
        if (Math.min(wa, wb, wc) < -1e-8) continue;
        const y = wa * a[1] + wb * b[1] + wc * c[1];
        if (!dessus || y > dessus.y) dessus = { y, tri, nom: piece.nom };
      }
      assert.ok(dessus && dessus.y > 3.9 && dessus.y < 6.1, `pan de toiture absent en (${x}, ${z})`);
      const normaleFace = croiser(soustraire(dessus.tri[1], dessus.tri[0]), soustraire(dessus.tri[2], dessus.tri[0]));
      assert.ok(normaleFace[1] > 0, `${dessus.nom} : face du toit tournée vers l’intérieur`);
      assert.ok(dessus.tri.slice(3).every(n => n[1] > 0), `${dessus.nom} : normale du toit tournée vers le bas`);
    }
  });
}

verifier('le niveau 1 réduit réellement la géométrie', () => {
  assert.ok(compter(modeles[1]) < compter(modeles[0]));
});

verifier('déterminisme exact, indépendant des appels intermédiaires et du contexte VM', () => {
  const autre = charger().BITUME.poste.phare.creer;
  for (const niveau of [0, 1, 0, 1]) {
    assert.equal(empreinte(creer({ niveau })), empreinte(modeles[niveau]), `niveau ${niveau}`);
    assert.equal(empreinte(autre({ niveau })), empreinte(modeles[niveau]), `VM indépendante, niveau ${niveau}`);
  }
});

verifier('les résultats restent indépendants et ne partagent aucun tableau mutable entre appels', () => {
  for (let niveau = 0; niveau <= 1; niveau++) {
    const a = creer({ niveau }), b = creer({ niveau });
    const avant = empreinte(b);
    const references = new WeakSet();
    function marquer(objet) {
      if (!objet || typeof objet !== 'object' || references.has(objet)) return;
      references.add(objet);
      for (const valeur of Object.values(objet)) marquer(valeur);
    }
    function distinct(objet) {
      if (!objet || typeof objet !== 'object') return;
      assert.ok(!references.has(objet), 'référence mutable partagée entre deux créations');
      for (const valeur of Object.values(objet)) distinct(valeur);
    }
    marquer(a);
    distinct(b);
    a[0].couleur[0] = .123456789;
    a[0].tri[0][0][0] += 100;
    a[0].tri[0][3][1] = -9;
    a.pop();
    assert.equal(empreinte(b), avant, 'modifier une création altère une autre');
    assert.equal(empreinte(creer({ niveau })), avant, 'modifier une création altère les créations futures');
  }
});

console.log(`phare : ${controles} contrôles réussis ; niveau 0 ${compter(modeles[0])}/${budgets[0]} triangles ; niveau 1 ${compter(modeles[1])}/${budgets[1]} triangles.`);
