// Route sans fin : un seul soleil pour toute la route (David, 28/11 : « on passe de jour à nuit et nuit à jour direct,
// c pas réaliste »). Chaque fenêtre reprend le soleil du thème du premier tronçon, décor et relief compris : aux
// bascules, ni le soleil ni la lune ne changent de place dans le ciel et les ombres ne tournent pas.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
for (const f of ['circuit', 'couverts', 'route-des-cimes', 'larche-vinadio-data', 'larche-vinadio', 'larche-vinadio-decor', 'marseille',
  'marseille-decor', 'circuit-raccords-data', 'circuit-raccords', 'obstacles', 'botanique', 'ecologie', 'saisons', 'vegetation', 'bords',
  'carene', 'destinations', 'decor', 'route-sans-fin', 'route-sans-fin-fenetre']) require('../src/' + f + '.js');
const B = globalThis.BITUME, R = B.routeSansFin, F = B.routeSansFinFenetre;
let n = 0;
const verifier = (nom, f) => { f(); n++; console.log('ok ' + nom); };
const GRAINE = 271828;
const themeDe = t => B.decor.THEMES[t] || B.destinations.THEMES[t] || B.decor.THEMES.foret;
const soleilNatif = t => Array.from(themeDe(t).atmosphere.sunDirection);

verifier('le soleil de la route est celui du thème du premier tronçon, en copie', () => {
  const s = R.soleil(GRAINE), t0 = R.profilSegment(0, GRAINE).theme;
  assert.deepEqual(s, soleilNatif(t0));
  assert.notEqual(s, themeDe(t0).atmosphere.sunDirection, 'le tableau du thème gelé ne doit pas sortir');
  assert.deepEqual(R.soleil(GRAINE), s, 'même graine, même soleil');
});

let lointaine = null;
verifier('toutes les fenêtres gardent ce soleil, même quand leur thème en a un autre', () => {
  const f = F.creer(GRAINE), s = R.soleil(GRAINE), themes = new Set();
  assert.deepEqual(f.c.soleil, s, 'première fenêtre');
  let sAbs = 0;
  for (let i = 0; i < 60; i++) {
    sAbs += 900;
    const c = F.avancer(f, [sAbs]);
    assert.deepEqual(c.soleil, s, 'fenêtre ' + c.sansFinFenetre.k0);
    themes.add(c.theme);
    if (!lointaine && JSON.stringify(soleilNatif(c.theme)) !== JSON.stringify(s)) lointaine = c;
  }
  assert.ok(themes.size >= 3, 'trop peu de thèmes traversés : ' + [...themes]);
  assert.ok(lointaine, 'aucune fenêtre dont le thème a un autre soleil : le contrôle ne prouve rien');
});

verifier('l’ouvrier de la Route sans fin pose le même soleil sur ses fenêtres', () => {
  const src = readFileSync(new URL('../src/route-sans-fin-flux.js', import.meta.url), 'utf8');
  const corps = src.slice(src.indexOf('function construireCircuitFenetre('), src.indexOf('function* etapesPreparation('));
  assert.ok(/c\.soleil = R\.soleil\(graine\);/.test(corps), 'construireCircuitFenetre ne pose pas c.soleil');
  assert.ok(src.includes("'route-sans-fin.js'") && src.includes("'decor.js'") && src.includes("'destinations.js'"), 'modules de l’ouvrier');
});

verifier('le décor d’une fenêtre lointaine prend le soleil de la route, sans toucher au thème', () => {
  const c = lointaine, natif = soleilNatif(c.theme);
  const d = B.decor.construire(c, { qualite: 'low', vegetation: false, saison: 'ete' });
  assert.deepEqual(Array.from(d.atmosphere.sunDirection), c.soleil, 'atmosphère du décor');
  assert.deepEqual(Array.from(d.theme.atmosphere.sunDirection), c.soleil, 'thème du décor');
  assert.deepEqual(soleilNatif(c.theme), natif, 'le thème partagé a changé');
});

verifier('un circuit du catalogue garde le soleil de son thème', () => {
  const c = B.circuit.creer(7, { theme: 'desert', longueur: 3200, nom: 'essai' });
  const d = B.decor.construire(c, { qualite: 'low', vegetation: false, saison: 'ete' });
  assert.deepEqual(Array.from(d.atmosphere.sunDirection), soleilNatif('desert'));
});

console.log(n + ' contrôles verts');
