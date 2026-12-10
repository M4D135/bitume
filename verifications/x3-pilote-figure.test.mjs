// Pilote éjecté en piste (mission X3, partie C, 10 décembre 2026) : la scène du pilote projeté par une explosion
// fatale (chocs ≥ 36 m/s uniquement), src/pilote-piste.js, sur des états scriptés du contrat du cœur
// (v.abandon, v.causeAbandon='explosion', v.tAbandon, v.etat.epave={t0} — le code du cœur n'est pas dans cet
// arbre). Déterminisme (même graine + id → même trajet, bit à bit), sol (ni flottant ni enfoncé aux positions du
// trajet), trajectoire qui ne coupe jamais la course (côté fermé → l'autre), budget (deux scènes au plus, palier
// bas simplifié, aucune allocation par image après l'habillage), scène finie avant le dégagement des commissaires
// (25 s). Le box inchangé au bit près est dans verifications/pilote-en-feu.test.mjs (« box inchangé »).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const req = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of ['circuit', 'pneus', 'bords', 'mouvements-stand', 'equipe-stands', 'pilote-piste'])
  req(path.join(ROOT, 'src', f + '.js'));
const B = globalThis.BITUME, PP = B.pilotePiste, S = PP.SCENE;
const circuit = (graine, theme = 'foret') => B.circuit.creer(graine, { theme, longueur: 4200 });
const LIVREE = { couleur: [.8, .1, .05], seconde: [.9, .9, .9], casque: [.95, .8, .1], combinaison: [.1, .15, .6] };

// Une épave dans l'état scripté du contrat du cœur : abandon pour explosion, épave solide (t0), pose PhysX.
function epave(c, id, s, d, t0) {
  const e = B.circuit.echantillon(c, s);
  return { id, abandon: true, causeAbandon: 'explosion', tAbandon: t0, livree: { ...LIVREE },
    etat: { s, d, epave: { t0 }, v: 0 },
    _physx: { x: e.x - Math.sin(e.cap) * d, y: e.y, z: e.z + Math.cos(e.cap) * d, cap: e.cap } };
}
// Un gestionnaire avec une scène ouverte sur l'épave v (suivre à l'instant t, comme src/jeu.js le fera).
function ouvrir(c, v, t, graine = 11, ctxExtra = null) {
  const co = { graine, voitures: [] }; co.voitures[v.id] = v;
  const ctx = { course: co, cameraPos: [v._physx.x + 8, v._physx.y + 4, v._physx.z + 8], ...(ctxExtra || {}) };
  const mgr = PP.creer(c);
  PP.suivre(mgr, t, ctx);
  return { mgr, co, ctx, sc: mgr.scenes.find(s => s.actif) };
}
// Le sol espéré, calculé indépendamment du module : sur la chaussée le plan de la route (dévers compris, borné aux
// demi-largeurs) ; au-delà, le terrain fourni (ou la jupe du décor, 2 cm par mètre au-delà de l'accotement).
function solAttendu(c, s, d, terrain) {
  const e = B.circuit.echantillon(c, s);
  const w = B.circuit.largeurA(c, s, d < 0 ? -1 : 1);
  const dd = Math.max(-w, Math.min(w, d));
  const y = e.y - dd * Math.tan(e.devers);
  if (Math.abs(d) <= w || B.circuit.dansTunnel(c, s)) return y;
  const x = e.x - Math.sin(e.cap) * d, z = e.z + Math.cos(e.cap) * d;
  return terrain ? terrain(x, z) : y - .02 * Math.max(0, Math.abs(d) - w - 1.2);
}
// Les positions du trajet debout (titube, trot, regard), recalculées depuis le plan : l'oracle du sol.
function positionsDebout(pl, tau) {
  const out = [];
  if (tau >= pl.tPret && tau < pl.tTitube) out.push([pl.sDebout, pl.dDebout]);
  if (tau >= pl.tTitube && tau <= pl.tArrive) {
    const s = Math.min(pl.longueur, S.trot * (tau - pl.tTitube)), k = pl.longueur > 1e-6 ? s / pl.longueur : 1;
    out.push([pl.sDebout + (pl.sArret - pl.sDebout) * k, pl.dDebout + (pl.dArret - pl.dDebout) * k]);
  }
  if (tau > pl.tArrive) out.push([pl.sArret, pl.dArret]);
  return out;
}

test('déterminisme : même graine + id → même trajet, bit à bit ; mêmes images à 30 et à 120 images par seconde', () => {
  for (const [graine, id, s, d] of [[11, 3, 1200, 2], [17017, 0, 300, -4.5], [5, 10, 2500, 0], [99, 7, 800, 5.5]]) {
    const c = circuit(graine);
    const noms = ['fleche', 'portee', 'depage', 'avant', 'longueur', 'capVol', 'capPas', 'capRegard'];
    const r1 = ouvrir(c, epave(c, id, s, d, 100), 100, graine), r2 = ouvrir(c, epave(c, id, s, d, 100), 100, graine);
    assert.ok(r1.sc && r2.sc, 'scène ouverte');
    const p1 = r1.sc.plan, p2 = r2.sc.plan;
    assert.equal(p1.cote, p2.cote);
    for (const k of noms) assert.ok(Object.is(p1[k], p2[k]), 'graine ' + graine + ', id ' + id + ' : ' + k);
    for (let i = 0; i < p1.bornes.length; i++) assert.ok(Object.is(p1.bornes[i], p2.bornes[i]), 'borne ' + i);
    // une autre graine ne donne pas le même tirage (les tirages viennent de course.graine et de l'id)
    const r3 = ouvrir(c, epave(c, id, s, d, 100), 100, graine + 1);
    assert.ok(!Object.is(r3.sc.plan.fleche, p1.fleche) || !Object.is(r3.sc.plan.portee, p1.portee),
      'une autre graine ne donne pas le même tirage');
    // les images : 120 et 30 images par seconde, comparées aux instants communs (la pose ne dépend que du temps)
    const rejoue = (r, fps) => {
      const vues = new Map();
      for (let i = 0; i <= Math.round(10 * fps); i++) {
        const t = 100 + i / fps, sortie = [];
        PP.suivre(r.mgr, t, r.ctx);
        PP.animer(r.mgr, t, r.ctx, sortie);
        if (Math.abs((t - 100) * 30 - Math.round((t - 100) * 30)) < 1e-9)
          vues.set(t, sortie.map(o => [o.p[0], o.p[1], o.p[2], o.r[0], o.r[1], o.r[2], o.s[0], o.s[1], o.s[2]]));
      }
      return vues;
    };
    const a = rejoue(r1, 120), b = rejoue(r2, 30);
    assert.ok(a.size >= 250 && a.size === b.size, 'images : ' + a.size + ', ' + b.size);
    for (const [t, pieces] of a) {
      const autres = b.get(t);
      assert.ok(autres && autres.length === pieces.length, 't = ' + t + ' : nombre de pièces');
      pieces.forEach((o, i) => o.forEach((x, j) =>
        assert.ok(Object.is(x, autres[i][j]), 'graine ' + graine + ', t = ' + t + ', pièce ' + i + ' : ' + x + ' ≠ ' + autres[i][j])));
    }
  }
});

test('sol : le pilote ne flotte ni ne s\'enfonce — hauteur du sol mesurée aux positions du trajet', () => {
  for (const [graine, id, s, d] of [[11, 3, 1200, 2], [17017, 0, 300, -4.5], [99, 7, 2500, 5.9]]) {
    const c = circuit(graine);
    // un terrain synthétique indépendant de la jupe du décor : un plan incliné de 3 %
    const e0 = B.circuit.echantillon(c, s);
    const terrain = (x, z) => e0.y + .03 * (z - e0.z);
    for (const avecTerrain of [false, true]) {
      const r = ouvrir(c, epave(c, id, s, d, 100), 100, graine, { sol: avecTerrain ? terrain : null });
      assert.ok(r.sc, 'scène ouverte');
      const sc = r.sc, pl = sc.plan;
      // 1. la hauteur du sol, directement, sur une grille de (s, d) autour de l'épave
      const faux = { c, sol: avecTerrain ? terrain : null, e: {} };
      let mesures = 0;
      for (let ds = -12; ds <= 12; ds += 3) for (let dd = -11; dd <= 11; dd += 1.7) {
        const sP = pl.sEpave + ds, dP = dd;
        const y = PP.hauteurSol(faux, sP, B.circuit.echantillon(c, sP), dP);
        const attendu = solAttendu(c, sP, dP, avecTerrain ? terrain : null);
        assert.ok(Number.isFinite(y) && Math.abs(y - attendu) < 1e-9,
          'graine ' + graine + ', terrain ' + avecTerrain + ' : (' + sP.toFixed(1) + ', ' + dP.toFixed(1) + ') : ' + y + ' ≠ ' + attendu);
        mesures++;
      }
      assert.ok(mesures >= 100, 'grille mesurée : ' + mesures);
      // 2. les pieds du pilote, aux instants debout du déroulé : au sol, ni au-dessus ni dessous
      let debout = 0;
      for (let i = 0; i <= 1200; i++) {
        const t = 100 + i / 120, tau = t - 100;
        PP.suivre(r.mgr, t, r.ctx);
        PP.animer(r.mgr, t, r.ctx, []);
        for (const [sP, dP] of positionsDebout(pl, tau)) {
          const attendu = solAttendu(c, sP, dP, avecTerrain ? terrain : null);
          assert.ok(Math.abs(sc.m.y - attendu) < 1e-9,
            'graine ' + graine + ', terrain ' + avecTerrain + ', tau = ' + tau.toFixed(2) + ' : pieds ' + sc.m.y + ' ≠ ' + attendu);
          debout++;
        }
      }
      assert.ok(debout > 100, 'positions debout mesurées : ' + debout);
      // 3. le point de chute et la fin du roulé : les hanches à 30 cm du sol
      const hanches = tau => { PP.animer(r.mgr, 100 + tau, r.ctx, []); return sc.opts.qy; };
      const gVol = solAttendu(c, pl.sVol, pl.dVol, avecTerrain ? terrain : null);
      assert.ok(Math.abs(hanches(pl.tVol + 1e-4) - .3 - gVol) < .05, 'chute au sol : hanches à 30 cm');
      const gRoule = solAttendu(c, pl.sVol, pl.dVol + pl.sensRoule * S.roulement, avecTerrain ? terrain : null);
      assert.ok(Math.abs(hanches(pl.tRoule - 1e-4) - .3 - gRoule) < .05, 'fin du roulé : hanches à 30 cm');
    }
  }
});

test('trajectoire : ne coupe jamais la course ; côté fermé (rail) → l\'autre côté ; scène finie avant 25 s', () => {
  let pire = 0;
  const coupe = (c, s0, d0, s1, d1, n) => {
    let signe = 0;
    for (let i = 0; i <= n; i++) {
      const u = i / n, s = s0 + (s1 - s0) * u, d = d0 + (d1 - d0) * u;
      const e = B.circuit.echantillon(c, s);
      if (!Number.isFinite(e.ligne)) return false;
      const g = d - e.ligne;
      if (Math.abs(g) < 1e-6) continue;
      const sg = g < 0 ? -1 : 1;
      if (!signe) signe = sg; else if (sg !== signe) return true;
    }
    return false;
  };
  for (const [graine, theme] of [[11, 'foret'], [17017, 'cote'], [5, 'montagne']]) {
    const c = circuit(graine, theme);
    for (let s = 60; s < c.longueur - 60; s += 137) for (const d of [-4.5, -1, 0, 1, 4.5]) {
      const r = ouvrir(c, epave(c, 3, s, d, 100), 100, graine);
      assert.ok(r.sc, 'scène ouverte à s = ' + s + ', d = ' + d);
      const pl = r.sc.plan;
      pire = Math.max(pire, pl.tArrive);
      assert.ok(pl.tArrive < 25, 'la scène finit avant le dégagement (25 s) : ' + pl.tArrive);
      // le vol et le trot ne coupent jamais la trajectoire de course (c.ligne)
      assert.ok(!coupe(c, pl.sEpave, pl.dEpave, pl.sVol, pl.dVol, 5), 'vol traversant à s = ' + s);
      assert.ok(!coupe(c, pl.sDebout, pl.dDebout, pl.sArret, pl.dArret, 17), 'trot traversant à s = ' + s + ', d = ' + d);
      // la place d'arrêt : 3-4 m au-delà du bord de l'asphalte, 4-8 m devant la voiture
      const w = B.circuit.largeurA(c, pl.sArret, pl.cote);
      assert.ok(pl.depage >= S.depageMin - 1e-9 && pl.depage <= S.depageMax + 1e-9, 'décapage ' + pl.depage);
      assert.ok(Math.abs(pl.dArret - pl.cote * (w + pl.depage)) < 1e-9, 'au-delà du bord');
      const avant = B.circuit.ecart(c, pl.sEpave, pl.sArret);
      assert.ok(avant >= S.avantMin - 1e-9 && avant <= S.avantMax + 1e-9, 'devant la voiture : ' + avant);
    }
  }
  assert.ok(pire < 12, 'pire durée de scène active : ' + pire + ' s (le dégagement arrive à 25 s)');
  // côté fermé : un bord dangereux resserre la limite (src/bords.js) — le pilote prend l'autre côté
  for (const [graine, theme] of [[11, 'foret'], [17017, 'cote'], [5, 'montagne']]) {
    const c = circuit(graine, theme);
    B.bords.limites(c, B.bords.planifier(c));
    let trouve = 0;
    for (let s = 60; s < c.longueur - 60; s += 23) for (const cote0 of [-1, 1]) {
      const w0 = B.circuit.largeurA(c, s, cote0);
      if (B.circuit.limiteA(c, s, cote0) >= w0 + S.depageMax + S.margeRail) continue;   // pas fermé pour aucun tirage
      const r = ouvrir(c, epave(c, 3, s, cote0 * (w0 - 1), 100), 100, graine);
      const pl = r.sc.plan, sArret = pl.sEpave + pl.avant;
      assert.ok(pl.tArrive < 25);
      const ferme0 = B.circuit.limiteA(c, sArret, cote0) < B.circuit.largeurA(c, sArret, cote0) + pl.depage + S.margeRail;
      const ouvert1 = B.circuit.limiteA(c, sArret, -cote0) >= B.circuit.largeurA(c, sArret, -cote0) + pl.depage + S.margeRail;
      if (ouvert1 && ferme0) {
        assert.equal(pl.cote, -cote0, 'côté fermé à s = ' + s + ' : l\'autre côté doit être pris');
        trouve++;
      }
    }
    assert.ok(trouve > 0, theme + ' : au moins un côté fermé rencontré');
  }
});

test('budget : deux scènes au plus ; palier bas, figure simplifiée ; aucune allocation par image après l\'habillage', () => {
  const c = circuit(11);
  const v3 = epave(c, 3, 1200, 2, 100), v4 = epave(c, 4, 1250, -2, 101), v5 = epave(c, 5, 1300, 0, 102);
  const co = { graine: 11, voitures: [] }; co.voitures[3] = v3; co.voitures[4] = v4; co.voitures[5] = v5;
  const ctx = { course: co, cameraPos: [v3._physx.x + 8, v3._physx.y + 4, v3._physx.z + 8] };
  const mgr = PP.creer(c);
  assert.equal(mgr.scenes.length, 2, 'deux emplacements de scène, préparés une fois');
  PP.suivre(mgr, 100, ctx);
  PP.suivre(mgr, 102, ctx);
  const actives = mgr.scenes.filter(s => s.actif);
  assert.equal(actives.length, 2);
  assert.ok(!actives.some(s => s.id === 5), 'la troisième épave reste sans scène');
  assert.ok(mgr.piloteDehors >= 0, 'pilotes dehors tenus');
  // la voiture retirée de la course libère sa place pour la suivante
  delete co.voitures[3];
  PP.suivre(mgr, 103, ctx);
  assert.ok(mgr.scenes.some(s => s.actif && s.id === 5), 'la place libérée revient à la troisième épave');
  assert.ok(mgr.scenes.some(s => s.actif && s.id === 4), 'épave présente : scène tenue');
  // palier bas : figure simplifiée (aucune pièce de détail) ; figure complète imposée
  const complet = [], simple = [];
  PP.animer(mgr, 103.5, { ...ctx, detail: true }, complet);
  PP.animer(mgr, 103.5, { ...ctx, detail: false }, simple);
  const corps = l => l.filter(o => !o.fxFire && !o.fxSmoke && !o.fxSpark);
  const sc4 = mgr.scenes.find(s => s.actif && s.id === 4), sc5 = mgr.scenes.find(s => s.actif && s.id === 5);
  const nCorps = sc5.m.nCorps;
  assert.equal(nCorps, sc4.m.nCorps, 'les deux figures ont le même corps');
  const details = sc5.m.pieces.slice(0, nCorps).filter(o => o.detailStand).length;
  assert.ok(details > 0, 'la figure a des pièces de détail');
  assert.equal(corps(complet).length, 2 * nCorps, 'figures complètes : ' + corps(complet).length);
  assert.equal(corps(simple).length, 2 * (nCorps - details), 'palier bas : figures simplifiées : ' + corps(simple).length);
  assert.ok(corps(simple).every(o => !o.detailStand), 'aucune pièce de détail au palier bas');
  // aucune allocation par image après l'habillage : le graphe d'objets atteint depuis le gestionnaire est inchangé
  const collecter = (o, vues) => {
    if (!o || typeof o !== 'object' || vues.has(o)) return;
    vues.add(o);
    if (Array.isArray(o)) { for (const x of o) collecter(x, vues); return; }
    if (ArrayBuffer.isView(o)) return;
    for (const k of Object.keys(o)) collecter(o[k], vues);
  };
  const avant = new Set(); collecter(mgr, avant);
  const sortie = [];
  for (let i = 0; i < 240; i++) {
    const t = 103.5 + i / 120;
    sortie.length = 0;
    PP.suivre(mgr, t, ctx);
    PP.animer(mgr, t, ctx, sortie);
    PP.lumieres(mgr, t, sortie);
  }
  const apres = new Set(); collecter(mgr, apres);
  assert.equal(apres.size, avant.size, 'aucun objet nouveau dans le gestionnaire après 240 images');
  for (const o of avant) assert.ok(apres.has(o), 'objet conservé');
  // terminer : plus aucune scène
  PP.terminer(mgr);
  assert.equal(mgr.scenes.filter(s => s.actif).length, 0);
  assert.equal(mgr.piloteDehors, -1);
});

test('périmètre : seule une explosion fatale ouvre une scène ; les autres abandons gardent leur logique', () => {
  const c = circuit(11);
  const v = epave(c, 3, 1200, 2, 100);
  const co = { graine: 11, voitures: [] }; co.voitures[3] = v;
  const ctx = { course: co, cameraPos: [v._physx.x + 8, v._physx.y + 4, v._physx.z + 8] };
  const mgr = PP.creer(c);
  v.causeAbandon = 'feu';                       // le modèle épave de la Route sans fin : pas de scène ici
  PP.suivre(mgr, 100, ctx);
  assert.equal(mgr.scenes.filter(s => s.actif).length, 0, 'abandon non explosif : aucune scène');
  assert.equal(mgr.piloteDehors, -1);
  v.causeAbandon = 'explosion';
  delete v.etat.epave;                          // pas d'état d'épave : rien à animer
  PP.suivre(mgr, 100, ctx);
  assert.equal(mgr.scenes.filter(s => s.actif).length, 0);
  v.etat.epave = { t0: 100 };
  PP.suivre(mgr, 100, ctx);
  assert.equal(mgr.scenes.filter(s => s.actif).length, 1, 'épave explosive : scène ouverte');
  assert.equal(mgr.piloteDehors, 3);
  // t0 absent : la scène s'ouvre à l'instant détecté
  const v2 = epave(c, 4, 1250, -2, 101); v2.etat.epave = {};
  co.voitures[4] = v2;
  PP.suivre(mgr, 101.5, ctx);
  const sc2 = mgr.scenes.find(s => s.actif && s.id === 4);
  assert.ok(sc2 && sc2.t0 === 101.5, 't0 par défaut : l\'instant détecté');
});