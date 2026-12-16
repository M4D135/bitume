// Mission Spark SOLS-COCKPIT 10/12/2026 (partie B, cockpit) : caméra du siège.
// Contrats mesurés sur les vraies fonctions de src/jeu.js et la vraie géométrie de src/voiture.js :
//   - défaut 58° vertical (la mission du 10/12 remplace le défaut 70° du 21/11) ; les anciens défauts
//     69°/70°/80° reviennent une fois au défaut courant, un champ réglé par le pilote est gardé ;
//   - œil avancé de 3 cm devant OEIL (l'ancre anatomique du visage ne bouge pas) ;
//   - boost de vitesse plafonné à +4° (l'addition libre montait jusqu'à +13°) ;
//   - la garantie rétros du 21/11 est préservée : en paysage les deux glaces tiennent_entièrement
//     dans le cadre au défaut, et le champ effectif du défaut est mesuré (58° réglé, 61,5° effectif
//     en 16:9 avec l'œil avancé — les rétros réels doivent tenir) ;
//   - repère F1 25 : la jante occupe près d'un tiers de la largeur d'écran au défaut (mesuré).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contexte = vm.createContext({ console });
vm.runInContext('globalThis.window = globalThis;', contexte);
for (const f of ['son.js', 'graphismes.js', 'pneus.js', 'ambiance.js', 'saisons.js', 'chaussee.js', 'meteo.js',
  'conditions-course.js', 'cadence.js', 'menu-arcade.js', 'championnat.js', 'moteur/renderer.js', 'carene.js',
  'main.js', 'world/ferro-human.js', 'pilote-anatomie.js', 'ferro/vehicle-dynamics.js', 'usure-pneus.js',
  'conduite.js', 'cockpit-matieres.js', 'voiture.js'])
  vm.runInContext(fs.readFileSync(path.join(racine, 'src', f), 'utf8'), contexte, { filename: f });
const B = contexte.BITUME, V = B.voiture;
const source = fs.readFileSync(path.join(racine, 'src/jeu.js'), 'utf8');
const bloc = (a, b) => { const i = source.indexOf(a), j = source.indexOf(b, i); assert(i >= 0 && j > i); return source.slice(i, j); };
const extraire = nom => {
  const i = source.indexOf('  function ' + nom + '('); assert(i >= 0, nom);
  const j = source.indexOf('\n  }', i); assert(j > i);
  return source.slice(i, j + 4);
};
const inclinaison = source.match(/^  const INCLINAISON_COCKPIT = [^\n]+;/m); assert(inclinaison);

// Lecture des réglages : les vrais blocs de jeu.js, migration des anciens défauts incluse.
const prefs = new Function('B', 'prefs', `
  let session=null,ecran='titre';const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),matchMedia=()=>({matches:false}),setTimeout=()=>0;
  const stock={'bitume.reglages':JSON.stringify(prefs)},localStorage={getItem:k=>stock[k]||null,setItem:(k,v)=>{stock[k]=v}};
  const CATALOGUE = [];
  ${bloc('  function initialiserChoixPneus(', '  function choixPneusLocaux(')}
  ${bloc('  function lireStock(', '  // records et fantômes')}
  return {reglages,sauver:sauverReglages,stock};
`);
const fabriquer = new Function('B', 'canvas', 'reglages', 'estTactile', `
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), PORTEE_VUE = 6000;
  ${inclinaison[0]} ${extraire('champCockpit')} ${extraire('cameraCockpit')}
  return cameraCockpit;`);
const geometrie = contexte.FRender.shared.geometry(false);
const sub = (a, b) => a.map((x, i) => x - b[i]);
function triangles(o) {
  const r = geometrie.ranges[o.shape], t = [], m = V.euler(...o.r);
  assert(r, 'forme réellement enregistrée : ' + o.shape);
  for (let j = r.offset / 4; j < r.offset / 4 + r.count; j += 3)
    t.push([0, 1, 2].map(k => Array.from(geometrie.vertices.slice(geometrie.indices[j + k] * 6, geometrie.indices[j + k] * 6 + 3))));
  return t.map(t => t.map(q => [0, 1, 2].map(i => o.p[i] + m[0][i] * q[0] * o.s[0] + m[1][i] * q[1] * o.s[1] + m[2][i] * q[2] * o.s[2])));
}
function projeter(q, cam, largeur, hauteur) {
  const [x, y, z] = sub(q, cam.pos), cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const profondeur = x * sy * cp + y * sp - z * cy * cp;
  const droite = x * cy + z * sy, haut = -x * sy * sp + y * cp + z * cy * sp;
  const t = Math.tan(cam.fov * Math.PI / 360), cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
  return [(largeur + (droite * cr + haut * sr) * hauteur / (profondeur * t)) / 2,
    (hauteur - (haut * cr - droite * sr) * hauteur / (profondeur * t)) / 2, profondeur];
}
const posture = { x: 0, y: 0, z: 0, cap: 0, tangage: 0, roulis: 0 };
const etatArret = { v: 0, alat: 0, along: 0, volant: 0, surface: 'route' };
function rouler(produire, etat, images = 120) {
  let cam;
  for (let i = 0; i < images; i++) cam = produire({}, posture, etat, i / 60, 1 / 60);
  return cam;
}

test('champ par défaut 58° ; anciens défauts 69/70/80 ramenés une fois ; choix du pilote gardés', () => {
  assert.equal(prefs(B, {}).reglages.champ, 58);
  assert.equal(prefs(B, {}).reglages.champRevu, 3);
  assert.equal(prefs(B, { champ: 70 }).reglages.champ, 58);   // défaut de la décision du 21/11
  assert.equal(prefs(B, { champ: 69 }).reglages.champ, 58);   // très anciens défauts
  assert.equal(prefs(B, { champ: 80 }).reglages.champ, 58);
  assert.equal(prefs(B, { champ: 70, champRevu: 3 }).reglages.champ, 70);  // posé après la migration : gardé
  assert.equal(prefs(B, { champ: 60 }).reglages.champ, 60);   // défaut du 14/11 : valeur mémorisée, gardée
  assert.equal(prefs(B, { champ: 83 }).reglages.champ, 83);
  console.log('défaut 58° ; 69/70/80 ramenés une fois à 58 ; 60/70(après migration)/83 gardés');
});

test('œil avancé de 3 cm devant OEIL ; un champ déjà réglé par le joueur n\'est pas écrasé', () => {
  const produire = fabriquer(B, { clientWidth: 960, clientHeight: 540 }, { champ: 70, secousses: 0 }, false);
  const cam = rouler(produire, etatArret, 1);
  for (let k = 0; k < 3; k++)
    assert(Math.abs(cam.pos[k] - V.OEIL[k] - (k === 0 ? .03 : 0)) < 1e-12,
      `œil ${k} : ${cam.pos[k]} au lieu de ${V.OEIL[k] + (k === 0 ? .03 : 0)}`);
  assert(Math.abs(cam.fov - 70) < 1e-9, 'le champ 70 réglé par le joueur reste 70 (la garantie rétros ne le relève pas)');
  const produit83 = fabriquer(B, { clientWidth: 960, clientHeight: 540 }, { champ: 83, secousses: 0 }, false);
  assert(Math.abs(rouler(produit83, etatArret, 1).fov - 83) < 1e-9, 'le champ 83 réglé reste 83');
  console.log(`œil du siège : [${cam.pos.map(v => v.toFixed(3))}] — OEIL anatomique [${Array.from(V.OEIL)}] inchangé`);
});

test('défaut 58° en 16:9 : rétros entiers au cadre (garantie du 21/11 préservée) et jante près d\'un tiers', () => {
  const largeur = 960, hauteur = 540;
  const produire = fabriquer(B, { clientWidth: largeur, clientHeight: hauteur }, { champ: 58, secousses: 0 }, false);
  const cam = rouler(produire, etatArret, 1);
  // La garantie ne relève jamais sous le réglé et ne redescend jamais : 58° reste le plancher.
  assert(cam.fov >= 58 - 1e-9, 'le champ effectif descend sous le défaut réglé : ' + cam.fov);
  assert(cam.fov <= 63, 'champ effectif du défaut trop large : ' + cam.fov);
  const glaces = V.glacesCockpit({ p: [0, 0, 0], cap: 0, tangage: 0, roulis: 0 });
  for (const g of glaces) for (const q of g.coins) {
    const p = projeter(q, cam, largeur, hauteur);
    assert(p[2] > cam.near && p[0] >= 0 && p[0] <= largeur && p[1] >= 0 && p[1] <= hauteur,
      `glace hors cadre au défaut : ${p} (fov ${cam.fov.toFixed(2)})`);
  }
  const mod = V.modele({ robe: 'ancienne', couleur: [.82, .12, .08], combinaison: [.88, .84, .72], numero: 27 });
  const ev = { p: [0, 0, 0], cap: 0, tangage: 0, roulis: 0, braquage: 0, roule: 0, v: 0,
    pilote: { volant: 0, rapport: 3, rapportAvant: 3, passage: 1, regard: 0, regime: 3000, kmh: 0 } };
  const dedans = [];
  V.cockpit(mod, ev, dedans, { ...ev.pilote, glaceVive: true });
  const points = triangles(mod.objetsRendu.habitacle.jante.objet).flat().map(q => projeter(q, cam, largeur, hauteur));
  const fraction = (Math.max(...points.map(q => q[0])) - Math.min(...points.map(q => q[0]))) / largeur;
  console.log(`défaut 16:9 : champ effectif ${cam.fov.toFixed(3)}° (58° réglés + garantie rétros), largeur jante ${(fraction * 100).toFixed(2)} %`);
  assert(fraction >= .24 && fraction <= .32, 'repère F1 25, jante près d\'un tiers de la largeur : ' + fraction);
});

test('boost de vitesse plafonné à +4° (l\'addition libre montait à +13°)', () => {
  // Champ 105 : la garantie landscape est bornée par son propre plafond (102°), la base est donc
  // identique d'un run à l'autre et la différence est exactement le boost.
  const etat = { v: 40, alat: 0, along: 0, volant: 0, surface: 'route', turbo: { reste: 1 } };
  const sec0 = rouler(fabriquer(B, { clientWidth: 960, clientHeight: 540 }, { champ: 105, secousses: 0 }, false), etat, 120);
  const sec1 = rouler(fabriquer(B, { clientWidth: 960, clientHeight: 540 }, { champ: 105, secousses: 1 }, false), etat, 120);
  const boost = sec1.fov - sec0.fov;
  // Sans plafond l'ancien calcul donnait 3,2·vitN^1,5 + 3,5 (turbo) ≈ 4,59 ici, et jusqu'à 13,1
  // à pleine vitesse avec accélération et choc de rapport.
  assert(Math.abs(boost - 4) < 1e-9, 'boost mesuré ' + boost + ' au lieu de 4 (plafond 10/12)');
  console.log(`boost au plafond : +${boost.toFixed(3)}° (v 40 m/s, turbo, secousses 1) ; base ${sec0.fov.toFixed(2)}° → ${sec1.fov.toFixed(2)}°`);
});

test('portrait téléphone : le défaut 58° reste dans le cadre dédié, sans valeur folle', () => {
  const produire = fabriquer(B, { clientWidth: 400, clientHeight: 800 }, { champ: 58, secousses: 0 }, true);
  const cam = rouler(produire, etatArret, 1);
  assert(cam.fov >= 10 && cam.fov <= 110, 'champ portrait fol : ' + cam.fov);
  console.log(`portrait 400×800 tactile au défaut : champ effectif ${cam.fov.toFixed(2)}° (adaptation dédiée du 16/11 inchangée)`);
});
