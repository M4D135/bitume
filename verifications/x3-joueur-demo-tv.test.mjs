// Mission X3 (10/12/2026), démo (partie D.2, facultative) : sur une explosion fatale près de la tête, le
// réalisateur (src/realisateur.js) coupe 4 s sur la caméra TV la plus proche — le poste se replace près de
// l'épave abandonnée (cameraTele de src/jeu.js filme la voiture suivie). Vraie production, fausse course :
// même graine, même séquence de plans (mulberry32, jamais Math.random).
import assert from 'node:assert/strict';
import '../src/realisateur.js';
import { test } from 'node:test';

const B = globalThis.BITUME, R = B.realisateur;

function fausseCourse() {
  const voitures = [0, 1, 2].map(id => ({ id, nom: 'V' + id, numero: id + 1, couleur: [1, 0, 0], livree: {},
    etat: { s: 100, d: 0, v: 30, psi: 0, beta: 0, frein: 0, rapport: 4, feu: 0 },
    progression: 1000 - id * 40, tours: 1, fini: false, abandon: false, position: id + 1, tempsFinal: null }));
  return { c: { longueur: 4000, ouvert: false, depart: 0 }, mode: 'course', phase: 'course', horloge: 10, temps: 10,
    dt: 1 / 120, drapeau: null, toursTotal: 3, difficulte: 1, classement: [0, 1, 2], voitures, joueur: voitures[0],
    graine: 7, feux: { allumes: 0, vert: true }, sansFin: null };
}

test('explosion fatale près de la tête : 4 s sur la caméra TV, sujet l\'épave', () => {
  const real = R.creer(1234), co = fausseCourse();
  const p1 = R.tenir(real, co);
  assert.equal(p1.motif, 'tete', 'le plan normal précède l\'action');
  co.horloge += 1;
  R.signaler(real, co, [{ type: 'abandon', id: 2, cause: 'explosion' }]);
  const p2 = R.tenir(real, co);
  assert.equal(p2.vue, 'tele');
  assert.equal(p2.sujet, 2);
  assert.equal(p2.motif, 'abandon');
  assert.equal(p2.fin - p2.debut, 4, 'quatre secondes');
  assert.equal(p2.debut, co.horloge);
});
test('la tête elle-même éjectée reçoit l\'image ; loin de la tête, pas de coupe', () => {
  const real = R.creer(999), co = fausseCourse();
  R.tenir(real, co);
  co.horloge += 1;
  R.signaler(real, co, [{ type: 'abandon', id: 0, cause: 'explosion' }]);
  const p = R.tenir(real, co);
  assert.equal(p.motif, 'abandon'); assert.equal(p.sujet, 0, 'l\'épave est la tête');
  // une épave loin de la tête (500 m) : la course se regarde normalement
  const loin = fausseCourse(); loin.voitures[2].progression = 500;
  const real2 = R.creer(555);
  const q1 = R.tenir(real2, loin);
  loin.horloge += 1;
  R.signaler(real2, loin, [{ type: 'abandon', id: 2, cause: 'explosion' }]);
  const q2 = R.tenir(real2, loin);
  assert.notEqual(q2.motif, 'abandon', 'pas de coupe sur une épave loin de la tête');
  assert.equal(real2.action, null, 'l\'action est consommée');
  assert.equal(R.PRES_TETE, 150, 'le seuil « près de la tête » est exposé');
});
test('l\'abandon pèse plus que l\'explosion seule ; les causes autres sont ignorées', () => {
  const real = R.creer(4242), co = fausseCourse();
  R.tenir(real, co);
  co.horloge += 1;
  // les deux événements du même pas : l'explosion (force 30) puis l'abandon fatal (force 40)
  R.signaler(real, co, [{ type: 'explosion', id: 2, choc: true }, { type: 'abandon', id: 2, cause: 'explosion' }]);
  const p = R.tenir(real, co);
  assert.equal(p.motif, 'abandon'); assert.equal(p.vue, 'tele'); assert.equal(p.fin - p.debut, 4);
  // une cause qui n'est pas l'explosion : rien
  const real2 = R.creer(4242), co2 = fausseCourse();
  R.tenir(real2, co2);
  co2.horloge += 1;
  R.signaler(real2, co2, [{ type: 'abandon', id: 2, cause: 'feu' }]);
  assert.notEqual(R.tenir(real2, co2).motif, 'abandon');
});
test('un choc fort ordinaire garde sa coupe de 4,2 s ; pas de rafale pendant un plan d\'abandon', () => {
  const real = R.creer(31), co = fausseCourse();
  const p1 = R.tenir(real, co);
  co.horloge += 1;
  R.signaler(real, co, [{ type: 'choc', id: 1, force: 45 }]);
  const p2 = R.tenir(real, co);
  assert.equal(p2.motif, 'action');
  assert.ok(Math.abs(p2.fin - p2.debut - 4.2) < 1e-9, 'quatre secondes virgule deux : ' + (p2.fin - p2.debut));
  assert.notEqual(p2.vue, p1.vue, 'la caméra change');
  assert.ok(['tele', 'sol'].includes(p2.vue));
  // pendant le plan d'abandon, un second abandon ne recoupe pas
  const real2 = R.creer(77), co2 = fausseCourse();
  R.tenir(real2, co2);
  co2.horloge += 1;
  R.signaler(real2, co2, [{ type: 'abandon', id: 2, cause: 'explosion' }]);
  const a = R.tenir(real2, co2);
  assert.equal(a.motif, 'abandon');
  co2.horloge += 1;
  R.signaler(real2, co2, [{ type: 'abandon', id: 1, cause: 'explosion' }]);
  assert.equal(R.tenir(real2, co2), a, 'le plan tient ses 4 s');
});
test('déterminisme : même graine, même séquence de plans, coupe comprise', () => {
  const jouer = graine => {
    const real = R.creer(graine), co = fausseCourse(), plans = [];
    for (let k = 0; k < 900; k++) {
      co.horloge += 1 / 30;
      // les sauts d'horloge vieillissent le plan courant : les coupes d'action sont prises, pas ratées.
      // k = 95 remplace un plan « action » expiré par un plan ordinaire, pour que la coupe fatale de k = 100
      // ne heurte pas le garde « jamais deux actions de suite ».
      if (k === 40) { co.horloge += 2; R.signaler(real, co, [{ type: 'contact', a: 0, b: 1, force: 6 }]); }
      if (k === 95) co.horloge += 6;
      if (k === 100) { co.horloge += 2; R.signaler(real, co, [{ type: 'abandon', id: 2, cause: 'explosion' }]); }
      if (k === 300) { co.horloge += 2; R.signaler(real, co, [{ type: 'choc', id: 1, force: 20 }]); }
      const p = R.tenir(real, co);
      if (!plans.length || plans[plans.length - 1].plan !== p) plans.push({ plan: p, vue: p.vue, sujet: p.sujet, motif: p.motif,
        debut: p.debut, fin: p.fin });
      if (co.drapeau !== null) break;
    }
    return plans.map(x => [x.vue, x.sujet, x.motif, +x.debut.toFixed(6), +x.fin.toFixed(6)]);
  };
  const a = jouer(2026), b = jouer(2026);
  assert.deepEqual(a, b, 'deux passes, une seule séquence');
  assert.ok(a.length >= 5, 'des plans vraiment enchaînés : ' + a.length);
  assert.ok(a.some(x => x[2] === 'abandon'), 'la coupe fatale est dans la séquence');
  assert.ok(a.some(x => x[2] === 'action'), 'les coupes ordinaires aussi');
});