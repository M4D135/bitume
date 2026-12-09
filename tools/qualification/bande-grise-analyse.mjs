#!/usr/bin/env node
/* BITUME — lot « bande grise de Marseille » (9 décembre 2026) : diagnostic numérique.
   Trace le regard de la pose de debug (côté terre, s ≈ 860, vers le fort Saint-Nicolas)
   et dresse le profil des surfaces traversées : tuiles de terrain activées (192 m, maille 24 m),
   tuiles de terrain absentes, nappes de mer (512 m, NIVEAU_MER), objets du lot posés.
   Sert à la bissection sans navigateur : aucune mesure de performance, aucune écriture. */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = path.dirname(fileURLToPath(import.meta.url));
const racine = path.resolve(ici, '..', '..');
const require = createRequire(import.meta.url);

for (const f of [
  'circuit', 'marseille', 'marseille-decor', 'carene', 'botanique', 'ecologie',
  'saisons', 'vegetation', 'bords', 'decor', 'lieux', 'batiments', 'destinations'
]) require(path.join(racine, 'src', f + '.js'));

const B = globalThis.BITUME;
const TILE = 192, SEA_TILE = 512;
const c = B.marseille.creer(313);
const terrain = B.marseilleDecor.terrain(c, { matieres: false }, null, null, null, true);
const liste = terrain.liste;

const tuiles = new Map(), nappesMer = new Map();
for (const nap of liste) {
  const type = nap.surfaceType;
  if (type === 'terrain') {
    const x0 = nap.centre[0] - TILE / 2, z0 = nap.centre[2] - TILE / 2;
    tuiles.set(x0 + ',' + z0, nap);
  } else if (type === 'eau') {
    const x0 = nap.centre[0] - SEA_TILE / 2, z0 = nap.centre[2] - SEA_TILE / 2;
    nappesMer.set(x0 + ',' + z0, nap);
  }
}
console.log('tuiles de terrain activées :', tuiles.size, '— tuiles de mer :', nappesMer.size, '— NIVEAU_MER', terrain.niveauEau);

function surface(x, z) {
  const tx = Math.floor(x / TILE) * TILE, tz = Math.floor(z / TILE) * TILE;
  const cleT = tx + ',' + tz;
  if (tuiles.has(cleT)) return { type: 'terrain', cle: cleT, h: terrain.solRendu(x, z) };
  const sx = Math.floor(x / SEA_TILE) * SEA_TILE, sz = Math.floor(z / SEA_TILE) * SEA_TILE;
  const cleM = sx + ',' + sz;
  if (nappesMer.has(cleM)) return { type: 'eau', cle: cleM, h: nappesMer.get(cleM).centre[1] };
  return { type: 'vide', cle: null, h: NaN };
}

const objets = B.marseilleDecor.poser(c, { terrain, limites: { G: 12, D: 12 }, interroger: null, qualite: 'high', saison: null, ajouter: () => {}, ajouterArbre: () => {} }).objets;

const vues = [
  { nom: 'debug-fort-proche (pose du lot marseille-reel)', s: 860, d: -35, h: 7, cible: [-898, 24, 567] },
  { nom: 'vue fort-saint-nicolas (captures du lot)', s: 860, d: -35, h: 7, cible: [-898, 24, 567] },
  { nom: 'regard vers NDG', s: 860, d: -35, h: 7, cible: [-193, 60, 1347] }
];
for (const v of vues) {
  const pos = B.circuit.point(c, v.s, v.d, v.h);
  const cible = v.cible;
  const dx = cible[0] - pos[0], dy = cible[1] - pos[1], dz = cible[2] - pos[2];
  const dist = Math.hypot(dx, dy, dz);
  console.log('\n### ' + v.nom + ' — caméra (' + pos.map(n => +n.toFixed(1)).join(', ') + ') → ' + cible.join(', ') + ', distance 3D ' + dist.toFixed(0) + ' m');
  let dernier = null;
  for (let t = 0; t <= 4000; t += 5) {
    const k = t / dist;
    const x = pos[0] + dx * k, z = pos[2] + dz * k, y = pos[1] + dy * k;
    const su = surface(x, z);
    const cle = su.type + '@' + (su.cle || '');
    if (cle !== dernier) {
      console.log(`  t=${String(t).padStart(4)} m  regard y=${y.toFixed(1).padStart(6)}  ${su.type.padEnd(10)} tuile ${String(su.cle).padEnd(14)} h=${Number.isFinite(su.h) ? su.h.toFixed(1) : '   —'}`);
      dernier = cle;
    }
  }
  console.log('  objets du lot dans le corridor (distance horizontale au regard < 60 m) :');
  for (const o of objets) {
    if (!o.p) continue;
    let tMin = Infinity;
    for (let t = 0; t <= 4000; t += 10) {
      const k = t / dist;
      const x = pos[0] + dx * k, z = pos[2] + dz * k;
      const d2 = (o.p[0] - x) * (o.p[0] - x) + (o.p[2] - z) * (o.p[2] - z);
      if (d2 < 60 * 60) { tMin = Math.min(tMin, t); }
    }
    if (tMin < Infinity) console.log(`    t≈${tMin.toFixed(0)} m  ${o.shape} p=${o.p.map(n => +n.toFixed(0)).join(',')} s=${(o.s || []).map(n => +n.toFixed(1)).join(',')} mat=${o.mat}`);
  }
}

const CASE = 96;
console.log('\n### carte du corridor (case 96 m : T terrain activé, M mer, . vide) — x de -1600 à 700, z de -500 à 1700');
let entete = '       ';
for (let x = -1600; x < 700; x += CASE) entete += String(Math.round(x)).padStart(3, ' ');
console.log(entete);
for (let z = -500; z <= 1700; z += CASE) {
  let ligne = String(z).padStart(6) + '  ';
  for (let x = -1600; x < 700; x += CASE) {
    const su = surface(x + CASE / 2, z + CASE / 2);
    ligne += (su.type === 'terrain' ? 'T' : su.type === 'eau' ? 'M' : '.').padEnd(3, ' ');
  }
  console.log(ligne);
}