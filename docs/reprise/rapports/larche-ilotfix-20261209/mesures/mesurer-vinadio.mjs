// Mesure indépendante de la place de Vinadio : sols médians des bâti (solCm) et
// sommets des dalles (yCm) contre le terrain réellement joué.
import { createRequire } from 'node:module';

const racine = process.argv[2] || '/home/m4d135/work/bitume-agents/larche-ilotfix';
const require = createRequire(racine + '/src/');
globalThis.FRender = { forme() {} };
for (const f of ['circuit', 'couverts', 'larche-vinadio-data', 'larche-vinadio', 'larche-vinadio-decor', 'decor', 'vinadio-place-data'])
  require(racine + '/src/' + f + '.js');
delete globalThis.FRender;
const B = globalThis.BITUME;
const sol = B.larcheDecor.terrain(B.larche.creer(210)).sol;
const V = B.vinadioPlaceData;

let ecartBatimentMax = 0, nBatiments = 0;
for (const b of V.batiments) {
  const e = Math.abs(sol(b.x, b.z) - b.solCm[1] / 100);
  if (e > ecartBatimentMax) ecartBatimentMax = e;
  nBatiments++;
}
let ecartDalleMax = 0, nSommets = 0;
for (const dalle of [V.place, ...(V.parkings || [])]) {
  if (!dalle || !dalle.yCm) continue;
  for (let i = 0; i < dalle.cm.length; i += 7) {
    const e = Math.abs(sol(dalle.x + dalle.cm[i][0], dalle.z + dalle.cm[i][1]) - dalle.yCm[i] / 100);
    if (e > ecartDalleMax) ecartDalleMax = e;
    nSommets++;
  }
}
const sortie = { batiments: nBatiments, ecartMedianMax: +ecartBatimentMax.toFixed(3), seuil: 0.5, dallesSommets: nSommets, ecartDalleMax: +ecartDalleMax.toFixed(3), seuilDalles: 0.3 };
console.log(JSON.stringify(sortie, null, 1));
console.error(`Vinadio : bâti max ${sortie.ecartMedianMax} m (garde 0,5) ; dalles max ${sortie.ecartDalleMax} m (garde 0,3)`);