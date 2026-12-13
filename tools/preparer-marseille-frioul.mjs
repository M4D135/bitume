#!/usr/bin/env node
/* BITUME — lot marseille-frioul (13 décembre 2026) : l'archipel du Frioul et l'île d'If à leur vraie
   place, vus de la Corniche. Lit, hors réseau, les sources archivées dans docs/references/marseille-2026/sources :
   - rge-alti-8m-frioul-20261213.bil.gz : RGE ALTI® de l'IGN à 8 m (Licence Ouverte 2.0) ;
   - bdtopo-frioul-20261213.json : bâtiments et murs BD TOPO® de l'IGN (Licence Ouverte 2.0) ;
   et écrit src/marseille-frioul-data.js : relief des îles en grille de 16 m dans le repère du circuit
   (mer à −5 m), empreintes des bâtiments triangulées, murs (enceinte du Château d'If, forts).
   Déterministe. Usage : node tools/preparer-marseille-frioul.mjs [--check] */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { coder } from './preparer-marseille-relief.mjs';

const RACINE = new URL('../', import.meta.url).pathname;
const DOSSIER = 'docs/references/marseille-2026/sources/';
const SOURCE = DOSSIER + 'rge-alti-8m-frioul-20261213.bil.gz', META = DOSSIER + 'rge-alti-8m-frioul-20261213.json';
const BDTOPO = DOSSIER + 'bdtopo-frioul-20261213.json';
const SORTIE = 'src/marseille-frioul-data.js';

const KX = 81148.19357771498, KZ = 111098.50934829589, LAT0 = 43.2962, LON0 = 5.3734;
const W = 548, H = 625, LA0 = 43.255, LA1 = 43.300, LO0 = 5.278, LO1 = 5.332;
export const GRILLE = Object.freeze({ x0: -7152, z0: 944, pas: 16, nx: 219, nz: 191 });
// Île d'If au pas du raster (8 m) : sa falaise et son plateau portent le château ; exclue de la grille de 16 m.
export const GRILLE_IF = Object.freeze({ x0: -3984, z0: 1728, pas: 8, nx: 39, nz: 25 });
const dansIf = (x, z) => x >= GRILLE_IF.x0 && z >= GRILLE_IF.z0 && x <= GRILLE_IF.x0 + (GRILLE_IF.nx - 1) * GRILLE_IF.pas && z <= GRILLE_IF.z0 + (GRILLE_IF.nz - 1) * GRILLE_IF.pas;
export const MER = -5;            // altitude donnée aux nœuds de mer : la côte plonge sous la surface du jeu (−0,35)
const sha256 = b => createHash('sha256').update(b).digest('hex');
const r1 = v => Math.round(v * 10) / 10;
const versX = lon => (lon - LON0) * KX, versZ = lat => (LAT0 - lat) * KZ;

// ------------------------------------------------------------------ relief
export function lireRaster() {
  const gz = readFileSync(RACINE + SOURCE), meta = JSON.parse(readFileSync(RACINE + META, 'utf8'));
  if (sha256(gz) !== meta.archive.sha256) throw new Error('Empreinte de l’archive RGE ALTI du Frioul altérée');
  const brut = gunzipSync(gz);
  if (sha256(brut) !== meta.telechargement.sha256 || brut.length !== W * H * 4) throw new Error('Raster RGE ALTI du Frioul inattendu');
  const v = new Float32Array(W * H);
  // Sans donnée (−99 999, pleine mer) et mer mesurée (0 ou −0,1) : même fond.
  for (let k = 0; k < W * H; k++) { const h = brut.readFloatLE(4 * k); v[k] = h > 0.3 ? h : MER; }
  return { v, meta };
}
function altitude(v, x, z) {
  const fi = ((LON0 + x / KX) - LO0) / (LO1 - LO0) * W - 0.5, fj = (LA1 - (LAT0 - z / KZ)) / (LA1 - LA0) * H - 0.5;
  const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, w = fj - j;
  const px = (a, b) => (a < 0 || b < 0 || a >= W || b >= H) ? MER : v[b * W + a];
  return (px(i, j) * (1 - u) + px(i + 1, j) * u) * (1 - w) + (px(i, j + 1) * (1 - u) + px(i + 1, j + 1) * u) * w;
}
export function grille(v, G = GRILLE) {
  const { x0, z0, pas, nx, nz } = G, g = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * pas, z = z0 + j * pas;
    g[j * nx + i] = G === GRILLE && dansIf(x, z) ? MER : Math.max(MER, r1(altitude(v, x, z)));
  }
  return g;
}

// ------------------------------------------------------------------ bâti et murs
const produit = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
// Oreilles, comme src/marseille-bati.js (anneau d'aire positive dans le plan x, z).
function trianguler(poly) {
  const reste = poly.map((_, i) => i), tri = [];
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
      tri.push(a, b, c); reste.splice(i, 1); coupe = true; break;
    }
    if (!coupe) return null;
  }
  tri.push(...reste);
  return tri;
}
function anneau(coords) {
  let p = coords.map(c => [r1(versX(c[0])), r1(versZ(c[1]))]);
  if (p.length > 1 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p.pop();
  p = p.filter((q, k) => k === 0 || q[0] !== p[k - 1][0] || q[1] !== p[k - 1][1]);
  let aire = 0;
  for (let k = 0; k < p.length; k++) { const a = p[k], b = p[(k + 1) % p.length]; aire += a[0] * b[1] - b[0] * a[1]; }
  return aire < 0 ? p.reverse() : p;
}
const PIERRE = new Set(['Château', 'Fort, blockhaus, casemate', 'Tour, donjon', 'Chapelle']);
export function bati(v) {
  const src = JSON.parse(readFileSync(RACINE + BDTOPO, 'utf8'));
  const batiments = [], murs = [];
  let rejetes = 0;
  for (const b of src.batiments) {
    const g = b.geometry, poly = g.type === 'MultiPolygon' ? g.coordinates[0] : g.coordinates;
    const p = anneau(poly[0]), tri = p.length >= 3 ? trianguler(p) : null;
    if (!tri) { rejetes++; continue; }
    // Sol : altitude minimale relevée par l'IGN, sinon le relief sous l'empreinte ; hauteur : BD TOPO, sinon un étage.
    let sol = b.altitude_minimale_sol;
    if (!Number.isFinite(sol)) { sol = Infinity; for (const q of p) sol = Math.min(sol, altitude(v, q[0], q[1])); }
    const h = Number.isFinite(b.hauteur) && b.hauteur > 0 ? b.hauteur : 3.5;
    batiments.push({ id: b.cleabs, pierre: PIERRE.has(b.nature) ? 1 : 0, sol: r1(Math.max(0, sol)), h: r1(h), p: p.flat(), tri });
  }
  for (const l of src.lineaires) {
    if (l.nature !== 'Mur' && l.nature !== 'Mur de soutènement') continue;
    const g = l.geometry, lignes = g.type === 'MultiLineString' ? g.coordinates : [g.coordinates];
    for (const ligne of lignes) {
      // Crête : altitude de la ligne relevée (IGN), au moins 1,5 m au-dessus du relief. Pied : le plus haut du
      // relief à 6 m autour (haut de la falaise, pas la mer en contrebas), 1 m dessous, 1 à 8 m sous la crête.
      const pts = ligne.map(c => {
        const x = r1(versX(c[0])), z = r1(versZ(c[1]));
        let sol = -Infinity;
        for (let a = 0; a < 8; a++) sol = Math.max(sol, altitude(v, x + 6 * Math.cos(a * Math.PI / 4), z + 6 * Math.sin(a * Math.PI / 4)));
        sol = Math.max(sol, altitude(v, x, z));
        const crete = Math.max(Number.isFinite(c[2]) ? c[2] : 0, sol + 1.5);
        return [x, z, r1(crete), r1(Math.min(crete - 1, Math.max(crete - 8, sol - 1)))];
      });
      if (pts.length >= 2) murs.push({ id: l.cleabs, p: pts.flat() });
    }
  }
  batiments.sort((a, b) => a.id < b.id ? -1 : 1); murs.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : a.p[0] - b.p[0]);
  return { batiments, murs, rejetes, requetes: src.telechargement.requetes };
}

// ------------------------------------------------------------------ écriture
export function generer() {
  const { v, meta } = lireRaster(), g = grille(v), gIf = grille(v, GRILLE_IF), { batiments, murs, rejetes, requetes } = bati(v);
  let terre = 0; for (const h of g) if (h > 0) terre++;
  const provenance = {
    lot: 'marseille-frioul-20261213',
    relief: meta.attribution + ' — ' + meta.source, archive: SOURCE, sha256Archive: meta.archive.sha256,
    sha256Raster: meta.telechargement.sha256, telechargement: meta.telechargement.date,
    bati: '© IGN, BD TOPO® — Licence Ouverte 2.0', archiveBati: BDTOPO, sha256ArchiveBati: sha256(readFileSync(RACINE + BDTOPO)),
    requetesBati: requetes.map(r => r.sha256),
    traitement: 'relief : interpolation bilinéaire du raster de 8 m aux nœuds de 16 m (île d’If : 8 m), mer et pixels sans donnée à −5 m ; bâti : anneau extérieur de chaque empreinte triangulé (cour du Château d’If couverte), sol et hauteur BD TOPO ; murs : lignes « Mur » et « Mur de soutènement », crête à l’altitude relevée, pied au haut du relief à 6 m autour',
    noeuds: g.length, noeudsTerre: terre, batiments: batiments.length, rejetes, murs: murs.length
  };
  const texte = '/* BITUME — l\'archipel du Frioul et l\'île d\'If à leur vraie place (lot marseille-frioul, 13 décembre 2026).\n'
    + '   RGE ALTI® et BD TOPO® de l\'IGN (Licence Ouverte 2.0) archivés dans docs/references/marseille-2026/sources,\n'
    + '   convertis hors ligne par tools/preparer-marseille-frioul.mjs. Ne pas éditer à la main : relancer le générateur\n'
    + '   (--check vérifie que ce fichier est à jour). */\n'
    + '(function (B) {\n  \'use strict\';\n'
    + '  B.marseilleFrioulData = Object.freeze(' + JSON.stringify({ ...GRILLE, unite: 0.1, mer: MER, provenance, donnees: coder(g), ile: { ...GRILLE_IF, donnees: coder(gIf) }, batiments, murs }) + ');\n'
    + '})(globalThis.BITUME = globalThis.BITUME || {});\n';
  return { texte, provenance, g };
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const r = generer();
  if (process.argv.includes('--check')) {
    if (readFileSync(RACINE + SORTIE, 'utf8') !== r.texte) { console.error(SORTIE + ' pas à jour'); process.exit(1); }
    console.log('à jour :', SORTIE);
  } else {
    writeFileSync(RACINE + SORTIE, r.texte);
    const p = r.provenance;
    console.log('écrit', SORTIE, r.texte.length, 'octets ;', p.noeuds, 'nœuds dont', p.noeudsTerre, 'terre ;', p.batiments, 'bâtiments (', p.rejetes, 'rejetés ),', p.murs, 'murs');
  }
}
