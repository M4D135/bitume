// Climat selon la saison (lot S1) : la météo aléatoire d'une course tire selon la saison —
// giboulées au printemps, orages et grêle l'été, pluie et vent l'automne, neige l'hiver.
// Les modes Manuel et Réel sont préservés ; le tirage reste déterministe à graine/RNG fixé.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../src/conditions-course.js', import.meta.url), 'utf8');
function charger(globals = {}) {
  const context = vm.createContext({ Date, Intl, AbortController, setTimeout, clearTimeout, ...globals });
  vm.runInContext(source, context); return context.BITUME.conditionsCourse;
}
const NOW = Date.UTC(2026, 10, 18, 12);
let controles = 0;
async function verifier(nom, f) { await f(); controles++; console.log('ok ' + nom); }
// RNG fixé : même suite d'appels, même tirage (mulberry32 du jeu).
function mulberry32(graine) {
  let a = graine >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

await verifier("le climat dérivé : la grêle naît de la pluie d'été, le vent renforce automne et hiver", () => {
  const C = charger();
  assert.deepEqual(Object.keys(C.CLIMATS_SAISON), ['printemps', 'ete', 'automne', 'hiver']);
  assert.equal(C.climatDe('ete', 'pluie', 'deluge').grele, 1);
  assert.equal(C.climatDe('ete', 'pluie', 'tres_forte').grele, .85);
  assert.equal(C.climatDe('ete', 'pluie', 'forte').grele, .6);
  assert.equal(C.climatDe('ete', 'pluie', 'inconnue').grele, .6);
  assert.equal(C.climatDe('ete', 'variable', 'forte').grele, 0, 'pas de grêle sans pluie tirée');
  assert.equal(C.climatDe('hiver', 'pluie', 'forte').grele, 0, "la grêle n'accompagne pas la neige");
  assert.equal(C.climatDe('automne', 'pluie', 'forte').vent, .8);
  assert.equal(C.climatDe('hiver', 'pluie', 'fine').vent, .35);
  assert.equal(C.climatDe('printemps', 'variable', 'fine').vent, 0);
  assert.equal(C.climatDe('ete', 'soleil', 'fine').vent, 0);
  assert.equal(C.climatDe('inconnue', 'pluie', 'forte').grele, .6, 'saison inconnue traitée comme été');
});

await verifier('aléatoire : un tirage par champ, la météo suit la table de la saison tirée', async () => {
  const C = charger();
  // Le contrat historique tient : trois appels au hasard, même ordre (saison, moment, météo).
  const valeurs = [.6, .4, .99]; let n = 0;
  const resultat = await C.resoudre({ saisonMode: 'aleatoire', momentMode: 'aleatoire', meteoMode: 'aleatoire' }, {
    hasard: () => valeurs[n++], fetch() { throw Error('réseau interdit'); }, date: NOW });
  assert.equal(n, 3);
  assert.equal(resultat.saison, 'automne'); assert.equal(resultat.moment, 'crepuscule');
  assert.equal(resultat.meteo, 'variable', 'la table automnale va de la pluie à la variable');
  assert.equal(resultat.climat.vent, .8, 'pluie et vent');
  // L'été tire pluie le plus souvent ; jamais grêle sans pluie.
  for (const h of [0, .1, .2, .3, .4, .5, .55, .6, .7, .99]) {
    const k = await C.resoudre({ saison: 'ete', meteo: 'aleatoire' }, { hasard: () => h, date: NOW });
    assert.equal(k.meteo, h < .6 ? 'pluie' : h < .8 ? 'variable' : 'soleil');
    assert.equal(k.climat.grele > 0, k.meteo === 'pluie');
    assert.equal(k.climat.vent, 0);
  }
  // Le printemps des giboulées : la variable domine.
  const printemps = await C.resoudre({ saison: 'printemps', meteo: 'aleatoire' }, { hasard: () => .2, date: NOW });
  assert.equal(printemps.meteo, 'variable');
  assert.equal(printemps.climat.grele, 0);
  // L'hiver sous la neige du paysage : pluie tirée le plus souvent, vent modéré.
  const hiver = await C.resoudre({ saison: 'hiver', meteo: 'aleatoire' }, { hasard: () => .1, date: NOW });
  assert.equal(hiver.meteo, 'pluie'); assert.equal(hiver.climat.vent, .35);
});

await verifier('déterminisme : même RNG fixé, même climat tiré ; séquences distinctes, tirages distincts', async () => {
  const C = charger();
  const courir = graine => {
    const tirage = mulberry32(graine);
    return C.resoudre({ saisonMode: 'aleatoire', momentMode: 'aleatoire', meteoMode: 'aleatoire' },
      { hasard: tirage, fetch() { throw Error('réseau interdit'); }, date: NOW });
  };
  const a = await courir(1234), b = await courir(1234);
  assert.deepEqual({ saison: a.saison, moment: a.moment, meteo: a.meteo, climat: a.climat },
    { saison: b.saison, moment: b.moment, meteo: b.meteo, climat: b.climat });
  const vue = new Set();
  for (const graine of [1234, 4321, 77, 999999, 3, 58, 1024, 65]) {
    const r = await courir(graine);
    vue.add(r.saison + '|' + r.moment + '|' + r.meteo);
  }
  assert(vue.size >= 2, 'des graines distinctes tirent des climats distincts');
});

await verifier('manuel et réel préservés : aucun tirage de plus, aucun climat imposé', async () => {
  const C = charger();
  const prefs = Object.freeze({ saison: 'automne', moment: 'cycle', meteo: 'variable' });
  const manuel = await C.resoudre(prefs, { fetch() { throw Error('réseau interdit'); }, hasard() { throw Error('hasard interdit'); } });
  assert.equal(manuel.saison, 'automne'); assert.equal(manuel.meteo, 'variable');
  assert.equal(manuel.climat, null, 'le choix manuel ne porte pas de climat tiré');
  const reel = await C.resoudre({ meteoMode: 'reel', saison: 'ete' }, { date: NOW, fetch: null });
  assert.equal(reel.meteo, 'soleil', 'repli manuel sans réseau');
  assert.equal(reel.climat, null);
  // La force de pluie manuelle garde sa valeur ; le climat d'été en découle.
  const k = await C.resoudre({ meteo: 'pluie', forcePluie: 'deluge' }, { hasard() { throw Error('ici non'); } });
  assert.equal(k.forcePluie, 'deluge');
  assert.equal(C.climatDe(k.saison, k.meteo, k.forcePluie).grele, 1);
});

await verifier('saison réelle + météo aléatoire : la météo suit la vraie saison corrigée', async () => {
  const C = charger();
  // Décembre 2026, hémisphère nord : hiver. La table hivernale ne tire jamais le soleil.
  const date = Date.UTC(2026, 11, 15, 12);
  let tirages = 0;
  const r = await C.resoudre({ saisonMode: 'reel', meteoMode: 'aleatoire' },
    { date, hasard: () => { tirages++; return .9; }, fetch: null });
  assert.equal(r.saison, 'hiver');
  assert.equal(r.meteo, 'variable', '.9 dans la table hivernale : la variable');
  assert.equal(r.climat.vent, .35);
  assert.ok(tirages >= 2, 'le tirage initial puis le tirage corrigé');
});

console.log(controles + ' contrôles climat de saison réussis.');