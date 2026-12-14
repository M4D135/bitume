// Mission 23 : contrat autonome, cotes en mètres, géométrie et deux niveaux de détail.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/depanneuse.js', import.meta.url), 'utf8');
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const proche = (a, b, e = 1e-8) => assert.ok(Math.abs(a - b) <= e, `${a} au lieu de ${b}`);
const soustraire = (a, b) => a.map((v, k) => v - b[k]);
const produit = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scalaire = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const compter = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
let controles = 0;
function verifier(nom, fn) { fn(); controles++; console.log(`ok ${nom}`); }

function charger() {
  const interdit = nom => { throw new Error(`Le générateur dépend de ${nom}`); };
  const maths = Object.create(Math);
  Object.defineProperty(maths, 'random', { value: () => interdit('Math.random') });
  Object.freeze(maths);
  const temoin = Object.freeze({ present: true });
  const bac = { Math: maths, BITUME: { temoin, poste: { temoin } } };
  // Ces accès échouent dès la lecture : aucun hôte graphique ou réseau n'est nécessaire.
  for (const nom of ['window', 'document', 'navigator', 'Image', 'fetch', 'XMLHttpRequest',
    'WebSocket', 'require', 'process', 'Date', 'performance', 'setTimeout', 'setInterval']) {
    Object.defineProperty(bac, nom, { get: () => interdit(nom) });
  }
  const contexte = vm.createContext(bac, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext(source, contexte, { filename: 'depanneuse.js', timeout: 10000 });
  assert.equal(contexte.BITUME.temoin, temoin, 'le registre BITUME existant est conservé');
  assert.equal(contexte.BITUME.poste.temoin, temoin, 'les autres pièces sont conservées');
  assert.equal(typeof contexte.BITUME.poste.depanneuse?.creer, 'function');
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['depanneuse', 'temoin']);
  return contexte;
}

function creer(contexte, options) {
  contexte.optionsTest = options;
  try {
    return vm.runInContext('BITUME.poste.depanneuse.creer(optionsTest)', contexte, { timeout: 10000 });
  } finally {
    delete contexte.optionsTest;
  }
}

function boite(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of pieces) for (const t of p.tri) for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], t[i][k]); max[k] = Math.max(max[k], t[i][k]); }
  }
  return { min, max };
}

// Intersection d'une verticale (x, z) avec les vrais triangles, sans boîte approximative.
function hauteurs(pieces, x, z) {
  const resultat = [];
  for (const p of pieces) for (const [a, b, c] of p.tri) {
    const det = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if (Math.abs(det) < 1e-14) continue;
    const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / det;
    const v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / det;
    const w = 1 - u - v;
    if (u >= -1e-8 && v >= -1e-8 && w >= -1e-8) resultat.push(u * a[1] + v * b[1] + w * c[1]);
  }
  return resultat;
}

function choisir(pieces, motif) {
  const resultat = pieces.filter(p => motif.test(p.nom));
  assert.ok(resultat.length, `élément absent : ${motif}`);
  return resultat;
}

const contexte = charger();
const niveaux = [0, 1].map(niveau => creer(contexte, Object.freeze({ niveau })));
const budgets = [12000, 1500];

for (const [niveau, pieces] of niveaux.entries()) {
  verifier(`niveau ${niveau} : pièces, matières, couleurs linéaires et budget`, () => {
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set();
    for (const p of pieces) {
      assert.match(p.nom, /^poste-depanneuse-[a-z0-9-]+$/);
      assert.ok(!noms.has(p.nom), `nom dupliqué : ${p.nom}`);
      noms.add(p.nom);
      assert.equal(p.groupe, 'depanneuse');
      assert.ok(matieres.has(p.mat), `${p.nom} : matière inconnue ${p.mat}`);
      assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3);
      assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), `${p.nom} : couleur hors [0, 1]`);
      assert.ok(Array.isArray(p.tri) && p.tri.length > 0, `${p.nom} : pièce vide`);
    }
    const total = compter(pieces);
    assert.ok(total > 0 && total <= budgets[niveau], `${total} triangles, plafond ${budgets[niveau]}`);
  });

  verifier(`niveau ${niveau} : coordonnées finies, triangles non dégénérés et normales unitaires`, () => {
    let trianglesLisses = 0;
    for (const p of pieces) for (const [i, t] of p.tri.entries()) {
      const nom = `${p.nom}, triangle ${i}`;
      assert.ok(Array.isArray(t) && t.length === 6, nom);
      for (const v of t) {
        assert.ok(Array.isArray(v) && v.length === 3, nom);
        assert.ok(v.every(Number.isFinite), `${nom} : NaN ou infini`);
      }
      const face = produit(soustraire(t[1], t[0]), soustraire(t[2], t[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-12, `${nom} : aire nulle`);
      for (const n of t.slice(3)) {
        proche(Math.hypot(...n), 1, 1e-6);
        assert.ok(scalaire(face, n) / aireDouble > 1e-8, `${nom} : normale opposée à la face`);
      }
      if (scalaire(t[3], t[4]) < .99999 || scalaire(t[3], t[5]) < .99999) trianglesLisses++;
    }
    assert.ok(trianglesLisses > 20, 'les surfaces courbes ont des normales interpolées');
  });

  verifier(`niveau ${niveau} : longueur de 6,5 m, sol et disposition du camion`, () => {
    const b = boite(pieces);
    proche(b.min[0], -3.25);
    proche(b.max[0], 3.25);
    proche(b.max[0] - b.min[0], 6.5);
    proche(b.min[1], 0);
    assert.ok(b.max[1] >= 2.5 && b.max[1] <= 3.8, `hauteur ${b.max[1]} m`);
    assert.ok(b.max[2] - b.min[2] >= 2.2 && b.max[2] - b.min[2] <= 3.2, 'largeur de camion, rétroviseurs compris');
    const cabine = boite(choisir(pieces, /cabine/));
    const plateau = boite(choisir(pieces, /plateau/));
    const grue = boite(choisir(pieces, /grue/));
    const phare = boite(choisir(pieces, /gyrophare/));
    const retros = boite(choisir(pieces, /retroviseurs?/));
    assert.ok((cabine.min[0] + cabine.max[0]) / 2 > 1, 'cabine à l’avant, sur +x');
    assert.ok(plateau.min[0] < -3 && plateau.max[0] < cabine.max[0] - 1, 'plateau derrière la cabine');
    assert.ok(grue.max[1] > plateau.max[1] + .5, 'grue au-dessus du plateau');
    assert.ok(phare.min[1] > cabine.min[1] + 1, 'gyrophare au-dessus de la cabine');
    assert.ok(retros.min[2] < -1 && retros.max[2] > 1, 'rétroviseurs présents des deux côtés');
  });

  verifier(`niveau ${niveau} : pneus orientés vers l’extérieur, rayon et contact avec le sol`, () => {
    const pneus = choisir(pieces, /pneus?/);
    for (const [x, avant] of [[2.02, true], [-1.62, false]]) for (const droite of [false, true]) {
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      let nombre = 0, volume = 0;
      for (const p of pneus) for (const t of p.tri) {
        if ((t[0][0] > 0) !== avant || (t[0][2] > 0) !== droite) continue;
        // Le volume signé distingue une roue extérieure d'un volume entièrement inversé.
        volume += scalaire(t[0], produit(t[1], t[2])) / 6;
        for (const v of t.slice(0, 3)) {
          nombre++;
          for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], v[k]); max[k] = Math.max(max[k], v[k]); }
        }
      }
      assert.ok(nombre > 0, `pneu manquant : x=${x}, côté ${droite ? 'droit' : 'gauche'}`);
      assert.ok(volume > .01, `volume du pneu retourné ou vide : ${volume}`);
      proche((min[0] + max[0]) / 2, x);
      proche((max[0] - min[0]) / 2, .49, 1e-6);
      proche(min[1], 0);
      proche(max[1], .98, 1e-6);
      assert.ok(max[2] - min[2] > .1, 'le pneu possède une largeur réelle');
    }
  });

  verifier(`niveau ${niveau} : le plateau dégage réellement les pneus arrière`, () => {
    const pneus = choisir(pieces, /pneus?/), plateau = choisir(pieces, /plateau/);
    for (const x of [-1.82, -1.62, -1.42]) for (const z of [-1.10, 1.10]) {
      const roue = hauteurs(pneus, x, z), plancher = hauteurs(plateau, x, z);
      assert.ok(roue.length && plancher.length, `rayon de contrôle hors géométrie à (${x}, ${z})`);
      const jeu = Math.min(...plancher) - Math.max(...roue);
      assert.ok(jeu >= .01, `le plateau touche la roue à (${x}, ${z}) : dégagement ${jeu} m`);
    }
  });

}

verifier('niveau 1 plus léger, niveau 0 par défaut, sans mutation des options', () => {
  assert.ok(compter(niveaux[1]) < compter(niveaux[0]));
  assert.equal(empreinte(creer(contexte)), empreinte(niveaux[0]));
  const options = Object.freeze({ niveau: 1 });
  assert.equal(empreinte(creer(contexte, options)), empreinte(niveaux[1]));
  assert.deepEqual(options, { niveau: 1 });
});

verifier('déterminisme, indépendance entre appels et entre contextes JavaScript', () => {
  const autre = charger();
  for (const niveau of [0, 1]) {
    const attendu = empreinte(niveaux[niveau]);
    assert.equal(empreinte(creer(contexte, { niveau })), attendu);
    assert.equal(empreinte(creer(autre, { niveau })), attendu);
    // Déformer son exemplaire ne doit corrompre ni le prochain ni les précédents.
    const exemplaire = creer(contexte, { niveau });
    exemplaire[0].couleur[0] = 123;
    exemplaire[0].tri[0][0][0] = 123;
    exemplaire[0].tri[0][3][0] = 123;
    exemplaire.pop();
    assert.equal(empreinte(creer(contexte, { niveau })), attendu);
    assert.equal(empreinte(niveaux[niveau]), attendu, 'les résultats ne partagent pas de tableaux mutables');
  }
});

console.log(`${controles} contrôles dépanneuse réussis — triangles : ${niveaux.map(compter).join(' / ')}.`);
