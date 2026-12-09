// Lot T4 + rideau vert aplati (9 décembre 2026) : compare deux dossiers de captures à poses
// identiques. Pour chaque image : luminance moyenne de toute la toile (dérive globale),
// écart de triangles et d'appels de dessin relevés dans les rapports, différence locale.
// Usage : node comparer-images.mjs DOSSIER_AVANT DOSSIER_APRES [image.png ...]
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {decoderPng} from '../../../../../tools/visuel-images.mjs';

const [avant, apres, ...fichiers] = process.argv.slice(2);
if (!avant || !apres) throw Error('Usage : node comparer-images.mjs DOSSIER_AVANT DOSSIER_APRES [image.png ...]');
const ra = JSON.parse(readFileSync(resolve(avant, 'rapport.json'), 'utf8'));
const rb = JSON.parse(readFileSync(resolve(apres, 'rapport.json'), 'utf8'));
const noms = fichiers.length ? fichiers : ra.images.map(im => im.fichier);
const resultat = [];
for (const nom of noms) {
  const ia = ra.images.find(im => im.fichier === nom), ib = rb.images.find(im => im.fichier === nom);
  if (!ia || !ib) throw Error('Image absente d’un rapport : ' + nom);
  const A = decoderPng(readFileSync(resolve(avant, nom))), B = decoderPng(readFileSync(resolve(apres, nom)));
  assertSame(A, B, nom);
  const n = A.pixels.length / A.canaux;
  let lumA = 0, lumB = 0, rougeA = 0, rougeB = 0, diffMoy = 0, pxChg = 0, pxHuit = 0, maxCanal = 0;
  for (let p = 0; p < A.pixels.length; p += A.canaux) {
    const la = .2126 * A.pixels[p] + .7152 * A.pixels[p + 1] + .0722 * A.pixels[p + 2];
    const lb = .2126 * B.pixels[p] + .7152 * B.pixels[p + 1] + .0722 * B.pixels[p + 2];
    lumA += la / 255; lumB += lb / 255;
    rougeA += A.pixels[p] / 255; rougeB += B.pixels[p] / 255;
    const d = Math.max(Math.abs(A.pixels[p] - B.pixels[p]), Math.abs(A.pixels[p + 1] - B.pixels[p + 1]), Math.abs(A.pixels[p + 2] - B.pixels[p + 2]));
    diffMoy += d;
    if (d > maxCanal) maxCanal = d;
    if (d > 0) pxChg++;
    if (d > 8) pxHuit++;
  }
  resultat.push({fichier: nom,
    luminanceMoyenne: {avant: +(lumA / n).toFixed(4), apres: +(lumB / n).toFixed(4), ecart: +((lumB - lumA) / n).toFixed(4)},
    canalRougeMoyen: {avant: +(rougeA / n).toFixed(4), apres: +(rougeB / n).toFixed(4)},
    difference: {moyenne0a255: +(diffMoy / n).toFixed(3), fractionPixelsChangés: +(pxChg / n).toFixed(4), fractionPixelsChangés8: +(pxHuit / n).toFixed(4), canalMaximum: maxCanal},
    triangles: {avant: ia.observation.triangles, apres: ib.observation.triangles, ecart: ib.observation.triangles - ia.observation.triangles},
    appels: {avant: ia.observation.appels, apres: ib.observation.appels, ecart: ib.observation.appels - ia.observation.appels},
    imposteurs: {avant: ia.observation.octa?.arbres ?? null, apres: ib.observation.octa?.arbres ?? null},
    luminancePreuve: {avant: ia.preuvePixels?.luminance ?? null, apres: ib.preuvePixels?.luminance ?? null}});
}
function assertSame(A, B, nom) {
  if (A.width !== B.width || A.height !== B.height || A.canaux !== B.canaux)
    throw Error('Dimensions différentes pour ' + nom);
}
const resume = {
  images: resultat.length,
  deriveLuminanceMax: Math.max(...resultat.map(r => Math.abs(r.luminanceMoyenne.ecart))),
  trianglesModifies: resultat.filter(r => r.triangles.ecart !== 0).length,
  appelsModifies: resultat.filter(r => r.appels.ecart !== 0).length,
};
console.log(JSON.stringify({resume, resultat}, null, 2));