// Spark 2026-12-05, imposteurs : comparaison de deux captures (statistiques).
// node diff-png.mjs A.png B.png [--detail]
// Donne : différence de pixels (max canal, >2), luminance, et énergie de gradient local (détail fin)
// sur l'image entière et dans les zones « végétation » (vert dominant).
import { readFileSync } from 'node:fs';
import { decoderPng } from '../../../../../tools/visuel-images.mjs';

const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const detail = args.includes('--detail') || process.argv.includes('--detail');
const [fa, fb] = args;
if (!fa || !fb) { console.error('usage : node diff-png.mjs A.png B.png [--detail]'); process.exit(2); }
const a = decoderPng(readFileSync(fa)), b = decoderPng(readFileSync(fb));
const W = a.width, H = a.height;
const lum = (im, x, y) => { const i = (y * im.width + x) * im.canaux; return .2126 * im.pixels[i] + .7152 * im.pixels[i + 1] + .0722 * im.pixels[i + 2]; };
function gradient(im, masque) {
  let s = 0, n = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (masque && !masque[y * W + x]) continue;
    s += Math.abs(lum(im, x + 1, y) - lum(im, x - 1, y)) + Math.abs(lum(im, x, y + 1) - lum(im, x, y - 1)); n++;
  }
  return n ? +(s / n).toFixed(2) : 0;
}
const vegetal = im => (y, x) => { const i = (y * im.width + x) * im.canaux; return im.pixels[i + 1] > im.pixels[i] + 6 && im.pixels[i + 1] > im.pixels[i + 2] + 6; };
let n = 0, sum = 0, mx = 0, lumA = 0, lumB = 0;
for (let p = 0, q = 0; p < W * H; p++, q += a.canaux) {
  const d = Math.max(Math.abs(a.pixels[q] - b.pixels[q]), Math.abs(a.pixels[q + 1] - b.pixels[q + 1]), Math.abs(a.pixels[q + 2] - b.pixels[q + 2]));
  if (d > 2) n++; sum += d; if (d > mx) mx = d;
  lumA += .2126 * a.pixels[q] + .7152 * a.pixels[q + 1] + .0722 * a.pixels[q + 2];
  lumB += .2126 * b.pixels[q] + .7152 * b.pixels[q + 1] + .0722 * b.pixels[q + 2];
}
const va = vegetal(a), vb = vegetal(b);
const maskVeg = new Uint8Array(W * H);
let pxVeg = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = va(y, x) || vb(y, x); if (v) { maskVeg[y * W + x] = 1; pxVeg++; } }
const res = { fichierA: fa.split('/').pop(), fichierB: fb.split('/').pop(), largeur: W, hauteur: H,
  pxDiffSup2: n, partDiffSup2: +(n / (W * H)).toFixed(4), diffMoyenne: +(sum / (W * H)).toFixed(2), diffMax: mx,
  luminanceA: +(lumA / (W * H)).toFixed(1), luminanceB: +(lumB / (W * H)).toFixed(1), pixelsVegétation: pxVeg };
if (process.argv.includes('--detail')) {
  res.detailA = { entier: gradient(a, null), vegetation: gradient(a, maskVeg) };
  res.detailB = { entier: gradient(b, null), vegetation: gradient(b, maskVeg) };
}
console.log(JSON.stringify(res, null, 1));