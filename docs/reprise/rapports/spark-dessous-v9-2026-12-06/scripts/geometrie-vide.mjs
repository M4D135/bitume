// Géométrie de la plage VIDE hors-lacets (rive G, s≈4108..4270) : axe, pieds de jupe,
// terrain sous le pied, direction de la pente, pour poser la caméra « avant/après ».
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SRC = new URL('../../../../../src/', import.meta.url).pathname;
for (const f of ['circuit', 'rallye', 'couverts', 'route-des-cimes', 'carene', 'botanique', 'ecologie',
  'saisons', 'vegetation', 'bords', 'virages', 'lieux', 'decor', 'solides-physx', 'obstacles', 'ambiance', 'animaux'])
  require(SRC + f + '.js');
const B = globalThis.BITUME;
const c = B.routeDesCimes.creer();
B.circuit.adoucirRelief(c);
B.circuit.poserSauts(c, { nombre: 1, penteMax: .1 });
B.bords.limites(c, B.bords.planifier(c));
B.rallye.installer(c);
const decor = B.decor.construire(c, { qualite: 'high', vegetation: false, saison: 'ete', organique: true, arbres: 0, neigeVolume: false });
const lim = B.decor.limites(c);
const solRendu = (x, z) => decor.sol(x, z, true);
const w = c.largeur / 2;
function piedJupe(i, cote) {
  const bord = cote < 0 ? -1 : 1;
  const limite = cote < 0 ? lim.G[i] : lim.D[i];
  const ext = limite + 4;
  const tanDevers = Math.tan(c.devers[i]);
  const yBord = c.y[i] - bord * w * tanDevers;
  const yHaut = yBord - .02 * (ext - w - 1.2);
  const d = bord * (ext + 4);
  const a = c.cap[i];
  return [c.x[i] - Math.sin(a) * d, yHaut - 2.6, c.z[i] + Math.cos(a) * d];
}
for (let s = 4100; s <= 4280; s += 20) {
  const i = Math.round(s / c.pas) % c.n;
  const p = piedJupe(i, -1);
  const sol = solRendu(p[0], p[2]);
  // Direction « vers l'extérieur » (gauche) et profil du terrain en dessous.
  const a = c.cap[i];
  const ox = -Math.sin(a), oz = Math.cos(a); // cote G : bord = -1 → d négatif → outward = -(−sin, cos)… pied = axe + d·(−sin, cos), d<0 → outward du pied = (−sin, cos)·signe(d)… calculons numériquement :
  const prof = [];
  for (let t = 0; t <= 50; t += 10) {
    const x = p[0] + ox * t * -1, z = p[2] + oz * t * -1; // essais des deux sens
    prof.push(`t+${t}:(${x.toFixed(0)},${z.toFixed(0)})=${solRendu(x, z).toFixed(1)}`);
    const x2 = p[0] - ox * t, z2 = p[2] - oz * t;
    prof.push(`t-${t}:(${x2.toFixed(0)},${z2.toFixed(0)})=${solRendu(x2, z2).toFixed(1)}`);
  }
  console.log(`s=${s} axe=(${c.x[i].toFixed(1)}, ${c.y[i].toFixed(1)}, ${c.z[i].toFixed(1)}) cap=${(a * 180 / Math.PI).toFixed(1)}° limite G=${lim.G[i].toFixed(1)} | pied G=(${p[0].toFixed(1)}, ${p[1].toFixed(1)}, ${p[2].toFixed(1)}) sol=${sol.toFixed(1)} flot=${(p[1] - sol).toFixed(1)}`);
  console.log('   ' + prof.join(' '));
}
