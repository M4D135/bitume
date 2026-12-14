// Banc autonome : aucune scène, image ou dépendance du moteur n'est chargée.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/panneaux.js', import.meta.url), 'utf8');
const types = ['bandeau', 'grand', 'passerelle'];
// La graine 64 est une régression : les découpes de peinture de la passerelle
// dépassaient le plafond malgré la réussite des graines courantes.
const graines = [0, 1, 2, 3, 7, 42, 64, 0xffffffff];
const cotes = {
  bandeau: { largeur: 8, hauteur: .9, bas: .18 },
  grand: { largeur: 7, hauteur: 2.8, bas: 1.15 },
  passerelle: { largeur: 16, hauteur: 1.4, bas: 5.5 }
};
let compte = 0;
function verifier(nom, f) {
  try { f(); compte++; console.log(`ok  ${nom}`); }
  catch (e) { console.error(`FAIL ${nom}: ${e.stack}`); process.exit(1); }
}
const proche = (a, b, sujet, epsilon = 1e-8) => assert.ok(Math.abs(a - b) <= epsilon, `${sujet}: ${a} / ${b}`);
const sous = (a, b) => a.map((v, k) => v - b[k]);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nombre = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const serialiser = pieces => JSON.stringify(pieces);
function boite(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of pieces) for (const t of p.tri) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) {
    min[k] = Math.min(min[k], t[i][k]); max[k] = Math.max(max[k], t[i][k]);
  }
  return { min, max };
}
function charger() {
  const hasardInterdit = () => { throw new Error('appel non déterministe à Math.random'); };
  const math = Object.create(null, Object.getOwnPropertyDescriptors(Math));
  Object.defineProperty(math, 'random', { value: hasardInterdit });
  const temoin = {}, voisin = {};
  const bac = { Math: Object.freeze(math), BITUME: { temoin, poste: { voisin } } };
  for (const nom of ['window', 'document', 'navigator', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket',
    'require', 'process', 'Date', 'crypto', 'setTimeout', 'setInterval', 'requestAnimationFrame']) {
    Object.defineProperty(bac, nom, { get() { throw new Error(`dépendance interdite: ${nom}`); } });
  }
  vm.createContext(bac, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext(source, bac, { filename: 'src/poste/panneaux.js', timeout: 1000 });
  assert.equal(bac.BITUME.temoin, temoin);
  assert.equal(bac.BITUME.poste.voisin, voisin);
  assert.equal(typeof bac.BITUME.poste.panneaux.creer, 'function');
  assert.deepEqual(Object.keys(bac.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(bac.BITUME.poste).sort(), ['panneaux', 'voisin']);
  return bac.BITUME.poste.panneaux.creer;
}
const creer = charger();
const modeles = [];
for (const type of types) for (const niveau of [0, 1]) for (const graine of graines) {
  modeles.push({ type, niveau, graine, pieces: creer(Object.freeze({ type, niveau, graine })) });
}

verifier('contrat pur, noms uniques, groupe, matériaux et couleurs linéaires finies', () => {
  for (const { type, niveau, graine, pieces } of modeles) {
    const contexte = `${type}/${niveau}/${graine}`;
    assert.ok(Array.isArray(pieces) && pieces.length > 0, contexte);
    const noms = new Set();
    for (const p of pieces) {
      assert.deepEqual(Object.keys(p).sort(), ['couleur', 'groupe', 'mat', 'nom', 'tri']);
      assert.match(p.nom, /^poste-panneaux-\S+$/);
      assert.ok(!noms.has(p.nom), `${contexte}: nom répété ${p.nom}`); noms.add(p.nom);
      assert.equal(p.groupe, 'panneaux');
      assert.ok(Number.isFinite(p.mat));
      assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3);
      assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), `${p.nom}: couleur`);
      assert.ok(Array.isArray(p.tri) && p.tri.length > 0, `${p.nom}: maillage vide`);
    }
  }
});

verifier('tous les sommets finis, triangles non dégénérés, normales unitaires et sens direct', () => {
  for (const { type, niveau, graine, pieces } of modeles) for (const p of pieces) for (const t of p.tri) {
    const sujet = `${type}/${niveau}/${graine}/${p.nom}`;
    assert.ok(Array.isArray(t) && t.length === 6, sujet);
    for (const v of t) assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), sujet);
    const face = croix(sous(t[1], t[0]), sous(t[2], t[0]));
    const aireDouble = Math.hypot(...face);
    assert.ok(aireDouble > 1e-12, `${sujet}: triangle dégénéré`);
    for (let i = 3; i < 6; i++) {
      proche(Math.hypot(...t[i]), 1, `${sujet}: normale`, 1e-8);
      assert.ok(scal(face, t[i]) > aireDouble * 1e-6, `${sujet}: normale opposée au winding`);
    }
  }
});

verifier('budgets stricts : au plus 4 000 triangles en niveau 0, 300 en niveau 1', () => {
  for (const { type, niveau, graine, pieces } of modeles) {
    assert.ok(nombre(pieces) <= (niveau === 1 ? 300 : 4000), `${type}/${niveau}/${graine}: ${nombre(pieces)} triangles`);
  }
});

verifier('tôles aux cotes exactes, x horizontal, pied à y = 0, largeurs conservées aux deux niveaux', () => {
  for (const { type, pieces } of modeles) {
    const attendu = cotes[type];
    const facade = pieces.find(p => p.nom === 'poste-panneaux-tole-facade');
    const dos = pieces.find(p => p.nom === 'poste-panneaux-tole-dos');
    assert.ok(facade && dos, `${type}: tôle recto ou verso manquante`);
    assert.equal(facade.mat, 24); assert.equal(dos.mat, 24);
    for (const p of [facade, dos]) {
      const b = boite([p]);
      proche(b.min[0], -attendu.largeur / 2, `${type}: bord gauche`);
      proche(b.max[0], attendu.largeur / 2, `${type}: bord droit`);
      proche(b.min[1], attendu.bas, `${type}: bas de tôle`);
      proche(b.max[1], attendu.bas + attendu.hauteur, `${type}: haut de tôle`);
    }
    const total = boite(pieces);
    proche(total.min[1], 0, `${type}: pied`);
    proche(total.min[0], -attendu.largeur / 2, `${type}: largeur totale gauche`);
    proche(total.max[0], attendu.largeur / 2, `${type}: largeur totale droite`);
    assert.ok(total.max[1] <= attendu.bas + attendu.hauteur + 1e-8, `${type}: cadre trop haut`);
  }
});

verifier('façade vers -z, dos vers +z et normales lissées sur la tôle cabossée', () => {
  for (const { type, niveau, pieces } of modeles) {
    for (const [nom, signe] of [['poste-panneaux-tole-facade', -1], ['poste-panneaux-tole-dos', 1]]) {
      const p = pieces.find(p => p.nom === nom), parSommet = new Map();
      let reliefMin = Infinity, reliefMax = -Infinity;
      for (const t of p.tri) for (let i = 0; i < 3; i++) {
        assert.ok(t[i + 3][2] * signe > .9, `${type}/${nom}: face inversée ou déformée à l'excès`);
        const cle = t[i].map(v => v.toPrecision(14)).join(',');
        if (parSommet.has(cle)) {
          const normale = parSommet.get(cle);
          for (let k = 0; k < 3; k++) proche(t[i + 3][k], normale[k], `${type}/${nom}: raccord lissé`);
        } else parSommet.set(cle, t[i + 3]);
        reliefMin = Math.min(reliefMin, t[i][2]); reliefMax = Math.max(reliefMax, t[i][2]);
      }
      if (niveau === 0) {
        assert.ok(reliefMax - reliefMin > .0001, `${type}/${nom}: aucune cabosse géométrique`);
        assert.ok(reliefMax - reliefMin < .12, `${type}/${nom}: tôle trop déformée`);
      }
    }
  }
});

verifier('cadre métallique et deux pieds du grand panneau ancrés au sol', () => {
  for (const { type, pieces } of modeles) {
    const cadre = pieces.filter(p => p.nom.includes('cadre'));
    assert.ok(cadre.length > 0, `${type}: cadre absent`);
    for (const p of cadre) {
      assert.equal(p.mat, .25);
      assert.equal(JSON.stringify(p.couleur), JSON.stringify([.19, .19, .185]));
    }
    if (type !== 'grand') continue;
    const pieds = pieces.filter(p => /^poste-panneaux-pied-[gd]$/.test(p.nom));
    assert.equal(pieds.length, 2);
    const boites = pieds.map(p => boite([p])).sort((a, b) => a.min[0] - b.min[0]);
    for (const b of boites) { proche(b.min[1], 0, 'pied du grand'); assert.ok(b.max[1] > cotes.grand.bas); }
    assert.ok(boites[0].max[0] < 0 && boites[1].min[0] > 0, 'pieds non séparés');
  }
});

function sectionHorizontale(piece, y) {
  const points = [];
  for (const t of piece.tri) for (let i = 0; i < 3; i++) {
    const a = t[i], b = t[(i + 1) % 3], da = a[1] - y, db = b[1] - y;
    if (Math.abs(da) < 1e-10) points.push(a);
    if (da * db < 0) {
      const u = da / (da - db);
      points.push(a.map((v, k) => v + u * (b[k] - v)));
    }
  }
  assert.ok(points.length, `${piece.nom}: aucune section à y=${y}`);
  return {
    min: [0, 1, 2].map(k => Math.min(...points.map(p => p[k]))),
    max: [0, 1, 2].map(k => Math.max(...points.map(p => p[k])))
  };
}
verifier('cadre relié aux poteaux aux traverses basse et haute, hors platines', () => {
  for (const { type, pieces } of modeles) {
    const cadre = pieces.find(p => p.nom === 'poste-panneaux-cadre');
    const pieds = pieces.filter(p => /^poste-panneaux-pied-[gmd]$/.test(p.nom));
    // Ces coupes passent dans les traverses horizontales et au-dessus des
    // platines : leur grande profondeur ne doit pas masquer un panneau flottant.
    for (const y of [cotes[type].bas + .01, cotes[type].bas + cotes[type].hauteur - .025]) {
      const support = sectionHorizontale(cadre, y);
      for (const pied of pieds) {
        const montant = sectionHorizontale(pied, y);
        for (const axe of [0, 2]) {
          const recouvrement = Math.min(support.max[axe], montant.max[axe]) - Math.max(support.min[axe], montant.min[axe]);
          assert.ok(recouvrement > 1e-7, `${type}/${pied.nom}: séparation cadre/poteau à y=${y}, axe ${axe}`);
        }
      }
    }
  }
});

// Découpe d'un triangle contre le gabarit ouvert, y compris si aucun sommet
// initial n'y est : un renfort diagonal traversant le passage doit être rejeté.
function couper(poly, axe, limite, signe) {
  const resultat = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = signe * (a[axe] - limite), db = signe * (b[axe] - limite);
    if (da >= 0) resultat.push(a);
    if ((da >= 0) !== (db >= 0)) {
      const u = da / (da - db);
      resultat.push(a.map((v, k) => v + u * (b[k] - v)));
    }
  }
  return resultat;
}
verifier('passerelle : gabarit central de 14,90 m entièrement libre jusqu’à 5,50 m', () => {
  for (const { type, pieces } of modeles) {
    if (type !== 'passerelle') continue;
    for (const p of pieces) for (const t of p.tri) {
      let polygone = t.slice(0, 3);
      for (const [axe, limite, signe] of [[0, -7.45 + 1e-8, 1], [0, 7.45 - 1e-8, -1], [1, 1e-8, 1], [1, 5.5 - 1e-8, -1]]) {
        polygone = couper(polygone, axe, limite, signe);
      }
      assert.equal(polygone.length, 0, `${p.nom}: géométrie dans le passage libre`);
    }
  }
});

verifier('quatre palettes choisies par la graine et conservées entre niveaux', () => {
  for (const type of types) {
    const palettes = [];
    for (const graine of [0, 1, 2, 3]) {
      const couleurs = [0, 1].map(niveau => creer({ type, niveau, graine }).find(p => p.nom === 'poste-panneaux-tole-facade').couleur);
      assert.equal(JSON.stringify(couleurs[0]), JSON.stringify(couleurs[1]));
      palettes.push(JSON.stringify(couleurs[0]));
    }
    assert.equal(new Set(palettes).size, 4, `${type}: palettes confondues`);
  }
});

verifier('déterminisme après appels intercalés, autre VM et graines chaîne', () => {
  const creerAilleurs = charger();
  for (const { type, niveau, graine, pieces } of modeles) {
    creer({ type: 'passerelle', niveau: 1 - niveau, graine: graine + 19 });
    assert.equal(serialiser(creer({ type, niveau, graine })), serialiser(pieces));
    assert.equal(serialiser(creerAilleurs({ type, niveau, graine })), serialiser(pieces));
  }
  const a = serialiser(creer({ graine: 'lisiere-1983' }));
  assert.equal(a, serialiser(creerAilleurs({ graine: 'lisiere-1983' })));
  assert.notEqual(a, serialiser(creer({ graine: 'lisiere-1984' })));
});

verifier('aucun tableau partagé entre créations, options et voisins préservés', () => {
  const options = Object.freeze({ type: 'grand', graine: 42, niveau: 0 });
  const a = creer(options), b = creer(options), avant = serialiser(b);
  a[0].couleur[0] = 123;
  a[0].tri[0][0][0] = 456;
  a[0].tri[0][3][0] = 789;
  a[0].tri.pop();
  assert.equal(serialiser(b), avant);
  assert.equal(serialiser(creer(options)), avant);
});

verifier('défauts et entrées invalides : repli stable, niveau explicite, graine uint32', () => {
  const defaut = serialiser(creer({ type: 'bandeau', niveau: 0, graine: 1 }));
  for (const options of [undefined, null, {}, { type: 'inconnu' }, { niveau: -1 }, { niveau: 2 }, { niveau: '1' },
    { graine: null }, { graine: NaN }, { graine: Infinity }]) {
    assert.equal(serialiser(creer(options)), defaut);
  }
  assert.equal(serialiser(creer({ graine: -1 })), serialiser(creer({ graine: 0xffffffff })));
  assert.equal(serialiser(creer({ graine: 0x100000001 })), serialiser(creer({ graine: 1 })));
});

const maxima = types.map(type => `${type} ${[0, 1].map(niveau => Math.max(...modeles.filter(m => m.type === type && m.niveau === niveau).map(m => nombre(m.pieces)))).join('/')}`);
console.log(`${compte} vérifications panneaux réussies ; triangles N0/N1 : ${maxima.join(', ')}.`);
