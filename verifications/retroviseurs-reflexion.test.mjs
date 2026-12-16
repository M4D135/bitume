// Régression .76 : la glace basse, restée verticale, renvoyait le regard sous l'horizon.
// Oracle sur peindreGlace du runtime ; aucune image ni caméra de remplacement.
// Témoin : BITUME_RETROS_RACINE=/chemin/sources-webgpu node ce-fichier.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

const root = process.env.BITUME_RETROS_RACINE || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const c = vm.createContext({ console });
vm.runInContext('globalThis.window=globalThis;', c);
for (const f of ['ferro/render-shared.js', 'carene.js', 'main.js', 'world/ferro-human.js', 'pilote-anatomie.js',
  'ferro/vehicle-dynamics.js', 'pneus.js', 'usure-pneus.js', 'chaussee.js', 'conduite.js', 'cockpit-matieres.js', 'voiture.js', 'couverts.js'])
  vm.runInContext(fs.readFileSync(path.join(root, 'src', f), 'utf8'), c, { filename: f });
const B = c.BITUME, V = B.voiture;
B.mesures = { actif: false };
const source = fs.readFileSync(path.join(root, 'src/jeu.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/style.css'), 'utf8').match(/\.retro-rendu\s*\{([^}]+)\}/);
assert(css, 'taille de la vraie toile des rétroviseurs');
const l = +css[1].match(/\bwidth:\s*([\d.]+)px/)[1], h = +css[1].match(/\bheight:\s*([\d.]+)px/)[1];
const start = source.indexOf('  function peindreGlace('), end = source.indexOf('\n  }', start);
const refletStart = source.indexOf('  function cameraReflet('), refletEnd = source.indexOf('\n  }', refletStart);
const porteeStart = source.indexOf('  function porteeGlace(');
assert(start >= 0 && end > start, 'fonction réelle de rendu du reflet');
assert(refletStart >= 0 && refletEnd > refletStart, 'caméra réfléchie commune au rendu et à la faune');
const triStart = source.indexOf('  const FORMES_GLACE'), triEnd = source.indexOf('  // Une glace : la caméra', triStart);
assert(triStart >= 0 && triEnd > triStart, 'filtre des pièces dans le reflet');
// Lot A4 : peindreGlace appelle désormais l'adaptation de l'œil des glaces (oeilGlace, avec sa lecture
// d'abri). Le motif s'élargit jusqu'à ce vrai code plutôt que devider un garde : sans circuit (scene.c
// absent), sousLaVoute reste fausse et l'œil vaut 1, comme hors tunnel.
const oeilStart = source.indexOf('  const abriCamera ='), oeilEnd = source.indexOf("  // Une lampe n'éclaire que ce qui est près d'elle", oeilStart);
assert(oeilStart >= 0 && oeilEnd > oeilStart, 'adaptation de l’œil des glaces (abri, sousLaVoute, oeilGlace)');
const captures = [];
const { paint, filtrer, champ, mode } = new Function('B', 'captures', 'window', `
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const CAM_GLACE = { pos: [0, 0, 0], sun: { center: [0, 0, 0] } }, PORTEE_VUE = 6000;
  const scene = { ombre: { extent: 100, depth: 100 }, decor: { tunnelLampes: [] }, index: null };
  const retro = { rendu: { draw: cam => captures.push(JSON.parse(JSON.stringify(cam))) } };
  const publicVisible = false, horlogeReelle = 0, dureeImage = 16.667;
  const listeGlace = () => [], lampesTunnel = () => [], verrePourVue = () => null;
  // Mode des glaces réellement actif quand une glace est peinte : le réglage par défaut « auto » sur
  // bureau non tactile donne « oui » (reglages.retro = 'auto', estTactile = false dans Node).
  let reglage='oui';const modeRetroEffectif = () => reglage;
  ${source.slice(oeilStart, oeilEnd)}
  ${porteeStart>=0?source.slice(porteeStart,refletStart):''}
  ${source.slice(refletStart, refletEnd + 4)}
  ${source.slice(triStart, triEnd)}
  ${source.slice(start, end + 4)}
  return {paint: peindreGlace, mode: m=>{reglage=m;}, filtrer: ecarterPiecesHorsGlace, champ: champGlace};
`)(B, captures, c);
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const minus = (a, b) => Array.from(a, (x, i) => x - b[i]);
const unit = a => a.map(x => x / Math.hypot(...a));
const close = (a, b, message) => assert(Math.hypot(...minus(a, b)) < 1e-8, message);
const pose = { p: [0, 0, 0], cap: 0, tangage: 0, roulis: 0, braquage: 0, roule: 0, v: 0,
  pilote: { volant: 0, rapport: 3, rapportAvant: 3, passage: 1, regime: 3000, kmh: 0, glaceVive: true } };
const mirrors = V.glacesCockpit(pose);
function reflected(i, eye = V.OEIL) {
  let copies = 0;
  const target = { surfaces: [0, 1].map(cote => ({ present() {
    assert.equal(cote, i, 'surface WebGPU de la glace réellement planifiée');
    assert.equal(captures.length, before + 1, 'présentation après draw');
    copies++;
  } })) };
  const before = captures.length;
  paint({}, target, i, mirrors[i], { pos: eye }, { x: 0, y: 0, z: 0, roulis: 0 }, [], {}, null,
    { windStrength: 0, groundCover: 0 }, { width: l, height: h }, l, h, 1 / 60);
  assert.equal(captures.length, before + 1, 'la caméra provient du vrai appel draw');
  assert.equal(copies, 1, 'le runtime copie réellement son image vers la glace');
  return captures.at(-1);
}
function project(point, cam) {
  const [x, y, z] = minus(point, cam.pos), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
  const sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch), t = Math.tan(cam.fov * Math.PI / 360);
  const depth = x * sy * cp + y * sp - z * cy * cp;
  return [(1 + (x * cy + z * sy) / (depth * t * l / h)) / 2,
    (1 - (-x * sy * sp + y * cp + z * cy * sp) / (depth * t)) / 2, depth];
}

console.log('reflets — sources ' + ['voiture.js', 'jeu.js', 'style.css'].map(f => f + ':' +
  createHash('sha256').update(fs.readFileSync(path.join(root, 'src', f))).digest('hex')).join(' '));

test('glace, boîtier et coins partagent le vrai plan incliné vers les yeux', () => {
  const model = V.modele({ couleur: [.82, .12, .08], combinaison: [.88, .84, .72], numero: 27 });
  for (const attitude of [{ cap: 0, tangage: 0, roulis: 0 }, { cap: .7, tangage: .12, roulis: -.09 }]) {
    const ev = { ...pose, ...attitude }, out = [];
    V.cockpit(model, ev, out, pose.pilote);
    const world = V.glacesCockpit(ev), M = V.attitude(ev.cap, ev.tangage, ev.roulis);
    for (let i = 0; i < 2; i++) {
      const frame = V.cadreGlace(world[i].k), g = world[i], pieces = model.objetsRendu.habitacle.glaces[i];
      assert(frame.n[1] > .08 && frame.n[1] < .22, 'la normale rejoint les yeux depuis les rétroviseurs avancés ; reflet utile contrôlé ci-dessous');
      close(frame.c, [V.RETRO.x, V.RETRO.y, g.k * V.RETRO.z], 'centres des rétroviseurs communs aux vues');
      const up = cross(g.normale, g.droite);
      close(unit(g.normale), g.normale, 'normale unitaire');
      close(unit(up), up, 'orthobase sans cisaillement');
      close(unit(minus(g.coins[1], g.coins[0])), g.droite, 'coins alignés sur la largeur réelle');
      close(unit(minus(g.coins[0], g.coins[3])), up, 'coins alignés sur le haut incliné');
      for (const point of g.coins) assert(Math.abs(dot(minus(point, g.centre), g.normale) - .0035) < 1e-9,
        'image posée sur la face pilote, pas sur un plan vertical séparé');
      for (const part of [pieces.boitier, pieces.vive]) {
        assert(out.includes(part.objet), 'pièce réellement rendue');
        const matrix = V.euler(...part.objet.r);
        close(matrix[0], Array.from(g.normale, x => -x), 'boîtier/glace orientés par la normale commune');
        close(matrix[1], up, 'boîtier/glace orientés par le haut commun');
      }
      close(g.normale, V.mul(M, frame.n), 'la normale suit aussi pente, cap et dévers');
    }
  }
});

test('peindreGlace conserve un horizon utile au milieu des deux reflets', () => {
  for (let i = 0; i < 2; i++) {
    const cam = reflected(i), horizon = project([cam.pos[0] + 1000 * Math.sin(cam.yaw), cam.pos[1],
      cam.pos[2] - 1000 * Math.cos(cam.yaw)], cam)[1];
    console.log(JSON.stringify({ glace: mirrors[i].k, pitchDeg: cam.pitch * 180 / Math.PI, fovVertical: cam.fov,
      toile: [l, h], horizonFractionHauteur: horizon }));
    assert(horizon >= .30 && horizon <= .70, 'horizon entre 30 et 70 % de la hauteur, pas seulement dans un coin');
    assert(cam.fov < 11, 'aucun élargissement artificiel du champ de la glace');
    const incident = unit(minus(mirrors[i].centre, V.OEIL)), n = mirrors[i].normale, d = dot(incident, n);
    const reflectedY = incident[1] - 2 * d * n[1];
    assert(Math.abs(cam.pitch - Math.asin(reflectedY) - .06) < 1e-12,
      'même réglage historique du regard : la correction vient du plan mécanique');
  }
});

test('le centre d’une voiture à 10, 20 ou 30 m derrière reste dans le champ utile', () => {
  for (const lateral of [-.016, 0, .016]) for (const longitudinal of [-.02, 0, .02]) {
    const eye = [V.OEIL[0] + longitudinal, V.OEIL[1] - (longitudinal > 0 ? .006 : 0), V.OEIL[2] + lateral];
    for (let i = 0; i < 2; i++) for (const distance of [10, 20, 30]) {
      const p = project([-distance, .45, 0], reflected(i, eye));
      assert(p[2] > 0 && p[0] >= .15 && p[0] <= .85 && p[1] >= .15 && p[1] <= .85,
        `centre du suiveur à ${distance} m dans la zone centrale, glace ${i}, œil ${eye}, projection ${p}`);
    }
  }
});

test('les deux glaces gardent le suiveur et coupent lots et relief au même plan', () => {
  const R=c.FRender.shared;
  try {
    for(const [reglage,portee] of [['eco',150],['oui',180],['ultra',180]]){
      mode(reglage);
      for(let i=0;i<2;i++){
        const camera=reflected(i),vue=champ(camera,l,h),axe=vue.axes.forward;
        assert.equal(camera.far,portee);
        const point=d=>camera.pos.map((v,k)=>v+axe[k]*d);
        const distances=[30,portee-.1,portee+1,portee+12];
        const lots=distances.map((d,k)=>({centre:point(d),rayon:k===3?4:2,portee:Infinity}));
        const accepte=b=>R.visible(b,camera.pos,vue.axes,vue.horizontal,vue.vertical,camera.far,vue.rayons);
        const spatial=R.lotViewState();spatial.reset(lots,true);spatial.prepare(lots,camera.pos,vue.vertical,h);
        const objets=spatial.candidates(accepte).filter(e=>e.distance<=camera.far&&accepte(e.bounds)).map(e=>e.index);
        assert.deepEqual(Array.from(objets),[0,1,2],'un houppier à cheval sur le plan reste visible');
        const terrain=R.terrainViewState();terrain.reset(lots,true);
        const n=terrain.select(camera.pos,vue.axes,vue.horizontal,vue.vertical,camera.far,vue.rayons);
        assert.deepEqual(Array.from(terrain.indices.slice(0,n)),[0,1,2],'les nappes suivent le même plan de coupe');
      }
    }
  }finally{mode('oui');}
});

test('le filtre du miroir conserve les pièces qui coupent le bord du champ et les formes sans borne connue', () => {
  const formes = Object.values(V.FORMES);
  for (const forme of formes) {
    for (const triangle of forme.tri) for (let i = 0; i < 3; i++)
      assert(triangle[i].every(x => Math.abs(x) <= .500001), forme.nom);
  }
  const cam = {pos: [0,0,0], yaw: 0, pitch: 0, roll: 0, fov: 40, far: 100};
  const bord = 10 * Math.tan(20 * Math.PI / 180);
  const piece = (x, z) => ({shape: formes[0].nom, p: [x,0,z], s: [1,1,1]});
  const bordDroit = piece(bord+.3,-10), auFond = piece(0,-100.3);
  const effet = {...piece(50,-10), fx: true}, libre = {...piece(50,-10), shape: 'forme-externe'};
  const objets = [piece(-50,-10),bordDroit,effet,piece(50,-10),auFond,libre,piece(0,20)];
  filtrer(objets,cam,champ(cam,256,256));
  assert.deepEqual(objets,[bordDroit,effet,auFond,libre]);
});

test('une seule création WebGPU par périphérique, scène annulée et propriétaire remplacé pendant la compilation', async () => {
  const construction = source.slice(source.indexOf('  function libererRenduSecondaire()'), source.indexOf('  // Toile du moteur des glaces'));
  const preparation = source.slice(source.indexOf('  function presentationToile('), source.indexOf('  const glacesPretes ='));
  const commandes = [], installations = [], toiles = {};
  const moteur = () => ({ libere: 0, surfaces: [], resize() {}, retain() {}, dispose() { this.libere++; },
    createPresentation(t) { this.surfaces.push(t.id); return { present() {} }; } });
  const principal = () => ({ gpu: {}, stats: { deviceLost: false } });
  const rig = new Function('commandes', 'installations', 'toiles', `
    let rendu, scene;
    const reglages = {vehicule:"monoplace"};
    const retro = { principal:null, rendu:null, attente:null }, ETATS_GLACES=[];
    const $ = id => toiles[id] ??= { id, style:{}, width:0, height:0 };
    const window = { FRenderWebGPU: { create:(canvas, options)=>new Promise((resolve,reject)=>commandes.push({canvas, options, resolve,reject})) } };
    const glacesDe = cle => retro[cle] ??= { surfaces:[], toiles:[$(cle+'G'),$(cle+'D')] };
    const installerRetro = () => { retro.scene=scene;installations.push(scene); };
    const tailleGlaces = () => {}, libererVerre = () => {};
    ${construction}
    ${preparation}
    return { reglages, regler:(p,c)=>{rendu=p;scene=c;}, libererRenduSecondaire, preparerGlaces };
  `)(commandes, installations,toiles);
  const a = principal(), b = principal(), premier = { decor:{} }, second = { decor:{} };
  rig.regler(a,premier);
  const obsolete = rig.preparerGlaces(false), meme = rig.preparerGlaces(true);
  assert.equal(commandes.length,1); assert.equal(commandes[0].options.sharedGpu,a.gpu);
  rig.libererRenduSecondaire();
  rig.regler(b,second);
  const actuel = rig.preparerGlaces(true);
  const ancienMoteur = moteur(); commandes[0].resolve(ancienMoteur);
  assert.deepEqual(await Promise.all([obsolete,meme]),[false,false]);
  assert.equal(ancienMoteur.libere,1); assert.deepEqual(installations,[]);
  assert.equal(commandes.length,2); assert.equal(commandes[1].options.sharedGpu,b.gpu);
  const final = moteur(); commandes[1].resolve(final);
  assert.equal(await actuel,true); assert.deepEqual(final.surfaces,['j1G','j1D','j2G','j2D']);
  // F1 seule (David, 4 décembre 2026) : un ancien réglage « 205 » retombe sur la monoplace, sans glace centrale.
  rig.reglages.vehicule='205';
  assert.equal(await rig.preparerGlaces(true),true);
  assert.deepEqual(final.surfaces.slice(4),[]);
  const annulee = rig.preparerGlaces(false,()=>{throw Error('annulée');});
  await assert.rejects(annulee,/annulée/);
  assert.deepEqual(installations,[second,second]);assert.equal(commandes.length,2);
  rig.libererRenduSecondaire();assert.equal(final.libere,1);
});
