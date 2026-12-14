// Réception autonome du sapin : contrat, géométrie, coûts et silhouette des trois niveaux.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Script, createContext } from 'node:vm';

const source = readFileSync(new URL('../src/poste/sapin.js', import.meta.url), 'utf8');
const BUDGETS = [9000, 1400, 160];
const GRAINES = [0, 1, 7, 0xdeadbeef, 0xffffffff];
const HAUTEURS = [12, 16, 20];
let controles = 0;
const mesures = { triangles: [0, 0, 0], ecartContourMax: 0, ecartContourMoyenMax: 0 };
const verifier = (nom, action) => { action(); controles++; console.log('ok ' + nom); };
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function charger() {
  const temoin = Object.freeze({ intact: true });
  const maths = Object.create(null, Object.getOwnPropertyDescriptors(Math));
  Object.defineProperty(maths, 'random', { value() { throw new Error('Hasard non déterministe interdit'); } });
  const contexte = { BITUME: { temoin, poste: { voisin: temoin } }, Math: Object.freeze(maths) };
  for (const nom of ['window', 'document', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket',
    'require', 'process', 'Date', 'performance', 'crypto', 'OffscreenCanvas', 'Worker']) {
    Object.defineProperty(contexte, nom, { get() { throw new Error('Dépendance interdite : ' + nom); } });
  }
  const cles = Object.keys(contexte).sort();
  const script = new Script(source, { filename: 'src/poste/sapin.js' });
  const vm = createContext(contexte);
  script.runInContext(vm, { timeout: 1000 });
  assert.deepEqual(Object.keys(contexte).sort(), cles, 'pas de nouvelle variable globale');
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.voisin, temoin, 'les autres pièces restent intactes');
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['sapin', 'voisin']);
  assert.equal(typeof contexte.BITUME.poste.sapin.creer, 'function');
  return { api: contexte.BITUME.poste.sapin, script, vm, contexte, temoin };
}

const { api } = charger();

function boite(pieces) {
  const b = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  for (const piece of pieces) for (const tri of piece.tri) for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 3; k++) {
      b.min[k] = Math.min(b.min[k], tri[i][k]);
      b.max[k] = Math.max(b.max[k], tri[i][k]);
    }
  }
  return b;
}

function valider(pieces, niveau, hauteur, etiquette) {
  assert(Array.isArray(pieces));
  assert.equal(pieces.length, 3, 'une pièce bois et deux pièces aiguilles');
  assert.equal(new Set(pieces.map(p => p.nom)).size, 3, 'noms uniques');
  const palettes = new Set();
  let triangles = 0;
  for (const piece of pieces) {
    assert.match(piece.nom, /^poste-sapin-.+/);
    assert.equal(piece.groupe, 'sapin');
    assert.deepEqual(Object.keys(piece).sort(), ['couleur', 'groupe', 'mat', 'nom', 'tri']);
    assert(Array.isArray(piece.couleur) && piece.couleur.length === 3);
    assert(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
    const palette = piece.mat + ':' + piece.couleur.join(',');
    assert(new Set(['26.25:0.06,0.045,0.033', '27.25:0.04,0.055,0.02',
      '27.25:0.085,0.1,0.032']).has(palette), palette);
    palettes.add(palette);
    assert(Array.isArray(piece.tri) && piece.tri.length > 0);
    triangles += piece.tri.length;
    for (const t of piece.tri) {
      assert(Array.isArray(t) && t.length === 6, etiquette + ' : six vecteurs par triangle');
      for (const v of t) {
        assert(Array.isArray(v) && v.length === 3, 'vecteur à trois composantes');
        assert(v.every(Number.isFinite), etiquette + ' : aucune composante NaN/Infinity');
      }
      const face = croix(moins(t[1], t[0]), moins(t[2], t[0]));
      const aireDouble = Math.hypot(...face);
      assert(aireDouble > 1e-14, etiquette + ' : aucun triangle dégénéré');
      for (const n of t.slice(3)) {
        assert(Math.abs(Math.hypot(...n) - 1) < 1e-8, etiquette + ' : normale unitaire');
        assert(produit(face, n) / aireDouble > 1e-8, etiquette + ' : normale et face de même sens');
      }
    }
  }
  assert.equal(palettes.size, 3);
  assert(triangles <= BUDGETS[niveau], etiquette + ' : ' + triangles + ' triangles');
  mesures.triangles[niveau] = Math.max(mesures.triangles[niveau], triangles);
  const b = boite(pieces);
  assert(Math.abs(b.min[1]) < 1e-8, etiquette + ' : pied à y = 0');
  assert(Math.abs(b.max[1] - hauteur) < 1e-7, etiquette + ' : hauteur en mètres');
  assert(b.min[0] < 0 && b.max[0] > 0 && b.min[2] < 0 && b.max[2] > 0, 'houppier autour du tronc');
  const largeur = Math.max(b.max[0] - b.min[0], b.max[2] - b.min[2]);
  assert(largeur > hauteur * .06 && largeur < hauteur * .65, 'port élancé à une échelle cohérente');
  const bois = pieces.find(p => p.mat === 26.25);
  assert(bois.tri.some(t => produit(t[3], t[4]) < .99999 || produit(t[4], t[5]) < .99999),
    'le fût utilise des normales lissées et non un éclairage plat par triangle');
  const pied = bois.tri.flatMap(t => t.slice(0, 3)).filter(p => Math.abs(p[1]) < 1e-8);
  assert(pied.length >= 3, 'le bois atteint le sol');
  for (const axe of [0, 2]) {
    const min = Math.min(...pied.map(p => p[axe])), max = Math.max(...pied.map(p => p[axe]));
    assert(Math.abs(min + max) < hauteur * .02, 'pied du tronc sur l’axe y');
    assert(Math.max(Math.abs(min), Math.abs(max)) < hauteur * .06, 'pas de souche hors échelle');
  }
  return triangles;
}

verifier('API autonome sans DOM, réseau, dépendance ni hasard global ; voisin préservé', () => {
  const { api: autre, script, vm, contexte, temoin } = charger();
  const avant = empreinte(autre.creer());
  script.runInContext(vm, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.voisin, temoin);
  assert.equal(empreinte(contexte.BITUME.poste.sapin.creer()), avant, 'chargement réentrant');
});

verifier('géométrie finie, normales unitaires, faces directes, matières, cotes et budgets sur 45 arbres', () => {
  for (const graine of GRAINES) for (const hauteur of HAUTEURS) for (let niveau = 0; niveau < 3; niveau++) {
    valider(api.creer({ graine, hauteur, niveau }), niveau, hauteur, `${graine}/${hauteur}/${niveau}`);
  }
});

verifier('déterminisme indépendant de l’ordre des appels et de l’instance du module', () => {
  const autre = charger().api;
  for (let niveau = 0; niveau < 3; niveau++) {
    const signatures = new Set();
    for (const graine of GRAINES) {
      const options = Object.freeze({ graine, niveau, hauteur: 16 });
      const attendu = empreinte(api.creer(options));
      api.creer({ graine: graine ^ 0x5a5a, niveau: (niveau + 1) % 3, hauteur: 20 });
      assert.equal(empreinte(api.creer(options)), attendu);
      assert.equal(empreinte(autre.creer(options)), attendu);
      signatures.add(attendu);
    }
    assert.equal(signatures.size, GRAINES.length, 'la graine change chaque silhouette');
  }
});

verifier('options par défaut et bornes de hauteur ; aucun résultat partagé mutable', () => {
  const defaut = api.creer();
  valider(defaut, 0, 16, 'défaut');
  assert.equal(empreinte(defaut), empreinte(api.creer({})));
  for (const niveau of [0, 1, 2]) {
    for (const [hauteur, attendue] of [[5, 12], [25, 20]]) {
      valider(api.creer({ graine: 3, hauteur, niveau }), niveau, attendue, 'hauteur bornée');
    }
  }
  const options = Object.freeze({ graine: 73, hauteur: 12, niveau: 2 });
  const premier = api.creer(options), avant = empreinte(premier);
  premier[0].tri[0][0][0] += 100;
  premier[1].couleur[0] = 1;
  assert.equal(empreinte(api.creer(options)), avant, 'une utilisation ne corrompt pas la suivante');
});

// Enveloppe projetée indépendante du générateur : coupe les vrais triangles à 64 hauteurs.
// Elle compare la silhouette, sans imposer de topologie ni de rang de branche au maillage.
function profil(pieces, hauteur, angle) {
  const lignes = 64, min = new Float64Array(lignes).fill(Infinity);
  const max = new Float64Array(lignes).fill(-Infinity), ca = Math.cos(angle), sa = Math.sin(angle);
  for (const piece of pieces) for (const tri of piece.tri) {
    const v = tri.slice(0, 3).map(p => [p[0] * ca - p[2] * sa, p[1]]);
    const bas = Math.max(0, Math.floor(Math.min(...v.map(p => p[1])) / hauteur * lignes));
    const haut = Math.min(lignes - 1, Math.floor(Math.max(...v.map(p => p[1])) / hauteur * lignes));
    for (let ligne = bas; ligne <= haut; ligne++) {
      const y = hauteur * (ligne + .5) / lignes;
      for (let i = 0; i < 3; i++) {
        const a = v[i], b = v[(i + 1) % 3], dy = b[1] - a[1];
        if (Math.abs(dy) < 1e-12 || y < Math.min(a[1], b[1]) || y > Math.max(a[1], b[1])) continue;
        const x = a[0] + (b[0] - a[0]) * (y - a[1]) / dy;
        min[ligne] = Math.min(min[ligne], x); max[ligne] = Math.max(max[ligne], x);
      }
    }
  }
  return { min, max };
}

verifier('silhouette et pointe conservées aux niveaux 1 et 2 dans quatre directions', () => {
  const hauteur = 16;
  for (const graine of [0, 7, 0xdeadbeef]) {
    const modeles = [0, 1, 2].map(niveau => api.creer({ graine, hauteur, niveau }));
    const couts = modeles.map(pieces => pieces.reduce((n, p) => n + p.tri.length, 0));
    assert(couts[0] > couts[1] && couts[1] > couts[2], 'le détail diminue effectivement avec le niveau');
    const boites = modeles.map(boite);
    for (const angle of [0, Math.PI / 4, Math.PI / 2, Math.PI * 3 / 4]) {
      const profils = modeles.map(p => profil(p, hauteur, angle));
      for (let niveau = 1; niveau < 3; niveau++) {
        let somme = 0, max = 0, echantillons = 0;
        for (const bord of ['min', 'max']) for (let i = 0; i < profils[0][bord].length; i++) {
          const a = profils[0][bord][i], b = profils[niveau][bord][i];
          assert(Number.isFinite(a) && Number.isFinite(b), 'un fût relie le pied à la pointe à chaque niveau');
          const ecart = Math.abs(a - b) / hauteur;
          somme += ecart; max = Math.max(max, ecart); echantillons++;
        }
        mesures.ecartContourMax = Math.max(mesures.ecartContourMax, max);
        mesures.ecartContourMoyenMax = Math.max(mesures.ecartContourMoyenMax, somme / echantillons);
        assert(max <= .10, `contour trop déplacé : graine ${graine}, niveau ${niveau}, ${max * 100} % hauteur`);
        assert(somme / echantillons <= .03, 'le contour moyen reste à moins de 3 % de la hauteur');
        for (const borne of ['min', 'max']) for (const axe of [0, 2]) {
          assert(Math.abs(boites[0][borne][axe] - boites[niveau][borne][axe]) <= hauteur * .08,
            'les extrémités de la couronne ne changent pas fortement au passage de niveau');
        }
      }
    }
  }
});

console.log(JSON.stringify({ controles, ...mesures }));
