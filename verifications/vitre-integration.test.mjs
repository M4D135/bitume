// Vraies fonctions de jeu.js et vitre.js ; seuls stockage, DOM et pluie projetée sont remplacés.
// Ce banc vérifie le raccord menu/vues/conditions. Il ne qualifie pas le compositing WebGPU du navigateur.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../src/son.js');
for (const nom of ['graphismes', 'pneus', 'ambiance', 'saisons', 'chaussee', 'meteo', 'conditions-course', 'championnat', 'cadence', 'circuit', 'conduite', 'saute-vent-webgpu', 'sillage']) require('../src/' + nom + '.js');
// Dépendance réelle de la lecture commune des réglages avant les contrôles de la vitre.
require('../src/menu-arcade.js');
const source = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
function bloc(debut, fin) {
  const a = source.indexOf(debut), b = source.indexOf(fin, a);
  assert(a >= 0 && b > a, 'bloc de production : ' + debut); return source.slice(a, b);
}
const executer = new Function('B', 'prefs', `
  ${source.match(/  const DT = [^;]+;/)[0]}
  const stockage = { 'bitume.reglages': JSON.stringify(prefs) }, elements = new Map();
  let session = null, ecran = 'titre', retourReglages = 'titre', captureTouche = null, captureManette = null;
  const localStorage = { getItem: k => stockage[k] || null, setItem: (k,v) => { stockage[k] = v; } };
  const setTimeout = () => 0, matchMedia = () => ({ matches: false });
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  const $ = id => {
    if (!elements.has(id)) elements.set(id, { id, style: {}, width: 1000, height: 600, clientWidth: 1000, clientHeight: 600,
      listeners: new Map(), addEventListener(type, fn) { this.listeners.set(type, fn); },
      getContext: () => ({ globalAlpha: 1, setTransform() {}, clearRect() {}, beginPath() {},
        moveTo() {}, lineTo() {}, quadraticCurveTo() {}, ellipse() {}, stroke() {}, fill() {} }) });
    return elements.get(id);
  };
  // Les contrôles voisins installent aussi des écouteurs globaux ; les conserver sans simuler un clic.
  const document = Object.assign(new EventTarget(), { querySelectorAll: () => [] }), window = { devicePixelRatio: 1 };
  const majCommandes = () => {}, majDetectionGraphique = () => {}, appliquerVolumes = () => {}, appliquerCarte = () => {}, arreterManettes = () => {}, pad2 = {};
  const vueLourde = S => (S.indexVue || 0) < 2, rendu = null;
  const CATALOGUE = [{ id:'forets-du-pacifique',theme:'foret' }, { id:'marseille',theme:'cote' }];
  const VUES_DEHORS = new Set(['tele', 'helico', 'orbite', 'travelling', 'sol', 'panorama', 'lieu', 'peloton']);
  const creationTardive = (nom, valeur) => valeur, sousLaVoute = (c, pos) => pos[0] > 10, calmerVibrations = () => {};
  B = { ...B, meteo: { ...B.meteo, creerPluie: () => ({ dessiner(m) { return m.pluie; } }), abriCouverts: () => false } };
  ${bloc('  function initialiserChoixPneus(', '  function choixPneusLocaux(')}
  ${bloc('  function lireStock(', '  // records et fantômes')}
  ${bloc('  function majEauCarrosserie(', '  function poserEauCarrosserie(')}
  ${bloc('  let pluieVue = null', '  function naviguerManette(')}
  ${bloc("  for (const nom of ['general', 'moteur', 'effets'])", '  const NOMS_ACTIONS =')}
  ${bloc('  function remplirReglages()', '  function retour()')}
  return { reglages, stockage, elements, remplirReglages, viderStock,
    initialiser: S => { session = S; ecran = 'course'; },
    ecran: (nom, retour = 'titre') => { ecran = nom; retourReglages = retour; },
    choisir: valeur => { $('v-gouttes').value = String(valeur); $('v-gouttes').listeners.get('input')({ target: $('v-gouttes') }); },
    dessiner: (S, vue = 'cockpit', dt = 1/30, abri = false, position = [0,1,0], suivie, orientation = {}) => dessinerMeteo(S, dt, { ...orientation, pos: Object.assign([...position], { abri }) }, vue, { palier: 'ultra' }, suivie),
    deposer: (S, dt = 1/30) => majEauCarrosserie(S, S.poses, dt, S.meteo) };
`);
function seance() {
  const voitures = [{ id: 0, etat: { v: 35 } }, { id: 1, etat: { v: 35 } }];
  return { i: 0, suivie: 0, nature: { saison: { neige: false } }, meteo: { pluie: 1, ventX: 4, ventZ: 2 },
    course: { c: {}, voitures, joueur: voitures[0] }, vitreContexte: null, eauCarrosserieTemps: 0, eauCarrosseriePoint: [0,0,0],
    poses: [{x:0,y:0,z:0}, {x:14,y:0,z:0}], modeles: voitures.map(v => ({surfaceVerre:{id:v.id, mouillage:0, neige:0}})) };
}
const jeu = (prefs = {}) => executer(globalThis.BITUME, prefs);
const avancer = (j, S, secondes = 3) => { for (let i = 0; i < secondes * 30; i++) j.deposer(S); };
let controles = 0;
const verifier = (nom, f) => { f(); controles++; console.log('ok ' + nom); };
verifier('réglage 0..2 conservé au chargement, valeurs invalides ramenées au défaut 1', () => {
  for (const [entree, attendu] of [[undefined, 1], [null, 1], ['invalide', 1], [-8, 0], [9, 2], [0, 0], [.7, .7], ['1.8', 1.8]]) {
    const j = jeu({ gouttes: entree }); assert.equal(j.reglages.gouttes, attendu);
    j.remplirReglages(); assert.equal(+j.elements.get('v-gouttes').value, attendu);
  }
});
verifier('curseur standard accessible, valeur affichée, persistance et rendu utilisent le même choix', () => {
  const balise = html.match(/<input[^>]*id="v-gouttes"[^>]*>/)?.[0];
  assert(balise && /type="range"/.test(balise) && /min="0"/.test(balise) && /max="2"/.test(balise) && /step="0.1"/.test(balise));
  const j = jeu(), S = seance(); j.initialiser(S); avancer(j, S);
  const verre = S.modeles[0].surfaceVerre;
  assert(verre.mouillage > .7);
  j.choisir(0); j.deposer(S); assert.equal(verre.mouillage, 0);
  j.choisir(1.7); j.viderStock(); j.remplirReglages(); avancer(j, S);
  assert.equal(j.elements.get('v-gouttes-valeur').textContent, '1,7 ×');
  assert.equal(JSON.parse(j.stockage['bitume.reglages']).gouttes, 1.7);
  assert(verre.mouillage > .95);
});

verifier('la pluie et les embruns restent sur la voiture exposée en vue du siège, en poursuite et en écran partagé', () => {
  const j = jeu(), S = seance(), [a, b] = S.modeles.map(m => m.surfaceVerre);
  j.initialiser(S); avancer(j, S);
  assert(a.mouillage > .7 && a.neige === 0); assert.equal(b.mouillage, 0);
  const avant = JSON.stringify([a,b]), J2 = { ...S, suivie:1, indexVue:1 };
  for (const vue of ['cockpit','poursuite','arceau','nez','aileron-avant','tele','helico']) {
    j.dessiner(S, vue); j.dessiner(J2, vue);
    assert.equal(S.pluieImage, vue === 'cockpit' ? 0 : 1); assert.equal(J2.pluieImage, S.pluieImage);
    assert.equal(JSON.stringify([a,b]), avant, 'les deux caméras et les changements de point de vue ne modifient aucun dépôt');
  }
  const J3 = { ...S, indexVue:2 }; j.dessiner(J3, 'poursuite'); assert.equal(J3.pluieImage, 0);
  j.deposer(S, 0); assert.equal(JSON.stringify([a,b]), avant, 'pause');
  S.poses.reverse(); avancer(j, S, 1);
  assert(a.abri && a.mouillage > 0 && a.mouillage < .7); assert(!b.abri && b.mouillage > .55);
  assert(!/<canvas[^>]+id="vitre2?"/.test(html), 'aucune toile de dépôt entre le monde et les instruments');
});
verifier('neige en montagne, pluie sur le littoral, séchage de la même vitre sous abri', () => {
  const j = jeu(), S = seance(), verre = S.modeles[0].surfaceVerre;
  j.initialiser(S); S.nature.saison = {theme:'montagne', neige:true};
  avancer(j, S, 5); assert(verre.neige > .9); assert.equal(verre.mouillage, 0);
  j.dessiner(S, 'poursuite'); assert.equal(S.pluieImage, 0);
  S.poses[0].x = 20; avancer(j, S, 3); assert(verre.neige < .7 && verre.neige > .4);
  S.poses[0].x = 0; S.nature.saison = {theme:'cote', neige:true}; avancer(j, S, 30);
  assert(verre.neige < .01 && verre.mouillage > .7); j.dessiner(S, 'poursuite'); assert.equal(S.pluieImage, 1);
  j.choisir(0); j.deposer(S); assert.equal(verre.neige, 0); assert.equal(verre.mouillage, 0);
});
console.log(controles + ' contrôles des vitrages 3D');
