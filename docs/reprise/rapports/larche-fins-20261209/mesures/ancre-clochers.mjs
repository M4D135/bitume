// Lot larche-fins — ancrage des clochers de Bersezio et Sambuco.
// Mesure le pied réel du cylindre du clocher (p[1] − s[1]/2) contre le terrain joué :
// 16 points du bord au rayon 0,75 m (mêmes points que le rapport larche-ilotfix §6),
// plus un échantillonnage dense (64 bord + 16 intérieurs + centre) pour le minimum du pourtour.
// « jour » au point i : pied − sol(bord_i) ; positif = le bord du cylindre flotte au-dessus du sol,
// négatif = enterré. Le sommet (pied + hauteur) est suivi : il doit rester au sol du centre + 10 m,
// et la flèche (octa 1,2 × 4 × 1,2) doit rester au sol du centre + 12 m.
// Usage : node ancre-clochers.mjs <sortie.json>
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const R = resolve(ICI, '../../../../../src') + '/';
const require = createRequire(import.meta.url);
globalThis.FRender = { forme() {} };
for (const f of ['circuit', 'couverts', 'larche-vinadio-data', 'larche-vinadio',
  'larche-vinadio-decor', 'decor']) require(R + f + '.js');
delete globalThis.FRender;
const B = globalThis.BITUME;
const c = B.larche.creer(210);
const terr = B.larcheDecor.terrain(c);

const captures = [];
const vus = [];
B.larcheDecor.poser(c, {
  terrain: terr, qualite: 'high', saison: { id: 'ete' },
  ajouter(proche, loin, x, z) {
    for (const o of proche) vus.push(o);
  }
});
for (const o of vus) {
  if (o.shape === 'cylinder' && o.s[0] === 1.5 && o.s[2] === 1.5 && o.mat === 23) {
    const fleche = vus.find(q => q.shape === 'octa' && q.s[0] === 1.2 && q.s[1] === 4
      && q.p[0] === o.p[0] && q.p[2] === o.p[2]);
    captures.push({ o, fleche, x: o.p[0], z: o.p[2] });
  }
}

function mesure({ o, fleche, x, z }) {
  const pied = o.p[1] - o.s[1] / 2;
  const sommet = o.p[1] + o.s[1] / 2;
  const solCentre = terr.sol(x, z);
  const bord = [];
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    const bx = x + Math.cos(a) * 0.75, bz = z + Math.sin(a) * 0.75;
    const g = terr.sol(bx, bz);
    bord.push({ i, x: bx, z: bz, sol: g, jour: pied - g });
  }
  const dense = [];
  for (let i = 0; i < 64; i++) {
    const a = i / 64 * Math.PI * 2;
    dense.push(terr.sol(x + Math.cos(a) * 0.75, z + Math.sin(a) * 0.75));
  }
  for (let i = 0; i < 16; i++) {
    const a = (i + 0.5) / 16 * Math.PI * 2;
    dense.push(terr.sol(x + Math.cos(a) * 0.375, z + Math.sin(a) * 0.375));
  }
  dense.push(solCentre);
  const jours = bord.map(b => b.jour);
  return {
    centre: [x, z], pied, sommet, hauteur: o.s[1], solCentre,
    sommetMoinsSolCentre: sommet - solCentre,
    flecheCentre: fleche ? [fleche.p[0], fleche.p[1], fleche.p[2]] : null,
    flecheMoinsSolCentre: fleche ? fleche.p[1] - solCentre : null,
    minBord16: Math.min(...bord.map(b => b.sol)), maxBord16: Math.max(...bord.map(b => b.sol)),
    minDense: Math.min(...dense), maxDense: Math.max(...dense),
    jourMax: Math.max(...jours), jourMin: Math.min(...jours),
    flottaison: Math.max(0, Math.max(...jours)),
    enfouissementMax: Math.max(0, -Math.min(...jours)),
    bord
  };
}

const sortie = {
  date: '2026-12-09', circuit: 'larche graine 210', qualite: 'high',
  nbClochers: captures.length,
  clochers: captures.map(cc => mesure(cc))
};
if (sortie.nbClochers !== 2) {
  console.error('ATTENDU : 2 clochers (Bersezio, Sambuco), trouvé ' + sortie.nbClochers);
  process.exitCode = 1;
}
writeFileSync(resolve(ICI, process.argv[2] || 'clochers.json'), JSON.stringify(sortie, null, 1) + '\n');
for (const cl of sortie.clochers) {
  console.log(`clocher (${cl.centre[0].toFixed(2)} ; ${cl.centre[1].toFixed(2)})`);
  console.log(`  pied ${cl.pied.toFixed(3)}  sommet ${cl.sommet.toFixed(3)} (sol centre ${cl.solCentre.toFixed(3)}, sommet − sol ${cl.sommetMoinsSolCentre.toFixed(3)})  hauteur ${cl.hauteur.toFixed(3)}`);
  console.log(`  flèche : centre y ${cl.flecheCentre ? cl.flecheCentre[1].toFixed(3) : 'ABSENTE'} (− sol ${cl.flecheMoinsSolCentre?.toFixed(3)})`);
  console.log(`  bord16 : min ${cl.minBord16.toFixed(3)}  max ${cl.maxBord16.toFixed(3)}  étendue ${(cl.maxBord16 - cl.minBord16).toFixed(3)}`);
  console.log(`  dense  : min ${cl.minDense.toFixed(3)}  max ${cl.maxDense.toFixed(3)}  étendue ${(cl.maxDense - cl.minDense).toFixed(3)}`);
  console.log(`  jour max ${cl.jourMax.toFixed(3)}  jour min ${cl.jourMin.toFixed(3)}  -> flottaison ${cl.flottaison.toFixed(3)}  enfouissement max ${cl.enfouissementMax.toFixed(3)}`);
}