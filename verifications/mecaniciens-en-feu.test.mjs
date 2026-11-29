// Mécaniciens en feu au box (X2, 0.2.366 ; David, 29/11 : « parfois même le pompier prend feu et part en panique en
// flammes, puis tombe et meurt, lui ou d'autres membres de l'équipe ; vraie scène de panique et réalisme »).
// src/equipe-stands.js, bloc « mécaniciens en feu », exécuté tel quel sur des arrêts complets d'une voiture en feu :
// tirage des victimes, chemin de fuite, chute, corps au sol dans l'atelier, pompier qui accourt et attend la chute,
// flammes, lampes, évacuation ; branchement dans src/jeu.js.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const req = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of ['circuit', 'pneus', 'mouvements-stand', 'equipe-stands', 'feu-moteur']) req(path.join(ROOT, 'src', f + '.js'));
const B = globalThis.BITUME, E = B.equipeStands, I = E.INCENDIE, PF = B.feuMoteur.PARAMS, ROUES = B.pneus.ROUES;
const source = fs.readFileSync(path.join(ROOT, 'src', 'equipe-stands.js'), 'utf8');
const jeu = fs.readFileSync(path.join(ROOT, 'src', 'jeu.js'), 'utf8');
const bornes = source.match(/const OBSTACLES_FUITE = (\[\[.*?\]\]), FUITE_X = ([\d.]+), FUITE_W = ([\d.]+);/);
assert.ok(bornes, 'bornes de la fuite');
const OBSTACLES = JSON.parse(bornes[1].replace(/(^|[,[])\s*(-?)\./g, '$1$20.')), FUITE_X = +bornes[2], FUITE_W = +bornes[3];

const circuit = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
const SB = circuit.stands, sBox = Number.isFinite(SB.sBox) ? SB.sBox : (SB.garage0 + SB.garage1) / 2;
const dBox = Number.isFinite(SB.dBox) ? SB.dBox : SB.d;
const versBox = (eq, x, z) => { const f = eq.fBox, dx = x - f.x, dz = z - f.z; return [dx * f.tx + dz * f.tz, eq.cote * (dz * f.tx - dx * f.tz)]; };
const tSol = b => I.recul + b.duree + I.chute;   // secondes entre l'allumage et le corps au sol

function equipe(feu = .9, ravitaille = true) {
  const eq = E.creer(circuit, null, { extincteurs: true });
  const st = { phase: 'service', t: 0, duree: 14, feuAvant: feu, poudre: 0, sService: sBox, dService: dBox,
    carburantAvant: ravitaille ? 30 : 72, pneus: 'slicks', pneusAvant: 'slicks' };
  const v = { id: 3, etat: { stands: null, v: 0, pneus: 'slicks', feu }, degats: { roues: [] } };
  const f = eq.fBox;
  const ctx = { course: { voitures: [v] }, nuit: 0, cameraPos: [f.x + 8, 4, f.z + 8],
    poses: { 3: { x: f.x, y: f.y, z: f.z, cap: f.cap, tangage: 0, roulis: 0 } } };
  E.animer(eq, 50, ctx, []);   // l'équipe habillée, chacun à son poste
  v.etat.stands = st;
  E.animer(eq, 50, ctx, []);   // l'arrêt commence : ravitaillement ou non
  return { eq, st, v, ctx };
}
// Un arrêt complet : la poudre part sur la voiture à `arrivee` et l'éteint en `eteindre` × feu (src/feu-moteur.js)
function arret(k, { fps = 30, duree = 12, feu = .9, ravitaille = true, chaque } = {}) {
  const r = equipe(feu, ravitaille), { eq, st, ctx } = r;
  st.sService = sBox + k * .013; eq.arretFeu = null;
  let feuVoiture = feu, finFeu = null;
  for (let i = 0; i <= Math.round(duree * fps); i++) {
    const tt = i / fps;
    st.t = tt;
    if (tt >= PF.arrivee && feuVoiture > 0) { st.poudre = 1; feuVoiture = Math.max(0, feuVoiture - 1 / fps / PF.eteindre); if (feuVoiture === 0) finFeu = tt; }
    else st.poudre = finFeu !== null && tt < finFeu + PF.poudre ? 1 : 0;
    const sortie = [];
    E.animer(eq, 100 + tt, ctx, sortie);
    if (chaque) chaque(eq, 100 + tt, sortie);
  }
  r.victimes = eq.mecs.filter(m => m.brule?.actif);
  return r;
}

test('le tirage : seuil, chance selon le feu, victimes du côté du garage, heures', () => {
  const { eq, v, st } = equipe(.9, true), roles = new Set();
  let n = 0, seconds = 0;
  for (let k = 0; k < 400; k++) {
    st.sService = sBox + k * .013;
    const a = E.prevoirIncendie(eq, v, st);
    if (!a) continue;
    n++; if (a === 2) seconds++;
    const A = eq.allumages;
    assert.equal(E.prevoirIncendie(eq, v, st), a, 'même arrêt, même tirage');
    for (let i = 0; i < a; i++) {
      const m = A[i].m;
      roles.add(m.role);
      assert.ok(['extincteur', 'pistolet', 'essence'].includes(m.role), m.role);
      if (m.role === 'pistolet') assert.ok(m.coin >= 2, 'roues arrière seulement');
      if (m.role !== 'essence') assert.ok(Math.sign(ROUES[m.coin].z) * eq.cote > 0, 'côté du garage');
    }
    const t1 = A[0].t, min = PF.arrivee + .15 * PF.eteindre * .9, max = PF.arrivee + .75 * PF.eteindre * .9;
    assert.ok(t1 >= min - 1e-9 && t1 <= max + 1e-9, 'pendant que la poudre étouffe la voiture : ' + t1);
    if (a === 2) {
      assert.notEqual(A[1].m, A[0].m);
      assert.ok(A[1].t - t1 >= .45 - 1e-9 && A[1].t - t1 <= 1.05 + 1e-9, 'la seconde victime suit de peu');
    }
  }
  assert.deepEqual([...roles].sort(), ['essence', 'extincteur', 'pistolet']);
  const attendu = I.chance + I.chanceFeu * .9;
  assert.ok(Math.abs(n / 400 - attendu) < .08, 'chance ' + n / 400 + ' pour ' + attendu);
  assert.ok(seconds / n > .25 && seconds / n < .58, 'seconde victime : ' + seconds / n);
  st.feuAvant = I.seuil * .8;
  for (let k = 0; k < 100; k++) { st.sService = sBox + k * .013; assert.equal(E.prevoirIncendie(eq, v, st), 0, 'sous le seuil'); }
  const sans = equipe(.9, false);
  for (let k = 0; k < 200; k++) {
    sans.st.sService = sBox + k * .013;
    const a = E.prevoirIncendie(sans.eq, sans.v, sans.st);
    for (let i = 0; i < a; i++) assert.notEqual(sans.eq.allumages[i].m.role, 'essence', 'pas de ravitailleur sans ravitaillement');
  }
});

// trente arrêts en feu, rejoués une fois pour tous les contrôles qui suivent
const ARRETS = [], ECARTS = [];
for (let k = 0; ARRETS.length < 30 && k < 80; k++) {
  const journal = { secoursTot: [], poudreTot: [], flammesSansFeu: 0, nonFini: 0, lampes: 0 };
  const r = arret(k, {
    chaque(eq, t, sortie) {
      for (const o of sortie) if (!o.p.every(Number.isFinite) || !o.r.every(Number.isFinite) || !o.s.every(Number.isFinite)) journal.nonFini++;
      let feu = 0, vifs = 0;
      for (const m of eq.mecs) {
        const b = m.brule;
        if (!b?.actif) continue;
        if (b.F > 0) feu++;
        if (b.F > .01) vifs++;
        if (b.tPoudre < Infinity && b.tPoudre < b.t0 + tSol(b) - .15 - 1e-9) journal.poudreTot.push(b.tPoudre - b.t0);
        for (const p of eq.mecs) if (p.secours?.victime === m && t - b.t0 < I.reaction - 1e-9) journal.secoursTot.push(t - b.t0);
      }
      // le pilote sorti de sa voiture en feu (verifications/pilote-en-feu.test.mjs) a ses flammes et sa lampe
      const pilote = eq.pilote;
      if (pilote.plan.dessine && pilote.brule.F > 0) feu++;
      if (pilote.plan.dessine && pilote.brule.F > .01) vifs++;
      if (!feu && sortie.some(o => o.fxFire && o.alpha > 0)) journal.flammesSansFeu++;
      const L = [];
      if (E.lumieres(eq, t, L) !== vifs) journal.lampes++;
    }
  });
  if (r.victimes.length) ARRETS.push({ k, ...r, journal });
}

test('les arrêts rejoués : rien de non fini, pas de flammes sans feu, une lampe par corps en feu', () => {
  assert.equal(ARRETS.length, 30);
  assert.ok(ARRETS.some(a => a.victimes.length === 2), 'au moins un arrêt à deux victimes');
  for (const a of ARRETS) {
    assert.equal(a.journal.nonFini, 0, 'arrêt ' + a.k);
    assert.equal(a.journal.flammesSansFeu, 0, 'arrêt ' + a.k);
    assert.equal(a.journal.lampes, 0, 'arrêt ' + a.k);
  }
});

test('le chemin de fuite reste sous le toit de l’atelier et contourne la colonne et le mât', () => {
  for (const a of ARRETS) for (const m of a.victimes) {
    const P = m.brule.chemin;
    for (let i = 0; i < P.length / 2; i++) {
      const x = P[2 * i], w = P[2 * i + 1];
      assert.ok(Math.abs(x) <= FUITE_X + 1e-9 && w <= FUITE_W + 1e-9, 'arrêt ' + a.k + ' : ' + x + ', ' + w);
      for (const ob of OBSTACLES) assert.ok(Math.hypot(x - ob[0], w - ob[1]) >= ob[2] - 1e-6, 'arrêt ' + a.k + ' dans un obstacle');
    }
    const fin = [P[P.length - 2], P[P.length - 1]];
    assert.ok(fin[1] > 4.5, 'il fuit au fond du garage');
    assert.ok(Math.abs(Math.hypot(m.brule.chuteX, m.brule.chuteW) - 1) < 1e-9, 'sens de la chute unitaire');
  }
});

test('le corps tombe et reste couché dans l’atelier, devant les servantes, loin des obstacles', () => {
  for (const a of ARRETS) {
    const torses = [];
    for (const m of a.victimes) {
      const b = m.brule, t = 100 + 12;
      assert.ok(t - b.t0 > tSol(b) + 2, 'arrêt ' + a.k + ' : au sol depuis deux secondes');
      assert.ok(Math.abs(b.theta - Math.PI / 2) < 1e-9, 'couché');
      assert.ok(m.torse.p[1] - m.y < .35, 'torse au ras du sol : ' + (m.torse.p[1] - m.y));
      for (let i = 0; i < m.nCorps; i++) {
        const [x, w] = versBox(a.eq, m.pieces[i].p[0], m.pieces[i].p[2]);
        assert.ok(Math.abs(x) <= 6.75 && w >= 2.6 && w <= 7.1, 'arrêt ' + a.k + ', pièce ' + i + ' hors de l’atelier : ' + x.toFixed(2) + ', ' + w.toFixed(2));
        for (const ob of OBSTACLES) assert.ok(Math.hypot(x - ob[0], w - ob[1]) > .3, 'arrêt ' + a.k + ' : corps dans la colonne ou le mât');
      }
      torses.push(m.torse.p);
    }
    if (torses.length === 2) assert.ok(Math.hypot(torses[0][0] - torses[1][0], torses[0][2] - torses[1][2]) > .8, 'arrêt ' + a.k + ' : corps l’un sur l’autre');
  }
});

test('le pompier : réaction, puis poudre une fois le corps à terre seulement ; le feu s’éteint', () => {
  let arroses = 0;
  for (const a of ARRETS) {
    assert.deepEqual(a.journal.secoursTot, [], 'arrêt ' + a.k + ' : secours avant la réaction');
    assert.deepEqual(a.journal.poudreTot, [], 'arrêt ' + a.k + ' : poudre sur un homme qui court');
    for (const m of a.victimes) {
      const b = m.brule;
      if (!(b.tPoudre < Infinity)) continue;
      arroses++;
      assert.ok(Math.abs(b.finFlammes - Math.min(b.t0 + tSol(b) + I.seul + I.finSeul, b.tPoudre + I.poudre)) < 1e-9);
      if (b.tPoudre + I.poudre < 112) assert.ok(b.F < 1e-12, 'éteint');
    }
  }
  assert.ok(arroses >= ARRETS.length, 'chaque arrêt voit au moins un corps arrosé : ' + arroses);
});

test('la pose d’un corps en feu ne dépend que du temps : même image à 30 et à 120 images par seconde', () => {
  // équipe au repos (pas d'arrêt) : même point de départ quelle que soit la cadence
  const poses = [30, 120].map(fps => {
    const { eq, v, ctx } = equipe(.9, true);
    v.etat.stands = null;
    E.animer(eq, 99, ctx, []);
    const m = eq.mecs.find(o => o.role === 'extincteur' && Math.sign(ROUES[o.coin].z) * eq.cote > 0);
    assert.ok(E.allumer(eq, m, 99.5, 4242));
    const vu = [];
    for (let i = 0; i <= 8 * fps; i++) {
      E.animer(eq, 100 + i / fps, ctx, []);
      if (i % (fps / 2) === 0) vu.push(m.pieces.slice(0, m.nCorps).map(o => [...o.p, ...o.r]));
    }
    return vu;
  });
  assert.equal(poses[0].length, 17);
  poses[0].forEach((image, j) => image.forEach((piece, i) => piece.forEach((x, c) =>
    assert.ok(Math.abs(x - poses[1][j][i][c]) < 1e-9, 'image ' + j + ', pièce ' + i))));
});

test('caméra loin, feu fini : corps évacués, couleurs et pièces rendues, équipe complète', () => {
  const a = arret(ARRETS[0].k, { duree: 30 });
  assert.ok(a.victimes.length > 0 && a.eq.incendie);
  const f = a.eq.fBox, victimes = a.victimes;
  a.ctx.cameraPos = [f.x + 400, 4, f.z + 400];
  E.animer(a.eq, 100 + 30.1, a.ctx, []);
  assert.equal(a.eq.incendie, false);
  for (const m of a.eq.mecs) {
    assert.ok(!m.brule?.actif && !m.secours?.victime && !m.cibleJet);
    for (let i = 0; i < (m.brule ? m.nCorps : 0); i++) {
      assert.equal(m.pieces[i].color, m.pieces[i].couleur0, 'couleur rendue');
      if (victimes.includes(m)) { assert.equal(m.pieces[i].r[0], 0); assert.equal(m.pieces[i].r[2], 0); }
    }
  }
  // pas d'évacuation tant qu'un corps brûle : la caméra peut revenir le voir
  const b = arret(ARRETS[0].k, { duree: 4 });
  b.ctx.cameraPos = [f.x + 400, 4, f.z + 400];
  E.animer(b.eq, 104.1, b.ctx, []);
  assert.equal(b.eq.incendie, true);
});

test('branchement : pompiers à tous les box, lampes des corps en feu', () => {
  assert.match(jeu, /const OPTIONS_POMPIERS = Object\.freeze\(\{ extincteurs: true \}\);\n  const optionsEquipe = \(\) => OPTIONS_POMPIERS;/);
  assert.equal((jeu.match(/B\.equipeStands\.creer\(c, scene\.decor, optionsEquipe\(co\)\)/g) || []).length, 2);
  assert.match(jeu, /if \(S\.equipeStands && B\.equipeStands\) B\.equipeStands\.lumieres\(S\.equipeStands, S\.tRendu, L\);/);
});
