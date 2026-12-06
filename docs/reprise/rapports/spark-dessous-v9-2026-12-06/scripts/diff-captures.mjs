// Mission spark-dessous-v9-2026-12-06, étape 5 : comparer chaque paire avant (0.2.447) /
// après (branche courante) pixel à pixel. Le décodeur PNG est celui des outils de
// qualification (tools/visuel-images.mjs). Pour chaque paire : nombre de pixels modifiés
// (somme des écarts RGB > 12), boîte englobante et centroïde des pixels modifiés, et
// empreinte sha256 des deux images. Écrit diffs-captures.json à côté du script.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { decoderPng } from '../../../../../tools/visuel-images.mjs';

const PREUVES = resolve(new URL('..', import.meta.url).pathname, 'preuves');
const PAIRES = [
  ['route-des-cimes', 'david-c3', 'captures-avant-rdc/0000.png', 'captures-apres-rdc/0000.png'],
  ['route-des-cimes', 'vide-loin', 'captures-avant-rdc/0001.png', 'captures-apres-rdc/0001.png'],
  ['route-des-cimes', 'vide-pres', 'captures-avant-rdc/0002.png', 'captures-apres-rdc/0002.png'],
  ['marseille', 'cote-g-2084', 'captures-avant-marseille/0000.png', 'captures-apres-marseille/0000.png'],
  ['marseille', 'cote-d-4430', 'captures-avant-marseille/0001.png', 'captures-apres-marseille/0001.png'],
  ['ovale-des-forges', 'cote-d-360', 'captures-avant-ovale/0000.png', 'captures-apres-ovale/0000.png'],
  ['ovale-des-forges', 'cote-d-620', 'captures-avant-ovale/0001.png', 'captures-apres-ovale/0001.png'],
];

const comparer = (a, b) => {
  const ia = decoderPng(readFileSync(a)), ib = decoderPng(readFileSync(b));
  if (ia.width !== ib.width || ia.height !== ib.height) throw new Error('tailles différentes : ' + a);
  const ca = ia.canaux, n = ia.width * ia.height;
  let modifies = 0, minX = ia.width, maxX = -1, minY = ia.height, maxY = -1, sommeX = 0, sommeY = 0;
  for (let k = 0; k < n; k++) {
    const p = k * ca;
    const e = Math.abs(ia.pixels[p] - ib.pixels[p]) + Math.abs(ia.pixels[p + 1] - ib.pixels[p + 1])
      + Math.abs(ia.pixels[p + 2] - ib.pixels[p + 2]);
    if (e > 12) {
      modifies++;
      const x = k % ia.width, y = (k - x) / ia.width;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      sommeX += x; sommeY += y;
    }
  }
  return {
    pixelsModifies: modifies, fraction: +(modifies / n).toFixed(4),
    boite: modifies ? [minX, minY, maxX - minX + 1, maxY - minY + 1] : null,
    centroide: modifies ? [Math.round(sommeX / modifies), Math.round(sommeY / modifies)] : null,
    empreinteAvant: createHash('sha256').update(readFileSync(a)).digest('hex').slice(0, 16),
    empreinteApres: createHash('sha256').update(readFileSync(b)).digest('hex').slice(0, 16),
  };
};

const rapport = { seuil: 12, paires: [] };
for (const [circuit, nom, avant, apres] of PAIRES) {
  const d = comparer(resolve(PREUVES, avant), resolve(PREUVES, apres));
  rapport.paires.push({ circuit, nom, avant, apres, ...d });
  console.log(circuit + ' ' + nom + ' : ' + d.pixelsModifies + ' pixels modifiés ('
    + (100 * d.fraction).toFixed(2) + ' %), boîte ' + JSON.stringify(d.boite)
    + ', centroïde ' + JSON.stringify(d.centroide));
}
writeFileSync(resolve(new URL('..', import.meta.url).pathname, 'diffs-captures.json'),
  JSON.stringify(rapport, null, 2) + '\n');
console.log('écrit diffs-captures.json');