// T4 (lot arbres, 9 décembre 2026) : le bouleau des parcelles forestières (biomes islande et
// écosse) rejoint le feuillu comme port et comme limbe, avec une couronne plus étroite et un
// budget allégé. Liste ESSENCES du décor inchangée, budget de l'installateur préservé,
// géométrie finie, orientée, dans le cube, déterministe à la graine.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
require('../src/botanique.js');
const A = globalThis.BITUME.botanique;
let controles = 0;
const verifier = (nom, f) => { f(); controles++; console.log('ok ' + nom); };
const hash = t => createHash('sha256').update(JSON.stringify(t)).digest('hex');
const sous = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const total = (e, l, q, v = 0) => A.forme(e, l, q, 'bois', v).length + A.forme(e, l, q, 'toutes', v).length;
const boite = t => t.reduce((b, f) => { for (const p of f.slice(0, 3)) for (let k = 0; k < 3; k++) { b.min[k] = Math.min(b.min[k], p[k]); b.max[k] = Math.max(b.max[k], p[k]); } return b; }, { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });

verifier('la liste des essences du décor reste la même ; le bouleau est une essence de parcelle', () => {
  assert.deepEqual(A.ESSENCES, ['feuillu', 'pin', 'conifere']);
  assert.throws(() => A.forme('chene', false, 'high'), /inconnue/);
  for (const q of A.QUALITES) for (const l of [false, true]) for (let v = 0; v < A.VARIANTES; v++)
    for (const partie of ['bois', 'toutes', 'feuillage', 'clair']) {
      const f = A.forme('bouleau', l, q, partie, v);
      assert.equal(f, A.forme('bouleau', l, q, partie, v));
      assert(f.length > 0);
    }
  assert.equal(A.forme('bouleau', false, 'high').length,
    A.forme('bouleau', false, 'high', 'feuillage').length + A.forme('bouleau', false, 'high', 'clair').length);
});

verifier('toutes les faces du bouleau sont finies, unitaires, orientées et dans le cube de culling', () => {
  for (const q of A.QUALITES) for (const l of [false, true]) for (let v = 0; v < A.VARIANTES; v++)
    for (const partie of ['bois', 'toutes']) for (const t of A.forme('bouleau', l, q, partie, v)) {
      assert.equal(t.length, 6);
      for (const p of t) assert(p.every(Number.isFinite));
      for (const p of t.slice(0, 3)) assert(p.every(n => Math.abs(n) <= .50000001), `${q}/${l}/${v}`);
      const n = cross(sous(t[1], t[0]), sous(t[2], t[0])), aire = Math.hypot(...n);
      assert(aire > 1e-12, 'pas de triangle dégénéré');
      for (const p of t.slice(3)) { assert(Math.abs(Math.hypot(...p) - 1) < 1e-9); assert(dot(n, p) / aire > (partie === 'bois' ? .4 : .99999)); }
    }
});

verifier('les feuilles du bouleau sont de petits limbes doubles, plus étroits que ceux du feuillu', () => {
  for (const q of A.QUALITES) {
    const f = A.forme('bouleau', false, q, 'toutes'), g = A.forme('feuillu', false, q, 'toutes');
    const maxTaille = t => Math.max(...t.flatMap((a, i) => i % 2 ? [] : [Math.max(Math.hypot(...sous(a[0], a[1])), Math.hypot(...sous(a[1], a[2])), Math.hypot(...sous(a[2], a[0])))]));
    for (let i = 0; i < f.length; i += 2) {
      const a = f[i], b = f[i + 1];
      assert.deepEqual(b.slice(0, 3), [a[0], a[2], a[1]]);
      assert(dot(a[3], b[3]) < -.99999);
    }
    const normale = new Set();
    for (const a of f) for (let i = 0; i < 3; i++) normale.add(a[3 + i].map(x => Math.round(x * 8)).join(','));
    assert(normale.size > 80, 'le soleil rencontre de nombreuses orientations de feuilles');
    // Comme pour le feuillu, la borne de petit limbe ne vise que la qualité Fine ;
    // en low, quelques feuilles plus larges tiennent lieu de houppier allégé.
    if (q === 'high') assert(maxTaille(f) <= .036, 'aucun gros panneau remplaçant un houppier');
    assert(maxTaille(f) < maxTaille(g), 'le limbe du bouleau reste plus petit que celui du feuillu');
  }
});

verifier('coûts de détail bornés, LOD allégé, enveloppe verticale du houppier conservée', () => {
  for (const q of A.QUALITES) for (let v = 0; v < A.VARIANTES; v++) {
    const proche = total('bouleau', false, q, v), loin = total('bouleau', true, q, v);
    assert(proche < 24000, 'budget de détail proche par arbre');
    assert(loin < 2400);
    assert(loin < proche);
    if (q === 'high') assert(loin * 3 < proche, 'les feuilles individuelles ne coûtent pas autant au loin');
    const p = boite(A.forme('bouleau', false, q, 'bois', v).concat(A.forme('bouleau', false, q, 'toutes', v)));
    const l = boite(A.forme('bouleau', true, q, 'bois', v).concat(A.forme('bouleau', true, q, 'toutes', v)));
    assert.equal(p.min[1], -.5); assert.equal(l.min[1], p.min[1]);
    assert(p.max[1] > .30 && p.max[1] <= .5); assert(l.max[1] > .30 && l.max[1] <= .5);
    assert(Math.abs(p.max[1] - l.max[1]) < .12, 'la couronne réelle reste à la même hauteur, sans pic artificiel');
  }
  for (const v of [0, 1, 2])
    assert(total('bouleau', false, 'low', v) < total('bouleau', false, 'medium', v)
      && total('bouleau', false, 'medium', v) < total('bouleau', false, 'high', v));
});

verifier('le bouleau est plus étroit et plus léger que le feuillu à qualité égale', () => {
  for (const q of A.QUALITES) for (let v = 0; v < A.VARIANTES; v++) {
    const b = boite(A.forme('bouleau', false, q, 'toutes', v)), f = boite(A.forme('feuillu', false, q, 'toutes', v));
    const largeur = bo => Math.max(bo.max[0] - bo.min[0], bo.max[2] - bo.min[2]);
    assert(largeur(b) < largeur(f), 'la couronne du bouleau domine le fût au lieu de l\'envelopper');
    assert(total('bouleau', false, q, v) <= total('feuillu', false, q, v), 'budget allégé, jamais plus lourd');
  }
});

verifier('couronne ajourée dans quatre directions, masse foliaire conservée au LOD', () => {
  const ANGLES = [0, Math.PI / 4, Math.PI / 2, Math.PI * 3 / 4], PIXELS = 240;
  const proj = (p, a) => [p[0] * Math.cos(a) - p[2] * Math.sin(a), p[1]];
  function masque(triangles, angle, b) {
    const W = Math.ceil((b[2] - b[0]) * PIXELS), H = Math.ceil((b[3] - b[1]) * PIXELS), m = new Uint8Array(W * H);
    for (const t of triangles) {
      const [a, c, d] = t.slice(0, 3).map(p => { const q = proj(p, angle); return [(q[0] - b[0]) * PIXELS, (q[1] - b[1]) * PIXELS]; });
      const dx1 = c[0] - a[0], dy1 = c[1] - a[1], dx2 = d[0] - a[0], dy2 = d[1] - a[1], det = dx1 * dy2 - dy1 * dx2;
      if (Math.abs(det) < 1e-10) continue;
      const x0 = Math.max(0, Math.floor(Math.min(a[0], c[0], d[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], c[0], d[0])));
      const y0 = Math.max(0, Math.floor(Math.min(a[1], c[1], d[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], c[1], d[1])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + .5 - a[0], py = y + .5 - a[1], u = (px * dy2 - py * dx2) / det, v = (dx1 * py - dy1 * px) / det;
        if (u >= 0 && v >= 0 && u + v <= 1) m[y * W + x] = 1;
      }
    }
    return { m, n: m.reduce((s, x) => s + x, 0) };
  }
  for (const angle of ANGLES) {
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const q of A.QUALITES) for (let v = 0; v < A.VARIANTES; v++) for (const loin of [false, true])
      for (const t of A.forme('bouleau', loin, q, 'toutes', v)) for (const p of t.slice(0, 3)) {
        const [x, y] = proj(p, angle); b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
      }
    for (let qi = 0; qi < A.QUALITES.length; qi++) for (let v = 0; v < A.VARIANTES; v++) {
      const q = A.QUALITES[qi], p = masque(A.forme('bouleau', false, q, 'toutes', v), angle, b), l = masque(A.forme('bouleau', true, q, 'toutes', v), angle, b);
      const couverture = p.n / p.m.length, ratio = l.n / p.n;
      let intersection = 0, union = 0;
      for (let i = 0; i < p.m.length; i++) { if (p.m[i] && l.m[i]) intersection++; if (p.m[i] || l.m[i]) union++; }
      assert(couverture >= .13, `bouleau/${q}/${v} : la couronne reste feuillue vue de côté`);
      assert(couverture < .75, 'houppier ajouré, sans coque opaque');
      assert(ratio > .80 && ratio < 1.70, `bouleau/${q}/${v} : le LOD conserve la masse foliaire`);
      assert(intersection / union > .28, `bouleau/${q}/${v} : les masses de feuilles restent dans les mêmes zones`);
    }
  }
});

verifier('squelette hivernal du bouleau : même bois nu, pied conservé', () => {
  for (const q of A.QUALITES) {
    const bois = A.forme('bouleau', false, q, 'bois'), toutes = A.forme('bouleau', false, q, 'toutes');
    const nu = A.formeNue(false, q, 0, 'bouleau');
    assert.equal(A.nomFormeNue(false, q, 0, 'bouleau'), 'arbre-bouleau-nu-proche-' + q);
    assert.deepEqual(nu, bois, 'chaque triangle du bois détaillé conserve ses sommets et normales d’été');
    assert(nu.length <= bois.length + toutes.length);
    const pied = f => Math.min(...f.flatMap(t => t.slice(0, 3).map(p => p[1])));
    assert.equal(pied(nu), pied(bois.concat(toutes)), 'pas de recentrage du squelette lorsque les feuilles tombent');
    assert.equal(A.formeNue(false, q), A.forme('feuillu', false, q, 'bois'), 'le nom nu par défaut reste celui du feuillu');
  }
});

verifier('modeles du bouleau : matières séparées, aucune collision, nuances distinctes', () => {
  const pose = { p: [3, 1, -7], s: [6, 9, 6] };
  for (const q of A.QUALITES) {
    const m = A.modeles('bouleau', q, pose, { variante: 1, couleur: [.19, .30, .10], ecorce: [.58, .56, .50] });
    for (const L of ['proche', 'loin']) {
      assert.equal(m[L].length, L === 'proche' ? 3 : 2);
      assert.equal(m[L][0].mat, 26); assert(m[L][0].boisArbre);
      assert(m[L].slice(1).every(o => o.mat === 27 && !o.boisArbre));
      for (const o of m[L]) assert(!o.collision && !o.solidePhysX, 'feuilles et branches visuelles ne deviennent pas obstacles');
    }
    const hiver = A.modeles('bouleau', q, pose, { variante: 1, nu: true });
    assert(hiver.proche.length === 1 && hiver.loin.length === 1);
    assert.equal(hiver.proche[0].mat, 26);
  }
});

verifier('formes massives du bouleau (lisière, horizon, glace) et déterminisme à la graine', () => {
  for (const l of [false, true]) for (const partie of ['bois', 'toutes']) {
    const m = A.formeMassif('bouleau', l, 1, partie);
    assert(m.length > 0);
    for (const t of m) { assert.equal(t.length, 6); assert(t.every(p => p.every(Number.isFinite))); }
  }
  const avant = hash(A.forme('bouleau', false, 'high', 'toutes', 2));
  delete require.cache[require.resolve('../src/botanique.js')];
  require('../src/botanique.js');
  assert.equal(hash(globalThis.BITUME.botanique.forme('bouleau', false, 'high', 'toutes', 2)), avant);
  assert.equal(new Set(Array.from({ length: A.VARIANTES }, (_, v) => hash(A.forme('bouleau', false, 'high', 'bois', v)))).size, A.VARIANTES);
});

verifier('l’installateur par défaut ne couvre pas le bouleau : budget de triangles du décor préservé', () => {
  const formes = new Map();
  assert(A.installer({ forme: (n, t) => formes.set(n, t) }));
  let triangles = 0; for (const f of formes.values()) triangles += f.length;
  assert(triangles < 300000);
  for (const n of formes.keys()) assert(!n.includes('bouleau'), 'le bouleau n’est enregistré que par les parcelles forestières');
  const parcelles = new Map();
  assert(A.installer({ forme: (n, t) => parcelles.set(n, t) }));
  assert(parcelles.size > 0 && triangles < 300000);
});

console.log(JSON.stringify({ controles, comptes: Object.fromEntries(A.QUALITES.map(q => [q, {
  proche: total('bouleau', false, q), loin: total('bouleau', true, q),
  feuilles: A.organes('bouleau', q).feuilles, branches: A.organes('bouleau', q).branches }])) }));