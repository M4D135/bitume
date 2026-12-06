// Mission spark-dessous-v9-2026-12-06, étape 1 : retrouver par le code la pose de David
// (capture du 4 décembre 2026, nuit) : un panneau de freinage « 50 » et un groupe de
// bouquetins en contrebas d'une rive des Lacets, entre V9 et V10 (s ≈ 2800..3600).
// Sortie : JSON avec les virages, les panneaux, les troupeaux de bouquetins, la couverture
// des soutènements et, pour le meilleur candidat, la géométrie de la rive au-dessus du troupeau.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const SRC = new URL('../../../../../src/', import.meta.url).pathname;
for (const f of ['circuit', 'rallye', 'couverts', 'route-des-cimes', 'carene', 'botanique', 'ecologie', 'saisons',
  'vegetation', 'bords', 'virages', 'lieux', 'decor', 'solides-physx', 'obstacles', 'ambiance', 'animaux'])
  require(SRC + f + '.js');
const B = globalThis.BITUME;

const c = B.routeDesCimes.creer();
B.circuit.adoucirRelief(c);
B.circuit.poserSauts(c, { nombre: 1, penteMax: .1 });
B.bords.limites(c, B.bords.planifier(c));
B.rallye.installer(c);

const plan = B.virages.planifier(c);
const lieu3 = c.lieux.find(l => l.n === 3);
const virages = plan.map(v => ({ id: v.id, debut: v.debut, fin: v.fin, sens: v.sens, difficulte: v.difficulte, longueur: v.fin - v.debut }));

const decor = B.decor.construire(c, { qualite: 'high', vegetation: false, saison: 'ete', organique: true, arbres: 0, neigeVolume: false });
const solRendu = (x, z) => decor.sol(x, z, true);

// Panneaux de freinage réels posés par le décor (repereVirage, symbole « panneau »).
const panneaux = [];
for (const lot of decor.lots) for (const o of lot.objets) {
  const r = o.repereVirage;
  if (r && r.type === 'freinage' && o.symboleVirage === 'panneau')
    panneaux.push({ virage: r.virage, metres: r.metres, s: r.s, sens: r.sens, p: Array.from(o.p) });
}
const dansZone = panneaux.filter(p => p.s >= 2600 && p.s <= 3800);

// Troupeaux de bouquetins (habitat d'origine, effectif, distance à l'axe, relief).
const animaux = B.animaux.creer(c, decor, { saison: 'ete', moment: 'nuit' });
const troupeaux = [];
for (const g of animaux.groupes) {
  if (g.e.cle !== 'bouquetin') continue;
  const sol = solRendu(g.hx, g.hz);
  // Abscisse du point de la piste le plus proche du centre du troupeau.
  let meilleur = -1, meilleure = Infinity;
  for (let i = 0; i < c.n; i++) {
    const d = Math.hypot(c.x[i] - g.hx, c.z[i] - g.hz);
    if (d < meilleure) { meilleure = d; meilleur = i; }
  }
  troupeaux.push({ index: g.index, n: g.n, hx: g.hx, hz: g.hz, sol, dAxe: g.dAxe,
    sProche: meilleur * c.pas, dProche: meilleure, yPiste: c.y[meilleur] });
}

// Soutènements construits (plages) et leur couverture.
const soutènements = [];
for (const n of decor.nappes) if (n.surfaceType === 'soutenement')
  for (const p of n.plagesSoutenement) soutènements.push({ debut: p.debut, fin: p.fin, cote: p.cote });

// Rive (pied de jupe) au-dessus d'un point : pour chaque rangée de la zone, le bord extérieur
// bas de la jupe, recalculé comme src/decor.js (ext = limite + 4, pied à 2,6 m sous l'herbe).
const w = c.largeur / 2;
function piedJupe(i, cote) {
  const bord = cote < 0 ? -1 : 1;
  const limite = cote < 0 ? c.limiteG[i] : c.limiteD[i];
  const ext = limite + 4;
  const tanDevers = Math.tan(c.devers[i]);
  const yBord = c.y[i] - bord * w * tanDevers;
  const y = yBord - .02 * (ext - w - 1.2) - 2.6;
  const d = bord * (ext + 4);
  const a = c.cap[i];
  return [c.x[i] + Math.cos(a + Math.PI / 2) * d, y, c.z[i] + Math.sin(a + Math.PI / 2) * d];
}
// Note : la droite du cap est (−sin a, cos a) ; cos(a+π/2) = −sin a, sin(a+π/2) = cos a. Correct.

function riveAuDessus(point, s0, s1) {
  // Rive la plus proche (en plan) d'un point, dans une plage d'abscisses, avec son décalage vertical.
  let choix = null;
  for (const cote of [-1, 1]) for (let i = Math.floor(s0 / c.pas); i <= Math.ceil(s1 / c.pas); i++) {
    const k = ((i % c.n) + c.n) % c.n;
    const p = piedJupe(k, cote);
    const d = Math.hypot(p[0] - point[0], p[2] - point[2]);
    if (!choix || d < choix.d) choix = { d, cote, i: k, s: k * c.pas, pied: p, sol: solRendu(p[0], p[2]) };
  }
  return choix;
}

const resultat = {
  longueur: c.longueur, pas: c.pas,
  lacets: { debut: lieu3.debut, fin: lieu3.fin },
  virages,
  panneauxZone: dansZone,
  panneaux50: panneaux.filter(p => p.metres === 50).map(p => ({ s: p.s, virage: p.virage, p: p.p })),
  troupeaux,
  soutenvementsPlages: soutènements.length,
  plageSoutenementZone: soutènements.filter(p => p.fin >= 2600 && p.debut <= 3800),
};

// Candidats : panneau 50 de la zone, troupeau le plus proche en dessous.
const candidats = [];
for (const p50 of panneaux.filter(p => p.metres === 50 && p.s >= 2700 && p.s <= 3700)) {
  let proche = null, distance = Infinity;
  for (const t of troupeaux) {
    const d = Math.hypot(t.hx - p50.p[0], t.hz - p50.p[2]);
    if (d < distance) { distance = d; proche = t; }
  }
  if (!proche || distance > 400) continue;
  const rive = riveAuDessus([proche.hx, 0, proche.hz], p50.s - 250, p50.s + 250);
  candidats.push({ panneau: { s: p50.s, virage: p50.virage, p: p50.p }, troupeau: proche, distancePanneauTroupeau: distance, rive });
}
resultat.candidats = candidats;

const sortie = new URL('../pose.json', import.meta.url).pathname;
writeFileSync(sortie, JSON.stringify(resultat, null, 1));
console.log('virages:', virages.length, 'lacets:', lieu3.debut.toFixed(2), '..', lieu3.fin.toFixed(2));
console.log('panneaux en zone 2600..3800:', dansZone.map(p => `${p.metres} m @ s=${p.s.toFixed(0)} (V${p.virage})`).join(', ') || 'aucun');
console.log('troupeaux de bouquetins:', troupeaux.length);
for (const t of troupeaux) console.log(`  #${t.index} n=${t.n} s≈${t.sProche.toFixed(0)} d=${t.dProche.toFixed(1)} m h=(${t.hx.toFixed(1)},${t.hz.toFixed(1)}) sol=${t.sol.toFixed(1)} piste y=${t.yPiste.toFixed(1)}`);
console.log('plages de soutènement:', soutènements.length, 'en zone:', resultat.plageSoutenementZone.length);
console.log('candidats (panneau 50 + troupeau < 400 m):', candidats.length);
for (const k of candidats) console.log(`  V${k.panneau.virage} s=${k.panneau.s.toFixed(0)} ↔ troupeau #${k.troupeau.index} (n=${k.troupeau.n}) à ${k.distancePanneauTroupeau.toFixed(0)} m ; rive ${k.rive ? `cote ${k.rive.cote} s=${k.rive.s.toFixed(0)} écart ${k.rive.d.toFixed(1)} m` : 'aucune'}`);
console.log('écrit :', sortie);