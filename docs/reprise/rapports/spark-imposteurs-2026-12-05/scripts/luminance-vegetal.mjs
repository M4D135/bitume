// Spark 2026-12-05, imposteurs : luminance moyenne dans un masque « végétation » partagé.
// node luminance-vegetal.mjs A.png B.png
// Le masque = pixels où l'image A ou B est vert-dominante (g > r+6 et g > b+6).
// Donne la luminance moyenne et l'écart-type de chaque image dans ce masque, et le rapport.
import { readFileSync } from 'node:fs';
import { decoderPng } from '../../../../../tools/visuel-images.mjs';

const [fa, fb] = process.argv.slice(2);
if (!fa || !fb) { console.error('usage : node luminance-vegetal.mjs A.png B.png'); process.exit(2); }
const a = decoderPng(readFileSync(fa)), b = decoderPng(readFileSync(fb));
const W = a.width, H = a.height;
const estVert = (im, p) => { const i = p * im.canaux; return im.pixels[i + 1] > im.pixels[i] + 6 && im.pixels[i + 1] > im.pixels[i + 2] + 6; };
const lum = (im, p) => { const i = p * im.canaux; return .2126 * im.pixels[i] + .7152 * im.pixels[i + 1] + .0722 * im.pixels[i + 2]; };
let n = 0, sa = 0, sb = 0, qa = 0, qb = 0;
for (let p = 0; p < W * H; p++) {
  if (!estVert(a, p) && !estVert(b, p)) continue;
  const la = lum(a, p), lb = lum(b, p);
  n++; sa += la; sb += lb; qa += la * la; qb += lb * lb;
}
if (!n) { console.log(JSON.stringify({ masqueVide: true })); process.exit(0); }
const moy = s => s / n, ec = (s, m) => Math.sqrt(Math.max(0, s / n - m * m));
const ma = moy(sa), mb = moy(sb);
console.log(JSON.stringify({ fichierA: fa.split('/').pop(), fichierB: fb.split('/').pop(), pixelsMasque: n,
  luminanceA: +ma.toFixed(2), luminanceB: +mb.toFixed(2), ecartA: +ec(qa, ma).toFixed(2), ecartB: +ec(qb, mb).toFixed(2),
  ecartAB: +(ma - mb).toFixed(2), rapportAB: +(ma / mb).toFixed(4) }));