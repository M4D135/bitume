// Mission 24 : contrat autonome, cotes métriques et intégrité des deux niveaux.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';

const fichier = new URL('../src/poste/aileron-avant.js', import.meta.url);
const source = readFileSync(fichier, 'utf8');
const script = new vm.Script(source, { filename: fichier.pathname });
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const soustraire = (a, b) => a.map((v, i) => v - b[i]);
const produit = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function charger(bitume) {
  const contexte = vm.createContext(bitume === undefined ? {} : { BITUME: bitume });
  vm.runInContext(`
    Math.random = () => { throw new Error('hasard non déterministe'); };
    Object.freeze(Math);
    for (const nom of ['document', 'window', 'navigator', 'fetch', 'XMLHttpRequest',
      'WebSocket', 'Image', 'Audio', 'OffscreenCanvas', 'require', 'process', 'Date']) {
      Object.defineProperty(globalThis, nom, {
        configurable: false,
        get() { throw new Error('dépendance interdite : ' + nom); }
      });
    }
  `, contexte);
  script.runInContext(contexte, { timeout: 1000 });
  return { contexte, module: contexte.BITUME.poste['aileron-avant'] };
}

function enveloppe(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const piece of pieces) for (const tri of piece.tri) for (const p of tri.slice(0, 3)) {
    for (let axe = 0; axe < 3; axe++) {
      min[axe] = Math.min(min[axe], p[axe]);
      max[axe] = Math.max(max[axe], p[axe]);
    }
  }
  return { min, max };
}

function hauteursRayonVertical(pieces, x, z) {
  const hauteurs = [];
  for (const piece of pieces) for (const [a, b, c] of piece.tri) {
    const bx = b[0] - a[0], bz = b[2] - a[2], cx = c[0] - a[0], cz = c[2] - a[2];
    const determinant = bx * cz - bz * cx;
    if (Math.abs(determinant) < 1e-15) continue;
    const dx = x - a[0], dz = z - a[2];
    const u = (dx * cz - dz * cx) / determinant, v = (bx * dz - bz * dx) / determinant;
    if (u >= -1e-10 && v >= -1e-10 && u + v <= 1 + 1e-10) {
      hauteurs.push(a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]));
    }
  }
  hauteurs.sort((a, b) => a - b);
  return hauteurs.filter((y, i) => i === 0 || Math.abs(y - hauteurs[i - 1]) > 1e-9);
}

function verifierVolumes(pieces) {
  // Les peaux alu/carbone se rejoignent : contrôler l'ensemble, pas chaque matière.
  const triangles = pieces.flatMap(p => p.tri.map(tri => ({ tri, nom: p.nom })));
  const parents = triangles.map((_, i) => i), aretes = new Map();
  const cle = p => p.map(v => Math.round(v * 1e9)).join(',');
  function racine(i) {
    let r = i;
    while (parents[r] !== r) r = parents[r];
    while (parents[i] !== i) { const suivant = parents[i]; parents[i] = r; i = suivant; }
    return r;
  }
  triangles.forEach(({ tri, nom }, indice) => {
    for (let k = 0; k < 3; k++) {
      const a = cle(tri[k]), b = cle(tri[(k + 1) % 3]);
      const id = a < b ? a + '|' + b : b + '|' + a;
      if (!aretes.has(id)) aretes.set(id, []);
      aretes.get(id).push({ indice, sens: a < b ? 1 : -1, nom });
    }
  });
  for (const voisins of aretes.values()) {
    const nom = voisins[0].nom;
    assert.equal(voisins.length, 2, 'arête ouverte ou non-manifold : ' + nom);
    assert.equal(voisins[0].sens + voisins[1].sens, 0, 'deux faces de même orientation : ' + nom);
    parents[racine(voisins[1].indice)] = racine(voisins[0].indice);
  }
  const volumes = new Map();
  triangles.forEach(({ tri, nom }, i) => {
    const r = racine(i);
    if (!volumes.has(r)) volumes.set(r, { valeur: 0, nom });
    volumes.get(r).valeur += produit(tri[0], croix(tri[1], tri[2])) / 6;
  });
  for (const volume of volumes.values()) {
    assert.ok(volume.valeur > 1e-12, 'composante fermée retournée ou plate : ' + volume.nom);
  }
}

const generer = (niveau, module = charger().module) => module.creer(Object.freeze({ niveau }));
const niveaux = [generer(0), generer(1)];

test('enregistrement isolé : conserve BITUME, les modules voisins et leur identité', () => {
  const voisin = Object.freeze({ valeur: 24 });
  const poste = { voisin }, bitume = { poste, conduite: voisin };
  const { contexte, module } = charger(bitume);
  assert.strictEqual(contexte.BITUME, bitume);
  assert.strictEqual(bitume.poste, poste);
  assert.strictEqual(poste.voisin, voisin);
  assert.strictEqual(bitume.conduite, voisin);
  assert.equal(typeof module.creer, 'function');
  assert.deepEqual(Object.keys(bitume).sort(), ['conduite', 'poste']);
  assert.deepEqual(Object.keys(poste).sort(), ['aileron-avant', 'voisin']);
  assert.deepEqual(Object.keys(contexte), ['BITUME'], 'aucune variable globale ajoutée');
});

test('exécutable sans DOM, réseau, dépendance, horloge ni générateur aléatoire', () => {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*\.\s*random\s*\(/);
  assert.doesNotMatch(code, /\b(?:require|import)\s*\(/);
  assert.doesNotMatch(code, /(?:^|\n)\s*(?:import|export)\b/);
  const { module } = charger();
  for (const niveau of [0, 1]) assert.ok(generer(niveau, module).length > 0);
});

for (const niveau of [0, 1]) {
  const pieces = niveaux[niveau];
  test(`niveau ${niveau} : pièces, matériaux uniques, couleurs linéaires et budget`, () => {
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set();
    let triangles = 0;
    for (const piece of pieces) {
      assert.match(piece.nom, /^poste-aileron-avant-[a-z0-9-]+$/);
      assert.ok(!noms.has(piece.nom), 'nom répété : ' + piece.nom);
      noms.add(piece.nom);
      assert.equal(piece.groupe, 'aileron-avant');
      assert.ok(matieres.has(piece.mat), 'matière non autorisée : ' + piece.nom);
      assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3);
      assert.ok(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
      assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, 'pièce vide : ' + piece.nom);
      triangles += piece.tri.length;
    }
    assert.ok(pieces.some(p => p.mat === 7.125), 'carbone présent');
    assert.ok(pieces.some(p => p.mat === 1.125 || p.mat === 1.25), 'aluminium présent');
    assert.ok(triangles <= (niveau === 0 ? 7000 : 900), `${triangles} triangles hors budget`);
  });

  test(`niveau ${niveau} : aucun NaN, face dégénérée ou normale inversée`, () => {
    let sommetsLisses = 0;
    for (const piece of pieces) for (const [indice, tri] of piece.tri.entries()) {
      const nom = `${piece.nom}, triangle ${indice}`;
      assert.ok(Array.isArray(tri) && tri.length === 6, nom);
      for (const v of tri) {
        assert.ok(Array.isArray(v) && v.length === 3, nom);
        assert.ok(v.every(Number.isFinite), 'coordonnée non finie : ' + nom);
      }
      const face = croix(soustraire(tri[1], tri[0]), soustraire(tri[2], tri[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-14, 'face dégénérée : ' + nom);
      for (const normale of tri.slice(3)) {
        assert.ok(Math.abs(Math.hypot(...normale) - 1) < 1e-8, 'normale non unitaire : ' + nom);
        const accord = produit(face, normale) / aireDouble;
        assert.ok(accord > 1e-7, 'normale opposée au winding : ' + nom);
        if (accord < .99999) sommetsLisses++;
      }
    }
    assert.ok(sommetsLisses > 20, 'les profils comportent des normales lissées');
  });

  test(`niveau ${niveau} : largeur, sol et dégagement de l'essieu avant`, () => {
    const { min, max } = enveloppe(pieces);
    assert.ok(min[2] >= -.7400000001 && max[2] <= .7400000001, '|z| ≤ 0,74 m');
    assert.ok(Math.abs(max[2] - min[2] - 1.48) <= 1e-9, 'envergure retenue de 1,480 m');
    assert.ok(Math.abs(max[2] + min[2]) < 1e-9, 'aileron centré sur le nez');
    // L'essieu est à x = 1,35 m ; les roues avant du jeu ont un rayon de 0,29 m.
    assert.ok(min[0] > 1.64, 'aucune pièce dans le volume longitudinal des pneus');
    assert.ok(max[0] <= 2.50 && max[0] - min[0] >= .30, 'corde en mètres');
    assert.ok(min[1] >= .045, 'garde au sol positive');
    assert.ok(max[1] <= .45 && max[1] - min[1] >= .12, 'supports bas sous le nez');
  });

  test(`niveau ${niveau} : passage d'air d'au moins 10 mm entre les deux profils`, () => {
    const principal = pieces.filter(p => p.nom.startsWith('poste-aileron-avant-plan-principal'));
    const volet = pieces.filter(p => p.nom.startsWith('poste-aileron-avant-volet'));
    // Mesure sur les triangles produits, dans le recouvrement et hors des supports.
    for (const z of [-.365, .365]) {
      const bas = hauteursRayonVertical(principal, 2.028, z);
      const haut = hauteursRayonVertical(volet, 2.028, z);
      assert.ok(bas.length >= 2 && haut.length >= 2, `deux profils fermés sous le rayon à z=${z}`);
      const passage = Math.min(...haut) - Math.max(...bas);
      assert.ok(passage >= .010 - 1e-10, `passage d'air à z=${z} : ${passage * 1000} mm`);
    }
  });

  test(`niveau ${niveau} : les deux pieds de support sont ancrés dans le plan principal`, () => {
    const principal = pieces.filter(p => p.nom.startsWith('poste-aileron-avant-plan-principal'));
    for (const cote of ['gauche', 'droite']) {
      const prefixe = 'poste-aileron-avant-support-' + cote;
      const supports = pieces.filter(p => p.nom === prefixe || p.nom.startsWith(prefixe + '-'));
      const sommets = [...new Map(supports.flatMap(p => p.tri.flatMap(tri =>
        tri.slice(0, 3).map(v => [v.join(','), v])))).values()];
      assert.ok(sommets.length > 0, 'support absent : ' + cote);
      const minY = Math.min(...sommets.map(v => v[1])), maxY = Math.max(...sommets.map(v => v[1]));
      // Le pied est le quart inférieur du volume réel, sans recopier son contour.
      const pied = sommets.filter(v => v[1] <= minY + (maxY - minY) / 4 + 1e-10);
      const ancre = pied.some(v => {
        const surfaces = hauteursRayonVertical(principal, v[0], v[2]);
        return surfaces.length >= 2 && v[1] >= Math.min(...surfaces) - 1e-9 &&
          v[1] <= Math.max(...surfaces) + 1e-9;
      });
      assert.ok(ancre, 'aucun sommet du pied dans le volume du plan principal : ' + cote);
    }
  });

  test(`niveau ${niveau} : volumes fermés, peaux jointives et faces vers l'extérieur`, () => {
    verifierVolumes(pieces);
  });

  test(`niveau ${niveau} : déterminisme entre appels, contextes et rechargements`, () => {
    const { contexte, module } = charger();
    const options = Object.freeze({ niveau });
    const attendu = empreinte(pieces);
    assert.equal(empreinte(module.creer(options)), attendu);
    assert.equal(empreinte(module.creer(options)), attendu);
    assert.deepEqual(options, { niveau }, 'options conservées');
    assert.equal(empreinte(generer(niveau)), attendu, 'contexte neuf');
    script.runInContext(contexte, { timeout: 1000 });
    assert.equal(empreinte(generer(niveau, contexte.BITUME.poste['aileron-avant'])), attendu, 'rechargement');
  });
}

test('niveau par défaut et entrée nulle : même géométrie que le niveau 0', () => {
  const { module } = charger(), attendu = empreinte(niveaux[0]);
  for (const options of [undefined, null, {}, { niveau: 0 }]) {
    assert.equal(empreinte(module.creer(options)), attendu);
  }
});

test('les sorties sont indépendantes : leur modification ne contamine pas une génération', () => {
  const { module } = charger();
  for (const niveau of [0, 1]) {
    const a = generer(niveau, module), b = generer(niveau, module), attendu = empreinte(b);
    assert.notStrictEqual(a, b);
    a[0].tri[0][0][0] += 10;
    a[0].tri[0][3][1] += 10;
    a[0].couleur[0] = 100;
    a[0].tri.pop();
    assert.equal(empreinte(b), attendu, 'autre sortie existante');
    assert.equal(empreinte(generer(niveau, module)), attendu, 'nouvel appel');
  }
});

test('niveau 1 : réduction réelle du maillage, enveloppe conservée à 3 mm', () => {
  const comptes = niveaux.map(p => p.reduce((s, piece) => s + piece.tri.length, 0));
  assert.ok(comptes[1] < comptes[0], 'la simplification réduit les triangles');
  const bornes = niveaux.map(enveloppe);
  for (const limite of ['min', 'max']) for (let axe = 0; axe < 3; axe++) {
    assert.ok(Math.abs(bornes[0][limite][axe] - bornes[1][limite][axe]) <= .003,
      `silhouette LOD : ${limite}[${axe}]`);
  }
});
