// Mission 18 : contrat géométrique autonome, cotes en mètres, deux niveaux.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, Script } from 'node:vm';
import test from 'node:test';

const source = readFileSync(new URL('../src/poste/tribune.js', import.meta.url), 'utf8');
const materiaux = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const budgets = [8000, 900];
const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const compte = ps => ps.reduce((n, p) => n + p.tri.length, 0);
const empreinte = ps => JSON.stringify(ps);
const proche = (a, b, message, epsilon = 1e-8) => assert(Math.abs(a - b) <= epsilon, `${message} : ${a} / ${b}`);

function charger() {
  const temoin = Object.freeze({ intact: true });
  const ctx = createContext({ BITUME: { poste: { temoin } } });
  new Script('Math.random=()=>{throw new Error("Hasard global interdit")};Object.freeze(Math);').runInContext(ctx);
  new Script(source, { filename: 'src/poste/tribune.js' }).runInContext(ctx, { timeout: 1000 });
  assert.equal(ctx.BITUME.poste.temoin, temoin);
  assert.equal(typeof ctx.BITUME.poste.tribune.creer, 'function');
  return ctx.BITUME.poste.tribune;
}
function bornes(ps) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of ps) for (const t of p.tri) for (const v of t.slice(0, 3)) for (let k = 0; k < 3; k++) {
    min[k] = Math.min(min[k], v[k]); max[k] = Math.max(max[k], v[k]);
  }
  return { min, max, taille: max.map((v, k) => v - min[k]) };
}
// Interrogation des surfaces réellement marchables, indépendante du générateur.
function hauteursMarchables(ps, x, z) {
  const hauteurs = [];
  for (const p of ps) for (const t of p.tri) {
    const [a, b, c] = t;
    if (Math.abs(a[1] - b[1]) > 1e-10 || Math.abs(a[1] - c[1]) > 1e-10) continue;
    if (cross(sub(b, a), sub(c, a))[1] <= 0) continue;
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if (Math.abs(d) < 1e-12) continue;
    const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d;
    const v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
    if (u > 1e-8 && v > 1e-8 && u + v < 1 - 1e-8) hauteurs.push(a[1]);
  }
  return hauteurs;
}
// Fermeture orientée et volume positif par composant, autour d'une origine locale.
function verifierSolides(p) {
  const vs = [], ids = new Map(), parents = [], faces = [], aretes = new Map();
  const id = v => {
    const cle = v.map(x => Math.round(x * 1e9)).join(',');
    if (!ids.has(cle)) { ids.set(cle, vs.length); parents.push(vs.length); vs.push(v); }
    return ids.get(cle);
  };
  const racine = i => { while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; } return i; };
  for (const t of p.tri) {
    const f = t.slice(0, 3).map(id); faces.push(f);
    for (let k = 0; k < 3; k++) {
      const a = f[k], b = f[(k + 1) % 3]; assert.notEqual(a, b, `${p.nom} : arête écrasée`);
      parents[racine(a)] = racine(b);
      const cle = a < b ? `${a}:${b}` : `${b}:${a}`;
      aretes.set(cle, (aretes.get(cle) || 0) + (a < b ? 1 : -1));
    }
  }
  for (const [cle, n] of aretes) assert.equal(n, 0, `${p.nom} : bord ouvert ou retourné ${cle}`);
  const composants = new Map();
  for (const f of faces) {
    const r = racine(f[0]);
    if (!composants.has(r)) composants.set(r, { origine: vs[f[0]], volume: 0 });
    const c = composants.get(r), [a, b, d] = f.map(i => sub(vs[i], c.origine));
    c.volume += dot(a, cross(b, d)) / 6;
  }
  for (const c of composants.values()) assert(c.volume > 1e-15, `${p.nom} : volume nul ou intérieur (${c.volume})`);
}

const api = charger(), modeles = [0, 1].map(niveau => api.creer(Object.freeze({ niveau })));
for (const niveau of [0, 1]) {
  const ps = modeles[niveau];
  test(`niveau ${niveau} : pièces, matières et couleurs linéaires valides`, () => {
    assert(Array.isArray(ps) && ps.length > 0); const noms = new Set();
    for (const p of ps) {
      assert.match(p.nom, /^poste-tribune-[a-z0-9-]+$/); assert(!noms.has(p.nom), `nom dupliqué : ${p.nom}`); noms.add(p.nom);
      assert.equal(p.groupe, 'tribune'); assert(materiaux.has(p.mat), `${p.nom} : matière inconnue`);
      assert(Array.isArray(p.couleur) && p.couleur.length === 3 && p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
      assert(Array.isArray(p.tri) && p.tri.length > 0, `${p.nom} : pièce vide`);
    }
  });
  test(`niveau ${niveau} : aucun NaN, triangle dégénéré ou normale incohérente`, () => {
    for (const p of ps) for (let i = 0; i < p.tri.length; i++) {
      const t = p.tri[i], lieu = `${p.nom}, triangle ${i}`;
      assert(Array.isArray(t) && t.length === 6, lieu);
      for (const v of t) assert(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), `${lieu} : vecteur non fini`);
      const n = cross(sub(t[1], t[0]), sub(t[2], t[0])), aire = Math.hypot(...n);
      assert(aire > 1e-13, `${lieu} : aire nulle`);
      for (const v of t.slice(3)) {
        proche(Math.hypot(...v), 1, `${lieu} : normale non unitaire`, 1e-6);
        assert(dot(n, v) / aire > 1e-6, `${lieu} : normale opposée à la face`);
      }
    }
  });
  test(`niveau ${niveau} : volumes fermés et faces vers l'extérieur`, () => { for (const p of ps) verifierSolides(p); });
  test(`niveau ${niveau} : budget de ${budgets[niveau]} triangles`, () => {
    const n = compte(ps); assert(n > 0 && n <= budgets[niveau], `${n} > ${budgets[niveau]}`);
  });
  test(`niveau ${niveau} : module de 10 m posé au sol et proportions de petite tribune`, () => {
    const b = bornes(ps); proche(b.min[1], 0, 'appui au sol'); proche(b.min[2], -5, 'extrémité gauche');
    proche(b.max[2], 5, 'extrémité droite'); proche(b.taille[2], 10, 'largeur');
    assert(b.taille[0] >= 4.5 && b.taille[0] <= 6.5, `profondeur incohérente : ${b.taille[0]}`);
    assert(b.max[1] >= 3.2 && b.max[1] <= 4.9, `hauteur incohérente : ${b.max[1]}`);
  });
  test(`niveau ${niveau} : six gradins, charpente, toit, garde-corps et escalier`, () => {
    for (const cat of ['charpente', 'toit', 'garde-corps', 'escalier', 'appuis']) assert(ps.some(p => p.nom.includes(`-${cat}`)), `${cat} absent`);
    const gradins = [];
    for (let rang = 1; rang <= 6; rang++) {
      const motif = new RegExp(`-gradin-${String(rang).padStart(2, '0')}(?:-|$)`), planches = ps.filter(p => motif.test(p.nom));
      assert(planches.length > 0, `rangée ${rang} absente`); const b = bornes(planches);
      gradins.push({ x: (b.min[0] + b.max[0]) / 2, h: b.max[1] });
    }
    for (let i = 1; i < 6; i++) {
      assert(gradins[i].x < gradins[i - 1].x - .3, 'rangées reculant vers -x');
      assert(gradins[i].h > gradins[i - 1].h + .15, 'six rangées montantes');
    }
    const esc = ps.filter(p => p.nom.includes('-escalier')); assert(bornes(esc).min[2] > 0, 'escalier à droite');
    const marches = new Set();
    for (const p of esc) for (const t of p.tri) {
      const n = cross(sub(t[1], t[0]), sub(t[2], t[0]));
      if (n[1] / Math.hypot(...n) > .99) marches.add(t[0][1].toFixed(3));
    }
    assert(marches.size >= 6, `marches distinctes : ${marches.size}`);
  });
  test(`niveau ${niveau} : déterminisme entre appels, niveaux et contextes`, () => {
    const ref = empreinte(ps); assert.equal(empreinte(api.creer({ niveau })), ref);
    assert.equal(empreinte(charger().creer({ niveau })), ref); api.creer({ niveau: 1 - niveau });
    assert.equal(empreinte(api.creer({ niveau })), ref);
  });
  test(`niveau ${niveau} : accès continu par demi-marches, sans surfaces supérieures doublées`, () => {
    const bois = ps.filter(p => /-gradin-|-escalier-/.test(p.nom));
    const points = [[2.275, 0.16]];
    for (let r = 0; r < 6; r++) {
      const front = 2.10 - r * 0.70, sol = 0.16 + r * 0.32;
      if (r > 0) points.push([front + 0.175, sol - 0.16]);
      points.push([front - 0.12, sol]);
    }
    for (const [x, attendu] of points) {
      const h = hauteursMarchables(bois, x, 4.013);
      assert(h.length > 0, `trou dans l'accès à x=${x}`);
      const dessus = Math.max(...h);
      proche(dessus, attendu, `marche à x=${x}`);
      assert.equal(h.filter(y => Math.abs(y - dessus) < 1e-8).length, 1, `surface superposée à x=${x}`);
    }
  });
  test(`niveau ${niveau} : sorties indépendantes`, () => {
    const a = api.creer({ niveau }), b = api.creer({ niveau }), ref = empreinte(b);
    a[0].tri[0][0][0] += 100; a[0].tri[0][3][1] = 123; a[0].couleur[0] = .99; a[0].tri.pop();
    assert.equal(empreinte(b), ref); assert.equal(empreinte(api.creer({ niveau })), ref);
  });
}
test('options absentes ou inconnues : repli stable sur le niveau 0', () => {
  const ref = empreinte(modeles[0]);
  for (const o of [undefined, null, {}, { niveau: -1 }, { niveau: 2 }, { niveau: '1' }, { niveau: NaN }]) assert.equal(empreinte(api.creer(o)), ref);
});
test('niveau 1 : détails allégés et dimensions conservées', () => {
  assert(compte(modeles[1]) < compte(modeles[0])); const a = bornes(modeles[0]), b = bornes(modeles[1]);
  for (let k = 0; k < 3; k++) { proche(a.min[k], b.min[k], `borne basse axe ${k}`, .08); proche(a.max[k], b.max[k], `borne haute axe ${k}`, .08); }
});
