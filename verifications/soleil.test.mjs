// Position du soleil selon la saison et l'heure (David, 14/12/2026). Valeurs tirées de l'astronomie, pas du code du jeu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
for (const f of ['soleil', 'ambiance', 'conditions-course']) require('../src/' + f + '.js');
const B = globalThis.BITUME, S = B.soleil, RAD = Math.PI / 180;
const proche = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, (m || '') + ' : ' + a + ' au lieu de ' + b);
const hauteur = d => Math.asin(d[1]) / RAD, azimut = d => Math.atan2(d[0], -d[2]) / RAD;
const SAISONS = ['printemps', 'ete', 'automne', 'hiver'];
const base = d => ({ skyTop: [.1, .3, .6], skyBottom: [.6, .7, .8], fog: [.6, .7, .7], sunColor: [1.3, 1.1, .9], ambient: [.3, .35, .4], fogDensity: .001, sunDirection: d });

test('hauteur de midi = 90° − latitude + déclinaison ; plein sud au nord, plein nord au sud', () => {
  for (const [lat, decl] of [[48.85, 23.44], [48.85, 0], [48.85, -23.44], [43.3, 10], [64, 21]]) {
    const c = S.ciel(lat, decl, 0);
    proche(c.hauteur, 90 - lat + decl, 1e-9); proche(Math.abs(c.azimut), 180, 1e-9);
  }
  proche(S.ciel(-33, 20, 0).azimut, 0, 1e-9);
});

test('équinoxe : lever plein est, coucher plein ouest, six heures de part et d’autre de midi', () => {
  for (const lat of [10, 43.3, 60]) {
    proche(S.coucher(lat, 0), 90, 1e-9);
    const matin = S.ciel(lat, 0, -90), soir = S.ciel(lat, 0, 90);
    proche(matin.azimut, 90, 1e-9); proche(soir.azimut, -90, 1e-9); proche(matin.hauteur, 0, 1e-9); proche(soir.hauteur, 0, 1e-9);
  }
});

test('solstices à Paris : durées du jour connues, nuit et jour polaires bornés', () => {
  proche(2 * S.coucher(48.85, 23.44) / 15, 15.96, .08, 'été'); proche(2 * S.coucher(48.85, -23.44) / 15, 8.04, .08, 'hiver');
  assert.equal(S.coucher(80, 20), 180); assert.equal(S.coucher(80, -20), 0);
});

test('chaque lieu : été plus haut que le printemps, puis l’automne, puis l’hiver ; l’hémisphère sud inverse la déclinaison', () => {
  for (const theme of Object.keys(S.LATITUDES)) {
    const lieu = S.lieu({ id: 'essai' }, theme, [.8, .34, .5]), h = Object.fromEntries(SAISONS.map(s => [s, hauteur(S.course(lieu, s).jour)]));
    assert.ok(h.ete > h.printemps && h.printemps > h.automne && h.automne > h.hiver, theme + ' ' + JSON.stringify(h));
    for (const s of SAISONS) {
      const c = S.course(lieu, s);
      proche(Math.hypot(...c.jour), 1, 1e-12); proche(Math.hypot(...c.soir), 1, 1e-12);
      assert.ok(hauteur(c.soir) > 0 && hauteur(c.soir) < hauteur(c.jour), theme + ' ' + s + ' : le soir est plus bas que le jour');
    }
  }
  assert.equal(S.declinaison(-22, 'ete'), -S.declinaison(22, 'ete'));
});

test('nord des circuits : la direction du thème reste l’azimut d’automne, Marseille suit son plan, les Longues Ombres la maquette', () => {
  const reference = [Math.sin(2) * .94, .342, -Math.cos(2) * .94];
  proche(azimut(S.course(S.lieu({ id: 'essai' }, 'sierra', reference), 'automne').jour), azimut(reference), 1e-9);
  assert.equal(S.lieu({ id: 'marseille' }, 'cote', reference).nord, 0);
  const cap = -1.8, soir = S.course(S.lieu({ id: 'forets-du-pacifique', cap: [cap] }, 'foret', reference), 'automne').soir;
  const ecart = Math.atan2(soir[2], soir[0]) - cap;
  proche(Math.atan2(Math.sin(ecart), Math.cos(ecart)) / RAD, 23, 1e-9, '23° à droite de la ligne');
});

test('cycle : le soleil part du jour, touche l’horizon au coucher et au lever, sans saut, et passe par le midi le matin', () => {
  for (const saison of SAISONS) {
    const course = S.course(S.lieu({ id: 'essai' }, 'foret', [.8, .34, .5]), saison), a = B.ambiance.creer(base(course.jour), false, course);
    const a0 = t => { B.ambiance.appliquer(a, 'cycle', t, undefined, .1); return a.heure.sunDirection.slice(); };
    assert.deepEqual(a0(20), course.jour);
    proche(hauteur(a0(134)), 0, 1e-6, saison + ' coucher'); proche(hauteur(a0(307)), 0, 1e-6, saison + ' lever');
    assert.deepEqual(a0(200), course.jour, 'la lune garde la place du jour');
    let avant = a0(90), haut = -1;
    for (let t = 90; t < 141.9; t += .1) { const d = a0(t); assert.ok(Math.hypot(d[0] - avant[0], d[1] - avant[1], d[2] - avant[2]) < .02, saison + ' saut à ' + t); avant = d; }
    avant = a0(309);
    for (let t = 309; t < 345; t += .1) { const d = a0(t); assert.ok(Math.hypot(d[0] - avant[0], d[1] - avant[1], d[2] - avant[2]) < .03, saison + ' saut à ' + t); avant = d; haut = Math.max(haut, hauteur(d)); }
    assert.ok(haut >= hauteur(course.jour) - 1e-9);
  }
});

test('crépuscule : position propre à la saison, carte des ombres comprise', () => {
  const vus = new Set();
  for (const saison of SAISONS) {
    const course = S.course(S.lieu({ id: 'essai' }, 'foret', [.8, .34, .5]), saison), a = B.ambiance.creer(base(course.jour), false, course);
    B.ambiance.appliquer(a, 'crepuscule', 0, undefined, .3);
    assert.deepEqual(a.atmosphere.sunDirection, course.soir);
    assert.deepEqual(B.ambiance.soleilSeance(a, 'crepuscule', null), course.soir); assert.equal(B.ambiance.soleilSeance(a, 'jour', null), null);
    vus.add(azimut(course.soir).toFixed(0));
  }
  assert.equal(vus.size, 4);
});

test('horloge réelle : matin à l’est, soir à l’ouest, lune à la place du décor la nuit, aucune lumière au passage', () => {
  const jour = Date.UTC(2026, 9, 15), h = { type: 'soleil', fuseau: 'UTC', jours: [{ midi: jour + 12 * 36e5, lever: jour + 6 * 36e5, coucher: jour + 18 * 36e5, polaire: 0 }] };
  const part = x => B.conditionsCourse.partJour(jour + x * 36e5, h);
  proche(part(6), -1, 1e-9); proche(part(12), 0, 1e-9); proche(part(18), 1, 1e-9); proche(part(15), .5, 1e-9);
  const lieu = { latitude: 47.5, nord: 0 }, course = S.course(lieu, 'automne');
  const a = x => { const e = B.ambiance.creer(base(course.jour), false, course); B.ambiance.poserHeure(e, part(x)); B.ambiance.appliquerReel(e, B.conditionsCourse.nuitReelle(jour + x * 36e5, h), 0, .1); return e; };
  const matin = a(8).atmosphere.sunDirection, soir = a(16).atmosphere.sunDirection;
  assert.ok(matin[0] > 0 && soir[0] < 0, 'est le matin, ouest le soir'); proche(matin[1], soir[1], 1e-9);
  assert.ok(hauteur(a(12).atmosphere.sunDirection) > hauteur(matin));
  assert.deepEqual(a(23).atmosphere.sunDirection, course.jour, 'la lune est à la place du décor');
  assert.ok(Math.max(...a(18).atmosphere.sunColor) < .12, 'éteint au passage du soleil à la lune');
  const sans = B.ambiance.creer(base(course.jour), false); B.ambiance.poserHeure(sans, .5); assert.equal(sans.soleilReel, null);
});
