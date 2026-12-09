// Sondes node du lot grele-suite (9 décembre 2026) — réglages mesurés de DELAI_FONTE et FONT_EAU.
// Usage : node sonde-apport.mjs <dossier-src> [sortie.json]
//   <dossier-src> : dossier contenant meteo.js et grele.js (le src/ du dépôt, ou une copie dont on
//   a sedé DELAI_FONTE pour comparer les rythmes : sed 's/const DELAI_FONTE = 20;/const DELAI_FONTE = 30;/' ...)
// Mesure, tout en temps simulé (pas d'horloge murale) :
//   1. la pluie de référence : montée « mouille » de meteo.avancer à pluie fixe .2/.45/.75/1 ;
//   2. le tapis à l'arrêt : première cellule visible (alpha ≥ .1), épaisseur, première eau après le délai ;
//   3. le résidu d'orage à l'arrêt : demi-eau, fonte complète, eau rendue ;
//   4. la course roulant (0 à 250 km/h, paliers low→ultra) : taux d'eau par seconde (fonte + expulsions),
//      part des expulsions, épaisseur moyenne — l'apport ne doit pas dépendre de la vitesse de la voiture.
// Les valeurs citées dans RAPPORT.md viennent de ce script (resultats.json à côté).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SRC = process.argv[2] || new URL('../../../src/', import.meta.url).pathname;
for (const m of ['meteo', 'grele']) require(SRC.replace(/\/$/, '') + '/' + m + '.js');
const B = globalThis.BITUME;
const G = B.grele, M = B.meteo;
const PAS = 1 / 60;
const arrondi = (n, d = 4) => Math.round(n * 10 ** d) / 10 ** d;
const decor = { sol: () => 0 };
const tempete = (grele = .6, pluie = .75) => ({ grele, pluie, mouille: 0, ventX: 2, ventZ: -1, t: 0, phase: 'orage', nuage: 1, fixe: true });
const ctx = (m, x, y, z, palier) => ({ meteo: m, dt: PAS, palier, x, y, z });
const fixture = () => G.creer({ graine: 47, theme: 'foret', pas: 4 }, decor);

function pluieReference() {
  const out = [];
  for (const pluie of [.2, .45, .75, 1]) {
    const S = { meteo: { t: 0, phase: 'pluie', tp: 0, pluie, pluieFixe: pluie, nuage: .85, fixe: true,
      eclair: 0, prochainEclair: 0, mouille: 0, ventX: 1.8, ventZ: .9 } };
    let t50 = null, tSat = null, avant30 = null, apres30 = null;
    for (let i = 0; i < 60 * 60 * 20; i++) {
      const proche = avant30 === null && Math.abs((i + 1) * PAS - 30) < PAS / 2;   // une seule frame
      const avant = S.meteo.mouille;
      if (proche) avant30 = avant;
      M.avancer(S, PAS);
      const t = (i + 1) * PAS;
      if (proche) apres30 = S.meteo.mouille;
      if (t50 === null && S.meteo.mouille >= .5) t50 = t;
      if (S.meteo.mouille >= 1) { tSat = t; break; }
    }
    out.push({ pluie, pente30s: avant30 === null ? null : arrondi((apres30 - avant30) / PAS, 5),
      t50: t50 && arrondi(t50, 1), tSaturation: tSat && arrondi(tSat, 1) });
  }
  return out;
}

function arrete({ palier = 'ultra', duree = 60 } = {}) {
  const e = fixture(), m = tempete();
  let tVis = null, tEau = null;
  for (let i = 0; i < duree / PAS; i++) {
    const st = G.avancer(e, ctx(m, 0, 1, 0, palier));
    if (tVis === null) for (const cell of e.cellules.values())
      if (Math.min(.8, cell.epaisseur * 1.1) >= .1) { tVis = (i + 1) * PAS; break; }
    if (tEau === null && st.fonteEau + st.perteEau > 0) tEau = (i + 1) * PAS;
  }
  const eps = [...e.cellules.values()].map(c => c.epaisseur);
  return { palier, duree, delai: G.DELAI_FONTE, fontEau: G.FONT_EAU,
    tPremierVisible: tVis && arrondi(tVis, 1), tPremiereEau: tEau && arrondi(tEau, 1),
    cellules: e.cellules.size, epMoyenne: arrondi(eps.reduce((a, b) => a + b, 0) / Math.max(1, eps.length), 3),
    epMax: arrondi(Math.max(0, ...eps), 3), mouille: arrondi(m.mouille, 5) };
}

function residu({ palier = 'ultra', avant = 120 } = {}) {
  const e = fixture(), m = tempete();
  for (let i = 0; i < avant / PAS; i++) G.avancer(e, ctx(m, 0, 1, 0, palier));
  const cellulesAvant = e.cellules.size;
  const epAvant = [...e.cellules.values()].reduce((s, c) => s + c.epaisseur, 0);
  m.grele = 0; m.pluie = 0;
  let eau = 0, tDemi = null, tFondu = null, pic = 0;
  const cible = epAvant * G.FONT_EAU * .5;
  for (let i = 0; i < 900 / PAS; i++) {
    const st = G.avancer(e, ctx(m, 0, 1, 0, palier));
    eau += st.fonteEau + st.perteEau; pic = Math.max(pic, (st.fonteEau + st.perteEau) / PAS);
    if (tDemi === null && eau >= cible) tDemi = (i + 1) * PAS;
    if (tFondu === null && e.cellules.size === 0) { tFondu = (i + 1) * PAS; break; }
  }
  return { palier, delai: G.DELAI_FONTE, cellulesAvant, epaisseurTotaleAvant: arrondi(epAvant, 1),
    tDemiEau: tDemi && arrondi(tDemi, 1), tFonduComplet: tFondu && arrondi(tFondu, 1),
    eauRendue: arrondi(eau, 3), picParSeconde: arrondi(pic, 5), mouilleFin: arrondi(m.mouille, 4) };
}

function roulant(vitesse, palier = 'ultra', { grele = .6, pluie = .75, duree = 200 } = {}) {
  const e = fixture(), m = tempete(grele, pluie);
  let eau = 0, perte = 0, fonte = 0;
  let epSomme = 0, epPas = 0;
  for (let i = 0; i < duree / PAS; i++) {
    const st = G.avancer(e, ctx(m, vitesse * (i + 1) * PAS, 1, 0, palier));
    eau += st.fonteEau + st.perteEau; fonte += st.fonteEau; perte += st.perteEau;
    if (i * PAS >= duree - 60) { let s = 0; for (const c of e.cellules.values()) s += c.epaisseur; epSomme += s; epPas++; }
  }
  return { vitesseKmh: arrondi(vitesse * 3.6, 0), palier, delai: G.DELAI_FONTE, grele, pluie, duree,
    tauxEauParSeconde: arrondi(eau / duree, 5), partExpulsion: arrondi(perte / Math.max(1e-9, eau), 3),
    epaisseurTotaleMoyenneFin: arrondi(epSomme / Math.max(1, epPas), 1), cellules: e.cellules.size };
}

const rapport = {
  constantes: { DELAI_FONTE: G.DELAI_FONTE, FONT_EAU: G.FONT_EAU, VITESSE_FONTE: G.VITESSE_FONTE, CELLULE: G.CELLULE, PORTEE: G.PORTEE },
  pluieReference: pluieReference(),
  arrete: arrete(),
  residu: residu(),
  roulant: [0, 30 / 3.6, 90 / 3.6, 150 / 3.6, 250 / 3.6].map(v => roulant(v, 'ultra')),
  paliers250: ['low', 'medium', 'high', 'ultra'].map(p => roulant(250 / 3.6, p)),
  orages250: [roulant(250 / 3.6, 'ultra', { grele: 1, pluie: 1 }), roulant(250 / 3.6, 'ultra', { grele: .3, pluie: .75 })],
};
const sortie = JSON.stringify(rapport, null, 1);
console.log(sortie);
if (process.argv[3]) {
  const { writeFileSync } = require('node:fs');
  writeFileSync(process.argv[3], sortie + '\n');
}