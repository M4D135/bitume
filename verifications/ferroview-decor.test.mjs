import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const catalogue = new Map([['box', 12]]), privees = new Map();
let appels = 0, controles = 0;
const registre = { forme(nom, faces) {
  appels++;
  catalogue.set(nom, faces.length);
  if (nom.startsWith('ferroview-decor-')) privees.set(nom, faces);
} };
const interdit = () => { throw new Error('Une ressource externe au décor a été utilisée'); };
const contexte = vm.createContext({ FRender: registre, document: new Proxy({}, { get: interdit }),
  setTimeout: interdit, setInterval: interdit, requestAnimationFrame: interdit, fetch: interdit,
  Math: Object.assign(Object.create(Math), { random: interdit }) });
const charger = nom => vm.runInContext(readFileSync(new URL('../src/' + nom, import.meta.url), 'utf8'), contexte, { filename: nom });
charger('world/ferro-botany.js');
charger('botanique.js');
const appelsBotaniques = appels, catalogueBotanique = [...catalogue];
charger('ferroview-decor.js');
const D = contexte.BITUME.ferroviewDecor;
const propre = v => JSON.parse(JSON.stringify(v));
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a, b) => a.map((v, k) => v - b[k]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const proche = (a, b, epsilon = 1e-8) => assert.ok(Math.abs(a - b) <= epsilon, `${a} ≠ ${b}`);
function verifier(nom, fn) { fn(); controles++; console.log('ok ' + nom); }

verifier('charger le décor ne maille rien, ne touche pas au catalogue et ne lance aucune ressource', () => {
  assert.equal(appels, appelsBotaniques);
  assert.deepEqual([...catalogue], catalogueBotanique);
  assert.equal(privees.size, 0);
  assert.throws(() => D.construire(), /Enregistrer le décor/);
});

verifier('le registre est explicite et idempotent pour chaque renderer', () => {
  assert.equal(D.enregistrer(registre), true);
  assert.equal(privees.size, D.BUDGET.formesPrivees);
  const appelsAvant = appels;
  assert.equal(D.enregistrer(registre), false);
  assert.equal(appels, appelsAvant);
  const second = new Map(), autre = { forme(n, f) { assert.ok(!second.has(n)); second.set(n, f); } };
  assert.equal(D.enregistrer(autre), true);
  assert.equal(D.enregistrer(autre), false);
  assert.deepEqual([...second.keys()], [...privees.keys()]);
  for (const [nom, faces] of second) assert.equal(hash(faces), hash(privees.get(nom)));
});

verifier('les quatre maillages sont bornés dans le cube unité et tous leurs windings suivent les normales', () => {
  for (const [nom, faces] of privees) {
    assert.ok(faces.length > 0);
    for (const t of faces) {
      assert.equal(t.length, 6);
      for (const v of t) assert.ok(v.length === 3 && v.every(Number.isFinite), nom + ' : vecteur fini');
      for (const p of t.slice(0, 3)) for (const v of p) assert.ok(v >= -.5 && v <= .5, nom + ' : cube unité');
      const n = cross(sub(t[1], t[0]), sub(t[2], t[0]));
      assert.ok(Math.hypot(...n) > 1e-14, nom + ' : triangle non dégénéré');
      for (const normale of t.slice(3)) {
        proche(Math.hypot(...normale), 1);
        assert.ok(dot(n, normale) > 0, nom + ' : winding cohérent, deux côtés compris');
      }
    }
  }
});

const objets = D.construire();
verifier('toutes les instances utilisent le catalogue et le budget déclaré couvre les vrais triangles', () => {
  let triangles = 0, trianglesArbres = 0, objetsArbres = 0;
  const arbres = new Set();
  for (const o of objets) {
    assert.ok(catalogue.has(o.shape), 'forme absente : ' + o.shape);
    for (const cle of ['p', 's', 'r', 'color']) assert.ok(o[cle].length === 3 && o[cle].every(Number.isFinite), cle);
    assert.ok(o.s.every(v => v > 0), 'échelles strictement positives');
    assert.equal(o.outdoor, true);
    const compte = catalogue.get(o.shape);
    triangles += compte;
    if (o.shape.startsWith('arbre-')) {
      objetsArbres++; trianglesArbres += compte;
      arbres.add(JSON.stringify([o.p, o.s, o.r]));
    }
  }
  assert.equal(objets.length, D.BUDGET.objets);
  assert.equal(arbres.size, D.BUDGET.arbres);
  assert.ok(arbres.size >= 160 && arbres.size <= 190);
  assert.equal(objetsArbres, D.BUDGET.objetsArbres);
  assert.equal(trianglesArbres, D.BUDGET.trianglesArbres);
  assert.equal(triangles - trianglesArbres, D.BUDGET.trianglesDecor);
  assert.equal(triangles, D.BUDGET.trianglesTotal);
  assert.ok(triangles < 600000, 'plafond de la scène privée, avant nappes et passes supplémentaires');
});

verifier('les constructions sont déterministes, indépendantes et ne retouchent pas les formes enregistrées', () => {
  const formesAvant = hash([...privees]), appelsAvant = appels;
  const autre = D.construire();
  assert.equal(hash(objets), hash(autre));
  autre[0].p[0] += 1; autre[0].color[0] += .1;
  assert.notDeepEqual(propre(objets[0]), propre(autre[0]));
  assert.equal(hash(objets), hash(D.construire()));
  assert.equal(hash([...privees]), formesAvant);
  assert.equal(appels, appelsAvant, 'construire ne réenregistre rien après create');
});

const nappes = D.nappes();
verifier('route, bas-côtés, vibreurs et colline sont des nappes au format de la course, sans index perdu', () => {
  assert.equal(nappes.length, D.BUDGET.nappes);
  assert.equal(nappes.reduce((s, n) => s + n.indices.length / 3, 0), D.BUDGET.trianglesNappes);
  for (const n of nappes) {
    assert.equal(n.vertexTint, 'smooth', 'teinte continue : sans elle, la route redevient un damier');
    assert.equal(n.sommets.length % 13, 0);
    assert.ok(n.sommets.every(Number.isFinite) && n.rayon > 0 && n.centre.every(Number.isFinite));
    assert.ok(n.indices.every(i => i < n.sommets.length / 13));
    for (let i = 0; i < n.sommets.length; i += 13) {
      proche(Math.hypot(n.sommets[i + 3], n.sommets[i + 4], n.sommets[i + 5]), 1, .02);
      for (let k = 10; k < 13; k++) assert.ok(n.sommets[i + k] >= 0 && n.sommets[i + k] < 1, 'pigment linéaire borné');
    }
  }
  assert.equal(hash(nappes.map(n => [...n.sommets])), hash(D.nappes().map(n => [...n.sommets])), 'nappes déterministes');
});

verifier('la route est continue, plate sous la voiture et tourne au loin', () => {
  const route = nappes[0], points = [];
  for (let i = 0; i < route.sommets.length; i += 13) { points.push([...route.sommets.slice(i, i + 3)]); proche(route.sommets[i + 1], 0); proche(route.sommets[i + 9], 21.125); }
  for (let i = 0; i < route.indices.length; i += 3) {
    const t = [0, 1, 2].map(k => points[route.indices[i + k]]);
    assert.ok(cross(sub(t[1], t[0]), sub(t[2], t[0]))[1] > 0, 'face tournée vers le haut');
  }
  const x = points.map(p => p[0]), z = points.map(p => p[2]);
  assert.ok(Math.max(...x) - Math.min(...x) > 150 && Math.min(...z) < -35, 'longueur et virage profond');
  const ici = points.filter(p => Math.abs(p[0]) < .4).map(p => p[2]);
  assert.ok(Math.max(...ici) > 1.3 && Math.min(...ici) < -6, 'la voiture, large de deux mètres, tient sur la chaussée');
});

verifier('la forêt de l’île évite la chaussée, reste sur le sol et rend le pourtour', () => {
  // Deux facettes formant un carré de côté 1 ; chaussée au milieu.
  const s = p => [...p, 0, 1, 0], sol = new Float32Array([[0, 0, 0], [0, 0, 1], [1, 0, 1], [0, 0, 0], [1, 0, 1], [1, 0, 0]].flatMap(s));
  const route = Array.from({ length: 41 }, (_, i) => [i / 40, 0, .5]), f = D.boiser(sol, route, 1);
  assert.ok(f.arbres.length > 200);
  for (const a of f.arbres) {
    assert.ok(a.p[0] >= 0 && a.p[0] <= 1 && a.p[2] >= 0 && a.p[2] <= 1 && Math.abs(a.p[1]) < 1e-9);
    assert.ok(Math.abs(a.p[2] - .5) > .026, 'aucun arbre sur la route');
  }
  assert.equal(f.pourtour.length, 4, 'la diagonale partagée n’est pas un bord');
  // Île ronde de 64 facettes, avec une anse : le plateau l'enveloppe, le talus descend de toutes les rives du large.
  const R = i => .5 - .16 * Math.max(0, Math.cos(i / 64 * Math.PI * 2)) ** 12, P = i => [Math.cos(i / 64 * Math.PI * 2) * R(i % 64), .1, Math.sin(i / 64 * Math.PI * 2) * R(i % 64)];
  const ronde = new Float32Array(Array.from({ length: 64 }, (_, i) => [[0, .1, 0], P(i + 1), P(i)]).flat().flatMap(s)), g = D.boiser(ronde, [[0, .1, 0], [.05, .1, 0]], 1);
  assert.equal(g.pourtour.length, 64); assert.ok(g.talus?.every(Number.isFinite) && g.socle < .1);
  for (let i = 0; i < 64; i++) { const p = P(i), q = Math.hypot(p[0], p[2]); assert.ok(g.plateau.some(b => Math.hypot(b[0], b[1]) > q && (b[0] * p[0] + b[1] * p[2]) / Math.hypot(b[0], b[1]) / q > .99), 'plateau autour de la rive'); }
  const bas = Array.from({ length: g.talus.length / 6 }, (_, i) => g.talus[i * 6 + 1]); assert.ok(Math.abs(Math.min(...bas) - g.socle) < 1e-6, 'le talus atteint le socle');
  assert.ok(g.pierres.length <= 13 && g.buissons.length <= 420);
  assert.equal(hash(f), hash(D.boiser(sol, route, 1)));
});

verifier('les normales retrouvent la pente physique après les échelles non uniformes des nappes', () => {
  for (const o of objets.filter(o => privees.has(o.shape) && !o.shape.endsWith('feuille'))) {
    for (const t of privees.get(o.shape)) {
      const p = t.slice(0, 3).map(p => p.map((v, k) => o.p[k] + v * o.s[k]));
      const n = cross(sub(p[1], p[0]), sub(p[2], p[0]));
      for (const locale of t.slice(3)) {
        const monde = locale.map((v, k) => v / o.s[k]);
        const accord = dot(n, monde) / Math.hypot(...n) / Math.hypot(...monde);
        assert.ok(accord > .97, o.shape + ' : inverse de l’échelle pour les normales');
      }
    }
  }
});

verifier('les arbres modélisés gardent leur pigment en automne : verts sombres, dorés seulement près du soleil', () => {
  // Même décor, avec les arbres de src/poste que le jeu charge : ils remplacent alors les feuillus de la botanique.
  const c = vm.createContext({ FRender: { forme() {} } });
  for (const f of ['world/ferro-botany.js', 'botanique.js', 'poste/arbres.js', 'poste/feuillage.js', 'lisiere-route.js', 'ferroview-decor.js'])
    vm.runInContext(readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), c, { filename: f });
  const D = c.BITUME.ferroviewDecor; D.enregistrer(c.FRender);
  const source = [.68, .30, .075], nobles = D.construire().filter(o => o.pigmentFerroview);
  assert.ok(nobles.length > 100, nobles.length + ' houppiers');
  for (const o of nobles) {
    assert.deepEqual(D.teinte(o, source, 'automne'), o.pigmentFerroview);
    assert.deepEqual(D.teinte(o, source, 'ete'), source);
  }
  const verts = nobles.filter(o => o.color[1] > o.color[0] && o.color[0] < .10);
  assert.ok(verts.length > nobles.length * .4, verts.length + ' houppiers verts sur ' + nobles.length);
});

verifier('Conditions : sol peint pour sa caméra fixe, trouée sur la vallée, sans rien changer à l’Accueil', () => {
  const c = vm.createContext({ FRender: { forme() {} } });
  for (const f of ['world/ferro-botany.js', 'botanique.js', 'poste/arbres.js', 'poste/feuillage.js', 'poste/glissiere.js', 'poste/vibreur.js', 'poste/herbe.js', 'poste/branche.js', 'lisiere-route.js', 'ferroview-decor.js'])
    vm.runInContext(readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), c, { filename: f });
  const D = c.BITUME.ferroviewDecor; D.enregistrer(c.FRender);
  // Le décor et la scène partagent la même caméra : un pixel de la maquette tombe au même endroit du sol.
  const scene = readFileSync(new URL('../src/ferroview-scene.js', import.meta.url), 'utf8'), v = D.vueConditions;
  assert.ok(scene.includes(`pos: [${v.oeil.map(q => String(q).replace(/^0/, '')).join(', ')}], yaw: ${v.cap}, pitch: ${String(v.pente).replace('-0.', '-.')}`), 'caméra de cameraPresentation');
  assert.ok(Math.abs(470.5 / Math.tan(38.18 * Math.PI / 360) - v.focale) < .5, 'focale');
  const p = D.solConditions(1300, 700), u = Math.sin(v.cap) * (p[0] - v.oeil[0]) - Math.cos(v.cap) * (p[2] - v.oeil[2]), e = Math.cos(v.cap) * (p[0] - v.oeil[0]) + Math.sin(v.cap) * (p[2] - v.oeil[2]);
  assert.ok(p[1] === 0 && u > 3 && u < 6 && Math.abs(836 + v.focale * e / u - 1300) < 8, 'pixel retrouvé');
  const avant = JSON.stringify(D.nappes(false, false, true, true).map(n => n.sommets.length));
  const sec = D.nappes(true), pluie = D.nappes(true, true), jour = D.nappes(true, true, false);
  assert.equal(pluie.length, sec.length + 1, 'le miroir ne vit que sous la pluie');
  for (const n of [...sec, ...pluie, ...jour]) { assert.ok(n.sommets.every(Number.isFinite)); assert.ok(n.indices.every(i => i < n.sommets.length / 13)); }
  const miroir = pluie.at(-1), gris = jour.at(-1);
  // Les gouttes de la maquette font deux à cinq pixels : la nappe garde une maille de cet ordre, hors des zones sous panneau.
  assert.ok(miroir.indices.length / 3 < 200000, miroir.indices.length / 3 + ' triangles');
  assert.equal(miroir.vertexTint, 'smooth');
  let or = 0, nu = 0, teinte = 0;
  for (let i = 0; i < miroir.sommets.length; i += 13) {
    const s = miroir.sommets, g = gris.sommets; assert.ok(Math.abs(s[i + 1] - .0018) < 1e-6);
    if (s[i + 10] > 1) or++; else if (s[i + 10] < .12) nu++;
    teinte = Math.max(teinte, Math.abs(g[i + 10] - g[i + 12]));
  }
  assert.ok(or > 500 && or < nu * .5, or + ' éclats pour ' + nu + ' points de bitume nu');
  assert.ok(teinte < .01, 'hors crépuscule, les éclats restent blancs');
  const objets = D.construire(), vallee = objets.filter(o => !o.horsAccueil && !o.horsConditions), accueil = objets.filter(o => !o.horsAccueil && !o.conditionsSeul);
  assert.ok(objets.some(o => o.conditionsSeul && /^lisiere-/.test(o.shape)), 'troncs relevés sur la maquette 04');
  assert.ok(!vallee.some(o => /ilot-vibreur|ilot-joint/.test(o.shape)) && accueil.some(o => /ilot-vibreur/.test(o.shape)), 'chaque écran a son vibreur');
  // La trouée du soleil : rien n'y dépasse, les arbres lointains y sont rabaissés autour de leur pied.
  const rabaisses = vallee.filter(o => o.pivotConditions); assert.ok(rabaisses.length > 10 && rabaisses.every(o => o.pivotConditions[2] > 0 && o.pivotConditions[2] < 1));
  assert.equal(JSON.stringify(D.nappes(false, false, true, true).map(n => n.sommets.length)), avant, 'l’Accueil garde ses nappes');
  for (const ecran of ['accueil', 'conditions']) { const b = D.branches(ecran); assert.equal(b.length, 12); assert.ok(b.every(o => o.p.every(Number.isFinite) && o.s.every(v => v > 0))); }
  // Réglages : la maquette 03 porte des rameaux en haut à droite, relevés sur l'image ; l'hiver n'en montre aucun.
  { const b = D.branches('reglages'); assert.ok(b.length >= 12 && b.every(o => o.p.every(Number.isFinite) && o.s.every(v => v > 0)), 'rameaux de la maquette 03'); }
  assert.equal(D.branches('conditions', 'hiver').length + D.branches('reglages', 'hiver').length, 0, 'aucune feuille en hiver');
});

verifier('palette et ambiance restent des valeurs privées sans mutation ni remplacement des autres saisons', () => {
  const source = [.68, .30, .075], arbres = objets.filter(o => o.ombreFerroview);
  assert.ok(arbres.length > 0);
  for (const o of arbres) {
    assert.ok(o.ombreFerroview >= .05 && o.ombreFerroview <= .65);
    assert.deepEqual(propre(D.teinte(o, source, 'ete')), source);
    const automne = D.teinte(o, source, 'automne');
    assert.ok(automne.every((v, k) => v > 0 && v < source[k]));
  }
  assert.deepEqual(propre(D.teinte({}, source, 'automne')), source);
  assert.deepEqual(source, [.68, .30, .075]);
  const avant = hash(objets), a = D.ambiance(), b = D.ambiance();
  a.sunColor[0] = 0; a.outdoorZones[0].w = 1;
  assert.notDeepEqual(propre(a), propre(b));
  assert.equal(hash(objets), avant);
});

verifier('l’Accueil ouvre la chaussée autour de l’îlot relevé sur la maquette, sans toucher aux autres écrans', () => {
  const c = vm.createContext({ FRender: { forme() {} } });
  for (const f of ['world/ferro-botany.js', 'botanique.js', 'poste/arbres.js', 'poste/feuillage.js', 'poste/glissiere.js', 'poste/vibreur.js', 'poste/herbe.js', 'lisiere-route.js', 'ferroview-decor.js'])
    vm.runInContext(readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), c, { filename: f });
  const D = c.BITUME.ferroviewDecor; D.enregistrer(c.FRender);
  const objets = D.construire(), seuls = objets.filter(o => o.accueilSeul), retires = objets.filter(o => o.horsAccueil);
  assert.ok(seuls.some(o => /ilot-vibreur/.test(o.shape)) && seuls.some(o => /gazon/.test(o.shape)) && seuls.some(o => /touffe/.test(o.shape)));
  assert.ok(retires.some(o => /vibreur-d1/.test(o.shape)), 'l’ancien vibreur gauche laisse la place au nouveau');
  assert.ok(objets.every(o => !(o.accueilSeul && o.horsAccueil)));
  assert.ok(objets.every(o => [...o.p, ...o.s, ...o.color].every(Number.isFinite)));
  const autres = D.nappes(false, false, true), accueil = D.nappes(false, false, true, true);
  // Deux bas-côtés, la forêt peinte feuille par feuille (couchant seul ; de jour, la colline), le bitume entier, les deux îlots et le talus.
  const peinte = n => { for (let i = 9; i < n.sommets.length; i += 13) if (Math.abs(n.sommets[i] - 18.875) < 1e-3) return true; return false; }, jour = D.nappes(false, false, false, true);
  assert.equal(accueil.length, 7); assert.equal(accueil.filter(peinte).length, 1, 'une seule toile peinte, la forêt de la maquette 01'); assert.ok(peinte(accueil[2]));
  assert.equal(jour.length, 7); assert.ok(!jour.some(peinte), 'de jour, pas de fond peint pour le couchant'); assert.ok(autres.length < accueil.length);
  { const s = accueil[2].sommets; let n = 0; for (let i = 0; i < s.length; i += 13) { for (const k of [0, 1, 2, 10, 11, 12]) assert.ok(Number.isFinite(s[i + k])); assert.ok(s[i + 10] >= 0 && s[i + 11] >= 0 && s[i + 12] >= 0); n++; } assert.ok(n > 150000 && n < 600000, n + ' sommets de forêt'); }
  // La voiture d'exposition (voie 1,7 m, empattement 2,7 m) tient tout entière sur le bitume, à plat.
  for (const [x, z] of [[1.35, .95], [1.35, -.95], [-1.35, .95], [-1.35, -.95], [2.24, 0], [-2.27, 0]]) assert.ok(D.surChaussee(x, z), `roue ou bout de caisse hors du bitume : ${x} ${z}`);
  const bitume = accueil[3].sommets; let sous = 0;
  for (let i = 0; i < bitume.length; i += 13) if (Math.abs(bitume[i]) < 2.3 && Math.abs(bitume[i + 2]) < 1) { assert.ok(Math.abs(bitume[i + 1]) < 1e-6, 'bitume plat sous la voiture'); sous++; }
  assert.ok(sous > 1000, sous + ' points de bitume sous la voiture');
  // Ce que l'Accueil montre : aucun tronc, aucune touffe ni aucun carreau d'herbe au milieu de la chaussée.
  const vus = objets.filter(o => !o.horsAccueil && !o.conditionsSeul && !o.pilotageSeul), genants = vus.filter(o => /^lisiere-|-(gazon-|touffe)/.test(o.shape) && D.surChaussee(o.p[0], o.p[2], -.6));
  assert.deepEqual([...new Set(genants.map(o => o.shape))], [], genants.length + ' objets sur le bitume');
  for (const nom of ['ilot-rail-droit', 'ilot-rail-fond', 'ilot-fond']) assert.ok(seuls.some(o => o.shape.includes(nom)), nom);
  assert.ok(retires.some(o => /-rail-g1/.test(o.shape)) && !vus.some(o => /-rail-[gd]\d/.test(o.shape)), 'les glissières ordinaires sont retirées à l’Accueil');
  for (const n of accueil) { assert.ok(n.sommets.every(Number.isFinite)); assert.ok(n.indices.every(i => i < n.sommets.length / 13)); }
});

console.log(`FerroView décor : ${controles} contrôles, ${D.BUDGET.arbres} arbres, ${D.BUDGET.trianglesTotal} triangles — OK`);
