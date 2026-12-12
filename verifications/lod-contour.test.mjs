// Contour constant des arbres (David, 12/12/2026) : « les contours doivent être définis même au plus loin, c'est la
// densité intérieure qui augmente en avançant ». Chaque modèle réduit d'un arbre est comparé à son modèle proche par
// silhouettes projetées (16 vues, raster 128²) puis enveloppes floutées (fermeture morphologique de 1 et 3 pixels,
// l'échelle d'un pixel à mi-distance et au loin). Le proche ne doit presque jamais sortir de l'enveloppe lointaine,
// et les deux enveloppes doivent se recouvrir : seule la densité intérieure change entre les paliers.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const formes = new Map();
globalThis.FRender = { forme: (n, t) => formes.set(n, t), shared: {} };
require('../src/botanique.js'); require('../src/bosquets.js'); require('../src/forets.js');
require('../src/vegetation.js'); require('../src/ovale-forges-decor.js');
const A = globalThis.BITUME.botanique;
const N = 128;
const vues = [];
for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; vues.push([Math.cos(a), .12, Math.sin(a)]); }
for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4; vues.push([Math.cos(a), .8, Math.sin(a)]); }
function raster(tris, dir) {
  const l = Math.hypot(...dir), f = dir.map(x => x / l);
  let r = Math.abs(f[1]) > .9 ? [1, 0, 0] : [f[2], 0, -f[0]]; const rl = Math.hypot(...r); r = r.map(x => x / rl);
  const u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
  const g = new Uint8Array(N * N);
  const P = p => [((p[0] * r[0] + p[1] * r[1] + p[2] * r[2]) / 1.8 + .5) * N, ((p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) / 1.8 + .5) * N];
  const e = (p, q, x, y) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
  for (const t of tris) {
    const a = P(t[0]), b = P(t[1]), c = P(t[2]), aire = e(a, b, c[0], c[1]);
    if (Math.abs(aire) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(N - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(N - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + .5, py = y + .5;
      if (e(b, c, px, py) / aire >= 0 && e(c, a, px, py) / aire >= 0 && e(a, b, px, py) / aire >= 0) g[y * N + x] = 1;
    }
  }
  return g;
}
function morpho(g, k, dilater) {
  const o = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = dilater ? 0 : 1;
    for (let j = -k; j <= k && v === (dilater ? 0 : 1); j++) for (let i = -k; i <= k; i++) {
      const X = x + i, Y = y + j, s = X >= 0 && Y >= 0 && X < N && Y < N && g[Y * N + X];
      if (dilater ? s : !s) { v = dilater ? 1 : 0; break; }
    }
    o[y * N + x] = v;
  }
  return o;
}
const enveloppe = (g, k) => morpho(morpho(g, k, true), k, false);
// loin : modèle réduit ; proche : modèle de référence. Rend l'IoU moyen des enveloppes, la part de l'enveloppe proche
// hors de l'enveloppe lointaine (« ajouts sur le contour ») et le rapport des couvertures brutes.
export function comparer(loin, proche, k) {
  let iou = 0, hors = 0, cl = 0, cp = 0;
  for (const d of vues) {
    const a = raster(loin, d), b = raster(proche, d), ea = enveloppe(a, k), eb = enveloppe(b, k);
    let i = 0, u = 0, o = 0, nb = 0;
    for (let q = 0; q < N * N; q++) { i += ea[q] & eb[q]; u += ea[q] | eb[q]; if (eb[q] && !ea[q]) o++; nb += eb[q]; cl += a[q]; cp += b[q]; }
    iou += i / u; hors += o / Math.max(1, nb);
  }
  return { iou: iou / vues.length, hors: hors / vues.length, couverture: cl / cp };
}
const ESSENCES_FORET = { feuillu: 'feuillu', pin: 'pin', sapin: 'conifere', bouleau: 'bouleau' };
const cas = [];
for (let v = 0; v < A.VARIANTES; v++) {
  for (const e of A.ESSENCES) for (const q of ['medium', 'high']) {
    const tout = l => A.forme(e, l, q, 'toutes', v).concat(A.forme(e, l, q, 'bois', v));
    cas.push({ nom: `décor ${e} ${q} v${v}`, loin: tout(true), proche: tout(false) });
  }
  for (const e of A.ESSENCES) cas.push({ nom: `bosquet ${e} v${v}`,
    loin: A.formeMassif(e, true, v, 'toutes').concat(A.formeMassif(e, true, v, 'bois')),
    proche: A.formeMassif(e, false, v, 'toutes').concat(A.formeMassif(e, false, v, 'bois')) });
  for (const [t, e] of Object.entries(ESSENCES_FORET)) {
    const proche = A.forme(e, false, 'medium', 'toutes', v).concat(A.forme(e, false, 'medium', 'bois', v));
    const f = n => formes.get(`futaie-${t}-${v}-${n}`);
    cas.push({ nom: `forêt ${t} lisière v${v}`, loin: f('lisiere').concat(f('lisiere-bois')), proche });
    cas.push({ nom: `forêt ${t} horizon v${v}`, loin: f('loin').concat(f('loin-bois')), proche: f('lisiere').concat(f('lisiere-bois')), horizon: true });
  }
}
// Sous-bois et palmiers : même règle (12/12/2026), le lointain garde les éléments qui portent la silhouette.
const V = globalThis.BITUME.vegetation;
for (const [n, iou3, hors3] of [['alizes-arbuste', .92, .07], ['alizes-palmes', .80, .10]])
  cas.push({ nom: n, loin: formes.get(n + '-loin'), proche: formes.get(n), seuil: { iou3, hors3 } });
cas.push({ nom: 'fleurs-val', loin: V.forme('fleurs-val-loin'), proche: V.forme('fleurs-val'), seuil: { iou3: .65, hors3: .22 } });
const lignes = [];
for (const c of cas) {
  const fin = comparer(c.loin, c.proche, 1), flou = comparer(c.loin, c.proche, 3);
  lignes.push({ nom: c.nom, iou1: +fin.iou.toFixed(3), iou3: +flou.iou.toFixed(3), hors3: +flou.hors.toFixed(3), couverture: +fin.couverture.toFixed(2), horizon: !!c.horizon, seuil: c.seuil });
}
console.table(lignes.map(({ seuil, ...l }) => l));
// Seuils mesurés le 12/12/2026 (avant → après le contour constant, pire cas) : paliers 0,584 → 0,711 d'enveloppe et
// 18,7 % → 17 % de débordement ; horizon (17 bouquets, relayé tôt par l'imposteur) 0,447 → 0,552 et 51 % → 37 %.
const seuils = { palier: { iou3: .70, hors3: .18 }, horizon: { iou3: .54, hors3: .38 } };
for (const l of lignes) {
  const s = l.seuil || (l.horizon ? seuils.horizon : seuils.palier);
  assert(l.iou3 >= s.iou3, `${l.nom} : enveloppe ${l.iou3} < ${s.iou3}`);
  assert(l.hors3 <= s.hors3, `${l.nom} : le proche déborde de ${l.hors3} > ${s.hors3}`);
}
