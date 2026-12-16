// Géométrie Float32 réellement soumise à FERRO, repère longitudinal +X.
// Rejouer le même oracle sur une ancienne voiture avec BITUME_VOITURE_SOURCE=/chemin/voiture.js.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { test } from 'node:test';

const contexte = vm.createContext({ console });
vm.runInContext('globalThis.window = globalThis', contexte);
for (const nom of ['ferro/render-shared.js', 'carene.js', 'main.js', 'world/ferro-human.js', 'pilote-anatomie.js',
  'ferro/vehicle-dynamics.js', 'pneus.js', 'usure-pneus.js', 'chaussee.js', 'conduite.js', 'cockpit-matieres.js', 'poste/coque.js', 'voiture.js']) {
  const fichier = nom === 'voiture.js' && process.env.BITUME_VOITURE_SOURCE || fileURLToPath(new URL('../src/' + nom, import.meta.url));
  vm.runInContext(readFileSync(fichier, 'utf8'), contexte, { filename: fichier });
}
for (const nom of ['poste/cuve.js', 'poste/cadrans.js', 'poste/volant.js', 'poste/gants.js',
  'poste/retroviseurs.js', 'poste/suspension.js', 'poste/pneus.js', 'poste/gouttes.js', 'poste-pilotage.js']) {
  vm.runInContext(readFileSync(new URL('../src/' + nom, import.meta.url), 'utf8'), contexte, { filename: nom });
}
const V = contexte.BITUME.voiture;
const modele = V.modele({ couleur: [.82, .12, .08], numero: 27 });
// Poser aussi la version réellement enregistrée au lancement du jeu. La géométrie
// des panneaux communs à l'accueil peut différer des formes de repli.
vm.runInContext(readFileSync(new URL('../src/ferroview-geometrie.js', import.meta.url), 'utf8'), contexte);
const G = contexte.BITUME.ferroviewGeometrie;
G.enregistrerMonoplace(contexte.FRender);
const integre = V.modele({ couleur: [.82, .12, .08], numero: 27 });
const geo = contexte.FRender.shared.geometry(false);
const pose = { p: [0, 0, 0], cap: 0, tangage: 0, roulis: 0, braquage: 0, roule: 0, v: 0,
  pilote: { volant: 0, rapport: 3, rapportAvant: 3, passage: 1, regime: 8000, kmh: 288 } };
// 0.2.512 (15/12/2026) : les objets de pose sont partagés d'un appel à l'autre (une table et un poste par voiture).
// Le contrôle du verre partagé, plus bas, les laisse à sa seconde pose : une liste prise ici au chargement mesurerait
// la voiture déplacée. Chaque contrôle de vitrage repose donc la voiture à la pose de référence avant de mesurer.
function vues(modeleCourant = modele) {
  const exterieur = [], cockpit = [], poste = [];
  V.poser(modeleCourant, pose, exterieur, { detail: 'complet' });
  V.cockpit(modeleCourant, pose, cockpit, pose.pilote);
  V.cockpit(modeleCourant, pose, poste, { ...pose.pilote, poste: true });
  return { exterieur, cockpit, poste };
}

function triangles(objet) {
  const range = geo.ranges[objet.shape], rotation = V.euler(...objet.r), faces = [];
  assert(range, objet.shape);
  for (let j = range.offset / 4; j < range.offset / 4 + range.count; j += 3) {
    const points = [0, 1, 2].map(coin => {
      const i = 6 * geo.indices[j + coin];
      return [0, 1, 2].map(k => objet.p[k] + rotation[0][k] * geo.vertices[i] * objet.s[0]
        + rotation[1][k] * geo.vertices[i + 1] * objet.s[1] + rotation[2][k] * geo.vertices[i + 2] * objet.s[2]);
    });
    faces.push(points);
  }
  return faces;
}
const unique = (vue, nom) => {
  const partagee = G.pieceAccueil(nom.replace(/^robe-/, ''))?.shape;
  const pieces = vue.filter(objet => objet.shape === V.FORMES[nom].nom || objet.shape === partagee);
  assert.equal(pieces.length, 1, nom + ' à son ancrage réel');
  return pieces[0];
};

test('la cuve reste sous le capot et le volant derrière le saute-vent au braquage et au changement de rapport', () => {
  for (const [volant, passage] of [[0, 1], [-1, 0], [.45, .5], [1, 1]]) {
    const dehors = [];
    V.poser(modele, { ...pose, pilote: { ...pose.pilote, rapportAvant: 2, volant, passage } }, dehors, { detail: 'complet' });
    const verre = triangles(unique(dehors, 'robe-bulle')).flat();
    const bord = Math.min(...verre.map(p => p[0]));
    assert(triangles(unique(dehors, 'jante')).flat().every(p => p[0] < bord));
    assert(triangles(unique(dehors, 'cuve')).flat().every(p => p[1] < .53));
    for (const gant of dehors.filter(o => o.shape.startsWith('bitume-main-gant-')))
      assert(gant.p.every(Number.isFinite));
  }
});

test('chaque boîtier extérieur est centré sur l’écartement de sa glace en cockpit', () => {
  const { exterieur } = vues(integre);
  const boite = triangles(unique(exterieur, 'robe-retro')).flat();
  for (const glace of contexte.BITUME.postePilotage.glaces) {
    const z = boite.filter(p => p[2] * glace.k > 0).map(p => p[2]);
    assert.ok(z.length);
    assert.ok(Math.abs((Math.min(...z) + Math.max(...z)) / 2 - glace.c[2]) < .0001);
  }
});

test('le poste et la vue extérieure partagent le verre, son jonc et le film d’eau de la monoplace', () => {
  const poste = contexte.BITUME.postePilotage;
  assert(poste.pour(modele) && modele.robe);
  for (const ev of [pose, { ...pose, p: [-21, 33, 490], cap: 1.65, tangage: -.17, roulis: .08, braquage: .28 }]) {
    const dehors = [], dedans = [];
    V.poser(modele, ev, dehors, { detail: 'complet' });
    V.cockpit(modele, ev, dedans, { ...ev.pilote, poste: true, mouille: .8 });
    assert(dedans.some(obj => obj.shape.startsWith('bitume-poste-')));
    for (const nom of ['robe-bulle', 'robe-jonc-bulle']) {
      const a = unique(dehors, nom), b = unique(dedans, nom);
      assert.notEqual(a, b);
      for (const cle of ['p', 'r', 's']) for (let k = 0; k < 3; k++)
        assert(Math.abs(a[cle][k] - b[cle][k]) < 1e-6, nom + ' ' + cle + k);
      if (nom === 'robe-bulle') {
        assert(a.fx && b.fx && a.alpha > 0 && a.alpha < 1);
        assert.equal(a.alpha, b.alpha);
        assert(a.surfaceVerre && a.surfaceVerre === modele.surfaceVerre);
        assert.equal(b.surfaceVerre, a.surfaceVerre);
        if (ev === pose) {
          const points = triangles(b).flat();
          assert(points.every(p => p[0] > poste.OEIL[0] && p[1] < poste.OEIL[1]));
          assert(points.some(p => p[1] > .70), 'lèvre visible au-dessus du capot');
        }
      }
    }
  }
  const epave = [];
  V.cockpit(modele, pose, epave, { ...pose.pilote, poste: true, casse: true });
  assert(!epave.some(p => /^(bitume-(pneu-av|matiere-pneu-av|jante-av|moyeu-roue-av|rayons-av|robe-(bras|rotules|fonds)$))/.test(p.shape)));
  assert(!epave.some(p => p.surfaceVerre || p.shape === V.FORMES['robe-jonc-bulle'].nom));
});

// Souder les normales et le recto/verso par position (0,01 µm). Le bord d'une
// feuille sans trou est une boucle simple.
// 0.2.512 (15/12/2026) : robe-bulle. deuxFaces() (voiture.js) double chaque triangle en sens inverse : soudé, le verre
// reste une feuille ouverte d'un seul tenant (χ = 1), pas un volume fermé. Ses deux retours d'extrémité, hauts de 2 mm
// à ses z extrêmes, coupent la boucle en deux chaînes : la lèvre libre, qui culmine sous le regard et porte le jonc de
// 1,65 mm, et l'arc de pied, qui porte le jonc de 4 mm. L'embase est tout le bord hors lèvre : l'arc et ses deux retours.
function embase(verre) {
  const sommets = new Map(), aretes = new Map(), faces = new Set();
  const id = p => {
    const cle = p.map(x => Math.round(x * 1e8)).join(',');
    if (!sommets.has(cle)) sommets.set(cle, { p, id: sommets.size });
    return sommets.get(cle);
  };
  for (const tri of verre) {
    const points = tri.map(id), cle = points.map(q => q.id).sort((a, b) => a - b).join('/');
    if (new Set(points).size !== 3 || faces.has(cle)) continue;
    faces.add(cle);
    for (let k = 0; k < 3; k++) {
      const a = points[k], b = points[(k + 1) % 3], cle = [Math.min(a.id, b.id), Math.max(a.id, b.id)].join('/');
      if (!aretes.has(cle)) aretes.set(cle, { a, b, count: 0 });
      aretes.get(cle).count++;
    }
  }
  const bord = [...aretes.values()].filter(e => e.count === 1), voisins = new Map();
  for (const { a, b } of bord) for (const [q, r] of [[a, b], [b, a]]) {
    if (!voisins.has(q)) voisins.set(q, []);
    voisins.get(q).push(r);
  }
  assert(bord.length > 0 && [...aretes.values()].every(e => e.count <= 2), 'surface ouverte sans cloison');
  assert([...voisins.values()].every(v => v.length === 2), 'contour sans branche');
  const vus = new Set(), pile = [bord[0].a];
  while (pile.length) { const p = pile.pop(); if (!vus.has(p)) { vus.add(p); pile.push(...voisins.get(p)); } }
  assert.equal(vus.size, voisins.size, 'une seule boucle, sans découpe ouverte dans le verre');
  assert.equal(sommets.size - aretes.size + faces.size, 1, 'feuille sans trou ni seconde peau');
  const cotes = [...voisins.keys()].map(q => q.p[2]), gauche = Math.min(...cotes), droite = Math.max(...cotes);
  const retour = e => [e.a, e.b].every(q => q.p[2] < gauche + 1e-6) || [e.a, e.b].every(q => q.p[2] > droite - 1e-6);
  const chaines = [], prises = new Set();
  for (const depart of bord) {
    if (retour(depart) || prises.has(depart)) continue;
    const chaine = [], file = [depart];
    while (file.length) {
      const e = file.pop();
      if (prises.has(e)) continue;
      prises.add(e); chaine.push(e);
      for (const f of bord) if (!retour(f) && !prises.has(f) && [f.a, f.b].some(q => q === e.a || q === e.b)) file.push(f);
    }
    chaines.push(chaine);
  }
  assert.equal(chaines.length, 2, 'lèvre et pied séparés par les deux retours d’extrémité');
  const sommet = c => Math.max(...c.flatMap(e => [e.a.p[1], e.b.p[1]]));
  const [libre, pied] = chaines.sort((a, b) => sommet(b) - sommet(a));
  assert(libre.length && libre.length < bord.length, 'lèvre libre et embase distinctes');
  // L'arc de pied relie les deux flancs en passant par l'avant de la feuille.
  const points = pied.flatMap(e => [e.a.p, e.b.p]), avant = Math.max(...[...sommets.values()].map(q => q.p[0]));
  assert(points.some(p => p[2] < gauche + 1e-6) && points.some(p => p[2] > droite - 1e-6) &&
    points.some(p => p[0] > avant - 1e-6), 'l’embase revient sur chaque flanc depuis l’avant');
  return bord.filter(e => !libre.includes(e)).map(e => [e.a.p, e.b.p]);
}
function barycentriquesXZ(p, a, b, c) {
  const bx = b[0] - a[0], bz = b[2] - a[2], cx = c[0] - a[0], cz = c[2] - a[2], det = bx * cz - bz * cx;
  if (Math.abs(det) < 1e-13) return null;
  const u = ((p[0] - a[0]) * cz - (p[2] - a[2]) * cx) / det;
  const v = (bx * (p[2] - a[2]) - bz * (p[0] - a[0])) / det;
  return [1 - u - v, u, v];
}
// Dans chaque triangle, l'écart vertical est affine le long de la corde. Découper
// aux traversées d'arêtes et aux éventuels croisements de deux surfaces superposées
// donne ses extrema, même si les deux sommets de verre seuls semblent joints.
// 0.2.512 (15/12/2026) : une peau en plusieurs pièces (vive et claire sur la robe, lots de la coque du poste), chacune
// ramenée au cube unité en Float32, laisse à ses coutures des interstices de 0,3 à 11 nm où seule la peau du dessous
// répond (jusqu'à 377 mm de faux jour). Un tronçon de moins de 0,1 µm n'est pas mesuré ; vide, il compte toujours
// dans le bord sans appui. Le plus court tronçon réel de l'embase mesure 10,8 µm.
function ecarts(aretes, peau) {
  const resultats = { gauche: [], avant: [], droite: [] };
  let sansAppui = 0;
  for (const [a, b] of aretes) {
    const morceaux = [], coupes = [0, 1], longueur = Math.hypot(...b.map((v, k) => v - a[k]));
    for (const z of [-.10, .10]) {
      const t = (z - a[2]) / (b[2] - a[2]);
      if (t > 0 && t < 1) coupes.push(t);
    }
    for (const tri of peau) {
      const u = barycentriquesXZ(a, ...tri);
      if (!u) continue;
      const v = barycentriquesXZ(b, ...tri);
      let min = 0, max = 1;
      for (let k = 0; k < 3; k++) {
        const d = v[k] - u[k];
        if (Math.abs(d) < 1e-12) { if (u[k] < -1e-9) max = -1; }
        else if (d > 0) min = Math.max(min, -u[k] / d);
        else max = Math.min(max, -u[k] / d);
      }
      if (max - min < 1e-10) continue;
      const dy = (y, coord) => y - coord.reduce((s, w, k) => s + w * tri[k][1], 0);
      const origine = dy(a[1], u), pente = dy(b[1], v) - origine;
      for (const autre of morceaux) {
        const t = (autre.origine - origine) / (pente - autre.pente);
        if (t > Math.max(min, autre.min) && t < Math.min(max, autre.max)) coupes.push(t);
      }
      morceaux.push({ min, max, origine, pente }); coupes.push(min, max);
    }
    coupes.sort((x, y) => x - y);
    for (let i = 1; i < coupes.length; i++) {
      const t0 = coupes[i - 1], t1 = coupes[i], t = (t0 + t1) / 2;
      if (t1 - t0 < 1e-8) continue;
      const surfaces = morceaux.filter(p => p.min <= t && p.max >= t);
      if (!surfaces.length) { sansAppui += (t1 - t0) * longueur; continue; }
      if ((t1 - t0) * longueur < 1e-7) continue;
      const z = a[2] + t * (b[2] - a[2]), region = z < -.10 ? 'gauche' : z > .10 ? 'droite' : 'avant';
      for (const borne of [t0, t1]) resultats[region].push(Math.min(...surfaces.map(p => p.origine + borne * p.pente)) * 1000);
    }
  }
  const regions = Object.fromEntries(Object.entries(resultats).map(([k, v]) => {
    assert(v.length, 'raccord mesuré ' + k);
    return [k, [Math.min(...v), Math.max(...v)]];
  }));
  return { regions, sansAppui };
}

// 0.2.512 (15/12/2026) : le saute-vent fumé de la robe (robe-bulle) remplace depuis le 14/12/2026 l'ancienne bulle
// posée sur le nez peint (goutte). Formes porteuses : vue de dehors, la peau peinte de la robe, capot vif et museau aux
// flancs clairs (robe-goutte-vive, robe-goutte-claire ; robe-goutte-dedans en est l'envers sombre, non peint) ; en vue
// cockpit, la coque du poste (src/poste/coque.js), qui remplace alors la caisse sous le même verre (contrôle ci-dessus).
for (const [version, voiture] of [['repli', modele], ['FerroView', integre]])
for (const [nom, vue] of [['extérieur', 'exterieur'], ['cockpit', 'poste']]) test('continuité du saute-vent sur le nez peint en ' + nom + ' (' + version + ')', t => {
  const v = vues(voiture)[vue], bulle = unique(v, 'robe-bulle');
  if (voiture === integre && vue === 'exterieur') assert.equal(unique(v, 'robe-goutte-claire').shape, G.pieceAccueil('goutte-claire').shape);
  const porteurs = vue === 'exterieur' ? ['robe-goutte-vive', 'robe-goutte-claire'].map(n => unique(v, n))
    : v.filter(o => o.shape.startsWith('bitume-poste-coque-'));
  assert(porteurs.length && bulle.fx && bulle.alpha > 0 && bulle.alpha < 1 && porteurs.every(o => !o.fx),
    'verre transparent sur panneau de livrée opaque');
  const { regions: mesures, sansAppui } = ecarts(embase(triangles(bulle)), porteurs.flatMap(o => triangles(o)));
  t.diagnostic('verre moins carrosserie en mm : ' + Object.entries(mesures).map(([k, [min, max]]) =>
    k + ' [' + min.toFixed(3) + ', ' + max.toFixed(3) + ']').join(' ; ') + ' ; bord sans appui ' + (sansAppui * 1000).toFixed(3));
  assert(sansAppui < .000001, 'bord du verre au-dessus d’une ouverture : ' + (sansAppui * 1000).toFixed(3) + ' mm');
  for (const [region, [min, max]] of Object.entries(mesures)) {
    assert(max <= .1, region + ' : jour de ' + max.toFixed(3) + ' mm');
    assert(min >= -5, region + ' : pénétration excessive de ' + (-min).toFixed(3) + ' mm');
  }
});

// Découper chaque triangle de verre dans la pyramide visuelle de chaque instrument.
// Sa section englobe tous les pixels possibles de la pièce, et s'arrête à sa face
// la plus distante : les triangles vus à travers le verre, au-delà, restent admis.
function verreDevantInstrument(verre, oeil, piece) {
  const cible = triangles(piece).flat().map(p => p.map((c, i) => c - oeil[i]));
  assert(cible.every(p => p[0] > 0));
  const inclinaison = cible.map(p => p[1] / p[0]), azimut = cible.map(p => p[2] / p[0]);
  const bas = Math.min(...inclinaison), haut = Math.max(...inclinaison);
  const g = Math.min(...azimut), d = Math.max(...azimut), fond = Math.max(...cible.map(p => p[0]));
  const plans = [p => fond - p[0], p => p[0], p => p[1] - bas * p[0], p => haut * p[0] - p[1],
    p => p[2] - g * p[0], p => d * p[0] - p[2]];
  return verre.some(t => {
    let poly = t.map(q => q.map((v, k) => v - oeil[k]));
    for (const plan of plans) {
      const suite = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], pa = plan(a), pb = plan(b);
        if (pa >= 0) suite.push(a);
        if ((pa >= 0) !== (pb >= 0)) suite.push(a.map((x, k) => x + (b[k] - x) * pa / (pa - pb)));
      }
      poly = suite;
      if (!poly.length) return false;
    }
    return true;
  });
}
// 0.2.512 (15/12/2026) : robe-bulle. Depuis V.OEIL vers les trois cadrans et les 24 segments de l'habitacle de
// voiture.js (cockpit sans poste) : ces cadrans sont au-delà du verre (x ≈ 1,25), la pyramide traverse donc la zone du
// verre et celui-ci doit passer dessous. Puis depuis l'œil du poste, caméra cockpit du jeu, vers ses trois fonds de
// cadran (matière 18,0625, comme dans poste-pilotage.test.mjs) ; le verre y est au-delà des cadrans.
test('aucune nappe de verre entre les yeux et les trois cadrans ou les afficheurs', () => {
  const { cockpit, poste } = vues(), P = contexte.BITUME.postePilotage;
  const h = modele.objetsRendu.habitacle, cadrans = h.planche.map(p => p.objet).filter(o => o.shape === 'cylinder' && o.s[0] >= .049 && o.s[0] === o.s[2] && o.s[1] < .006);
  assert.equal(cadrans.length, 3);
  const segments = [...h.vitesse.flat(), ...h.rapport].map(p => p.objet).filter(o => o.emissive);
  assert.equal(segments.length, 24, '288 km/h en troisième');
  const verre = triangles(unique(cockpit, 'robe-bulle'));
  for (const o of [...cadrans, ...segments]) {
    assert(cockpit.includes(o));
    assert(!verreDevantInstrument(verre, V.OEIL, o), 'verre devant ' + o.shape);
  }
  const fonds = poste.filter(o => o.shape.startsWith('bitume-poste-cadrans-') && o.mat === 18.0625);
  assert.equal(fonds.length, 3, 'trois fonds de cadran au poste');
  const vitre = triangles(unique(poste, 'robe-bulle'));
  for (const o of fonds) assert(!verreDevantInstrument(vitre, P.OEIL, o), 'verre devant ' + o.shape + ' au poste');
  for (const [oeil, piece] of [[V.OEIL, cadrans[0]], [P.OEIL, fonds[0]]])
    assert(verreDevantInstrument(triangles(piece).map(tri => tri.map(p =>
      p.map((x, k) => (x + oeil[k]) / 2))), oeil, piece), 'une nappe à mi-chemin est détectée');
});

test('le poste reprend les deux roues extérieures, avec rebond, sculpture, changement de pneus et roue détachée', () => {
  const mod = V.modele({ couleur: [.82, .12, .08], numero: 27, pneus: 'slicks' });
  assert(V.preparerPneusService(mod));
  const etatPneus = [0,1,2,3].map(i => ({ usure: .2 + .05*i, salete: .03, graine: i+12 }));
  const ev = { ...pose, braquage: -.22, roule: 8.27, cap: .31, tangage: -.05, roulis: .06, rebond: [.022,-.031,0,0], etatPneus };
  const avant = o => /^(bitume-(pneu-av|matiere-pneu-av|fond-sculpture-av|jante-av|moyeu-roue-av|rayons-av|robe-(bras|rotules|fonds)$))/.test(o.shape);
  for (const monte of ['pluie', 'neige', 'inter', 'slicks']) {
    assert(V.changerPneus(mod, monte));
    for (const roues of [undefined, [false,true,false,false]]) {
      const ext = [], int = [];
      V.poser(mod, ev, ext, { detail: 'complet', rouesDetail: 0, roues });
      V.cockpit(mod, ev, int, { ...ev.pilote, poste: true, roues, mouille: .85 });
      assert(!int.some(o => /^bitume-poste-(pneus|sculpture|suspension)-/.test(o.shape)), 'aucune doublure de maquette');
      const reference = ext.filter(avant), vue = int.filter(avant);
      assert.equal(vue.filter(o => o.shape.includes('matiere-pneu-av-' + monte)).length, roues ? 4 : 8);
      assert.deepEqual(vue, reference, monte);
      for (let i = 0; i < vue.length; i++) assert.notEqual(vue[i], reference[i], 'pose indépendante');
    }
  }
});
