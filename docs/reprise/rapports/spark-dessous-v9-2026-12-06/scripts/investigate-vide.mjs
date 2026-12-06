// Mission spark-dessous-v9-2026-12-06, étape 4 : pour chaque plage VIDE relevée par scan-jupes
// (tous circuits), deciding s'il peut être proprement fermé par un soutènement ou s'il doit
// rester ouvert (eau dessous, falaise, chemin, voie basse).
//
//   node investigate-vide.mjs
//
// Pour le pied de jupe du milieu de chaque plage : profil du terrain rendu vers l'extérieur
// (0..60 m), nappe d'eau la plus proche (bornes plan), niveau d'eau, chemin (rallye) dessous.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const SRC = new URL('../../../../../src/', import.meta.url).pathname;
for (const f of ['circuit', 'rallye', 'couverts', 'route-des-cimes', 'marseille', 'larche-vinadio',
  'circuit-raccords', 'carene', 'botanique', 'ecologie', 'saisons', 'vegetation', 'bords', 'virages',
  'lieux', 'decor', 'obstacles', 'solides-physx'])
  require(SRC + f + '.js');
const B = globalThis.BITUME;
const { catalogueJeu, creerCircuitCatalogue } =
  await import('../../../../../tools/qualification/circuit-catalogue.mjs');

const scan = JSON.parse(readFileSync(new URL('../scan-jupes.json', import.meta.url), 'utf8'));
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
    yHaut = yBord - .015 + Math.min(.85, largeurBord * penteExt * .75)
      + Math.min(.55, .35 * penteExt * Math.min(2.2, Math.max(0, ext - w - 1.2)));
  } else yHaut = yBord - .02 * (ext - w - 1.2);
  const d = bord * (ext + 4);
  const a = c.cap[i];
  return { p: [c.x[i] - Math.sin(a) * d, yHaut - 2.6, c.z[i] + Math.cos(a) * d], a, ext };
}

// Bornes planaires des nappes d'eau du décor.
function eauxDe(decor) {
  const eaux = [];
  for (const n of decor.nappes) {
    if (n.surfaceType !== 'eau') continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, yMax = -Infinity;
    const s = n.sommets;
    for (let k = 0; k + 2 < s.length; k += 13) {
      x0 = Math.min(x0, s[k]); x1 = Math.max(x1, s[k]);
      z0 = Math.min(z0, s[k + 2]); z1 = Math.max(z1, s[k + 2]);
      yMax = Math.max(yMax, s[k + 1]);
    }
    eaux.push({ x0, x1, z0, z1, niveau: yMax });
  }
  return eaux;
}

for (const entree of scan.circuits) {
  if (!entree.ranges.length) continue;
  const def = catalogueJeu.find(k => k.id === entree.id);
  const c = creerCircuitCatalogue(B, def);
  const decor = B.decor.construire(c, { qualite: 'high', vegetation: false, saison: 'ete', organique: true, arbres: 0, neigeVolume: false });
  const lim = B.decor.limites(c);
  const solRendu = (x, z) => decor.sol(x, z, true);
  const eaux = eauxDe(decor);
  const surChemin = c.rallye && B.rallye?.emprise(c);
  console.log(`\n### ${entree.id} — ${eaux.length} nappe(s) d'eau`);
  for (const e of eaux) console.log(`   eau : x ${e.x0.toFixed(0)}..${e.x1.toFixed(0)}, z ${e.z0.toFixed(0)}..${e.z1.toFixed(0)}, niveau ${e.niveau.toFixed(1)}`);
  for (const r of entree.ranges) {
    const milieu = Math.round(((r.debut + r.fin) / 2) / c.pas);
    const i = ((milieu % c.n) + c.n) % c.n;
    const { p, a, ext } = piedJupe(c, lim, i, r.cote);
    // Vers l'extérieur du ruban : le pied est à d = cote·(ext+4), donc outward = cote·(−sin a, cos a)·…
    // (−sin a, cos a) est la droite du cap ; pour cote < 0 le pied est en d négatif → outward = (sin a, −cos a) ;
    // pour cote > 0, outward = (−sin a, cos a).
    const ox = r.cote < 0 ? Math.sin(a) : -Math.sin(a);
    const oz = r.cote < 0 ? -Math.cos(a) : Math.cos(a);
    const profil = [];
    for (let t = 0; t <= 60; t += 10) profil.push(solRendu(p[0] + ox * t, p[2] + oz * t).toFixed(1));
    const chemin = surChemin ? [[0, 20, 40].some(t => surChemin(p[0] + ox * t, p[2] + oz * t, 1)) ? 'OUI' : 'non'] : ['?'];
    const sousEau = eaux.filter(e => p[0] >= e.x0 - 5 && p[0] <= e.x1 + 5 && p[2] >= e.z0 - 5 && p[2] <= e.z1 + 5);
    console.log(`cote ${r.cote > 0 ? 'D' : 'G'} s=${r.debut.toFixed(0)}..${r.fin.toFixed(0)} max ${r.max} | pied (${p[0].toFixed(0)}, ${p[1].toFixed(1)}, ${p[2].toFixed(0)}) ext=${ext.toFixed(1)} ` +
      `| profil outward 0..60 m : ${profil.join(' ')} | chemin=${chemin[0]}` +
      (sousEau.length ? ` | SOUS/NAPPE EAU (niveau ${sousEau.map(e => e.niveau.toFixed(1)).join(',')})` : ''));
  }
}