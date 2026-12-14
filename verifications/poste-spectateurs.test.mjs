// Mission 30 : contrat autonome du groupe de six spectateurs, sans moteur ni DOM.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/spectateurs.js', import.meta.url), 'utf8');
const interdit = () => { throw new Error('Dépendance, horloge ou hasard extérieur aux spectateurs'); };
function charger() {
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    BITUME: { temoin, poste: { temoin } },
    Math: Object.assign(Object.create(Math), { random: interdit }),
    Date: interdit, performance: { now: interdit },
    document: new Proxy({}, { get: interdit }), window: new Proxy({}, { get: interdit }),
    fetch: interdit, XMLHttpRequest: interdit, WebSocket: interdit, Image: interdit,
    require: interdit, setTimeout: interdit, setInterval: interdit,
  });
  vm.runInContext(source, contexte, { filename: 'spectateurs.js', timeout: 5000 });
  assert.equal(contexte.BITUME.temoin, temoin, 'les autres modules sont conservés');
  assert.equal(contexte.BITUME.poste.temoin, temoin, 'le registre poste est conservé');
  assert.equal(typeof contexte.BITUME.poste.spectateurs.creer, 'function');
  return contexte.BITUME.poste.spectateurs.creer;
}
const creer = charger();
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const triangles = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const ids = ['01', '02', '03', '04', '05', '06'];
const prefixe = id => 'poste-spectateurs-personne-' + id + '-';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const proche = (a, b, e = 1e-8) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b} (tolérance ${e})`);
function bornes(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const piece of pieces) for (const t of piece.tri) for (let i = 0; i < 3; i++) {
    for (let axe = 0; axe < 3; axe++) {
      min[axe] = Math.min(min[axe], t[i][axe]);
      max[axe] = Math.max(max[axe], t[i][axe]);
    }
  }
  return { min, max };
}
let controles = 0;
function verifier(nom, fn) { fn(); controles++; console.log('ok ' + nom); }

verifier('IIFE autonome, sans dépendance, ressource ni hasard non déterministe', () => {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  for (const expression of [/Math\s*\.\s*random/, /\b(?:fetch|require|import)\s*\(/,
    /\b(?:window|document|XMLHttpRequest|WebSocket|Image|localStorage|sessionStorage)\b/, /\bDate\b/]) {
    assert.ok(!expression.test(code), `construction autonome : ${expression}`);
  }
  assert.ok(Array.isArray(creer()), 'appel sans options');
  assert.equal(empreinte(creer()), empreinte(creer({})), 'options par défaut stables');
});

const echantillons = [];
for (const graine of [0, 1, 20261214, 0xffffffff]) for (const niveau of [0, 1]) {
  echantillons.push({ graine, niveau, pieces: creer(Object.freeze({ graine, niveau })) });
}

verifier('NaN, format, matières, couleurs linéaires bornées, normales et faces', () => {
  for (const { graine, niveau, pieces } of echantillons) {
    const noms = new Set();
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    for (const p of pieces) {
      const ou = `graine ${graine}, niveau ${niveau}, ${p.nom}`;
      assert.match(p.nom, /^poste-spectateurs-.+/);
      assert.ok(!noms.has(p.nom), ou + ' : nom unique');
      noms.add(p.nom);
      assert.equal(p.groupe, 'spectateurs', ou);
      assert.ok(matieres.has(p.mat), ou + ' : matière autorisée');
      assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3, ou + ' : une couleur par pièce');
      assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), ou + ' : couleur [0,1]');
      assert.ok(Array.isArray(p.tri) && p.tri.length > 0, ou + ' : maillage non vide');
      for (let index = 0; index < p.tri.length; index++) {
        const t = p.tri[index], face = ou + ', triangle ' + index;
        assert.ok(Array.isArray(t) && t.length === 6, face + ' : trois positions et trois normales');
        for (const v of t) assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), face + ' : vecteur fini');
        const n = cross(sub(t[1], t[0]), sub(t[2], t[0]));
        assert.ok(Math.hypot(...n) > 1e-13, face + ' : aire non nulle');
        for (const normale of t.slice(3)) {
          proche(Math.hypot(...normale), 1, 1e-7);
          assert.ok(dot(n, normale) > 0, face + ' : winding cohérent avec la normale extérieure');
        }
      }
    }
  }
});

verifier('budgets et emprise de quatre mètres sur un, au sol', () => {
  for (const { niveau, pieces } of echantillons) {
    const nombre = triangles(pieces), { min, max } = bornes(pieces);
    assert.ok(nombre <= (niveau === 0 ? 12000 : 1500), `niveau ${niveau} : ${nombre} triangles`);
    assert.ok(min[0] >= -2 - 1e-8 && max[0] <= 2 + 1e-8, 'x dans [-2, 2] m');
    assert.ok(min[2] >= -.5 - 1e-8 && max[2] <= .5 + 1e-8, 'z dans [-0,5, 0,5] m');
    assert.ok(min[1] >= -1e-8 && max[1] <= 2.4 + 1e-8, 'aucune pénétration du sol ; hauteur ≤ 2,4 m');
    proche(min[1], 0);
  }
});

verifier('exactement six personnes complètes et distinctes, chacune avec des appuis au sol', () => {
  for (const { pieces } of echantillons) {
    const personnes = new Set(pieces.map(p => /^poste-spectateurs-personne-(\d{2})-/.exec(p.nom)?.[1]).filter(Boolean));
    assert.deepEqual([...personnes].sort(), ids);
    const centres = [];
    for (const id of ids) {
      const personne = pieces.filter(p => p.nom.startsWith(prefixe(id)));
      const tetes = personne.filter(p => p.nom === prefixe(id) + 'tete');
      assert.equal(tetes.length, 1, `personne ${id} : une tête`);
      const b = bornes(personne), tete = bornes(tetes);
      proche(b.min[1], 0);
      assert.ok(tete.max[1] >= 1.5 && tete.max[1] <= 1.9, `personne ${id} : proportions humaines`);
      const pantalon = bornes(personne.filter(p => p.nom === prefixe(id) + 'pantalon'));
      const chaussures = bornes(personne.filter(p => p.nom === prefixe(id) + 'chaussures'));
      assert.ok(pantalon.min[1] <= chaussures.max[1], `personne ${id} : pantalon raccordé aux chaussures`);
      centres.push((tete.min[0] + tete.max[0]) / 2);
    }
    centres.sort((a, b) => a - b);
    for (let i = 1; i < centres.length; i++) assert.ok(centres[i] - centres[i - 1] > .3, 'six silhouettes séparées');
  }
});

verifier('têtes fermées orientées vers l’extérieur et normales effectivement lissées', () => {
  for (const { pieces } of echantillons) for (const id of ids) {
    const p = pieces.find(p => p.nom === prefixe(id) + 'tete');
    const b = bornes([p]), centre = b.min.map((v, k) => (v + b.max[k]) / 2);
    const aretes = new Map(), cle = v => v.map(x => Math.round(x * 1e10)).join(',');
    let volumeSix = 0, lisses = 0;
    for (const t of p.tri) {
      for (let k = 0; k < 3; k++) {
        const a = cle(t[k]), b = cle(t[(k + 1) % 3]);
        const idArete = a < b ? a + '/' + b : b + '/' + a;
        const compte = aretes.get(idArete) || [0, 0];
        compte[0]++; compte[1] += a < b ? 1 : -1;
        aretes.set(idArete, compte);
      }
      volumeSix += dot(sub(t[0], centre), cross(sub(t[1], centre), sub(t[2], centre)));
      const n = cross(sub(t[1], t[0]), sub(t[2], t[0]));
      const longueur = Math.hypot(...n);
      if (t.slice(3).some(v => dot(n, v) / longueur < .9999)) lisses++;
    }
    for (const [nombre, orientation] of aretes.values()) {
      assert.equal(nombre, 2, p.nom + ' : surface fermée sans trou');
      assert.equal(orientation, 0, p.nom + ' : arêtes partagées en sens opposés');
    }
    assert.ok(volumeSix > 0, p.nom + ' : volume signé positif (faces extérieures)');
    assert.ok(lisses > p.tri.length / 2, p.nom + ' : normales de surface, pas de simple facettage');
  }
});

verifier('un parapluie ouvert et des tenues de saison variées aux deux niveaux', () => {
  for (const { pieces } of echantillons) {
    const toile = pieces.filter(p => p.nom === 'poste-spectateurs-parapluie-toile');
    assert.equal(toile.length, 1, 'une seule toile de parapluie');
    const b = bornes(toile);
    assert.ok(b.min[1] > 1.7 && b.max[1] > 2, 'parapluie ouvert au-dessus des têtes');
    assert.ok(b.max[0] - b.min[0] > .6 && b.max[2] - b.min[2] > .6, 'envergure crédible de la toile');
    const tissus = pieces.filter(p => p.nom.startsWith('poste-spectateurs-personne-') && p.mat === 29.125);
    assert.ok(new Set(tissus.map(p => p.couleur.join(','))).size >= 4, 'au moins quatre teintes de tissu');
    for (const id of ids) assert.ok(tissus.some(p => p.nom.startsWith(prefixe(id))), 'tenue textile pour chaque personne');
  }
});

verifier('déterminisme par graine et niveau, y compris dans un nouveau contexte', () => {
  const creerAilleurs = charger();
  for (const { graine, niveau, pieces } of echantillons) {
    const attendu = empreinte(pieces);
    assert.equal(empreinte(creer({ graine, niveau })), attendu);
    assert.equal(empreinte(creerAilleurs({ graine, niveau })), attendu);
  }
  for (const niveau of [0, 1]) {
    assert.notEqual(empreinte(creer({ graine: 0, niveau })), empreinte(creer({ graine: 1, niveau })), 'la graine varie réellement le groupe');
  }
});

verifier('appels indépendants et options intactes', () => {
  const options = Object.freeze({ graine: 42, niveau: 0 });
  const avant = empreinte(creer(options)), modifiable = creer(options);
  modifiable[0].tri[0][0][0] += 10;
  modifiable[0].tri[0][3][0] += 10;
  modifiable[0].couleur[0] = 1 - modifiable[0].couleur[0];
  assert.equal(empreinte(creer(options)), avant, 'aucun tableau mutable conservé entre constructions');
  assert.deepEqual(options, { graine: 42, niveau: 0 });
});

verifier('le niveau simplifié conserve personnes, poses et position du parapluie', () => {
  const fin = creer({ graine: 20261214, niveau: 0 }), loin = creer({ graine: 20261214, niveau: 1 });
  assert.ok(triangles(loin) < triangles(fin), 'niveau 1 réellement simplifié');
  for (const nom of [...ids.map(id => prefixe(id) + 'tete'), 'poste-spectateurs-parapluie-toile']) {
    const a = bornes(fin.filter(p => p.nom === nom)), b = bornes(loin.filter(p => p.nom === nom));
    for (let axe = 0; axe < 3; axe++) {
      proche((a.min[axe] + a.max[axe]) / 2, (b.min[axe] + b.max[axe]) / 2, .035);
      proche(a.max[axe] - a.min[axe], b.max[axe] - b.min[axe], .075);
    }
  }
});

const resume = [0, 1].map(niveau => `N${niveau}=${triangles(creer({ graine: 20261214, niveau }))}`);
console.log(`poste-spectateurs : ${controles} contrôles réussis ; ${resume.join(', ')} triangles.`);
