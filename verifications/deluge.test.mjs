// Déluge (David, 28/11 : « pluie plus intense il faut au moins 3 niveauw de pluie dont un vraiment enervé ») : la pluie
// au plus fort plus la furie. Deux fois plus de gouttes, plus longues et plus couchées par des rafales, un ciel d'orage
// avec des éclairs toute la course, une piste noyée plus vite. Sans furie, rien ne change.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { pluieMesuree } from './helpers/projection-pluie.mjs';
for (const m of ['meteo', 'conditions-course']) await import(fileURLToPath(new URL('../src/' + m + '.js', import.meta.url)));
const B = globalThis.BITUME, M = B.meteo, C = B.conditionsCourse;
let n = 0;
const verifier = (nom, f) => { f(); n++; console.log('ok ' + nom); };

// la météo du départ, comme meteoPourConditions de jeu.js
function meteoFixe(force) {
  const m = M.pour('pluie');
  m.pluie = m.pluieFixe = C.FORCES_PLUIE[force];
  const furie = C.FURIES_PLUIE[force] || 0;
  if (furie > 0) { m.furie = furie; m.phase = 'orage'; m.nuage = 1; m.prochainEclair = 1.6; }
  return m;
}
function rouler(m, secondes, pas = .1) {
  const S = { meteo: m }, eclairs = [], vents = [];
  // comme jeu.js : un éclair vient de tomber quand le suivant est fixé et que la lueur brille encore
  let suivant = m.prochainEclair;
  for (let i = 0; i < Math.round(secondes / pas); i++) {
    M.avancer(S, pas);
    if (m.prochainEclair !== suivant && m.eclair > .3) eclairs.push(m.t);
    suivant = m.prochainEclair; vents.push(Math.hypot(m.ventX, m.ventZ));
  }
  return { eclairs, vents };
}

verifier('le réglage : cinq forces, le déluge au plus fort avec la furie, l’ancienne très forte sans', () => {
  assert.deepEqual(Object.keys(C.FORCES_PLUIE), ['fine', 'moderee', 'forte', 'tres_forte', 'deluge']);
  assert.equal(C.FORCES_PLUIE.deluge, 1);
  assert.equal(C.normaliserForcePluie('deluge'), 'deluge');
  assert.equal(C.normaliserForcePluie('n’importe quoi'), 'forte');
  for (const f of ['fine', 'moderee', 'forte', 'tres_forte']) assert.equal(C.FURIES_PLUIE[f], 0, f);
  assert.equal(C.FURIES_PLUIE.deluge, 1);
  const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
  assert.match(html, /name="forcePluie" value="deluge"><span>Déluge<\/span>/, 'le choix Déluge au menu');
  const jeu = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
  assert.ok(jeu.includes("deluge: 'déluge'") && jeu.includes("'tempête de neige'"), 'nom de la météo annoncée');
});

verifier('le vent du jeu : sans furie, les formules d’origine ; avec, la dérive reste l’intégrale exacte du vent', () => {
  const v = [0, 0, 0, 0];
  for (const t of [0, .5, 3.7, 41.2, 600]) {
    M.ventJeu(t, 0, v);
    assert.ok(Math.abs(v[0] - (1.8 + .9 * Math.sin(t * .61) + .5 * Math.sin(t * 1.47))) < 1e-12);
    assert.ok(Math.abs(v[1] - (.55 + .35 * Math.cos(t * .43))) < 1e-12);
    assert.ok(Math.abs(v[2] - (1.8 * t + .9 / .61 * (1 - Math.cos(t * .61)) + .5 / 1.47 * (1 - Math.cos(t * 1.47)))) < 1e-9);
    assert.ok(Math.abs(v[3] - (.55 * t + .35 / .43 * Math.sin(t * .43))) < 1e-9);
  }
  const a = [0, 0, 0, 0], b = [0, 0, 0, 0], h = 1e-4;
  for (const furie of [0, .5, 1]) for (const t of [.3, 7.9, 33.3, 250]) {
    M.ventJeu(t, furie, v); M.ventJeu(t - h, furie, a); M.ventJeu(t + h, furie, b);
    assert.ok(Math.abs((b[2] - a[2]) / (2 * h) - v[0]) < 1e-5, 'dérive X à ' + t);
    assert.ok(Math.abs((b[3] - a[3]) / (2 * h) - v[1]) < 1e-5, 'dérive Z à ' + t);
  }
  M.ventJeu(0, 1, v); assert.equal(v[2], 0); assert.equal(v[3], 0);
});

verifier('le ciel du déluge : orage fixe, éclairs toute la course, rafales, piste noyée plus vite', () => {
  const tres = meteoFixe('tres_forte'), deluge = meteoFixe('deluge');
  const rt = rouler(tres, 60), rd = rouler(deluge, 60);
  assert.equal(tres.pluie, 1); assert.equal(deluge.pluie, 1); assert.equal(deluge.phase, 'orage');
  assert.equal(rt.eclairs.length, 0, 'pas d’éclair sous la très forte pluie');
  assert.ok(rd.eclairs.length >= 7 && rd.eclairs.length <= 22, 'éclairs du déluge : ' + rd.eclairs.length);
  const moyenne = l => l.reduce((a, x) => a + x, 0) / l.length;
  assert.ok(moyenne(rd.vents) > 3 * moyenne(rt.vents), 'rafales : ' + moyenne(rd.vents).toFixed(1) + ' contre ' + moyenne(rt.vents).toFixed(1));
  assert.ok(Math.max(...rd.vents) > 12, 'une vraie rafale');
  const t2 = meteoFixe('tres_forte'), d2 = meteoFixe('deluge');
  rouler(t2, 8); rouler(d2, 8); // avant que le déluge ne sature la piste
  assert.ok(d2.mouille > 1.5 * t2.mouille, 'piste noyée : ' + d2.mouille.toFixed(3) + ' contre ' + t2.mouille.toFixed(3));
  const at = M.ambiance(t2), ad = M.ambiance(d2);
  assert.ok(Math.abs(at.pluie - .72) < 1e-9 && ad.pluie === 1, 'brouillard de pluie au plus fort');
  assert.ok(ad.nuage > at.nuage && Math.abs(ad.nuage - 1) < 1e-9, 'ciel noir');
});

// toile factice : traits envoyés à la présentation
function toile(w = 1280, h = 720) {
  const traits = [];
  const ctx = { chemin: [], setTransform() {}, clearRect() { traits.length = 0; }, beginPath() { this.chemin = []; },
    moveTo(x, y) { this.point = [x, y]; }, lineTo(x, y) { this.chemin.push([...this.point, x, y]); }, stroke() { traits.push(...this.chemin); } };
  return { canvas: { width: 0, height: 0, style: {}, clientWidth: w, clientHeight: h, getContext: () => ctx }, traits };
}
function image(m, palier = 'high', t0 = 12) {
  const s = toile(), p = pluieMesuree(M, s.canvas), cam = { pos: [0, 1.2, 0], yaw: 0, pitch: -.02, roll: 0, fov: 60 };
  let stats;
  for (let i = 0; i < 4; i++) { s.traits.length = 0; m.t = t0 + i / 60; stats = { ...p.dessiner(m, cam, 1 / 60, { dpr: 1, palier }) }; }
  const longueurs = s.traits.map(([a, b, c, d]) => Math.hypot(c - a, d - b));
  const pentes = s.traits.filter(([a, b, c, d]) => Math.abs(d - b) > .5).map(([a, b, c, d]) => Math.abs(c - a) / Math.abs(d - b));
  const med = l => [...l].sort((x, y) => x - y)[Math.floor(l.length / 2)];
  return { stats, n: s.traits.length, longueur: med(longueurs), pente: med(pentes) };
}

verifier('la pluie projetée du déluge : deux fois plus de gouttes, plus longues, plus couchées ; la très forte inchangée', () => {
  const tres = image(meteoFixe('tres_forte')), deluge = image(meteoFixe('deluge'));
  assert.equal(tres.stats.candidats, M.GOUTTES.high, 'la très forte garde son budget');
  assert.equal(deluge.stats.candidats, Math.min(M.GOUTTES_MAX, 2 * M.GOUTTES.high));
  assert.ok(deluge.n > 1.6 * tres.n, 'traits : ' + deluge.n + ' contre ' + tres.n);
  assert.ok(deluge.longueur > 1.25 * tres.longueur, 'longueur médiane : ' + deluge.longueur.toFixed(1) + ' contre ' + tres.longueur.toFixed(1));
  // les rafales vont et viennent : la pente se juge sur une minute
  const pente = force => { let somme = 0; for (let k = 0; k < 12; k++) somme += image(meteoFixe(force), 'high', 2 + k * 5).pente; return somme / 12; };
  const pt = pente('tres_forte'), pd = pente('deluge');
  assert.ok(pd > 2 * pt, 'pente moyenne : ' + pd.toFixed(2) + ' contre ' + pt.toFixed(2));
  const bas = image(meteoFixe('deluge'), 'low');
  assert.equal(bas.stats.candidats, 2 * M.GOUTTES.low, 'palier bas : son budget doublé');
});

verifier('le son : la pluie dosée par sa force et étouffée à l’abri, un tonnerre après chaque éclair', () => {
  const son = readFileSync(new URL('../src/son.js', import.meta.url), 'utf8');
  assert.ok(/case 'tonnerre':/.test(son) && /function tonnerre\(t, distance\)/.test(son) && /function pluie\(force, furie, abri\)/.test(son));
  assert.ok(/foule, pluie, climat, preparerClimat, suspendre/.test(son), 'pluie exportée');
  const jeu = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
  assert.ok(jeu.includes("son.evenement('tonnerre', { distance: loin, delai: .25 + loin * 2.8 })") && jeu.includes('son.pluie(liquide'));
});

// La visière : en conduite, c'est elle qui montre le déluge (la pluie projetée y est coupée, une seule couche).
const { createRequire } = await import('node:module');
const require = createRequire(import.meta.url);
require('../src/vitre.js'); require('../src/visiere-optique.js');
const V = B.vitre, O = B.visiereOptique;
const lentille = (ajout = {}) => ({ qualite: 'high', actif: true, pluie: 1, neige: 0, embruns: 0, vitesse: 0, intensite: 1, cockpit: true, ...ajout });
const avancerOptique = (e, c, s, hz = 60) => { for (let i = 0; i < Math.round(s * hz); i++) O.avancerEtat(e, 1 / hz, c); };

verifier('la visière sans furie : rien ne change, au bit près', () => {
  for (const vitesse of [0, 45, 90]) {
    const a = O.creerEtat({ graine: 3 }), b = O.creerEtat({ graine: 3 });
    avancerOptique(a, lentille({ vitesse }), 6); avancerOptique(b, lentille({ vitesse, furie: 0 }), 6);
    assert.deepEqual([a.eau, a.film, a.nbGouttes, a.depots.stats.depotsEau], [b.eau, b.film, b.nbGouttes, b.depots.stats.depotsEau]);
    assert.deepEqual(Array.from(a.gouttesUniformes), Array.from(b.gouttesUniformes));
  }
});

verifier('la visière sous le déluge : plus d’eau et de film que l’air ne chasse plus, plus de gouttes qui ruissellent', () => {
  for (const vitesse of [0, 70]) {
    const t = O.creerEtat({ graine: 5 }), d = O.creerEtat({ graine: 5 });
    avancerOptique(t, lentille({ vitesse }), 12); avancerOptique(d, lentille({ vitesse, furie: 1 }), 12);
    assert.ok(d.eau > 1.3 * t.eau, vitesse + ' m/s, eau : ' + d.eau.toFixed(2) + ' contre ' + t.eau.toFixed(2));
    assert.ok(d.film > 1.6 * t.film, vitesse + ' m/s, film : ' + d.film.toFixed(2) + ' contre ' + t.film.toFixed(2));
    assert.ok(d.depots.stats.depotsEau > 1.8 * t.depots.stats.depotsEau, 'dépôts : ' + d.depots.stats.depotsEau + ' contre ' + t.depots.stats.depotsEau);
    assert.ok(d.nbGouttes <= O.MAX_GOUTTES_MOBILES);
  }
  // à l'arrêt, la part des gouttes qui glissent (ruissellement)
  const glisse = furie => { const e = O.creerEtat({ graine: 9 }); avancerOptique(e, lentille({ furie }), 20);
    const vivantes = e.depots.gouttes.filter(p => p.vivant); return vivantes.filter(p => p.glisse === 1).length / vivantes.length; };
  assert.ok(glisse(1) > glisse(0) + .15, 'ruissellement : ' + glisse(1).toFixed(2) + ' contre ' + glisse(0).toFixed(2));
  // sous la neige, pas de furie
  const n0 = O.creerEtat({ graine: 2 }), n1 = O.creerEtat({ graine: 2 });
  avancerOptique(n0, lentille({ pluie: 0, neige: 1 }), 5); avancerOptique(n1, lentille({ pluie: 0, neige: 1, furie: 1 }), 5);
  assert.deepEqual([n0.eau, n0.neige, n0.film], [n1.eau, n1.neige, n1.film]);
});

verifier('le repli 2D de la visière suit le même déluge', () => {
  // toile 2D factice : sans document ni WebGPU, la visière garde son chemin Canvas2D
  const toile2D = () => { const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : () => {}, set: (o, k, v) => { o[k] = v; return true; } });
    return { width: 1280, height: 720, clientWidth: 1280, clientHeight: 720, style: {}, getContext: () => ctx }; };
  const sim = furie => { const e = V.creer(toile2D()), c = lentille({ furie, vitesse: 30 });
    for (let i = 0; i < 600; i++) V.mettreAJour(e, 1 / 60, c);
    assert.equal(e.stats.backend, 'canvas2d'); return [e.stats.depotsEau, e.stats.gouttes]; };
  assert.deepEqual(sim(0), sim(undefined));
  const [tres, gt] = sim(0), [deluge, gd] = sim(1);
  assert.ok(deluge > 1.8 * tres, 'dépôts 2D : ' + deluge + ' contre ' + tres);
  assert.ok(gd > gt && gd <= V.BUDGETS.ultra.gouttes, 'gouttes 2D : ' + gd + ' contre ' + gt);
});

// David, 28/11 : « ça fait trop quadrillage regulier les gouttes sur ecran, faudra rendre ça plus realiste random ».
// Le rendu se juge sur image (tools/qualifier-visiere-webgpu.mjs et sa référence visiere-0357.json) ; ici, la forme du
// semis : une goutte posée n'importe où dans sa cellule, les quatre cellules voisines lues, sans dérivée dans la boucle.
verifier('les perles de la visière : semis au hasard, plus en trame', () => {
  const source = readFileSync(new URL('../src/visiere-optique.js', import.meta.url), 'utf8');
  const corps = source.slice(source.indexOf('fn perlesGeneration('), source.indexOf('fn perles('));
  assert.ok(corps.includes('let q=tourner(positionSource(p,tr)/cellule,rot);'), 'grille tournée par génération');
  assert.ok(corps.includes('for(var k=0u;k<4u;k++){') && corps.includes('let base=floor(q-.5);'), 'quatre cellules voisines');
  assert.ok(corps.includes('let place=h22(id+couche*7.9+graine+41.3);') && corps.includes('let loc=q-id-place;'), 'goutte n’importe où dans sa cellule');
  assert.ok(corps.includes('let axes=min(vec2f(rxCell,ryCell),vec2f(.32));') && corps.includes('if(dot(loc,loc)>.25){'), 'une goutte tient dans la demi-cellule lue');
  assert.ok(corps.includes('let densiteLocale=clamp(densite+(amas-.5)*2.4*densite*(1.-densite),0.,.97);'), 'amas et éclaircies sans perte d’eau');
  assert.ok(corps.includes('let calibre=h21(id+29.7+couche*3.1+graine);'), 'taille tirée à part');
  assert.ok(!/fwidth|dpdx|dpdy/.test(corps), 'aucune dérivée dans une boucle à sorties propres au pixel');
  assert.ok(!corps.includes('bordCellule'), 'plus de goutte rognée au bord de sa cellule');
});

console.log(n + ' contrôles du déluge');
