// Essai du vrai paquet physique-p65.js avec PhysX : arrêt au box, feu et
// poudre des extincteurs, casques sculptés, éjection en piste, voiture loin,
// grêle (air, sol, fonte, autres saisons et sec) et coût d'animer.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');

const resources = process.argv[2];
assert(resources, 'node natif/macos/tests/scene.cjs DOSSIER_RESSOURCES');
const index = fs.readFileSync(path.join(resources, 'index.txt'), 'utf8').trim().split(/\r?\n/).map(s => s.split('\t'));
assert.equal(index.length, 9);
const ovale = index.find(([nom]) => nom === 'ovale-des-forges') || index[0];

function verifierTable(api, label, opts = {}) {
  assert.equal(api.erreur, '', label + ' : erreur sceneMetal : ' + api.erreur);
  assert.equal(api.inconnues.length, 0, label + ' : formes inconnues : ' + api.inconnues.join(','));
  const t = api.table;
  const F = api.FORMES.length;
  assert.equal(t[3], F, label + ' : F inattendu');
  const nPieces = t[1], nGrains = t[2];
  assert(Number.isInteger(nPieces) && nPieces >= 0 && nPieces <= api.MAX_PIECES, label + ' : nPieces hors bornes');
  assert(Number.isInteger(nGrains) && nGrains >= 0 && nGrains <= api.MAX_GRAINS, label + ' : nGrains hors bornes');
  for (let i = 0; i < api.PIECES; i++) assert(Number.isFinite(t[i]), label + ' : en-tête non fini en ' + i);
  let curseur = 0;
  for (let f = 0; f < F; f++) {
    const prem = t[64 + 2 * f], nb = t[64 + 2 * f + 1];
    assert(Number.isInteger(prem) && Number.isInteger(nb) && nb >= 0, label + ' : lot invalide forme ' + f);
    if (nb > 0) {
      assert.equal(prem, curseur, label + ' : lot non contigu forme ' + f);
      curseur += nb;
    }
  }
  assert.equal(curseur, nPieces, label + ' : somme des lots != nPieces');
  for (let i = 0; i < nPieces; i++) {
    const b = api.PIECES + i * api.LARGEUR;
    for (let k = 0; k < api.LARGEUR; k++) assert(Number.isFinite(t[b + k]), label + ' : pièce non finie');
    if (opts.centre) {
      const dx = t[b] - opts.centre[0], dz = t[b + 2] - opts.centre[2];
      const d = Math.hypot(dx, dz);
      assert(d < (opts.rayonMax || 40), label + ` : pièce à ${d.toFixed(1)} m du box`);
    }
  }
  for (let i = 0; i < nGrains; i++) {
    const b = api.GRAINS + i * 8;
    for (let k = 0; k < 8; k++) assert(Number.isFinite(t[b + k]), label + ' : grain non fini');
    assert(t[b + 3] > 0 && t[b + 3] <= 20, label + ' : rayon grain hors bornes');
    assert(Math.abs(t[b + 7]) <= 1, label + ' : opacité grain hors bornes');
  }
  return { nPieces, nGrains };
}

function compterGrele(api, carY) {
  const idx = api.FORMES.indexOf('octa');
  const prem = api.table[64 + 2 * idx], nb = api.table[64 + 2 * idx + 1];
  let air = 0, airHaut = 0, tapis = 0;
  for (let i = 0; i < nb; i++) {
    const b = api.PIECES + (prem + i) * api.LARGEUR;
    const tx = Math.hypot(api.table[b + 4], api.table[b + 5], api.table[b + 6]);
    const py = api.table[b + 1];
    if (tx > 0.5) tapis++;
    else { air++; if (py > carY + 0.5) airHaut++; }
  }
  return { total: nb, air, airHaut, tapis };
}

(async () => {
  const source = fs.readFileSync(path.join(resources, 'physique-p65.js'), 'utf8');
  const ctx = vm.createContext({
    console, performance, TextDecoder, TextEncoder,
    atob: s => Buffer.from(s, 'base64').toString('latin1'),
    URL: class { constructor(nom) { this.href = nom; } }
  });
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInContext(source, ctx, { filename: 'physique-p65.js' });
  const pm = ctx.physiqueMetal;
  const sm = ctx.BITUME.sceneMetal;
  assert(pm && pm.scene === sm.table, 'physiqueMetal.scene non exposé');
  assert(sm.FORMES.includes('bitume-pilote-casque'), 'forme pilote-casque absente');
  const finInit = Date.now() + 10000;
  while (!pm.version && !pm.erreur && Date.now() < finInit) {
    await new Promise(r => setImmediate(r));
  }
  assert(!pm.erreur, pm.erreur);
  assert.equal(pm.version, '5.12.0');

  // Mesurer le coût d'animer dans la VM (total + arrêt au box seul).
  const animerOrig = sm.animer;
  let totalMs = 0, maxMs = 0, nbAppels = 0;
  let standMs = 0, standMax = 0, standN = 0, mesurerStand = false;
  let captureObjets = null;
  const origEqAnimer = ctx.BITUME.equipeStands.animer;
  ctx.BITUME.equipeStands.animer = function (eq, t, c, out) {
    const r = origEqAnimer.apply(this, arguments);
    if (mesurerStand && !captureObjets && out.length > 250) {
      captureObjets = out.map(o => ({
        shape: o.shape, p: o.p.slice(), s: o.s.slice(), r: o.r.slice(),
        color: o.color ? o.color.slice() : null, mat: o.mat || 0,
        emissive: o.emissive || 0, clignote: !!o.clignote, outdoor: o.outdoor,
        alpha: o.alpha, fxSmoke: !!o.fxSmoke, fxFire: !!o.fxFire, fxSpark: !!o.fxSpark
      }));
    }
    return r;
  };
  sm.animer = function (...args) {
    const t0 = performance.now();
    const avant = sm.table[0];
    animerOrig.apply(this, args);
    const dt = performance.now() - t0;
    if (sm.table[0] !== avant) {
      totalMs += dt;
      if (dt > maxMs) maxMs = dt;
      nbAppels++;
      if (mesurerStand) {
        standMs += dt;
        if (dt > standMax) standMax = dt;
        standN++;
      }
    }
  };

  // 1. Arrêt au box complet (circuit 1, peloton de 12) : pièces, casques sculptés, cric, roues, retour à 0.
  const c0 = index[0];
  pm.depart(c0[0], +c0[3], 12, 3, 0, 1, 1, 1, [-1, -1, -1, -1], 42, false, 1, 0, []);
  const tr0 = sm.table[0];
  pm.pas();
  assert.equal(sm.table[0], tr0, 'animer doit tourner un pas sur deux');
  pm.pas();
  assert.equal(sm.table[0], tr0 + 1, 'animer doit tourner au pas suivant');

  mesurerStand = true;
  pm.standCapture(0.5, false);
  const bx = pm.table[48 + 10], by = pm.table[48 + 11], bz = pm.table[48 + 12];
  const st0 = verifierTable(sm, 'stand 0.5s', { centre: [bx, by, bz], rayonMax: 40 });
  assert(st0.nPieces > 150, 'trop peu de pièces au box : ' + st0.nPieces);
  const idxCasque = sm.FORMES.indexOf('bitume-pilote-casque');
  const nbCasques = sm.table[64 + 2 * idxCasque + 1];
  assert(nbCasques > 0, 'casques sculptés non utilisés au box');

  let maxCric = 0, aVuRoues = false, lastT = 0.5;
  for (const t of [2.0, 2.5, 3.0, 3.5, 4.5, 6.0]) {
    const nPas = Math.ceil((t - lastT) * 120);
    for (let k = 0; k < nPas; k++) { pm.table[16] = 0; pm.table[17] = 1; pm.table[18] = 0; pm.table[19] = 0; pm.pas(); }
    lastT = t;
    const info = verifierTable(sm, 'stand ' + t + 's', { centre: [bx, by, bz], rayonMax: 40 });
    assert(info.nPieces > 150, 'trop peu de pièces à ' + t + 's : ' + info.nPieces);
    if (sm.table[16] > maxCric) maxCric = sm.table[16];
    if (sm.table[17] > 0) aVuRoues = true;
  }
  assert(maxCric > 0.05, 'le cric ne lève pas la voiture : ' + maxCric);
  assert(aVuRoues, 'aucune roue déposée pendant le service');
  for (let k = 0; k < 1500 && pm.table[48 + 21] === 2; k++) {
    pm.table[16] = 0; pm.table[17] = 1; pm.table[18] = 0; pm.table[19] = 0;
    pm.pas();
  }
  assert.notEqual(pm.table[48 + 21], 2, 'service non terminé');
  pm.pas(); pm.pas();
  mesurerStand = false;
  assert.equal(sm.table[16], 0, 'cric non revenu à 0');
  assert.equal(sm.table[17], 0, 'roues non revenues à 0');
  console.log(`stand circuit 1 : ${st0.nPieces} pièces, casques sculptés ${nbCasques}, cric max ${maxCric.toFixed(3)} m, roues OK`);

  // 2. Voiture en feu au box (2 voitures) : poudre des extincteurs étoffée.
  pm.depart(c0[0], +c0[3], 2, 3, 0, 1, 1, 1, [-1, -1, -1, -1], 42, false, 1, 0, []);
  pm.standCapture(2.5, true);
  const bxF = pm.table[48 + 10], byF = pm.table[48 + 11], bzF = pm.table[48 + 12];
  const stF = verifierTable(sm, 'stand feu 2.5s', { centre: [bxF, byF, bzF], rayonMax: 45 });
  let nbPoudre = 0;
  for (let i = 0; i < stF.nGrains; i++) {
    const g = sm.GRAINS + i * 8;
    if (sm.table[g + 7] > 0 && sm.table[g + 4] > .7 && sm.table[g + 5] > .7 && sm.table[g + 6] > .7) nbPoudre++;
  }
  assert(nbPoudre >= 12, 'poudre des extincteurs trop faible à 2,5 s : ' + nbPoudre);
  console.log(`stand feu circuit 1 : ${stF.nPieces} pièces, ${stF.nGrains} grains dont ${nbPoudre} poudre`);

  // 3. Voiture loin du box au sec : table vide.
  pm.depart(c0[0], +c0[3], 2, 3, 0, 1, 1, 1, [-1, -1, -1, -1], 42, false, 1, 0, []);
  let loin = false;
  for (let k = 0; k < 2400; k++) {
    pm.table[8] = 0; pm.table[10] = 1; pm.pas();
    if (Math.hypot(pm.table[48 + 10] - bxF, pm.table[48 + 12] - bzF) > 210) { loin = true; break; }
  }
  assert(loin, 'voiture jamais éloignée de plus de 210 m du box');
  pm.pas(); pm.pas();
  const stLoin = verifierTable(sm, 'voiture loin');
  assert.equal(stLoin.nPieces, 0, 'pièces encore présentes loin du box');
  assert.equal(stLoin.nGrains, 0, 'grains encore présents loin du box');
  console.log('voiture loin (>210 m) : table vide OK');

  // 4. Explosion en piste : pilote dehors = 2 et ses pièces.
  pm.ejecteCapture(2.0);
  const stEj = verifierTable(sm, 'ejecte 2.0s');
  assert.equal(sm.table[18], 2, 'pilote dehors attendu = 2, obtenu ' + sm.table[18]);
  assert(stEj.nPieces > 10, 'pièces du pilote éjecté absentes : ' + stEj.nPieces);
  console.log(`ejecte circuit 1 : ${stEj.nPieces} pièces, ${stEj.nGrains} grains, piloteDehors=${sm.table[18]}`);

  // 5. Grêle : été sous la pluie (air, sol, puis fonte après arrêt de la pluie).
  pm.depart(ovale[0], +ovale[3], 2, 3, 1, 1, 1, 1, [-1, -1, -1, -1], 42, false, 1, 0, []);
  for (let k = 0; k < 600; k++) { pm.table[8] = 1; pm.table[10] = 1; pm.pas(); }
  verifierTable(sm, 'grele 5s');
  const g5 = compterGrele(sm, pm.table[48 + 11]);
  const glace5 = sm.table[9];
  assert(g5.airHaut > 0, 'aucun grêlon en l’air après 5 s d’été sous la pluie : ' + JSON.stringify(g5));
  assert.equal(sm.table[2], 0, 'les grêlons ne doivent jamais être émis en grains');
  for (let k = 0; k < 1800; k++) { pm.table[8] = 1; pm.table[10] = 1; pm.pas(); }
  verifierTable(sm, 'grele 20s');
  const g20 = compterGrele(sm, pm.table[48 + 11]);
  assert.equal(g20.tapis, 0, 'les plaques du Web ne doivent plus être émises : ' + JSON.stringify(g20));
  const glace20 = sm.table[9];
  assert(glace5 > .05 && glace20 > glace5 && glace20 <= 1, `glace au sol : ${glace5} puis ${glace20}`);
  assert.equal(sm.table[10], 0, 'aucune eau de fonte pendant l’averse');
  // Arrêter la pluie et immobiliser la voiture pour observer la fonte (la glace tient 20 s).
  const secher = n => { for (let k = 0; k < n; k++) { pm.table[8] = 0; pm.table[10] = 0; pm.table[16] = 0; pm.table[17] = 1; pm.pas(); } };
  secher(1800);
  assert.equal(sm.table[9], glace20, 'la glace doit tenir quinze secondes');
  secher(3000);
  verifierTable(sm, 'grele fonte 40s');
  const gFonte = compterGrele(sm, pm.table[48 + 11]), glace60 = sm.table[9];
  assert(gFonte.total === 0, 'grêlons encore en l’air après l’arrêt de la pluie : ' + gFonte.total);
  assert(glace60 < glace20 - .1 && sm.table[10] > .05, `la glace doit fondre en eau : ${glace60}, eau ${sm.table[10]}`);
  console.log(`grele ete pluie : air 5 s=${g5.air} (haut ${g5.airHaut}), 20 s=${g20.air} ; glace 5 s=${glace5.toFixed(2)}, 20 s=${glace20.toFixed(2)}, 40 s après la pluie=${glace60.toFixed(2)}, eau=${sm.table[10].toFixed(2)}`);

  // 6. Aucune grêle au printemps (0), en automne (2), en hiver (3), ni en été sec (1, pluie=0).
  for (const [nom, saison, pluie] of [['printemps', 0, 1], ['automne', 2, 1], ['hiver', 3, 1], ['ete sec', 1, 0]]) {
    pm.depart(ovale[0], +ovale[3], 2, 3, pluie, 1, 1, 1, [-1, -1, -1, -1], 42, false, saison, 0, []);
    for (let k = 0; k < 360; k++) { pm.table[8] = pluie; pm.table[10] = 1; pm.pas(); }
    verifierTable(sm, 'sans grele ' + nom);
    const g = compterGrele(sm, pm.table[48 + 11]);
    assert.equal(g.total, 0, `grêlons inattendus en ${nom} : ${g.total}`);
    assert.equal(sm.table[9] + sm.table[10], 0, `glace au sol inattendue en ${nom}`);
  }
  console.log('sans grele (printemps, automne, hiver, ete sec) : OK');

  pm.liberer();
  console.log(`animer VM (global) : ${nbAppels} appels, moyenne ${(totalMs / nbAppels).toFixed(3)} ms, max ${maxMs.toFixed(3)} ms`);
  console.log(`animer VM (stand)  : ${standN} appels, moyenne ${(standMs / standN).toFixed(3)} ms, max ${standMax.toFixed(3)} ms`);

  // 7. Mesure hors vm.createContext : même scene.js exécuté directement dans Node.
  if (captureObjets) {
    const ancienB = globalThis.BITUME;
    try {
      const fBox = { x: 0, y: 0, z: 0 };
      const fakeCo = { horloge: 3, voitures: [{ id: 0, etat: { _physx: { x: 0, y: 0, z: 0 } } }], c: { stands: {} } };
      globalThis.BITUME = {
        equipeStands: {
          hauteurCric: () => 0.1,
          rouesDeposees: (s, out) => { out[0] = out[1] = out[2] = out[3] = false; },
          creer: () => ({ fBox, stands: fakeCo.c.stands, piloteDehors: -1, flash: null }),
          animer: (eq, t, c, out) => { for (let i = 0; i < captureObjets.length; i++) out.push(captureObjets[i]); }
        }
      };
      require(path.resolve(__dirname, '../physique/scene.js'));
      const smHors = globalThis.BITUME.sceneMetal;
      smHors.preparer(fakeCo, null);
      const t0 = performance.now();
      let hMax = 0;
      const N = 400;
      for (let i = 0; i < N; i++) {
        const a = performance.now();
        smHors.animer(fakeCo, [0], 1, null, true);
        const dt = performance.now() - a;
        if (dt > hMax) hMax = dt;
      }
      const hMoy = (performance.now() - t0) / N;
      smHors.liberer();
      console.log(`animer hors VM (stand ${captureObjets.length} obj) : ${N} appels, moyenne ${hMoy.toFixed(3)} ms, max ${hMax.toFixed(3)} ms`);
    } finally {
      if (ancienB === undefined) delete globalThis.BITUME;
      else globalThis.BITUME = ancienB;
    }
  }
  console.log('Scene JS + PhysX : tous les contrôles sont conformes.');
})().catch(e => { console.error(e); process.exit(1); });
