// Lot A4 « exposition automatique » : l'adaptation de l'œil des rétroviseurs. La vue principale s'adapte au
// tunnel depuis toujours (S.lumiere, src/jeu.js) ; les glaces, elles, avaient leur propre caméra sans propre
// adaptation — les portails se lisaient comme une coupure entre la vue et les rétroviseurs. oeilGlace donne
// à chaque joueur (G) la même cible (la lecture du couvert) et le même lissage que la vue principale, decidé
// par la caméra de la glace. Les fonctions testées sont celles de src/jeu.js, extraites et exécutées avec le
// vrai circuit (route-des-cimes, identité historique Haut-Col) et son vrai décor : deux tunnels et une galerie.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const req = createRequire(import.meta.url);
for (const f of ['carene', 'circuit', 'couverts', 'ferro/vehicle-dynamics', 'conduite', 'route-des-cimes', 'decor']) req('../src/' + f + '.js');
const B = globalThis.BITUME;
const page = req('node:fs').readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');

function extraire(debutMarque, finMarque) {
  const a = page.indexOf(debutMarque), b = page.indexOf(finMarque, a);
  assert.ok(a >= 0 && b > a, 'extraction introuvable : ' + debutMarque);
  return page.slice(a, b);
}

const sourceTunnel = extraire('  function preparerTunnel(c)', '  // ---------------------------------------------------------------- rétroviseurs');
const tunnelF = new Function('B', 'creationTardive', sourceTunnel + '\nreturn { sousLaVoute, oeilGlace, OEIL_MONTEE, OEIL_DESCENTE };');
const T = tunnelF(B, (nom, valeur) => valeur);

// Le circuit réel du catalogue 5 : tunnel du Rocher (4276,6 à 4581,3), galerie ouverte (6059 à 6359),
// second tunnel (6533,5 à 6703,5). Relevés dans ce worktree avec src/circuit.js.
const c = B.circuit.creer(181, { id: 'route-des-cimes', nom: 'Lacets de l’Aiglière', theme: 'montagne', graine: 181,
  longueur: 9697.52858032384, partition: 'route-des-cimes', sauts: { nombre: 1, penteMax: .1 } });
const pos = s => { const e = B.circuit.echantillon(c, s); return [e.x, e.y + 1.2, e.z]; };
const TUNNEL = B.couverts.liste(c).find(t => B.couverts.type(t) === 'tunnel');
const GALERIE = B.couverts.liste(c).find(t => B.couverts.type(t) === 'galerie');
assert.ok(TUNNEL && GALERIE, 'le circuit réel doit porter un tunnel et une galerie');
const milieu = (TUNNEL.debut + TUNNEL.fin) / 2;

// convergence d'un œil à pas fixe, comme la boucle du jeu (1/60 s)
function converger(G, s, secondes, index = 7, pas = 1 / 60) {
  let v = null;
  for (let k = 0; k < Math.round(secondes * 60); k++) v = T.oeilGlace(G, c, pos(s), pas, index);
  return v;
}

test('les constantes de l’œil sont celles de la vue principale', () => {
  assert.equal(T.OEIL_MONTEE, .8);
  assert.equal(T.OEIL_DESCENTE, .3);
  // la vue principale doit bien puiser dans les mêmes constantes : aucune divergence possible
  assert.ok(page.includes('cibleLumiere > S.lumiere ? OEIL_MONTEE : OEIL_DESCENTE'), 'la vue principale a retrouvé ses constantes propres');
});

test('sous la voûte, l’œil de la glace monte vers la cible du couvert sans dépasser', () => {
  const G = {};
  const v1 = T.oeilGlace(G, c, pos(milieu), 1 / 60, 7);
  assert.ok(v1 > 1 && v1 < 1.02, 'le premier pas ne doit pas sauter : ' + v1);
  let avant = v1;
  for (let k = 0; k < 180; k++) {
    const v = T.oeilGlace(G, c, pos(milieu), 1 / 60, 7);
    assert.ok(v >= avant && v <= 1.32 + 1e-9, 'l’œil dépasse la cible ou redescend : ' + v);
    avant = v;
  }
  assert.ok(avant > 1.28, 'après 3 s l’œil devrait être proche de la cible 1,32 : ' + avant);
  // la cible est bien la lecture du couvert : 1,32 au milieu du tunnel fermé
  assert.equal(T.sousLaVoute(c, pos(milieu), true), true);
});

test('à la sortie, l’œil redescend vers 1 plus vite qu’il ne monta', () => {
  const G = {};
  converger(G, milieu, 3);
  const haut = G.lumiere;
  assert.ok(haut > 1.28);
  let avant = haut;
  for (let k = 0; k < 120; k++) {
    const v = T.oeilGlace(G, c, pos(TUNNEL.fin + 60), 1 / 60, 7);
    assert.ok(v <= avant + 1e-9 && v >= 1 - 1e-9, 'la descente saute ou repart : ' + v);
    avant = v;
  }
  assert.ok(avant < 1.005, 'après 2 s dehors l’œil devrait être retombé à 1 : ' + avant);
  // descente plus rapide que la montée : même écart, temps de demi-réponse plus court
  const demiDescente = (() => { const H = {}; converger(H, milieu, 3); let t = 0;
    while (H.lumiere - 1 > (haut - 1) / 2 && t < 5) { T.oeilGlace(H, c, pos(TUNNEL.fin + 60), 1 / 60, 7); t += 1 / 60; } return t; })();
  const demiMontee = (() => { const H = {}; T.oeilGlace(H, c, pos(milieu), 0, 7); let t = 0;
    while (1.32 - H.lumiere > (1.32 - 1) / 2 && t < 5) { T.oeilGlace(H, c, pos(milieu), 1 / 60, 7); t += 1 / 60; } return t; })();
  assert.ok(demiDescente < demiMontee, 'la descente (' + demiDescente + ' s) devrait être plus rapide que la montée (' + demiMontee + ' s)');
});

test('le portail est une rampe, pas une bascule : à 10 m dedans la cible est entre 1 et 1,32', () => {
  const G = {};
  T.oeilGlace(G, c, pos(TUNNEL.debut + 10), 1 / 60, 7);
  const ciblePorte = B.couverts.position(c, pos(TUNNEL.debut + 10), {}).exposition;
  assert.ok(ciblePorte > 1 && ciblePorte < 1.32, 'la rampe du portail manque : ' + ciblePorte);
  // l’œil suit la rampe : il reste sous sa cible locale, sans saut
  const v = T.oeilGlace(G, c, pos(TUNNEL.debut + 10), 1 / 60, 7);
  assert.ok(v > 1 && v < ciblePorte + 1e-9, 'l’œil a dépassé la rampe du portail : ' + v);
});

test('chaque joueur garde son propre œil, sa propre caméra décide', () => {
  const J1 = {}, J2 = {};
  for (let k = 0; k < 60; k++) { T.oeilGlace(J1, c, pos(milieu), 1 / 60, 7); T.oeilGlace(J2, c, pos(TUNNEL.fin + 60), 1 / 60, 7); }
  assert.ok(J1.lumiere > 1.2, 'la glace sous la voûte devrait être adaptée : ' + J1.lumiere);
  assert.ok(J2.lumiere < 1.01, 'la glace dehors devrait rester à 1 : ' + J2.lumiere);
  // la voiture peut être sortie quand la caméra de la glace y est encore : c’est la caméra qui décide
  assert.ok(!B.circuit.dansTunnel(c, TUNNEL.fin + 30, 0), 'la voiture doit être hors du tunnel');
  assert.ok(T.sousLaVoute(c, pos(milieu), true), 'la caméra, elle, est encore sous la voûte');
});

test('le changement de scène remet l’œil à 1, un pas nul ne le bouge pas', () => {
  const G = {};
  converger(G, milieu, 3);
  assert.ok(G.lumiere > 1.28);
  T.oeilGlace(G, c, pos(milieu), 1 / 60, 8);
  assert.ok(G.lumiere < 1.05, 'l’œil a survécu au changement de scène : ' + G.lumiere);
  const figé = G.lumiere;
  for (let k = 0; k < 20; k++) T.oeilGlace(G, c, pos(milieu), 0, 8);
  assert.equal(G.lumiere, figé, 'un pas nul a changé le lissage de l’œil');
});

test('la galerie reçoit le jour : l’œil n’y bouge pas', () => {
  const G = {};
  const sGalerie = (GALERIE.debut + GALERIE.fin) / 2;
  assert.equal(T.sousLaVoute(c, pos(sGalerie), false), true, 'sous le toit de la galerie');
  assert.equal(T.sousLaVoute(c, pos(sGalerie), true), false, 'mais la galerie n’est pas un intérieur fermé');
  const v = converger(G, sGalerie, 5);
  assert.equal(v, 1, 'l’œil a bougé sous une galerie ouverte : ' + v);
});

test('un circuit sans couvert ne coûte rien et garde l’œil à 1', () => {
  const sans = B.circuit.creer(47, { theme: 'foret', longueur: 3000, nom: 'Sans couvert' });
  const G = {};
  const e = B.circuit.echantillon(sans, 1500);
  for (let k = 0; k < 30; k++) assert.equal(T.oeilGlace(G, sans, [e.x, e.y + 1.2, e.z], 1 / 60, 7), 1);
});