// Mesure d'ancrage sur le terrain JOUÉ : villages synthétiques (Bersezio, Pontebernardo,
// Sambuco, Pianche), clochers, premier rang de Pietraporzio. Rien n'est gelé pour eux :
// on vérifie que chaque pose suit terrain.sol au rendu.
import { createRequire } from 'node:module';

const racine = process.argv[2] || '/home/m4d135/work/bitume-agents/larche-ilotfix';
const require = createRequire(racine + '/src/');
globalThis.FRender = { forme() {} };
for (const f of ['circuit', 'couverts', 'larche-vinadio-data', 'larche-vinadio', 'larche-vinadio-decor', 'decor'])
  require(racine + '/src/' + f + '.js');
delete globalThis.FRender;

const B = globalThis.BITUME;
const c = B.larche.creer(210);
const terrain = B.larcheDecor.terrain(c);
const sol = terrain.sol;

const maisons = [], clochers = [], rang1 = [];
B.larcheDecor.poser(c, {
  terrain, qualite: 'high', saison: { id: 'ete' },
  ajouter(proche, loin, x, z) {
    const o = proche[0];
    if (o?.architecture === 'haute-stura') maisons.push({ proche });
    else if (o?.architecture === 'pietraporzio-bdtre') rang1.push({ proche });
    else if (o?.shape === 'cylinder' && o.s?.[1] === 10) clochers.push(o);
  }
});

const resume = { maisons: [], clochers: [], rang1: [] };
for (const m of maisons) {
  const mur = m.proche.find(o => o.partie === 'mur');
  const bas = mur.p[1] - mur.s[1] / 2;
  const solCentre = sol(mur.p[0], mur.p[2]);
  resume.maisons.push({ x: +mur.p[0].toFixed(2), z: +mur.p[2].toFixed(2), bas: +bas.toFixed(3), sol: +solCentre.toFixed(3), enterre: +(solCentre - bas).toFixed(3) });
}
for (const o of clochers) {
  let minBord = Infinity;
  for (let a = 0; a < 16; a++) minBord = Math.min(minBord, sol(o.p[0] + 0.75 * Math.cos(a * Math.PI / 8), o.p[2] + 0.75 * Math.sin(a * Math.PI / 8)));
  resume.clochers.push({ x: +o.p[0].toFixed(2), z: +o.p[2].toFixed(2), base: +(o.p[1] - o.s[1] / 2).toFixed(3), minSolBord: +minBord.toFixed(3), jourBord: +(minBord - (o.p[1] - o.s[1] / 2)).toFixed(3) });
}
for (const r of rang1) {
  const mur = r.proche.find(o => o.partie === 'mur');
  const bas = mur.p[1] - mur.s[1] / 2;
  const poly = mur.trianglesMasque || [];
  let minSol = Infinity;
  for (const triangle of poly) for (const [x, , z] of triangle) minSol = Math.min(minSol, sol(x, z));
  resume.rang1.push({ x: +mur.p[0].toFixed(2), z: +mur.p[2].toFixed(2), bas: +bas.toFixed(3), minSolEmprise: +minSol.toFixed(3), enterre: +(minSol - bas).toFixed(3) });
}

const ent = resume.maisons.map(m => m.enterre);
console.log(JSON.stringify({ resume }, null, 1));
console.error(`maisons haute-stura posées : ${resume.maisons.length} ; enterrement du pied : min ${Math.min(...ent)} m, max ${Math.max(...ent)} m`);
for (const c2 of resume.clochers) console.error(`clocher (${c2.x}, ${c2.z}) : base ${c2.base}, sol le plus bas du bord ${c2.minSolBord} → jour ${(-c2.jourBord).toFixed(3)} m`);
const e1 = resume.rang1.map(r => r.enterre);
console.error(`premier rang Pietraporzio : ${resume.rang1.length} bâtiments ; enterrement min ${Math.min(...e1)} m`);