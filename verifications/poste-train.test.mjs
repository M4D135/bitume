// Contrat des trains extérieurs : essieu complet, mètres, aucun moteur requis.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/train.js', import.meta.url), 'utf8');
const couleurs = {
  bras: [0.035, 0.034, 0.033],
  rotule: [0.36, 0.35, 0.34],
  disque: [0.22, 0.21, 0.20]
};
const cotes = {
  av: { x: 1.35, y: 0.345, z: 0.85, largeur: 0.34, ancrage: 0.20,
    xAttache: [1.05, 1.60], yAttache: [0.17, 0.40], xTotal: [1.00, 1.65] },
  ar: { x: -1.35, y: 0.41, z: 0.8075, largeur: 0.52, ancrage: 0.22,
    xAttache: [-1.75, -1.00], yAttache: [0.20, 0.46], xTotal: [-1.80, -0.95] }
};
const soustraire = (a, b) => a.map((v, i) => v - b[i]);
const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const cle = a => a.map(v => Math.round(v * 1e9)).join(',');
const points = pieces => pieces.flatMap(p => p.tri.flatMap(t => t.slice(0, 3)));
const nombre = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const plain = a => JSON.parse(JSON.stringify(a));
let controles = 0;
function verifier(nom, action) {
  action();
  controles++;
  console.log(`ok ${nom}`);
}
function charger(namespace) {
  const interdit = () => { throw new Error('dépendance externe ou hasard interdit'); };
  const maths = Object.create(Math);
  Object.defineProperty(maths, 'random', { value: interdit });
  const contexte = { Math: maths };
  if (namespace) contexte.BITUME = namespace;
  for (const nom of ['window', 'document', 'fetch', 'XMLHttpRequest', 'Image', 'WebSocket', 'Date']) {
    Object.defineProperty(contexte, nom, { get: interdit });
  }
  vm.createContext(contexte);
  vm.runInContext(source, contexte, { filename: 'train.js', timeout: 2000 });
  return contexte.BITUME.poste.train;
}

// Découpe Sutherland–Hodgman d'un triangle par un demi-espace en z.
// Tester seulement les sommets initiaux manquerait une tige traversant la roue.
function clipper(polygone, z, garderDessus) {
  const sortie = [];
  for (let i = 0; i < polygone.length; i++) {
    const a = polygone[i], b = polygone[(i + 1) % polygone.length];
    const da = (a[2] - z) * garderDessus, db = (b[2] - z) * garderDessus;
    const dedansA = da >= 0, dedansB = db >= 0;
    if (dedansA) sortie.push(a);
    if (dedansA !== dedansB) {
      const t = (z - a[2]) / (b[2] - a[2]);
      sortie.push(a.map((v, k) => v + t * (b[k] - v)));
    }
  }
  return sortie;
}

const distance2 = (a, b) => produit(soustraire(a, b), soustraire(a, b));
const borner = x => Math.max(0, Math.min(1, x));
const avancer = (p, d, t) => p.map((v, k) => v + t * d[k]);
function pointSegment(p, a, b) {
  const d = soustraire(b, a), l = produit(d, d);
  return distance2(p, avancer(a, d, l ? borner(produit(soustraire(p, a), d) / l) : 0));
}
function interieur(p, t) {
  const a = soustraire(t[1], t[0]), b = soustraire(t[2], t[0]), c = soustraire(p, t[0]);
  const aa = produit(a, a), bb = produit(b, b), ab = produit(a, b);
  const ca = produit(c, a), cb = produit(c, b), den = aa * bb - ab * ab;
  const u = (bb * ca - ab * cb) / den, v = (aa * cb - ab * ca) / den;
  return u >= -1e-9 && v >= -1e-9 && u + v <= 1 + 1e-9;
}
function pointTriangle(p, t) {
  const n = croix(soustraire(t[1], t[0]), soustraire(t[2], t[0])), nn = produit(n, n);
  const h = produit(soustraire(p, t[0]), n) / nn, q = avancer(p, n, -h);
  return interieur(q, t) ? h * h * nn
    : Math.min(...[0, 1, 2].map(i => pointSegment(p, t[i], t[(i + 1) % 3])));
}
function coupeTriangle(a, b, t) {
  const d = soustraire(b, a), n = croix(soustraire(t[1], t[0]), soustraire(t[2], t[0]));
  const den = produit(d, n);
  if (Math.abs(den) < 1e-18) return false;
  const u = produit(soustraire(t[0], a), n) / den;
  return u >= 0 && u <= 1 && interieur(avancer(a, d, u), t);
}
function segments(a, b, c, d) {
  const u = soustraire(b, a), v = soustraire(d, c), w = soustraire(a, c);
  const uu = produit(u, u), vv = produit(v, v), uv = produit(u, v);
  const uw = produit(u, w), vw = produit(v, w), den = uu * vv - uv * uv;
  let s = den > 1e-20 ? borner((uv * vw - vv * uw) / den) : 0;
  let t = (uv * s + vw) / vv;
  if (t < 0) { t = 0; s = borner(-uw / uu); }
  else if (t > 1) { t = 1; s = borner((uv - uw) / uu); }
  return distance2(avancer(a, u, s), avancer(c, v, t));
}
function boite(tris) {
  const ps = tris.flatMap(t => t.slice(0, 3));
  return [0, 1, 2].map(k => [Math.min(...ps.map(p => p[k])), Math.max(...ps.map(p => p[k]))]);
}
function proches(a, b, tolerance) {
  return a.every(([lo, hi], k) => lo <= b[k][1] + tolerance && hi + tolerance >= b[k][0]);
}
function contact(a, b, tolerance = 0.001) {
  if (!proches(boite(a), boite(b), tolerance)) return false;
  const aa = a.map(t => [t, boite([t])]), bb = b.map(t => [t, boite([t])]);
  for (const [t, tb] of aa) for (const [q, qb] of bb) {
    if (!proches(tb, qb, tolerance)) continue;
    for (let i = 0; i < 3; i++) {
      if (coupeTriangle(t[i], t[(i + 1) % 3], q) || coupeTriangle(q[i], q[(i + 1) % 3], t)) return true;
      if (pointTriangle(t[i], q) <= tolerance ** 2 || pointTriangle(q[i], t) <= tolerance ** 2) return true;
      for (let j = 0; j < 3; j++) if (segments(t[i], t[(i + 1) % 3], q[j], q[(j + 1) % 3]) <= tolerance ** 2) return true;
    }
  }
  return false;
}
function composantes(tris) {
  const parents = tris.map((_, i) => i), sommets = new Map();
  const racine = i => { while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; } return i; };
  for (const [i, t] of tris.entries()) for (const p of t.slice(0, 3)) {
    const k = cle(p);
    if (sommets.has(k)) parents[racine(i)] = racine(sommets.get(k));
    else sommets.set(k, i);
  }
  const groupes = new Map();
  for (const [i, t] of tris.entries()) {
    const k = racine(i);
    if (!groupes.has(k)) groupes.set(k, []);
    groupes.get(k).push(t);
  }
  return [...groupes.values()];
}
function plageRadiale(polygone, centre) {
  const ps = polygone.map(p => [p[0] - centre.x, p[1] - centre.y, 0]);
  const aires = ps.map((p, i) => {
    const q = ps[(i + 1) % ps.length];
    return p[0] * q[1] - p[1] * q[0];
  });
  const contientCentre = Math.abs(aires.reduce((s, a) => s + a, 0)) > 1e-14
    && (aires.every(a => a >= -1e-14) || aires.every(a => a <= 1e-14));
  const minimum = contientCentre ? 0 : Math.sqrt(Math.min(...ps.map((p, i) =>
    pointSegment([0, 0, 0], p, ps[(i + 1) % ps.length]))));
  return [minimum, Math.max(...ps.map(p => Math.hypot(p[0], p[1])))];
}

const precedent = { conserve: 42, poste: { temoin: { conserve: true } } };
const train = charger(precedent);
verifier('module autonome et coexistence dans BITUME.poste', () => {
  assert.equal(typeof train.creer, 'function');
  assert.equal(precedent.conserve, 42);
  assert.equal(precedent.poste.temoin.conserve, true);
  assert.equal(typeof charger().creer, 'function');
});

const bilans = [];
for (const essieu of ['av', 'ar']) for (const niveau of [0, 1]) {
  const etiquette = `${essieu} niveau ${niveau}`, cote = cotes[essieu];
  const options = Object.freeze({ essieu, niveau });
  const pieces = train.creer(options);
  const sommets = points(pieces);
  bilans.push(`${essieu}/N${niveau}=${nombre(pieces)}`);

  verifier(`${etiquette} : format, matériaux et deux côtés`, () => {
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set();
    for (const piece of pieces) {
      assert.match(piece.nom, new RegExp(`^poste-train-${essieu}-[dg]-`));
      assert.ok(!noms.has(piece.nom), `nom dupliqué : ${piece.nom}`);
      noms.add(piece.nom);
      assert.equal(piece.groupe, 'train');
      assert.ok(Number.isFinite(piece.mat));
      assert.equal(piece.couleur.length, 3);
      assert.ok(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
      assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, piece.nom);
      const famille = /-bras-/.test(piece.nom) ? 'bras'
        : /-rotule/.test(piece.nom) ? 'rotule' : /-disque/.test(piece.nom) ? 'disque' : null;
      if (famille) {
        assert.equal(piece.mat, famille === 'bras' ? 7 : 1.125, piece.nom);
        assert.deepEqual(plain(piece.couleur), couleurs[famille], piece.nom);
      }
    }
    for (const coteNom of ['d', 'g']) {
      const unCote = pieces.filter(p => p.nom.startsWith(`poste-train-${essieu}-${coteNom}-`));
      assert.ok(unCote.length > 0, `${coteNom} absent`);
      for (const element of ['porte-moyeu', 'disque', 'etrier', 'rotule', 'chape']) {
        assert.ok(unCote.some(p => p.nom.includes(`-${element}`)), `${element} absent à ${coteNom}`);
      }
      const bras = unCote.filter(p => /-bras-/.test(p.nom));
      assert.ok(bras.length >= 4, `quatre bras requis à ${coteNom}`);
      for (const element of essieu === 'av' ? ['poussee', 'direction'] : ['demi-arbre', 'soufflet']) {
        assert.ok(unCote.some(p => p.nom.includes(`-${element}`)), `${element} absent à ${coteNom}`);
      }
    }
  });

  verifier(`${etiquette} : aucun NaN, normales unitaires et sens direct`, () => {
    for (const piece of pieces) for (const [i, t] of piece.tri.entries()) {
      const message = `${piece.nom}, triangle ${i}`;
      assert.equal(t.length, 6, message);
      for (const v of t) {
        assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), message);
      }
      const face = croix(soustraire(t[1], t[0]), soustraire(t[2], t[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-12, `triangle dégénéré : ${message}`);
      for (const n of t.slice(3)) {
        assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-9, `normale non unitaire : ${message}`);
        assert.ok(produit(face, n) / aireDouble > -1e-9, `normale inversée : ${message}`);
      }
      const moyenne = t[3].map((v, k) => v + t[4][k] + t[5][k]);
      assert.ok(produit(face, moyenne) > 0, `face retournée : ${message}`);
    }
  });

  verifier(`${etiquette} : volume signé positif des pièces`, () => {
    for (const piece of pieces) {
      // Recentrer limite l'annulation numérique des très petites rotules.
      const origine = piece.tri[0][0];
      const volume = piece.tri.reduce((s, t) => s + produit(soustraire(t[0], origine),
        croix(soustraire(t[1], origine), soustraire(t[2], origine))) / 6, 0);
      assert.ok(volume > 1e-12, `${piece.nom} : volume ${volume}, faces vers l’intérieur`);
    }
  });

  verifier(`${etiquette} : budget pour les deux roues réunies`, () => {
    assert.ok(nombre(pieces) > 0);
    assert.ok(nombre(pieces) <= (niveau === 0 ? 7000 : 1200), `${nombre(pieces)} triangles`);
  });

  verifier(`${etiquette} : cotes générales et attaches côté caisse`, () => {
    for (const p of sommets) {
      assert.ok(p[0] >= cote.xTotal[0] && p[0] <= cote.xTotal[1], `x hors enveloppe : ${p}`);
      assert.ok(p[1] >= 0.10 && p[1] <= 0.63, `hauteur hors enveloppe : ${p}`);
      assert.ok(Math.abs(p[2]) >= 0.15 && Math.abs(p[2]) <= cote.z + cote.largeur / 2,
        `voie hors enveloppe : ${p}`);
    }
    for (const piece of pieces.filter(p => /-bras-/.test(p.nom))) {
      const attache = points([piece]).filter(p => Math.abs(p[2]) < cote.ancrage + 0.022);
      assert.ok(attache.length > 0, `attache caisse absente : ${piece.nom}`);
      for (const p of attache) {
        assert.ok(Math.abs(Math.abs(p[2]) - cote.ancrage) <= 0.025, piece.nom);
        assert.ok(p[0] >= cote.xAttache[0] - 0.025 && p[0] <= cote.xAttache[1] + 0.025, piece.nom);
        assert.ok(p[1] >= cote.yAttache[0] - 0.02 && p[1] <= cote.yAttache[1] + 0.02, piece.nom);
      }
    }
    for (const coteNom of ['d', 'g']) {
      const disque = points(pieces.filter(p => p.nom.startsWith(`poste-train-${essieu}-${coteNom}-disque`)));
      assert.ok(disque.length > 0);
      for (const p of disque) {
        const r = Math.hypot(p[0] - cote.x, p[1] - cote.y);
        assert.ok(r < 0.205, `disque dépasse la jante : ${p}`);
      }
      const xs = disque.map(p => p[0]), ys = disque.map(p => p[1]);
      assert.ok(Math.abs((Math.min(...xs) + Math.max(...xs)) / 2 - cote.x) < 0.003, 'centrage disque x');
      assert.ok(Math.abs((Math.min(...ys) + Math.max(...ys)) / 2 - cote.y) < 0.003, 'centrage disque y');
      assert.ok(Math.max(...xs) - Math.min(...xs) > 0.20, 'disque à une échelle insuffisante');
    }
  });

  verifier(`${etiquette} : aucun fragment dans la couronne de jante ou le pneu`, () => {
    for (const signe of [-1, 1]) {
      const a = signe * cote.z - cote.largeur / 2;
      const b = signe * cote.z + cote.largeur / 2;
      for (const piece of pieces) for (const t of piece.tri) {
        const decoupe = clipper(clipper(t.slice(0, 3), a, 1), b, -1);
        for (const p of decoupe) {
          const r = Math.hypot(p[0] - cote.x, p[1] - cote.y);
          // La norme est convexe : son maximum sur ce polygone est à un sommet.
          assert.ok(r <= 0.204 + 1e-9, `${piece.nom} : rayon ${r} m dans la roue`);
        }
      }
    }
  });

  verifier(`${etiquette} : bras ovales de 26 × 11 mm, peau lissée`, () => {
    for (const piece of pieces.filter(p => /-bras-/.test(p.nom))) {
      const ps = points([piece]);
      const centre = [0, 1, 2].map(k => ps.reduce((s, p) => s + p[k], 0) / ps.length);
      const ecarts = ps.map(p => soustraire(p, centre));
      // L'axe principal est mesuré depuis le maillage, pas repris du générateur.
      const covariance = [0, 1, 2].map(i => [0, 1, 2].map(j => ecarts.reduce((s, p) => s + p[i] * p[j], 0)));
      let axe = [0.2, 0.3, 0.9];
      for (let i = 0; i < 16; i++) {
        const q = covariance.map(ligne => produit(ligne, axe));
        const norme = Math.hypot(...q);
        assert.ok(norme > 0, piece.nom);
        axe = q.map(v => v / norme);
      }
      const uBrut = croix([0, 1, 0], axe), normeU = Math.hypot(...uBrut);
      const u = uBrut.map(v => v / normeU), v = croix(axe, u);
      const dimension = direction => {
        const projections = ecarts.map(p => produit(p, direction));
        return Math.max(...projections) - Math.min(...projections);
      };
      assert.ok(Math.abs(dimension(u) - 0.026) < 0.0002, `largeur ovale : ${piece.nom}`);
      assert.ok(Math.abs(dimension(v) - 0.011) < 0.0002, `hauteur ovale : ${piece.nom}`);
      const normales = new Map();
      let lissees = 0;
      for (const t of piece.tri) for (let i = 0; i < 3; i++) {
        const n = t[i + 3];
        if (Math.abs(produit(n, axe)) > 0.95) continue; // Fermetures planes volontaires.
        const k = cle(t[i]), avant = normales.get(k);
        if (avant) {
          assert.ok(produit(avant, n) > 1 - 1e-8, `cassure de normale : ${piece.nom}`);
          lissees++;
        } else normales.set(k, n);
      }
      assert.ok(lissees > 0, `aucune peau lissée : ${piece.nom}`);
    }
  });

  verifier(`${etiquette} : fixations des étriers et des rotules arrière`, () => {
    for (const coteNom of ['d', 'g']) {
      const nom = suffixe => `poste-train-${essieu}-${coteNom}-${suffixe}`;
      const mesh = suffixe => {
        const piece = pieces.find(p => p.nom === nom(suffixe));
        assert.ok(piece, `pièce absente : ${nom(suffixe)}`);
        return piece.tri;
      };
      const montant = mesh('porte-moyeu'), etrier = mesh('etrier');
      const pattes = composantes(mesh('porte-moyeu-pattes-etrier'));
      assert.ok(pattes.length >= 2, 'deux fixations distinctes pour chaque étrier');
      for (const patte of pattes) {
        assert.ok(contact(patte, montant), `patte détachée du montant : ${nom('etrier')}`);
        assert.ok(contact(patte, etrier), `patte détachée de l’étrier : ${nom('etrier')}`);
      }
      if (essieu === 'ar') {
        const traverses = composantes(mesh('porte-moyeu-traverses'));
        for (const traverse of traverses) {
          assert.ok(contact(traverse, montant), `traverse détachée du montant : ${coteNom}`);
        }
        const rotulesExternes = composantes(mesh('rotules')).filter(tris => {
          const b = boite(tris);
          return Math.abs((b[2][0] + b[2][1]) / 2) > (cote.ancrage + cote.z - cote.largeur / 2) / 2;
        });
        assert.equal(rotulesExternes.length, 4, 'quatre rotules extérieures arrière');
        for (const rotule of rotulesExternes) {
          assert.ok(contact(rotule, montant) || traverses.some(t => contact(rotule, t)),
            `rotule arrière sans liaison au montant : ${coteNom}`);
        }
      }
    }
  });

  verifier(`${etiquette} : lumière libre entre disque et mâchoires de frein`, () => {
    for (const coteNom of ['d', 'g']) {
      const prefixe = `poste-train-${essieu}-${coteNom}-`;
      const disques = pieces.filter(p => p.nom.startsWith(prefixe + 'disque'));
      const ps = points(disques), zs = ps.map(p => p[2]);
      const rayons = ps.map(p => Math.hypot(p[0] - cote.x, p[1] - cote.y));
      const z0 = Math.min(...zs), z1 = Math.max(...zs);
      const interieur = Math.min(...rayons), exterieur = Math.max(...rayons);
      const etrier = pieces.find(p => p.nom === prefixe + 'etrier');
      for (const triangle of etrier.tri) {
        const coupe = clipper(clipper(triangle.slice(0, 3), z0, 1), z1, -1);
        if (!coupe.length) continue;
        const [rMin, rMax] = plageRadiale(coupe, cote);
        // Inclut le minimum sur les arêtes/intérieur, pas seulement les sommets.
        assert.ok(rMin > exterieur + 1e-6 || rMax < interieur - 1e-6,
          `${etrier.nom} traverse l’enveloppe du disque : rayon ${rMin} à ${rMax}`);
      }
    }
  });

  verifier(`${etiquette} : symétrie des positions et des normales`, () => {
    const gauche = new Map(pieces.filter(p => p.nom.startsWith(`poste-train-${essieu}-g-`))
      .map(p => [p.nom.replace(`-${essieu}-g-`, `-${essieu}-d-`), p]));
    for (const droite of pieces.filter(p => p.nom.startsWith(`poste-train-${essieu}-d-`))) {
      const reflet = gauche.get(droite.nom);
      assert.ok(reflet, `${droite.nom} sans reflet`);
      assert.equal(reflet.tri.length, droite.tri.length, droite.nom);
      assert.equal(reflet.mat, droite.mat);
      assert.deepEqual(reflet.couleur, droite.couleur);
      const signatures = new Set(reflet.tri.flatMap(t => [0, 1, 2].map(i => cle([...t[i], ...t[i + 3]]))));
      for (const t of droite.tri) for (let i = 0; i < 3; i++) {
        const p = t[i], n = t[i + 3];
        assert.ok(signatures.has(cle([p[0], p[1], -p[2], n[0], n[1], -n[2]])), droite.nom);
      }
    }
  });

  verifier(`${etiquette} : déterminisme, options intactes et sorties indépendantes`, () => {
    const empreinte = JSON.stringify(pieces);
    assert.equal(JSON.stringify(train.creer(options)), empreinte);
    train.creer({ essieu: essieu === 'av' ? 'ar' : 'av', niveau: 1 - niveau });
    assert.equal(JSON.stringify(train.creer(options)), empreinte, 'dépend de l’appel précédent');
    assert.deepEqual(options, { essieu, niveau });
    const mutable = train.creer(options);
    mutable[0].tri[0][0][0] += 10;
    mutable[0].couleur[0] = 0.99;
    assert.equal(JSON.stringify(train.creer(options)), empreinte, 'cache mutable partagé');
    assert.equal(JSON.stringify(pieces), empreinte, 'sorties partagent leurs tableaux');
  });
}

console.log(`${controles} contrôles trains réussis — ${bilans.join(', ')} triangles.`);
