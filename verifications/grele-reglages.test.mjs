// Réglages mesurés de la grêle (lot grele-suite, 9 décembre 2026) : DELAI_FONTE 20 s et FONT_EAU .008
// tiennent aux sondes node du rapport (docs/reprise/rapports/grele-suite-2026-12-09). Cette suite
// verrouille les propriétés mesurées : changer une constante oblige à la remesurer et à rouvrir ce
// verrou. Tout est en temps simulé (aucune horloge murale) : ces contrôles sont stables sous charge.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
for (const m of ['meteo', 'grele']) require('../src/' + m + '.js');
const B = globalThis.BITUME;
const G = B.grele, M = B.meteo;
let controles = 0;
const verifier = (nom, f) => { f(); controles++; console.log('ok ' + nom); };

const PAS = 1 / 60;
const decor = { sol: () => 0 };
const tempete = (grele = .6, pluie = .75) => ({ grele, pluie, mouille: 0, ventX: 2, ventZ: -1, t: 0, phase: 'orage', nuage: 1, fixe: true });
const ctx = (m, x, y, z, palier) => ({ meteo: m, dt: PAS, palier, x, y, z });
const fixture = () => G.creer({ graine: 47, theme: 'foret', pas: 4 }, decor);

// Taux d'apport d'eau (mouille par seconde) d'une course de grêle, fonte et expulsions comprises.
function apport(vitesse, palier, { grele = .6, pluie = .75, secondes = 100 } = {}) {
  const e = fixture(), m = tempete(grele, pluie);
  let eau = 0;
  const pas = Math.round(secondes / PAS);
  for (let i = 0; i < pas; i++) {
    const st = G.avancer(e, ctx(m, vitesse * (i + 1) * PAS, 1, 0, palier));
    eau += st.fonteEau + st.perteEau;
  }
  return { taux: eau / secondes, eau, e, m };
}

// Pluie de référence : la même montée « mouille » que meteo.avancer donne à pluie fixe .75.
function referencePluie() {
  const S = { meteo: { t: 0, phase: 'pluie', tp: 0, pluie: .75, pluieFixe: .75, nuage: .85, fixe: true,
    eclair: 0, prochainEclair: 0, mouille: 0, ventX: 1.8, ventZ: .9 } };
  for (let i = 0; i < 30 * 60; i++) M.avancer(S, PAS);
  return S.meteo.mouille / 30;
}

verifier('les constantes réglées par les sondes : délai 20 s, conversion .008', () => {
  assert.equal(G.DELAI_FONTE, 20, 'DELAI_FONTE mesuré : vingt secondes de tenue, résidu complet en 124 s');
  assert.equal(G.FONT_EAU, .008, 'FONT_EAU mesuré : 47 % de la pluie de référence à 250 km/h en ultra');
  assert.equal(G.VITESSE_FONTE, .015);
});

verifier('la pluie de référence .75 monte la mouille à .0252 par seconde', () => {
  const r = referencePluie();
  assert.ok(r > .024 && r < .027, 'pente mesurée ' + r.toFixed(5));
});

verifier('à l’arrêt, le tapis devient visible en quelques secondes et l’eau ne vient qu’après le délai', () => {
  const e = fixture(), m = tempete();
  let tVis = null, tEau = null, perte = 0;
  for (let i = 0; i < 60 * 60; i++) {
    const st = G.avancer(e, ctx(m, 0, 1, 0, 'ultra'));
    perte += st.perteEau;
    if (tVis === null) for (const cell of e.cellules.values())
      if (Math.min(.8, cell.epaisseur * 1.1) >= .1) { tVis = (i + 1) * PAS; break; }
    if (tEau === null && st.fonteEau + st.perteEau > 0) tEau = (i + 1) * PAS;
  }
  assert.ok(tVis !== null && tVis <= 8, 'première cellule visible (alpha ≥ .1) en ' + tVis + ' s');
  assert.ok(tEau !== null && tEau > 19.5, 'première eau après le délai de vingt secondes : ' + tEau + ' s');
  assert.equal(perte, 0, 'à l’arrêt rien n’est expulsé');
  const eps = [...e.cellules.values()].map(c => c.epaisseur);
  assert.ok(e.cellules.size > 100 && eps.reduce((a, b) => a + b, 0) / eps.length > .2, 'le tapis s’épaissit');
});

verifier('le résidu d’orage à l’arrêt fond en tout sous 160 s et rend près d’une seconde et demie de pluie', () => {
  const e = fixture(), m = tempete();
  for (let i = 0; i < 120 * 60; i++) G.avancer(e, ctx(m, 0, 1, 0, 'ultra'));
  const epAvant = [...e.cellules.values()].reduce((s, c) => s + c.epaisseur, 0);
  assert.ok(epAvant > 100, 'un tapis plein avant l’arrêt de la grêle');
  m.grele = 0; m.pluie = 0;
  let eau = 0, tFondu = null;
  for (let i = 0; i < 300 * 60; i++) {
    const st = G.avancer(e, ctx(m, 0, 1, 0, 'ultra'));
    eau += st.fonteEau + st.perteEau;
    if (tFondu === null && e.cellules.size === 0) { tFondu = (i + 1) * PAS; break; }
  }
  assert.ok(tFondu !== null && tFondu >= 90 && tFondu <= 160, 'tapis fondu en ' + tFondu + ' s après l’arrêt');
  assert.ok(eau > 1.2 && eau < 1.8, 'eau rendue par la fonte : ' + eau.toFixed(3) + ' (sonde : 1.48)');
  assert.ok(m.mouille > 0 && m.mouille <= 1, 'la mouille reçoit la fonte');
});

verifier('à 250 km/h en ultra, la grêle rend la moitié de la pluie de référence, rien ne se perd', () => {
  const r = referencePluie();
  const a = apport(250 / 3.6, 'ultra', { secondes: 100 });
  assert.ok(a.taux > .010 && a.taux < .014, 'taux mesuré ' + a.taux.toFixed(5) + ' par seconde (sonde : .0119)');
  const part = a.taux / r;
  assert.ok(part > .35 && part < .6, 'la grêle complète la pluie : ' + (100 * part).toFixed(0) + ' % de sa pente');
  // à cette vitesse le tapis est expulsé bien avant de fondre : l’expulsion doit rendre son eau
  const e2 = fixture(), m2 = tempete();
  let perte = 0;
  for (let i = 0; i < 60 * 60; i++) { const st = G.avancer(e2, ctx(m2, 250 / 3.6 * (i + 1) * PAS, 1, 0, 'ultra')); perte += st.perteEau; }
  assert.ok(perte > 0, 'les cellules expulsées restituent leur eau');
});

verifier('le taux d’eau ne dépend pas de la vitesse de la voiture (l’orage donne, pas la route)', () => {
  const lent = apport(90 / 3.6, 'ultra', { secondes: 100 }).taux;
  const vite = apport(250 / 3.6, 'ultra', { secondes: 100 }).taux;
  assert.ok(Math.abs(lent - vite) / vite < .1, '90 km/h : ' + lent.toFixed(5) + ', 250 km/h : ' + vite.toFixed(5));
});

verifier('le palier graphique gradue l’eau : low < medium < high < ultra', () => {
  const taux = {};
  for (const p of ['low', 'medium', 'high', 'ultra']) {
    taux[p] = apport(250 / 3.6, p, { secondes: 100 }).taux;
    assert.ok(taux[p] > 0, p + ' rend de l’eau');
  }
  assert.ok(taux.low < taux.medium && taux.medium < taux.high && taux.high < taux.ultra,
    'gradient des paliers : ' + JSON.stringify(taux));
});

verifier('la force de l’orage gradue l’eau : orage à grêle forte plus que grêle faible', () => {
  const fort = apport(250 / 3.6, 'ultra', { grele: 1, pluie: 1, secondes: 100 }).taux;
  const faible = apport(250 / 3.6, 'ultra', { grele: .3, pluie: .75, secondes: 100 }).taux;
  assert.ok(fort > faible * 1.5, 'orage fort ' + fort.toFixed(5) + ' contre orage faible ' + faible.toFixed(5));
});

console.log('grele-reglages : ' + controles + ' contrôles passés');