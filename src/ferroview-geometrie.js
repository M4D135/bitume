/* BITUME — géométrie procédurale de l'essai FerroView. Aucun enregistrement au chargement. */
(function (B) {
  'use strict';
  const PANNEAUX = 80, CONTOUR = 96, SEGMENTS_TRACE = 192;
  const ILE_SEGMENTS = 64, ILE_ANNEAUX = 18, ILE_ARBRES = 96;
  const PARTIES_TRACE = Object.freeze(['route', 'bordures', 'socle', 'terrain', 'roches', 'base', 'liseres']);
  const PREFIXE = 'bitume-ferroview-';
  const registres = new WeakSet();
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function face(a, b, c) {
    const n = croix(b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k]));
    const h = Math.hypot(...n) || 1, normale = n.map(v => v / h);
    return [a, b, c, normale, normale, normale];
  }
  function aire(points) {
    let a = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i], q = points[(i + 1) % points.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a / 2;
  }
  function echantillonnerContour(points, nombre = CONTOUR) {
    if (!Array.isArray(points) || points.length < 3 || points.some(p => !p || !Number.isFinite(p[0]) || !Number.isFinite(p[1])))
      throw new TypeError('Contour FerroView incomplet ou non fini');
    const cumul = [0];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      cumul.push(cumul[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    const longueur = cumul[cumul.length - 1];
    if (!(longueur > 1e-8) || Math.abs(aire(points)) < 1e-8) throw new RangeError('Contour FerroView sans surface');
    const sortie = [];
    let j = 0;
    for (let i = 0; i < nombre; i++) {
      const d = i * longueur / nombre;
      while (j < points.length - 1 && cumul[j + 1] <= d) j++;
      const a = points[j], b = points[(j + 1) % points.length], t = (d - cumul[j]) / (cumul[j + 1] - cumul[j] || 1);
      sortie.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    if (aire(sortie) < 0) sortie.reverse();
    return sortie;
  }
  function contourArrondi(largeur, hauteur, rayon) {
    const r = borne(rayon, .01, Math.min(largeur, hauteur) / 2), points = [];
    for (const [cx, cy, debut] of [[largeur - r, r, -Math.PI / 2], [largeur - r, hauteur - r, 0], [r, hauteur - r, Math.PI / 2], [r, r, Math.PI]]) {
      for (let i = 0; i < 8; i++) {
        const a = debut + i * Math.PI / 14;
        points.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
    }
    return points;
  }
  function trianguler(points) {
    const restants = points.map((_, i) => i), triangles = [];
    const cote = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    while (restants.length > 3) {
      let choix = null, longueur = Infinity;
      for (let i = 0; i < restants.length; i++) {
        const a = restants[(i + restants.length - 1) % restants.length], b = restants[i], c = restants[(i + 1) % restants.length];
        if (cote(points[a], points[b], points[c]) <= 1e-12) continue;
        const occupe = restants.some(j => j !== a && j !== b && j !== c &&
          cote(points[a], points[b], points[j]) >= -1e-12 && cote(points[b], points[c], points[j]) >= -1e-12 && cote(points[c], points[a], points[j]) >= -1e-12);
        if (occupe) continue;
        const d = (points[a][0] - points[c][0]) ** 2 + (points[a][1] - points[c][1]) ** 2;
        if (d < longueur) { choix = { i, triangle: [a, b, c] }; longueur = d; }
      }
      // Les contours de l'UI sont simples ; un contour croisé n'est jamais envoyé au GPU.
      if (!choix) throw new RangeError('Contour FerroView croisé ou dégénéré');
      triangles.push(choix.triangle); restants.splice(choix.i, 1);
    }
    triangles.push(restants.slice());
    return triangles;
  }
  function ruban(options = {}) {
    const largeur = Number(options.width || options.largeur || 300), hauteur = Number(options.height || options.hauteur || 80);
    if (!(largeur > 0 && hauteur > 0 && Number.isFinite(largeur + hauteur))) throw new RangeError('Dimensions FerroView invalides');
    const source = options.points || contourArrondi(largeur, hauteur, Number(options.radius) || Math.min(18, hauteur * .24));
    const contour = echantillonnerContour(source).map(p => [borne(p[0] / largeur - .5, -.5, .5), borne(.5 - p[1] / hauteur, -.5, .5)]);
    if (aire(contour) < 0) contour.reverse();
    const profondeur = borne(Number(options.depth) || 12, 3, 28);
    const biseau = Math.min(Number(options.bevel) || profondeur * .18, 6, largeur * .09, hauteur * .09);
    const tranche = Math.min(profondeur * .32, largeur * .09, hauteur * .09);
    const pixels = contour.map(([x, y]) => [x * largeur, y * hauteur]);
    const dedans = (p, polygone) => {
      let oui = false;
      for (let i = 0, j = polygone.length - 1; i < polygone.length; j = i++) {
        const a = polygone[j], b = polygone[i];
        if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) oui = !oui;
      }
      return oui;
    };
    const retrait = (distance, deplacement) => pixels.map((p, i) => {
      const a = pixels[(i + CONTOUR - 1) % CONTOUR], b = pixels[(i + 1) % CONTOUR];
      const l = Math.hypot(p[0] - a[0], p[1] - a[1]), r = Math.hypot(b[0] - p[0], b[1] - p[1]);
      const n = [-(p[1] - a[1]) / l, (p[0] - a[0]) / l], m = [-(b[1] - p[1]) / r, (b[0] - p[0]) / r];
      const cos = borne(n[0] * m[0] + n[1] * m[1], -.999, 1);
      const limite = .44 * Math.min(l, r) / Math.max(.001, Math.sqrt((1 - cos) / (1 + cos)));
      const reduction = Math.min(1, limite / (tranche + biseau)), d = distance * reduction / Math.max(.25, 1 + cos);
      return [p[0] + (n[0] + m[0]) * d - deplacement * reduction * .18, p[1] + (n[1] + m[1]) * d + deplacement * reduction * .65];
    });
    const inclus = (a, b) => a.every((p, i) => dedans(p, b) && dedans(p.map((v, k) => (v + a[(i + 1) % CONTOUR][k]) / 2), b));
    let facteur = 1, contourBord, contourFace, facesDevant;
    // Les cols concaves gardent une marge : réduire l'inset plutôt que croiser le contour du picking.
    for (let essai = 0; essai < 10; essai++, facteur /= 2) {
      contourBord = retrait(tranche * facteur, tranche * facteur);
      contourFace = retrait((tranche + biseau) * facteur, tranche * facteur);
      if (inclus(contourBord, pixels) && inclus(contourFace, contourBord)) {
        try { facesDevant = trianguler(contourFace); break; } catch (_) { /* Réessayer avec un retrait plus petit. */ }
      }
    }
    if (!facesDevant) throw new RangeError('Biseau FerroView croisé ou dégénéré');
    contourBord = contourBord.map(([x, y]) => [x / largeur, y / hauteur]);
    contourFace = contourFace.map(([x, y]) => [x / largeur, y / hauteur]);
    const projection = options.projection || {}, ratio = Number(projection.ratio) || 0, ox = Number(projection.x) || 0, oy = Number(projection.y) || 0;
    // Chaque sommet revient au même point écran malgré son relief. Le dos suit exactement le contour interactif.
    const position = (x, y, z) => [x - (x + ox) * ratio * z, y - (y + oy) * ratio * z, z];
    const bombement = (x, y) => .5 - .64 * (x * x + y * y);
    const sommet = ([x, y]) => {
      const z = bombement(x, y), dx = -1.28 * x, dy = -1.28 * y;
      const n = [-dx, -dy, 1 - ratio * z - ratio * ((x + ox) * dx + (y + oy) * dy)], h = Math.hypot(...n);
      return { xy: [x, y], p: position(x, y, z), n: n.map(v => v / h) };
    };
    const devant = contourFace.map(sommet), milieux = new Map();
    const milieu = (i, j) => {
      const cle = Math.min(i, j) + ':' + Math.max(i, j);
      if (!milieux.has(cle)) milieux.set(cle, sommet(devant[i].xy.map((v, k) => (v + devant[j].xy[k]) / 2)));
      return milieux.get(cle);
    };
    const bord = contourBord.map(([x, y]) => position(x, y, bombement(x, y) - .26));
    const dos = contour.map(([x, y]) => position(x, y, -.5));
    const triangles = [], faceDevant = (a, b, c) => {
      const t = face(a.p, b.p, c.p), echelle = [largeur, hauteur, profondeur];
      const n = t[3].map((v, k) => v / echelle[k]);
      const l = Math.hypot(...n), normales = [a.n, b.n, c.n];
      // Un triangle très étroit du coin peut dépasser la pente analytique ; sa vraie normale évite un retournement.
      if (normales.every(q => { const r = q.map((v, k) => v / echelle[k]); return produit(n, r) > .1 * l * Math.hypot(...r); }))
        t.splice(3, 3, ...normales);
      triangles.push(t);
    };
    // Une subdivision seulement : le milieu des grandes faces porte réellement le bombement.
    for (const [i, j, k] of facesDevant) {
      const a = devant[i], b = devant[j], c = devant[k], ab = milieu(i, j), bc = milieu(j, k), ca = milieu(k, i);
      faceDevant(a, ab, ca); faceDevant(ab, b, bc); faceDevant(ca, bc, c); faceDevant(ab, bc, ca);
    }
    for (const [a, b, c] of trianguler(contour)) triangles.push(face(dos[c], dos[b], dos[a]));
    for (let i = 0; i < CONTOUR; i++) {
      const j = (i + 1) % CONTOUR;
      const m = milieu(i, j).p;
      triangles.push(face(devant[i].p, bord[i], bord[j]), face(devant[i].p, bord[j], m), face(m, bord[j], devant[j].p),
        face(bord[i], dos[i], dos[j]), face(bord[i], dos[j], bord[j]));
    }
    const minimum = [Infinity, Infinity, Infinity], maximum = [-Infinity, -Infinity, -Infinity];
    for (const t of triangles) for (const p of t.slice(0, 3)) for (let k = 0; k < 3; k++) {
      minimum[k] = Math.min(minimum[k], p[k]); maximum[k] = Math.max(maximum[k], p[k]);
    }
    const centre = minimum.map((v, k) => (v + maximum[k]) / 2), taille = minimum.map((v, k) => maximum[k] - v), points = new Map(), normales = new Map();
    // Retour au cube FERRO ; les normales changent avec cette normalisation anisotrope.
    for (const t of triangles) for (let i = 0; i < 6; i++) {
      const cache = i < 3 ? points : normales;
      if (!cache.has(t[i])) {
        const q = t[i].map((v, k) => i < 3 ? (v - centre[k]) / taille[k] : v * taille[k]);
        cache.set(t[i], i < 3 ? q : q.map(v => v / Math.hypot(...q)));
      }
      t[i] = cache.get(t[i]);
    }
    triangles.cadre = { centre, taille, biseau: biseau * facteur, tranche: tranche * facteur };
    return triangles;
  }
  function aplatir(triangles) {
    const resultat = new Float32Array(triangles.length * 18);
    let k = 0;
    for (const t of triangles) for (let i = 0; i < 3; i++) {
      for (const v of t[i]) resultat[k++] = v;
      for (const v of t[i + 3]) resultat[k++] = v;
    }
    return resultat;
  }
  function axes(camera) {
    const y = camera.yaw || 0, p = camera.pitch || 0, r = camera.roll || 0;
    const cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p), cr = Math.cos(r), sr = Math.sin(r);
    const droite = [cy, 0, sy], haut = [-sy * sp, cp, cy * sp];
    return { right: droite.map((v, k) => v * cr + haut[k] * sr), up: haut.map((v, k) => v * cr - droite[k] * sr), forward: [sy * cp, sp, -cy * cp] };
  }
  function angles(m) {
    return [Math.atan2(m[1][2], m[2][2]), -Math.asin(borne(m[0][2], -1, 1)), Math.atan2(m[0][1], m[0][0])];
  }
  function cadre(rect, camera, vue, profondeur = 2) {
    const w = vue.width, h = vue.height;
    if (!(w > 0 && h > 0 && profondeur > 0 && Number.isFinite(w + h + profondeur))) throw new RangeError('Projection FerroView invalide');
    const a = axes(camera), unite = 2 * profondeur * Math.tan((camera.fov || 60) * Math.PI / 360) / h;
    const cx = rect.x + rect.width / 2 - (vue.x || 0) - w / 2, cy = h / 2 - (rect.y + rect.height / 2 - (vue.y || 0));
    const p = camera.pos.map((v, k) => v + a.forward[k] * profondeur + a.right[k] * cx * unite + a.up[k] * cy * unite);
    const matrice = [a.right, a.up, a.forward.map(v => -v)];
    return { p, s: [rect.width * unite, rect.height * unite, unite], r: angles(matrice), matrice, unite, profondeur };
  }
  function projeter(point, camera, vue) {
    const a = axes(camera), d = point.map((v, k) => v - camera.pos[k]), z = produit(d, a.forward);
    const f = vue.height / (2 * Math.tan((camera.fov || 60) * Math.PI / 360));
    return [(vue.x || 0) + vue.width / 2 + produit(d, a.right) * f / z, (vue.y || 0) + vue.height / 2 - produit(d, a.up) * f / z, z];
  }
  // Points exprimés dans le repère droit/haut/vers l'œil de la caméra. Les
  // inégalités de projection donnent le vrai cadrage en perspective, sans
  // réduire deux fois le volume à cause de sa profondeur.
  function cadreVolume(points, camera, vue, rect, profondeur = 6, marge = 12) {
    const axesCamera = axes(camera), focale = vue.height / (2 * Math.tan((camera.fov || 60) * Math.PI / 360));
    const cx = (vue.x || 0) + vue.width / 2, cy = (vue.y || 0) + vue.height / 2;
    const gauche = (rect.x + marge - cx) / focale, droite = (rect.x + rect.width - marge - cx) / focale;
    const bas = (cy - rect.y - rect.height + marge) / focale, haut = (cy - rect.y - marge) / focale;
    function intervalle(echelle) {
      let x0 = -Infinity, x1 = Infinity, y0 = -Infinity, y1 = Infinity;
      for (const p of points) {
        const d = profondeur - echelle * p[2];
        if (d < 2.05) return null; // Derrière les volumes des commandes.
        x0 = Math.max(x0, gauche * d - echelle * p[0]); x1 = Math.min(x1, droite * d - echelle * p[0]);
        y0 = Math.max(y0, bas * d - echelle * p[1]); y1 = Math.min(y1, haut * d - echelle * p[1]);
      }
      return x0 <= x1 && y0 <= y1 ? [(x0 + x1) / 2, (y0 + y1) / 2] : null;
    }
    let minimum = 0, maximum = profondeur * 8;
    for (let i = 0; i < 24; i++) { const m = (minimum + maximum) / 2; if (intervalle(m)) minimum = m; else maximum = m; }
    const [x, y] = intervalle(minimum);
    return { echelle: minimum, p: camera.pos.map((p, k) => p + axesCamera.forward[k] * profondeur + axesCamera.right[k] * x + axesCamera.up[k] * y) };
  }
  // Le même facteur métrique porte x, y et z. Le relief du tracé n'est ni inventé ni amplifié.
  // L'île est un socle de présentation interpolé à partir de ces altitudes : elle
  // n'est pas le terrain du monde, dont la construction appartient à decor.js.
  function traceCircuit(c) {
    if (!B.menuArcade?.preparerTrace) throw new Error('Préparation des circuits indisponible');
    const t = B.menuArcade.preparerTrace(c, SEGMENTS_TRACE);
    const facteur = .88 / Math.max(1, t.relief), centreY = t.relief / 2;
    const points = [], n = SEGMENTS_TRACE;
    for (let i = 0; i <= n; i++) {
      const u = i / n * (t.ouvert ? t.n - 1 : t.n), j = Math.min(t.n - 1, Math.floor(u));
      const suivant = t.ouvert ? Math.min(t.n - 1, j + 1) : (j + 1) % t.n, f = u - Math.floor(u);
      const point = [];
      for (let k = 0; k < 3; k++) {
        const v = i === n && !t.ouvert ? t.points[k] : t.points[j * 3 + k] + (t.points[suivant * 3 + k] - t.points[j * 3 + k]) * f;
        point.push((v - (k === 1 ? centreY : 0)) * facteur);
      }
      points.push(point);
    }
    const largeurMetrique = Number(c.largeur) || B.circuit?.LARGEUR || 11;
    const demiRouteReelle = largeurMetrique / t.diametre * facteur / 2;
    // Trait cartographique lisible dans une miniature. Seule sa largeur est
    // symbolique ; la ligne centrale et les altitudes XYZ gardent leur échelle.
    const demiRoute = borne(demiRouteReelle, .0145, .018);
    const demiSocle = Math.min(.04, demiRoute * 2.8), bordures = [], route = [], socle = [];
    const paires = [];
    for (let i = 0; i <= n; i++) {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(n, i + 1)];
      const longueur = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      const nx = -(b[2] - a[2]) / longueur, nz = (b[0] - a[0]) / longueur;
      const p = points[i];
      paires.push({ route: [-1, 1].map(s => [p[0] + nx * demiRoute * s, p[1] + .001, p[2] + nz * demiRoute * s]),
        haut: [-1, 1].map(s => [p[0] + nx * demiSocle * s, p[1], p[2] + nz * demiSocle * s]),
        bas: [-1, 1].map(s => [p[0] + nx * demiSocle * s, p[1] - .014, p[2] + nz * demiSocle * s]) });
    }
    const quad = (liste, a, b, c, d) => liste.push(face(a, b, c), face(a, c, d));
    for (let i = 0; i < n; i++) {
      const a = paires[i], b = paires[i + 1];
      quad(route, a.route[1], b.route[1], b.route[0], a.route[0]);
      quad(bordures, a.haut[1], b.haut[1], b.haut[0], a.haut[0]);
      quad(socle, a.bas[0], b.bas[0], b.haut[0], a.haut[0]);
      quad(socle, a.haut[1], b.haut[1], b.bas[1], a.bas[1]);
      quad(socle, a.bas[1], b.bas[1], b.bas[0], a.bas[0]);
    }
    const ile = ilePresentation(points, demiRoute, Number(c.graine) || 11, facteur / t.diametre);
    ile.cadrage.push(...paires.flatMap(p => [...p.route, ...p.haut, ...p.bas]));
    return { route, bordures, socle, points, source: t, facteur, demiRoute, demiRouteReelle,
      presentationRoute: { largeurMetrique, largeurCartographique: demiRoute * 2, facteurLargeur: demiRoute / demiRouteReelle, echelleCentreXYZ: 1 },
      ...ile };
  }
  function ilePresentation(points, demiRoute, graine, metresVersUnite) {
    const terrain = [], roches = [], base = [], liseres = [], sommets = [], faces = [], arbres = [];
    const quad = (liste, a, b, c, d) => liste.push(face(a, b, c), face(a, c, d));
    let etat = (graine ^ 0xF122A6) >>> 0;
    const hasard = () => { etat = etat + 0x6D2B79F5 >>> 0; let t = Math.imul(etat ^ etat >>> 15, 1 | etat); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const yMin = Math.min(...points.map(p => p[1])), yMax = Math.max(...points.map(p => p[1]));
    const yBase = Math.max(-.490, yMin - .052), yPied = yBase - .006;
    // Les arbres de la maquette sont des symboles botaniques agrandis ; cette
    // échelle de présentation est publiée séparément de celle du circuit.
    const facteurArbres = borne(.052 / (15 * metresVersUnite), 1, 50);
    function routeProche(x, z) {
      let distance2 = Infinity, y = 0;
      for (let i = 0; i < points.length - 1; i++) {
        const a = points[i], b = points[i + 1], dx = b[0] - a[0], dz = b[2] - a[2];
        const t = borne(((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        const d2 = (x - a[0] - t * dx) ** 2 + (z - a[2] - t * dz) ** 2;
        if (d2 < distance2) { distance2 = d2; y = a[1] + (b[1] - a[1]) * t; }
      }
      return { distance: Math.sqrt(distance2), y };
    }
    const rayons = Array.from({ length: ILE_SEGMENTS }, (_, i) => {
      const a = i * Math.PI * 2 / ILE_SEGMENTS, x = Math.cos(a), z = Math.sin(a);
      return Math.min(.486, Math.max(.045, ...points.map(p => p[0] * x + p[2] * z)) + .028);
    });
    function hauteur(x, z) {
      const proche = routeProche(x, z);
      let poids = 0, h = 0;
      for (let i = 0; i < points.length - 1; i += 3) {
        const p = points[i], w = 1 / ((x - p[0]) ** 2 + (z - p[2]) ** 2 + .003);
        h += p[1] * w; poids += w;
      }
      const melange = borne((proche.distance - demiRoute - .004) / .08, 0, 1);
      const bruit = Math.sin(x * 41 + graine * .001) * Math.cos(z * 37 - .6) * .003 + Math.sin(x * 93 + z * 73) * .0016;
      return borne(proche.y * (1 - melange) + h / poids * melange + bruit * melange - .0025, yBase + .008, Math.min(.445, yMax + .008));
    }
    sommets.push([0, hauteur(0, 0), 0]);
    const index = (anneau, j) => anneau === 0 ? 0 : 1 + (anneau - 1) * ILE_SEGMENTS + (j + ILE_SEGMENTS) % ILE_SEGMENTS;
    for (let anneau = 1; anneau <= ILE_ANNEAUX; anneau++) for (let j = 0; j < ILE_SEGMENTS; j++) {
      const angle = j * Math.PI * 2 / ILE_SEGMENTS, r = rayons[j] * anneau / ILE_ANNEAUX;
      const x = Math.cos(angle) * r, z = Math.sin(angle) * r;
      sommets.push([x, hauteur(x, z), z]);
    }
    for (let j = 0; j < ILE_SEGMENTS; j++) faces.push([0, index(1, j + 1), index(1, j)]);
    for (let anneau = 1; anneau < ILE_ANNEAUX; anneau++) for (let j = 0; j < ILE_SEGMENTS; j++) {
      const a = index(anneau, j), b = index(anneau, j + 1), c = index(anneau + 1, j), d = index(anneau + 1, j + 1);
      faces.push([a, b, d], [a, d, c]);
    }
    // Une facette de l'île ne peut pas traverser la vraie chaussée entre deux
    // sondes. Les sommets partagés sont abaissés une seule fois, sans fissures.
    function barycentres(x, z, a, b, c) {
      const det = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / det;
      const v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / det;
      return [u, v, 1 - u - v];
    }
    function distanceSegment2(p, a, b) {
      const dx = b[0] - a[0], dz = b[2] - a[2];
      const t = borne(((p[0] - a[0]) * dx + (p[2] - a[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      return (p[0] - a[0] - t * dx) ** 2 + (p[2] - a[2] - t * dz) ** 2;
    }
    for (const f of faces) {
      const a = sommets[f[0]], b = sommets[f[1]], c = sommets[f[2]];
      const x0 = Math.min(a[0], b[0], c[0]), x1 = Math.max(a[0], b[0], c[0]), z0 = Math.min(a[2], b[2], c[2]), z1 = Math.max(a[2], b[2], c[2]);
      let plafond = Infinity;
      for (let i = 0; i < points.length - 1; i++) {
        const p = points[i], q = points[i + 1];
        if (Math.max(p[0], q[0]) + demiRoute < x0 || Math.min(p[0], q[0]) - demiRoute > x1 || Math.max(p[2], q[2]) + demiRoute < z0 || Math.min(p[2], q[2]) - demiRoute > z1) continue;
        const bp = barycentres(p[0], p[2], a, b, c), bq = barycentres(q[0], q[2], a, b, c);
        let debut = 0, fin = 1;
        for (let k = 0; k < 3; k++) {
          const delta = bq[k] - bp[k];
          if (Math.abs(delta) < 1e-14) { if (bp[k] < -1e-10) { debut = 1; fin = 0; break; } }
          else if (delta > 0) debut = Math.max(debut, -bp[k] / delta);
          else fin = Math.min(fin, -bp[k] / delta);
        }
        if (debut <= fin) plafond = Math.min(plafond, p[1] + (q[1] - p[1]) * debut - .0025, p[1] + (q[1] - p[1]) * fin - .0025);
        const distance2 = Math.min(distanceSegment2(a, p, q), distanceSegment2(b, p, q), distanceSegment2(c, p, q),
          distanceSegment2(p, a, b), distanceSegment2(p, b, c), distanceSegment2(p, c, a),
          distanceSegment2(q, a, b), distanceSegment2(q, b, c), distanceSegment2(q, c, a));
        if (distance2 <= demiRoute * demiRoute) plafond = Math.min(plafond, p[1] - .0025, q[1] - .0025);
      }
      if (Number.isFinite(plafond)) for (const j of f) sommets[j][1] = Math.min(sommets[j][1], plafond);
    }
    for (const f of faces) terrain.push(face(...f.map(j => sommets[j])));
    const contour = Array.from({ length: ILE_SEGMENTS }, (_, j) => sommets[index(ILE_ANNEAUX, j)]);
    const milieux = contour.map((p, j) => {
      const creux = .985 + .009 * Math.sin(j * 2.1 + graine);
      return [p[0] * creux, (p[1] + yBase) / 2, p[2] * creux];
    });
    for (let j = 0; j < ILE_SEGMENTS; j++) {
      const suivant = (j + 1) % ILE_SEGMENTS, a = contour[j], b = contour[suivant], ma = milieux[j], mb = milieux[suivant];
      const pied = p => [p[0], yBase, p[2]], bas = p => [p[0], yPied, p[2]];
      quad(roches, a, b, mb, ma); quad(roches, ma, mb, pied(b), pied(a));
      quad(base, pied(a), pied(b), bas(b), bas(a)); base.push(face([0, yPied, 0], bas(a), bas(b)));
      const interne = p => [p[0] * .989, yBase + .0017, p[2] * .989], externe = p => [p[0] * 1.003, yBase + .0017, p[2] * 1.003];
      quad(liseres, interne(a), interne(b), externe(b), externe(a));
    }
    function sol(x, z) {
      for (const f of faces) {
        const a = sommets[f[0]], b = sommets[f[1]], c = sommets[f[2]], t = barycentres(x, z, a, b, c);
        if (t.every(v => v >= -1e-10)) return t[0] * a[1] + t[1] * b[1] + t[2] * c[1];
      }
      return null;
    }
    // Poches irrégulières à graine stable ; tous les houppiers restent hors de
    // l'emprise routière, et les racines reposent sur les facettes affichées.
    for (let essai = 0; essai < ILE_ARBRES * 12 && arbres.length < ILE_ARBRES; essai++) {
      const angle = hasard() * Math.PI * 2, j = Math.floor(angle / (Math.PI * 2) * ILE_SEGMENTS);
      const r = Math.sqrt(hasard()) * Math.min(rayons[j], rayons[(j + 1) % ILE_SEGMENTS]) * .90;
      const x = Math.cos(angle) * r, z = Math.sin(angle) * r;
      const hauteurMetrique = 10 + hasard() * 11;
      const h = borne(hauteurMetrique * metresVersUnite * facteurArbres, .037, .062), rayon = h * (.23 + hasard() * .09);
      const proche = routeProche(x, z);
      if (proche.distance < demiRoute + rayon + .004 || arbres.some(a => Math.hypot(a.p[0] - x, a.p[2] - z) < (a.rayon + rayon) * .70)) continue;
      if (Math.sin(x * 29 + 1.7) + Math.cos(z * 23 - .5) < -.65 && hasard() < .80) continue;
      const y = sol(x, z);
      if (!Number.isFinite(y) || y + h > .485) continue;
      if ([[rayon, 0], [-rayon, 0], [0, rayon], [0, -rayon]].some(([dx, dz]) => sol(x + dx, z + dz) === null)) continue;
      arbres.push({ p: [x, y, z], hauteur: h, hauteurMetrique, facteurHauteur: h / (hauteurMetrique * metresVersUnite), rayon, angle: hasard() * Math.PI * 2, variante: arbres.length % 3,
        essence: hasard() < .18 ? 'conifere' : 'feuillu', nuance: .83 + hasard() * .34, distanceRoute: proche.distance });
    }
    const cadrage = sommets.concat(contour.map(p => [p[0] * 1.003, yPied, p[2] * 1.003]));
    for (const arbre of arbres) for (const dx of [-arbre.rayon * Math.SQRT2, arbre.rayon * Math.SQRT2]) for (const dy of [0, arbre.hauteur]) for (const dz of [-arbre.rayon * Math.SQRT2, arbre.rayon * Math.SQRT2])
      cadrage.push([arbre.p[0] + dx, arbre.p[1] + dy, arbre.p[2] + dz]);
    return { terrain, roches, base, liseres, cadrage, ile: { origineSol: 'interpolation-trace', arbres, contour, sol, routeProche, yBase, yPied,
      triangles: terrain.length + roches.length + base.length + liseres.length, budgetArbres: ILE_ARBRES, facteurArbres } };
  }
  function traceInitiale() {
    const p = (a, r, y = 0) => [Math.cos(a) * r, y, Math.sin(a) * r];
    const route = [], bordures = [], socle = [];
    for (let i = 0; i < SEGMENTS_TRACE; i++) {
      const a = i * 2 * Math.PI / SEGMENTS_TRACE, b = (i + 1) * 2 * Math.PI / SEGMENTS_TRACE;
      const quad = (liste, x, y, z, w) => liste.push(face(x, y, z), face(x, z, w));
      quad(route, p(a, .30, .001), p(b, .30, .001), p(b, .32, .001), p(a, .32, .001));
      quad(bordures, p(a, .28), p(b, .28), p(b, .34), p(a, .34));
      quad(socle, p(a, .28, -.014), p(b, .28, -.014), p(b, .28), p(a, .28));
      quad(socle, p(a, .34), p(b, .34), p(b, .34, -.014), p(a, .34, -.014));
      quad(socle, p(a, .34, -.014), p(b, .34, -.014), p(b, .28, -.014), p(a, .28, -.014));
    }
    // Les quatre réserves ont la topologie définitive. Aucun terrain ni arbre
    // n'est construit avant la première ouverture de la sélection de circuit.
    const reserve = nombre => Array.from({ length: nombre }, () => face([-.01, 0, -.01], [0, 0, .01], [.01, 0, -.01]));
    return { route, bordures, socle, terrain: reserve(ILE_SEGMENTS * (2 * ILE_ANNEAUX - 1)),
      roches: reserve(ILE_SEGMENTS * 4), base: reserve(ILE_SEGMENTS * 3), liseres: reserve(ILE_SEGMENTS * 2) };
  }
  // Appel explicite, avant create(), exclusivement depuis la branche ?menus=ferroview.
  function enregistrer(renderer) {
    if (!renderer || typeof renderer.forme !== 'function') throw new TypeError('Registre FERRO absent');
    if (registres.has(renderer)) return false;
    const forme = ruban();
    for (let i = 0; i < PANNEAUX; i++) renderer.forme(PREFIXE + 'panneau-' + i, forme);
    const t = traceInitiale();
    for (const type of PARTIES_TRACE) renderer.forme(PREFIXE + 'trace-' + type, t[type]);
    registres.add(renderer);
    return true;
  }
  B.ferroviewGeometrie = { PANNEAUX, CONTOUR, SEGMENTS_TRACE, PARTIES_TRACE, ILE_ARBRES, PREFIXE, enregistrer, ruban, aplatir, axes, cadre, cadreVolume, projeter, angles, traceCircuit, echantillonnerContour };
})(globalThis.BITUME = globalThis.BITUME || {});
