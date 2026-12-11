// Matériau exact des sommets des nappes d'accotement et de terrain de la Route-des-Cimes (mission sols
// FERRO 0.3.54, retour visuel cimes-strates du 11/12/2026) : pour Claude, la bande lisse d'accotement
// subsiste après l'extension de la bibliothèque de sols aux familles 8 (sol) et 9 (pierre). Ce script
// découpe les nappes du décor (src/decor.js,.stride 13 : [0..2] position, [3..5] normale, [6..8] non
// utilisés, [9] matériau, [10..12] couleur) et rapporte, nappe par nappe : surfaceType, vertexTint
// (le drapeau smoothTerrainTint du moteur WebGPU lit n.vertexTint === 'smooth' → iRotation.w = 34),
// le compte de sommets, les valeurs de matériau distinctes avec leur compte, les couleurs, et les
// sommets de la bande près de la pose cimes-strates (s = 2909, d = -6, circuit route-des-cimes, hiver).
// Usage : node extraire-matiere-accotement.mjs
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const req = createRequire(import.meta.url);
const ROOT = process.env.BITUME_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
for (const f of ['circuit', 'decor', 'carene']) req(path.join(ROOT, 'src', f + '.js'));
const B = globalThis.BITUME;

const c = B.circuit.creer(73, { theme: 'cimes', longueur: 9700, nom: 'route-des-cimes' });
const d = B.decor.construire(c, { saison: 'hiver' });
const ePose = B.circuit.echantillon(c, 2909);
const sa = Math.sin(ePose.cap), ca = Math.cos(ePose.cap);

// Sommets de la bande près de la pose : pour chaque décalage latéral d, le point monde (repère du
// pilote : monde = e + (-sin cap, cos cap)·d) et le sommet le plus proche de TOUTES les nappes.
const BAND = [];
for (const dd of [-4, -6, -8, -10, -12]) {
  const wx = ePose.x - sa * dd, wz = ePose.z + ca * dd;
  let best = null;
  for (const n of d.nappes) {
    const data = n.sommets, count = data.length / 13;
    for (let i = 0; i < count; i++) {
      const dx = data[i * 13] - wx, dz = data[i * 13 + 2] - wz;
      const q = dx * dx + dz * dz;
      if (!best || q < best.q) best = { q, n, i, m: data[i * 13 + 9], c: [data[i * 13 + 10], data[i * 13 + 11], data[i * 13 + 12]] };
    }
  }
  BAND.push({ d: dd, distance: +Math.sqrt(best.q).toFixed(2), nappe: best.n.surfaceType,
    vertexTint: best.n.vertexTint ?? null, materiau: best.m, couleur: best.c.map(v => +v.toFixed(3)) });
}
console.log(JSON.stringify({ bandePresPose: BAND }));

for (const n of d.nappes) {
  const st = n.surfaceType;
  if (st !== 'accotement' && st !== 'terrain' && st !== 'chaussee') continue;
  const data = n.sommets, count = data.length / 13;
  const mats = new Map();
  for (let i = 0; i < count; i++) {
    const m = data[i * 13 + 9];
    mats.set(m, (mats.get(m) || 0) + 1);
  }
  // Sommets de la bande près de la pose : projection monde → (s, d) approximatifs par distance au point.
  let dans = 0, matBande = new Map();
  for (let i = 0; i < count; i++) {
    const x = data[i * 13], y = data[i * 13 + 1], z = data[i * 13 + 2];
    const dx = x - ePose.x, dz = z - ePose.z;
    const along = dx * ca + dz * sa, lat = Math.abs(-dx * sa + dz * ca);
    if (Math.abs(along) < 25 && lat < 14 && Math.abs(y - ePose.y) < 3) {
      dans++;
      const m = data[i * 13 + 9];
      matBande.set(m, (matBande.get(m) || 0) + 1);
    }
  }
  const couleurs = new Set();
  for (let i = 0; i < Math.min(count, 400); i++)
    couleurs.add([data[i * 13 + 10].toFixed(3), data[i * 13 + 11].toFixed(3), data[i * 13 + 12].toFixed(3)].join(','));
  console.log(JSON.stringify({
    nappe: n.nom || st, surfaceType: st, vertexTint: n.vertexTint ?? null,
    sommets: count,
    materiaux: [...mats.entries()].map(([m, k]) => [m, k]),
    couleursEchantillon: [...couleurs].slice(0, 6),
    presPose: { dans: dans, materiaux: [...matBande.entries()].map(([m, k]) => [m, k]) }
  }));
}