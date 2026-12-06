// Mission spark-dessous-v9-2026-12-06 : pourquoi la pose « vide-loin » ne change pas entre
// 0.2.447 et la branche courante alors que 22 soutènements sont en scène ? On projette le
// pied de chaque plage de soutènement du circuit du catalogue (même graine que les captures)
// dans le repère des caméras vide-loin et vide-pres, avec le champ vertical de 60° et le
// format 1240×800 du banc. Une plage hors cadre ou derrière la caméra explique l'absence
// de changement ; une plage dans le cadre mais sans pixel modifié serait un occlusion.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SRC = new URL('../../../../../src/', import.meta.url).pathname;
for (const f of ['circuit', 'rallye', 'couverts', 'route-des-cimes', 'marseille', 'larche-vinadio',
  'circuit-raccords', 'carene', 'botanique', 'ecologie', 'saisons', 'vegetation', 'bords', 'virages',
  'lieux', 'decor', 'obstacles', 'solides-physx'])
  require(SRC + f + '.js');
const B = globalThis.BITUME;
const { catalogueJeu, creerCircuitCatalogue } =
  await import('../../../../../tools/qualification/circuit-catalogue.mjs');

const def = catalogueJeu.find(c => c.id === 'route-des-cimes');
const c = creerCircuitCatalogue(B, def);
const decor = B.decor.construire(c, { qualite: 'high', vegetation: false, saison: 'ete', organique: true, arbres: 0, neigeVolume: false });
const lim = B.decor.limites(c);
const largeurBord = 1.2;
function piedJupe(i, cote) {
  const bord = cote < 0 ? -1 : 1;
  const limite = cote < 0 ? lim.G[i] : lim.D[i];
  const ext = limite + 4;
  const w = c.largeur / 2;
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

const CAMERAS = [
  { nom: 'vide-loin', pos: [1390, 216.5, -2262], cible: [1385, 240, -2324] },
  { nom: 'vide-pres', pos: [1385, 219.3, -2294], cible: [1385, 239, -2324] },
];
const LARG = 1240, HAUT = 800, TANV = Math.tan(30 * Math.PI / 180), TANH = TANV * LARG / HAUT;
function projette(cam, p) {
  const dx = cam.cible[0] - cam.pos[0], dy = cam.cible[1] - cam.pos[1], dz = cam.cible[2] - cam.pos[2];
  const yaw = Math.atan2(dx, -dz), pitch = Math.atan2(dy, Math.hypot(dx, dz));
  const f = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const r = [Math.cos(yaw), 0, Math.sin(yaw)];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const v = [p[0] - cam.pos[0], p[1] - cam.pos[1], p[2] - cam.pos[2]];
  const zc = v[0] * f[0] + v[1] * f[1] + v[2] * f[2];
  if (zc <= 0.5) return { dans: false, raison: 'derriere', xc: 0, yc: 0, zc };
  const xc = v[0] * r[0] + v[1] * r[1] + v[2] * r[2];
  const yc = v[0] * u[0] + v[1] * u[1] + v[2] * u[2];
  const nx = xc / zc / TANH, ny = yc / zc / TANV;
  if (Math.abs(nx) > 1 || Math.abs(ny) > 1) return { dans: false, raison: 'hors-cadre', xc, yc, zc,
    pixels: [Math.round((nx + 1) / 2 * LARG), Math.round((1 - ny) / 2 * HAUT)] };
  return { dans: true, raison: null, pixels: [Math.round((nx + 1) / 2 * LARG), Math.round((1 - ny) / 2 * HAUT)], zc };
}

const plages = [];
for (const n of decor.nappes) if (n.surfaceType === 'soutenement')
  for (const p of n.plagesSoutenement) plages.push(p);
plages.sort((a, b) => a.debut - b.debut);
console.log('plages du circuit du catalogue : ' + plages.length);
for (const p of plages) {
  const ligne = 'cote ' + (p.cote > 0 ? 'D' : 'G') + ' s=' + p.debut.toFixed(0) + '..' + p.fin.toFixed(0);
  const projections = CAMERAS.map(cam => {
    let dans = 0, exemple = null;
    for (let s = p.debut; s <= p.fin; s += c.pas) {
      const i = Math.round(s / c.pas) % c.n;
      const pr = projette(cam, piedJupe(i, p.cote));
      if (pr.dans) { dans++; if (!exemple) exemple = pr; }
    }
    return cam.nom + ' : ' + (dans ? 'DANS le cadre (' + dans + ' points, exemple ' + JSON.stringify(exemple.pixels) + ', distance ' + exemple.zc.toFixed(0) + ' m)' : 'hors cadre/derriere');
  });
  console.log(ligne + ' | ' + projections.join(' | '));
}