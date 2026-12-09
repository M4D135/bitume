// Correctif des curseurs de maintien de rendu (smoke d'intégration 0.2.454, défaut depuis 0.2.404 :
// db1dfd05). Les deux blocs de src/jeu.js sont extraits du texte ; les curseurs y deviennent des
// paramètres rendus par l'appel — l'état persiste d'un appel au suivant, comme les `let` du module.
// Sans repli à la bascule d'une scène riche vers une scène pauvre, la lecture
// scene.decor.lots[curseur] porte sur undefined et tue chaque frame (712 erreurs en Chrome headless,
// rapport smoke-02454 §4). Ce test rejoue la bascule, vérifie le balayage et la cadence douce, et
// un contrôle négatif prouve qu'il a des dents : le corps SANS correctif lève bien TypeError.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
const ancreDebut = 'if (scene?.decor?.lots?.length && rendu?.preparerLot) {', ancreFin = 'appliquerCarte();';
const debut = source.indexOf(ancreDebut);
const fin = source.indexOf(ancreFin, debut);
assert.ok(debut >= 0, 'le bloc de maintien du décor est présent dans src/jeu.js');
assert.ok(fin > debut, 'le bloc de maintien des glaces est présent dans src/jeu.js');
const corps = source.slice(debut, fin)
  .replace(/curseurMaintienRetro/g, 'cR')
  .replace(/curseurMaintien/g, 'cM');
const usine = (texte) => new Function('scene', 'rendu', 'retro', 'cadenceDouce', 'cM', 'cR',
  texte + '\n  return [cM, cR];');
const pas = usine(corps);

function sceneDe(nL) { return { decor: { lots: Array.from({ length: nL }, () => ({ foret: false })) } }; }
function glacesDe(scene, nR) {
  return { rendu: { preparerLot() {} }, scene, nLots: nR, lots: Array.from({ length: nR }, () => ({ foret: true, prairieProche: true })) };
}
const renduDe = (scene, appels) => ({ preparerLot(i) { appels.push(i); assert.ok(i >= 0 && i < scene.decor.lots.length, 'indice de lot dans les bornes (' + i + ' pour ' + scene.decor.lots.length + ')'); } });

// 1. La bascule du smoke : grande scène (1324 lots, 800 glaces) puis scène pauvre (568 lots, 400 glaces).
{
  const scene = sceneDe(1324), retro = glacesDe(scene, 800), appels = [], rendu = renduDe(scene, appels);
  let cM = 0, cR = 0;
  for (let k = 0; k < 40; k++) [cM, cR] = pas(scene, rendu, retro, false, cM, cR);
  assert.ok(cM > 568, 'le curseur du décor a dépassé la taille de la future scène pauvre (' + cM + ')');
  scene.decor.lots = sceneDe(568).decor.lots;
  retro.nLots = 400; retro.lots = glacesDe(scene, 400).lots;
  appels.length = 0; // seules les appelle après la bascule comptent pour la borne finale
  assert.doesNotThrow(() => { for (let k = 0; k < 5; k++) [cM, cR] = pas(scene, rendu, retro, false, cM, cR); },
    'la bascule grand→petit ne tue plus le rendu');
  assert.ok(cM < 568 && cR < 400, 'curseurs repliés dans les bornes (' + cM + ', ' + cR + ')');
  assert.ok(appels.every(i => i < 568), 'chaque lot préparé était dans les bornes');
}

// 2. Balayage stable : pas exacts (32 décor, 16 glaces hors cadence douce) et repli à la boucle.
{
  const scene = sceneDe(100), retro = glacesDe(scene, 40), appels = [], rendu = renduDe(scene, appels);
  let [cM, cR] = pas(scene, rendu, retro, false, 0, 0);
  assert.equal(cM, 32, 'pasL = 32 hors cadence douce'); assert.equal(cR, 16, 'pasR = 16 hors cadence douce');
  [cM, cR] = pas(scene, rendu, retro, false, cM, cR); assert.equal(cM, 64);
  [cM, cR] = pas(scene, rendu, retro, false, cM, cR); assert.equal(cM, 96);
  [cM, cR] = pas(scene, rendu, retro, false, cM, cR); assert.equal(cM, 28, '96 + 32 se replie à la boucle de 100');
  assert.ok(appels.length > 0 && appels.every(i => i < 100), 'balayage round-robin dans les bornes');
}

// 3. Cadence douce (Route sans fin, jouée ou démo) : pas de 6 et 3 sur de petites scènes, bornes tenues.
{
  const scene = sceneDe(50), retro = glacesDe(scene, 12), appels = [], rendu = renduDe(scene, appels);
  let cM = 0, cR = 0;
  for (let k = 0; k < 30; k++) [cM, cR] = pas(scene, rendu, retro, true, cM, cR);
  assert.ok(cM < 50 && cR < 12, 'curseurs bornés en cadence douce (' + cM + ', ' + cR + ')');
}

// 4. Contrôle négatif : le corps SANS le repli lève bien sur la même bascule — le test a des dents.
{
  const sans = corps.replace(/if \(cM >= nL\) cM = 0;\s*/, '').replace(/if \(cR >= nR\) cR = 0;\s*/, '');
  assert.notEqual(sans, corps, 'le contrôle est bien le corps d’avant correctif');
  const pasSans = usine(sans);
  const scene = sceneDe(1324), retro = glacesDe(scene, 800), rendu = renduDe(scene, []);
  let cM = 0, cR = 0;
  for (let k = 0; k < 40; k++) [cM, cR] = pasSans(scene, rendu, retro, false, cM, cR);
  scene.decor.lots = sceneDe(568).decor.lots;
  retro.nLots = 400; retro.lots = glacesDe(scene, 400).lots;
  assert.throws(() => { for (let k = 0; k < 5; k++) [cM, cR] = pasSans(scene, rendu, retro, false, cM, cR); },
    TypeError, 'sans le repli, la bascule grand→petit tue le rendu (défaut d’origine)');
}

console.log('curseurs de maintien : 4 scénarios réussis (bascule grand→petit du smoke, balayage stable, cadence douce, contrôle négatif)');