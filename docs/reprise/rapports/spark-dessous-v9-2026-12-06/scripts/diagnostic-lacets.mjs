// Diagnostic de la zone des Lacets : localiser la pose exacte de la capture de David du 4 décembre
// (panneau « 50 », troupeau de bouquetins en contrebas d'une rive, dessous ouvert). Pour chaque
// troupeau de bouquetins, chaque panneau de freinage et chaque plage flottante du scan : la géométrie
// locale (branche la plus proche nommée, hauteur de la piste, terrain rendu, pieds de jupe).
//
//   node diagnostic-lacets.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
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

// Pied de jupe, formules exactes de scan-jupes.mjs (src/decor.js emettreRangee, bande « jupe », été).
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
    const dBordBank = Math.min(.85, largeurBord * penteExt * .75);
    const dHerbeBank = Math.min(.55, .35 * penteExt * Math.min(2.2, Math.max(0, ext - w - 1.2)));
    yHaut = yBord - .015 + dBordBank + dHerbeBank;
  } else yHaut = yBord - .02 * (ext - w - 1.2);
  const d = bord * (ext + 4);
  const a = c.cap[i];
  return [c.x[i] - Math.sin(a) * d, yHaut - 2.6, c.z[i] + Math.cos(a) * d];
}

// Nommage des sections par abscisse, d'après le plan de virages :
// V8 2883.9..3001.9 (90°), V9 épingle 1, branche A entre V8.fin et V9.debut, etc.
const plan = B.virages.planifier(c);
const vir = Object.fromEntries(plan.map(v => [v.id, v]));
function nommerS(s) {
  for (const v of plan) {
    if (s >= v.debut && s <= v.fin) return `virage ${v.id} (${v.difficulte > 1 ? 'épingle' : '90°/ suit'}, s ${v.debut.toFixed(0)}..${v.fin.toFixed(0)})`;
  }
  if (s >= vir[8].fin && s <= vir[9].debut) return 'branche A (D320)';
  if (s >= vir[9].fin && s <= vir[10].debut) return 'branche B (D230)';
  if (s >= vir[10].fin && s <= vir[11].debut) return 'branche C';
  return `s=${s.toFixed(0)} (hors lacets)`;
}

// Soutènements réellement construits (plages par côté), pour la couverture.
const plages = [];
for (const n of decor.nappes) if (n.surfaceType === 'soutenement')
  for (const p of n.plagesSoutenement) plages.push({ debut: p.debut, fin: p.fin, cote: p.cote });
const couvert = (s, cote) => plages.some(pl => pl.cote === cote && pl.debut <= s + 1e-6 && pl.fin >= s - 1e-6);

// Troupeaux de bouquetins (tous, avec la branche la plus proche nommée).
const animaux = B.animaux.creer(c, decor, { saison: 'ete', moment: 'nuit' });
console.log('=== troupeaux de bouquetins ===');
for (const g of animaux.groupes) {
  if (g.e.cle !== 'bouquetin') continue;
  const sol = solRendu(g.hx, g.hz);
  let meilleur = -1, md = Infinity;
  for (let i = 0; i < c.n; i++) {
    const d = Math.hypot(c.x[i] - g.hx, c.z[i] - g.hz);
    if (d < md) { md = d; meilleur = i; }
  }
  const s = meilleur * c.pas;
  // Deuxième branche nearby (l'empilement) : le point d'axe le plus proche hors de ±80 m de s.
  let autre = -1, ad = Infinity;
  for (let i = 0; i < c.n; i++) {
    const si = i * c.pas;
    if (Math.abs(si - s) < 80) continue;
    const d = Math.hypot(c.x[i] - g.hx, c.z[i] - g.hz);
    if (d < ad) { ad = d; autre = i; }
  }
  const yProche = c.y[meilleur];
  console.log(`#${g.index} n=${g.n} (${g.hx.toFixed(1)}, ${g.hz.toFixed(1)}) sol=${sol.toFixed(1)} | ` +
    `plus proche : ${nommerS(s)} s=${s.toFixed(0)} d=${md.toFixed(1)} m y=${yProche.toFixed(1)} ` +
    `(${Math.abs(sol - yProche) < 1.5 ? 'niveau piste' : (sol - yProche > 0 ? '+' : '') + (sol - yProche).toFixed(1) + ' m'})` +
    (ad < 250 ? ` | autre axe : ${nommerS(autre * c.pas)} s=${(autre * c.pas).toFixed(0)} d=${ad.toFixed(1)} m y=${c.y[autre].toFixed(1)} (${(sol - c.y[autre]).toFixed(1)} m)` : ''));
}

// Panneaux de freinage posés par le décor, zone 2600..4300 (symbole « panneau » seulement).
console.log('\n=== panneaux de freinage (2600..4300) ===');
for (const lot of decor.lots) for (const o of lot.objets) {
  const r = o.repereVirage;
  if (r && r.type === 'freinage' && r.s > 2600 && r.s < 4300 && o.symboleVirage === 'panneau')
    console.log(`V${r.virage} ${r.metres} m, s=${r.s.toFixed(1)} ${nommerS(r.s)} → (${o.p[0].toFixed(1)}, ${o.p[1].toFixed(1)}, ${o.p[2].toFixed(1)})`);
}

// Plages flottantes du scan (route-des-cimes), avec la couverture réelle.
const scan = JSON.parse(readFileSync(new URL('../scan-jupes.json', import.meta.url), 'utf8'));
const cimes = scan.circuits.find(k => k.id === 'route-des-cimes');
console.log('\n=== plages flottantes du scan (route-des-cimes) ===');
for (const r of cimes.ranges) {
  console.log(`cote ${r.cote > 0 ? 'D' : 'G'} s=${r.debut.toFixed(0)}..${r.fin.toFixed(0)} (${r.longueur} m) max ${r.max} moyen ${r.moyen} ` +
    (r.couvert === undefined ? '' : `couvert=${r.couvert ? 'OUI' : 'NON'}`) +
    (r.nonCouvert ? ` non-couvertes s=${r.nonCouvert.debut}..${r.nonCouvert.fin} ${JSON.stringify(r.raisons)}` : '') +
    ` | milieu : ${nommerS((r.debut + r.fin) / 2)}`);
  const milieu = Math.round(((r.debut + r.fin) / 2) / c.pas) % c.n;
  for (const dc of [r.cote]) {
    const p = piedJupe(milieu, dc);
    console.log(`   pied au milieu (s=${(milieu * c.pas).toFixed(0)}) : y=${p[1].toFixed(1)}, sol=${solRendu(p[0], p[2]).toFixed(1)}, ` +
      `flot=${(p[1] - solRendu(p[0], p[2])).toFixed(1)} m, couvert au milieu=${couvert(milieu * c.pas, dc)}`);
  }
}

// Profil le long de la zone : pieds de jupe des deux côtés, terrain, couverture.
console.log('\n=== profil 2800..4300 pas 40 m ===');
for (let s = 2800; s <= 4300; s += 40) {
  const i = Math.round(s / c.pas) % c.n;
  const parts = [];
  for (const cote of [-1, 1]) {
    const p = piedJupe(i, cote);
    const sol = solRendu(p[0], p[2]);
    const flot = p[1] - sol;
    parts.push(`${cote < 0 ? 'G' : 'D'} pied ${p[1].toFixed(1)} sol ${sol.toFixed(1)}${flot > .3 ? ` FLOTTE ${flot.toFixed(1)}${couvert(s, cote) ? ' (mur)' : ' (VIDE)'}` : ''}`);
  }
  console.log(`s=${s} ${nommerS(s)} axe y=${c.y[i].toFixed(1)} | ${parts.join(' | ')}`);
}