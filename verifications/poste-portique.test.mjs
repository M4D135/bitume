import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';

const source = readFileSync(new URL('../src/poste/portique.js', import.meta.url), 'utf8');
const MATIERES = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const EPS = 1e-8;

function charger() {
  const temoin = Object.freeze({ intact: true });
  const contexte = createContext({ BITUME: { temoin, poste: { temoin } } });
  for (const nom of ['window', 'document', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket', 'require', 'process']) {
    Object.defineProperty(contexte, nom, {
      get() { throw new Error(`Dépendance interdite : ${nom}`); }
    });
  }
  runInContext('Math.random = () => { throw new Error("Hasard non déterministe"); }; Object.freeze(Math);', contexte);
  const globals = Reflect.ownKeys(contexte);
  runInContext(source, contexte, { filename: 'src/poste/portique.js', timeout: 5000 });
  assert.deepEqual(Reflect.ownKeys(contexte), globals, 'aucune variable globale ajoutée');
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.equal(typeof contexte.BITUME.poste.portique?.creer, 'function');
  return contexte.BITUME.poste.portique;
}

const module = charger();
const modeles = [0, 1].map(niveau => module.creer(Object.freeze({ niveau })));
const soustraire = (a, b) => a.map((v, i) => v - b[i]);
const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nombreTriangles = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);

function bornes(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const piece of pieces) for (const triangle of piece.tri) for (const point of triangle.slice(0, 3)) {
    for (let axe = 0; axe < 3; axe++) {
      min[axe] = Math.min(min[axe], point[axe]);
      max[axe] = Math.max(max[axe], point[axe]);
    }
  }
  return { min, max, taille: max.map((v, i) => v - min[i]), centre: max.map((v, i) => (v + min[i]) / 2) };
}

// Intersection réelle avec le couloir : un triangle peut le traverser alors que
// ses trois sommets se trouvent tous hors de la piste.
function couperZ(polygone, limite, sens) {
  const resultat = [];
  for (let i = 0; i < polygone.length; i++) {
    const a = polygone[i], b = polygone[(i + 1) % polygone.length];
    const dedansA = sens * (a[2] - limite) >= 0;
    const dedansB = sens * (b[2] - limite) >= 0;
    if (dedansA) resultat.push(a);
    if (dedansA !== dedansB) {
      const t = (limite - a[2]) / (b[2] - a[2]);
      resultat.push(a.map((v, j) => v + t * (b[j] - v)));
    }
  }
  return resultat;
}

function surLaPiste(triangle) {
  return couperZ(couperZ(triangle.slice(0, 3), -7 + EPS, 1), 7 - EPS, -1);
}

test('chargement autonome, API et niveau détaillé par défaut', () => {
  assert.doesNotMatch(source, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/u);
  assert.doesNotMatch(source, /\b(?:import\s*(?:\(|['"{*])|require\s*\()/u);
  assert.equal(JSON.stringify(module.creer()), JSON.stringify(modeles[0]));
  assert.equal(JSON.stringify(module.creer({})), JSON.stringify(modeles[0]));
});

for (const niveau of [0, 1]) {
  const pieces = modeles[niveau];

  test(`niveau ${niveau} : pièces, matériaux, couleurs et budget`, () => {
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set();
    for (const p of pieces) {
      assert.equal(typeof p.nom, 'string');
      assert.ok(p.nom.startsWith('poste-portique-') && p.nom.length > 15, p.nom);
      assert.ok(!noms.has(p.nom), `nom dupliqué : ${p.nom}`);
      noms.add(p.nom);
      assert.equal(p.groupe, 'portique', p.nom);
      assert.ok(MATIERES.has(p.mat), `${p.nom} : matière ${p.mat}`);
      assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3, p.nom);
      assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), `${p.nom} : couleur linéaire`);
      assert.ok(Array.isArray(p.tri) && p.tri.length > 0, `${p.nom} : géométrie vide`);
    }
    const total = nombreTriangles(pieces);
    assert.ok(total > 0 && total <= (niveau === 0 ? 9000 : 1000), `${total} triangles`);
    if (niveau === 1) assert.ok(total < nombreTriangles(modeles[0]), 'le niveau 1 réduit réellement la géométrie');
  });

  test(`niveau ${niveau} : nombres finis, aires, normales unitaires et orientation`, () => {
    let lissageObserve = false;
    for (const p of pieces) for (let i = 0; i < p.tri.length; i++) {
      const t = p.tri[i], contexte = `${p.nom}, triangle ${i}`;
      assert.ok(Array.isArray(t) && t.length === 6, contexte);
      for (const v of t) {
        assert.ok(Array.isArray(v) && v.length === 3, contexte);
        assert.ok(v.every(Number.isFinite), `${contexte} : NaN/Infini`);
      }
      const face = croix(soustraire(t[1], t[0]), soustraire(t[2], t[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-12, `${contexte} : triangle dégénéré`);
      for (const normale of t.slice(3)) {
        assert.ok(Math.abs(Math.hypot(...normale) - 1) < 1e-6, `${contexte} : normale non unitaire`);
        assert.ok(produit(face, normale) / aireDouble > 1e-7, `${contexte} : face retournée`);
      }
      if (Math.hypot(...soustraire(t[3], t[4])) > 0.01) lissageObserve = true;
    }
    assert.ok(lissageObserve, 'les surfaces rondes doivent porter des normales lissées');
  });

  test(`niveau ${niveau} : cotes métriques et deux pylônes hors piste`, () => {
    const b = bornes(pieces);
    assert.ok(Math.abs(b.min[1]) < EPS, 'les pieds reposent sur y=0');
    assert.ok(b.max[1] >= 7 && b.max[1] <= 10, 'hauteur totale du portique');
    assert.ok(b.min[2] <= -7.4 && b.max[2] >= 7.4, 'appuis de part et d’autre de la piste de 14 m');
    assert.ok(b.min[2] >= -9 && b.max[2] <= 9, 'emprise latérale inférieure à 18 m');
    assert.ok(b.min[0] >= -2.2 && b.max[0] <= 2.2, 'profondeur longitudinale du portique');
    for (const [cote, signe] of [['gauche', -1], ['droite', 1]]) {
      const appui = pieces.filter(p => p.nom.includes(`pylone-${cote}`));
      assert.ok(appui.length > 0, `pylône ${cote} présent`);
      const a = bornes(appui);
      assert.ok(a.min[1] <= 0.6 && a.max[1] >= 7, `pylône ${cote} porteur`);
      for (const hauteur of [0.6, 2.5, 5.5]) {
        assert.ok(appui.some(p => p.tri.some(t => {
          const v = t.slice(0, 3);
          return Math.min(...v.map(q => q[1])) <= hauteur && Math.max(...v.map(q => q[1])) >= hauteur
            && v.every(q => signe * q[2] >= 7 - EPS);
        })), `pylône ${cote} continu à ${hauteur} m et hors piste`);
      }
    }
  });

  test(`niveau ${niveau} : tout triangle sur la piste laisse 6 m de dégagement`, () => {
    let hauteurMin = Infinity;
    for (const p of pieces) for (const t of p.tri) for (const point of surLaPiste(t)) {
      hauteurMin = Math.min(hauteurMin, point[1]);
      assert.ok(point[1] >= 6 - EPS, `${p.nom} obstrue la piste à y=${point[1]}`);
    }
    assert.ok(Number.isFinite(hauteurMin), 'la poutre enjambe effectivement la piste');
  });

  test(`niveau ${niveau} : poutre treillis, passerelle et câbles`, () => {
    for (const mot of ['poutre', 'passerelle', 'cables']) {
      const sousEnsemble = pieces.filter(p => p.nom.includes(mot));
      assert.ok(sousEnsemble.length > 0, `${mot} présent`);
      const b = bornes(sousEnsemble);
      assert.ok(b.taille[2] > 14, `${mot} traverse la portée`);
    }
    const poutre = pieces.filter(p => p.nom.includes('poutre'));
    const b = bornes(poutre);
    assert.ok(b.taille[1] >= 0.6 && b.taille[0] >= 0.4, 'treillis volumique');
    assert.ok(poutre.some(p => p.tri.some(t => {
      const a = t[0], b = t[1];
      return Math.abs(a[1] - b[1]) > 0.4 && Math.abs(a[2] - b[2]) > 0.4;
    })), 'diagonales du treillis présentes');
    const acierSombre = poutre.filter(p => Math.max(...p.couleur) <= 0.25);
    assert.ok(acierSombre.length > 0 && bornes(acierSombre).taille[2] > 14, 'acier sombre sur toute la portée');
  });

  test(`niveau ${niveau} : cinq feux ronds face aux voitures et cinq casquettes`, () => {
    const lentilles = pieces.filter(p => /^poste-portique-feu-\d+-lentille$/u.test(p.nom));
    const casquettes = pieces.filter(p => /^poste-portique-feu-\d+-casquette$/u.test(p.nom));
    assert.equal(lentilles.length, 5);
    assert.equal(casquettes.length, 5);
    const centres = [];
    for (let numero = 1; numero <= 5; numero++) {
      const lentille = lentilles.find(p => p.nom === `poste-portique-feu-${numero}-lentille`);
      const casquette = casquettes.find(p => p.nom === `poste-portique-feu-${numero}-casquette`);
      assert.ok(lentille && casquette, `feu ${numero} complet`);
      const l = bornes([lentille]), c = bornes([casquette]);
      assert.ok(l.taille[1] >= 0.25 && l.taille[1] <= 0.9, 'diamètre réaliste des feux');
      assert.ok(l.taille[2] / l.taille[1] >= 0.8 && l.taille[2] / l.taille[1] <= 1.25, 'lentille ronde en yz');
      assert.ok(l.taille[0] < Math.min(l.taille[1], l.taille[2]) / 2, 'lentille face à l’axe x');
      assert.ok(lentille.tri.some(t => t.slice(3).every(n => n[0] < -0.5)), 'face des feux dirigée vers −x');
      assert.ok(lentille.couleur[0] > 2 * Math.max(lentille.couleur[1], lentille.couleur[2]), 'feu rouge');
      assert.ok(c.min[0] < l.min[0] - 0.08, 'casquette saillante vers les voitures');
      assert.ok(c.max[1] > l.max[1] + 0.01, 'casquette au-dessus de la lentille');
      const corps = pieces.find(p => p.nom === `poste-portique-feu-${numero}-corps`);
      assert.ok(corps, 'boîtier présent');
      const rayon = v => Math.hypot(v[1] - l.centre[1], v[2] - l.centre[2]);
      const bord = casquette.tri.flatMap(t => t.slice(0, 3)).filter(v => Math.abs(v[0] - c.max[0]) < EPS);
      let rayonCorps = 0;
      // Coupe du boîtier au plan arrière de la casquette, indépendante du maillage.
      for (const t of corps.tri) for (let j = 0; j < 3; j++) {
        const a = t[j], b = t[(j + 1) % 3], dx = b[0] - a[0];
        if (Math.abs(dx) < EPS) continue;
        const f = (c.max[0] - a[0]) / dx;
        if (f >= 0 && f <= 1) rayonCorps = Math.max(rayonCorps, rayon(a.map((v, k) => v + f * (b[k] - v))));
      }
      assert.ok(Math.min(...bord.map(rayon)) <= rayonCorps + EPS, 'casquette attachée au boîtier');
      assert.ok(Math.max(...bord.map(rayon)) >= rayonCorps - EPS, 'bord de casquette extérieur au boîtier');
      centres.push({ ...l, numero });
    }
    centres.sort((a, b) => a.centre[2] - b.centre[2]);
    for (let i = 1; i < centres.length; i++) {
      assert.ok(centres[i].min[2] > centres[i - 1].max[2] + 0.05, 'feux séparés');
      assert.ok(Math.abs(centres[i].centre[1] - centres[0].centre[1]) < EPS, 'feux alignés en hauteur');
    }
  });

  test(`niveau ${niveau} : déterminisme et données indépendantes entre appels`, () => {
    const options = Object.freeze({ niveau });
    const a = module.creer(options), b = module.creer(options);
    const reference = JSON.stringify(pieces);
    assert.equal(JSON.stringify(a), reference);
    assert.equal(JSON.stringify(b), reference);
    assert.equal(JSON.stringify(charger().creer(options)), reference, 'nouveau contexte JavaScript');
    assert.notEqual(a, b);
    assert.notEqual(a[0].tri, b[0].tri);
    a[0].couleur[0] = 100;
    a[0].tri[0][0][0] = 100;
    a[0].tri[0][3][0] = 100;
    assert.equal(JSON.stringify(b), reference, 'modifier un résultat ne doit pas modifier un autre');
    assert.equal(JSON.stringify(module.creer(options)), reference, 'aucun cache de géométrie mutable partagé');
    assert.equal(options.niveau, niveau);
  });
}

test('les deux niveaux conservent les mêmes dimensions et les cinq positions des feux', () => {
  const a = bornes(modeles[0]), b = bornes(modeles[1]);
  for (let axe = 0; axe < 3; axe++) {
    assert.ok(Math.abs(a.min[axe] - b.min[axe]) <= 0.12, `minimum axe ${axe}`);
    assert.ok(Math.abs(a.max[axe] - b.max[axe]) <= 0.12, `maximum axe ${axe}`);
  }
  for (let numero = 1; numero <= 5; numero++) {
    const nom = `poste-portique-feu-${numero}-lentille`;
    const a = bornes(modeles[0].filter(p => p.nom === nom));
    const b = bornes(modeles[1].filter(p => p.nom === nom));
    for (let axe = 0; axe < 3; axe++) assert.ok(Math.abs(a.centre[axe] - b.centre[axe]) <= 0.01, `${nom}, axe ${axe}`);
  }
});
