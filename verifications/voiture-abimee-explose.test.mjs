// David, 22/12/2026 : « si la voiture est trop abimé ou crash trop violent elle doit prendre feu et exploser ou
// exploser direct ». Contrats vérifiés ici, sur la simulation de production (sans Chrome ni PhysX) :
// - l'énergie des chocs s'additionne (src/degats.js, fatigue) : à celle d'une casse franche, la voiture prend feu ;
//   la remise en piste ne l'efface pas, le stand si ;
// - le feu que le stand n'éteint pas à temps fait sauter la voiture (src/feu-moteur.js, src/course.js) ;
// - en course, l'explosion est un abandon et l'épave reste ; en arcade, au chrono et en ligne, la voiture revient neuve ;
// - dans la voie des stands, elle brûle sans sauter ; chez l'autre pilote en ligne, on la voit sauter.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const req = createRequire(import.meta.url), ici = path.dirname(fileURLToPath(import.meta.url));
for (const m of ['circuit', 'pneus', 'usure-pneus', 'conduite', 'degats', 'contacts', 'strategie-stands', 'course', 'feu-moteur', 'reseau'])
  req(path.join(ici, '..', 'src', m + '.js'));
const B = globalThis.BITUME, D = B.degats, F = B.feuMoteur, P = F.PARAMS, DT = 1 / 120;
let n = 0;
const verifier = (nom, f) => { f(); n++; console.log('ok ' + nom); };
const GAZ = { gaz: 1, frein: 0, volant: 0, boite: 'auto', aide: 1, guidage: 1 }, FREIN = { ...GAZ, gaz: 0, frein: 1 };

const course = (o = {}) => {
  const co = B.course.creer(B.circuit.creer(11, { theme: 'foret', longueur: 4200 }),
    { mode: 'course', graine: 42, rivaux: 1, tours: 5, ejection: { ia: true, joueur: true }, ...o });
  for (let i = 0; i < 20 / DT && !co.feux.vert; i++) B.course.pas(co, [FREIN], DT);
  assert.ok(co.feux.vert, 'le vert arrive');
  return co;
};
// Un choc de `force` m/s reçu pendant un pas : il passe par la même porte que ceux du rail, des rivaux et des obstacles.
function heurter(co, v, force) {
  const vrai = B.contacts.pas;
  B.contacts.pas = (c, ev) => { for (const x of B.conduite.subirChoc(v.etat, force, { front: true })) { x.id = v.id; ev.push(x); } return vrai(c, ev); };
  v.etat.immunite = 0;
  try { return B.course.pas(co, [FREIN], DT).slice(); } finally { B.contacts.pas = vrai; }
}
const passer = (co, secondes, cmd = FREIN, fin = () => false) => {
  const ev = [];
  for (let i = 0; i < Math.round(secondes / DT); i++) { for (const x of B.course.pas(co, [cmd], DT)) ev.push({ ...x, t: (i + 1) * DT }); if (fin(ev)) break; }
  return ev;
};
const de = (ev, v, type) => ev.filter(x => x.id === v.id && x.type === type);

verifier('l’énergie des chocs s’additionne jusqu’au feu ; la santé baisse à chaque choc', () => {
  for (const [force, coups] of [[29, 2], [20, 3], [15, 4], [10, 9], [5, 36]]) {
    const d = D.creer(); let ruine = 0, sante = 1;
    for (let k = 1; k <= coups; k++) {
      const ev = D.choc(d, force, { front: true }) || [];
      assert.ok(!ev.some(x => x.type === 'casse'), force + ' m/s n’est pas une casse franche');
      const s = D.sante(d); assert.ok(s < sante, force + ' m/s, choc ' + k + ' : ' + s); sante = s;
      if (!ruine && ev.some(x => x.type === 'ruine')) ruine = k;
    }
    assert.equal(ruine, coups, force + ' m/s : à bout au choc ' + ruine);
    assert.ok(sante <= .5, 'au feu, la voiture est très abîmée : ' + sante);
  }
  const d = D.creer();
  for (let k = 0; k < 500; k++) D.choc(d, 1.9);
  assert.equal(d._fatigue, 0, 'frôler ne fatigue pas la caisse');
});

verifier('la remise en piste garde la fatigue, le stand l’efface', () => {
  const d = D.creer(); D.choc(d, 20, { front: true });
  const f = d._fatigue; D.reparerUrgence(d); assert.equal(d._fatigue, f);
  D.reparer(d); assert.equal(d._fatigue, 0); assert.equal(D.sante(d), 1);
});

verifier('en course : trop abîmée, elle prend feu, puis saute ; abandon, épave, une seule explosion', () => {
  const co = course(), v = co.joueur, e = v.etat;
  for (let k = 0; k < 8; k++) { const ev = heurter(co, v, 10); assert.ok(!de(ev, v, 'ruine').length && !(e.feu > 0), 'feu trop tôt au choc ' + k); }
  const ev = heurter(co, v, 10);
  assert.equal(de(ev, v, 'ruine').length, 1); assert.ok(!de(ev, v, 'ruine')[0].deja);
  assert.ok(e.feu >= P.feuChoc && e.feuChoc, 'feu ' + e.feu);
  assert.ok(de(heurter(co, v, 10), v, 'ruine')[0].deja, 'un choc de plus pendant le feu ne l’annonce pas de nouveau');
  const suite = passer(co, 60, FREIN, l => de(l, v, 'abandon').length > 0), saut = de(suite, v, 'explosion');
  assert.equal(saut.length, 1);
  assert.ok(saut[0].t > 15 && saut[0].t < 45, 'explosion ' + saut[0].t.toFixed(1) + ' s après le feu');
  assert.equal(v.abandon, true); assert.equal(v.causeAbandon, 'explosion'); assert.ok(e.epave, 'épave');
  assert.equal(e.explosions, 1);
  assert.equal(de(passer(co, 20), v, 'explosion').length, 0, 'une épave ne saute pas deux fois');
  assert.equal(e.repositionnements || 0, 0, 'l’épave reste où elle est');
});

verifier('en course : pied au plancher après une casse, elle saute en une vingtaine de secondes au plus', () => {
  const co = course(), v = co.joueur;
  heurter(co, v, 33);
  assert.ok(v.etat.feu > P.feuChoc && !v.abandon);
  const saut = de(passer(co, 60, GAZ, l => de(l, v, 'explosion').length > 0), v, 'explosion')[0];
  assert.ok(saut && saut.t > 10 && saut.t < 25, 'explosion à ' + saut?.t.toFixed(1) + ' s');
});

verifier('un rival conduit par l’ordinateur suit la même règle', () => {
  const co = course(), v = co.voitures.find(x => !x.joueur);
  for (let k = 0; k < 9; k++) heurter(co, v, 10);
  assert.ok(v.etat.feu > 0);
  passer(co, 60, FREIN, l => de(l, v, 'abandon').length > 0);
  assert.equal(v.causeAbandon, 'explosion');
});

for (const [nom, options] of [['en arcade', { ejection: { ia: true, joueur: false } }], ['au chrono', { mode: 'chrono', rivaux: 0, ejection: undefined }]])
  verifier(nom + ' : elle saute puis revient en piste, neuve et éteinte', () => {
    const co = course(options), v = co.joueur, e = v.etat;
    for (let k = 0; k < 9; k++) heurter(co, v, 10);
    assert.ok(e.feu > 0);
    const suite = passer(co, 60, FREIN, l => de(l, v, 'explosion').length > 0);
    assert.equal(de(suite, v, 'explosion').length, 1); assert.equal(v.abandon, false); assert.ok(!e.epave);
    const apres = passer(co, 40);
    assert.equal(de(apres, v, 'explosion').length, 0, 'sans nouveau choc, elle ne saute plus');
    assert.equal(e.feu, 0); assert.equal(F.puissance(e), 1); assert.equal(D.sante(v.degats), 1);
    assert.ok(!e.recuperation && !e.explosee);
  });

verifier('dans la voie des stands, elle brûle sans sauter ; ressortie sans être éteinte, elle saute', () => {
  const co = course(), v = co.joueur, e = v.etat;
  passer(co, 5.5);   // la voie n'ouvre qu'après cinq secondes de course
  F.enflammer(e, P.chocFeu); e.feu = 1; e.brasier = P.brasierCircuit - .01;
  const c = co.c, S = c.stands; assert.ok(S, 'circuit sans stand');
  const poser = () => Object.assign(e, { s: S.debut + 20, d: S.d, v: 0, psi: 0, beta: 0, omega: 0 });
  poser(); passer(co, .1);
  assert.equal(e.stands?.phase, 'voie');
  assert.equal(de(passer(co, 5), v, 'explosion').length, 0);
  assert.ok(e.brasier >= P.brasierCircuit, 'le brasier a dépassé son terme dans la voie');
  Object.assign(e, { s: 1000, d: 0, v: 0, stands: null });
  assert.equal(de(passer(co, 1), v, 'explosion').length, 1);
});

verifier('en ligne : l’autre machine voit la voiture sauter une fois', () => {
  const joindre = B.reseau.stands.joindre, lire = B.reseau.stands.lire;
  const humains = local => ({ noms: ['A', 'B'], locaux: [local], hote: local === 0, enLigne: true });
  const chezA = course({ humains: humains(0), ejection: undefined }), chezB = course({ humains: humains(1), ejection: undefined });
  const v = chezA.voitures[0], vue = chezB.voitures[0];
  assert.ok(!v.distant && vue.distant);
  heurter(chezA, v, 38);
  assert.equal(v.etat.explosions, 1); assert.equal(v.abandon, false, 'en ligne, la voiture revient en piste');
  const paquet = { voitures: [[0]] }; joindre(paquet, chezA); lire(paquet, chezB, [0]);
  assert.equal(de(passer(chezB, .5), vue, 'explosion').length, 1);
  joindre(paquet, chezA); lire(paquet, chezB, [0]);
  assert.equal(de(passer(chezB, .5), vue, 'explosion').length, 0, 'le même saut ne se rejoue pas');
});

verifier('la jauge arrive à zéro quand la voiture saute, sans toucher à la puissance', () => {
  const e = { feu: 1, brasier: 0 }, puissances = [];
  let avant = 1, saute = false;
  for (let k = 0; k < 120 * 9 && !saute; k++) {
    saute = F.bruler(e, 1 / 120, 1, false); puissances.push(F.puissance(e));
    const j = F.jauge(e); assert.ok(j <= avant + 1e-12 && j <= F.sante(e), 'la jauge remonte'); avant = j;
  }
  assert.ok(saute && Math.round(100 * avant) === 0, `jauge à ${avant} au moment du saut`);
  const loi = (1 - P.perte) * (1 - e.brasier / P.brasier);
  assert.ok(Math.abs(Math.min(...puissances) - loi) < 1e-9 && loi > P.secours, 'la puissance garde sa loi');
  // Route sans fin : quinze secondes, la jauge suit la loi d'origine ; moteur froid ou éteint : rien ne change.
  const r = { feu: 1, brasier: 7.5 }; assert.equal(F.jauge(r, true), F.sante(r)); assert.ok(F.jauge(r, true) > F.jauge(r));
  assert.equal(F.jauge({ feu: 0, integriteMoteur: .4 }), .4); assert.equal(F.jauge({}), 1);
});

console.log(n + ' contrôles : voiture trop abîmée, feu et explosion');
