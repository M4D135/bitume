import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const enregistres = new Map();
globalThis.FRender = { forme(nom, triangles) { assert.ok(!enregistres.has(nom), nom); enregistres.set(nom, triangles); } };
require('../src/carene.js');
// Toute lecture ou écriture des roues du jeu rendrait ce contrôle rouge.
globalThis.BITUME.voiture = new Proxy(Object.freeze({}), {
  get() { throw new Error('lecture du modèle de course'); }, set() { throw new Error('mutation du modèle de course'); }
});
require('../src/ferroview-pneus.js');
const P = globalThis.BITUME.ferroviewPneus;
let controles = 0;
function verifier(nom, fn) { fn(); controles++; console.log('✓ ' + nom); }
const proche = (a, b, e = 1e-8) => assert.ok(Math.abs(a - b) < e, `${a} / ${b}`);
const cle = p => p.map(v => Math.round(v * 1e9)).join(',');
const moins = (a, b) => a.map((v, k) => v - b[k]);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const produit = (a, b) => a.reduce((n, v, k) => n + v * b[k], 0);
const physique = (m, p) => p.map((v, k) => v * m.taille[k] + m.centre[k]);
const catalogue = {};

verifier('chargement inerte, type inconnu et registre absent sans effet', () => {
  assert.equal(enregistres.size, 0);
  assert.equal(P.obtenir('inconnu'), null);
  assert.equal(P.enregistrer(null), null);
  assert.equal(enregistres.size, 0);
});

verifier('quatre formes propres, cache stable et budget explicite de présentation', () => {
  for (const type of P.TYPES) {
    catalogue[type] = P.obtenir(type);
    assert.equal(P.obtenir(type), catalogue[type]);
    assert.deepEqual(catalogue[type].taille, [.67, .452, .67]);
    assert.deepEqual(catalogue[type].centre, [0, 0, 0]);
  }
  const c = P.compter();
  assert.ok(c.triangles <= 75000, `budget des quatre pneus : ${c.triangles}`);
  assert.ok(c.formes <= 20, `groupes des quatre pneus : ${c.formes}`);
  assert.equal(enregistres.size, 0, 'créer une forme ne l’enregistre pas implicitement');
  // La jante : une forme commune, orientée vers le côté montré et contenue dans la gomme.
  const J = [P.jante()]; assert.equal(P.jante(), J[0]); assert.equal(J[0].role, 'jante');
  assert.ok(c.jante.triangles > 2000 && c.jante.triangles <= 4000, `budget de la jante : ${c.jante.triangles}`);
  for (const p of J) {
    assert.deepEqual(p.taille, [.67, .452, .67]); assert.deepEqual(p.centre, [0, 0, 0]);
    for (const tri of p.tri) {
      const [a, b, d] = tri.slice(0, 3).map(q => physique(p, q)), face = croix(moins(b, a), moins(d, a)), aire = Math.hypot(...face);
      assert.ok(aire > 1e-12, 'jante : face dégénérée');
      for (const n of tri.slice(3)) assert.ok(produit(face, n.map((v, k) => v / p.taille[k])) > 0, 'jante : normale inversée');
      for (const q of [a, b, d]) assert.ok(Math.hypot(q[0], q[2]) < .177 && q[1] > .04 && q[1] < .216, 'jante : elle reste dans le trou du pneu');
    }
    const montre = p.tri.filter(tri => tri.slice(3).reduce((s, n) => s + n[1], 0) > -1e-6).length;
    assert.ok(montre > p.tri.length * .5, 'jante : le côté visible est bien celui du flanc montré');
  }
  console.log(JSON.stringify(c));
});

verifier('peaux fermées, faces orientées, normales finies et partitions sans recouvrement', () => {
  for (const m of Object.values(catalogue)) {
    const aretes = new Map(), index = new Map(m.tri.map((t, i) => [t, i])), union = new Set();
    let volume = 0;
    for (const tri of m.tri) {
      assert.equal(tri.length, 6);
      for (const v of tri) { assert.equal(v.length, 3); assert.ok(v.every(Number.isFinite)); }
      for (const p of tri.slice(0, 3)) assert.ok(p.every(v => Math.abs(v) <= .500000001));
      const points = tri.slice(0, 3).map(p => physique(m, p)), [a, b, c] = points;
      const face = croix(moins(b, a), moins(c, a)), aire = Math.hypot(...face);
      assert.ok(aire > 1e-12, m.type + ' : face dégénérée');
      for (const n of tri.slice(3)) {
        proche(Math.hypot(...n), 1);
        const normale = n.map((v, k) => v / m.taille[k]);
        assert.ok(produit(face, normale) / aire / Math.hypot(...normale) > .20, m.type + ' : normale inversée');
      }
      volume += produit(a, croix(b, c)) / 6;
      const sommets = tri.slice(0, 3).map(cle);
      for (let j = 0; j < 3; j++) {
        const x = sommets[j], y = sommets[(j + 1) % 3], k = x < y ? x + '|' + y : y + '|' + x;
        const e = aretes.get(k) || { nombre: 0, sens: 0 };
        e.nombre++; e.sens += x < y ? 1 : -1; aretes.set(k, e);
      }
    }
    for (const e of aretes.values()) { assert.equal(e.nombre, 2, m.type + ' : couture ouverte ou face doublée'); assert.equal(e.sens, 0); }
    assert.ok(volume > .05 && volume < .2, m.type + ' : volume fermé ' + volume);
    for (const partie of m.parties) {
      assert.equal(partie.centre, m.centre); assert.equal(partie.taille, m.taille);
      assert.equal(partie.triangles, partie.tri.length);
      for (const tri of partie.tri) {
        const i = index.get(tri); assert.ok(i !== undefined); assert.ok(!union.has(i)); union.add(i);
      }
    }
    assert.equal(union.size, m.tri.length, m.type + ' : partition incomplète');
  }
});

function anneaux(m) {
  const lignes = new Map();
  for (const tri of m.tri) for (const p of tri.slice(0, 3)) {
    const q = physique(m, p), y = Math.round(q[1] * 1e8) / 1e8;
    let ligne = lignes.get(y); if (!ligne) { ligne = new Map(); lignes.set(y, ligne); }
    let a = Math.atan2(q[2], q[0]); if (a < 0) a += 2 * Math.PI;
    const angle = Math.round(a * 1e9) / 1e9;
    ligne.set(angle, Math.max(ligne.get(angle) || 0, Math.hypot(q[0], q[2])));
  }
  return [...lignes].map(([y, points]) => ({ y, points: [...points].sort((a, b) => a[0] - b[0]) })).sort((a, b) => a.y - b.y);
}
const profils = {};
verifier('épaule arrondie, flanc bombé et ouverture intérieure réelle', () => {
  for (const m of Object.values(catalogue)) {
    const lignes = profils[m.type] = anneaux(m);
    const r = lignes.flatMap(l => l.points.map(p => p[1]));
    assert.ok(Math.min(...r) > .165 && Math.min(...r) < .175, m.type + ' : lèvre intérieure');
    assert.ok(Math.max(...r) > .33 && Math.max(...r) <= .335000001);
    const cote = lignes.filter(l => l.y > .18 && l.y < .23 && l.points.some(p => p[1] > .18));
    assert.ok(new Set(cote.map(l => l.y)).size >= 7, m.type + ' : flanc plat');
    const epaule = cote.find(l => Math.abs(l.y - .2) < 1e-8);
    assert.ok(epaule.points.every(p => p[1] > .30 && p[1] < .32), m.type + ' : raccord d’épaule');
  }
});

const amplitude = ligne => Math.max(...ligne.points.map(p => p[1])) - Math.min(...ligne.points.map(p => p[1]));
const plusProche = (lignes, y) => lignes.reduce((a, b) => Math.abs(a.y - y) < Math.abs(b.y - y) ? a : b);
function groupesBas(ligne, profondeur) {
  const haut = Math.max(...ligne.points.map(p => p[1]));
  const bas = ligne.points.map(p => p[1] < haut - profondeur);
  return bas.reduce((n, v, i) => n + (v && !bas[(i - 1 + bas.length) % bas.length] ? 1 : 0), 0);
}

verifier('slick continu et cinq sillons longitudinaux sans quadrillage transversal', () => {
  for (const l of profils.slicks.filter(l => Math.abs(l.y) < .17)) assert.ok(amplitude(l) < 1e-8);
  const bande = profils.inter.filter(l => Math.abs(l.y) < .145 && l.points.some(p => p[1] > .3));
  for (const l of bande) assert.ok(amplitude(l) < 1e-8, 'les sillons Inter doivent faire le tour complet');
  const bas = bande.map(l => l.points[0][1] < .327);
  assert.equal(bas.reduce((n, v, i) => n + (v && !bas[i - 1] ? 1 : 0), 0), 5);
});

verifier('Pluie : vingt-deux chevrons courbes, décalage gauche-droite et vrai relief', () => {
  const lignes = [.028, .056, .084, .112, .14].map(y => plusProche(profils.pluie, y));
  function phase(ligne) {
    const haut = Math.max(...ligne.points.map(p => p[1]));
    let x = 0, y = 0;
    for (const [a, r] of ligne.points) { const poids = haut - r; x += Math.cos(22 * a) * poids; y += Math.sin(22 * a) * poids; }
    return Math.atan2(y, x) / 22;
  }
  const periode = 2 * Math.PI / 22, replier = d => d - Math.round(d / periode) * periode;
  const phases = lignes.map(phase), pas = phases.slice(1).map((p, i) => replier(p - phases[i]));
  for (const l of lignes) { assert.equal(groupesBas(l, .012), 22); assert.ok(amplitude(l) > .0165); }
  assert.ok(pas.every(p => p > 0), 'les branches s’ouvrent vers les épaules');
  assert.ok(pas[pas.length - 1] - pas[0] > .005, 'les branches ont une courbure réelle');
  const decale = Math.abs(replier(phase(plusProche(profils.pluie, .028)) - phase(plusProche(profils.pluie, -.028))));
  assert.ok(decale > .01 && decale < .05, 'les deux moitiés ne sont pas un miroir parfait');
});

function composantes(triangles) {
  const parents = triangles.map((_, i) => i), points = new Map();
  const racine = i => { while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; } return i; };
  triangles.forEach((tri, i) => { for (const p of tri.slice(0, 3)) { const k = cle(p); if (points.has(k)) parents[racine(i)] = racine(points.get(k)); else points.set(k, i); } });
  return new Set(parents.map((_, i) => racine(i))).size;
}
verifier('Neige : 192 crampons distincts, vingt millimètres de relief et biseaux', () => {
  const m = catalogue.neige, ligne = plusProche(profils.neige, .028);
  assert.equal(groupesBas(ligne, .015), 32);
  proche(amplitude(ligne), .020);
  assert.equal(composantes(m.parties.find(p => p.role === 'roulement').tri), 6 * 32);
  assert.ok(m.parties.find(p => p.role === 'paroi').tri.length > 1000);
  for (const y of [-.182, .182]) {
    const epaule = plusProche(profils.neige, y);
    assert.equal(groupesBas(epaule, .012), 32, 'les crampons se poursuivent sur les deux épaules');
    assert.ok(amplitude(epaule) > .015, 'pas de joint annulaire uniforme au bord');
  }
});

verifier('anneau de sélection : un tore continu fermé, sans assemblage de cylindres', () => {
  const m = P.anneau(), aretes = new Map();
  assert.equal(P.anneau(), m); assert.equal(m.triangles, 1536);
  assert.deepEqual(m.taille, [1, 1, .014]);
  const rayons = [];
  for (const tri of m.tri) {
    const p = tri.slice(0, 3).map(v => physique(m, v));
    for (const q of p) { rayons.push(Math.hypot(q[0], q[1])); assert.ok(Math.abs(q[2]) <= .007000001); }
    const face = croix(moins(p[1], p[0]), moins(p[2], p[0]));
    assert.ok(Math.hypot(...face) > 1e-8);
    for (const n of tri.slice(3)) { assert.ok(n.every(Number.isFinite)); proche(Math.hypot(...n), 1); assert.ok(produit(face, n.map((v, k) => v / m.taille[k])) > 0); }
    const points = tri.slice(0, 3).map(cle);
    for (let j = 0; j < 3; j++) {
      const x = points[j], y = points[(j + 1) % 3], k = x < y ? x + '|' + y : y + '|' + x;
      const e = aretes.get(k) || { nombre: 0, sens: 0 }; e.nombre++; e.sens += x < y ? 1 : -1; aretes.set(k, e);
    }
  }
  for (const e of aretes.values()) { assert.equal(e.nombre, 2); assert.equal(e.sens, 0); }
  proche(Math.max(...rayons), .5); proche(Math.min(...rayons), .486);
});

verifier('enregistrement des seules partitions, idempotent et sans modèle doublé', () => {
  const premier = P.enregistrer();
  assert.equal(enregistres.size, P.compter().formes);
  for (const type of P.TYPES) {
    assert.equal(premier[type], catalogue[type]);
    for (const partie of premier[type].parties) assert.equal(enregistres.get(partie.nom), partie.tri);
  }
  const triangles = [...enregistres.values()].reduce((n, t) => n + t.length, 0);
  assert.equal(triangles, P.compter().triangles);
  P.enregistrer();
  assert.equal(enregistres.size, P.compter().formes);
  const autre = new Map(); P.enregistrer({ forme(nom, tri) { autre.set(nom, tri); } });
  assert.equal(autre.size, enregistres.size);
});

verifier('scène intégrée : cadre, rayon de vue, sélection et cache sur deux résolutions et trois champs', () => {
  require('../src/ferroview-geometrie.js'); require('../src/ferroview-scene.js');
  const B = globalThis.BITUME, G = B.ferroviewGeometrie;
  G.enregistrer(globalThis.FRender);
  const formesAvant = enregistres.size, sommets = Object.fromEntries(P.TYPES.map(type => {
    const uniques = new Map();
    for (const tri of catalogue[type].tri) for (const p of tri.slice(0, 3)) uniques.set(cle(p), p);
    return [type, [...uniques.values()]];
  }));
  let vue, pneus, uploads = 0;
  const renderer = { stats: {}, updateShape() { uploads++; } };
  const canvas = { getBoundingClientRect: () => ({ left: vue.x, top: vue.y, width: vue.width, height: vue.height }) };
  const scene = B.ferroviewScene.installer({ actif: true, canvas, contours: () => pneus });
  const rotation = r => {
    const [x, y, z] = r, cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
    return [[cz * cy, sz * cy, -sy], [cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx],
      [cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx]];
  };
  const transformer = (m, p) => [0, 1, 2].map(k => m[0][k] * p[0] + m[1][k] * p[1] + m[2][k] * p[2]);
  try {
    for (const echelle of [1, .72]) {
      vue = { x: 31, y: 17, width: 1672 * echelle, height: 941 * echelle };
      pneus = P.TYPES.map((tyre, i) => ({ id: tyre, type: 'tyre', tyre, etatDelegue: true,
        x: vue.x + (665 + [0, 227, 459, 693][i]) * echelle, y: vue.y + 101 * echelle,
        width: 177 * echelle, height: 219 * echelle,
        element: { tagName: 'I', getAttribute: nom => nom === 'aria-hidden' ? 'true' : null } }));
      for (const fov of [70.02173645813062, 93, 110]) for (const choisi of ['pluie', 'slicks']) {
        for (const p of pneus) p.state = { active: p.tyre === choisi };
        const camera = { pos: [-674.8, .91, 10.04], yaw: -.23, pitch: -.035, roll: .3, fov }, objets = [];
        assert.equal(scene.frame({ renderer, mode: 'overlay', ecran: 'pause', camera, objets }), true);
        const cercles = objets.filter(o => o.fvPneuSelection), cercle = cercles[0], support = pneus.find(p => p.tyre === choisi);
        assert.equal(cercles.length, 1, 'un seul anneau pour le pneu sélectionné');
        assert.equal(cercle.fvPneuSelection, choisi); assert.equal(cercle.shape, P.anneau().nom);
        assert.equal(cercle.mat, 17); assert.equal(cercle.emissive, 3); assert.equal(cercle.overlay, true);
        assert.equal(enregistres.get(cercle.shape), P.anneau().tri, 'le tore est enregistré avant le dessin');
        const centreCercle = G.projeter(cercle.p, camera, vue), rotationCercle = rotation(cercle.r);
        proche(centreCercle[0], support.x + support.width / 2, 1e-7);
        proche(centreCercle[1], support.y + support.height - 16 * echelle, 1e-7);
        const minimumCercle = [Infinity, Infinity, Infinity], maximumCercle = [-Infinity, -Infinity, -Infinity];
        for (const tri of P.anneau().tri) for (const v of tri.slice(0, 3)) {
          const point = transformer(rotationCercle, v.map((x, k) => x * cercle.s[k])).map((x, k) => x + cercle.p[k]);
          const q = G.projeter(point, camera, vue);
          for (let k = 0; k < 3; k++) { minimumCercle[k] = Math.min(minimumCercle[k], q[k]); maximumCercle[k] = Math.max(maximumCercle[k], q[k]); }
        }
        assert.ok(minimumCercle[0] >= support.x - 12 * echelle - 1 && maximumCercle[0] <= support.x + support.width + 12 * echelle + 1);
        assert.ok(minimumCercle[1] >= support.y + support.height - 32 * echelle - 1 && maximumCercle[1] <= support.y + support.height + 1,
          'l’ellipse reste au pied du pneu, au-dessus du libellé');
        assert.ok(minimumCercle[2] > .012, 'le tore reste devant le plan proche');
        let bordPrecedent = -Infinity, triangles = 0;
        for (const p of pneus) {
          const modele = catalogue[p.tyre], noms = new Map(modele.parties.map(f => [f.nom, f]));
          const parties = objets.filter(o => noms.has(o.shape)), o = parties[0];
          assert.equal(parties.length, modele.parties.length, 'seules les partitions du nouveau modèle sont utilisées');
          const m = rotation(o.r);
          for (const partie of parties) {
            for (const k of ['p', 's', 'r']) assert.deepEqual(partie[k], o[k]);
            assert.equal(partie.fvPneu, p.tyre); assert.equal(partie.fvPartie, noms.get(partie.shape).role);
            assert.equal(partie.mat, 7); assert.equal(partie.emissive, 0); assert.equal(partie.overlay, true);
            assert.equal(enregistres.get(partie.shape), noms.get(partie.shape).tri, 'forme connue avant le premier dessin');
            triangles += noms.get(partie.shape).triangles;
          }
          proche(o.s[0] / modele.taille[0], o.s[1] / modele.taille[1]);
          proche(o.s[0] / modele.taille[0], o.s[2] / modele.taille[2]);
          const versOeil = camera.pos.map((v, k) => v - o.p[k]), cosFlanc = produit(m[1], versOeil) / Math.hypot(...versOeil);
          assert.ok(cosFlanc > .08 && cosFlanc < .6, 'la bande et le bon flanc sont présentés au rayon de vue');
          const centre = G.projeter(o.p, camera, vue), flanc = G.projeter(o.p.map((v, k) => v + m[1][k] * o.s[1] / 2), camera, vue);
          assert.ok(flanc[0] > centre[0], 'le flanc visible reste à droite');
          const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
          for (const pSommet of sommets[p.tyre]) {
            const point = transformer(m, pSommet.map((v, k) => v * o.s[k])).map((v, k) => v + o.p[k]);
            const q = G.projeter(point, camera, vue);
            for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], q[k]); max[k] = Math.max(max[k], q[k]); }
          }
          assert.ok(min[0] >= p.x - 25 * echelle - 1e-7 && max[0] <= p.x + 199 * echelle + 1e-7, 'cadre du label');
          assert.ok(min[1] >= p.y - 1e-7 && max[1] <= p.y + p.height - 1e-7, 'aucun recouvrement du texte');
          proche(max[1], p.y + p.height - 2, 1e-7);
          assert.ok(min[0] > bordPrecedent, 'aucun chevauchement des pneus'); bordPrecedent = max[0];
          assert.ok(min[2] >= .012 - 1e-8, 'plan proche conservé');
          if (fov < 71) assert.ok(max[1] - min[1] > (p.tyre === choisi ? 210 : 185) * echelle, 'agrandissement de la sélection');
        }
        assert.equal(triangles, P.compter().pneus.triangles);
        const jantes = objets.filter(o => o.fvJante); assert.equal(jantes.length, 4, 'chaque pneu montré porte sa jante');
        assert.equal(triangles + P.anneau().triangles + P.compter().jante.triangles, P.compter().triangles, 'une instance du tore et de la jante dans le budget de cette scène');
        const repetes = []; scene.frame({ renderer, mode: 'overlay', ecran: 'pause', camera, objets: repetes });
        assert.deepEqual(repetes, objets, 'pose et géométrie stables entre deux images sans changement');
      }
    }
    assert.equal(enregistres.size, formesAvant, 'aucune nouvelle forme pendant les images');
    assert.equal(uploads, 0, 'aucun updateShape pendant les images');
  } finally { scene.detruire(); }
});

console.log(`${controles} contrôles FerroView pneus réussis.`);
