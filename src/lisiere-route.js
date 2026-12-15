/* BITUME — la forêt serre la route (maquettes FerroView 01 et 05). Les arbres de src/poste/arbres.js sont plantés
   par src/poste/lisiere.js juste derrière les limites de piste : aucun tronc n'est atteignable par une voiture,
   aucun solide n'est donc ajouté. Lots de 40 m de piste, trois niveaux de détail, instances partagées. */
(function (B) {
  'use strict';
  const PIECES = ['tronc', 'or', 'orange', 'olive'], GRAINES = [3, 11], MARGE = 1.6, RAYON = 9;
  // Part de la densité du palier par thème : la montagne reste ouverte sur ses versants.
  const THEMES = { foret: { automne: 1, ete: 1, printemps: 1 }, montagne: { automne: .6, ete: .6, printemps: .6 } };
  const DENSITES = { low: .30, medium: .55, high: 1.25, ultra: 1.5 };
  // FERRO 0.3.70 : chaque triangle de houppier est découpé en une grappe de petites feuilles ; il grandit d'autant, pour que
  // la couronne garde la même masse une fois trouée.
  const FEUILLE = 27.125, AMPLEUR = 1.45;
  // Futaie des maquettes : les deux premiers rangs, de 20 à 28 m, referment le ciel au-dessus de la piste. À nombre d'arbres
  // égal, donc à triangles égaux ; les rangs du fond restent plus bas et laissent passer le soleil.
  const GRANDEUR = [1.78, 1.62, 1.36, 1.18];
  // Une feuille plate tournée pile vers le soleil s'allumait d'un coup en blanc. Sa normale penche donc vers l'extérieur du
  // houppier : la couronne s'éclaire comme un volume. Le côté de la face est gardé, sinon le moteur la verrait à l'envers.
  function gonfler(tri) {
    let bas = Infinity, haut = -Infinity;
    for (const t of tri) for (let k = 0; k < 3; k++) { bas = Math.min(bas, t[k][1]); haut = Math.max(haut, t[k][1]); }
    const coeur = bas + (haut - bas) * .4;
    return tri.map(t => {
      const n = t[3], c = [0, 1, 2].map(k => (t[0][k] + t[1][k] + t[2][k]) / 3), d = [c[0], c[1] - coeur, c[2]], h = Math.hypot(...d) || 1;
      const v = n.map((q, k) => q * .55 + d[k] / h), p = v[0] * n[0] + v[1] * n[1] + v[2] * n[2];
      const w = p < .12 ? v.map((q, k) => q + n[k] * (.12 - p)) : v, l = Math.hypot(...w) || 1, f = w.map(q => q / l);
      return [...[0, 1, 2].map(i => t[i].map((q, k) => c[k] + (q - c[k]) * AMPLEUR)), f, f, f];
    });
  }
  const formes = new Map();
  // Observation (FERRO 0.3.71, WebGPU) : chaque arbre est mesuré seul, à chaque image, et ne naît qu'au niveau que méritent
  // ses pixels visibles. Distances en mètres pour 60° et 1080 lignes. Sans WebGPU, les lots gardent leur bascule ordinaire.
  const OBSERVATION = [62, 150];
  // Allègement mesuré (14/12/2026, gouverneur figé : la lisière ajoutait 6 ms par image en Fine) : un arbre sur trois en moins
  // sauf en Extra. Réduire aussi le feuillage lointain a été essayé et refusé : de gros triangles à mi-distance.
  const ECLAIRCIE = { medium: 3 };
  let FORMES_PRETES = false;
  function preparer() {
    if (FORMES_PRETES) return true;
    const R = globalThis.FRender, A = B.poste && B.poste.arbres;
    if (!R || !A) return false;
    for (const essence of ['chene', 'hetre', 'erable']) GRAINES.forEach((graine, v) => (v ? [1, 2] : [0, 1, 2]).forEach(niveau => {
      const pieces = [];
      // Couronnes moyennes et lointaines de src/poste/feuillage.js ; le bois vient toujours de l'arbre.
      const F = niveau && B.poste.feuillage, arbre = A.creer({ essence, graine, niveau });
      for (const p of F ? [...arbre.filter(q => /tronc/.test(q.nom)), ...F.creer({ essence, graine, niveau })] : arbre) {
        if (!p.tri.length) continue;
        const nom = 'lisiere-' + essence + '-' + v + '-' + niveau + '-' + p.nom.split('-').pop();
        const bois = /tronc/.test(p.nom);
        R.forme(nom, bois ? p.tri : gonfler(p.tri));
        pieces.push({ shape: nom, mat: bois ? p.mat : FEUILLE, couleur: p.couleur, bois });
      }
      formes.set(essence + v + niveau, pieces);
    }));
    // Troisième niveau, au-delà de 140 m : les grandes feuilles de l'arbre lointain, que la matière découpe en grappes.
    for (const essence of ['chene', 'hetre', 'erable']) GRAINES.forEach((graine, v) => {
      const pieces = [];
      for (const p of A.creer({ essence, graine, niveau: 2 })) {
        if (!p.tri.length) continue;
        const nom = 'lisiere-' + essence + '-' + v + '-3-' + p.nom.split('-').pop(), bois = /tronc/.test(p.nom);
        R.forme(nom, bois ? p.tri : gonfler(p.tri)); pieces.push({ shape: nom, mat: bois ? p.mat : FEUILLE, couleur: p.couleur, bois });
      }
      formes.set(essence + v + 3, pieces);
    });
    // Taillis : houppiers lointains ramenés au sol. Ils ferment l'horizon entre les troncs, comme derrière la voiture des maquettes.
    if (B.poste.feuillage) ['hetre', 'erable'].forEach((essence, v) => [0, 1].forEach(niveau => {
      const pieces = [];
      for (const p of B.poste.feuillage.creer({ essence, graine: GRAINES[v], niveau: 2 })) {
        const tri = p.tri.filter((t, i) => !niveau || i % 5 < 2).map(t => t.map((q, j) => j < 3 ? [q[0], q[1] - 6.1, q[2]] : q));
        if (!tri.length) continue;
        const nom = 'lisiere-taillis-' + v + '-' + niveau + '-' + p.nom.split('-').pop();
        R.forme(nom, gonfler(tri)); pieces.push({ shape: nom, mat: FEUILLE, couleur: p.couleur });
      }
      formes.set('taillis' + v + niveau, pieces);
    }));
    if (B.poste.sousbois) GRAINES.forEach((graine, v) => [.34, .20].forEach((densite, niveau) => formes.set('sousbois' + v + niveau, tapis(graine, densite, 'lisiere-sousbois-' + v + '-' + niveau + '-'))));
    // Érables tombés sur l'enrobé (src/poste/feuilles.js) : soixante feuilles par carreau, réunies en quatre teintes.
    if (B.poste.feuilles) GRAINES.forEach((graine, v) => {
      const teintes = new Map();
      for (const p of B.poste.feuilles.creer({ graine, niveau: 1 })) {
        const cle = p.couleur.join(); let l = teintes.get(cle);
        if (!l) teintes.set(cle, l = { couleur: p.couleur, tri: [] });
        for (const t of p.tri) l.tri.push(t);
      }
      formes.set('tombees' + v, [...teintes.values()].map((l, k) => { const shape = 'lisiere-tombees-' + v + '-' + k; R.forme(shape, l.tri); return { shape, couleur: l.couleur }; }));
    });
    return FORMES_PRETES = true;
  }
  // Sous-bois : le module livre un pan par teinte ; ici un carreau de 6 m, fondu en deux teintes, répété en instances.
  const CARREAU = 6, LARGEUR_TAPIS = 4.2;
  // Matière 7, mate : couchée face au soleil rasant, la feuille vernie (27.25) brillait comme un éclat de verre.
  const FAMILLES = [['sombres', /feuilles-(0|4|7|8|9|10)$/, 7], ['claires', /feuilles-/, 7]];
  function tapis(graine, densite, prefixe) {
    const lots = FAMILLES.map(() => ({ tri: [], somme: [0, 0, 0], aire: 0 }));
    for (const p of B.poste.sousbois.creer({ graine, longueur: CARREAU, debut: -CARREAU / 2, largeur: LARGEUR_TAPIS, bord: 0, cote: 'droite', densite, detail: 'leger' })) {
      const k = FAMILLES.findIndex(f => f[1].test(p.nom));
      if (k < 0) continue;   // ni humus (un rectangle sombre sur l'herbe), ni buisson qu'une voiture traverserait
      const lot = lots[k], n = p.tri.length;
      for (const t of p.tri) lot.tri.push(t);
      lot.aire += n; for (let i = 0; i < 3; i++) lot.somme[i] += p.color[i] * n;
    }
    return lots.map((l, k) => {
      if (!l.tri.length) return null;
      const shape = prefixe + FAMILLES[k][0];
      globalThis.FRender.forme(shape, l.tri);
      return { shape, mat: FAMILLES[k][2], couleur: l.somme.map(v => (k ? .58 : .37) * v / l.aire), triangles: l.tri.length };
    }).filter(Boolean);
  }
  // Hauteur du sol tel qu'il est dessiné : le terrain est creusé sous la route, et l'accotement est une
  // nappe de la route (terrain.nappesRoute) qui passe jusqu'à 90 cm au-dessus.
  function solDessine(terrain) {
    const sol = terrain.solRendu || terrain.sol, PAS = 4, cases = new Map();
    for (const n of terrain.nappesRoute || []) {
      if (n.surfaceType !== 'accotement') continue;
      const V = n.sommets, I = n.indices;
      for (let k = 0; k < I.length; k += 3) {
        const a = I[k] * 13, b = I[k + 1] * 13, d = I[k + 2] * 13, t = [V[a], V[a + 1], V[a + 2], V[b], V[b + 1], V[b + 2], V[d], V[d + 1], V[d + 2]];
        for (let i = Math.floor(Math.min(t[0], t[3], t[6]) / PAS); i <= Math.floor(Math.max(t[0], t[3], t[6]) / PAS); i++)
          for (let j = Math.floor(Math.min(t[2], t[5], t[8]) / PAS); j <= Math.floor(Math.max(t[2], t[5], t[8]) / PAS); j++) {
            const cle = i + ',' + j, l = cases.get(cle);
            if (l) l.push(t); else cases.set(cle, [t]);
          }
      }
    }
    return (x, z) => {
      let y = sol(x, z);
      for (const t of cases.get(Math.floor(x / PAS) + ',' + Math.floor(z / PAS)) || []) {
        const ax = t[3] - t[0], az = t[5] - t[2], bx = t[6] - t[0], bz = t[8] - t[2], det = ax * bz - az * bx;
        if (Math.abs(det) < 1e-9) continue;
        const u = ((x - t[0]) * bz - (z - t[2]) * bx) / det, v = ((z - t[2]) * ax - (x - t[0]) * az) / det;
        if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
        y = Math.max(y, t[1] + (t[4] - t[1]) * u + (t[7] - t[1]) * v);
      }
      return y;
    };
  }
  // Feuilles mortes au bord de la chaussée, là où le regard passe : derrière ou contre la glissière, les essais du
  // 13/12/2026 n'en montraient aucune. Rien que des feuilles à plat, hors de la ligne blanche, là où le sol est assez plan pour qu'aucune ne flotte.
  function sousBois(c, terrain, limites, occupe, saison) {
    const lots = new Map(), sol = solDessine(terrain), saut = CARREAU / c.pas;
    let poses = 0;
    for (let k = 0; k * saut < c.n; k++) for (const cote of [-1, 1]) {
      const i = Math.floor(k * saut) % c.n, a = c.cap[i], ex = -Math.sin(a) * cote, ez = Math.cos(a) * cote;
      const d = c.largeur / 2 + .35, dx = c.x[i] + ex * d, dz = c.z[i] + ez * d, m = LARGEUR_TAPIS / 2;
      if (d + m > (cote < 0 ? limites.G : limites.D)[i] || occupe(dx + ex * m, dz + ez * m, .8) || B.circuit.dansCouvert?.(c, i * c.pas, 24)) continue;
      // Le carreau épouse la pente : plan passant par ses six points, refusé là où le sol s'en écarte de plus de 5 cm.
      const ux = -ez, uz = ex, demi = CARREAU * .45, L = LARGEUR_TAPIS, H = (x, t) => sol(dx + ex * x + ux * t, dz + ez * x + uz * t);
      const h = [H(0, -demi), H(0, 0), H(0, demi), H(L, -demi), H(L, 0), H(L, demi)];
      const px = (h[3] + h[4] + h[5] - h[0] - h[1] - h[2]) / (3 * L), pz = (h[2] + h[5] - h[0] - h[3]) / (4 * demi);
      const y = h.reduce((q, v) => q + v, 0) / 6 - px * L / 2;
      if (!Number.isFinite(y) || h.some((v, n) => Math.abs(v - y - px * (n > 2 ? L : 0) - pz * (n % 3 - 1) * demi) > .05)) continue;
      const nx = Math.hypot(1, px), X = [ex / nx, px / nx, ez / nx], nz = Math.hypot(1, pz), Z0 = [ux / nz, pz / nz, uz / nz];
      const pv = X[0] * Z0[0] + X[1] * Z0[1] + X[2] * Z0[2], Zb = Z0.map((v, n) => v - X[n] * pv), nb = Math.hypot(...Zb), Z = Zb.map(v => v / nb);
      const Yz = Z[0] * X[1] - Z[1] * X[0], r = [Math.atan2(Yz, Z[2]), Math.asin(Math.max(-1, Math.min(1, -X[2]))), Math.atan2(X[1], X[0])];
      const cle = Math.floor(dx / 40) + ',' + Math.floor(dz / 40);
      let l = lots.get(cle);
      if (!l) lots.set(cle, l = { objets: [], loin: [], centre: [0, 0, 0], rayon: 0, portee: 78, bascule: 26, ombre: false, places: [] });
      l.places.push({ p: [dx, y + .012, dz], r, v: (k * 7 + (cote > 0 ? 1 : 0)) % GRAINES.length }); poses++;
    }
    for (const l of lots.values()) {
      for (const q of l.places) for (let k = 0; k < 3; k++) l.centre[k] += q.p[k] / l.places.length;
      for (const q of l.places) {
        l.rayon = Math.max(l.rayon, Math.hypot(q.p[0] - l.centre[0], q.p[2] - l.centre[2]) + CARREAU);
        [0, 1].forEach(niveau => { for (const f of formes.get('sousbois' + q.v + niveau) || []) {
          (niveau ? l.loin : l.objets).push({ shape: f.shape, p: q.p, r: q.r, s: [1, 1, 1], color: f.couleur, mat: f.mat });
        } });
      }
      delete l.places;
    }
    construire.sousBois = poses;
    return [...lots.values()];
  }
  // Feuilles collées à l'enrobé mouillé, de plus en plus serrées vers la rive : le carreau livré est déjà réparti ainsi.
  const ECHELLE_TOMBEES = 1.6, PAS_TOMBEES = 6.4;
  function feuillesTombees(c) {
    const lots = new Map(), total = Math.floor(c.n * c.pas / PAS_TOMBEES), w = c.largeur / 2;
    const tirer = (i, k) => { const n = Math.sin((i + 1) * 91.7 + k * 247.3 + (c.graine % 997)) * 43758.5453; return n - Math.floor(n); };
    for (let j = 0; j < total; j++) for (const cote of [-1, 1]) {
      const n = j * 2 + (cote > 0 ? 1 : 0), s = (j + .5) * PAS_TOMBEES;
      if (tirer(n, 1) < .22 || B.circuit.dansCouvert?.(c, s, 12)) continue;
      const q = B.circuit.repere(c, s), X = q.r.map(v => v * cote), Y = q.n;
      const Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]];
      const p = B.circuit.point(c, s, cote * (w - 2 * ECHELLE_TOMBEES + .25 - 1.1 * tirer(n, 2)), .006);
      const r = [Math.atan2(Y[2], Z[2]), Math.asin(Math.max(-1, Math.min(1, -X[2]))), Math.atan2(X[1], X[0])];
      const cle = Math.floor(p[0] / 40) + ',' + Math.floor(p[2] / 40);
      let l = lots.get(cle);
      if (!l) lots.set(cle, l = { objets: [], loin: [], centre: [0, 0, 0], rayon: 0, portee: 72, bascule: 72, ombre: false, detailProcheSeul: true, places: [] });
      l.places.push({ p, r, v: Math.floor(tirer(n, 3) * GRAINES.length) });
    }
    for (const l of lots.values()) {
      for (const q of l.places) for (let k = 0; k < 3; k++) l.centre[k] += q.p[k] / l.places.length;
      for (const q of l.places) {
        l.rayon = Math.max(l.rayon, Math.hypot(q.p[0] - l.centre[0], q.p[2] - l.centre[2]) + 5);
        for (const f of formes.get('tombees' + q.v) || []) l.objets.push({ shape: f.shape, p: q.p, r: q.r, s: [ECHELLE_TOMBEES, ECHELLE_TOMBEES, ECHELLE_TOMBEES], color: [f.couleur[0] * 1.93, f.couleur[1] * 1.41, f.couleur[2] * .94], mat: 7 });
      }
      delete l.places;
    }
    return [...lots.values()];
  }
  // Emprises à 1 m près : la grille de 16 m des bosquets fermait toute la bande qui longe la glissière.
  const PAS_CASE = 1, MATIERES = new Set([9, 12, 13, 22, 23]);
  function emprises(lots, terrain) {
    const cases = new Set(), cle = (i, j) => (i + 1048576) * 2097152 + j + 1048576;
    const masquer = (x0, z0, x1, z1) => {
      for (let i = Math.floor(x0 / PAS_CASE); i <= Math.floor(x1 / PAS_CASE); i++)
        for (let j = Math.floor(z0 / PAS_CASE); j <= Math.floor(z1 / PAS_CASE); j++) cases.add(cle(i, j));
    };
    // Axe local x d'un objet tourné de ry : (cos ry, -sin ry). Une case compte dès qu'elle touche le rectangle.
    const masquerOriente = (x, z, hx, hz, ry, ex, ez) => {
      const co = Math.cos(ry), si = Math.sin(ry), m = PAS_CASE / 2 * (Math.abs(co) + Math.abs(si));
      for (let i = Math.floor((x - ex) / PAS_CASE); i <= Math.floor((x + ex) / PAS_CASE); i++)
        for (let j = Math.floor((z - ez) / PAS_CASE); j <= Math.floor((z + ez) / PAS_CASE); j++) {
          const dx = (i + .5) * PAS_CASE - x, dz = (j + .5) * PAS_CASE - z;
          if (Math.abs(dx * co - dz * si) <= hx + m && Math.abs(dx * si + dz * co) <= hz + m) cases.add(cle(i, j));
        }
    };
    for (const l of lots) for (const o of l.objets) {
      if (o.trianglesMasque) {
        for (const t of o.trianglesMasque) masquer(Math.min(t[0][0], t[1][0], t[2][0]), Math.min(t[0][2], t[1][2], t[2][2]), Math.max(t[0][0], t[1][0], t[2][0]), Math.max(t[0][2], t[1][2], t[2][2]));
        continue;
      }
      if (o.partieArbre && o.collision !== 'tronc') continue;
      if (!o.collision && !o.solidePhysX && !o.masqueHerbier && !MATIERES.has(Math.floor(o.mat || 0))) continue;
      const s = o.s || [1, 1, 1], r = o.r || [0, 0, 0];
      // Deux demi-tours en x et z valent un lacet de π - y : les rails sont codés ainsi, et ne sont pas penchés.
      const retourne = Math.cos(r[0] || 0) < 0 && Math.cos(r[2] || 0) < 0, lacet = retourne ? Math.PI - (r[1] || 0) : r[1] || 0;
      const co = Math.abs(Math.cos(lacet)), si = Math.abs(Math.sin(lacet));
      const penche = Math.abs(Math.sin(r[0] || 0)) + Math.abs(Math.sin(r[2] || 0)) > .3 || Math.cos(r[0] || 0) * Math.cos(r[2] || 0) < 0, d = Math.hypot(s[0], s[1], s[2]) / 2;
      const ex = penche ? d : (s[0] * co + s[2] * si) / 2, ez = penche ? d : (s[0] * si + s[2] * co) / 2;
      // Un objet long en biais n'occupe que son rectangle tourné, pas la boîte droite qui l'entoure.
      if (!penche && Math.min(s[0], s[2]) < 4 && Math.max(s[0], s[2]) > 5) masquerOriente(o.p[0], o.p[2], s[0] / 2, s[2] / 2, lacet, ex, ez);
      else masquer(o.p[0] - ex, o.p[2] - ez, o.p[0] + ex, o.p[2] + ez);
    }
    for (const n of terrain.liste) {
      if (n.surfaceType !== 'eau' || (Number.isFinite(terrain.niveauEau) && n !== terrain.lagon?.eau)) continue;
      const V = n.sommets, I = n.indices;
      for (let k = 0; k < I.length; k += 3) {
        const a = I[k] * 13, b = I[k + 1] * 13, d = I[k + 2] * 13;
        masquer(Math.min(V[a], V[b], V[d]), Math.min(V[a + 2], V[b + 2], V[d + 2]), Math.max(V[a], V[b], V[d]), Math.max(V[a + 2], V[b + 2], V[d + 2]));
      }
    }
    return (x, z, r) => {
      for (let i = Math.floor((x - r) / PAS_CASE); i <= Math.floor((x + r) / PAS_CASE); i++)
        for (let j = Math.floor((z - r) / PAS_CASE); j <= Math.floor((z + r) / PAS_CASE); j++) if (cases.has(cle(i, j))) return true;
      return false;
    };
  }
  // Deux rangs de taillis derrière les limites, plus serrés au premier rang. Aucun solide : ils sont hors d'atteinte.
  function taillis(c, terrain, limites, interdits, saison, densite) {
    const lots = new Map(), pas = 3.4, total = Math.floor(c.n * c.pas / pas);
    const tirer = (i, k) => { const n = Math.sin((i + 1) * 127.1 + k * 311.7 + (c.graine % 997)) * 43758.5453; return n - Math.floor(n); };
    let nombre = 0;
    for (let j = 0; j < total; j++) for (const cote of [-1, 1]) for (const rang of [0, 1]) {
      const n = j * 4 + (cote > 0 ? 2 : 0) + rang;
      if (tirer(n, 1) > (rang ? .62 : .88) * densite) continue;
      const i = Math.min(c.n - 1, Math.floor((j + tirer(n, 2)) * pas / c.pas)), a = c.cap[i];
      const d = cote * ((cote < 0 ? limites.G : limites.D)[i] + (rang ? 8.5 + tirer(n, 3) * 6 : 3.4 + tirer(n, 3) * 3));
      const x = c.x[i] - Math.sin(a) * d, z = c.z[i] + Math.cos(a) * d, k = (rang ? .42 : .30) + tirer(n, 4) * .20;
      if (interdits(x, z, 1)) continue;
      const cle = Math.floor(x / 40) + ',' + Math.floor(z / 40), v = tirer(n, 5) < .5 ? 0 : 1, cap = tirer(n, 6) * Math.PI * 2, f = .34 + .30 * tirer(n, 7);
      const y = (terrain.solRendu || terrain.sol)(x, z) - .25;
      let l = lots.get(cle); if (!l) lots.set(cle, l = []);
      l.push({ x, y, z, k, v, cap, f }); nombre++;
    }
    const sortie = [];
    for (const g of lots.values()) {
      const lot = { objets: [], loin: [], centre: [0, 0, 0], rayon: 0, portee: 420, bascule: 60, ombre: false, arbres: true, hauteurArbres: 5, lodBlend: true, lodReferenceFov: 60, lodReferenceHeight: 1080, observe: { seuils: [72] } };
      for (const b of g) { lot.centre[0] += b.x / g.length; lot.centre[1] += (b.y + 2) / g.length; lot.centre[2] += b.z / g.length; }
      for (const b of g) {
        [0, 1].forEach(niveau => { for (const p of formes.get('taillis' + b.v + niveau) || []) {
          const color = saison && saison.id === 'automne' ? p.couleur.map(t => t * b.f) : B.saisons.teinte(saison, 'feuillage-caduque', [.10 * b.f, .19 * b.f, .05 * b.f], b.x, b.z);
          (niveau ? lot.loin : lot.objets).push({ shape: p.shape, p: [b.x, b.y, b.z], r: [0, b.cap, 0], s: [b.k * 1.25, b.k, b.k * 1.25], color, mat: p.mat, partieArbre: 'feuillage' });
        } });
        lot.rayon = Math.max(lot.rayon, Math.hypot(b.x - lot.centre[0], b.z - lot.centre[2]) + 5);
      }
      sortie.push(lot);
    }
    construire.taillis = nombre;
    return sortie;
  }
  // Le port varie par bouquet et par arbre. La graine de plantation suffit, sans
  // consommer de tirage dans la construction du circuit ni déplacer les racines.
  function port(a, k) {
    const g = a.graine >>> 0, u = (g & 255) / 255, v = (g >>> 16 & 255) / 255, w = (g >>> 24) / 255;
    const groupe = Math.sin(.093 * a.x + .042 * a.z) * Math.cos(.051 * a.z - .029 * a.x);
    // Un ancien sujet étalé peut toucher son voisin sans que les deux
    // troncs soient plus proches. La strate basse rompt la ligne des fourches.
    const bas = v < .27, h = k * ((bas ? .51 : .80) + .32 * w + .095 * groupe);
    const houppier = a.rang < 2 ? 1.10 + .09 * groupe : 1;
    const large = k * (.92 + .38 * u + (bas ? .09 : 0)) * houppier;
    const s = [large, h, k * (.86 + .38 * v) * houppier];
    const r = [(u - .5) * .225, a.cap, (v - .5) * .265];
    const ton = (.69 + .35 * ((g >>> 8 & 255) / 255)) * (.96 + .14 * groupe);
    const cuivre = .52 * groupe + .48 * (w * 2 - 1);
    // Par plaques, quelques arbres sont encore verts. Le mélange est tiré
    // une fois par sujet et reste identique lors des changements de niveau.
    const vert = Math.max(0, Math.min(1, .32 - .63 * groupe + (u - .5) * 1.16));
    return { s, r, ton, cuivre, vert };
  }
  // Rend des lots prêts pour decor.lots ; vide hors des thèmes boisés ou sans les modules de la maquette.
  function construire(c, terrain, lots, interroger, limites, saison, qualite) {
    const L = B.poste && B.poste.lisiere, theme = THEMES[c.theme];
    if (!L || !theme || !theme[saison ? saison.id : 'ete'] || !limites || !(DENSITES[qualite] > 0) || !preparer()) return [];
    const points = [], saut = Math.max(1, Math.round(2 / c.pas));
    for (let i = 0; i < c.n; i += saut) points.push([c.x[i], c.y[i], c.z[i]]);
    const occupe = emprises(lots, terrain), q = {}, refus = construire.refus = { emprise: 0, eau: 0, limite: 0 };
    const interdits = (x, z, r) => {
      if (occupe(x, z, Math.min(r || 1.6, 1.6))) { refus.emprise++; return true; }
      if (Number.isFinite(terrain.niveauEau) && terrain.sol(x, z) < terrain.niveauEau + 1) { refus.eau++; return true; }
      const p = interroger.dansRayon(x, z, 70, q);
      if (p.i < 0) return false;
      // Derrière le mur ou la glissière, sur le bras de piste le plus proche comme sur celui d'en face.
      const a = c.cap[p.i], d = -(x - c.x[p.i]) * Math.sin(a) + (z - c.z[p.i]) * Math.cos(a);
      const trop = Math.abs(d) < (d < 0 ? limites.G : limites.D)[p.i] + MARGE || !!B.circuit.dansCouvert?.(c, p.i * c.pas, 24);
      if (trop) refus.limite++;
      return trop;
    };
    const options = { points, largeur: c.largeur, ferme: !c.ouvert, graine: c.graine, densite: DENSITES[qualite] * theme[saison ? saison.id : 'ete'], interdits, sol: terrain.solRendu || terrain.sol };
    const arbres = L.planter({ ...options, trouees: c.theme !== 'foret' });
    // Rideau du fond : une seconde plantation, plus loin, ferme le ciel bas derrière la lisière en forêt (maquette 05).
    if (c.theme === 'foret' && DENSITES[qualite] >= 1) {
      const pris = new Set(), cle = (x, z) => Math.round(x / 5) + ',' + Math.round(z / 5);
      for (const a of arbres) for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) pris.add(cle(a.x + i * 5, a.z + j * 5));
      for (const a of L.planter({ ...options, trouees: false, densite: 1.5, graine: (c.graine | 0) + 977, bords: [12, 19, 29, 43, 62], interdits: (x, z, r) => pris.has(cle(x, z)) || interdits(x, z, r) })) arbres.push({ ...a, rang: Math.min(3, a.rang + 1), fond: true });
    }
    const cases = new Map();
    for (const a of arbres) {
      if (ECLAIRCIE[qualite] && (a.graine >>> 0) % ECLAIRCIE[qualite] === 0) continue;
      const cle = Math.floor(a.x / 40) + ',' + Math.floor(a.z / 40);
      let l = cases.get(cle);
      if (!l) cases.set(cle, l = []);
      l.push(a);
    }
    const sortie = [];
    for (const groupe of cases.values()) {
      const lot = { objets: [], loin: [], centre: [0, 0, 0], rayon: 0, portee: 900, bascule: 44, arbres: true, hauteurArbres: 16, lodBlend: true, lodReferenceFov: 60, lodReferenceHeight: 1080, observe: { seuils: OBSERVATION, niveaux: [] } }, fond = [];
      for (const a of groupe) { lot.centre[0] += a.x / groupe.length; lot.centre[1] += (a.y + 8) / groupe.length; lot.centre[2] += a.z / groupe.length; }
      for (const a of groupe) {
        const v = (a.graine >>> 0) % GRAINES.length, k = a.echelle * GRANDEUR[a.rang];
        const { s, r, ton, cuivre, vert } = port(a, k);
        [1, 2, 3].forEach(niveau => {
          for (const f of formes.get(a.essence + v + niveau) || []) {
            let color;
            if (f.bois) color = f.couleur.map(t => t * (.30 + .76 * ton));
            else if (saison && saison.id !== 'automne') color = B.saisons.teinte(saison, 'feuillage-caduque', [.10 * ton, .19 * ton, .05 * ton], a.x, a.z);
            else color = [f.couleur[0] * ton * (.93 + .22 * cuivre) * (1 - .78 * vert),
              f.couleur[1] * ton * (1.04 - .23 * cuivre) * (1 - .21 * vert), f.couleur[2] * ton * (.89 + .14 * vert)];
            (niveau === 1 ? lot.objets : niveau === 2 ? lot.loin : fond).push({ shape: f.shape, p: [a.x, a.y - .12, a.z], r: r.slice(), s: s.slice(), color, mat: f.mat, partieArbre: f.bois ? 'bois' : 'feuillage', boisArbre: f.bois });
          }
        });
        // Tenir compte du dénivelé et du déport de la cime des sujets penchés.
        const sommet = 16 * s[1], pied = a.y - .12 - lot.centre[1];
        const bord = Math.hypot(a.x - lot.centre[0], a.z - lot.centre[2]) + RAYON * Math.max(s[0], s[2]) + sommet * Math.hypot(r[0], r[2]);
        lot.rayon = Math.max(lot.rayon, Math.hypot(bord, Math.max(Math.abs(pied - 1), Math.abs(pied + sommet))));
      }
      lot.observe.niveaux.push(lot.loin, fond); sortie.push(lot);
    }
    if (B.poste.feuillage && DENSITES[qualite] >= .55) sortie.push(...taillis(c, terrain, limites, interdits, saison, DENSITES[qualite]));
    if (B.poste.sousbois && DENSITES[qualite] >= .55 && saison && saison.id === 'automne') sortie.push(...sousBois(c, terrain, limites, occupe, saison));
    if (B.poste.feuilles && DENSITES[qualite] >= .55 && saison && saison.id === 'automne') sortie.push(...feuillesTombees(c));
    construire.dernier = { arbres: arbres.length, lots: sortie.length };
    return sortie;
  }
  // Le moteur fige la liste des formes à son ouverture, et le décor peut naître ailleurs : enregistrer au chargement.
  preparer();
  // Pièces d'un arbre pour une scène posée à la main (accueil) ; niveau 0 : le plus détaillé, une seule graine.
  const pieces = (essence, variante, niveau) => preparer() ? formes.get(essence + (niveau ? variante % GRAINES.length : 0) + niveau) || null : null;
  B.lisiereRoute = { construire, preparer, pieces };
})(globalThis.BITUME = globalThis.BITUME || {});
