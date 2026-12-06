// Pose de David : géométrie exacte autour du troupeau #9 (1423.0, -2172.4), de la rive gauche
// de la branche B (s≈3500..3600) et du panneau 50 m de V10 (1383.3, 205.7, -2188.1).
// Sort : axes, pieds de jupe G, vers le panneau, pentes du versant, et poses candidates.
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
const largeurBord = 1.2;
function piedJupe(i, cote) {
  const bord = cote < 0 ? -1 : 1;
  const limite = cote < 0 ? lim.G[i] : lim.D[i];
  const ext = limite + 4;
  const tanDevers = Math.tan(c.devers[i]);
  const yBord = c.y[i] - bord * w * tanDevers;
  const fortExt = bord > 0 && Math.abs(c.devers[i]) > .12 && (-bord * tanDevers) > 0;
  let yHaut;
  if (fortExt) {
    const penteExt = -bord * tanDevers;
    yHaut = yBord - .015 + Math.min(.85, largeurBord * penteExt * .75)
      + Math.min(.55, .35 * penteExt * Math.min(2.2, Math.max(0, ext - w - 1.2)));
  } else yHaut = yBord - .02 * (ext - w - 1.2);
  const d = bord * (ext + 4);
  const a = c.cap[i];
  return [c.x[i] - Math.sin(a) * d, yHaut - 2.6, c.z[i] + Math.cos(a) * d];
}
const TROUPEAU = [1423.0, 188.6, -2172.4];
const PANNEAU = [1383.3, 205.7, -2188.1];
console.log('=== axe branche B et pied de jupe G, s=3440..3660 pas 10 ===');
for (let s = 3440; s <= 3660; s += 10) {
  const i = Math.round(s / c.pas) % c.n;
  const p = piedJupe(i, -1);
  const dTroupeau = Math.hypot(p[0] - TROUPEAU[0], p[2] - TROUPEAU[2]);
  const dPanneau = Math.hypot(p[0] - PANNEAU[0], p[2] - PANNEAU[2]);
  console.log(`s=${s} axe=(${c.x[i].toFixed(1)}, ${c.y[i].toFixed(1)}, ${c.z[i].toFixed(1)}) cap=${(c.cap[i] * 180 / Math.PI).toFixed(1)}° ` +
    `| pied G=(${p[0].toFixed(1)}, ${p[1].toFixed(1)}, ${p[2].toFixed(1)}) sol=${solRendu(p[0], p[2]).toFixed(1)} ` +
    `flot=${(p[1] - solRendu(p[0], p[2])).toFixed(1)} | d(troupeau)=${dTroupeau.toFixed(1)} d(panneau)=${dPanneau.toFixed(1)}`);
}
console.log('\n=== profil du versant : de l\'axe B vers le troupeau et au-delà (pas 5 m) ===');
// Direction du troupeau depuis l'axe B le plus proche (s=3534).
const i0 = Math.round(3534 / c.pas) % c.n;
const vx = TROUPEAU[0] - c.x[i0], vz = TROUPEAU[2] - c.z[i0];
const L = Math.hypot(vx, vz);
for (let t = -10; t <= 60; t += 5) {
  const x = c.x[i0] + vx * t / L, z = c.z[i0] + vz * t / L;
  console.log(`t=${t > 0 ? '+' : ''}${t} m depuis l'axe (cap ${(Math.atan2(vx, -vz) * 180 / Math.PI).toFixed(1)}°) : (${x.toFixed(1)}, ${z.toFixed(1)}) sol=${solRendu(x, z).toFixed(1)}`);
}
console.log('\n=== distances du troupeau et du panneau ===');
console.log('troupeau → panneau :', Math.hypot(TROUPEAU[0] - PANNEAU[0], TROUPEAU[2] - PANNEAU[2]).toFixed(1), 'm (dénivelé', (PANNEAU[1] - TROUPEAU[1]).toFixed(1), 'm)');
const animaux = B.animaux.creer(c, decor, { saison: 'ete', moment: 'nuit' });
for (const g of animaux.groupes) if (g.e.cle === 'bouquetin' && g.index === 9) {
  console.log('troupeau #9 : centre', g.hx.toFixed(1), g.hz.toFixed(1), 'sol', solRendu(g.hx, g.hz).toFixed(1), 'n=', g.n, 'rayon=', g.rayon ?? '?');
  if (g.animaux) for (const a of g.animaux.slice(0, 8))
    console.log('   membre :', JSON.stringify(a).slice(0, 160));
}