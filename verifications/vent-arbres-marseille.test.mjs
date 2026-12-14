// Vérification du vent hiérarchique T2 (FERRO 0.3.52) et du platane de Marseille été/hiver (T4)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = path.dirname(fileURLToPath(import.meta.url));
const racine = path.resolve(ici, '..');
const require = createRequire(import.meta.url);

for (const f of [
  'moteur/renderer', 'ferro/webgpu-shaders', 'circuit', 'couverts',
  'route-des-cimes', 'route-des-cimes-decor', 
  'marseille', 'marseille-decor',
  'destinations', 'carene', 'botanique', 'ecologie', 'saisons', 'vegetation',
  'bords', 'baikal', 'batiments', 'lieux', 'decor'
]) require(path.join(racine, 'src', f + '.js'));

const B = globalThis.BITUME;

// 1. Contrat moteur FERRO 0.3.52 : le vent hiérarchique couvre bois (26) et feuillage (27)
const rendererSrc = readFileSync(path.join(racine, 'src/moteur/renderer.js'), 'utf8');
assert.ok(rendererSrc.includes('iPosition.w>25.5&&iPosition.w<27.5'), 'WebGL2 anime le bois 26 et le feuillage 27');
assert.ok(rendererSrc.includes('material>25.5&&material<27.5 ? treeReach : 0') && /reach=weather\.gale\[2\]>0\?GALE_REACH:\.95;/.test(rendererSrc), 'sunLotPlan réserve 0,95 m, et davantage par grand vent');
for (const prog of ['world', 'worldPhoto', 'depth']) {
  const v = globalThis.FRenderWebGPUShaders.programs[prog].vertex;
  assert.ok(v.includes('25.5') && v.includes('27.5'), `WebGPU ${prog} anime 26 et 27`);
}

// Cohérence géométrique aux vraies attaches feuille/branche du platane Fine
function ventSommet([ax, ay, az], [sx, sy], mat, [ux, uy], strength, [ox, , oz]) {
  const root = Math.max(0, Math.min(1, ay + 0.5));
  const reach = Math.max(0, Math.min(1, Math.hypot(ax, az) * 2.0));
  const windAmp = Math.max(0, Math.min(2, ux)) * strength;
  const phase = uy * 0.85 + ox * 0.37 + oz * 0.21;
  const trunk = root * root * windAmp * 0.062 * Math.max(0.25, Math.min(4, Math.abs(sy)));
  const bp = uy * 1.95 + (ax * 3.7 - az * 2.9) + ox * 1.31 + oz * 0.89 + root * 2.1;
  const branch = root * reach * (0.35 + 0.65 * reach) * windAmp * 0.038 * Math.max(0.25, Math.min(3.5, Math.min(Math.abs(sx), Math.abs(sy))));
  let dx = Math.sin(phase) * trunk + Math.sin(bp) * branch * 0.82;
  let dy = Math.sin(bp * 1.15 + 0.6) * branch * 0.30;
  let dz = Math.cos(phase * 0.73) * trunk * 0.65 - Math.cos(bp * 0.83) * branch * 0.58;
  if (mat > 26.5) {
    const fl = Math.sin(uy * 5.2 + ox * 1.9 + oz * 0.43 + (ax * 9.1 + ay * 6.4 - az * 7.7))
      * root * (0.25 + 0.75 * reach) * windAmp * 0.013 * Math.min(Math.abs(sy), 2.2);
    dx += fl; dz -= fl * 0.6; dy += fl * 0.25;
  }
  return [dx + 0, dy + 0, dz + 0];
}

const boisPlatane = B.botanique.formeNue(false, 'high', 0);
let maxHivernal = 0;
for (const tri of boisPlatane) {
  for (let i = 0; i < 3; i++) {
    const p = tri[i];
    if (Math.abs(p[1] + 0.5) < 1e-6) {
      assert.deepEqual(ventSommet(p, [11, 12, 11], 26, [1.4, 2.0], 1, [10, 0, -20]), [0, 0, 0], 'pied du platane immobile');
    }
    const dA = ventSommet(p, [11, 12, 11], 26, [1.4, 1.0], 1, [10, 0, -20]);
    const dB = ventSommet(p, [11, 12, 11], 26, [1.4, 2.4], 1, [10, 0, -20]);
    maxHivernal = Math.max(maxHivernal, Math.hypot(dB[0] - dA[0], dB[1] - dA[1], dB[2] - dA[2]));
  }
}
assert.ok(maxHivernal > 0.15, `la ramure nue hivernale bat réellement au vent (amplitude observée ${maxHivernal.toFixed(3)} m)`);

// 2. Platane de Marseille en été et en hiver dans le vrai décor complet
const c = B.marseille.creer(313);
const dEte = B.decor.construire(c, { qualite: 'high', vegetation: false, arbres: 220, saison: 'ete' });
const dHiver = B.decor.construire(c, { qualite: 'high', vegetation: false, arbres: 220, saison: 'hiver' });

const proches = d => (d.lotsHerbier || d.lots).flatMap(l => l.objets || []);
const objEte = proches(dEte), objHiver = proches(dHiver);
const platanesEte = objEte.filter(o => o.especeMarseille === 'platane');
const platanesHiver = objHiver.filter(o => o.especeMarseille === 'platane');
const pinsCypresEte = objEte.filter(o => o.especeMarseille === 'pin' || o.especeMarseille === 'cypres');
const pinsCypresHiver = objHiver.filter(o => o.especeMarseille === 'pin' || o.especeMarseille === 'cypres');

assert.ok(platanesEte.length >= 25, `au moins 25 platanes plantés à Marseille (${platanesEte.length})`);
assert.ok(pinsCypresEte.length >= 25, `pins parasols et cyprès préservés (${pinsCypresEte.length})`);
assert.equal(platanesHiver.length, platanesEte.length, 'même effectif de platanes en été et en hiver');

// Alignement de platanes sur le Prado (s > 4950) à moins de 44 m
let pradoPlatanes = 0;
for (const o of objEte.filter(x => x.especeMarseille)) {
  let sMin = 0, dMin = Infinity;
  for (let s = 4960; s < c.longueur - 80; s += 20) {
    const q = B.circuit.echantillon(c, s);
    const dist = Math.hypot(o.p[0] - q.x, o.p[2] - q.z);
    if (dist < dMin) { dMin = dist; sMin = s; }
  }
  if (sMin > 4960 && dMin < 32) {
    assert.equal(o.especeMarseille, 'platane', `alignement du Prado en platanes à s≈${sMin}`);
    pradoPlatanes++;
  }
}
assert.ok(pradoPlatanes >= 6, `alignement du Prado garni de platanes (${pradoPlatanes})`);

for (let i = 0; i < platanesEte.length; i++) {
  const pe = platanesEte[i], ph = platanesHiver[i];
  assert.deepEqual(pe.p, ph.p, 'même pied exact été/hiver');
  assert.deepEqual(pe.s, ph.s, 'mêmes dimensions été/hiver');
  // Catalogue FERRO 0.3.61 : écorce en plaques du platane, variante de la recette 26 (même vent, même famille).
  assert.equal(pe.mat, 26.25);
  assert.equal(ph.mat, 26.25);
  assert.ok(pe.color[0] >= 0.53 && pe.color[1] >= 0.50 && pe.color[0] > pe.color[2], 'écorce claire provençale du platane');
  assert.ok(String(pe.shape).startsWith('arbre-feuillu-proche-high') && String(pe.shape).endsWith('-bois'));
  assert.ok(String(ph.shape).startsWith('arbre-feuillu-nu-proche-high'), `forme nue hivernale attendue, reçu ${ph.shape}`);

  const clePied = o => Math.hypot(o.p[0] - pe.p[0], o.p[2] - pe.p[2]) < 1e-6 && Math.abs(o.p[1] - pe.p[1]) < 1e-6;
  assert.equal(objEte.filter(o => clePied(o) && Math.floor(o.mat + .5) === 27).length, 2, 'platane d’été garni de feuillage et feuilles claires');
  assert.equal(objHiver.filter(o => clePied(o) && Math.floor(o.mat + .5) === 27).length, 0, 'platane d’hiver entièrement défeuillé');
}

for (const pc of pinsCypresHiver) {
  assert.deepEqual(pc.color, [0.34, 0.22, 0.14], 'écorce brune des résineux conservée');
  const clePied = o => Math.hypot(o.p[0] - pc.p[0], o.p[2] - pc.p[2]) < 1e-6 && Math.abs(o.p[1] - pc.p[1]) < 1e-6;
  assert.equal(objHiver.filter(o => clePied(o) && Math.floor(o.mat + .5) === 27).length, 2, 'pins et cyprès persistants en hiver');
}

assert.deepEqual(dEte.obstacles, dHiver.obstacles, 'obstacles identiques entre été et hiver');
console.log(`vent-arbres-marseille : ${platanesEte.length} platanes été/hiver et vent hiérarchique FERRO 0.3.52 vérifiés`);
