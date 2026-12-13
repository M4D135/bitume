/* BITUME — décor privé de présentation FerroView. Aucun objet de course.
   Les arbres reprennent les formes de botanique déjà enregistrées. Les seuls
   maillages nouveaux sont le ruban routier, ses bords, sa glissière et un limbe
   tombé issu du feuillu. Rien n'est maillé au chargement de ce module. */
(function (B) {
  'use strict';
  const PREFIXE = 'ferroview-decor-';
  const SEGMENTS = 160, DEBUT = -110, PAS = 1.25, DEMI_ROUTE = 5.3;
  const BUDGET = Object.freeze({
    arbres: 112, prochesHigh: 12, prochesMedium: 8, feuillusLointains: 84, coniferesLointains: 8,
    objetsArbres: 244, trianglesArbres: 384596, sectionsRoute: SEGMENTS,
    poteaux: 82, feuillesSol: 64, formesPrivees: 6, objets: 396,
    trianglesDecor: 9508, trianglesTotal: 394104
  });
  let registres = null, maillages = null;

  function hasard(graine) {
    let n = graine >>> 0;
    return () => {
      n = (n + 0x6D2B79F5) >>> 0;
      let t = Math.imul(n ^ n >>> 15, 1 | n);
      t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const unite = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const moins = (a, b) => a.map((v, k) => v - b[k]);
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // Rayon minimal > 9 m : même la glissière intérieure à 7,15 m garde un
  // ruban régulier. La voiture demeure sur le tronçon tangent en x = 0.
  function axe(x) {
    return x < 0 ? -50 * (1 - Math.exp(-((x / 31) ** 2))) : 9 * (Math.sin(x * .025) - x * .025);
  }
  function section(x) {
    const pente = x < 0 ? -100 * x / (31 * 31) * Math.exp(-((x / 31) ** 2)) : .225 * (Math.cos(x * .025) - 1);
    const l = Math.hypot(1, pente);
    return { x, z: axe(x), nx: -pente / l, nz: 1 / l };
  }
  const point = (s, distance, y) => [s.x + s.nx * distance, y, s.z + s.nz * distance];

  function triangle(liste, a, b, c, dos = false, normale) {
    const n = normale || unite(croix(moins(b, a), moins(c, a)));
    if (produit(croix(moins(b, a), moins(c, a)), n) < 0) { const t = b; b = c; c = t; }
    liste.push([a, b, c, n, n, n]);
    if (dos) { const inverse = n.map(v => -v); liste.push([a, c, b, inverse, inverse, inverse]); }
  }
  function quad(liste, a, b, c, d, dos = false, normale) {
    triangle(liste, a, b, c, dos, normale);
    triangle(liste, a, c, d, dos, normale);
  }
  function normaliser(faces) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const t of faces) for (const p of t.slice(0, 3)) for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]);
    }
    const p = min.map((v, k) => (v + max[k]) / 2), s = min.map((v, k) => Math.max(.001, max[k] - v));
    // Le catalogue FERRO attend le cube unité. La pose rétablit ensuite les
    // mètres ; les normales locales compensent son échelle non uniforme.
    return { p, s, faces: faces.map(t => t.map((v, j) => j < 3
      ? v.map((x, k) => Math.max(-.5, Math.min(.5, (x - p[k]) / s[k]))) : unite(v.map((x, k) => x * s[k])))) };
  }
  function limbeTombe() {
    // Huit triangles (recto/verso) du premier vrai limbe ovale, remis à plat
    // dans son propre repère. Aucun grand bouquet de feuillage écrasé au sol.
    const source = B.botanique.forme('feuillu', false, 'medium', 'feuillage', 0).slice(0, 8);
    const origine = source[0][0], avant = unite(moins(source[0][2], origine));
    const haut = unite(source[0][3]), cote = unite(croix(avant, haut));
    const repere = p => [produit(p, avant), produit(p, haut), produit(p, cote)];
    const positions = source.map(t => t.slice(0, 3).map(p => repere(moins(p, origine))));
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const t of positions) for (const p of t) for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]);
    }
    const taille = Math.max(max[0] - min[0], max[2] - min[2]);
    return positions.map((t, i) => t.map(p => [
      (p[0] - (min[0] + max[0]) / 2) / taille,
      (p[1] - min[1]) / taille,
      (p[2] - (min[2] + max[2]) / 2) / taille
    ]).concat(source[i].slice(3, 6).map(n => unite(repere(n)))));
  }
  function construireMaillages() {
    const route = [], accotement = [], rouge = [], clair = [], glissiere = [];
    const sections = Array.from({ length: SEGMENTS + 1 }, (_, i) => section(DEBUT + i * PAS));
    const profilBord = [[DEMI_ROUTE, .001], [5.39, .041], [5.80, .041], [5.91, -.045]];
    // Profil réel de tôle ondulée : ses quatre pans accrochent le soleil sans
    // emission. Deux faces, car les deux côtés du virage se voient à l'écran.
    const profilRail = [[0, .44], [-.055, .50], [.045, .575], [-.055, .65], [0, .72]];
    for (let i = 0; i < SEGMENTS; i++) {
      const a = sections[i], b = sections[i + 1];
      quad(route, point(a, -DEMI_ROUTE, 0), point(a, DEMI_ROUTE, 0),
        point(b, DEMI_ROUTE, 0), point(b, -DEMI_ROUTE, 0), false, [0, 1, 0]);
      for (const signe of [-1, 1]) {
        quad(accotement, point(a, signe * 5.91, -.045), point(a, signe * 9.4, -.07),
          point(b, signe * 9.4, -.07), point(b, signe * 5.91, -.045), false, [0, 1, 0]);
        const bord = i % 2 ? rouge : clair;
        for (let j = 0; j < profilBord.length - 1; j++) {
          const [d0, h0] = profilBord[j], [d1, h1] = profilBord[j + 1];
          const p0 = point(a, signe * d0, h0), p1 = point(a, signe * d1, h1);
          const p2 = point(b, signe * d1, h1), p3 = point(b, signe * d0, h0);
          let n = unite(croix(moins(p1, p0), moins(p3, p0)));
          if (n[1] < 0) n = n.map(v => -v);
          quad(bord, p0, p1, p2, p3, false, n);
        }
        for (let j = 0; j < profilRail.length - 1; j++) {
          const [d0, h0] = profilRail[j], [d1, h1] = profilRail[j + 1];
          quad(glissiere, point(a, signe * (7.15 + d0), h0), point(a, signe * (7.15 + d1), h1),
            point(b, signe * (7.15 + d1), h1), point(b, signe * (7.15 + d0), h0), true);
        }
      }
    }
    return Object.fromEntries(Object.entries({ route, accotement, rouge, clair, glissiere, feuille: limbeTombe() })
      .map(([nom, faces]) => [nom, normaliser(faces)]));
  }
  function enregistrer(renderer) {
    if (!renderer || typeof renderer.forme !== 'function') throw new TypeError('Registre FERRO absent');
    if (registres?.has(renderer)) return false;
    if (!B.botanique?.forme) throw new TypeError('Botanique absente du décor FerroView');
    if (!maillages) maillages = construireMaillages();
    for (const [nom, forme] of Object.entries(maillages)) renderer.forme(PREFIXE + nom, forme.faces);
    if (!registres) registres = new WeakSet();
    registres.add(renderer);
    return true;
  }

  function construire() {
    if (!B.botanique?.modeles) throw new TypeError('Botanique absente du décor FerroView');
    if (!maillages) throw new TypeError('Enregistrer le décor FerroView avant de construire ses instances');
    const objets = [], r = hasard(0xFE22013);
    const objet = (shape, p, s, color, mat = 18, rotation = [0, 0, 0]) => {
      const o = { shape, p, s, r: rotation, color, mat, outdoor: true, surface: 'object' };
      objets.push(o); return o;
    };
    const nappe = (nom, couleur, mat) => objet(PREFIXE + nom, maillages[nom].p.slice(), maillages[nom].s.slice(), couleur, mat);
    objet('box', [-18, -.23, -38], [290, .30, 290], [.042, .050, .030], 25);
    nappe('route', [.064, .071, .082], 21);
    nappe('accotement', [.047, .057, .028], 25);
    nappe('rouge', [.38, .065, .038], 22);
    nappe('clair', [.49, .49, .445], 22);
    nappe('glissiere', [.27, .285, .29], 0);
    for (let i = 0; i <= SEGMENTS; i += 4) {
      const s = section(DEBUT + i * PAS), cap = Math.atan2(-s.nx, s.nz);
      for (const signe of [-1, 1]) objet('box', point(s, signe * 7.19, .29), [.09, .76, .12], [.18, .19, .19], 0, [0, -cap, 0]);
    }

    // Plantations réparties dans le champ commun des caméras. Le premier
    // rideau porte des limbes individuels ; aucun LOD automatique n'ajoute
    // les 92 modèles proches du fond. Les houppiers étroits se chevauchent.
    const avant = [-.920, -.392], droite = [.392, -.920];
    function planter(distance, lateral, hauteur, diametre, qualite, loin, essence, index, ombre) {
      let x = 6 + avant[0] * distance + droite[0] * lateral;
      let z = 4 + avant[1] * distance + droite[1] * lateral;
      let plusProche = null, ecart = Infinity;
      for (let j = 0; j <= SEGMENTS; j++) {
        const s = section(DEBUT + j * PAS), d = Math.hypot(x - s.x, z - s.z);
        if (d < ecart) { ecart = d; plusProche = s; }
      }
      const marge = 8.6 + diametre * .14;
      if (ecart < marge) {
        const signe = (x - plusProche.x) * plusProche.nx + (z - plusProche.z) * plusProche.nz < 0 ? -1 : 1;
        x = plusProche.x + plusProche.nx * marge * signe;
        z = plusProche.z + plusProche.nz * marge * signe;
      }
      const nuance = .86 + .24 * r(), conifere = essence === 'conifere';
      const couleur = (conifere ? [.060, .105, .055] : [.092, .127, .043]).map(v => v * nuance);
      const pose = { p: [x, hauteur / 2 - .075, z], s: [diametre, hauteur, diametre * (.86 + .12 * r())],
        r: [(r() - .5) * .035, r() * Math.PI * 2, (r() - .5) * .025], outdoor: true, surface: 'object' };
      const m = B.botanique.modeles(essence, qualite, pose, {
        variante: index % 3, couleur, ecorce: [.100 * nuance, .084 * nuance, .060 * nuance]
      });
      for (const o of m[loin ? 'loin' : 'proche']) {
        if (o.mat === 27 && !conifere) o.ombreFerroview = ombre;
        objets.push(o);
      }
    }
    const anglesProches = [-.64, -.50, -.36, -.22, -.10, .02, .15, .28, .59, .69, .79, .91];
    for (let i = 0; i < 12; i++) {
      const d = 29 + r() * 12;
      planter(d, d * anglesProches[i], 11.5 + r() * 4.5, 5.0 + r() * 1.6, 'high', false, 'feuillu', i, .48);
    }
    const anglesMoyens = [-.60, -.43, -.27, -.12, .03, .17, .30, .76];
    for (let i = 0; i < 8; i++) {
      const d = 43 + r() * 14;
      planter(d, d * anglesMoyens[i], 14.5 + r() * 4.5, 5.6 + r() * 1.6, 'medium', false, 'feuillu', i + 12, .40);
    }
    for (let i = 0; i < 84; i++) {
      const rangee = i < 44 ? 0 : 1, j = rangee ? i - 44 : i, nombre = rangee ? 40 : 44;
      const d = (rangee ? 89 : 58) + r() * (rangee ? 38 : 20);
      // Ouverture réservée au soleil dans le haut droit. Les quelques arbres
      // qui l'encadrent poussent sur son bord, pas au milieu de la trouée.
      const angle = j % 7 === 0 ? .73 + r() * .30 : -.91 + ((j * .61803398875) % 1) * 1.25;
      planter(d, d * angle, (rangee ? 15 : 13.5) + r() * 6.0,
        5.2 + r() * 2.0, 'high', true, 'feuillu', i + 20, rangee ? .32 : .36);
    }
    // Une ligne basse et distante ferme le sol de la trouée tout en laissant
    // le disque solaire visible au-dessus ; elle reste dans les 112 sujets.
    for (let i = 0; i < 8; i++) {
      const d = 145 + r() * 18, angle = .36 + i * .043;
      planter(d, d * angle, 4.5 + r() * 2.0, 2.5 + r() * .75, 'high', true, 'conifere', i + 104, 1);
    }
    for (let i = 0; i < BUDGET.feuillesSol; i++) {
      const s = section(-35 + r() * 51), signe = i % 2 ? -1 : 1;
      const distance = signe * (i < 44 ? 4.35 + r() * .85 : .45 + r() * 4.0);
      const taille = .10 + r() * .12, p = point(s, distance, .004);
      const f = .62 + r() * .40, angle = r() * Math.PI * 2, forme = maillages.feuille;
      const c = Math.cos(angle), si = Math.sin(angle), centre = forme.p.map(v => v * taille);
      const position = [p[0] + centre[0] * c + centre[2] * si, p[1] + centre[1], p[2] - centre[0] * si + centre[2] * c];
      objet(PREFIXE + 'feuille', position, forme.s.map(v => v * taille), [.29 * f, .13 * f, .026 * f], 27, [0, angle, 0]);
    }
    return objets;
  }

  // À appliquer après saisons.teinte, uniquement sur les objets de ce décor.
  // Le pigment d'automne commun remplace jusqu'à 96 % de la couleur initiale :
  // cette modulation garde les couches de canopée sombres malgré ce remplacement.
  function teinte(objet, couleur, saison) {
    const facteur = saison === 'automne' && objet.ombreFerroview ? objet.ombreFerroview : 1;
    return couleur.map(v => v * facteur);
  }
  // Proposition pure pour l'intégrateur : elle ne change jamais l'atmosphère
  // de la course, la pluie, le mouillé ou les conditions choisies par le joueur.
  function ambiance(moment = 'jour') {
    const soir = moment === 'crepuscule';
    return {
      sunDirection: soir ? [-.73, .045, -.68] : [-.78, .245, -.576],
      sunColor: soir ? [2.65, 1.12, .36] : [2.55, 1.64, .79],
      ambient: soir ? [.115, .135, .15] : [.15, .17, .18],
      skyTop: soir ? [.10, .13, .18] : [.085, .13, .17],
      skyBottom: soir ? [.72, .35, .15] : [.60, .46, .30],
      fog: soir ? [.23, .205, .18] : [.19, .215, .22],
      fogDensity: soir ? .0032 : .0025, wind: 0,
      outdoorZones: [{ x: 0, z: -30, w: 340, d: 340 }]
    };
  }
  B.ferroviewDecor = { construire, enregistrer, teinte, ambiance, BUDGET };
})(globalThis.BITUME = globalThis.BITUME || {});
