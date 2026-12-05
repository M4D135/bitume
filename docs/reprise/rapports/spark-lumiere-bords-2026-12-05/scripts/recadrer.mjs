// Recadre et agrandit une capture : node recadrer.mjs ENTREE.png SORTIE.png X Y LARGEUR HAUTEUR [FACTEUR]
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { decoderPng } from '../../../../../tools/visuel-images.mjs';

const [entree, sortie, xs, ys, ls, hs, fs] = process.argv.slice(2);
const x0 = Number(xs), y0 = Number(ys), w = Number(ls), h = Number(hs), k = Number(fs || 2);
const im = decoderPng(readFileSync(entree));
const W = w * k, H = h * k;
const out = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const sx = Math.min(im.width - 1, x0 + Math.floor(x / k)), sy = Math.min(im.height - 1, y0 + Math.floor(y / k));
  const q = (sy * im.width + sx) * im.canaux, d = (y * W + x) * 3;
  out[d] = im.pixels[q]; out[d + 1] = im.pixels[q + 1]; out[d + 2] = im.pixels[q + 2];
}
const table = new Int32Array(256);
for (let n = 0; n < 256; n++) { let q = n; for (let i = 0; i < 8; i++) q = q & 1 ? 0xedb88320 ^ (q >>> 1) : q >>> 1; table[n] = q; }
const crc = b => { let q = 0xffffffff; for (const x of b) q = table[(q ^ x) & 255] ^ (q >>> 8); return (q ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const z = Buffer.concat([Buffer.from(t), d]); const n = Buffer.alloc(4); n.writeUInt32BE(d.length); const c = Buffer.alloc(4); c.writeUInt32BE(crc(z)); return Buffer.concat([n, z, c]); };
const ligne = 1 + W * 3, brut = Buffer.alloc(H * ligne);
for (let y = 0; y < H; y++) out.copy(brut, y * ligne + 1, y * W * 3, (y + 1) * W * 3);
const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 2;
writeFileSync(sortie, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(brut, { level: 6 })), chunk('IEND', Buffer.alloc(0))]));
console.log(sortie, W + 'x' + H);