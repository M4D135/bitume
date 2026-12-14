// Mission 44 — station autonome : contrat public, deux niveaux, géométrie et déterminisme.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const fichier = fileURLToPath(new URL('../src/poste/station.js', import.meta.url));
const source = readFileSync(fichier, 'utf8');
let compte = 0;
function verifier(nom, f) {
  try { f(); compte++; console.log(`ok  ${nom}`); }
  catch (erreur) { console.error(`FAIL ${nom}: ${erreur.message}`); process.exit(1); }
}

function charger() {
  const interdit = nom => () => { throw new Error(`API interdite : ${nom}`); };
  const math = Object.create(null);
  for (const nom of Object.getOwnPropertyNames(Math)) {
    Object.defineProperty(math, nom, { value: nom === 'random' ? interdit('Math.random') : Math[nom] });
  }
  const temoin = Object.freeze({ conserver: true });
  const contexte = { Math: Object.freeze(math), BITUME: { temoin, poste: { temoin } } };
  for (const nom of ['window', 'document', 'navigator', 'Image', 'fetch', 'XMLHttpRequest',
    'WebSocket', 'require', 'process', 'Date', 'crypto', 'setTimeout', 'setInterval']) {
    Object.defineProperty(contexte, nom, { get: interdit(nom) });
  }
  vm.createContext(contexte, { codeGeneration: { strings: false, wasm: false } });
  new vm.Script(source, { filename: fichier }).runInContext(contexte, { timeout: 5000 });
  assert.equal(contexte.BITUME.temoin, temoin, 'le registre BITUME existant est conservé');
  assert.equal(contexte.BITUME.poste.temoin, temoin, 'les autres postes sont conservés');
  assert.equal(typeof contexte.BITUME.poste.station?.creer, 'function');
  return contexte.BITUME.poste.station.creer;
}

const creer = charger();
const modeles = [0, 1].map(niveau => creer(Object.freeze({ niveau })));
const serialiser = pieces => JSON.stringify(pieces);
const sous = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nombre = pieces => pieces.reduce((n, piece) => n + piece.tri.length, 0);
const cle = p => p.map(v => Math.round(v * 1e8)).join(',');
function boite(pieces) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const piece of pieces) for (const tri of piece.tri) for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], tri[i][k]); hi[k] = Math.max(hi[k], tri[i][k]); }
  }
  return { lo, hi };
}
const proche = (reel, attendu, message, epsilon = 1e-8) =>
  assert.ok(Math.abs(reel - attendu) <= epsilon, `${message} : ${reel}, attendu ${attendu}`);

verifier('chargement isolé, sans DOM, réseau, dépendance, horloge ou hasard global', () => {
  const autre = charger();
  for (const niveau of [0, 1]) assert.equal(serialiser(autre({ niveau })), serialiser(modeles[niveau]));
});

verifier('niveau absent : modèle détaillé ; options laissées intactes', () => {
  assert.equal(serialiser(creer()), serialiser(modeles[0]));
  assert.equal(serialiser(creer(Object.freeze({}))), serialiser(modeles[0]));
  for (const niveau of [0, 1]) {
    const options = Object.freeze({ niveau, temoin: 'inchangé' });
    creer(options);
    assert.deepEqual(options, { niveau, temoin: 'inchangé' });
  }
});

for (const niveau of [0, 1]) {
  const pieces = modeles[niveau];
  verifier(`niveau ${niveau} : noms uniques, groupe, matière unique et couleur linéaire`, () => {
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set(), materiaux = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
    for (const piece of pieces) {
      assert.match(piece.nom, /^poste-station-.+/);
      assert.ok(!noms.has(piece.nom), `nom dupliqué : ${piece.nom}`); noms.add(piece.nom);
      assert.equal(piece.groupe, 'station', piece.nom);
      assert.ok(materiaux.has(piece.mat), `${piece.nom} : matière ${piece.mat}`);
      assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3, piece.nom);
      for (const canal of piece.couleur) assert.ok(Number.isFinite(canal) && canal >= 0 && canal <= 1, `${piece.nom} : couleur`);
      assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${piece.nom} : pièce vide`);
    }
  });

  verifier(`niveau ${niveau} : triangles finis, sans NaN ni dégénérescence, normales unitaires cohérentes`, () => {
    for (const piece of pieces) for (let j = 0; j < piece.tri.length; j++) {
      const tri = piece.tri[j], label = `${piece.nom}, triangle ${j}`;
      assert.ok(Array.isArray(tri) && tri.length === 6, label);
      for (const v of tri) {
        assert.ok(Array.isArray(v) && v.length === 3, label);
        for (const valeur of v) assert.ok(Number.isFinite(valeur), `${label} : coordonnée non finie`);
      }
      const nf = croix(sous(tri[1], tri[0]), sous(tri[2], tri[0]));
      const longueur = Math.hypot(...nf);
      assert.ok(longueur > 1e-12, `${label} : triangle dégénéré`);
      for (let i = 3; i < 6; i++) {
        proche(Math.hypot(...tri[i]), 1, `${label} : normale ${i - 3}`, 1e-6);
        assert.ok(scal(nf, tri[i]) / longueur > 1e-6, `${label} : normale opposée ou tangente à la face`);
      }
    }
  });

  verifier(`niveau ${niveau} : volumes fermés, faces orientées vers l'extérieur`, () => {
    for (const piece of pieces) {
      const aretes = new Map(), sommets = new Map(), parents = piece.tri.map((_, i) => i);
      const trouver = i => { while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; } return i; };
      const unir = (a, b) => { a = trouver(a); b = trouver(b); if (a !== b) parents[b] = a; };
      for (let j = 0; j < piece.tri.length; j++) {
        const tri = piece.tri[j], cles = tri.slice(0, 3).map(cle);
        for (const sommet of cles) {
          if (sommets.has(sommet)) unir(j, sommets.get(sommet)); else sommets.set(sommet, j);
        }
        for (let i = 0; i < 3; i++) {
          const a = cles[i], b = cles[(i + 1) % 3];
          assert.notEqual(a, b, `${piece.nom} : arête nulle`);
          const k = a < b ? `${a}>${b}` : `${b}>${a}`;
          aretes.set(k, (aretes.get(k) || 0) + (a < b ? 1 : -1));
        }
      }
      for (const [arete, bilan] of aretes) assert.equal(bilan, 0, `${piece.nom} : arête ouverte ou retournée ${arete}`);
      const volumes = new Map(), origines = new Map();
      for (let j = 0; j < piece.tri.length; j++) {
        const racine = trouver(j), tri = piece.tri[j];
        if (!origines.has(racine)) origines.set(racine, tri[0]);
        const origine = origines.get(racine);
        const v = scal(sous(tri[0], origine), croix(sous(tri[1], origine), sous(tri[2], origine))) / 6;
        volumes.set(racine, (volumes.get(racine) || 0) + v);
      }
      for (const volume of volumes.values()) assert.ok(volume > 1e-13, `${piece.nom} : volume signé ${volume}`);
    }
  });

  verifier(`niveau ${niveau} : budget ${niveau ? 1000 : 10000} triangles`, () => {
    const n = nombre(pieces);
    assert.ok(n > 0 && n <= (niveau ? 1000 : 10000), `${n} triangles`);
  });

  verifier(`niveau ${niveau} : emprise 12 × 8 m, sol y = 0 et hauteur de station`, () => {
    const { lo, hi } = boite(pieces);
    proche(lo[0], -4, 'arrière x'); proche(hi[0], 4, 'avant x');
    proche(lo[2], -6, 'gauche z'); proche(hi[2], 6, 'droite z');
    proche(lo[1], 0, 'sol y');
    assert.ok(hi[1] >= 3 && hi[1] <= 4.5, `hauteur ${hi[1]}`);
  });

  verifier(`niveau ${niveau} : auvent, deux pompes séparées, vitrine, bidons et pneus`, () => {
    for (const motif of [/auvent/, /pompe-1(?:-|$)/, /pompe-2(?:-|$)/, /vitrine/, /bidon/, /pneu/]) {
      assert.ok(pieces.some(piece => motif.test(piece.nom)), `élément absent : ${motif}`);
    }
    const premiere = boite(pieces.filter(piece => /pompe-1(?:-|$)/.test(piece.nom)));
    const seconde = boite(pieces.filter(piece => /pompe-2(?:-|$)/.test(piece.nom)));
    assert.ok(Math.max(premiere.lo[2], seconde.lo[2]) - Math.min(premiere.hi[2], seconde.hi[2]) > 1,
      'les deux pompes doivent rester deux volumes séparés');
    for (const pompe of [premiere, seconde]) assert.ok(pompe.hi[1] - pompe.lo[1] > 1.2 && pompe.hi[1] < 2.5,
      'les pompes conservent une hauteur humaine');
  });

  verifier(`niveau ${niveau} : déterminisme après appels entrelacés et indépendance des résultats`, () => {
    const attendu = serialiser(pieces);
    creer({ niveau: 1 - niveau });
    assert.equal(serialiser(creer({ niveau })), attendu);
    const modifiable = creer({ niveau });
    assert.notEqual(modifiable, pieces);
    assert.notEqual(modifiable[0], pieces[0]);
    assert.notEqual(modifiable[0].tri, pieces[0].tri);
    modifiable[0].tri[0][0][0] += 123;
    modifiable[0].tri[0][3][0] += 123;
    modifiable[0].couleur[0] = 123;
    modifiable[0].nom = 'modifié';
    modifiable.pop();
    assert.equal(serialiser(creer({ niveau })), attendu, 'un appel antérieur a contaminé la création suivante');
    assert.equal(serialiser(pieces), attendu, 'les créations partagent des données mutables');
  });
}

verifier('le niveau lointain réduit les triangles en conservant la silhouette générale', () => {
  assert.ok(nombre(modeles[1]) < nombre(modeles[0]));
  const detail = boite(modeles[0]), lointain = boite(modeles[1]);
  for (let k = 0; k < 3; k++) {
    proche(lointain.lo[k], detail.lo[k], `minimum axe ${k}`, .12);
    proche(lointain.hi[k], detail.hi[k], `maximum axe ${k}`, .12);
  }
});

verifier('les surfaces courbes ont des normales lissées', () => {
  const pneus = modeles[0].filter(piece => /pneu/.test(piece.nom));
  let lisses = 0;
  for (const piece of pneus) for (const tri of piece.tri) {
    const nf = croix(sous(tri[1], tri[0]), sous(tri[2], tri[0]));
    const longueur = Math.hypot(...nf);
    if (tri.slice(3).some(n => scal(n, nf) / longueur < .9999)) lisses++;
  }
  assert.ok(lisses >= 12, `${lisses} triangles de pneu présentent un lissage`);
});

console.log(`station : ${compte} vérifications passées ; niveau 0 = ${nombre(modeles[0])} triangles ; niveau 1 = ${nombre(modeles[1])} triangles`);
