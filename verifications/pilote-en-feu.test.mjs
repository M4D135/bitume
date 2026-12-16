// Pilote qui sort de sa voiture en feu au box (X3, 0.2.367 ; David, 29/11 : « le pilote aussi sort du véhicule en feu
// s'il arrive, et si explosion il est projeté et prend feu ; bref, vraie scène de panique et réalisme »).
// src/equipe-stands.js, bloc « pilote qui sort de sa voiture en feu », exécuté tel quel sur des arrêts complets : tirage,
// heures, côté du garage, obstacles du box, retour de flamme (vol, roulé, flammes éteintes, relevé), voiture sans
// pilote (src/voiture.js), boule de feu (src/feu-moteur.js), branchement dans src/jeu.js.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const req = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of ['circuit', 'pneus', 'mouvements-stand', 'equipe-stands', 'feu-moteur', 'carene', 'main', 'humain-donnees',
  'humain-corps', 'voiture']) req(path.join(ROOT, 'src', f + '.js'));
const B = globalThis.BITUME, E = B.equipeStands, S = E.SORTIE, PF = B.feuMoteur.PARAMS;
const lire = f => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
const source = lire('equipe-stands.js'), jeu = lire('jeu.js'), voiture = lire('voiture.js'), feuMoteur = lire('feu-moteur.js');
const bornes = source.match(/const OBSTACLES_FUITE = (\[\[.*?\]\]), FUITE_X = ([\d.]+), FUITE_W = ([\d.]+);/);
assert.ok(bornes, 'bornes du box');
const OBSTACLES = JSON.parse(bornes[1].replace(/(^|[,[])\s*(-?)\./g, '$1$20.'));

const circuit = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
const SB = circuit.stands, sBox = Number.isFinite(SB.sBox) ? SB.sBox : (SB.garage0 + SB.garage1) / 2;
const dBox = Number.isFinite(SB.dBox) ? SB.dBox : SB.d;
const versBox = (eq, x, z) => { const f = eq.fBox, dx = x - f.x, dz = z - f.z; return [dx * f.tx + dz * f.tz, eq.cote * (dz * f.tx - dx * f.tz)]; };
const sol = (eq, x, z) => { const f = eq.fBox; return f.y + f.pente * ((x - f.x) * f.tx + (z - f.z) * f.tz); };
const LIVREE = { couleur: [.8, .1, .05], seconde: [.9, .9, .9], casque: [.95, .8, .1], combinaison: [.1, .15, .6] };

function equipe(feu, { type, duree = 12, k = 0, victimes = true } = {}) {
  const eq = E.creer(circuit, null, { extincteurs: true });
  const st = { phase: 'service', t: 0, duree, feuAvant: feu, poudre: 0, sService: sBox + k * .013, dService: dBox,
    carburantAvant: 30, pneus: 'slicks', pneusAvant: 'slicks' };
  const v = { id: 3, livree: { ...LIVREE, vehicule: type }, etat: { stands: null, v: 0, pneus: 'slicks', feu }, degats: { roues: [] } };
  const f = eq.fBox;
  const ctx = { course: { voitures: [v] }, nuit: 0, cameraPos: [f.x + 8, 4, f.z + 8],
    poses: { 3: { x: f.x, y: f.y, z: f.z, cap: f.cap, tangage: 0, roulis: 0 } } };
  E.animer(eq, 50, ctx, []);   // l'équipe habillée, chacun à son poste
  v.etat.stands = st;
  if (!victimes) { eq.arretFeu = st; eq.nAllumages = 0; }   // pas de mécanicien en feu : le pilote seul
  return { eq, st, v, ctx };
}
// Un arrêt complet, de l'arrêt (t = 100) à la sortie de la voiture ; la poudre comme src/feu-moteur.js
function arret(feu, { fps = 30, chaque, ...options } = {}) {
  const r = equipe(feu, options), { eq, st, ctx } = r, duree = st.duree;
  let feuVoiture = feu, finFeu = null;
  r.flashs = [];
  for (let i = 0; i <= Math.round((duree + .5) * fps); i++) {
    const tt = i / fps;
    st.t = tt; st.phase = tt < duree ? 'service' : 'sortie';
    if (tt >= PF.arrivee && feuVoiture > 0) { st.poudre = 1; feuVoiture = Math.max(0, feuVoiture - 1 / fps / PF.eteindre); if (feuVoiture === 0) finFeu = tt; }
    else st.poudre = finFeu !== null && tt < finFeu + PF.poudre ? 1 : 0;
    const sortie = [];
    E.animer(eq, 100 + tt, ctx, sortie);
    if (!eq.flash.fait) { r.flashs.push({ tt, ...eq.flash }); eq.flash.fait = true; }
    if (chaque) chaque(eq, tt, sortie);
  }
  r.P = eq.pilote.plan;
  return r;
}

test('le tirage : seuil, retour de flamme selon le feu, heures, assis avant la fin de l’arrêt', () => {
  for (const [feu, attendu] of [[.9, S.chanceFlash + S.chanceFlashFeu * .3], [1, S.chanceFlash + S.chanceFlashFeu * .4], [.59, 0]]) {
    let flashs = 0;
    for (let k = 0; k < 400; k++) {
      const { eq, v, st } = equipe(feu, { k, duree: [9.5, 12, 20][k % 3], type: k % 2 ? '205' : undefined });
      assert.ok(E.prevoirSortie(eq, v, st, 100), 'au-dessus du seuil, il sort');
      const P = eq.pilote.plan, a = { ...P };
      E.prevoirSortie(eq, v, st, 100);
      assert.equal(P.flash, a.flash, 'même arrêt, même tirage');
      assert.equal(P.t1, a.t1);
      if (P.flash) flashs++;
      assert.ok(P.t1 >= S.depart - 1e-9 && P.t1 <= S.depart + S.departAlea + 1e-9, 'il défait ses harnais : ' + P.t1);
      assert.ok(P.tAssis <= st.duree - S.marge + 1e-9, 'assis avant la fin de l’arrêt : ' + P.tAssis + ' / ' + st.duree);
      const eteint = PF.arrivee + PF.eteindre * feu;
      if (P.tRetour < eteint + S.apres - 1e-9) assert.ok(P.vR > S.presse - 1e-9, 'il ne revient avant la fin du feu que pressé par l’arrêt');
      assert.ok(P.vR >= S.marche - 1e-9 && P.vR <= S.presse + 1e-9, 'allure du retour : ' + P.vR);
      assert.equal(P.type, 'monoplace');
    }
    assert.ok(Math.abs(flashs / 400 - attendu) < .08, 'retour de flamme ' + flashs / 400 + ' pour ' + attendu);
  }
  const { eq, v, st } = equipe(S.seuil * .9);
  assert.equal(E.prevoirSortie(eq, v, st, 100), false, 'sous le seuil, il reste assis');
});

// arrêts rejoués à 120 images par seconde : monoplace et 205, avec et sans retour de flamme, arrêts courts et longs
const ARRETS = [];
for (let k = 0; ARRETS.length < 24 && k < 120; k++) {
  const feu = [1, .9, .65, .45][k % 4], type = k % 3 === 2 ? '205' : undefined, duree = [9.5, 12, 14][k % 3];
  const plan = equipe(feu, { k, duree, type });
  E.prevoirSortie(plan.eq, plan.v, plan.st, 100);
  // autant d'arrêts avec que sans retour de flamme
  if (plan.eq.pilote.plan.flash !== (ARRETS.filter(a => a.P.flash).length < 12)) continue;
  const j = { nonFini: 0, dehorsFaux: 0, dessinFaux: 0, flammesSansFeu: 0, lampes: 0, cote: [], obstacles: [], dessous: [], sauts: [] };
  let avant = null;
  const r = arret(feu, { k, duree, type, fps: 120, chaque(eq, tt, sortie) {
    const P = eq.pilote.plan, m = eq.pilote, tau = tt - (P.t0 - 100);
    for (const o of sortie) if (!o.p.every(Number.isFinite) || !o.r.every(Number.isFinite) || !o.s.every(Number.isFinite)) j.nonFini++;
    const dehors = P.actif && tau >= P.t1 && tau < P.tAssis;
    if ((eq.piloteDehors === 3) !== dehors) j.dehorsFaux++;
    if (P.dessine !== dehors) j.dessinFaux++;
    let feu = 0, vifs = 0;
    for (const o of eq.mecs) if (o.brule?.actif) { if (o.brule.F > 0) feu++; if (o.brule.F > .01) vifs++; }
    if (P.dessine && m.brule.F > 0) feu++;
    if (P.dessine && m.brule.F > .01) vifs++;
    if (!feu && sortie.some(o => o.fxFire && o.alpha > 0)) j.flammesSansFeu++;
    if (E.lumieres(eq, 100 + tt, []) !== vifs) j.lampes++;
    if (!P.dessine) { avant = null; return; }
    const pieces = m.pieces.slice(0, m.nCorps), aTerre = tau >= P.tSol && tau < P.tArrive;
    for (const o of pieces) {
      const [x, w] = versBox(eq, o.p[0], o.p[2]);
      if (w < (aTerre ? .75 : -.45) || Math.abs(x) > 6.75) j.cote.push([tau.toFixed(2), x.toFixed(2), w.toFixed(2)]);
      for (const ob of OBSTACLES) if (Math.hypot(x - ob[0], w - ob[1]) < ob[2] - .1) j.obstacles.push([tau.toFixed(2), x.toFixed(2), w.toFixed(2)]);
      if (aTerre && o.p[1] < sol(eq, o.p[0], o.p[2]) - .05) j.dessous.push([tau.toFixed(2), (o.p[1] - sol(eq, o.p[0], o.p[2])).toFixed(3)]);
    }
    // d'une image à la suivante (1/120 s), aucune pièce ne saute : pas de raccord entre les gestes
    const ici = pieces.map(o => [o.p[0], o.p[1], o.p[2]]);
    if (avant) {
      let pire = 0;
      for (let i = 0; i < ici.length; i++) pire = Math.max(pire, Math.hypot(ici[i][0] - avant[i][0], ici[i][1] - avant[i][1], ici[i][2] - avant[i][2]));
      if (pire > .2) j.sauts.push([tau.toFixed(3), pire.toFixed(3)]);
    }
    avant = ici;
    if (P.flash) {
      const torse = m.torse.p[1] - sol(eq, m.torse.p[0], m.torse.p[2]);
      (j.vol ||= []).push({ tau, F: m.brule.F, torse, w: versBox(eq, m.torse.p[0], m.torse.p[2])[1] });
    }
  } });
  ARRETS.push({ k, feu, type, duree, ...r, j });
}

test('les arrêts rejoués : pilote dehors à ses heures, rien de non fini, flammes et lampes justes', () => {
  assert.equal(ARRETS.length, 24);
  assert.equal(ARRETS.filter(a => a.P.flash).length, 12);
  assert.ok(ARRETS.some(a => a.type === '205' && a.P.flash) && ARRETS.some(a => a.type === '205' && !a.P.flash), '205 des deux sortes');
  for (const a of ARRETS) {
    const n = 'arrêt ' + a.k + (a.type ? ' (205)' : '') + (a.P.flash ? ', retour de flamme' : '');
    for (const c of ['nonFini', 'dehorsFaux', 'dessinFaux', 'flammesSansFeu', 'lampes']) assert.equal(a.j[c], 0, n + ' : ' + c);
    assert.equal(a.P.actif, false, n + ' : plan clos à la sortie de la voiture');
  }
});

test('le pilote reste du côté du garage, dans l’atelier, loin de la colonne et du mât, jamais sous le sol', () => {
  for (const a of ARRETS) {
    const n = 'arrêt ' + a.k + (a.type ? ' (205)' : '');
    assert.deepEqual(a.j.cote.slice(0, 3), [], n + ' : côté de la voie ou hors de l’atelier');
    assert.deepEqual(a.j.obstacles.slice(0, 3), [], n + ' : dans un obstacle');
    assert.deepEqual(a.j.dessous.slice(0, 3), [], n + ' : sous le sol');
  }
});

test('aucun raccord : les pièces du pilote ne sautent pas d’une image à l’autre', () => {
  for (const a of ARRETS) assert.deepEqual(a.j.sauts.slice(0, 3), [], 'arrêt ' + a.k + (a.type ? ' (205)' : '') + (a.P.flash ? ', retour de flamme' : ''));
});

test('retour de flamme : une boule de feu, le vol, le roulé qui éteint, couché, puis debout', () => {
  for (const a of ARRETS) {
    const P = a.P, n = 'arrêt ' + a.k + (a.type ? ' (205)' : '');
    if (!P.flash) { assert.equal(a.flashs.length, 0, n + ' : boule de feu sans retour de flamme'); continue; }
    assert.equal(a.flashs.length, 1, n + ' : une boule de feu');
    const f = a.flashs[0];
    assert.ok(Math.abs(f.tt - P.tFlash) <= 1 / 120 + 1e-9, n + ' : à son heure');
    assert.ok([f.x, f.y, f.z, f.t].every(Number.isFinite) && f.rayon === S.rayonFlash);
    const vu = a.j.vol, dans = (t0, t1) => vu.filter(o => o.tau >= t0 && o.tau < t1);
    assert.ok(dans(P.tFlash + .12, P.tVol).every(o => o.F > .9), n + ' : en feu pendant le vol');
    assert.ok(dans(P.tFlash + .2, P.tVol - .2).some(o => o.torse > 1.3), n + ' : projeté en l’air');
    assert.ok(dans(P.tVol + .95 * S.rouler, Infinity).every(o => o.F === 0), n + ' : flammes éteintes à la fin du roulé');
    const couche = dans(P.tRoule, P.tCouche);
    assert.ok(couche.length > 0 && couche.every(o => o.torse < .45 && o.w > 2.6), n + ' : couché au sol, côté garage');
    assert.ok(dans(P.tPret, P.tRetour).every(o => o.torse > 1), n + ' : debout après s’être relevé');
  }
});

test('la pose du pilote ne dépend que du temps : même image à 30 et à 120 images par seconde', () => {
  for (const [feu, k] of [[1, 2], [.45, 5]]) {
    const vu = [30, 120].map(fps => {
      const images = [];
      arret(feu, { k, fps, victimes: false, chaque(eq, tt) {
        if (Math.abs(tt * 2 - Math.round(tt * 2)) < 1e-9 && eq.pilote.plan.dessine)
          images.push([tt, eq.pilote.pieces.slice(0, eq.pilote.nCorps).map(o => [...o.p, ...o.r])]);
      } });
      return images;
    });
    assert.ok(vu[0].length >= 8 && vu[0].length === vu[1].length, 'images : ' + vu[0].length + ', ' + vu[1].length);
    vu[0].forEach(([tt, image], j) => image.forEach((piece, i) => piece.forEach((x, c) =>
      assert.ok(Math.abs(x - vu[1][j][1][i][c]) < 1e-9, 'feu ' + feu + ', t = ' + tt + ', pièce ' + i))));
  }
});

test('voiture sans pilote quand il est dehors ; boule de feu plus petite que l’explosion d’une voiture', () => {
  const V = B.voiture, mod = V.modele({ couleur: [.86, .1, .08], seconde: [.95, .93, .88], casque: [.95, .93, .88], combinaison: [.95, .93, .88], numero: 27 });
  const compte = (dehors, detail) => {
    const ev = { p: [0, 0, 0], cap: 0, tangage: 0, roulis: 0, braquage: 0, roule: 0, v: 0, pilote: { volant: 0, rapport: 3, passage: 1, dehors } };
    const out = []; V.poser(mod, ev, out, { detail }); return out.length;
  };
  for (const detail of ['complet', 'moyen', 'simple']) assert.ok(compte(true, detail) < compte(false, detail), detail + ' : le pilote n’est plus posé');
  const F = { explosions: [] };
  assert.equal(B.feuMoteur.exploser(F, 0, 0, 0, 1, 7).radius, 4.2);
  assert.equal(B.feuMoteur.exploser(F, 0, 0, 0, 1, 7, S.rayonFlash).radius, S.rayonFlash);
});

test('branchement : pilote masqué, vues de bord dehors, boule de feu, voiture sans pilote', () => {
  // Mission X3 (10/12/2026) : la condition est généralisée à « sorti au box OU sorti en piste ». Le box reste tel
  // quel dans vueDehorsVoulue ; la piste s'y ajoute (src/pilote-piste.js, pas encore dans l'arbre : le branchement
  // se tient sans module). Ces motifs assortissent le nouveau form, sans relâcher aucun garde du box.
  assert.match(jeu, /pilote\.dehors = \(!!S\.equipeStands && S\.equipeStands\.piloteDehors === k\) \|\| pilotePisteDehors\(S, k\);/);
  assert.match(jeu, /const dehors = vueDehorsVoulue\(S, vue, suivie\.id\);/);
  assert.match(jeu, /function vueDehorsVoulue\(S, vue, id\) \{\n    if \(!\(vue === 'cockpit' \|\| !!ANCRAGES_CAMERAS\[vue\]\)\) return false;\n    if \(S\.equipeStands && S\.equipeStands\.piloteDehors === id\) return true;\n    return pilotePisteDehors\(S, id\);/);
  assert.match(jeu, /if \(dehors\) vue = 'poursuite';\n    let ps = poses\[suivie\.id\];/);
  assert.match(jeu, /B\.equipeStands\.animer\(eq, S\.tRendu, ctxEq, sortie\);\n(?:.*\n){2}      const fl = eq\.flash;\n      if \(fl && !fl\.fait\) \{\n        fl\.fait = true;\n        if \(S\.feu\) B\.feuMoteur\.exploser\(S\.feu, fl\.x, fl\.y, fl\.z, fl\.t, fl\.graine, fl\.rayon\);/);
  assert.match(voiture, /function sansPilote\(mod, ev\) \{ return !!\(ev && ev\.pilote && ev\.pilote\.dehors\); \}/);
  assert.equal((voiture.match(/sans = sansPilote\(mod, ev\)/g) || []).length, 2, 'poser et poserRetro');
  assert.match(voiture, /H\.sansPilote = sansPilote\(mod, ev\);/);
  assert.match(feuMoteur, /function exploser\(F, x, y, z, t, graine, rayon = EXPLOSION\.rayon\)/);
});

// Box inchangé au bit près après l'extraction de l'assistant du pilote (mission X3, partie C, 10/12/2026) :
// src/equipe-stands.js a été refactoré (creerPilote, habiller, vetirPilote, dessinerPilote, solVoiture,
// capVoiture, fumeeCorps) sans changer behavior ni ordres d'opérations. Empreintes de référence capturées AVANT
// extraction (script consigné dans docs/reprise/rapports/x3-ejection-piste-20261210/preuves-pilote/outils/) :
// quatre arrêts en feu rejoués à 120 images par seconde ; à chaque image, l'id dehors, les lampes et toutes les
// pièces de animer (forme, positions, rotations, tailles, couleurs, alpha, emissif, drapeaux feu/fumée/étincelle).
// DEUX références par architecture (arm64 et x64) : le rendu du box n'est pas bit-à-bit identique entre
// architectures — les builds Node (même version de V8) diffèrent d'un ULP sur certaines transcendantes
// (Math.asin : 19 entrées déterministes sur 2 000 différentes entre arm64 et x64), ce qui déplace la rotation
// des dalles (equipe-stands.js, xyz(dalle.r, atan2, asin, atan2)) et tout le flux. Preuve : x86_64 sous docker
// (node:24.24.0), empreinte identique au « actual » de la CI (run 48685140606), et diagnostic image par image
// (docs/reprise/rapports/x3-ejection-piste-20261210/DIAGNOSTIC-ARCHITECTURE.md). Le garde reste exact : une
// référence enregistrée par architecture, comparée bit à bit ; une autre architecture doit enregistrer les siennes.
// Référence renouvelée sur 6bdfa240 (0.2.517), Node 24.18.0 arm64 et x64. La 0.2.501
// (f3514771) dessinait trois volumes de casque. La 0.2.517 recalcule leurs centres et
// dimensions et ajoute joint et attaches. Avec les trois seules anciennes boîtes dans
// B.voiture.FORMES, les quatre arrêts retrouvent les empreintes exactes de f3514771.
// La comparaison qui suit inclut toutes les pièces du nouveau casque à chaque image.
const EMPREINTES_BOX = [
  { feu: 1, k: 2, duree: 12, type: null, sha: { arm64: '0e18d45b2f11184c95cdff3622fd9b99125e88d22adafebc3bdf5db98a5ab691', x64: 'a9101f3f86bc74dd2938e599b7e6f35ee275f4617c32e931401dbf8b498c424c' } },
  { feu: .45, k: 5, duree: 12, type: null, sha: { arm64: 'c2c2e1cbc83a03382eea03c4a8135712e174d7568b30127c139e753079128441', x64: 'ce85c5644e06f2bca549cfedca6a09593c2b3cb1f73711026f8d16f5451c1131' } },
  { feu: 1, k: 2, duree: 12, type: '205', sha: { arm64: '0e18d45b2f11184c95cdff3622fd9b99125e88d22adafebc3bdf5db98a5ab691', x64: 'a9101f3f86bc74dd2938e599b7e6f35ee275f4617c32e931401dbf8b498c424c' } },
  { feu: .9, k: 0, duree: 9.5, type: null, sha: { arm64: 'b30ea52c198def5f9382251709a9a1324e093d22a6e19342fa3dd2a0a1c1e6b3', x64: '2b62f576aebcf3c474ab7f30117ed56c1915b59aa624bbcd85154b272f9b285e' } }
];
const empreintePiece = o => [o.shape, o.p, o.r, o.s, o.color ?? null, o.alpha ?? 0, o.emissive ?? 0,
  o.fxFire ? 1 : 0, o.fxSmoke ? 1 : 0, o.fxSpark ? 1 : 0];

test('box et casque détaillé : les quatre arrêts gardent leurs empreintes au bit près', () => {
  const arch = process.arch;
  assert(arch === 'arm64' || arch === 'x64',
    'empreintes du box enregistrées pour arm64 et x64 seulement — cette machine (' + arch + ') doit enregistrer ses propres empreintes (méthode : preuves-pilote/outils/, DIAGNOSTIC-ARCHITECTURE.md)');
  for (const { feu, k, duree, type, sha } of EMPREINTES_BOX) {
    const h = createHash('sha256');
    arret(feu, { k, duree, type, fps: 120, chaque(eq, tt, sortie) {
      h.update(String(eq.piloteDehors) + '|');
      const lampes = [];
      E.lumieres(eq, 100 + tt, lampes);
      for (const l of lampes) h.update(JSON.stringify([l.p, l.power, l.color]) + '|');
      for (const o of sortie) h.update(JSON.stringify(empreintePiece(o)) + '|');
      h.update('\n');
    } });
    assert.equal(h.digest('hex'), sha[arch], 'arrêt feu ' + feu + ', k ' + k + (type ? ' (' + type + ')' : '') +
      ' : la scène diffère de la référence 0.2.517');
  }
});
