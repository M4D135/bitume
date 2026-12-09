#!/usr/bin/env node
/* BITUME — lot « bande grise de Marseille » (9 décembre 2026) : bissection numérique.
   Pour la pose de debug (côté terre, s ≈ 860, cible fort Saint-Nicolas, fov 60), projette
   chaque objet du lot dans le cadre de la caméra et liste ceux qui couvrent une part du
   cadre : c'est la chaîne de cause de la « bande grise », objet par objet. */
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
const c = B.marseille.creer(313);
const terrain = B.marseilleDecor.terrain(c, { matieres: false }, null, null, null, true);
const outils = { terrain, limites: { G: 12, D: 12 }, interroger: null, qualite: 'high', saison: null, ajouter: () => {}, ajouterArbre: () => {} };
const { objets } = B.marseilleDecor.poser(c, outils);

const POSE = { s: 860, d: -35, h: 7, cible: [-898, 24, 567], fov: 60, L: 960, H: 540 };
const pos = B.circuit.point(c, POSE.s, POSE.d, POSE.h);
const dx = POSE.cible[0] - pos[0], dy = POSE.cible[1] - pos[1], dz = POSE.cible[2] - pos[2];
const dist = Math.hypot(dx, dy, dz);
const ax = dx / dist, ay = dy / dist, az = dz / dist;
// Base caméra : yaw = atan2(dx, -dz) comme dans les poses du jeu ; droite = (cos yaw, 0, -sin yaw)?? ici repère direct.
const yaw = Math.atan2(dx, -dz);
const sy = Math.sin(yaw), cy = Math.cos(yaw);
// Dans la convention FERRO du jeu : avant = (sy, 0, -cy) ; droite = (cy, 0, sy)
const fx = sy, fz = -cy, rx = cy, rz = sy;
const tanV = Math.tan(POSE.fov * Math.PI / 360), tanH = tanV * POSE.L / POSE.H;
console.log('caméra', pos.map(n => +n.toFixed(1)).join(', '), 'yaw', yaw.toFixed(3), 'avant', fx.toFixed(2), fz.toFixed(2), 'droite', rx.toFixed(2), rz.toFixed(2));

const lignes = [];
for (const o of objets) {
  if (!o.p || !o.s) continue;
  const [x, y, z] = o.p, [sx, sy2, sz] = o.s;
  const vx = x - pos[0], vy = y - pos[1], vz = z - pos[2];
  const devant = vx * fx + vy * 0 + vz * fz;
  if (devant <= 1) continue;
  const lateral = vx * rx + vz * rz;
  const haut = vy;
  // demi-taille horizontale et verticale de la boîte (rayon englobant conservateur)
  const rayonXZ = Math.hypot(sx, sz) * 0.5, rayonY = sy2 * 0.5 + Math.max(sx, sz) * 0.25;
  const demiCadreX = devant * tanH, demiCadreY = devant * tanV;
  const centreX = lateral / demiCadreX, centreY = haut / demiCadreY;
  const demiO = Math.max(rayonXZ / demiCadreX, rayonY / demiCadreY);
  if (Math.abs(centreX) - demiO > 1 || Math.abs(centreY) - demiO > 1) continue;
  const couverture = Math.min(1, (demiO - Math.max(0, Math.abs(centreX) - demiO)) ) ;
  lignes.push({ o, devant: +devant.toFixed(1), centreX: +centreX.toFixed(2), centreY: +centreY.toFixed(2), demiO: +demiO.toFixed(2), mat: o.mat, shape: o.shape, p: o.p.map(n => +n.toFixed(0)) });
}
lignes.sort((a, b) => b.demiO * Math.min(1, Math.abs(b.centreX) + Math.abs(b.centreY)) - a.demiO * Math.min(1, Math.abs(a.centreX) + Math.abs(a.centreY)));
console.log('objets du lot dans le cadre de la pose (demi-taille en cadres verticaux, |centre| > 1 = hors cadre) :');
for (const l of lignes.slice(0, 40)) {
  console.log(`  t=${String(l.devant).padStart(6)} m  mat=${String(l.mat).padEnd(4)} ${l.shape.padEnd(8)} p=${l.p.join(',')}  centre=(${l.centreX}, ${l.centreY})  demi=${l.demiO}`);
}
console.log('total dans le cadre :', lignes.length);