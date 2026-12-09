// Brume de chaleur (lot S5, 9 décembre 2026) : voiles au-dessus du bitume, matière fumée FERRO,
// passe transparente à profondeur testée. La suite tient le contrat du module sans navigateur :
// portes d'intensité (été, soleil haut, sec), budgets par palier, placement sur la chaussée,
// exclusion des ouvrages couverts, tapis roulant sans saut, déterminisme à graine et aucune
// allocation à la passe. Premier appel après création : les voiles se laissent naître en 1,2 s
// (fondu de réapparition) — les sondes amorcent donc toujours une première image.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
for (const f of ['circuit', 'couverts', 'brume-chaleur']) require('../src/' + f + '.js');
const B = globalThis.BITUME;
let n = 0;
const verifier = (nom, f) => { f(); n++; console.log('ok  ' + nom); };

const c = B.circuit.creer(17017, { theme: 'foret', longueur: 4200, nom: 'Sonde' });
const hautCol = B.circuit.creer(47, { theme: 'montagne', longueur: 5200, nom: 'Haut-Col' });
const BR = B.brumeChaleur;

// Contexte de dessin : caméra sur l'axe, à 1,4 m, regardant devant le long de la route.
function contexte(circuit, s, qualite, extra = {}) {
  const q = B.circuit.echantillon(circuit, s);
  return Object.assign({
    c: circuit, s, qualite,
    pose: [q.x, q.y + 1.4, q.z],
    axe: [Math.cos(q.cap), 0, Math.sin(q.cap)],
    saison: 'ete', soleil: .8, nuit: 0, pluie: 0, mouille: 0, nuage: 0
  }, extra);
}
// Amorce : une première image à t (naissance des voiles, rien ne paraît), la pleine image à
// t + NAISSE + 0,5. Les deux partagent la sortie de l'appelant.
function amorce(etat, ctx, sortie, t = 10) {
  BR.dessiner(etat, t, ctx, sortie);
  return BR.dessiner(etat, t + BR.NAISSE + .5, ctx, sortie);
}
// L'ancre du treillis initial documenté : s + 4 + i·ESPACEMENT, ramenée pour un circuit fermé.
const ancreAttendue = (circuit, s, i) => circuit.ouvert ? s + 4 + i * BR.ESPACEMENT : B.circuit.ramener(circuit, s + 4 + i * BR.ESPACEMENT);
// Plus proche ancre du treillis (celle que le module doit avoir utilisée pour ce voile).
function ancreProche(circuit, s, p) {
  let meilleure = Infinity, indice = -1;
  for (let i = 0; i < BR.NOMBRE.ultra; i++) {
    const a = ancreAttendue(circuit, s, i), q = B.circuit.echantillon(circuit, a);
    const d = Math.hypot(q.x - p[0], q.z - p[2]);
    if (d < meilleure) { meilleure = d; indice = i; }
  }
  return { indice, distance: meilleure };
}

verifier('le module expose son contrat complet', () => {
  for (const f of ['creer', 'dessiner', 'liberer', 'intensite']) assert.equal(typeof BR[f], 'function', f);
  assert.ok(Object.isFrozen(BR.NOMBRE) && Object.isFrozen(BR.PORTEE));
  assert.equal(BR.NOMBRE.low, 0, 'Rien en Légère');
  assert.equal(BR.NOMBRE.medium, 10);
  assert.equal(BR.NOMBRE.high, 16);
  assert.equal(BR.NOMBRE.ultra, 24);
  assert.ok(BR.PORTEE.medium < BR.PORTEE.high && BR.PORTEE.high < BR.PORTEE.ultra);
});

verifier('intensité : été seul, soleil haut seul, bitume sec seul', () => {
  assert.equal(BR.intensite({ saison: 'ete', soleil: .8 }), 1, 'plein régime');
  assert.equal(BR.intensite({ saison: 'ete', soleil: .18 }), 0, 'au seuil : rien');
  assert.equal(BR.intensite({ saison: 'ete', soleil: .10 }), 0, 'soleil bas : rien');
  const mi = BR.intensite({ saison: 'ete', soleil: .25 });
  assert.ok(mi > .2 && mi < .8, `mi-soleil ${mi}`);
  for (const saison of ['printemps', 'automne', 'hiver']) assert.equal(BR.intensite({ saison, soleil: .9 }), 0, saison);
  assert.equal(BR.intensite({ saison: { id: 'ete' }, soleil: .8 }), 1, 'profil de saison accepté');
  assert.equal(BR.intensite({ saison: { id: 'hiver' }, soleil: .8 }), 0);
  assert.equal(BR.intensite({ soleil: .8 }), 0, 'sans saison : rien');
  assert.equal(BR.intensite({ saison: 'ete' }), 0, 'sans soleil : rien (hook qui oublie une entrée)');
  assert.equal(BR.intensite({}), 0);
});

verifier('intensité : la nuit, même avec la lune au zénith, pas de mirage', () => {
  // La nuit, la lune tient la place de midi du décor : seule la part de nuit distingue.
  assert.equal(BR.intensite({ saison: 'ete', soleil: .342, nuit: 1 }), 0, 'nuit pleine : rien');
  assert.equal(BR.intensite({ saison: 'ete', soleil: .342, nuit: .5 }), .5, 'à moitié : moitié');
  assert.equal(BR.intensite({ saison: 'ete', soleil: .342, nuit: 0 }), 1, 'jour : plein régime au midi du décor');
});

verifier('intensité : pluie, mouille et nuage éteignent ou affaiblissent la brume', () => {
  assert.equal(BR.intensite({ saison: 'ete', soleil: .8, pluie: .3 }), 0, 'pluie : rien');
  assert.equal(BR.intensite({ saison: 'ete', soleil: .8, mouille: .5 }), 0, 'piste mouillée : rien');
  assert.ok(BR.intensite({ saison: 'ete', soleil: .8, pluie: .01 }) > .95, 'grain de pluie : presque rien de moins');
  const couvert = BR.intensite({ saison: 'ete', soleil: .8, nuage: 1 });
  assert.ok(Math.abs(couvert - .35) < 1e-9, `ciel couvert × 0,35 : ${couvert}`);
  assert.equal(BR.intensite({ saison: 'ete', soleil: .8, pluie: 0, mouille: 0, nuage: 0 }), 1);
});

verifier('creer : pool fixé, phases et variations à la graine mulberry32', () => {
  const a = BR.creer(17017), b = BR.creer(17017), d = BR.creer(99);
  assert.equal(a.voiles.length, BR.NOMBRE.ultra);
  const cle = v => JSON.stringify([v.phase, v.long, v.haut, v.a0]);
  assert.equal(cle(a.voiles[3]), cle(b.voiles[3]), 'même graine, mêmes tirets');
  assert.notEqual(cle(a.voiles[3]), cle(d.voiles[3]), 'graine autre, tirets autres');
  for (const v of a.voiles) {
    for (const p of v.phase) assert.ok(p >= 0 && p < 2 * Math.PI);
    assert.ok(v.haut > BR.HAUTEUR * .85 && v.haut < BR.HAUTEUR * 1.15);
    assert.ok(v.a0 > BR.A0 * .8 && v.a0 < BR.A0 * 1.2);
    assert.equal(v.objet.shape, 'sphere');
    assert.ok(v.objet.fx && v.objet.fxSmoke && v.objet.lit, 'matière fumée éclairée par le soleil');
    assert.equal(v.objet.alpha, 0);
  }
});

verifier('hors portes ou palier bas : aucune passe, rien de poussé', () => {
  const etat = BR.creer(17017), sortie = [];
  BR.dessiner(etat, 10, contexte(c, 400, 'low'), sortie);
  assert.equal(sortie.length, 0, 'Légère : aucun voile');
  assert.equal(etat.stats.dessines, 0);
  BR.dessiner(etat, 10, contexte(c, 400, 'high', { saison: 'hiver' }), sortie);
  assert.equal(sortie.length, 0, 'hiver : aucun voile');
  BR.dessiner(etat, 10, contexte(c, 400, 'high', { saison: 'ete', soleil: .05 }), sortie);
  assert.equal(sortie.length, 0, 'nuit : aucun voile');
  BR.dessiner(etat, 10, contexte(c, 400, 'inconnu'), sortie);
  assert.equal(sortie.length, 0, 'palier inconnu : aucun voile');
  const brut = contexte(c, 400, 'high');
  BR.dessiner(etat, 10, { c: brut.c, s: brut.s, pose: brut.pose, axe: brut.axe, qualite: 'high' }, sortie);
  assert.equal(sortie.length, 0, 'sans saison ni soleil : intensité calculée à zéro, rien');
});

verifier('dessiner : les cartes de Fine suivent la chaussée devant la caméra', () => {
  const etat = BR.creer(17017), sortie = [];
  const ctx = contexte(c, 400, 'high');
  const stats = amorce(etat, ctx, sortie);
  assert.ok(sortie.length >= 12, `${sortie.length} cartes dessinées`);
  assert.equal(stats.voiles, 16);
  assert.ok(stats.force > .95);
  const yaw = Math.atan2(ctx.axe[0], -ctx.axe[2]);
  for (const o of sortie) {
    assert.ok(o.alpha > .004 && o.alpha <= BR.A0 * 1.2 + 1e-9, `alpha ${o.alpha}`);
    assert.equal(o.s[0], c.largeur + BR.LARGEUR_MARGE, 'largeur : chaussée plus marges');
    assert.equal(o.s[2], BR.EPAISSEUR, 'carte mince dans la profondeur');
    assert.ok(o.s[1] >= BR.HAUTEUR * .85 && o.s[1] <= BR.HAUTEUR * 1.15);
    const { indice, distance } = ancreProche(c, 400, o.p);
    assert.ok(distance < 1.2, `carte ${indice} à ${distance.toFixed(2)} m de son ancre`);
    const q = B.circuit.echantillon(c, ancreAttendue(c, 400, indice));
    assert.ok(o.p[1] > q.y + .05, 'au-dessus de l asphalte');
    const derive = Math.atan2(Math.sin(o.r[1] + yaw), Math.cos(o.r[1] + yaw));
    assert.ok(Math.abs(derive) < .031, 'face large de la carte vers le regard');
  }
});

verifier('derrière le plan de regard : jamais dessiné', () => {
  const etat = BR.creer(17017), sortie = [];
  const ctx = contexte(c, 400, 'high');
  ctx.axe = [-ctx.axe[0], 0, -ctx.axe[2]];
  BR.dessiner(etat, 10, ctx, sortie);
  BR.dessiner(etat, 13, ctx, sortie);
  assert.equal(sortie.length, 0, 'à contre-mer : rien');
});

verifier('portée : au-delà, plus aucun voile', () => {
  const ctxFine = contexte(c, 400, 'high'), ctxMoyen = contexte(c, 400, 'medium');
  const etatFine = BR.creer(17017), etatMoyen = BR.creer(17017);
  const fine = [], moyenne = [];
  BR.dessiner(etatFine, 10, ctxFine, fine);      // naissance : rien ne paraît encore
  BR.dessiner(etatFine, 13, ctxFine, fine);
  BR.dessiner(etatMoyen, 10, ctxMoyen, moyenne);
  BR.dessiner(etatMoyen, 13, ctxMoyen, moyenne);
  for (const o of fine) {
    const d = Math.hypot(o.p[0] - ctxFine.pose[0], o.p[1] - ctxFine.pose[1], o.p[2] - ctxFine.pose[2]);
    assert.ok(d <= BR.PORTEE.high + 1e-6, `Fine : distance ${d}`);
  }
  for (const o of moyenne) {
    const d = Math.hypot(o.p[0] - ctxMoyen.pose[0], o.p[1] - ctxMoyen.pose[1], o.p[2] - ctxMoyen.pose[2]);
    assert.ok(d <= BR.PORTEE.medium + 1e-6, `Moyenne : distance ${d}`);
  }
  assert.ok(moyenne.length > 0 && moyenne.length <= fine.length, `Moyenne ${moyenne.length}, Fine ${fine.length}`);
});

verifier('tunnel : sous la voûte de Haut-Col, aucun voile', () => {
  assert.ok(hautCol.tunnel, 'Haut-Col garde son tunnel');
  const milieu = (hautCol.tunnel.debut + hautCol.tunnel.fin) / 2;
  const sortie = [];
  // En Fine, la portée s'arrête avant le portail de sortie : tout le tapis est sous la roche.
  const ctx = contexte(hautCol, milieu, 'high'), etat = BR.creer(17017);
  BR.dessiner(etat, 10, ctx, sortie);
  BR.dessiner(etat, 13, ctx, sortie);
  assert.equal(sortie.length, 0, 'pas de mirage sous la voûte');
  // Et juste avant le portail, les voiles déjà sous la voûte sont exclus, les autres dessinés.
  const avant = [];
  const ctxAvant = contexte(hautCol, hautCol.tunnel.debut - 30, 'high');
  const etatAvant = BR.creer(17017);
  BR.dessiner(etatAvant, 10, ctxAvant, avant);
  BR.dessiner(etatAvant, 13, ctxAvant, avant);
  assert.ok(avant.length > 0, 'avant le portail : des voiles');
  for (const o of avant) {
    const { indice } = ancreProche(hautCol, hautCol.tunnel.debut - 30, o.p);
    assert.ok(!B.circuit.dansCouvert(hautCol, ancreAttendue(hautCol, hautCol.tunnel.debut - 30, indice)),
      'aucun voile sous un ouvrage couvert');
  }
});

verifier('tapis roulant : réamorcage devant, objets réutilisés, jamais de saut', () => {
  const etat = BR.creer(17017), sortie = [];
  const pool = new Set(etat.voiles.map(v => v.objet));
  const ctx0 = contexte(c, 400, 'high');
  BR.dessiner(etat, 10, ctx0, sortie);
  let ancrages = 0;
  for (let k = 1; k <= 40; k++) {
    sortie.length = 0;
    const s = 400 + k * 30;
    const stats = BR.dessiner(etat, 10 + k * .5, contexte(c, s, 'high'), sortie);
    ancrages = stats.ancrages;
    assert.ok(stats.dessines > 0, `image ${k} : des voiles`);
    const q = B.circuit.echantillon(c, s);
    for (const o of sortie) {
      assert.ok(pool.has(o), 'objet du pool réutilisé, jamais recopié');
      assert.ok(Math.hypot(o.p[0] - q.x, o.p[2] - q.z) < BR.PORTEE.high + 30, 'rien ne traîne loin derrière');
    }
  }
  assert.ok(ancrages > 0, `réamorcages du tapis : ${ancrages}`);
  // Deux appels aux mêmes entrées que la dernière image : mêmes objets, même ordre, mêmes valeurs.
  const ctx = contexte(c, 400 + 40 * 30, 'high'), une = [], deux = [];
  BR.dessiner(etat, 10 + 40 * .5, ctx, une);
  BR.dessiner(etat, 10 + 40 * .5, ctx, deux);
  assert.ok(une.length > 0, 'la même image redessine des voiles');
  for (let i = 0; i < une.length; i++) {
    assert.equal(deux[i], une[i], 'même objet de rendu');
    assert.equal(une[i].alpha, deux[i].alpha);
  }
});

verifier('saut de référence : le tapis se redispose autour de la nouvelle place', () => {
  const etat = BR.creer(17017), sortie = [];
  const ctx0 = contexte(c, 400, 'high');
  BR.dessiner(etat, 10, ctx0, sortie);
  BR.dessiner(etat, 13, ctx0, sortie);
  assert.ok(sortie.length > 0, 'autour de 400 : des voiles');
  sortie.length = 0;
  const saute = contexte(c, 400 + 600, 'high');
  BR.dessiner(etat, 13.5, saute, sortie);   // saut : redisposition, naissance
  BR.dessiner(etat, 15, saute, sortie);     // pleine image autour de 1000
  assert.ok(sortie.length > 0, 'redisposé : des voiles');
  for (const o of sortie) {
    const { indice } = ancreProche(c, 1000, o.p);
    const q = B.circuit.echantillon(c, ancreAttendue(c, 1000, indice));
    assert.ok(Math.hypot(o.p[0] - q.x, o.p[2] - q.z) < 1.2, 'voile redisposé autour de 1000');
  }
  // Sous le seuil de saut, le tapis continue sans redisposition.
  sortie.length = 0;
  BR.dessiner(etat, 15.5, contexte(c, 1010, 'high'), sortie);
  assert.ok(sortie.length > 0, 'glissement de 10 m : le tapis suit');
});

verifier('déterminisme : même graine, mêmes images ; graine autre, autres voiles', () => {
  const a = BR.creer(17017), b = BR.creer(17017), d = BR.creer(4242);
  const ctx0 = contexte(c, 400, 'high');
  BR.dessiner(a, 20, ctx0, []); BR.dessiner(b, 20, ctx0, []); BR.dessiner(d, 20, ctx0, []);
  for (let k = 1; k <= 5; k++) {
    const sa = [], sb = [], sd = [];
    const ctx = contexte(c, 400 + k * 12, 'high');
    const t = 21 + k * .5;
    BR.dessiner(a, t, ctx, sa);
    BR.dessiner(b, t, ctx, sb);
    BR.dessiner(d, t, ctx, sd);
    assert.equal(sa.length, sb.length, `même graine, même compte (image ${k})`);
    for (let i = 0; i < sa.length; i++) {
      assert.deepEqual(sa[i].p, sb[i].p, `p identique image ${k} voile ${i}`);
      assert.deepEqual(sa[i].r, sb[i].r);
      assert.deepEqual(sa[i].s, sb[i].s);
      assert.equal(sa[i].alpha, sb[i].alpha);
    }
    assert.ok(sd.length > 0);
    assert.notDeepEqual(sa.map(o => +o.alpha.toFixed(6)), sd.map(o => +o.alpha.toFixed(6)), 'graine autre : voiles autres');
  }
});

verifier('force imposée : les sondes pilotent l intensité directement', () => {
  const etat = BR.creer(17017), sortie = [];
  const ctxHiver = contexte(c, 400, 'high', { saison: 'hiver', force: 1 });
  BR.dessiner(etat, 10, ctxHiver, sortie);
  BR.dessiner(etat, 13, ctxHiver, sortie);
  assert.ok(sortie.length > 0, 'force 1 par-dessus l hiver');
  sortie.length = 0;
  BR.dessiner(etat, 14, contexte(c, 400, 'high', { force: 0 }), sortie);
  assert.equal(sortie.length, 0, 'force 0 : rien');
});

verifier('liberer : l état rendu ferme sa passe', () => {
  const etat = BR.creer(17017), sortie = [];
  const ctx = contexte(c, 400, 'high');
  BR.dessiner(etat, 10, ctx, sortie);
  BR.liberer(etat);
  const stats = BR.dessiner(etat, 13, ctx, sortie);
  assert.equal(sortie.length, 0);
  assert.equal(stats.force, 0);
  assert.equal(BR.dessiner(null, 10, ctx, sortie), null);
});

verifier('entrée invalide : jamais d exception, rien de poussé', () => {
  const etat = BR.creer(17017), sortie = [];
  BR.dessiner(etat, 10, null, sortie);
  BR.dessiner(etat, 10, { c, s: 400, qualite: 'high' }, sortie);
  BR.dessiner(etat, 10, contexte(c, 400, 'high', { pose: null }), sortie);
  BR.dessiner(etat, 10, contexte(c, NaN, 'high'), sortie);
  assert.equal(sortie.length, 0);
  assert.equal(etat.stats.dessines, 0);
});

console.log(`brume-chaleur : ${n} vérifications passées`);