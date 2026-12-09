import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../src/effets-saison.js');
const E = globalThis.BITUME.effetsSaison;
let controles = 0;
const verifier = (nom, f) => { f(); controles++; console.log('ok ' + nom); };
function fixture(type = 'neige') {
  let appels = 0;
  const c = { graine: 47, theme: type === 'neige' ? 'montagne' : 'foret' };
  const decor = { saison: { neige: type === 'neige', feuilles: type === 'feuilles' }, sol(x, z) { appels++; return x * .008 + z * .006; },
    sourcesFeuilles: Array.from({ length: 25 }, (_, i) => ({ x: (i % 5 - 2) * 11, z: (Math.floor(i / 5) - 2) * 11, y: 8, sol: 0, rayon: 3 })) };
  return { c, decor, get appels() { return appels; }, reset() { appels = 0; } };
}
function contexte(qualite = 'high', vue = 0) { return { qualite, vue, nuit: 0, pluie: 1, ventX: 0, ventZ: 0, pose: { x: 0, y: 2, z: 0 } }; }
function stabiliser(etat, ctx, fin = 3, hz = 60) {
  const out = [];
  for (let i = 0; i <= fin * hz; i++) { out.length = 0; E.dessiner(etat, i / hz, ctx, out); }
  return out;
}
const snapshot = out => out.map(o => ({ p: o.p.slice(), s: o.s.slice(), r: o.r.slice(), color: o.color.slice(), alpha: o.alpha }));
const inventaire = e => e.vues.flatMap(v => [v.feuilles, v.neige, v.sol].flatMap(p => p.slots.map(s => s.objet)));

verifier('précipitations réservées aux profils neigeux ; feuilles aux arbres automnaux', () => {
  for (const type of ['neige', 'feuilles', 'ete']) {
    const q = fixture(type), e = E.creer(q.c, q.decor), out = stabiliser(e, contexte('ultra'));
    if (type === 'ete') assert.equal(out.length, 0);
    else { assert(out.length > 15); assert(out.every(o => o.effetSaison === (type === 'neige' ? 'neige' : 'feuille'))); }
  }
  const q = fixture(); q.decor.saison.neige = false; q.c.theme = 'cote';
  assert.equal(stabiliser(E.creer(q.c, q.decor), contexte()).length, 0);
});
verifier('paliers croissants et arrêt effectif, sans nouvelle lecture du sol', () => {
  for (const type of ['neige', 'feuilles']) {
    let avant = -1;
    for (const qualite of ['off', 'low', 'medium', 'high', 'ultra']) {
      const q = fixture(type), e = E.creer(q.c, q.decor), ctx = contexte(qualite), out = stabiliser(e, ctx);
      // Le tapis de feuilles au sol partage le profil automnal : son budget s'ajoute à celui des feuilles.
      const plafond = E.BUDGETS[qualite][type] + (type === 'feuilles' ? E.BUDGETS[qualite].sol : 0);
      assert(out.length > avant); assert(out.length <= plafond); avant = out.length;
      q.reset(); ctx.qualite = 'off'; out.length = 0; E.dessiner(e, 4, ctx, out); assert.equal(out.length, 0); assert.equal(q.appels, 0);
    }
  }
});
verifier('neige météo explicite hors hiver, intensité finale et interdiction persistante au Sud', () => {
  const q = fixture('ete'), e = E.creer(q.c, q.decor), ctx = contexte('ultra');
  ctx.pluie = 0; ctx.neige = .8;
  assert(stabiliser(e, ctx).length > 30);
  q.c.theme = 'cote'; assert.equal(stabiliser(E.creer(q.c, q.decor), ctx).length, 0);
  ctx.neige = 0; const out = []; E.dessiner(e, 3.02, ctx, out); assert(out.length > 0);
  for (let i = 1; i <= 240; i++) { out.length = 0; E.dessiner(e, 3.02 + i / 60, ctx, out); }
  assert.equal(out.length, 0);
});
verifier('neige sans eau, sans abri, sans sous-sol ; objets 3D petits et proches', () => {
  const q = fixture(); q.decor.niveauEau = 0; q.decor.sol = (x, z) => x < 0 ? -1 : 1;
  const e = E.creer(q.c, q.decor), ctx = contexte('ultra'), out = [];
  for (let i = 0; i < 900; i++) {
    out.length = 0; E.dessiner(e, i / 30, ctx, out);
    for (const o of out) {
      assert(o.p[0] > 0); assert(o.p[1] > 1); assert(Math.hypot(o.p[0], o.p[1] - 2, o.p[2]) < E.PORTEE_NEIGE);
      assert.equal(o.overlay, false); assert.equal(o.fx, true); assert.equal(o.collision, undefined);
      assert(o.s.every(v => v > 0 && v < .07)); assert(o.alpha > 0 && o.alpha <= .78);
    }
  }
  ctx.abri = true; out.length = 0; E.dessiner(e, 31, ctx, out); assert.equal(out.length, 0);
  ctx.abri = false; out.length = 0; E.dessiner(e, 31.1, ctx, out); assert.equal(out.length, 0, 'retour progressif à la sortie');
  assert(stabiliser(e, ctx, 4).length > 0);
});
verifier('portails du tunnel et toitures sont masqués aussi vus de l’extérieur', () => {
  const q = fixture(), B = globalThis.BITUME;
  const ancien = B.circuit; B.circuit = { dansTunnel: () => true };
  q.c.x = [0]; q.c.y = [0]; q.c.z = [0];
  const e = E.creer(q.c, q.decor); B.circuit = ancien;
  assert.equal(stabiliser(e, contexte('ultra')).length, 0);
  const b = fixture(); b.decor.obstacles = [{ type: 'box', x: 0, z: 0, hx: 8, hz: 8 }];
  const eb = E.creer(b.c, b.decor);
  for (const o of stabiliser(eb, contexte('ultra'))) assert(Math.abs(o.p[0]) > 8 || Math.abs(o.p[2]) > 8);
});
verifier('déterminisme sans hasard partagé, même temps dans deux pools indépendants', () => {
  const q = fixture(), original = JSON.stringify(q.c), alea = Math.random;
  let e, copie;
  try { Math.random = () => { throw Error('hasard partagé'); }; e = E.creer(q.c, q.decor); copie = E.creer(q.c, q.decor); }
  finally { Math.random = alea; }
  const a = contexte('ultra', 0), b = contexte('ultra', 1), oa = [], ob = [];
  for (let n = 0; n <= 180; n++) { oa.length = ob.length = 0; E.dessiner(e, n / 60, a, oa); E.dessiner(e, n / 60, b, ob); }
  assert.deepEqual(snapshot(oa), snapshot(ob)); assert(oa.every(o => !ob.includes(o)));
  assert.deepEqual(snapshot(oa), snapshot(stabiliser(copie, a)));
  const avant = snapshot(oa); ob.length = 0; b.pose.x = 12; E.dessiner(e, 3, b, ob); assert.deepEqual(snapshot(oa), avant);
  assert.equal(JSON.stringify(q.c), original);
});
verifier('trajectoires absolues et fondus identiques à 30 et 120 Hz', () => {
  for (const type of ['neige', 'feuilles']) {
    const q = fixture(type), a = stabiliser(E.creer(q.c, q.decor), contexte('ultra'), 3, 30), b = stabiliser(E.creer(q.c, q.decor), contexte('ultra'), 3, 120);
    assert.equal(a.length, b.length);
    for (let i = 0; i < a.length; i++) for (const k of ['p', 's', 'r']) for (let j = 0; j < 3; j++) assert(Math.abs(a[i][k][j] - b[i][k][j]) < 1e-9);
  }
});
verifier('vent continu et varié, chute réelle et fonte douce en fin de précipitation', () => {
  const q = fixture(), e = E.creer(q.c, q.decor), ctx = contexte('ultra'), out = stabiliser(e, ctx), connus = new Map(out.map(o => [o, o.p.slice()]));
  ctx.ventX = 14; ctx.ventZ = -8; out.length = 0; E.dessiner(e, 3.016, ctx, out);
  let descend = 0;
  for (const o of out) if (connus.has(o)) { const p = connus.get(o); if (o.p[1] < p[1]) descend++; assert(Math.hypot(o.p[0] - p[0], o.p[2] - p[2]) < .1); }
  assert(descend > 10);
  ctx.pluie = 0; out.length = 0; E.dessiner(e, 3.032, ctx, out); assert(out.length > 0);
  for (let i = 1; i <= 240; i++) { out.length = 0; E.dessiner(e, 3.032 + i / 60, ctx, out); }
  assert.equal(out.length, 0);
});
verifier('pools et tableaux réutilisés sur 2000 images ; sélection et terrain au repos mis en cache', () => {
  const q = fixture(), e = E.creer(q.c, q.decor), ctx = contexte('ultra'), out = stabiliser(e, ctx);
  const objets = inventaire(e), connus = new Set(objets), arrays = objets.map(o => [o.p, o.s, o.r, o.color]);
  q.reset(); const requetes = e.vues[0].stats.requetes;
  for (let i = 0; i < 2000; i++) { out.length = 0; E.dessiner(e, 3 + i / 60, ctx, out); assert(out.every(o => connus.has(o))); assert(out.length <= 480); }
  assert.equal(q.appels, 0); assert.equal(e.vues[0].stats.requetes, requetes);
  objets.forEach((o, i) => { assert.strictEqual(o.p, arrays[i][0]); assert.strictEqual(o.s, arrays[i][1]); assert.strictEqual(o.r, arrays[i][2]); assert.strictEqual(o.color, arrays[i][3]); });
  for (let i = 0; i < 600; i++) { ctx.pose.x = i / 10; out.length = 0; E.dessiner(e, 40 + i / 60, ctx, out); assert(out.every(o => connus.has(o))); }
});
verifier('vrais décors : sources automnales, profils hivernaux et suppression dans le tunnel', () => {
  for (const n of ['circuit', 'carene', 'ecologie', 'saisons', 'vegetation', 'decor']) require('../src/' + n + '.js');
  const B = globalThis.BITUME;
  for (const [graine, theme, longueur] of [[11, 'foret', 4200], [29, 'cote', 3600], [47, 'montagne', 5200]]) {
    const c = B.circuit.creer(graine, { theme, longueur });
    const decor = B.decor.construire(c, { qualite: 'low', vegetation: false, saison: 'hiver' }), e = E.creer(c, decor);
    const ctx = contexte('ultra'); let nombre = 0;
    for (const f of [.1, .3, .5, .7, .9]) { const p = B.circuit.echantillon(c, c.longueur * f); ctx.pose.x = p.x; ctx.pose.y = p.y + 2; ctx.pose.z = p.z; nombre += stabiliser(e, ctx, 2).length; }
    if (theme === 'cote') assert.equal(nombre, 0); else assert(nombre > 20);
    if (theme === 'montagne' && c.tunnel) { const p = B.circuit.echantillon(c, (c.tunnel.debut + c.tunnel.fin) / 2); ctx.pose.x = p.x; ctx.pose.y = p.y + 2; ctx.pose.z = p.z; assert.equal(stabiliser(e, ctx, 2).length, 0); }
    if (theme === 'foret') {
      const automne = B.decor.construire(c, { qualite: 'low', vegetation: false, saison: 'automne' }), feuilles = E.creer(c, automne);
      assert(feuilles.sources.length > 50); const s = feuilles.sources[Math.floor(feuilles.sources.length / 2)];
      ctx.pose.x = s.x; ctx.pose.z = s.z; ctx.pose.y = s.sol + 2;
      assert(stabiliser(feuilles, ctx, 2).some(o => o.effetSaison === 'feuille'));
    }
  }
});
verifier('tapis de feuilles au sol : budget par palier, graine stable, jamais plus loin que sous les arbres', () => {
  const proche = (o, sources) => Math.min(...sources.map(s => Math.hypot(o.p[0] - s.x, o.p[2] - s.z)));
  for (const qualite of ['low', 'medium', 'high', 'ultra']) {
    const q = fixture('feuilles'), e = E.creer(q.c, q.decor), ctx = contexte(qualite), out = stabiliser(e, ctx, 2);
    assert(out.length > 15, qualite + ' : aucun effet automnal');
    const sources = e.sources.map(s => ({ x: s.x, z: s.z }));
    for (const o of out) assert(proche(o, sources) < 8.6, qualite + ' : feuille trop loin de son arbre');
    assert(out.length <= E.BUDGETS[qualite].feuilles + E.BUDGETS[qualite].sol);
    // La même graine redonne le même tapis, au bit près.
    const q2 = fixture('feuilles'), e2 = E.creer(q2.c, q2.decor);
    assert.deepEqual(snapshot(out), snapshot(stabiliser(e2, contexte(qualite), 2)));
  }
});
verifier('le vent fort fait danser le tapis ; le passage d’une voiture le soulève ; sans rien, il reste couché', () => {
  const q = fixture('feuilles'), e = E.creer(q.c, q.decor), ctx = contexte('ultra');
  const sources = e.sources.map(s => ({ x: s.x, z: s.z }));
  const eloigne = out => out.some(o => Math.min(...sources.map(s => Math.hypot(o.p[0] - s.x, o.p[2] - s.z))) > 8.5);
  // Au calme : aucune feuille ne quitte sa place sous l'arbre.
  assert.equal(eloigne(stabiliser(e, ctx, 3)), false, 'le tapis bouge sans vent ni voiture');
  // Vent soutenu : quelques feuilles sautent et rollent au-delà de leur arbre.
  ctx.ventX = 12; ctx.ventZ = -6;
  let vent = false;
  for (let i = 0; i <= 240 && !vent; i++) { const out = []; E.dessiner(e, 3 + i / 60, ctx, out); vent = eloigne(out); }
  assert(vent, 'le vent n’envole aucune feuille');
  // Voiture : lecture seule du sillage exposé par le jeu (BITUME_JEU.session.sillage), vent retombé au calme.
  ctx.ventX = 0; ctx.ventZ = 0;
  for (let i = 0; i <= 240; i++) { const out = []; E.dessiner(e, 7 + i / 60, ctx, out); }
  const sauve = globalThis.BITUME_JEU;
  const s0 = e.sources[0];
  try {
    globalThis.BITUME_JEU = { session: { sillage: { actifs: 1, sources: [{ id: 0, strength: 1, radius: 8, p: [s0.x, s0.sol + .4, s0.z], velocity: [30, 0, 0] }] } } };
    let voiture = false;
    for (let i = 0; i <= 180 && !voiture; i++) { const out = []; E.dessiner(e, 11 + i / 60, ctx, out); voiture = eloigne(out); }
    assert(voiture, 'aucune feuille soulevée au passage de la voiture');
  } finally { globalThis.BITUME_JEU = sauve; }
  // Sans sillage, le tapis retourne à son calme : déterminisme repris.
  assert.equal(eloigne(stabiliser(e, contexte('ultra'), 3)), false);
});
verifier('vrais décors automnaux : le tapis couche sous les arbres et jamais sur la chaussée', () => {
  for (const n of ['circuit', 'carene', 'ecologie', 'saisons', 'vegetation', 'decor']) require('../src/' + n + '.js');
  const B = globalThis.BITUME;
  const c = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
  const automne = B.decor.construire(c, { qualite: 'low', vegetation: false, saison: 'automne' });
  const e = E.creer(c, automne), ctx = contexte('high');
  const w = c.largeur / 2;
  let nombre = 0, nombreSol = 0, frange = 0;
  const tapis = new Set(e.vues.flatMap(v => v.sol.slots.map(s => s.objet)));
  // Les poses suivent la piste en face d'arbres réels : la frange de l'accotement se voit du côté
  // route, le tapis sous les arbres se voit de la clairière ; les clairières restent vides de tapis.
  for (const s of [e.sources[100], e.sources[500], e.sources[900]]) {
    const i = ((Math.round(s.s / c.pas) % c.n) + c.n) % c.n;
    ctx.pose.x = c.x[i]; ctx.pose.y = c.y[i] + 2; ctx.pose.z = c.z[i];
    for (const o of stabiliser(e, ctx, 2)) {
      let d = Infinity;
      for (let i = 0; i < c.n; i += 8) d = Math.min(d, Math.hypot(c.x[i] - o.p[0], c.z[i] - o.p[2]));
      assert(d > w, 'feuille du tapis posée sur la chaussée');
      nombre++;
      if (tapis.has(o)) { nombreSol++; if (d > w + 1 && d < w + 12) frange++; }
    }
  }
  assert(nombreSol > 20, 'tapis trop clair près des arbres automnaux : ' + nombreSol + ' feuilles au sol');
  assert(frange > 5, "aucune feuille de frange sur l'accotement à portée des voitures : " + frange);
});
console.log('effets-saison : ' + controles + ' contrôles passés');
