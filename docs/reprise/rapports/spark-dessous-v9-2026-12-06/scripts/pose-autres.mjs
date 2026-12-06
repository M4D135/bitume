// Mission spark-dessous-v9-2026-12-06, étape 5 : poses de capture pour marseille et
// ovale-des-forges (les deux plages de soutènement les plus hautes de chaque circuit),
// plus le sous-ensemble route-des-cimes (david-c3, vide-loin, vide-pres) pour comparer
// 0.2.447 (avant) et la branche courante (après).
//
//   node pose-autres.mjs
//
// Écrit pose-marseille.json, pose-ovale.json et pose-route-des-cimes.json à côté du script.
// La caméra est placée hors de la chaussée, à l'extérieur du pied de jupe (direction
// outward = sign(d)·(−sin cap, cos cap)), au-dessus du sol, et regarde le haut du mur.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const SRC = new URL('../../../../../src/', import.meta.url).pathname;
for (const f of ['circuit', 'rallye', 'couverts', 'route-des-cimes', 'marseille', 'larche-vinadio',
  'circuit-raccords', 'carene', 'botanique', 'ecologie', 'saisons', 'vegetation', 'bords', 'virages',
  'lieux', 'decor', 'obstacles', 'solides-physx'])
  require(SRC + f + '.js');
const B = globalThis.BITUME;
const { catalogueJeu } = await import('../../../../../tools/qualification/circuit-catalogue.mjs');

const largeurBord = 1.2;
function piedJupe(c, lim, i, cote) {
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
    const dBordBank = Math.min(.85, largeurBord * penteExt * .75);
    const dHerbeBank = Math.min(.55, .35 * penteExt * Math.min(2.2, Math.max(0, ext - w - 1.2)));
    yHaut = yBord - .015 + dBordBank + dHerbeBank;
  } else yHaut = yBord - .02 * (ext - w - 1.2);
  const d = bord * (ext + 4);
  const a = c.cap[i];
  return { pied: [c.x[i] - Math.sin(a) * d, yHaut - 2.6, c.z[i] + Math.cos(a) * d],
    outward: [bord * -Math.sin(a), 0, bord * Math.cos(a)] };
}

const { creerCircuitCatalogue } = await import('../../../../../tools/qualification/circuit-catalogue.mjs');
function construire(circuitId) {
  const def = catalogueJeu.find(c => c.id === circuitId);
  if (!def) throw new Error(circuitId + ' absent du catalogue');
  const c = creerCircuitCatalogue(B, def);
  const decor = B.decor.construire(c, { qualite: 'high', vegetation: false, saison: 'ete', organique: true, arbres: 0, neigeVolume: false });
  const lim = B.decor.limites(c);
  return { c, decor, lim };
}

function pose(circuitId, nom, sVoulu, cote, distance, hauteur) {
  const { c, lim } = construire(circuitId);
  const i = ((Math.round(sVoulu / c.pas) % c.n) + c.n) % c.n;
  const { pied, outward } = piedJupe(c, lim, i, cote);
  const pos = [pied[0] + outward[0] * distance, pied[1] + hauteur, pied[2] + outward[2] * distance];
  const cible = [pied[0], pied[1] + 1.5, pied[2]];
  console.log(circuitId + ' ' + nom + ' : s=' + (i * c.pas).toFixed(0) + ' cote=' + (cote > 0 ? 'D' : 'G')
    + ' pied=[' + pied.map(v => v.toFixed(1)) + '] pos=[' + pos.map(v => v.toFixed(1)) + ']');
  return { nom, pos: pos.map(v => +v.toFixed(1)), cible: cible.map(v => +v.toFixed(1)), fov: 60 };
}

const OUT = new URL('..', import.meta.url).pathname;
const marseille = [
  pose('marseille', 'marseille-cote-g-2084', 2084, -1, 40, 18),
  pose('marseille', 'marseille-cote-d-4430', 4430, 1, 45, 20),
];
const ovale = [
  pose('ovale-des-forges', 'ovale-cote-d-360', 360, 1, 55, 20),
  pose('ovale-des-forges', 'ovale-cote-d-620', 620, 1, 55, 20),
];
writeFileSync(OUT + 'pose-marseille.json', JSON.stringify(marseille, null, 2) + '\n');
writeFileSync(OUT + 'pose-ovale.json', JSON.stringify(ovale, null, 2) + '\n');
// Sous-ensemble route-des-cimes : david-c3 (le point de David, les soutènements des Lacets sont
// inchangés entre 0.2.447 et la branche courante : les images doivent être identiques) et les
// deux poses du vide hors-Lacets G 4108..4270 (avant : pas de mur ; après : mur).
const david = JSON.parse(readFileSync(OUT + 'pose-david.json', 'utf8'));
const sousEnsemble = david.filter(p => ['david-c3', 'vide-loin', 'vide-pres'].includes(p.nom));
writeFileSync(OUT + 'pose-route-des-cimes.json', JSON.stringify(sousEnsemble, null, 2) + '\n');
console.log('écrit pose-marseille.json, pose-ovale.json, pose-route-des-cimes.json');