#!/usr/bin/env node
/* BITUME — lot marseille-bati (13 décembre 2026) : le vrai bâti de Marseille le long du circuit.
   Lit l'extrait BD TOPO archivé (IGN, Licence Ouverte 2.0) dans le repère du circuit, garde les
   bâtiments à 200 m ou moins de l'axe réellement joué, nettoie leurs anneaux, échantillonne le
   terrain joué sous chacun et repère les façades vues de la route. Écrit src/marseille-bati-data.js.
   Hors réseau, déterministe. Usage : node tools/preparer-marseille-bati.mjs [--check] */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const RACINE = new URL('../', import.meta.url).pathname;
const SOURCE = 'docs/references/marseille-2026/sources/bdtopo-bati-couloir-20261212.json';
const SORTIE = 'src/marseille-bati-data.js';

export const COULOIR = 250, DEGAGEMENT = 9.5, RUE_MAX = 110;
// Côté mer de Malmousque et d'Endoume, la presqu'île se voit à travers les anses : son bâti est gardé
// jusqu'à 600 m de l'axe (lot marseille-relief, avec le relief RGE ALTI de sa pointe).
export const PRESQU_ILE = Object.freeze({ sMin: 1950, sMax: 3350, couloir: 600 });
// Monuments faits main dans src/marseille-decor.js : le bâti relevé les contourne.
export const RESERVES = Object.freeze([
  { nom: 'fort Saint-Nicolas', x: -898, z: 567, r: 62 },
  { nom: 'palais du Pharo', x: -1222, z: 226, r: 64 },
  { nom: 'statue de David', x: 115, z: 3948, r: 45 }
]);
const USAGES = { 'Résidentiel': 'R', 'Indifférencié': 'I', 'Commercial et services': 'C', 'Annexe': 'A' };

// ------------------------------------------------------------------ géométrie plane [x, z]
const produit = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
export function aireSignee(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a / 2;
}
function distSegment(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
}
function secants(a, b, c, d) {
  return produit(a, b, c) * produit(a, b, d) < 0 && produit(c, d, a) * produit(c, d, b) < 0;
}
export function dedans(p, poly) {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + (p[1] - a[1]) * (b[0] - a[0]) / (b[1] - a[1] || 1e-12)) r = !r;
  }
  return r;
}
function douglasPeucker(pts, eps) {
  if (pts.length < 3) return pts.slice();
  let m = 0, k = 0;
  for (let i = 1; i < pts.length - 1; i++) { const d = distSegment(pts[i], pts[0], pts[pts.length - 1]); if (d > m) { m = d; k = i; } }
  if (m <= eps) return [pts[0], pts[pts.length - 1]];
  const g = douglasPeucker(pts.slice(0, k + 1), eps), d = douglasPeucker(pts.slice(k), eps);
  return g.slice(0, -1).concat(d);
}
// Anneau fermé : coupé au sommet le plus éloigné du premier, chaque moitié simplifiée.
function simplifierAnneau(poly, eps) {
  let k = 0, m = -1;
  for (let i = 1; i < poly.length; i++) { const d = Math.hypot(poly[i][0] - poly[0][0], poly[i][1] - poly[0][1]); if (d > m) { m = d; k = i; } }
  const a = douglasPeucker(poly.slice(0, k + 1), eps), b = douglasPeucker(poly.slice(k).concat([poly[0]]), eps);
  return a.slice(0, -1).concat(b.slice(0, -1));
}
function sansColineaires(poly) {
  let p = poly.slice(), change = true;
  while (change && p.length > 3) {
    change = false;
    for (let i = 0; i < p.length; i++) {
      const a = p[(i - 1 + p.length) % p.length], b = p[i], c = p[(i + 1) % p.length];
      if (Math.abs(produit(a, b, c)) / 2 < .05) { p.splice(i, 1); change = true; break; }
    }
  }
  return p;
}
export function simple(poly) {
  const n = poly.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    if (secants(poly[i], poly[(i + 1) % n], poly[j], poly[(j + 1) % n])) return false;
  }
  return true;
}
// Oreilles (port de trianguler, générateur Vinadio) ; l'anneau doit être d'aire positive.
// Même fonction que src/marseille-bati.js : le module triangule au chargement.
export function trianguler(poly) {
  const reste = poly.map((_, i) => i), triangles = [];
  while (reste.length > 3) {
    let coupe = false;
    for (let i = 0; i < reste.length; i++) {
      const a = reste[(i - 1 + reste.length) % reste.length], b = reste[i], c = reste[(i + 1) % reste.length];
      if (produit(poly[a], poly[b], poly[c]) <= 0) continue;
      let bloque = false;
      for (const k of reste) {
        if (k === a || k === b || k === c) continue;
        if (Math.min(produit(poly[a], poly[b], poly[k]), produit(poly[b], poly[c], poly[k]), produit(poly[c], poly[a], poly[k])) >= 0) { bloque = true; break; }
      }
      if (bloque) continue;
      triangles.push([a, b, c]); reste.splice(i, 1); coupe = true; break;
    }
    if (!coupe) return null;
  }
  triangles.push(reste.slice());
  return triangles;
}
function fnv1a(texte) {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) { h ^= texte.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

// ------------------------------------------------------------------ axe joué
export function chargerJeu() {
  const R = RACINE + 'src/';
  const avant = globalThis.FRender;
  globalThis.FRender = { forme() {} }; globalThis.window = globalThis;
  for (const f of ['circuit', 'marseille', 'marseille-decor']) require(R + f + '.js');
  globalThis.FRender = avant;
  const B = globalThis.BITUME, c = B.marseille.creer(313);
  return { B, c, sol: B.marseilleDecor.terrain(c).sol };
}
export function indexAxe(c) {
  const CELL = 40, cases = new Map();
  for (let i = 0; i + 1 < c.n; i++) {
    const x0 = Math.min(c.x[i], c.x[i + 1]), x1 = Math.max(c.x[i], c.x[i + 1]), z0 = Math.min(c.z[i], c.z[i + 1]), z1 = Math.max(c.z[i], c.z[i + 1]);
    for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(z0 / CELL); b <= Math.floor(z1 / CELL); b++) {
      const k = a + ',' + b; let l = cases.get(k); if (!l) cases.set(k, l = []); l.push(i);
    }
  }
  // Point d'axe le plus proche dans un rayon donné : { dist, s, d, px, pz } ou null.
  function axe(x, z, rayon) {
    const r = Math.ceil(rayon / CELL), ca = Math.floor(x / CELL), cb = Math.floor(z / CELL);
    let best = null, vus = new Set();
    for (let a = ca - r; a <= ca + r; a++) for (let b = cb - r; b <= cb + r; b++) for (const i of cases.get(a + ',' + b) || []) {
      if (vus.has(i)) continue; vus.add(i);
      const ax = c.x[i], az = c.z[i], dx = c.x[i + 1] - ax, dz = c.z[i + 1] - az, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), px = ax + t * dx, pz = az + t * dz;
      const dist = Math.hypot(x - px, z - pz);
      if (dist <= rayon && (!best || dist < best.dist)) {
        const l = Math.sqrt(l2), d = ((x - ax) * -dz + (z - az) * dx) / l;
        best = { dist, s: (i + t) * c.pas, d, px, pz };
      }
    }
    return best;
  }
  return { axe };
}

// ------------------------------------------------------------------ génération
export function generer() {
  const octets = readFileSync(RACINE + SOURCE);
  const source = JSON.parse(octets);
  const { c, sol } = chargerJeu();
  const { axe } = indexAxe(c);
  const rejets = {}, rejeter = m => { rejets[m] = (rejets[m] || 0) + 1; return null; };
  const centroide = poly => {
    const A = aireSignee(poly); let cx = 0, cz = 0;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], k = p[0] * q[1] - q[0] * p[1];
      cx += (p[0] + q[0]) * k; cz += (p[1] + q[1]) * k;
    }
    return [cx / (6 * A), cz / (6 * A)];
  };

  const candidats = [];
  for (const b of source.batiments) {
    let p = b.p.slice(0, -1).map(q => [q[0], q[1]]);
    if (p.length < 3) { rejeter('anneau'); continue; }
    if (aireSignee(p) < 0) p.reverse();
    const c0 = centroide(p);
    const aP = axe(c0[0], c0[1], PRESQU_ILE.couloir);
    const a0 = axe(c0[0], c0[1], COULOIR) || (aP && aP.d > 0 && aP.s >= PRESQU_ILE.sMin && aP.s <= PRESQU_ILE.sMax ? aP : null);
    if (!a0) { rejeter('hors couloir'); continue; }
    // nettoyage : sommets confondus, Douglas-Peucker 0,35 m, colinéaires
    const fusion = [];
    for (const q of p) if (!fusion.length || Math.hypot(q[0] - fusion[fusion.length - 1][0], q[1] - fusion[fusion.length - 1][1]) >= .05) fusion.push(q);
    if (fusion.length > 1 && Math.hypot(fusion[0][0] - fusion[fusion.length - 1][0], fusion[0][1] - fusion[fusion.length - 1][1]) < .05) fusion.pop();
    if (fusion.length < 3) { rejeter('anneau'); continue; }
    p = sansColineaires(simplifierAnneau(fusion, .35));
    // centimètres entiers autour du centroïde : la géométrie exacte que le jeu reconstruit
    const cc = centroide(p).map(v => Math.round(v * 100));
    const rel = p.map(q => [Math.round(q[0] * 100) - cc[0], Math.round(q[1] * 100) - cc[1]]);
    const monde = rel.map(q => [(cc[0] + q[0]) / 100, (cc[1] + q[1]) / 100]);
    const aire = aireSignee(monde);
    if (monde.length < 3 || aire < 12) { rejeter('trop petit'); continue; }
    if (!simple(monde)) { rejeter('anneau croisé'); continue; }
    const usage = USAGES[b.u] || 'X';
    if (usage === 'A' && aire < 25) { rejeter('annexe'); continue; }
    const tri = trianguler(monde);
    if (!tri || tri.length !== monde.length - 2) { rejeter('triangulation'); continue; }
    // dégagement de la route : arêtes tous les 0,5 m et axe dans l'empreinte
    let proche = Infinity;
    for (let i = 0; i < monde.length && proche >= DEGAGEMENT; i++) {
      const a = monde[i], q = monde[(i + 1) % monde.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]), n = Math.max(1, Math.ceil(l / .5));
      for (let k = 0; k <= n; k++) {
        const t = k / n, r = axe(a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t, DEGAGEMENT + 1);
        if (r && r.dist < proche) proche = r.dist;
      }
    }
    const xs = monde.map(q => q[0]), zs = monde.map(q => q[1]);
    const bx0 = Math.min(...xs), bx1 = Math.max(...xs), bz0 = Math.min(...zs), bz1 = Math.max(...zs);
    for (let i = 0; i < c.n && proche >= DEGAGEMENT; i++) {
      if (c.x[i] >= bx0 && c.x[i] <= bx1 && c.z[i] >= bz0 && c.z[i] <= bz1 && dedans([c.x[i], c.z[i]], monde)) proche = 0;
    }
    if (proche < DEGAGEMENT) { rejeter('route'); continue; }
    const centre = [cc[0] / 100, cc[1] / 100];
    if (RESERVES.some(z => [...monde, centre].some(q => Math.hypot(q[0] - z.x, q[1] - z.z) <= z.r))) { rejeter('monument'); continue; }
    // terrain joué : sommets, milieux d'arêtes, centroïde
    const ech = [...monde, ...monde.map((q, i) => { const r = monde[(i + 1) % monde.length]; return [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]; }), centre]
      .map(q => Math.round(sol(q[0], q[1]) * 100)).sort((u, v) => u - v);
    const solCm = [ech[0], ech[ech.length >> 1], ech[ech.length - 1]];
    if (solCm[1] < 10) { rejeter('mer'); continue; }
    let h = b.h > 0 ? b.h : b.n > 0 ? b.n * 3 + 1 : 7;
    h = Math.max(3, Math.min(60, h));
    const ac = axe(centre[0], centre[1], COULOIR + 60) || axe(centre[0], centre[1], PRESQU_ILE.couloir + 60);
    candidats.push({ b, monde, rel, cc, aire, usage, h, solCm, s: ac.s, d: ac.d });
  }

  // façades sur rue : arêtes tournées vers l'axe, sans autre bâtiment entre elles et la route
  const CE = 20, aretes = new Map();
  candidats.forEach((f, j) => f.monde.forEach((a, i) => {
    const q = f.monde[(i + 1) % f.monde.length];
    for (let u = Math.floor(Math.min(a[0], q[0]) / CE); u <= Math.floor(Math.max(a[0], q[0]) / CE); u++)
      for (let v = Math.floor(Math.min(a[1], q[1]) / CE); v <= Math.floor(Math.max(a[1], q[1]) / CE); v++) {
        const k = u + ',' + v; let l = aretes.get(k); if (!l) aretes.set(k, l = []); l.push([j, i]);
      }
  }));
  const masque = (m, p, j0, i0) => {
    const l = Math.hypot(p[0] - m[0], p[1] - m[1]), n = Math.max(1, Math.ceil(l / (CE / 2))), vus = new Set();
    for (let k = 0; k <= n; k++) {
      const x = m[0] + (p[0] - m[0]) * k / n, z = m[1] + (p[1] - m[1]) * k / n;
      for (let du = -1; du <= 1; du++) for (let dv = -1; dv <= 1; dv++) for (const [j, i] of aretes.get((Math.floor(x / CE) + du) + ',' + (Math.floor(z / CE) + dv)) || []) {
        const cle = j * 4096 + i;
        if (vus.has(cle) || (j === j0 && i === i0)) continue; vus.add(cle);
        const poly = candidats[j].monde;
        if (secants(m, p, poly[i], poly[(i + 1) % poly.length])) return true;
      }
    }
    return false;
  };
  let aretesRue = 0;
  for (const [j, f] of candidats.entries()) {
    f.rue = [];
    for (let i = 0; i < f.monde.length; i++) {
      const a = f.monde[i], q = f.monde[(i + 1) % f.monde.length], dx = q[0] - a[0], dz = q[1] - a[1], l = Math.hypot(dx, dz);
      if (l < 3.5) continue;
      const nx = dz / l, nz = -dx / l, m = [(a[0] + q[0]) / 2, (a[1] + q[1]) / 2];
      const r = axe(m[0], m[1], RUE_MAX);
      if (!r || r.dist < .01) continue;
      if ((nx * (r.px - m[0]) + nz * (r.pz - m[1])) / r.dist < .45) continue;
      if (masque([m[0] + .6 * nx, m[1] + .6 * nz], [r.px, r.pz], j, i)) continue;
      f.rue.push(i);
    }
    aretesRue += f.rue.length;
  }

  candidats.sort((u, v) => u.s - v.s || (u.b.id < v.b.id ? -1 : u.b.id > v.b.id ? 1 : 0));
  let sommets = 0, triangles = 0;
  const batiments = candidats.map((f, num) => {
    const h32 = fnv1a(f.b.id);
    sommets += f.rel.length; triangles += f.rel.length - 2;
    const toit = (f.usage === 'R' || f.usage === 'I' || f.b.u === 'Religieux') && f.h <= 24 && f.aire <= 700 ? 't' : 'p';
    return {
      num, ref: Number(String(f.b.id).replace(/^BATIMENT0*/, '')), x: f.cc[0], z: f.cc[1],
      cm: f.rel.flat(), h: Math.round(f.h * 100), solCm: f.solCm, s: Math.round(f.s), d: Math.round(f.d),
      u: f.usage, toit, teinte: h32 % 5, volet: (h32 >>> 8) % 3, rue: f.rue
    };
  });
  const provenance = {
    lot: 'marseille-bati-2026-12-12', source: 'BD TOPO® IGN, Licence Ouverte 2.0', fichier: SOURCE,
    sha256: createHash('sha256').update(octets).digest('hex'), generateur: 'tools/preparer-marseille-bati.mjs',
    couloir: COULOIR, presquIle: PRESQU_ILE, degagement: DEGAGEMENT, rueMax: RUE_MAX, reserves: RESERVES.map(z => z.nom),
    comptes: { lus: source.batiments.length, gardes: batiments.length, rejets: Object.fromEntries(Object.entries(rejets).sort()) },
    sommets, triangles, aretesRue,
    format: 'cm : sommets [dx, dz, ...] en cm autour du centroïde (x, z en cm), aire positive ; h, solCm [min, médiane, max] en cm ; s, d en m sur l’axe joué ; rue : arêtes i → i+1 vues de la route'
  };
  return texte({ provenance, batiments });
}

function texte(donnees) {
  return `/* BITUME — le vrai bâti de Marseille le long du circuit (lot marseille-bati, 13 décembre 2026).
   Empreintes, hauteurs et usages BD TOPO® de l'IGN (Licence Ouverte 2.0), extrait archivé dans
   ${SOURCE},
   générés hors ligne par tools/preparer-marseille-bati.mjs sur l'axe et le terrain réellement joués.
   Ne pas éditer à la main : relancer le générateur (--check vérifie que ce fichier est à jour). */
(function (B) {
  'use strict';
  B.marseilleBatiData = Object.freeze(${JSON.stringify(donnees)});
})(globalThis.BITUME = globalThis.BITUME || {});
`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const t = generer(), chemin = RACINE + SORTIE;
  const p = JSON.parse(t.match(/Object\.freeze\((.*)\);\n\}\)/s)[1]).provenance;
  if (process.argv.includes('--check')) {
    let actuel = '';
    try { actuel = readFileSync(chemin, 'utf8'); } catch (_) { /* absent */ }
    if (actuel !== t) { console.error(`${SORTIE} n'est pas à jour : relancer node tools/preparer-marseille-bati.mjs`); process.exit(1); }
    console.log(`${SORTIE} à jour (${p.comptes.gardes} bâtiments).`);
  } else {
    writeFileSync(chemin, t);
    console.log(`gardés ${p.comptes.gardes} / ${p.comptes.lus}`, JSON.stringify(p.comptes.rejets),
      `sommets ${p.sommets}, arêtes sur rue ${p.aretesRue}, ${t.length} octets`);
  }
}
