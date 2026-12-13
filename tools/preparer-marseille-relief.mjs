#!/usr/bin/env node
/* BITUME — lot marseille-relief (13 décembre 2026) : le vrai relief et le vrai trait de côte de
   Marseille autour du circuit. Lit le RGE ALTI® de l'IGN (Licence Ouverte 2.0) archivé à 4 m dans
   docs/references/marseille-2026/sources/rge-alti-4m-20261213.bil.gz et écrit :
   - src/marseille-relief-data.js : grille de 8 m dans le repère du circuit, terre à son altitude
     mesurée, mer à un fond qui descend depuis la côte réelle (plus vite au pied des falaises) ;
   - le profil en long PROFIL_ALT de src/marseille.js : altitude mesurée sur la chaussée.
   Hors réseau, déterministe. Usage : node tools/preparer-marseille-relief.mjs [--check] */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { chargerJeu } from './preparer-marseille-bati.mjs';

const RACINE = new URL('../', import.meta.url).pathname;
const SOURCE = 'docs/references/marseille-2026/sources/rge-alti-4m-20261213.bil.gz';
const META = 'docs/references/marseille-2026/sources/rge-alti-4m-20261213.json';
// Bande ouest accolée sur la même grille : pointe de Malmousque, rocher des Pendus, îles d'Endoume.
const SOURCE_OUEST = 'docs/references/marseille-2026/sources/rge-alti-4m-20261213-ouest.bil.gz';
const META_OUEST = 'docs/references/marseille-2026/sources/rge-alti-4m-20261213-ouest.json';
const SORTIE = 'src/marseille-relief-data.js';
const CIRCUIT = 'src/marseille.js';

const KX = 81148.19357771498, KZ = 111098.50934829589, LAT0 = 43.2962, LON0 = 5.3734;
const W_EST = 852, W_OUEST = 92, W = W_OUEST + W_EST, H = 1389, LA0 = 43.2540, LA1 = 43.3040, LO0 = 5.341464789, LO1 = 5.3880;
export const GRILLE = Object.freeze({ x0: -2584, z0: -860, pas: 8, nx: 471, nz: 693 });
export const NIVEAU_MER = -0.35, TERRE = 0.05, FOND_MAX = 9;
export const PROFIL_PAS = 24;

const sha256 = b => createHash('sha256').update(b).digest('hex');
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ raster 4 m
function lireArchive(source, metaFichier, largeur) {
  const gz = readFileSync(RACINE + source), meta = JSON.parse(readFileSync(RACINE + metaFichier, 'utf8'));
  if (sha256(gz) !== meta.archive.sha256) throw new Error('Empreinte de l’archive RGE ALTI altérée : ' + source);
  const brut = gunzipSync(gz);
  if (sha256(brut) !== meta.telechargement.sha256 || brut.length !== largeur * H * 4) throw new Error('Raster RGE ALTI inattendu : ' + source);
  return { brut, meta };
}
export function lireRaster() {
  const est = lireArchive(SOURCE, META, W_EST), ouest = lireArchive(SOURCE_OUEST, META_OUEST, W_OUEST);
  const v = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++)
    v[j * W + i] = i < W_OUEST ? ouest.brut.readFloatLE(4 * (j * W_OUEST + i)) : est.brut.readFloatLE(4 * (j * W_EST + i - W_OUEST));
  return { v, meta: est.meta, metaOuest: ouest.meta };
}
// centre du pixel (i, j) dans le repère du jeu, et pixel continu d'un point (x, z)
const pxX = x => ((LON0 + x / KX) - LO0) / (LO1 - LO0) * W - 0.5;
const pxZ = z => (LA1 - (LAT0 - z / KZ)) / (LA1 - LA0) * H - 0.5;

// Distance euclidienne exacte (Felzenszwalb & Huttenlocher) au plus proche pixel où cible[k] vaut 1.
function distance(cible) {
  const INF = 1e20, n = Math.max(W, H), f = new Float64Array(n), d = new Float64Array(n), vv = new Int32Array(n), zz = new Float64Array(n + 1);
  const g = new Float64Array(W * H);
  const passe = (len) => {
    let k = 0; vv[0] = 0; zz[0] = -INF; zz[1] = INF;
    for (let q = 1; q < len; q++) {
      let s;
      while (true) { const p = vv[k]; s = ((f[q] + q * q) - (f[p] + p * p)) / (2 * q - 2 * p); if (s <= zz[k]) { k--; continue; } break; }
      k++; vv[k] = q; zz[k] = s; zz[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < len; q++) { while (zz[k + 1] < q) k++; const p = vv[k]; d[q] = (q - p) * (q - p) + f[p]; }
  };
  for (let i = 0; i < W; i++) { for (let j = 0; j < H; j++) f[j] = cible[j * W + i] ? 0 : INF; passe(H); for (let j = 0; j < H; j++) g[j * W + i] = d[j]; }
  for (let j = 0; j < H; j++) { for (let i = 0; i < W; i++) f[i] = g[j * W + i]; passe(W); for (let i = 0; i < W; i++) g[j * W + i] = Math.sqrt(d[i]) * 4; }
  return g;
}

// Fond marin : 0,6 m au ras de la côte, puis une pente de 5 % (plages, quais bas) à 25 %
// (falaises de la Corniche) selon la hauteur de la terre voisine, plafonnée à 9 m.
export function preparerRaster(v) {
  const terre = new Uint8Array(W * H), mer = new Uint8Array(W * H);
  for (let k = 0; k < v.length; k++) { terre[k] = v[k] > TERRE ? 1 : 0; mer[k] = 1 - terre[k]; }
  const versTerre = distance(terre);
  // hauteur de la terre la plus proche, propagée en mer sur 48 m (12 dilatations)
  const hBord = new Float32Array(W * H).fill(NaN);
  for (let k = 0; k < v.length; k++) if (terre[k]) hBord[k] = v[k];
  for (let it = 0; it < 12; it++) {
    const suiv = hBord.slice();
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i; if (!Number.isNaN(hBord[k])) continue;
      let s = 0, n = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue;
        const h = hBord[jj * W + ii]; if (!Number.isNaN(h)) { s += h; n++; }
      }
      if (n) suiv[k] = s / n;
    }
    hBord.set(suiv);
  }
  const sol = new Float32Array(W * H);
  for (let k = 0; k < v.length; k++) {
    if (terre[k]) { sol[k] = v[k]; continue; }
    const hb = Number.isNaN(hBord[k]) ? 0 : hBord[k];
    const pente = 0.05 + 0.20 * smooth(1.5, 10, hb);
    sol[k] = NIVEAU_MER - Math.min(FOND_MAX, 0.6 + pente * Math.max(0, versTerre[k] - 2));
  }
  return { terre, sol };
}

// Nœud de la grille de 8 m : noyau 3 × 3 pixels (1-2-1) ; la terre l'emporte dès la moitié du poids,
// et sa hauteur n'est moyennée que sur les pixels terrestres (une falaise ne s'adoucit pas vers la mer).
export function grille({ terre, sol }) {
  const { x0, z0, pas, nx, nz } = GRILLE, out = new Float32Array(nx * nz);
  for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) {
    const x = x0 + a * pas, z = z0 + b * pas;
    const ci = Math.round(pxX(x)), cj = Math.round(pxZ(z));
    let wT = 0, hT = 0, wM = 0, hM = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const i = Math.min(W - 1, Math.max(0, ci + di)), j = Math.min(H - 1, Math.max(0, cj + dj)), k = j * W + i;
      const w = (2 - Math.abs(di)) * (2 - Math.abs(dj));
      if (terre[k]) { wT += w; hT += w * sol[k]; } else { wM += w; hM += w * sol[k]; }
    }
    out[b * nx + a] = wT >= 8 ? Math.max(TERRE, hT / wT) : hM / wM;
  }
  return out;
}

// ------------------------------------------------------------------ profil en long de la chaussée
// Altitude bilinéaire des seuls pixels terrestres autour d'un point (null en mer).
function altitudeTerre(v, x, z) {
  const fx = pxX(x), fz = pxZ(z), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, t = fz - j;
  let s = 0, w = 0;
  for (const [a, b, p] of [[0, 0, (1 - u) * (1 - t)], [1, 0, u * (1 - t)], [0, 1, (1 - u) * t], [1, 1, u * t]]) {
    const h = v[Math.min(H - 1, Math.max(0, j + b)) * W + Math.min(W - 1, Math.max(0, i + a))];
    if (h > TERRE) { s += p * h; w += p; }
  }
  return w > 0.25 ? s / w : null;
}
// Chaque station de 4 m prend le 6e décile des altitudes terrestres sur ±6 m en travers (l'axe OSM
// frôle parfois le parapet côté mer) ; médiane glissante sur ±20 m (petits ponts, murs, mesures
// isolées) puis fermeture sur ±56 m (petits ponts) ; le tablier du viaduc du Vallon des Auffes relie ses deux culées en ligne droite.
export function profilChaussee(c, v) {
  const brut = new Float64Array(c.n).fill(NaN);
  for (let i = 0; i < c.n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(c.n - 1, i + 1), tx = c.x[b] - c.x[a], tz = c.z[b] - c.z[a], tl = Math.hypot(tx, tz) || 1;
    const rx = -tz / tl, rz = tx / tl, ech = [];
    for (let o = -6; o <= 6; o++) { const h = altitudeTerre(v, c.x[i] + rx * o, c.z[i] + rz * o); if (h !== null) ech.push(h); }
    if (ech.length >= 4) { ech.sort((p, q) => p - q); brut[i] = ech[Math.floor(ech.length * 0.6)]; }
  }
  const med = new Float64Array(c.n);
  for (let i = 0; i < c.n; i++) {
    const f = [];
    for (let k = Math.max(0, i - 5); k <= Math.min(c.n - 1, i + 5); k++) if (!Number.isNaN(brut[k])) f.push(brut[k]);
    f.sort((p, q) => p - q);
    med[i] = f.length ? f[f.length >> 1] : NaN;
  }
  // Fermeture (max puis min glissants sur ±56 m) : le MNT passe sous les petits ponts de la
  // Corniche (anses de la Fausse-Monnaie et de Maldormé) ; la chaussée, elle, reste au niveau des culées.
  const fermer = (src, r, f) => src.map((_, i) => { let m = src[i]; for (let k = Math.max(0, i - r); k <= Math.min(c.n - 1, i + r); k++) m = f(m, src[k]); return m; });
  const ferme = fermer(fermer(med, 14, Math.max), 14, Math.min);
  med.set(ferme);
  const pont = c.ponts[0], ia = Math.round((pont.debut - 8) / c.pas), ib = Math.round((pont.fin + 8) / c.pas);
  for (let i = ia + 1; i < ib; i++) med[i] = med[ia] + (med[ib] - med[ia]) * (i - ia) / (ib - ia);
  for (let i = 0; i < c.n; i++) if (Number.isNaN(med[i])) throw new Error('profil sans mesure terrestre à s = ' + i * c.pas);
  const points = [];
  for (let s = 0; s < c.longueur + PROFIL_PAS; s += PROFIL_PAS) {
    const i = Math.min(c.n - 1, Math.round(s / c.pas));
    const sp = Math.min(s, c.longueur);
    if (!points.length || sp > points[points.length - 1][0]) points.push([sp, Math.round(med[i] * 10) / 10]);
  }
  return points;
}

// ------------------------------------------------------------------ codage compact
// dm entiers, différence avec la valeur précédente (ligne par ligne), zigzag, varint, base64.
export function coder(vals) {
  const octets = [];
  let prec = 0;
  for (const v of vals) {
    const q = Math.round(v * 10), dlt = q - prec; prec = q;
    let z = dlt >= 0 ? dlt * 2 : -dlt * 2 - 1;
    while (z >= 128) { octets.push((z & 127) | 128); z = Math.floor(z / 128); }
    octets.push(z);
  }
  return Buffer.from(octets).toString('base64');
}
export function decoder(b64, n) {
  const o = Buffer.from(b64, 'base64'), out = new Float32Array(n);
  let p = 0, prec = 0;
  for (let k = 0; k < n; k++) {
    let z = 0, m = 1, c;
    do { c = o[p++]; z += (c & 127) * m; m *= 128; } while (c & 128);
    prec += z & 1 ? -(z + 1) / 2 : z / 2;
    out[k] = prec / 10;
  }
  return out;
}

// ------------------------------------------------------------------ écriture
function texteProfil(points) {
  const lignes = [];
  for (let k = 0; k < points.length; k += 10) lignes.push('    ' + points.slice(k, k + 10).map(p => '[' + p[0] + ', ' + p[1] + ']').join(', '));
  return lignes.join(',\n');
}
const DEBUT = '  const PROFIL_ALT = [\n', FIN = '\n  ];\n';
export function generer() {
  const { v, meta, metaOuest } = lireRaster();
  const r = preparerRaster(v), g = grille(r);
  const { c } = chargerJeu();
  const profil = profilChaussee(c, v);
  const donnees = coder(g);
  let terre = 0; for (const h of g) if (h > 0) terre++;
  const provenance = {
    lot: 'marseille-relief-20261213',
    source: meta.attribution + ' — ' + meta.source,
    archive: SOURCE, sha256Archive: meta.archive.sha256, sha256Raster: meta.telechargement.sha256,
    telechargement: meta.telechargement.date,
    archiveOuest: SOURCE_OUEST, sha256ArchiveOuest: metaOuest.archive.sha256, telechargementOuest: metaOuest.telechargement.date,
    traitement: 'terre : altitude mesurée (noyau 1-2-1 sur 3 × 3 pixels de 4 m, pixels terrestres seuls) ; mer : fond à 0,6 m sous le niveau du jeu au ras de la côte réelle, pente de 5 à 25 % selon la hauteur du rivage, 9 m au plus',
    codage: 'décimètres, différence avec la valeur précédente en lignes x croissants, zigzag, varint 7 bits, base64',
    noeuds: g.length, noeudsTerre: terre
  };
  const texte = '/* BITUME — le vrai relief et le vrai trait de côte de Marseille autour du circuit (lot marseille-relief,\n'
    + '   13 décembre 2026). RGE ALTI® de l\'IGN (Licence Ouverte 2.0) archivé dans\n'
    + '   docs/references/marseille-2026/sources/rge-alti-4m-20261213.bil.gz (et sa bande ouest), rééchantillonné hors ligne à 8 m\n'
    + '   par tools/preparer-marseille-relief.mjs. Ne pas éditer à la main : relancer le générateur\n'
    + '   (--check vérifie que ce fichier et le profil en long de src/marseille.js sont à jour). */\n'
    + '(function (B) {\n  \'use strict\';\n'
    + '  B.marseilleReliefData = Object.freeze(' + JSON.stringify({ ...GRILLE, unite: 0.1, provenance, donnees }) + ');\n'
    + '})(globalThis.BITUME = globalThis.BITUME || {});\n';
  const circuit = readFileSync(RACINE + CIRCUIT, 'utf8');
  const a = circuit.indexOf(DEBUT), b = circuit.indexOf(FIN, a);
  if (a < 0 || b < 0) throw new Error('PROFIL_ALT introuvable dans ' + CIRCUIT);
  const circuitNeuf = circuit.slice(0, a + DEBUT.length) + texteProfil(profil) + circuit.slice(b);
  return { texte, circuitNeuf, circuit, g, profil, provenance };
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const t0 = Date.now(), r = generer();
  if (process.argv.includes('--check')) {
    const ok1 = readFileSync(RACINE + SORTIE, 'utf8') === r.texte, ok2 = r.circuit === r.circuitNeuf;
    if (!ok1 || !ok2) { console.error((ok1 ? '' : SORTIE + ' ') + (ok2 ? '' : CIRCUIT + ' (PROFIL_ALT) ') + 'pas à jour'); process.exit(1); }
    console.log('à jour :', SORTIE, 'et PROFIL_ALT', '(' + (Date.now() - t0) + ' ms)');
  } else {
    writeFileSync(RACINE + SORTIE, r.texte);
    writeFileSync(RACINE + CIRCUIT, r.circuitNeuf);
    let pMax = 0; for (let k = 1; k < r.profil.length; k++) pMax = Math.max(pMax, Math.abs(r.profil[k][1] - r.profil[k - 1][1]) / Math.max(1, r.profil[k][0] - r.profil[k - 1][0]));
    console.log('écrit', SORTIE, r.texte.length, 'octets ;', r.provenance.noeuds, 'nœuds dont', r.provenance.noeudsTerre, 'terre ; profil', r.profil.length, 'points, pente max', (pMax * 100).toFixed(1) + ' % (' + (Date.now() - t0) + ' ms)');
  }
}
