/* BITUME — le vrai bâti de Marseille le long du circuit (lot marseille-bati, 13 décembre 2026).
   Empreintes, hauteurs et usages BD TOPO® de l'IGN (src/marseille-bati-data.js) : murs, toits de
   tuiles à deux pans bas ou toits plats à acrotère, fenêtres, persiennes et vitrines sur les
   façades vues de la route. Modèle : src/vinadio-place.js (îlots fusionnés, formes enregistrées
   au chargement, avant FRender.create). Tout est procédural : aucune image, aucun son, aucun
   appel réseau, aucun hasard (teintes tirées hors ligne d'un hachage de l'identifiant IGN).
   Aucun solide physique : ce décor est hors collisions, comme à Vinadio. */
(function (B) {
  'use strict';
  if (!B.marseilleBatiData && typeof require === 'function') require('./marseille-bati-data.js');

  const ILOT = 240;               // un îlot fusionné par tranche de 240 m d'abscisse
  const PENTE = .30, MONTEE_MAX = .20; // tuiles canal : pente basse (≈ 17°), montée ≤ 20 % de h
  const ACROTERE = .9;

  // Enduits marseillais par zone d'abscisse ; tuiles canal ; persiennes. Albédos linéaires d'enduits réels (.50 à .63
  // au plus clair) : à .92, toute façade au soleil brûlait au blanc.
  // Saturés à dessein : à l'ombre, sous le seul ciel bleu, l'ocre et la crème tournent au gris.
  const FACADES = [
    { jusqua: 800, teintes: [[.60, .52, .35], [.63, .59, .49], [.54, .35, .16], [.60, .47, .23], [.49, .44, .35]] },
    { jusqua: 4900, teintes: [[.60, .54, .42], [.57, .44, .25], [.52, .33, .19], [.60, .49, .35], [.54, .33, .23]] },
    { jusqua: Infinity, teintes: [[.63, .60, .52], [.54, .49, .39], [.49, .39, .27], [.60, .52, .37], [.52, .47, .37]] }
  ];
  const TUILES = [[.60, .33, .23], [.56, .30, .21], [.64, .39, .27]];
  const VOLETS = [[.42, .50, .52], [.32, .40, .30], [.78, .78, .74]];

  // ---------------------------------------------------------------- géométrie
  function face(triangles, a, b, c) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-10) return;
    n[0] /= l; n[1] /= l; n[2] /= l;
    triangles.push([a, b, c, n, n, n]);
  }
  const produit = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  // Oreilles : même fonction que tools/preparer-marseille-bati.mjs (anneau d'aire positive).
  function trianguler(poly) {
    const reste = poly.map((_, i) => i), triangles = [];
    while (reste.length > 3) {
      let coupe = false;
      for (let i = 0; i < reste.length; i++) {
        const a = reste[(i - 1 + reste.length) % reste.length], b = reste[i], c = reste[(i + 1) % reste.length];
        if (produit(poly[a], poly[b], poly[c]) <= 0) continue;
        let bloque = false;
        for (const k of reste) {
          if (k === a || k === b || k === c) continue;
          if (Math.min(produit(poly[a], poly[b], poly[k]), produit(poly[b], poly[c], poly[k]), produit(poly[c], poly[a], poly[k])) >= 0) { bloque = true; break; }
        }
        if (bloque) continue;
        triangles.push([a, b, c]); reste.splice(i, 1); coupe = true; break;
      }
      if (!coupe) return null;
    }
    triangles.push(reste.slice());
    return triangles;
  }
  // Direction de faîtage qui minimise l'aire du rectangle projeté (reprise de Vinadio).
  function cadreToit(poly) {
    let aire = Infinity, cadre = null;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      if (!l) continue;
      const u = [dx / l, dz / l], v = [-u[1], u[0]];
      const pu = poly.map(p => p[0] * u[0] + p[1] * u[1]), pv = poly.map(p => p[0] * v[0] + p[1] * v[1]);
      const du = Math.max(...pu) - Math.min(...pu), dv = Math.max(...pv) - Math.min(...pv);
      if (du * dv >= aire) continue;
      aire = du * dv;
      const p = du > dv ? pv : pu;
      cadre = { n: du > dv ? v : u, milieu: (Math.max(...p) + Math.min(...p)) * .5, demi: Math.min(du, dv) * .5 };
    }
    return cadre;
  }
  // Garde des aiguilles (lot vinadio-aiguilles) : triangle de moins de 2 mm de hauteur sous sa
  // plus grande arête, issu d'une coupe de faîtage tombée contre un sommet : non émis.
  function aiguille(a, b, c) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const aire2 = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
    const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const long = Math.max(d(a, b), d(b, c), d(c, a));
    return !(long > 0 && aire2 >= .002 * long);
  }

  // ---------------------------------------------------------------- un bâtiment, en coordonnées monde
  function poly(f) {
    const p = [];
    for (let i = 0; i < f.cm.length; i += 2) p.push([(f.x + f.cm[i]) / 100, (f.z + f.cm[i + 1]) / 100]);
    return p;
  }
  function batiment(f, g) {
    const P = poly(f), tri = trianguler(P);
    if (!tri) return;
    const solMed = f.solCm[1] / 100, base = f.solCm[0] / 100 - .6, h = f.h / 100;
    const s3 = (p, y) => [p[0], y, p[1]];
    const facades = g['facades-' + f.teinte];
    // Au loin une façade verticale à deux faces, dans le grand axe de
    // l'empreinte. Même teinte et même hauteur, sans les détails ni le toit.
    const cadre = cadreToit(P), [nx, nz] = cadre.n;
    const proj = P.map(p => p[0] * nz - p[1] * nx);
    const bord = (u, y) => [nx * cadre.milieu + nz * u, y, nz * cadre.milieu - nx * u];
    const l = Math.min(...proj), r = Math.max(...proj), y = solMed + h;
    const a = bord(l, base), b = bord(r, base), c = bord(r, y), d = bord(l, y);
    const loin = g.loin[f.teinte];
    face(loin, a, b, c); face(loin, a, c, d);
    face(loin, a, c, b); face(loin, a, d, c);
    let haut;                                   // sommet des murs vus (rive ou dessus du toit plat)
    if (f.toit === 't') {
      const montee = Math.min(h * MONTEE_MAX, cadre.demi * PENTE), rive = solMed + h - montee;
      const coupe = p => p[0] * cadre.n[0] + p[1] * cadre.n[1] - cadre.milieu;
      const yToit = p => rive + montee * Math.max(0, 1 - Math.abs(coupe(p)) / cadre.demi);
      const interp = (a, b) => { const u = coupe(a) / (coupe(a) - coupe(b)); return [a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])]; };
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length];
        face(facades, s3(a, base), s3(a, rive), s3(b, rive));
        face(facades, s3(a, base), s3(b, rive), s3(b, base));
        const bord = coupe(a) * coupe(b) < 0 ? [a, interp(a, b), b] : [a, b];
        for (let j = 1; j < bord.length; j++) {
          const u = bord[j - 1], v = bord[j];
          const t1 = s3(u, rive), t2 = s3(u, yToit(u)), t3 = s3(v, yToit(v)), t4 = s3(v, rive);
          if (!aiguille(t1, t2, t3)) face(facades, t1, t2, t3);
          if (!aiguille(t1, t3, t4)) face(facades, t1, t3, t4);
        }
      }
      const toits = g['toits-t-' + (f.num % 3)];
      for (const t of tri) for (const cote of [-1, 1]) {
        const decoupe = [];
        for (let i = 0; i < 3; i++) {
          const a = P[t[i]], b = P[t[(i + 1) % 3]], da = coupe(a) * cote, db = coupe(b) * cote;
          if (da >= 0) decoupe.push(a);
          if (da * db < 0) decoupe.push(interp(a, b));
        }
        const q = decoupe.map(p => s3(p, yToit(p)));
        for (let i = 2; i < q.length; i++) if (!aiguille(q[0], q[i], q[i - 1])) face(toits, q[0], q[i], q[i - 1]);
      }
      haut = rive;
    } else {
      const dessus = solMed + h, crete = dessus + ACROTERE;
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length];
        face(facades, s3(a, base), s3(a, crete), s3(b, crete));
        face(facades, s3(a, base), s3(b, crete), s3(b, base));
        // face intérieure de l'acrotère, vue depuis le toit (les faces arrière sont éliminées)
        face(facades, s3(a, dessus), s3(b, crete), s3(a, crete));
        face(facades, s3(a, dessus), s3(b, dessus), s3(b, crete));
      }
      for (const t of tri) face(g['toits-p'], s3(P[t[0]], dessus), s3(P[t[2]], dessus), s3(P[t[1]], dessus));
      haut = dessus;
    }
    g.empreintes.push(...tri.map(t => t.map(i => [P[i][0], 0, P[i][1]])));
    for (const i of f.rue) baies(g, f, P[i], P[(i + 1) % P.length], solMed, haut);
  }

  // Fenêtres d'une façade sur rue : étage courant tous les 3 m au-dessus d'un rez-de-chaussée
  // haut ; persiennes sur l'ancien, bandeaux vitrés sur les immeubles modernes ; vitrines au
  // rez-de-chaussée des commerces et des quais du Vieux-Port.
  function baies(g, f, a, b, solMed, haut) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, nx = dz / l, nz = -dx / l;
    // Moderne : toit plat au-dessus de 24 m (les îlots XIXe des quais, fusionnés en une seule
    // empreinte par la BD TOPO, restent anciens : 5 à 6 niveaux, ≤ 22 m, relevé Google Earth).
    const moderne = f.toit === 'p' && f.h > 2400;
    const etage = moderne ? 3.0 : 3.2, allege = moderne ? 3.7 : 3.9;
    const panneau = (lot, d, y, largeur, hauteur, avance) => {
      const coin = (u, v) => [a[0] + (d + u) * ux + avance * nx, y + v, a[1] + (d + u) * uz + avance * nz];
      const p = coin(-largeur / 2, 0), q = coin(-largeur / 2, hauteur), r = coin(largeur / 2, hauteur), t = coin(largeur / 2, 0);
      face(lot, p, q, r); face(lot, p, r, t);
      g.panneaux++;
    };
    const utile = l - 1.8;
    if (utile > .8) {
      const colonnes = Math.max(1, Math.floor(utile / (moderne ? 3.3 : 2.6))), pas = utile / colonnes;
      const largeur = moderne ? Math.min(2.0, pas - .5) : 1.05, hauteur = moderne ? 1.35 : 1.75;
      for (let y = solMed + allege; y + hauteur <= haut - .8; y += etage) for (let k = 0; k < colonnes; k++) {
        const d = .9 + (k + .5) * pas;
        panneau(g.baies, d, y, largeur, hauteur, .05);
        if (moderne) continue;
        if (pas >= 2.4) {
          panneau(g['volets-' + f.volet], d - .80, y, .50, 1.75, .08);
          panneau(g['volets-' + f.volet], d + .80, y, .50, 1.75, .08);
        }
      }
      if (moderne) for (let y = solMed + allege; y + 1.35 <= haut - .8; y += etage) panneau(g.bandeaux, l / 2, y - .32, utile, .22, .10);
    }
    if ((f.u === 'C' || f.s < 800) && l >= 3.4) {
      const n = Math.max(1, Math.floor((l - 1.2) / 4.6)), pas = (l - 1.2) / n;
      for (let k = 0; k < n; k++) panneau(g.vitrines, .6 + (k + .5) * pas, solMed + .25, Math.min(2.4, pas - .6), 2.5, .05);
    }
  }

  // ---------------------------------------------------------------- registre des formes
  const formes = new Map();
  function enregistrer(nom, triangles) {
    if (!triangles.length) return null;
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const t of triangles) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) {
      if (t[i][k] < min[k]) min[k] = t[i][k];
      if (t[i][k] > max[k]) max[k] = t[i][k];
    }
    const p = min.map((v, k) => (v + max[k]) / 2), s = min.map((v, k) => Math.max(max[k] - v, 1e-6));
    const local = [], loc = v => [(v[0] - p[0]) / s[0], (v[1] - p[1]) / s[1], (v[2] - p[2]) / s[2]];
    for (const t of triangles) face(local, loc(t[0]), loc(t[1]), loc(t[2]));
    const nomForme = 'marseille-bati-' + nom;
    globalThis.FRender?.forme?.(nomForme, local);
    const info = { nom: nomForme, p, s, triangles: local.length };
    formes.set(nom, info);
    return info;
  }

  const LOTS = ['facades-0', 'facades-1', 'facades-2', 'facades-3', 'facades-4', 'toits-t-0', 'toits-t-1', 'toits-t-2', 'toits-p',
    'baies', 'volets-0', 'volets-1', 'volets-2', 'bandeaux', 'vitrines'];
  const DETAIL = new Set(['baies', 'volets-0', 'volets-1', 'volets-2', 'bandeaux', 'vitrines']);
  const ilots = new Map();
  const stats = { ilots: 0, formes: 0, batiments: 0, panneaux: 0, triangles: {} };
  function construireIlots() {
    const D = B.marseilleBatiData;
    if (!D) return;
    const groupes = new Map();
    for (const f of D.batiments) {
      const cle = Math.floor(f.s / ILOT);
      let g = groupes.get(cle);
      if (!g) {
        g = { cle, empreintes: [], panneaux: 0, loin: Array.from({length:5}, () => []) };
        for (const lot of LOTS) g[lot] = [];
        groupes.set(cle, g);
      }
      batiment(f, g);
      stats.batiments++;
    }
    for (const g of groupes.values()) {
      const facettes = {};
      for (const lot of LOTS) {
        const info = enregistrer('ilot-' + g.cle + '-' + lot, g[lot]);
        if (!info) continue;
        if (lot.startsWith('facades-')) {
          info.loin = enregistrer('ilot-' + g.cle + '-loin-' + lot, g.loin[+lot.at(-1)]);
          stats.formes++;
          stats.triangles.loin = (stats.triangles.loin || 0) + info.loin.triangles;
        }
        facettes[lot] = info;
        stats.formes++;
        stats.triangles[lot] = (stats.triangles[lot] || 0) + info.triangles;
      }
      stats.panneaux += g.panneaux;
      ilots.set(g.cle, { facettes, empreintes: g.empreintes });
    }
    stats.ilots = ilots.size;
  }
  construireIlots();

  function couleur(lot, cle) {
    const s = (cle + .5) * ILOT, zone = FACADES.find(z => s < z.jusqua);
    if (lot.startsWith('facades-')) return zone.teintes[+lot.slice(8)];
    if (lot.startsWith('toits-t-')) return TUILES[+lot.slice(8)];
    if (lot.startsWith('volets-')) return VOLETS[+lot.slice(7)];
    // toits plats des quais du Vieux-Port en tuile (vus d'en haut, Google Earth), gravier ailleurs
    if (lot === 'toits-p') return s < 960 ? [.58, .34, .24] : [.60, .58, .54];
    return { baies: [.07, .09, .11], bandeaux: [.60, .58, .54], vitrines: [.06, .08, .09] }[lot];
  }
  const MATIERE = { baies: 19.1, vitrines: 19.1 };

  // ---------------------------------------------------------------- pose
  function poser(c, outils) {
    if (!c || c.id !== 'marseille' || !B.marseilleBatiData) return null;
    const { qualite, ajouter } = outils || {};
    const isLow = qualite === 'low';
    const objets = [];
    for (const [cle, { facettes, empreintes }] of ilots) {
      let masque = true;
      for (const lot of LOTS) {
        const f = facettes[lot];
        if (!f || (isLow && DETAIL.has(lot))) continue;
        // Tuiles plates (23.75) sur les couvertures basses du Vieux-Port et béton banché (22.375) sur les toits-terrasses et bandeaux.
        const o = {
          shape: f.nom, p: f.p, s: f.s, architecture: 'marseille-bati', partie: lot,
          mat: MATIERE[lot] || (lot.startsWith('toits-t-') ? 24.25 : lot.startsWith('volets-') ? 10.25 : lot.startsWith('facades-') ? 22.25 : lot === 'toits-p' && (cle + .5) * ILOT < 960 ? 23.75 : 22.375),
          color: couleur(lot, cle),
          trianglesMasque: masque && lot.startsWith('facades-') ? empreintes : []
        };
        if (lot.startsWith('facades-')) masque = false;
        objets.push(o);
        if (ajouter) {
          const loin = f.loin ? [{...o, shape:f.loin.nom, p:f.loin.p, s:f.loin.s, trianglesMasque:[]}] : [];
          ajouter([o], loin, o.p[0], o.p[2]);
        }
      }
    }
    return objets;
  }

  // Emprises au sol, indexées par cases de 24 m à la première question : un point est-il dans un
  // bâtiment relevé, ou à moins de r mètres de ses murs ? (arbres du décor, lot marseille-relief)
  let index = null;
  function occupe(x, z, r) {
    const D = B.marseilleBatiData;
    if (!D) return false;
    r = r || 0;
    if (!index) {
      index = new Map();
      for (const f of D.batiments) {
        const p = poly(f);
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
        const e = { p, x0, x1, z0, z1 };
        for (let a = Math.floor(x0 / 24); a <= Math.floor(x1 / 24); a++) for (let b = Math.floor(z0 / 24); b <= Math.floor(z1 / 24); b++) {
          const k = a + ',' + b; let l = index.get(k); if (!l) index.set(k, l = []); l.push(e);
        }
      }
    }
    const vus = new Set();
    for (let a = Math.floor((x - r) / 24); a <= Math.floor((x + r) / 24); a++) for (let b = Math.floor((z - r) / 24); b <= Math.floor((z + r) / 24); b++) {
      for (const e of index.get(a + ',' + b) || []) {
        if (vus.has(e) || x < e.x0 - r || x > e.x1 + r || z < e.z0 - r || z > e.z1 + r) continue;
        vus.add(e);
        let dedans = false, d2 = Infinity;
        for (let i = 0, j = e.p.length - 1; i < e.p.length; j = i++) {
          const pi = e.p[i], pj = e.p[j];
          if ((pi[1] > z) !== (pj[1] > z) && x < (pj[0] - pi[0]) * (z - pi[1]) / (pj[1] - pi[1]) + pi[0]) dedans = !dedans;
          const dx = pj[0] - pi[0], dz = pj[1] - pi[1], l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - pi[0]) * dx + (z - pi[1]) * dz) / l2));
          d2 = Math.min(d2, (x - pi[0] - t * dx) ** 2 + (z - pi[1] - t * dz) ** 2);
        }
        if (dedans || d2 <= r * r) return true;
      }
    }
    return false;
  }

  const PROVENANCE = (B.marseilleBatiData && B.marseilleBatiData.provenance) || null;
  B.marseilleBati = { poser, PROVENANCE, stats, ilots, trianguler, occupe };
})(globalThis.BITUME = globalThis.BITUME || {});
