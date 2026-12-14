// Mission 42 : contrat public, géométrie et reproductibilité du parapet en pierre sèche.
// Exécution autonome : node verifications/poste-muret.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createContext, Script, runInContext } from 'node:vm';

const fichier = fileURLToPath(new URL('../src/poste/muret.js', import.meta.url));
const source = readFileSync(fichier, 'utf8');
let compte = 0;
function verifier(nom, f) {
  try { f(); compte++; console.log(`ok  ${nom}`); }
  catch (e) { console.error(`FAIL ${nom}: ${e.message}`); process.exitCode = 1; }
}

function charger(vierge = false) {
  const conserve = { present: true };
  const contexte = createContext(vierge ? {} : { BITUME: { sentinelle: conserve, poste: { voisin: conserve } } });
  // Aucun moteur, DOM, réseau ni module externe n'est fourni au générateur.
  runInContext(`
    Math.random = function () { throw new Error('Hasard non déterministe interdit'); };
    Date = class { constructor() { throw new Error('Horloge interdite'); }
      static now() { throw new Error('Horloge interdite'); } };
  `, contexte);
  new Script(source, { filename: fichier }).runInContext(contexte, { timeout: 1000 });
  if (!vierge) {
    assert.equal(contexte.BITUME.sentinelle, conserve, 'conserver les autres modules BITUME');
    assert.equal(contexte.BITUME.poste.voisin, conserve, 'conserver les pièces voisines');
  }
  assert.equal(typeof contexte.BITUME.poste.muret?.creer, 'function');
  return contexte.BITUME.poste.muret.creer;
}

const creer = charger();
const graines = [0, 1, 42, 1327, 0x80000000, 0xffffffff];
const cas = graines.flatMap(graine => [0, 1].map(niveau => ({
  graine, niveau, pieces: creer(Object.freeze({ graine, niveau }))
})));
const sous = (a, b) => a.map((v, k) => v - b[k]);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unite = a => a.map(v => v / Math.hypot(...a));
const cle = p => p.map(v => Math.round(v * 1e9)).join(',');
const nombre = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const identite = c => `graine ${c.graine}, niveau ${c.niveau}`;

function boite(pieces) {
  const bas = [Infinity, Infinity, Infinity], haut = [-Infinity, -Infinity, -Infinity];
  for (const p of pieces) for (const t of p.tri) for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 3; k++) { bas[k] = Math.min(bas[k], t[i][k]); haut[k] = Math.max(haut[k], t[i][k]); }
  }
  return { bas, haut, taille: haut.map((v, k) => v - bas[k]) };
}

verifier('API autonome : options facultatives, aucun recours au hasard global', () => {
  assert.ok(Array.isArray(creer()) && creer().length > 0);
  assert.ok(JSON.stringify(creer()) === JSON.stringify(creer({})), 'options absentes et objet vide équivalents');
  const sansEtatPrealable = charger(true);
  assert.ok(JSON.stringify(sansEtatPrealable()) === JSON.stringify(creer()), 'initialiser BITUME et poste si absents');
});

verifier('pièces nommées, matière pierre 23 et couleurs numériques dans [0, 1]', () => {
  for (const c of cas) {
    assert.ok(Array.isArray(c.pieces) && c.pieces.length > 0, identite(c));
    const noms = new Set();
    for (const p of c.pieces) {
      assert.match(p.nom, /^poste-muret-.+$/);
      assert.ok(!noms.has(p.nom), `nom dupliqué : ${p.nom}`); noms.add(p.nom);
      assert.equal(p.groupe, 'muret');
      assert.equal(p.mat, 23, p.nom);
      assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3, p.nom);
      for (const v of p.couleur) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, `couleur ${p.nom}`);
      assert.ok(Array.isArray(p.tri) && p.tri.length > 0, `géométrie vide : ${p.nom}`);
    }
  }
});

verifier('triangles à six vecteurs : ni NaN, ni infini, ni face dégénérée', () => {
  for (const c of cas) for (const p of c.pieces) for (const t of p.tri) {
    assert.ok(Array.isArray(t) && t.length === 6, `${identite(c)}, ${p.nom}`);
    for (const v of t) {
      assert.ok(Array.isArray(v) && v.length === 3, `${p.nom} : vecteur de dimension 3`);
      for (const x of v) assert.ok(Number.isFinite(x), `${p.nom} : coordonnée non finie`);
    }
    const nf = croix(sous(t[1], t[0]), sous(t[2], t[0]));
    assert.ok(Math.hypot(...nf) > 1e-12, `${identite(c)}, ${p.nom} : triangle dégénéré`);
  }
});

verifier('normales unitaires et cohérentes avec le sens de chaque face', () => {
  for (const c of cas) for (const p of c.pieces) for (const t of p.tri) {
    const nf = unite(croix(sous(t[1], t[0]), sous(t[2], t[0])));
    for (let i = 3; i < 6; i++) {
      assert.ok(Math.abs(Math.hypot(...t[i]) - 1) < 1e-8, `${identite(c)}, ${p.nom} : normale non unitaire`);
      assert.ok(scal(t[i], nf) > 1e-6, `${identite(c)}, ${p.nom} : normale retournée`);
    }
  }
});

verifier('lissage présent aux sommets partagés de faces non coplanaires', () => {
  for (const c of cas) {
    let lisses = 0;
    for (const p of c.pieces) {
      const sommets = new Map();
      for (const t of p.tri) {
        const face = unite(croix(sous(t[1], t[0]), sous(t[2], t[0])));
        for (let i = 0; i < 3; i++) {
          const k = cle(t[i]);
          if (!sommets.has(k)) sommets.set(k, []);
          sommets.get(k).push({ normale: t[i + 3], face });
        }
      }
      for (const voisins of sommets.values()) {
        if (voisins.length < 2 || !voisins.some(v => scal(v.face, voisins[0].face) < .999)) continue;
        if (voisins.every(v => scal(v.normale, voisins[0].normale) > 1 - 1e-8)) lisses++;
      }
    }
    assert.ok(lisses >= 8, `${identite(c)} : aucun lissage significatif (${lisses} sommets)`);
  }
});

verifier('volumes fermés orientés vers l’extérieur', () => {
  for (const c of cas) {
    let fermes = 0;
    for (const p of c.pieces) {
      const aretes = new Map();
      let volume = 0;
      for (const t of p.tri) {
        volume += scal(t[0], croix(t[1], t[2])) / 6;
        for (let i = 0; i < 3; i++) {
          const a = cle(t[i]), b = cle(t[(i + 1) % 3]);
          const k = a < b ? `${a}>${b}` : `${b}>${a}`;
          const e = aretes.get(k) || { nombre: 0, sens: 0 };
          e.nombre++; e.sens += a < b ? 1 : -1; aretes.set(k, e);
        }
      }
      // Seuls les lichens sont autorisés à être des surfaces ouvertes.
      if (![...aretes.values()].every(e => e.nombre === 2)) {
        assert.match(p.nom, /^poste-muret-lichen-/, `${p.nom} : une pierre doit être fermée`);
        continue;
      }
      assert.ok([...aretes.values()].every(e => e.sens === 0), `${p.nom} : arêtes incohérentes`);
      assert.ok(volume > 1e-12, `${identite(c)}, ${p.nom} : volume signé ${volume}`);
      fermes++;
    }
    assert.ok(fermes > 0, `${identite(c)} : aucun volume fermé`);
  }
});

verifier('module de 4 m sur x, hauteur de 0,8 m et base au sol', () => {
  for (const c of cas) {
    const b = boite(c.pieces);
    assert.ok(Math.abs(b.taille[0] - 4) < 1e-6, `${identite(c)} : longueur ${b.taille[0]}`);
    assert.ok(Math.abs(b.haut[1] - .8) < 1e-6, `${identite(c)} : hauteur ${b.haut[1]}`);
    assert.ok(Math.abs(b.bas[1]) < 1e-9, `${identite(c)} : base ${b.bas[1]}`);
    assert.ok(b.taille[2] >= .3 && b.taille[2] <= .65, `${identite(c)} : largeur ${b.taille[2]}`);
  }
});

verifier('budgets : niveau 0 ≤ 3200 triangles et niveau 1 ≤ 260', () => {
  for (const c of cas) {
    const n = nombre(c.pieces), budget = c.niveau === 0 ? 3200 : 260;
    assert.ok(n > 0 && n <= budget, `${identite(c)} : ${n}/${budget} triangles`);
  }
  for (const graine of graines) {
    const niveaux = cas.filter(c => c.graine === graine);
    assert.ok(nombre(niveaux[1].pieces) < nombre(niveaux[0].pieces), `graine ${graine} : niveau 1 non simplifié`);
  }
});

verifier('graine reproductible, indépendante de l’ordre des appels et du contexte', () => {
  const autre = charger();
  for (const c of cas) {
    const attendu = JSON.stringify(c.pieces);
    creer({ graine: c.graine + 17, niveau: 1 - c.niveau });
    assert.ok(JSON.stringify(creer({ graine: c.graine, niveau: c.niveau })) === attendu, identite(c));
    assert.ok(JSON.stringify(autre({ graine: c.graine, niveau: c.niveau })) === attendu, `autre contexte : ${identite(c)}`);
  }
});

verifier('les graines changent la géométrie des pierres aux deux niveaux', () => {
  for (const niveau of [0, 1]) {
    const formes = new Set(cas.filter(c => c.niveau === niveau).map(c => JSON.stringify(c.pieces.map(p => p.tri))));
    assert.equal(formes.size, graines.length, `niveau ${niveau} : graines donnant la même géométrie`);
  }
});

verifier('modifier un résultat ne contamine pas les appels suivants', () => {
  const options = Object.freeze({ graine: 42, niveau: 0 });
  const pieces = creer(options), attendu = JSON.stringify(pieces);
  pieces[0].tri[0][0][0] += 100;
  pieces[0].couleur[0] = -1;
  pieces.pop();
  assert.ok(JSON.stringify(creer(options)) === attendu, 'résultats indépendants en mémoire');
});

const exemple = cas.filter(c => c.graine === 42);
console.log(`muret : ${compte}/11 vérifications passées ; triangles N0=${nombre(exemple[0].pieces)}, N1=${nombre(exemple[1].pieces)}`);
