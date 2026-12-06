// Spark 2026-12-05, bug A : mesure des suites de captures.
// node mesurer-suite.mjs NOM=DOSSIER [NOM=DOSSIER ...] [--mask OCTA=SANS_COURONNES] [--diff I] [--diff-entre A B]
// DOSSIER contient 0000.png…, produit par suite-lumiere.mjs. Le mask (deux suites) donne le pixels des houppiers.
// --diff I écrit la différence absolue amplifiée (×8) entre les images I-1 et I de la première suite.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { decoderPng } from '../../../../../tools/visuel-images.mjs';

const args = process.argv.slice(2);
const suites = new Map();
let maskPaire = null, diffI = null, diffPaire = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--mask') { maskPaire = args[++i].split('='); continue; }
  if (args[i] === '--diff') { diffI = Number(args[++i]); continue; }
  if (args[i] === '--diff-entre') { diffPaire = args[++i].split('-').map(Number); continue; }
  const [nom, chemin] = args[i].split('=');
  suites.set(nom, chemin);
}
if (!suites.size) { console.error('usage : node mesurer-suite.mjs NOM=DOSSIER [...]'); process.exit(2); }

const png = (largeur, hauteur, pixels) => {
  const ligne = 1 + largeur * 3, brut = Buffer.alloc(hauteur * ligne);
  for (let y = 0; y < hauteur; y++) {
    brut[y * ligne] = 0;
    for (let x = 0; x < largeur; x++) {
      const s = (y * largeur + x) * 3, d = y * ligne + 1 + x * 3;
      brut[d] = pixels[s]; brut[d + 1] = pixels[s + 1]; brut[d + 2] = pixels[s + 2];
    }
  }
  // CRC32 table
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let q = n; for (let k = 0; k < 8; k++) q = q & 1 ? 0xedb88320 ^ (q >>> 1) : q >>> 1; table[n] = q; }
  const crc = buf => { let q = 0xffffffff; for (const b of buf) q = table[(q ^ b) & 255] ^ (q >>> 8); return (q ^ 0xffffffff) >>> 0; };
  const chunk = (type, donnees) => {
    const t = Buffer.from(type, 'ascii'), zone = Buffer.concat([t, donnees]);
    const n = Buffer.alloc(4); n.writeUInt32BE(donnees.length);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(zone));
    return Buffer.concat([n, zone, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largeur, 0); ihdr.writeUInt32BE(hauteur, 4);
  ihdr[8] = 8; ihdr[9] = 2; // RGB 8 bits
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(brut, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
};

const charger = dossier => {
  const images = [];
  for (let i = 0; ; i++) {
    const fichier = join(dossier, String(i).padStart(4, '0') + '.png');
    if (!existsSync(fichier)) break;
    images.push(decoderPng(readFileSync(fichier)));
  }
  if (!images.length) throw new Error('Aucune capture dans ' + dossier);
  return images;
};
const chargees = new Map();
for (const [nom, dossier] of suites) chargees.set(nom, charger(dossier));

const luminance = (im, x, y) => { const i = (y * im.width + x) * im.canaux; return .2126 * im.pixels[i] + .7152 * im.pixels[i + 1] + .0722 * im.pixels[i + 2]; };

// Mask des houppiers : pixels où deux modes diffèrent (feuillages présents ou absents).
let mask = null;
if (maskPaire) {
  const [nomA, nomB] = maskPaire;
  const A = chargees.get(nomA), B = chargees.get(nomB);
  if (!A || !B) throw new Error('Suite de mask absente : ' + maskPaire.join(' '));
  mask = A.map((im, i) => {
    const autre = B[i], m = new Uint8Array(im.width * im.height);
    if (!autre) return m;
    for (let p = 0, q = 0; p < m.length; p++, q += im.canaux) {
      const d = Math.max(Math.abs(im.pixels[q] - autre.pixels[q]), Math.abs(im.pixels[q + 1] - autre.pixels[q + 1]), Math.abs(im.pixels[q + 2] - autre.pixels[q + 2]));
      m[p] = d > 10 ? 1 : 0;
    }
    return m;
  });
}

const mesureSuite = nom => {
  const images = chargees.get(nom), lignes = [];
  for (let i = 0; i < images.length; i++) {
    const im = images[i];
    let somme = 0, carre = 0, compte = 0;
    if (mask) {
      const m = mask[i] || new Uint8Array(im.width * im.height);
      for (let p = 0; p < m.length; p++) if (m[p]) { const l = luminance(im, p % im.width, (p / im.width) | 0); somme += l; carre += l * l; compte++; }
    }
    lignes.push({ image: i, pixelsCouronnes: compte,
      luminanceMoyenne: compte ? +(somme / compte).toFixed(2) : null,
      luminanceEcartsType: compte ? +Math.sqrt(Math.max(0, carre / compte - (somme / compte) ** 2)).toFixed(2) : null });
  }
  // Différence entre images successives, dans le mask puis sur l'image entière.
  const pas = [];
  for (let i = 1; i < images.length; i++) {
    const a = images[i - 1], b = images[i];
    let mSum = 0, mCount = 0, tSum = 0;
    for (let p = 0, q = 0; p < a.width * a.height; p++, q += a.canaux) {
      const d = (Math.abs(a.pixels[q] - b.pixels[q]) + Math.abs(a.pixels[q + 1] - b.pixels[q + 1]) + Math.abs(a.pixels[q + 2] - b.pixels[q + 2])) / 3;
      tSum += d;
      if (mask && (mask[i]?.[p] || mask[i - 1]?.[p])) { mSum += d; mCount++; }
    }
    pas.push({ entre: [i - 1, i], couronnes: mCount ? +(mSum / mCount).toFixed(2) : null, image: +(tSum / (a.width * a.height)).toFixed(2) });
  }
  return { nom, lignes, pas };
};

const resultat = { suites: [] };
for (const nom of suites.keys()) resultat.suites.push(mesureSuite(nom));

if (diffI !== null) {
  const [nom] = suites.keys();
  const images = chargees.get(nom), a = images[diffI - 1], b = images[diffI];
  const out = Buffer.alloc(a.width * a.height * 3);
  for (let p = 0, q = 0; p < out.length / 3; p++, q += a.canaux) {
    const d = Math.max(Math.abs(a.pixels[q] - b.pixels[q]), Math.abs(a.pixels[q + 1] - b.pixels[q + 1]), Math.abs(a.pixels[q + 2] - b.pixels[q + 2]));
    const v = Math.min(255, d * 8);
    out[p * 3] = v; out[p * 3 + 1] = v; out[p * 3 + 2] = v;
  }
  const fichier = join(suites.get(nom), 'diff-' + String(diffI).padStart(4, '0') + '.png');
  writeFileSync(fichier, png(a.width, a.height, out));
  resultat.diff = fichier;
}
if (diffPaire) {
  const [nom] = suites.keys();
  const images = chargees.get(nom), [i, j] = diffPaire, a = images[i], b = images[j];
  const out = Buffer.alloc(a.width * a.height * 3);
  for (let p = 0, q = 0; p < out.length / 3; p++, q += a.canaux) {
    const d = Math.max(Math.abs(a.pixels[q] - b.pixels[q]), Math.abs(a.pixels[q + 1] - b.pixels[q + 1]), Math.abs(a.pixels[q + 2] - b.pixels[q + 2]));
    const v = Math.min(255, d * 8);
    out[p * 3] = v; out[p * 3 + 1] = v; out[p * 3 + 2] = v;
  }
  const fichier = join(suites.get(nom), 'diff-' + i + '-' + j + '.png');
  writeFileSync(fichier, png(a.width, a.height, out));
  resultat.diff = fichier;
}
console.log(JSON.stringify(resultat, null, 1));