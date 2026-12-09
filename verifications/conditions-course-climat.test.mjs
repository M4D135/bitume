// Cohérence du climat entre machines (lot grele-suite) : le champ climat ne voyage pas dans
// conditionsCommunes (clés verrouillées par conditions-integration.test.mjs), mais climatDe est une
// fonction pure de (saison, meteo, forcePluie) — les conditions communes — et climatCoherent le
// recalcule partout où il manque ou a vécu (invité réseau, manche de championnat). Toutes les
// machines d'une même course en tirent le même : même grêle, même vent.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../src/conditions-course.js', import.meta.url), 'utf8');
function charger(globals = {}) {
  const context = vm.createContext({ Date, Intl, AbortController, setTimeout, clearTimeout, ...globals });
  vm.runInContext(source, context); return context.BITUME.conditionsCourse;
}
const NOW = Date.UTC(2026, 11, 9, 12);
let controles = 0;
async function verifier(nom, f) { await f(); controles++; console.log('ok ' + nom); }
// Les objets viennent du contexte VM du module : on les compare après aller-retour JSON aux
// littéraux du test (deepStrictEqual compare les prototypes, d'un realm à l'autre non).
const propret = o => JSON.parse(JSON.stringify(o));

await verifier('climatDe est pur et étiqueté des conditions qui l’ont produit', () => {
  const C = charger();
  assert.deepEqual(propret(C.climatDe('ete', 'pluie', 'forte')), { grele: .6, vent: 0, meteo: 'pluie', saison: 'ete' });
  assert.deepEqual(propret(C.climatDe('ete', 'pluie', 'forte')), propret(C.climatDe('ete', 'pluie', 'forte')), 'même entrée, même climat');
  assert.equal(C.climatDe('inconnue', 'pluie', 'forte').saison, 'ete', 'l’étiquette porte la saison normalisée');
  assert.equal(C.climatDe('automne', 'pluie', 'fine').vent, .8);
  assert.equal(C.climatDe('hiver', 'pluie', 'fine').vent, .35);
  assert.equal(C.climatDe('ete', 'variable', 'forte').grele, 0, 'pas de grêle sans pluie');
});

await verifier('le climat tiré par l’hôte porte son étiquette (résolu et saison réelle corrigée)', async () => {
  const C = charger();
  const r = await C.resoudre({ saison: 'ete', meteo: 'aleatoire' },
    { hasard: () => .1, fetch() { throw Error('réseau interdit'); }, date: NOW });
  assert.equal(r.meteo, 'pluie');
  assert.equal(r.climat.meteo, r.meteo, 'l’étiquette suit la météo tirée');
  assert.equal(r.climat.saison, r.saison, 'l’étiquette suit la saison tirée');
  // décembre, saison réelle corrigée après le tirage : l’étiquette suit la correction
  const r2 = await C.resoudre({ saisonMode: 'reel', meteoMode: 'aleatoire' },
    { date: NOW, hasard: () => .9, fetch: null });
  assert.equal(r2.saison, 'hiver');
  assert.equal(r2.climat.saison, 'hiver', 'l’étiquette suit la saison réelle corrigée');
  assert.equal(r2.climat.meteo, r2.meteo);
});

await verifier('l’invité réseau recalcule le climat des seules conditions communes', async () => {
  const C = charger();
  // Matrice complète : sans champ climat, climatCoherent est climatDe — toute machine, toute
  // condition commune, même grêle et même vent.
  for (const saison of ['printemps', 'ete', 'automne', 'hiver'])
    for (const meteo of ['soleil', 'pluie', 'variable'])
      for (const forcePluie of ['fine', 'moderee', 'forte', 'tres_forte', 'deluge']) {
        const invite = { saison, moment: 'jour', meteo, forcePluie, mReelle: null, horlogeReelle: null };
        assert.deepEqual(C.climatCoherent(invite), C.climatDe(saison, meteo, forcePluie),
          saison + '/' + meteo + '/' + forcePluie);
      }
  // conditionsCommunes ne voyage que les six clés (verrouillé par conditions-integration) :
  // saison, moment, meteo, forcePluie, mReelle, horlogeReelle — pas le climat, pas le mode de tirage.
  const communes = ['forcePluie', 'horlogeReelle', 'mReelle', 'meteo', 'moment', 'saison'];
  // Les trois météo que l’été tire, une par tirage : l’hôte et l’invité doivent tomber d’accord.
  for (const [h, meteoAttendue] of [[.1, 'pluie'], [.7, 'variable'], [.9, 'soleil']]) {
    const hote = await C.resoudre({ saison: 'ete', meteo: 'aleatoire' },
      { hasard: () => h, fetch() { throw Error('réseau interdit'); }, date: NOW });
    assert.equal(hote.meteo, meteoAttendue);
    const invite = { saison: hote.saison, moment: hote.moment, meteo: hote.meteo,
      forcePluie: hote.forcePluie, mReelle: null, horlogeReelle: null };
    assert.deepEqual(Object.keys(invite).sort(), [...communes].sort(), 'l’invité n’a que les conditions communes');
    const recalcule = C.climatCoherent(invite);
    assert.equal(recalcule.grele, hote.climat.grele, 'même grêle chez l’invité que chez l’hôte (' + meteoAttendue + ')');
    assert.equal(recalcule.vent, hote.climat.vent, 'même vent chez l’invité que chez l’hôte');
  }
});

await verifier('climatCoherent sert le climat de l’hôte quand son étiquette correspond', () => {
  const C = charger();
  const climat = C.climatDe('ete', 'pluie', 'deluge');
  const k = { saison: 'ete', meteo: 'pluie', forcePluie: 'deluge', climat };
  assert.equal(C.climatCoherent(k), climat, 'le climat résolu sert tel quel');
});

await verifier('un climat périmé (manche de championnat) est recalculé sur la météo effective', () => {
  const C = charger();
  // la manche impose la météo : le climat tiré pour une autre météo ne doit plus porter
  const k = { saison: 'ete', meteo: 'soleil', forcePluie: 'forte', climat: C.climatDe('ete', 'pluie', 'forte') };
  assert.equal(C.climatCoherent(k).grele, 0, 'sec imposé : pas de grêle');
  const k2 = { saison: 'ete', meteo: 'pluie', forcePluie: 'forte', climat: C.climatDe('ete', 'variable', 'forte') };
  assert.equal(C.climatCoherent(k2).grele, .6, 'pluie imposée : la grêle naît de sa force');
  const k3 = { saison: 'automne', meteo: 'pluie', forcePluie: 'forte', climat: C.climatDe('automne', 'pluie', 'forte') };
  assert.equal(C.climatCoherent(k3), k3.climat, 'étiquette conforme : le climat automnal tient');
});

await verifier('le mode réel reste à l’appelant de ne pas climater (garde !k.mReelle)', () => {
  const C = charger();
  const k = { saison: 'ete', meteo: 'pluie', forcePluie: 'forte', mReelle: { reel: true }, climat: null };
  const a = C.climatCoherent(k);
  assert.equal(a.grele, .6, 'la fonction est pure : c’est l’appelant qui garde le réel hors d’elle');
  const sansReel = { saison: 'ete', meteo: 'pluie', forcePluie: 'forte', climat: null };
  assert.deepEqual(a, C.climatCoherent(sansReel), 'mReelle ne change pas le calcul');
  assert.deepEqual(propret(C.climatCoherent(null)), { grele: 0, vent: 0, meteo: '', saison: 'ete' }, 'sans conditions, pas de grêle');
});

console.log('conditions-course-climat : ' + controles + ' contrôles passés.');