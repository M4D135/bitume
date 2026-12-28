// Vérifications du réalisateur de la démo (src/realisateur.js) sur une vraie course de douze voitures menées par l'IA.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const ici = path.dirname(fileURLToPath(import.meta.url)), req = createRequire(import.meta.url);
for (const f of ['circuit', 'conduite', 'course', 'realisateur', 'expressions-pilote']) req(path.join(ici, '..', 'src', f + '.js'));
const B = globalThis.BITUME, R = B.realisateur, DT = 1 / 120;

let compte = 0;
function verifier(nom, f) {
  try { f(); compte++; console.log(`ok  ${nom}`); } catch (e) { console.error(`FAIL ${nom}: ${e.message}`); process.exit(1); }
}

// Une démo entière : la course que lance jeu.js (douze voitures, celle du joueur confiée à l'IA), filmée pas à pas.
function filmer(graineCourse, graineReal, tours) {
  const c = B.circuit.creer(29, { theme: 'cote', longueur: 3600, nom: 'Port-Sable' });
  const co = B.course.creer(c, { mode: 'course', tours, difficulte: 2, rivaux: 11, graine: graineCourse, placeJoueur: 6 });
  co.joueur.ia.hab = 0.965;
  const real = R.creer(graineReal), plans = [], grille = co.classement.slice();
  let vert = -1, drapeau = -1, fin = -1;
  for (let k = 0; k < 120 * 600; k++) {
    B.course.pas(co, B.course.commandesIA(co, co.joueur), DT);
    if (vert < 0 && co.feux.vert) vert = co.horloge;
    if (drapeau < 0 && co.drapeau !== null) drapeau = co.horloge;
    const p = R.tenir(real, co);
    if (!plans.length || plans[plans.length - 1].plan !== p) {
      const s = co.voitures[p.sujet];
      plans.push({ plan: p, vue: p.vue, sujet: p.sujet, debut: p.debut, motif: p.motif, vitesse: s.etat.v, fini: s.fini, position: s.position,
        reste: co.toursTotal * c.longueur - co.voitures[co.classement[0]].progression });
    }
    // fin de la démo comme dans jeu.js : neuf secondes après le drapeau, ou la fin de course si elle vient avant
    if (co.termine || (drapeau >= 0 && co.horloge - drapeau > 9)) { fin = co.horloge; break; }
  }
  return { co, plans, grille, vert, drapeau, fin };
}

const film = filmer(4242, 7, 2);
const { co, plans, grille } = film;
const duree = k => (k + 1 < plans.length ? plans[k + 1].debut : film.fin) - plans[k].debut;

verifier('la course va au bout et le film a des plans', () => {
  assert.ok(film.vert > 0 && film.drapeau > film.vert && film.fin > film.drapeau, JSON.stringify([film.vert, film.drapeau, film.fin]));
  assert.ok(plans.length >= 12, `${plans.length} plans`);
  plans.forEach((p, k) => assert.equal(p.plan.n, k + 1, 'plans numérotés dans l’ordre'));
});

verifier('avant le vert : grille depuis la dernière ligne, puis la tête au bord de la piste', () => {
  assert.deepEqual([plans[0].vue, plans[0].sujet, plans[0].motif], ['aileron', grille[grille.length - 1], 'grille']);
  assert.ok(Math.abs(plans[1].debut - (film.vert + 2.5)) < .02, `coupe ${(plans[1].debut - film.vert).toFixed(2)} s après le vert`);
  assert.deepEqual([plans[1].vue, plans[1].motif], ['tele', 'depart']);
  assert.equal(plans[1].position, 1, 'le plan du départ suit la tête');
});

verifier('jamais deux fois la même caméra de suite, et les quatre servent', () => {
  // le drapeau impose le bord de la piste sur le vainqueur, quelle que soit la caméra d'avant
  for (let k = 1; k < plans.length; k++) if (plans[k].motif !== 'arrivee') assert.notEqual(plans[k].vue, plans[k - 1].vue, `plans ${k} et ${k + 1} : ${plans[k].vue}`);
  for (const v of R.VUES) assert.ok(plans.some(p => p.vue === v), `${v} jamais choisie`);
});

verifier('un plan de course dure de 2 à 10 s, sauf coupe forcée', () => {
  for (let k = 1; k < plans.length; k++) {
    if (plans[k].motif !== 'duel' && plans[k].motif !== 'tete' && plans[k].motif !== 'depart') continue; // grille, sprint, arrivée, honneur : durée imposée
    const d = duree(k), max = R.DUREES[plans[k].vue] + 1, dernier = plans[k + 1] && plans[k + 1].motif === 'arrivee';
    // le plan en cours quand la tête entre dans ses 300 derniers mètres se prolonge jusqu'au drapeau
    if (!dernier) assert.ok(d <= max + .02, `plan ${k + 1} (${plans[k].vue}) : ${d.toFixed(2)} s`);
    assert.ok(plans[k].reste >= 300 - 1, `plan ${k + 1} lancé à ${plans[k].reste.toFixed(0)} m du drapeau`);
    // une coupe avant l'heure : le drapeau tombe, la tête entre dans ses 300 derniers mètres, ou la voiture filmée de près s'arrête
    if (d < 2) assert.ok(plans[k + 1] && (plans[k + 1].motif === 'arrivee' || plans[k + 1].motif === 'sprint' || plans[k].vue === 'cockpit' || plans[k].vue === 'poursuite'), `plan ${k + 1} coupé à ${d.toFixed(2)} s`);
  }
});

verifier('voiture filmée : en course, jamais arrêtée pour une caméra embarquée ou de poursuite', () => {
  for (const p of plans) {
    assert.ok(p.sujet >= 0 && p.sujet < co.voitures.length);
    if (p.motif === 'duel' || p.motif === 'tete') assert.ok(!p.fini, 'voiture déjà arrivée');
    if ((p.vue === 'cockpit' || p.vue === 'poursuite')) assert.ok(p.vitesse > 15, `${p.vue} à ${p.vitesse.toFixed(1)} m/s`);
  }
  assert.ok(new Set(plans.map(p => p.sujet)).size >= 4, 'au moins quatre voitures filmées');
  assert.ok(plans.some(p => p.motif === 'duel'), 'au moins un duel');
});

verifier('au drapeau : on arrive avec la tête, de près ; puis le vainqueur au bord de la piste et vu d’en haut', () => {
  const k = plans.findIndex(p => p.motif === 'arrivee');
  assert.ok(k > 0 && k === plans.length - 2, 'deux derniers plans');
  const vainqueur = co.voitures.filter(v => v.fini).sort((a, b) => a.tempsFinal - b.tempsFinal)[0];
  // le plan qui précède le drapeau suit le futur vainqueur ; s'il a fallu couper, c'est à 300 m, en poursuite ou à bord
  assert.equal(plans[k - 1].sujet, vainqueur.id, 'le plan d’avant suit la tête');
  if (plans[k - 1].motif === 'sprint') {
    assert.ok(plans[k - 1].vue === 'poursuite' || plans[k - 1].vue === 'cockpit');
    assert.ok(plans[k - 1].reste <= 300 && plans[k - 1].reste > 290, `sprint lancé à ${plans[k - 1].reste.toFixed(0)} m`);
  }
  assert.ok(Math.abs(plans[k].debut - film.drapeau) < .02);
  assert.deepEqual([plans[k].vue, plans[k].sujet], ['tele', vainqueur.id]);
  assert.deepEqual([plans[k + 1].vue, plans[k + 1].sujet, plans[k + 1].motif], ['sol', vainqueur.id, 'honneur']);
  assert.ok(Math.abs(duree(k) - 6) < .02);
});

verifier('même course et même graine : mêmes plans ; autre graine : autre film', () => {
  const resume = f => f.plans.map(p => [p.vue, p.sujet, p.debut.toFixed(3)].join(':')).join(' ');
  assert.equal(resume(filmer(4242, 7, 2)), resume(film));
  assert.notEqual(resume(filmer(4242, 8, 2)), resume(film));
});

verifier('un geste réel reste animé sans détourner la démo vers un gros plan pilote', () => {
  const c = B.circuit.creer(29, { theme: 'cote', longueur: 3600 });
  const co = B.course.creer(c, { rivaux: 1, tours: 3, graine: 1 });
  co.phase = 'course'; co.horloge = 10;
  const real = R.creer(7), E = B.expressionsPilote.creer(co.voitures.length, 1);
  R.replier(real, co, 'tele', 0);
  const poses = co.voitures.map((v, id) => ({ x: 0, y: 0, z: id * 3, cap: 0 }));
  const planRoute = real.plan;
  for (let k = 0; k <= 105; k++) {
    const t = k / 60; co.horloge = 10 + t;
    for (let id = 0; id < co.voitures.length; id++) {
      const v = co.voitures[id]; v.etat.v = id ? 30 : 34; v.etat.rapport = 4;
      v.progression = id ? 100 + 30 * t : 96 + 34 * t; poses[id].x = v.progression;
    }
    B.expressionsPilote.actualiser(E, co, poses, co.horloge, true);
    const p = R.tenir(real, co, {}, E);
    assert.notEqual(p.vue, 'pilote'); assert.notEqual(p.motif, 'expression');
    assert.strictEqual(p, planRoute, 'le geste interrompt le plan de route');
  }
  assert.equal(E.pilotes[0].gestesDemo, 1);
  real.sprint = true;
  assert.strictEqual(R.tenir(real, co, {}, E), planRoute, 'le sprint garde la priorité');
});
verifier('aucun catalogue ni repli ne propose un sujet autonome hors du circuit', () => {
  const interdits = ['flore', 'faune', 'pilote', 'roue', 'orbite', 'travelling','helico','panorama','lieu'];
  for (const vue of interdits) {
    assert(!R.VUES.includes(vue)); assert(!R.VUES_CINEMA.includes(vue));
    const c = B.circuit.creer(11, {theme:'foret',longueur:4200}), co = B.course.creer(c,{rivaux:1,tours:2});
    assert.equal(R.replier(R.creer(1),co,vue,0).vue,'tele');
  }
});
verifier('un parcours ouvert déclenche le sprint avant son unique arrivée', () => {
  const c = B.circuit.creer(11, {theme:'foret',longueur:4200}), co = B.course.creer(c,{rivaux:1,tours:3});
  c.ouvert = true; co.phase='course'; co.horloge=50;
  const r=R.creer(1); R.replier(r,co,'tele',co.classement[0]);
  co.voitures[co.classement[0]].progression=c.longueur-200;
  R.tenir(r,co); assert(r.sprint,'le sprint attend encore un deuxième tour inexistant');
});
// Démo de la Route sans fin (28/11) : une voiture, aucune arrivée ; le réalisateur ne lit que la course.
verifier('route sans fin : grille, puis des plans de route qui alternent pendant dix minutes, sans sprint ni drapeau', () => {
  const v = { id: 0, etat: { v: 0, d: 1.2, s: 0 }, fini: false, progression: 0 };
  const co = { horloge: 0, phase: 'grille', joueur: v, voitures: [v], classement: [0], sansFin: {}, drapeau: null, c: { ouvert: true, longueur: 900 } };
  const r = R.creer(5), plans = [];
  const noter = p => { if (plans[plans.length - 1] !== p) plans.push(p); };
  for (; co.horloge < 4; co.horloge += .05) noter(R.tenir(r, co));
  co.phase = 'course';
  const vert = co.horloge;
  for (; co.horloge < 604; co.horloge += .05) {
    v.etat.v = co.horloge > 300 && co.horloge < 312 ? 4 : 52;     // une sortie de route : douze secondes au ralenti
    v.progression = v.etat.s = 52 * co.horloge;                    // bien au-delà de la longueur de la fenêtre
    noter(R.tenir(r, co));
  }
  assert.deepEqual([plans[0].vue, plans[0].motif], ['aileron', 'grille']);
  assert.ok(Math.abs(plans[1].debut - vert - 2.5) < .06, 'la grille tient 2,5 s après le vert : ' + (plans[1].debut - vert).toFixed(2));
  const route = plans.slice(1);
  assert.ok(route.length > 80, route.length + ' plans');
  for (let k = 0; k < route.length; k++) {
    assert.equal(route[k].motif, 'route');
    assert.ok(R.VUES_ROUTE.includes(route[k].vue), route[k].vue);
    if (k) assert.notEqual(route[k].vue, route[k - 1].vue, 'deux fois ' + route[k].vue);
    const fin = k + 1 < route.length ? route[k + 1].debut : co.horloge;
    assert.ok(fin - route[k].debut < 8.5, 'plan de ' + (fin - route[k].debut).toFixed(1) + ' s');
    if (route[k].debut > 301.6 && route[k].debut < 312) assert.ok(!R.PORTEES.has(route[k].vue), 'voiture lente filmée de près');
  }
  for (const vue of R.VUES_ROUTE) assert.ok(route.some(p => p.vue === vue), vue + ' jamais choisie');
  assert.equal(r.sprint, false);
});
verifier('démo de course, un seul poste pour douze passages puis au moins 2,6 s et 85 m de recul', () => {
  for (const ouvert of [false, true]) {
    const voitures = Array.from({ length: 12 }, (_, id) => ({
      id, etat: { v: 40, d: 0, s: 0 }, progression: 150 - 5 * id, tours: 0, position: id + 1
    }));
    const co = { voitures, c: { ouvert, longueur: 3000 }, classement: voitures.map(v => v.id),
      horloge: 0, phase: 'grille', drapeau: null, toursTotal: 3 };
    const r = R.creer(15, { passageUnique: true });
    const voir = t => { co.horloge = t; return R.tenir(r, co); };
    voir(0); co.phase = 'course'; voir(1);
    const plan = voir(3.51);
    assert.equal(plan.vue, 'tele');
    const s = ouvert ? 150 : 5;
    plan.passage.poste = { s };
    const placer = (i, d) => { voitures[i].etat.s = (s + d + 3000) % 3000; };
    for (const v of voitures) placer(v.id, -30 - 5 * v.id);
    for (let i = 0; i < 11; i++) {
      placer(i, 110);
      R.signaler(r, co, [{ type: 'choc', id: 2, force: 10 }]);
      assert.equal(voir(4 + i), plan);
    }
    assert.equal(voir(18), plan);
    placer(11, 6); assert.equal(voir(19), plan);
    placer(11, 83); assert.equal(voir(22), plan);
    placer(11, 97); assert.notEqual(voir(22.1), plan);
    for (let t = 23; t < 180; t++) {
      if (t === 30) R.signaler(r, co, [{ type: 'explosion', id: 2 }]);
      if (t === 160) { co.drapeau = t; voitures[0].fini = true; voitures[0].tempsFinal = t; }
      assert.ok(!['tele', 'sol'].includes(voir(t).vue), 'second passage à ' + t);
    }
  }
});
verifier('la démo laisse le dernier moteur décroître sans attendre épaves, stands et abandons', () => {
  const voitures = [0, 1, 2, 3, 4].map(id => ({ id, etat: { v: 50, d: 0, s: 0 }, progression: 0, tours: 0 }));
  const co = { voitures, classement: [0, 1, 2, 3, 4], toursTotal: 2, c: { longueur: 3000 }, horloge: 0, phase: 'grille', drapeau: null };
  const r = R.creer(8, { passageUnique: true });
  const voir = t => { co.horloge = t; return R.tenir(r, co); };
  voir(0); co.phase = 'course'; voir(1);
  const p = voir(4);
  p.passage.poste = { s: 100 };
  voitures[1].abandon = true; voitures[2].etat.stands = {}; voitures[3].etat.epave = true; voitures[4].etat.v = 0;
  assert.equal(voir(5), p);
  voitures[0].etat.s = 110; assert.equal(voir(10), p);
  voitures[0].etat.s = 210; assert.equal(voir(12.59), p); assert.notEqual(voir(12.61), p);
});
console.log(`${compte} vérifications réussies`);
