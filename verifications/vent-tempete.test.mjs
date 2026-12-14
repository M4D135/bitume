// Grand vent et orage (David, 14/12/2026) : réglage, météo, pluie, feuilles, éclairs, sons et menus.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const lire = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const formes = new Map(), ctx = vm.createContext({ FRender: { forme: (n, t) => formes.set(n, t) }, performance });
for (const f of ['conditions-course.js', 'meteo.js', 'poste/vent-champ.js', 'poste/feuilles-vol.js', 'poste/foudre.js', 'tempete.js']) vm.runInContext(lire(f), ctx, { filename: f });
const B = ctx.BITUME, M = B.meteo, C = B.conditionsCourse, jeu = lire('jeu.js'), html = lire('index.html');

test('le vent est un réglage à cinq crans, « naturel » par défaut, résolu avec les autres conditions', async () => {
  assert.deepEqual(Object.keys(C.VENTS), ['naturel', 'calme', 'brise', 'fort', 'tempete']);
  assert.equal(C.normaliserVent('ouragan'), 'naturel'); assert.equal(C.normaliserVent(undefined), 'naturel');
  assert.equal((await C.resoudre({ saison: 'ete', meteo: 'pluie', vent: 'tempete' })).vent, 'tempete');
  for (const v of Object.keys(C.VENTS)) assert.ok(html.includes(`name="vent" value="${v}"`), v + ' au menu');
  for (const s of ["reglages.vent = B.conditionsCourse.normaliserVent(t.value)", "reglages.forcePluie, reglages.vent].join('|')"]) assert.ok(jeu.includes(s), s);
});

test('vent choisi : direction constante, rafales dans le sens du vent, dérive exactement intégrée', () => {
  const v = [0, 0, 0, 0], a = [0, 0, 0, 0], b = [0, 0, 0, 0], h = 1e-4;
  for (const cap of [.4, 2.4, 5.1]) for (const vitesse of [.4, 5, 13, 23]) {
    let somme = 0, max = 0, n = 0;
    for (let t = 0; t < 600; t += .37) { M.ventJeu(t, 1, v, .8, vitesse, cap); const l = v[0] * Math.cos(cap) + v[1] * Math.sin(cap); somme += l; n++; max = Math.max(max, l);
      assert.ok(l > .6 * vitesse, 'jamais à contre-vent'); assert.ok(Math.abs(-v[0] * Math.sin(cap) + v[1] * Math.cos(cap)) <= .1401 * vitesse); }
    assert.ok(Math.abs(somme / n / vitesse - 1) < .02, 'moyenne tenue'); assert.ok(max > 1.3 * vitesse, 'rafales');
    for (const t of [.3, 7.9, 250]) { M.ventJeu(t, 0, v, 0, vitesse, cap); M.ventJeu(t - h, 0, a, 0, vitesse, cap); M.ventJeu(t + h, 0, b, 0, vitesse, cap);
      for (const k of [0, 1]) assert.ok(Math.abs((b[k + 2] - a[k + 2]) / (2 * h) - v[k]) < 1e-4); }
  }
  M.ventJeu(0, 0, v, 0, 23, 1); assert.equal(v[2], 0); assert.equal(v[3], 0);
});

test('force du grand vent : nulle au calme et au vent naturel, entière dans la tempête, la même pour toute la salle', () => {
  const f = v => M.forceVent({ ventChoisi: v });
  assert.equal(M.forceVent({}), 0); assert.equal(f(.4), 0); assert.ok(f(5) > .1 && f(5) < .2); assert.ok(f(13) > .45 && f(13) < .6); assert.equal(f(23), 1);
  assert.ok(M.forceVent({ furie: 1 }) > .3, 'le déluge au vent naturel couche déjà un peu les arbres');
  assert.equal(M.capVent(17017), M.capVent(17017)); assert.notEqual(M.capVent(17017), M.capVent(17018));
  const S = { meteo: Object.assign(M.pour('pluie'), { ventChoisi: 23, capVent: 2 }) };
  for (let i = 0; i < 120; i++) M.avancer(S, 1 / 60);
  const image = M.ambiance(S.meteo); assert.ok(Math.abs(image.grandVent[0] - Math.cos(2)) < 1e-12 && image.grandVent[2] === 1);
  assert.ok(Math.hypot(image.deriveX, image.deriveZ) > 30, 'les nuages suivent la dérive');
});

test('la tempête sous la pluie est un orage fixe, et le vent ne touche ni à l\'eau ni à la conduite', () => {
  const bloc = jeu.match(/    const vent = B\.conditionsCourse\.normaliserVent\(k\.vent\)[\s\S]*?\n    \}\n/)[0];
  assert.match(bloc, /vent === 'tempete' && k\.meteo === 'pluie'/); assert.match(bloc, /m\.phase = 'orage'/); assert.doesNotMatch(bloc, /mouille|furie|adherence/);
  const eau = choisi => { const S = { meteo: Object.assign(M.pour('pluie'), choisi ? { ventChoisi: 23, capVent: 1 } : {}) }; for (let i = 0; i < 600; i++) M.avancer(S, 1 / 60); return S.meteo.mouille; };
  assert.equal(eau(true), eau(false));
});

test('feuilles et brindilles : volent sous le vent, restent au-dessus du sol, se taisent sous un toit et au calme', () => {
  assert.ok(formes.has('tempete-feuille') && formes.has('tempete-brindille'));
  const e = B.tempete.creer(17, { sol: (x, z) => .02 * x }), ctxVue = { force: 1, vitesse: 23, cap: .7, derive: [0, 0], pose: [0, 1, 0], qualite: 'high', saison: 'automne', abri: false, vue: 0 };
  let m, dx = 0, n = 0, avant = new Map();
  for (let i = 0; i < 180; i++) { const sortie = [], v = [0, 0, 0, 0]; M.ventJeu(i / 60, 0, v, 0, 23, .7); ctxVue.derive = [v[2], v[3]]; m = B.tempete.dessiner(e, i / 60, ctxVue, sortie);
    for (const o of sortie) { assert.ok(o.p.every(Number.isFinite) && o.alpha > 0 && o.alpha <= 1); assert.ok(o.p[1] > .02 * o.p[0] - .12, 'sous le sol');
      const q = avant.get(o); if (q) { const d = (o.p[0] - q[0]) * Math.cos(.7) + (o.p[2] - q[1]) * Math.sin(.7); if (Math.abs(d) < 2) { dx += d * 60; n++; } } avant.set(o, [o.p[0], o.p[2]]); } }
  assert.ok(m.feuilles > 550 && m.feuilles <= B.tempete.FEUILLES.high + B.tempete.NAPPE.high, m.feuilles + ' feuilles'); assert.ok(m.brindilles > 10); assert.ok(dx / n > 6, 'vitesse moyenne sous le vent ' + (dx / n).toFixed(1) + ' m/s');
  const rien = []; B.tempete.dessiner(e, 3.1, { ...ctxVue, abri: true }, rien); assert.equal(rien.length, 0);
  B.tempete.dessiner(e, 3.2, { ...ctxVue, force: 0 }, rien); assert.equal(rien.length, 0);
  B.tempete.dessiner(e, 3.3, { ...ctxVue, qualite: 'off' }, rien); assert.equal(rien.length, 0);
});

test('éclair : tracé devant la caméra une demi-seconde, sans clignotement général, tonnerre au bon éloignement', () => {
  const e = B.tempete.creer(5, { sol: () => 0 }); B.tempete.frapper(e, 10, 14.2, .3, [0, 1, 0], 0);
  assert.ok(e.coup.distance > 320 && e.coup.distance < 1820); assert.ok(e.coup.objets.length >= 45 && e.coup.objets.length <= 260); assert.ok(e.coup.gaine.length > 10 && e.coup.gaine.length <= 62);
  let vus = 0; for (let t = 10; t < 10.6; t += 1 / 60) { const s = []; B.tempete.dessinerEclair(e, t, s); if (s.length) vus++; for (const o of s) assert.ok(o.p.every(Number.isFinite) && o.s.every(v => v > 0)); }
  assert.ok(vus > 25, vus + ' images');
  // Lumière pour le moteur : direction unitaire, deux montées au plus (coup et un rallumage), éteinte ensuite.
  B.tempete.frapper(e, 20, 14.2, .3, [0, 1, 0], 0); let montees = 0, avant = 0, monte = false;
  for (let t = 0; t < .84; t += .004) { const l = B.tempete.lumiere(e, 20 + t, [0, 1, 0]); assert.ok(Math.abs(Math.hypot(l[0], l[1], l[2]) - 1) < 1e-9 && l[1] > .1 && l[3] >= 0 && l[3] <= 4);
    if (l[3] > avant + 1e-9 && !monte) { montees++; monte = true; } else if (l[3] < avant) monte = false; avant = l[3]; }
  assert.ok(montees >= 1 && montees <= 2, montees + ' montées'); assert.equal(B.tempete.lumiere(e, 21, [0, 1, 0]), null); const fin = []; B.tempete.dessinerEclair(e, 21, fin); assert.equal(fin.length, 0); assert.equal(e.coup, null);
  for (const p of [3.1, 7.7, 12.9]) { const d = M.distanceEclair({ prochainEclair: p }); assert.ok(d >= 0 && d < 1); assert.equal(d, M.distanceEclair({ prochainEclair: p })); }
  assert.ok(jeu.includes('const loin = B.meteo.distanceEclair(mt);'), 'image et son partagent le coup');
});

test('sons du climat : synthèse en mémoire, aucune ressource, boucles coupées en pause', () => {
  const son = lire('son.js');
  for (const s of ['son-vent', 'son-feuillage', 'son-sifflement', 'son-pluie-forte', 'son-tonnerre-proche', 'son-tonnerre-loin']) { assert.ok(son.includes(`'${s}'`), s); assert.doesNotMatch(lire('poste/' + s + '.js'), /fetch|Audio\(|base64/); }
  assert.match(son, /for \(const nom in bouclesClimat\) vise\(bouclesClimat\[nom\]\.g\.gain, 0, t, \.08\);/);
});
