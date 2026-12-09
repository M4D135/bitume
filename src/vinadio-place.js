/* BITUME — les vrais lieux de Vinadio sur la SS21 jouée (lot vinadio-place, 9 décembre 2026).
   Place Vittorio Veneto, église San Fiorenzo, Forte Albertino, bâti BDTRE/OSM le long de la
   route, parkings, station, remparts, mobilier. Tout est procédural : aucune image, aucun son,
   aucun appel réseau ; le hasard vient de mulberry32 à la graine du circuit. Aucun solide PhysX
   n'est ajouté (physique p62 scellée) : ce décor est hors collisions, comme les soutènements.
   Les maillages sont enregistrés au chargement, avant FRender.create, comme pietraporzio.js
   et larche-vinadio-decor.js ; les dalles et les îlots sont drapés sur le terrain réellement
   joué, échantillonné hors ligne par le générateur (solCm/yCm des données). */
(function (B) {
  'use strict';
  if (!B.vinadioPlaceData && typeof require === 'function') require('./vinadio-place-data.js');

  const PI = Math.PI;

  // ---------------------------------------------------------------- hasard à graine
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // ---------------------------------------------------------------- géométrie
  function face(triangles, a, b, c) {
    const u = b.map((v, i) => v - a[i]), v = c.map((q, i) => q - a[i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n);
    if (l < 1e-10) return;
    for (let i = 0; i < 3; i++) n[i] /= l;
    triangles.push([a, b, c, n, n, n]);
  }

  // Le cadre du toit : la direction de faîtage qui minimise l'aire du rectangle projeté
  // (même choix que les îlots de la Stura).
  function cadreToit(poly) {
    let aire = Infinity, cadre;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      if (!l) continue;
      const u = [dx / l, dz / l], v = [-u[1], u[0]];
      const proj = n => poly.map(p => p[0] * n[0] + p[1] * n[1]);
      const pu = proj(u), pv = proj(v), du = Math.max(...pu) - Math.min(...pu), dv = Math.max(...pv) - Math.min(...pv);
      if (du * dv >= aire) continue;
      aire = du * dv;
      const p = du > dv ? pv : pu, n = du > dv ? v : u;
      cadre = { n, milieu: (Math.max(...p) + Math.min(...p)) * .5, demi: Math.min(du, dv) * .5 };
    }
    return cadre;
  }

  // Maillage local d'un bâtiment : murs de -.5 à .5, pans de couverture et pignons comblés
  // jusqu'au faîtage, dans le cube unité (convention des îlots de la Stura).
  function batimentLocal(f) {
    const poly = f.cm.map(([x, z]) => [x / 100, z / 100]);
    const largeur = Math.max(...poly.map(p => Math.abs(p[0]))) * 2;
    const profondeur = Math.max(...poly.map(p => Math.abs(p[1]))) * 2;
    const cadre = cadreToit(poly), coupe = p => p[0] * cadre.n[0] + p[1] * cadre.n[1] - cadre.milieu;
    const toit = p => Math.max(0, 1 - Math.abs(coupe(p)) / cadre.demi);
    const sommet = (p, y) => [p[0] / largeur, y, p[1] / profondeur];
    const interp = (a, b) => { const u = coupe(a) / (coupe(a) - coupe(b)); return [a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])]; };
    const murs = [], pans = [], pignons = [];
    const montee = Math.min(f.h * .28, cadre.demi * .40);
    // Garde de triangulation (lot vinadio-aiguilles, reprise de la garde du lot larche-fins
    // dans src/pietraporzio.js) : la coupe du faîtage peut poser un point d'intersection à
    // quelques dixièmes de millimètre d'un sommet du contour ; le triangle qui l'utilise est
    // alors une aiguille dont la normale est fixée par le bruit numérique (rapport
    // larche-ilotfix §9.1). Toute aiguille de moins de 2 mm de hauteur sous sa plus grande
    // arête n'est pas émise : la fente qu'elle couvrait est invisible et la silhouette ne
    // bouge pas de plus de 2 mm. Garde déterministe, en mètres monde (largeur × montee ×
    // profondeur) ; les murs, sans coupe, ne sont pas gardés.
    const aiguille = (a, b, c) => {
      const A = [a[0] * largeur, a[1] * montee, a[2] * profondeur], B = [b[0] * largeur, b[1] * montee, b[2] * profondeur], C = [c[0] * largeur, c[1] * montee, c[2] * profondeur];
      const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      const aire2 = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
      const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      const long = Math.max(d(A, B), d(B, C), d(C, A));
      return !(long > 0 && aire2 >= .002 * long);
    };
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      face(murs, sommet(a, -.5), sommet(a, .5), sommet(b, .5));
      face(murs, sommet(a, -.5), sommet(b, .5), sommet(b, -.5));
      const bord = coupe(a) * coupe(b) < 0 ? [a, interp(a, b), b] : [a, b];
      for (let j = 1; j < bord.length; j++) {
        const u = bord[j - 1], v = bord[j];
        const t1 = sommet(u, -.5), t2 = sommet(u, toit(u) - .5), t3 = sommet(v, toit(v) - .5), t4 = sommet(v, -.5);
        if (!aiguille(t1, t2, t3)) face(pignons, t1, t2, t3);
        if (!aiguille(t1, t3, t4)) face(pignons, t1, t3, t4);
      }
    }
    for (const indices of f.tri) for (const cote of [-1, 1]) {
      const decoupe = [];
      for (let i = 0; i < 3; i++) {
        const a = poly[indices[i]], b = poly[indices[(i + 1) % 3]], da = coupe(a) * cote, db = coupe(b) * cote;
        if (da >= 0) decoupe.push(a);
        if (da * db < 0) decoupe.push(interp(a, b));
      }
      const p = decoupe.map(q => sommet(q, toit(q) - .5));
      for (let i = 2; i < p.length; i++) if (!aiguille(p[0], p[i], p[i - 1])) face(pans, p[0], p[i], p[i - 1]);
    }
    return { poly, largeur, profondeur, montee, murs, pans, pignons };
  }

  // ---------------------------------------------------------------- registre des formes
  const formes = new Map();
  function enregistrer(nom, triangles) {
    if (!triangles.length) return null;
    // le cube unité se mesure sur les sommets : les normales ne sont pas des points
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const t of triangles) for (let i = 0; i < 3; i++) {
      const v = t[i];
      for (let k = 0; k < 3; k++) { if (v[k] < min[k]) min[k] = v[k]; if (v[k] > max[k]) max[k] = v[k]; }
    }
    const p = min.map((v, k) => (v + max[k]) / 2), s = min.map((v, k) => Math.max(max[k] - v, 1e-6));
    // les normales du cube sont recalculées après mise à l'échelle (convention du moteur)
    const local = [];
    for (const t of triangles) face(local,
      [(t[0][0] - p[0]) / s[0], (t[0][1] - p[1]) / s[1], (t[0][2] - p[2]) / s[2]],
      [(t[1][0] - p[0]) / s[0], (t[1][1] - p[1]) / s[1], (t[1][2] - p[2]) / s[2]],
      [(t[2][0] - p[0]) / s[0], (t[2][1] - p[1]) / s[1], (t[2][2] - p[2]) / s[2]]);
    const nomForme = 'vinadio-' + nom;
    globalThis.FRender?.forme?.(nomForme, local);
    const info = { nom: nomForme, p, s };
    formes.set(nom, info);
    return info;
  }

  // ---------------------------------------------------------------- îlots du bâti le long de la SS21
  const ilots = new Map();
  function baiesSurRue(g, f, local, rive) {
    const { poly } = local;
    let facade, meilleure = 0;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      if (l < 3.8) continue;
      const nx = dz / l, nz = -dx / l;
      const score = l * (nx * f.versRue[0] + nz * f.versRue[1]) / Math.max(1, Math.hypot(...f.versRue));
      if (score > meilleure) { meilleure = score; facade = { a, ux: dx / l, uz: dz / l, nx, nz, l }; }
    }
    if (!facade) return;
    const { a, ux, uz, nx, nz, l } = facade;
    const colonnes = Math.max(1, Math.min(7, Math.floor(l / 3.2)));
    const etages = Math.max(1, Math.min(3, Math.floor((rive - f.solCm[1] / 100) / 2.7)));
    const panneau = (liste, d, y, largeur, haut, avance) => {
      const coin = (u, v) => [f.x + a[0] + (d + u) * ux + avance * nx, y + v, f.z + a[1] + (d + u) * uz + avance * nz];
      const p = coin(-largeur / 2, 0), q = coin(-largeur / 2, haut), r = coin(largeur / 2, haut), t = coin(largeur / 2, 0);
      face(liste, p, q, r); face(liste, p, r, t);
    };
    for (let i = 0; i < colonnes; i++) for (let j = 0; j < etages; j++) {
      const d = (i + .5) * l / colonnes, y = rive - .46 - 1.10 - 2.8 * j;
      if (y < f.solCm[2] / 100 + .12) continue;
      panneau(g.baies, d, y, .86, 1.10, .055);
      if (l / colonnes >= 2.1) {
        panneau(g.volets, d - .66, y, .34, 1.10, .080);
        panneau(g.volets, d + .66, y, .34, 1.10, .080);
      }
    }
  }

  function construireIlots() {
    const D = B.vinadioPlaceData;
    if (!D) return;
    const groupes = new Map();
    for (const f of D.batiments) {
      const cle = Math.floor(f.s / 100);
      let g = groupes.get(cle);
      if (!g) { g = { cle, facades: [], toits: [], baies: [], volets: [], empreintes: [] }; groupes.set(cle, g); }
      const local = batimentLocal(f);
      const base = f.solCm[0] / 100 - .45, rive = f.solCm[1] / 100 + f.h - local.montee;
      const placer = (triangles, lot, bas, h) => {
        for (const t of triangles) lot.push(t.slice(0, 3).map(v => [
          f.x + v[0] * local.largeur, bas + h * (v[1] + .5), f.z + v[2] * local.profondeur]));
      };
      placer(local.murs, g.facades, base, rive - base);
      placer(local.pignons, g.facades, base, rive - base);
      placer(local.pans, g.toits, rive, local.montee);
      g.empreintes.push(...f.tri.map(t => t.map(i => [f.x + local.poly[i][0], 0, f.z + local.poly[i][1]])));
      if (f.rang === 1 && f.versRue) baiesSurRue(g, f, local, rive);
    }
    for (const g of groupes.values()) {
      const facettes = {};
      for (const partie of ['facades', 'toits', 'baies', 'volets']) {
        if (g[partie].length) facettes[partie] = enregistrer('ilot-' + g.cle + '-' + partie, g[partie]);
      }
      ilots.set(g.cle, { facettes, empreintes: g.empreintes });
    }
  }

  // ---------------------------------------------------------------- dalles drapées (place, parkings)
  const dalles = new Map();
  function construireDalles() {
    const D = B.vinadioPlaceData;
    if (!D) return;
    const unDalle = (id, obj, decale) => {
      const triangles = [];
      const monde = i => [obj.x + obj.cm[i][0], obj.yCm[i] / 100 + decale, obj.z + obj.cm[i][1]];
      for (const [a, b, c] of obj.tri) face(triangles, monde(a), monde(b), monde(c));
      const info = enregistrer('dalle-' + id, triangles);
      if (info) dalles.set(id, { info, empreintes: obj.tri.map(([a, b, c]) => [monde(a), monde(b), monde(c)]) });
    };
    if (D.place) unDalle('place', D.place, .06);
    for (const p of D.parkings) unDalle('parking-' + p.osm, p, .05);
  }

  // ---------------------------------------------------------------- église, fort : maillages mondiaux au chargement
  const Special = {};
  function construireEglise() {
    const D = B.vinadioPlaceData;
    const e = D?.eglise;
    if (!e) return;
    const f = { cm: e.cm, tri: e.tri, h: e.h, solCm: [Math.min(...e.solCm), Math.round(statistique(e.solCm)), Math.max(...e.solCm)] };
    const local = batimentLocal(f);
    const base = f.solCm[0] / 100 - .45, rive = f.solCm[1] / 100 + e.h - local.montee;
    const triangles = [], trianglesToit = [];
    const versMonde = (t, bas, h) => t.slice(0, 3).map(v => [e.x + v[0] * local.largeur, bas + h * (v[1] + .5), e.z + v[2] * local.profondeur]);
    for (const t of local.murs) { const [a, b, c] = versMonde(t, base, rive - base); face(triangles, a, b, c); }
    for (const t of local.pignons) { const [a, b, c] = versMonde(t, base, rive - base); face(triangles, a, b, c); }
    for (const t of local.pans) { const [a, b, c] = versMonde(t, rive, local.montee); face(trianglesToit, a, b, c); }
    // campanile carré à guglia piramidale (interprétation d'après la fiche Wikipedia :
    // base quadrata, cella à bifora, guglia) — ancré sur le côté sud-est de l'emprise
    const poly = e.cm.map(([x, z]) => [e.x + x / 100, e.z + z / 100]);
    let coin = poly[0];
    for (const p of poly) if (p[0] + p[1] > coin[0] + coin[1]) coin = p;
    const cote = 3.4, x0 = coin[0] - cote / 2, z0 = coin[1] - cote / 2;
    const hautTour = rive + 6.5, hautGuglia = hautTour + 3.6;
    const boite = (xx, zz, yBas, yHaut) => {
      face(triangles, [xx, yBas, zz], [xx, yHaut, zz], [xx + cote, yHaut, zz]);
      face(triangles, [xx, yBas, zz], [xx + cote, yHaut, zz], [xx + cote, yBas, zz]);
      face(triangles, [xx + cote, yBas, zz + cote], [xx + cote, yHaut, zz + cote], [xx, yHaut, zz + cote]);
      face(triangles, [xx + cote, yBas, zz + cote], [xx, yHaut, zz + cote], [xx, yBas, zz + cote]);
      face(triangles, [xx + cote, yBas, zz], [xx + cote, yHaut, zz], [xx + cote, yHaut, zz + cote]);
      face(triangles, [xx + cote, yBas, zz], [xx + cote, yHaut, zz + cote], [xx + cote, yBas, zz + cote]);
      face(triangles, [xx, yBas, zz + cote], [xx, yHaut, zz + cote], [xx, yHaut, zz]);
      face(triangles, [xx, yBas, zz + cote], [xx, yHaut, zz], [xx, yBas, zz]);
    };
    boite(x0, z0, base, hautTour);
    const centre = [x0 + cote / 2, z0 + cote / 2];
    face(trianglesToit, [x0, hautTour, z0], [x0 + cote, hautTour, z0], [centre[0], hautGuglia, centre[1]]);
    face(trianglesToit, [x0 + cote, hautTour, z0], [x0 + cote, hautTour, z0 + cote], [centre[0], hautGuglia, centre[1]]);
    face(trianglesToit, [x0 + cote, hautTour, z0 + cote], [x0, hautTour, z0 + cote], [centre[0], hautGuglia, centre[1]]);
    face(trianglesToit, [x0, hautTour, z0 + cote], [x0, hautTour, z0], [centre[0], hautGuglia, centre[1]]);
    Special.eglise = { corps: enregistrer('eglise-corps', triangles), toit: enregistrer('eglise-toit', trianglesToit) };
  }

  function statistique(v) {
    const t = [...v].sort((a, b) => a - b);
    return t[(t.length - 1) >> 1];
  }

  function construireFort() {
    const D = B.vinadioPlaceData;
    const f = D?.fort;
    if (!f) return;
    const med = statistique(f.solCm) / 100, base = med - 2, haut = base + f.h;
    const poly = f.cm.map(([x, z]) => [f.x + x / 100, f.z + z / 100]);
    const triangles = [];
    for (const [a, b, c] of f.tri) {
      face(triangles, [poly[a][0], haut, poly[a][1]], [poly[c][0], haut, poly[c][1]], [poly[b][0], haut, poly[b][1]]);
    }
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      face(triangles, [a[0], base, a[1]], [a[0], haut, a[1]], [b[0], haut, b[1]]);
      face(triangles, [a[0], base, a[1]], [b[0], haut, b[1]], [b[0], base, b[1]]);
    }
    Special.fort = enregistrer('fort', triangles);
  }

  function construireLampadaire() {
    // lanternau symétrique autour du pied : pas de rotation utile, posé sur le terrain
    const t = [];
    const boite = (x0, y0, z0, x1, y1, z1) => {
      face(t, [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); face(t, [x0, y0, z0], [x1, y1, z0], [x1, y0, z0]);
      face(t, [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); face(t, [x1, y0, z1], [x0, y1, z1], [x0, y0, z1]);
      face(t, [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]); face(t, [x0, y1, z0], [x1, y1, z1], [x1, y1, z0]);
      face(t, [x0, y0, z1], [x0, y0, z0], [x1, y0, z0]); face(t, [x0, y0, z1], [x1, y0, z0], [x1, y0, z1]);
    };
    boite(-.07, 0, -.07, .07, 5.1, .07);        // pied
    boite(-.22, 5.1, -.22, .22, 5.75, .22);     // lanterne
    boite(-.28, 5.75, -.28, .28, 5.95, .28);    // chapeau
    Special.lampadaire = enregistrer('lampadaire', t);
  }

  construireIlots();
  construireDalles();
  construireEglise();
  construireFort();
  construireLampadaire();

  // ---------------------------------------------------------------- pose
  function poser(c, outils) {
    const D = B.vinadioPlaceData;
    if (!c || c.id !== 'larche' || !D) return null;
    const { terrain: terr, qualite, saison, ajouter } = outils;
    const isLow = qualite === 'low';
    const neige = !!saison?.neige;
    const tire = mulberry32(((c.graine || 210) * 2654435761) % 2147483647);
    const objets = [];
    const sol = (x, z, repli) => terr ? terr.sol(x, z) : repli;

    function ajouterObjet(o, loin) {
      objets.push(o);
      if (ajouter) ajouter([o], loin ? [o] : [], o.p[0], o.p[2]);
    }

    // 1) îlots du bâti réel (BDTRE et repli OSM), ancrés sur les sols médians grabonnés
    for (const [, { facettes, empreintes }] of ilots) {
      for (const partie of ['facades', 'toits', 'baies', 'volets']) {
        const f = facettes[partie];
        if (!f) continue;
        if ((partie === 'baies' || partie === 'volets') && isLow) continue;
        ajouterObjet({
          shape: f.nom, p: f.p, s: f.s, architecture: 'vinadio-stura', partie,
          mat: partie === 'baies' ? 19.1 : partie === 'volets' ? 10 : partie === 'toits' ? (neige ? 25 : 24) : 22,
          color: partie === 'baies' ? [.17, .23, .24] : partie === 'volets' ? [.35, .39, .33]
            : partie === 'toits' ? (neige ? [.86, .89, .90] : [.34, .34, .33]) : [.66, .63, .55],
          trianglesMasque: partie === 'facades' ? empreintes : []
        }, true);
      }
    }

    // 2) place Vittorio Veneto et parkings : dalles drapées, masquant l'herbe dessous
    for (const [id, { info, empreintes }] of dalles) {
      const place = id === 'place';
      ajouterObjet({
        shape: info.nom, p: info.p, s: info.s, architecture: 'vinadio-dalle',
        mat: place ? 21 : 22, color: place ? [.32, .32, .33] : [.44, .42, .38],
        trianglesMasque: empreintes
      }, true);
    }

    // 3) église San Fiorenzo : corps en pierre, couverture et guglia du campanile
    if (Special.eglise?.corps) {
      ajouterObjet({ shape: Special.eglise.corps.nom, p: Special.eglise.corps.p, s: Special.eglise.corps.s,
        architecture: 'vinadio-eglise', partie: 'Corps', mat: 23, color: [.70, .66, .58] }, true);
    }
    if (Special.eglise?.toit) {
      ajouterObjet({ shape: Special.eglise.toit.nom, p: Special.eglise.toit.p, s: Special.eglise.toit.s,
        architecture: 'vinadio-eglise', partie: 'Toiture', mat: neige ? 25 : 24,
        color: neige ? [.86, .89, .90] : [.35, .36, .38] }, true);
    }

    // 4) Forte Albertino : masse interprétée (9 m), ancrée sur la médiane, taillée dans le rocher
    if (Special.fort) {
      ajouterObjet({ shape: Special.fort.nom, p: Special.fort.p, s: Special.fort.s,
        architecture: 'vinadio-fort', partie: 'Fort', mat: 23, color: [.52, .49, .44] }, true);
    }

    // 5) remparts et cintes : segments de mur suivant le terrain, 5 m hauts, 1,2 m d'épaisseur
    for (const r of D.remparts) for (const [x1, z1, x2, z2] of r.seg) {
      const dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz);
      if (l < .4) continue;
      const base = Math.min(sol(x1, z1, 0), sol(x2, z2, 0)) - .6;
      ajouterObjet({ shape: 'box', p: [(x1 + x2) / 2, base + 2.5, (z1 + z2) / 2], s: [l + .35, 5, 1.2],
        r: [0, -Math.atan2(dz, dx), 0], mat: 23, color: [.55, .52, .47],
        architecture: 'vinadio-rempart', partie: 'Mur' });
    }

    // 6) station-service : dalle, colonnes et pompes (emprise BDTRE, hauteur interprétée)
    if (D.canope) {
      const k = D.canope;
      const med = sol(k.x, k.z, 20);
      const xs = k.cm.map(p => k.x + p[0] / 100), zs = k.cm.map(p => k.z + p[1] / 100);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      const yaw = Math.atan2(z1 - z0, x1 - x0);
      ajouterObjet({ shape: 'box', p: [k.x, med + 5.0, k.z], s: [Math.max(x1 - x0, 2), .45, Math.max(z1 - z0, 2)],
        r: [0, yaw, 0], mat: 22, color: [.74, .74, .72], architecture: 'vinadio-station', partie: 'Toit' }, true);
      for (const [px, pz] of [[x0 + 1.1, z0 + 1.1], [x1 - 1.1, z0 + 1.1], [x1 - 1.1, z1 - 1.1], [x0 + 1.1, z1 - 1.1]]) {
        const y = sol(px, pz, med);
        if (med + 4.8 - y < .3) continue;
        ajouterObjet({ shape: 'cylinder', p: [px, (y + med + 4.8) / 2, pz], s: [.28, med + 4.8 - y, .28],
          mat: 22, color: [.68, .68, .66], architecture: 'vinadio-station', partie: 'Colonne' });
      }
      for (const t of [.35, .65]) {
        const px = x0 + (x1 - x0) * t, pz = (z0 + z1) / 2;
        const y = sol(px, pz, med);
        ajouterObjet({ shape: 'box', p: [px, y + .9, pz], s: [.85, 1.8, .7], r: [0, yaw, 0],
          mat: 22, color: [.62, .18, .16], architecture: 'vinadio-station', partie: 'Pompe' });
      }
    }

    // 7) mobilier : bornes le long de la place, lampadaires de la rue du village
    const place = D.place;
    if (place) {
      const coteLat = place.cote === 'G' ? -1 : 1;
      for (let s = 31834; s <= 31874; s += 4) {
        const i = Math.min(c.n - 1, Math.max(0, Math.round(s / c.pas)));
        const cap = c.cap[i], rx = -Math.sin(cap), rz = Math.cos(cap);
        const bx = c.x[i] + rx * 11.5 * coteLat, bz = c.z[i] + rz * 11.5 * coteLat;
        const y = sol(bx, bz, c.y[i]);
        ajouterObjet({ shape: 'cylinder', p: [bx, y + .48, bz], s: [.13, .95, .13],
          mat: 0, color: [.30, .30, .32], architecture: 'vinadio-mobilier', partie: 'Borne' });
      }
    }
    if (Special.lampadaire) {
      for (let s = 31620; s < 32420; s += 34) {
        let surPont = false;
        for (const p of c.ponts || []) if (s > p.debut - 6 && s < p.fin + 6) surPont = true;
        if (surPont) continue;
        const i = Math.min(c.n - 1, Math.round((s + (tire() - .5) * 6) / c.pas));
        const cap = c.cap[i], rx = -Math.sin(cap), rz = Math.cos(cap);
        const cote = (Math.round(s / 34) % 2) ? 1 : -1;
        const lx = c.x[i] + rx * 9.6 * cote, lz = c.z[i] + rz * 9.6 * cote;
        const y = sol(lx, lz, c.y[i]);
        ajouterObjet({ shape: Special.lampadaire.nom, p: [lx, y + Special.lampadaire.s[1] / 2, lz],
          s: Special.lampadaire.s, mat: 0, color: [.27, .27, .30],
          architecture: 'vinadio-mobilier', partie: 'Lampadaire' });
      }
    }

    // 8) auvents des bars, hôtels et restaurants : au droit du point d'entrée OSM,
      // à 1,2 m vers la route (l'enseigne ne porte pas de texte : teinte interprétée)
    const roles = ['Caffè Piazza', 'Bar Genzianella', 'Trattoria La Grotta', 'La locanda', 'Hotel Italia',
      'Hotel Ligure', 'snack-bar', 'bakery', 'Minimarket'];
    const teintes = [[.13, .30, .20], [.45, .13, .13], [.16, .22, .42], [.50, .42, .18]];
    for (const poi of D.pois) {
      if (!roles.some(r => poi.role.includes(r))) continue;
      const i = Math.min(c.n - 1, Math.max(0, Math.round(poi.s / c.pas)));
      const cap = c.cap[i], rx = -Math.sin(cap), rz = Math.cos(cap);
      const cote = poi.cote === 'G' ? -1 : 1;
      const d = Math.max(2.5, Math.abs(poi.axe) - 1.2);
      const ax = c.x[i] + rx * d * cote, az = c.z[i] + rz * d * cote;
      const y = sol(ax, az, poi.axe < 12 ? c.y[i] : 0);
      const yaw = Math.atan2(-rx * cote, -rz * cote);
      ajouterObjet({ shape: 'box', p: [ax, y + 2.75, az], s: [3.6, .12, 1.7], r: [0, yaw, 0],
        mat: 24, color: teintes[Math.floor(tire() * teintes.length) % teintes.length],
        architecture: 'vinadio-auvent', partie: 'Auvent' });
    }

    // 9) monuments : Giants (hommage procédural, sans reproduction de l'œuvre de David Mach),
      // stèle Ai prodi vinadiesi, buste Giuseppe Peano
    for (const poi of D.pois) {
      const y = sol(poi.x, poi.z, 0);
      if (poi.role.includes('Giants')) {
        ajouterObjet({ shape: 'box', p: [poi.x, y + .45, poi.z], s: [1.6, .9, 1.6], r: [0, .4, 0],
          mat: 23, color: [.55, .53, .49], architecture: 'vinadio-monument', partie: 'Socle' });
        let h = .9;
        for (let i = 0; i < 3; i++) {
          const sd = 1.15 - i * .3, hh = .8 - i * .12;
          ajouterObjet({ shape: 'box', p: [poi.x + (tire() - .5) * .3, y + h + hh / 2, poi.z + (tire() - .5) * .3],
            s: [sd, hh, sd], r: [0, tire() * PI, 0], mat: 0, color: [.30, .30, .33],
            architecture: 'vinadio-monument', partie: 'Oeuvre' });
          h += hh;
        }
      } else if (poi.role.includes('Ai prodi')) {
        ajouterObjet({ shape: 'box', p: [poi.x, y + .8, poi.z], s: [1.1, 1.6, .5], r: [0, .9, 0],
          mat: 23, color: [.58, .55, .50], architecture: 'vinadio-monument', partie: 'Stele' });
        ajouterObjet({ shape: 'box', p: [poi.x, y + .12, poi.z], s: [1.5, .24, .9], r: [0, .9, 0],
          mat: 23, color: [.52, .50, .46], architecture: 'vinadio-monument', partie: 'Marche' });
      } else if (poi.role.includes('Peano')) {
        ajouterObjet({ shape: 'box', p: [poi.x, y + .55, poi.z], s: [.8, 1.1, .8], r: [0, .2, 0],
          mat: 23, color: [.56, .54, .50], architecture: 'vinadio-monument', partie: 'Socle' });
        ajouterObjet({ shape: 'octa', p: [poi.x, y + 1.35, poi.z], s: [.34, .44, .34],
          mat: 23, color: [.62, .60, .55], architecture: 'vinadio-monument', partie: 'Buste' });
      }
    }

    // 10) marqueurs pour la démo et les cartes
    const marqueurs = [
      { nom: 'Place de Vinadio · Piazza Vittorio Veneto', x: place.x, y: sol(place.x, place.z, 0) + 3, z: place.z, rayon: 95, hauteur: 34 },
      { nom: 'Église San Fiorenzo (1321)', x: D.eglise.x, y: sol(D.eglise.x, D.eglise.z, 0) + 12, z: D.eglise.z, rayon: 80, hauteur: 30 },
      { nom: 'Forte Albertino de Vinadio (1834-1847)', x: D.fort.x, y: sol(D.fort.x, D.fort.z, 0) + 12, z: D.fort.z, rayon: 120, hauteur: 40 }
    ];
    const mairie = D.batiments.find(b => b.usage === 'municipio');
    if (mairie) marqueurs.push({ nom: 'Mairie de Vinadio', x: mairie.x, y: sol(mairie.x, mairie.z, 0) + 8, z: mairie.z, rayon: 70, hauteur: 24 });

    return { objets, marqueurs, lotsDetail: [] };
  }

  const PROVENANCE = (B.vinadioPlaceData && B.vinadioPlaceData.provenance) || {
    bdtre: 'Regione Piemonte / CSI Piemonte — BDTRE, CC BY 4.0',
    osm: 'Contributeurs OpenStreetMap, ODbL 1.0',
    interpretations: 'hauteurs, mobilier et auvents interprétés ; tracé et emprises réels'
  };

  B.vinadioPlace = { poser, PROVENANCE };
})(globalThis.BITUME = globalThis.BITUME || {});
if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.BITUME.vinadioPlace;