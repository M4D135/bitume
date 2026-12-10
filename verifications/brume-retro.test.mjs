// Brume-retro (10 décembre 2026, « oui brume retro ») : la brume de chaleur va jusque dans les
// rétroviseurs et la vue J2 est tenue. La suite tient le contrat du lot sans navigateur :
//   - contrat de source sur src/jeu.js : le bloc des glaces appelle le module avec la caméra
//     réfléchie (camR) et sa liste (objets), en mode miroir ; le bloc de la vue pose un tapis
//     par vue (contexte.vue) — sans cela J2 et J1 se redisposaient l'un l'autre à chaque image ;
//   - mode miroir : les cartes dessinées sont derrière la voiture, tournées vers la caméra de la
//     glace, dans le budget du palier ; une caméra miroir qui regarde devant ne draw rien ;
//   - indépendance des deux vues : à deux voitures éloignées de plus d'un quart de circuit,
//     chacune garde sa brume (l'ancien état partagé mourait des deux côtés) ;
//   - tapis arrière : réamorcage quand la voiture avance, pool réutilisé, déterminisme à graine,
//     portes (hiver, Légère, force 0), tunnel, liberer.
// Premier appel après création : les voiles se laissent naître en 1,2 s — les sondes amorcent.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
for (const f of ['circuit', 'couverts', 'brume-chaleur']) require('../src/' + f + '.js');
const B = globalThis.BITUME;
let n = 0;
const verifier = (nom, f) => { f(); n++; console.log('ok  ' + nom); };

const c = B.circuit.creer(17017, { theme: 'foret', longueur: 4200, nom: 'Sonde' });
const hautCol = B.circuit.creer(47, { theme: 'montagne', longueur: 5200, nom: 'Haut-Col' });
const BR = B.brumeChaleur;
const jeu = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');

// Caméra posée sur la voiture : celle de la vue (regarde devant) et celle réfléchie d'une glace
// (regarde derrière, comme cameraReflet de src/jeu.js).
function ctxVue(circuit, s, qualite, extra = {}) {
  const q = B.circuit.echantillon(circuit, s);
  return Object.assign({
    c: circuit, s, qualite,
    pose: [q.x, q.y + 1.2, q.z],
    axe: [Math.cos(q.cap), 0, Math.sin(q.cap)],
    saison: 'ete', soleil: .8, nuit: 0, pluie: 0, mouille: 0, nuage: 0
  }, extra);
}
const ctxMiroir = (circuit, s, qualite, extra = {}) => {
  const base = ctxVue(circuit, s, qualite, extra);
  return Object.assign(base, { miroir: true, axe: [-base.axe[0], 0, -base.axe[2]] });
};
function amorce(etat, ctx, sortie, t = 10) {
  BR.dessiner(etat, t, ctx, sortie);
  return BR.dessiner(etat, t + BR.NAISSE + .5, ctx, sortie);
}

verifier('contrat de source : le bloc des glaces appelle le module avec camR et sa liste', () => {
  const debut = jeu.indexOf('function peindreGlace(');
  const fin = jeu.indexOf('// Entre le dessin d\'une vue et ses deux reflets', debut);
  assert.ok(debut > 0 && fin > debut, 'bloc peindreGlace trouvé');
  const bloc = jeu.slice(debut, fin);
  assert.match(bloc, /B\.brumeChaleur\.dessiner\(S\.nature\.brumeChaleur, horlogeReelle, ctxBrume, objets\)/,
    'la glace pousse ses cartes dans sa propre liste');
  assert.match(bloc, /miroir: true/, 'la glace dessine la bande arrière (mode miroir)');
  assert.match(bloc, /ctxBrume\.pose = camR\.pos/, 'l oeil de la brume est celui de la glace');
  assert.match(bloc, /ctxBrume\.axe = axeCamera\(camR, AXE_GLACE\)/, 'le regard de la brume est celui de la glace');
  assert.match(bloc, /ctxBrume\.vue = S === session \? 0 : 1/, 'la glace reprend le tapis de sa vue');
});

verifier('contrat de source : le bloc de la vue pose un tapis par vue (J2)', () => {
  const debut = jeu.indexOf('// Brume de chaleur (lot S5)');
  const fin = jeu.indexOf('// Grêle (lot M2)', debut);
  assert.ok(debut > 0 && fin > debut, 'bloc brume de la vue trouvé');
  const bloc = jeu.slice(debut, fin);
  assert.match(bloc, /contexte\.vue = S === session \? 0 : 1/, 'la vue J2 a son propre tapis');
  assert.match(bloc, /miroir: false, vue: 0/, 'le contexte de la vue n\'est pas un contexte de glace');
});

verifier('miroir : les cartes sont derrière la voiture, tournées vers la glace, dans le budget', () => {
  const etat = BR.creer(17017), sortie = [];
  const ctx = ctxMiroir(c, 400, 'high');
  const stats = amorce(etat, ctx, sortie);
  assert.ok(sortie.length > 0, `${sortie.length} cartes derrière la voiture`);
  assert.ok(sortie.length <= BR.NOMBRE.high, `budget Fine : ${sortie.length} ≤ ${BR.NOMBRE.high}`);
  assert.ok(stats.force > .95);
  const yaw = Math.atan2(ctx.axe[0], -ctx.axe[2]);
  for (const o of sortie) {
    const dx = o.p[0] - ctx.pose[0], dy = o.p[1] - ctx.pose[1], dz = o.p[2] - ctx.pose[2];
    assert.ok(dx * ctx.axe[0] + dy * ctx.axe[1] + dz * ctx.axe[2] > 0, 'devant le plan de la glace');
    const distance = Math.hypot(dx, dy, dz);
    assert.ok(distance <= BR.PORTEE.high + 1e-6, `portée : ${distance}`);
    const derive = Math.atan2(Math.sin(o.r[1] + yaw), Math.cos(o.r[1] + yaw));
    assert.ok(Math.abs(derive) < .031, 'face large de la carte vers la glace');
    assert.ok(o.alpha > .004 && o.alpha <= BR.A0 * 1.2 + 1e-9, `alpha ${o.alpha}`);
  }
});

verifier('miroir : portes conservées (hiver, Légère, force 0) et tunnel exclu', () => {
  const etat = BR.creer(17017), sortie = [];
  BR.dessiner(etat, 10, ctxMiroir(c, 400, 'high', { saison: 'hiver' }), sortie);
  BR.dessiner(etat, 13, ctxMiroir(c, 400, 'high', { saison: 'hiver' }), sortie);
  assert.equal(sortie.length, 0, 'hiver : rien');
  BR.dessiner(etat, 13, ctxMiroir(c, 400, 'low'), sortie);
  assert.equal(sortie.length, 0, 'Légère : rien');
  BR.dessiner(etat, 13, ctxMiroir(c, 400, 'high', { force: 0 }), sortie);
  assert.equal(sortie.length, 0, 'force 0 : rien');
  // Une caméra de glace qui regarde devant ne montre pas la bande arrière.
  const devant = ctxVue(c, 400, 'high', { miroir: true });
  BR.dessiner(etat, 14, devant, sortie);
  BR.dessiner(etat, 15, devant, sortie);
  assert.equal(sortie.length, 0, 'miroir face au tapis avant : rien');
  // Sous la voûte de Haut-Col : pas de mirage derrière non plus.
  const milieu = (hautCol.tunnel.debut + hautCol.tunnel.fin) / 2;
  const etatT = BR.creer(17017), sortieT = [];
  BR.dessiner(etatT, 10, ctxMiroir(hautCol, milieu, 'high'), sortieT);
  BR.dessiner(etatT, 13, ctxMiroir(hautCol, milieu, 'high'), sortieT);
  assert.equal(sortieT.length, 0, 'pas de mirage sous la voûte, derrière compris');
});

verifier('deux vues éloignées : chacune garde sa brume (l\'état partagé mourait des deux côtés)', () => {
  const etat = BR.creer(17017), sortie0 = [], sortie1 = [];
  const s0 = 400, s1 = 400 + c.longueur / 3;   // plus loin que min(SAUT, longueur/4)
  const q0 = B.circuit.echantillon(c, s0 + 40), q1 = B.circuit.echantillon(c, s1 + 40);
  for (let k = 0; k < 12; k++) {
    sortie0.length = 0; sortie1.length = 0;
    const t = 10 + k * .5;
    const st0 = BR.dessiner(etat, t, ctxVue(c, s0 + k * 5, 'high', { vue: 0 }), sortie0);
    const st1 = BR.dessiner(etat, t, ctxVue(c, s1 + k * 5, 'high', { vue: 1 }), sortie1);
    if (k < 2) continue;   // naissances
    assert.ok(st0.dessines > 0, `vue 0 image ${k} : ${st0.dessines}`);
    assert.ok(st1.dessines > 0, `vue 1 image ${k} : ${st1.dessines}`);
    for (const o of sortie1) {
      const d1 = Math.hypot(o.p[0] - q1.x, o.p[2] - q1.z), d0 = Math.hypot(o.p[0] - q0.x, o.p[2] - q0.z);
      assert.ok(d1 < 400, `carte de la vue 1 près de sa voiture (${d1.toFixed(0)} m)`);
      assert.ok(d0 > 500, `carte de la vue 1 pas celle de la vue 0 (${d0.toFixed(0)} m)`);
    }
  }
});

verifier('tapis arrière : la voiture avance, les cartes réamorcent, le pool est réutilisé', () => {
  const etat = BR.creer(17017), sortie = [];
  const pool = new Set(etat.voiles.map(v => v.objet));
  let ancrages = 0;
  for (let k = 0; k < 14; k++) {
    sortie.length = 0;
    const s = 400 + k * 30;
    const stats = BR.dessiner(etat, 10 + k * .5, ctxMiroir(c, s, 'high'), sortie);
    ancrages = stats.ancrages;
    if (k < 2) continue;
    assert.ok(stats.dessines > 0, `image ${k} : des voiles derrière`);
    for (const o of sortie) assert.ok(pool.has(o), 'objet du pool réutilisé, jamais recopié');
  }
  assert.ok(ancrages > 0, `réamorcages de la bande arrière : ${ancrages}`);
  // Deux appels aux mêmes entrées : mêmes objets, mêmes valeurs.
  const ctx = ctxMiroir(c, 400 + 13 * 30, 'high'), une = [], deux = [];
  BR.dessiner(etat, 10 + 13 * .5, ctx, une);
  BR.dessiner(etat, 10 + 13 * .5, ctx, deux);
  assert.ok(une.length > 0);
  for (let i = 0; i < une.length; i++) {
    assert.equal(deux[i], une[i], 'même objet de rendu');
    assert.equal(une[i].alpha, deux[i].alpha);
  }
});

verifier('miroir déterministe : même graine, mêmes cartes ; graine autre, autres cartes', () => {
  const a = BR.creer(17017), b = BR.creer(17017), d = BR.creer(4242);
  const sa = [], sb = [], sd = [];
  for (let k = 0; k < 6; k++) {
    const t = 20 + k * .5;
    if (k === 5) { sa.length = 0; sb.length = 0; sd.length = 0; }
    BR.dessiner(a, t, ctxMiroir(c, 400 + k * 12, 'high'), sa);
    BR.dessiner(b, t, ctxMiroir(c, 400 + k * 12, 'high'), sb);
    BR.dessiner(d, t, ctxMiroir(c, 400 + k * 12, 'high'), sd);
  }
  assert.equal(sa.length, sb.length, `même graine, même compte (${sa.length})`);
  for (let i = 0; i < sa.length; i++) {
    assert.deepEqual(sa[i].p, sb[i].p);
    assert.deepEqual(sa[i].r, sb[i].r);
    assert.equal(sa[i].alpha, sb[i].alpha);
  }
  assert.ok(sd.length > 0);
  assert.notDeepEqual(sa.map(o => +o.alpha.toFixed(6)), sd.map(o => +o.alpha.toFixed(6)), 'graine autre : voiles autres');
});

verifier('liberer : la passe des glaces se ferme comme celle de la vue', () => {
  const etat = BR.creer(17017), sortie = [];
  BR.dessiner(etat, 10, ctxMiroir(c, 400, 'high'), sortie);
  BR.liberer(etat);
  const stats = BR.dessiner(etat, 13, ctxMiroir(c, 400, 'high'), sortie);
  assert.equal(sortie.length, 0);
  assert.equal(stats.force, 0);
});

console.log(`brume-retro : ${n} vérifications passées`);