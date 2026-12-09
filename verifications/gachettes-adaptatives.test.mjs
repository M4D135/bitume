// Gâchettes adaptatives (lot L9 du 9 décembre 2026) : les gâchettes vibrantes ne sont commandées que
// si le navigateur les offre (Gamepad Haptics, « trigger-rumble »). Détection de capacité, repli
// silencieux vers dual-rumble puis pulse, et silence complet quand la manette n'expose rien — jamais
// d'exception, jamais de blocage. src/vibrations.js est lu tel quel : ce lot ne le change pas.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const ici = path.dirname(fileURLToPath(import.meta.url));
createRequire(import.meta.url)(path.join(ici, '..', 'src', 'vibrations.js'));
const V = globalThis.BITUME.vibrations;

let nbOk = 0;
const attente = [];
function verifier(nom, f) {
  attente.push((async () => {
    try { await f(); nbOk++; console.log('ok  ' + nom); }
    catch (e) { console.error('KO  ' + nom); console.error(e); process.exit(1); }
  })());
}

const sig = () => ({ faible: .2, fort: .35, gachetteG: .45, gachetteD: .6 });
const pad = (vibrationActuator, hapticActuators) => ({ connected: true, index: 0, id: 'fausse-manette', vibrationActuator, hapticActuators });

verifier('le navigateur offre trigger-rumble : la route l’est, les gâchettes portent blocage et patinage', () => {
  const appels = [];
  const O = V.creerSortie();
  V.affecter(O, pad({ effects: ['trigger-rumble', 'dual-rumble'], type: 'vibration',
    playEffect(type, o) { appels.push({ type, o }); return Promise.resolve('complete'); } }));
  assert.equal(O.routes[0].mode, 'trigger-rumble', 'la capacité offerte prime');
  V.envoyer(O, sig(), 1000);
  assert.equal(appels.length, 1);
  assert.equal(appels[0].type, 'trigger-rumble');
  assert.equal(appels[0].o.leftTrigger, .45, 'gâchette gauche : blocage');
  assert.equal(appels[0].o.rightTrigger, .6, 'gâchette droite : patinage');
  assert.equal(appels[0].o.strongMagnitude, .35);
  assert.equal(appels[0].o.weakMagnitude, .2);
});

verifier('pas de trigger-rumble offert : repli silencieux sur dual-rumble, sans champs gâchette', () => {
  const appels = [];
  const O = V.creerSortie();
  V.affecter(O, pad({ effects: ['dual-rumble'], type: 'vibration',
    playEffect(type, o) { appels.push({ type, o }); return Promise.resolve('complete'); } }));
  assert.equal(O.routes[0].mode, 'dual-rumble');
  V.envoyer(O, sig(), 1000);
  assert.equal(appels[0].type, 'dual-rumble');
  assert.equal(appels[0].o.leftTrigger, undefined, 'une manette sans gâchettes adaptatives n’est pas forcée');
  assert.equal(appels[0].o.strongMagnitude, .35);
});

verifier('ancien actuateur sans effects ni type : la manette standard garde dual-rumble', () => {
  const appels = [];
  const O = V.creerSortie();
  V.affecter(O, pad({ playEffect(type, o) { appels.push(type); return Promise.resolve('complete'); } }));
  assert.equal(O.routes[0].mode, 'dual-rumble');
  V.envoyer(O, sig(), 1000);
  assert.deepEqual(appels, ['dual-rumble']);
});

verifier("type déclaré inconnu et pas d'effects : rien n'est joué, sans exception", () => {
  const O = V.creerSortie();
  V.affecter(O, pad({ type: 'inconnu', playEffect() { return Promise.resolve('complete'); } }));
  assert.equal(O.routes.length, 0);
  assert.doesNotThrow(() => V.envoyer(O, sig(), 1000));
});

verifier('seuls des actionneurs pulse : route pulse, amplitude unique', () => {
  const appels = [];
  const O = V.creerSortie();
  V.affecter(O, pad(undefined, [{ pulse(a, b) { appels.push([a, b]); return Promise.resolve('complete'); } }]));
  assert.equal(O.routes[0].mode, 'pulse');
  V.envoyer(O, sig(), 1000);
  assert.equal(appels.length, 1);
  assert.ok(appels[0][0] > 0 && appels[0][0] <= 1);
});

verifier('manette sans haptique aucune : silence complet, aucune exception, arrêts sans effet', () => {
  const O = V.creerSortie();
  assert.equal(V.affecter(O, pad(undefined, [])), true);
  assert.equal(O.routes.length, 0, 'rien à détecter, rien à jouer');
  assert.doesNotThrow(() => V.envoyer(O, sig(), 1000));
  assert.doesNotThrow(() => V.envoyer(O, sig(), 2000));
  assert.doesNotThrow(() => V.arreter(O));
  assert.equal(O.active, false);
  assert.doesNotThrow(() => V.affecter(O, null), 'débranchement : silencieux');
});

verifier('« not-supported » réponse : la route suivante reprend la main, sans bruit', () => {
  const appels = [];
  const O = V.creerSortie();
  V.affecter(O, pad({ effects: ['trigger-rumble', 'dual-rumble'],
    playEffect(type) {
      appels.push(type);
      return type === 'trigger-rumble' ? Promise.resolve('not-supported') : Promise.resolve('complete');
    } }));
  assert.equal(O.routes[0].mode, 'trigger-rumble');
  V.envoyer(O, sig(), 1000);
  assert.equal(appels[0], 'trigger-rumble');
  return Promise.resolve().then(() => {
    assert.equal(O.routes[O.route].mode, 'dual-rumble', 'le repli est choisi tout seul : la route suivante');
    V.envoyer(O, sig(), 2000);
    assert.equal(appels[1], 'dual-rumble');
  });
});

verifier('erreur NotSupportedError à l’appel : même repli silencieux', async () => {
  const O = V.creerSortie();
  const actuateur = { effects: ['trigger-rumble'], playEffect() { const e = new Error('non'); e.name = 'NotSupportedError'; return Promise.reject(e); } };
  V.affecter(O, pad(actuateur));
  V.envoyer(O, sig(), 1000);
  await new Promise(r => setTimeout(r, 0));
  assert.ok(!O.routes[O.route] || O.routes[O.route].mode !== 'trigger-rumble', 'la route refusée est abandonnée');
});

verifier('deux manettes : chaque sortie garde sa propre détection de capacité', () => {
  const appelsA = [], appelsB = [];
  const A = V.creerSortie(), B = V.creerSortie();
  V.affecter(A, { connected: true, index: 0, id: 'a', vibrationActuator: { effects: ['trigger-rumble'], playEffect(t, o) { appelsA.push(t); return Promise.resolve('complete'); } } });
  V.affecter(B, { connected: true, index: 1, id: 'b', vibrationActuator: { effects: ['dual-rumble'], playEffect(t, o) { appelsB.push(t); return Promise.resolve('complete'); } } });
  V.envoyer(A, sig(), 1000);
  V.envoyer(B, sig(), 1000);
  assert.deepEqual(appelsA, ['trigger-rumble']);
  assert.deepEqual(appelsB, ['dual-rumble']);
});

await Promise.all(attente);
console.log('\ngachettes-adaptatives : ' + nbOk + '/9 vert');