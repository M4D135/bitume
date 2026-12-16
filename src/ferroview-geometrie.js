/* BITUME — géométrie procédurale de l'essai FerroView. Aucun enregistrement au chargement. */
(function (B) {
  'use strict';
  const PANNEAUX = 80, ARRONDI = 5, JUPE = 7, GALBE = 4.2, CONTOUR = 96, SEGMENTS_TRACE = 192;
  const ILE_SOL = 8192, ILE_TRANCHE = 1024, ILE_ARBRES = 128;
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
  // Retour au cube unité de FERRO, sommets et normales ; renvoie le centre et la taille d'origine.
  function cuber(triangles) {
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
    return { centre, taille };
  }
  // Dessous d'une plaque : le contour balayé vers le bas et vers l'arrière, en quart de rond. La paroi part dans le plan
  // de la face puis se retourne vers le sol : elle prend la lumière sous l'arête et s'éteint en bas, comme sur les maquettes.
  function jupe(options = {}) {
    const largeur = Number(options.width || 300), hauteur = Number(options.height || 80), chute = borne(Number(options.dessous) || 24, 2, 90);
    if (!(largeur > 0 && hauteur > 0 && Number.isFinite(largeur + hauteur))) throw new RangeError('Dimensions FerroView invalides');
    const source = options.points || contourArrondi(largeur, hauteur, Number(options.radius) || Math.min(18, hauteur * .24));
    const pixels = echantillonnerContour(source).map(p => [borne(p[0], 0, largeur) - largeur / 2, hauteur / 2 - borne(p[1], 0, hauteur)]);
    if (aire(pixels) < 0) pixels.reverse();
    const projection = options.projection || {}, ratio = Number(projection.ratio) || 0, ox = Number(projection.x) || 0, oy = Number(projection.y) || 0;
    const profondeur = borne(Number(options.depth) || 12, 3, 28), dehors = pixels.map((_, i) => {
      const a = pixels[(i + CONTOUR - 1) % CONTOUR], b = pixels[(i + 1) % CONTOUR], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
    });
    const anneaux = [];
    for (let k = 0; k <= JUPE; k++) {
      const angle = k / JUPE * Math.PI / 2, s = Math.sin(angle), c = Math.cos(angle), z = -.5 - .30 * (1 - c);
      anneaux.push(pixels.map((q, i) => {
        const x = (q[0] - chute * .10 * s) / largeur, y = (q[1] - chute * s) / hauteur;
        const n = [dehors[i][0] * s * largeur, dehors[i][1] * s * hauteur, (c + .05) * profondeur], h = Math.hypot(...n);
        return { p: [x - (x + ox) * ratio * z, y - (y + oy) * ratio * z, z], n: n.map(v => v / h) };
      }));
    }
    const triangles = [];
    for (let k = 0; k < JUPE; k++) for (let i = 0; i < CONTOUR; i++) {
      const j = (i + 1) % CONTOUR, a = anneaux[k][i], b = anneaux[k + 1][i], c = anneaux[k + 1][j], d = anneaux[k][j];
      triangles.push([a.p, b.p, c.p, a.n, b.n, c.n], [a.p, c.p, d.p, a.n, c.n, d.n]);
    }
    triangles.cadre = cuber(triangles);
    return triangles;
  }
  function ruban(options = {}) {
    const largeur = Number(options.width || options.largeur || 300), hauteur = Number(options.height || options.hauteur || 80);
    if (!(largeur > 0 && hauteur > 0 && Number.isFinite(largeur + hauteur))) throw new RangeError('Dimensions FerroView invalides');
    const source = options.points || contourArrondi(largeur, hauteur, Number(options.radius) || Math.min(18, hauteur * .24));
    const contour = echantillonnerContour(source).map(p => [borne(p[0] / largeur - .5, -.5, .5), borne(.5 - p[1] / hauteur, -.5, .5)]);
    if (aire(contour) < 0) contour.reverse();
    const profondeur = borne(Number(options.depth) || 12, 3, 28);
    const biseau = Math.min(Number(options.bevel) || profondeur * .42, 12, largeur * .09, hauteur * .13);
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
      // La lumière lit une face plus bombée que sa géométrie : clair en haut, sombre en bas, comme sur les maquettes.
      const n = [-dx * GALBE, -dy * GALBE, 1 - ratio * z - ratio * ((x + ox) * dx + (y + oy) * dy)], h = Math.hypot(...n);
      return { xy: [x, y], p: position(x, y, z), n: n.map(v => v / h) };
    };
    const devant = contourFace.map(sommet), milieux = new Map();
    const milieu = (i, j) => {
      const cle = Math.min(i, j) + ':' + Math.max(i, j);
      if (!milieux.has(cle)) milieux.set(cle, sommet(devant[i].xy.map((v, k) => (v + devant[j].xy[k]) / 2)));
      return milieux.get(cle);
    };
    // Arête ronde : anneaux d'un quart d'ellipse entre la face et la tranche, à normales lissées. C'est elle qui
    // accroche la lumière du haut et s'assombrit dessous, comme la fonte usinée des maquettes.
    const CHUTE = .42, dehorsDe = i => {
      const a = contourBord[(i + CONTOUR - 1) % CONTOUR], b = contourBord[(i + 1) % CONTOUR];
      const x = (b[1] - a[1]) * hauteur, y = -(b[0] - a[0]) * largeur, l = Math.hypot(x, y) || 1;
      return [x / l, y / l];
    };
    const anneaux = [];
    for (let k = 1; k <= ARRONDI; k++) {
      const angle = k / ARRONDI * Math.PI / 2, u = Math.sin(angle), bas = CHUTE * (1 - Math.cos(angle));
      anneaux.push(contourFace.map((q, i) => {
        const x = q[0] + (contourBord[i][0] - q[0]) * u, y = q[1] + (contourBord[i][1] - q[1]) * u, e = dehorsDe(i);
        const n = [e[0] * Math.sin(angle) * largeur, e[1] * Math.sin(angle) * hauteur, (Math.cos(angle) + .04) * profondeur], h = Math.hypot(...n);
        return { p: position(x, y, bombement(x, y) - bas), n: n.map(v => v / h) };
      }));
    }
    const bord = anneaux[ARRONDI - 1].map(v => v.p);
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
      const lisse = (A, B2, C) => { const t = face(A.p, B2.p, C.p); triangles.push([t[0], t[1], t[2], A.n, B2.n, C.n]); };
      const pi = anneaux[0][i], pj = anneaux[0][j], mil = { p: m, n: devant[i].n };
      lisse(devant[i], pi, pj); lisse(devant[i], pj, mil); lisse(mil, pj, devant[j]);
      for (let k = 1; k < ARRONDI; k++) {
        const a = anneaux[k - 1], b = anneaux[k];
        lisse(a[i], b[i], b[j]); lisse(a[i], b[j], a[j]);
      }
      triangles.push(face(bord[i], dos[i], dos[j]), face(bord[i], dos[j], bord[j]));
    }
    const { centre, taille } = cuber(triangles);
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
    return { p, s: [rect.width * unite, rect.height * unite, unite], r: angles(matrice), matrice, unite, profondeur, decalageProjection: [cx * unite, cy * unite] };
  }
  function projeter(point, camera, vue) {
    const a = axes(camera), d = point.map((v, k) => v - camera.pos[k]), z = produit(d, a.forward);
    const f = vue.height / (2 * Math.tan((camera.fov || 60) * Math.PI / 360));
    return [(vue.x || 0) + vue.width / 2 + produit(d, a.right) * f / z, (vue.y || 0) + vue.height / 2 - produit(d, a.up) * f / z, z];
  }
  // Le même facteur métrique porte x, y et z. Le relief n'est ni inventé ni amplifié.
  // Seul un socle mince suit la chaussée : il n'affirme pas représenter un terrain absent des données.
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
    const demiRoute = borne((Number(c.largeur) || B.circuit?.LARGEUR || 11) / t.diametre * facteur / 2, .0012, .018);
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
    return { route, bordures, socle, points, source: t, facteur, demiRoute };
  }
  // Les deux îlots voisins sont préparés à partir du profil de leur propre tracé.
  // Une petite grille polaire suffit aux pentes, sans lancer deux Workers de plus.
  const SECTEURS = 72, COURONNES = 20, SOL_VOISIN = SECTEURS * (COURONNES * 2 - 1);
  function apercuVoisin(c) {
    const trace = traceCircuit(c), rayon = Math.max(.001, ...trace.points.map(p => Math.hypot(p[0], p[2])));
    const echelle = .417 / rayon, crete = Math.max(...trace.points.map(p => Math.abs(p[1]))) || 1;
    const points = trace.points.map(p => [p[0] * echelle, p[2] * echelle, p[1] * Math.min(.022 / crete, echelle * 2.5)]);
    // Les deux îlots sont vus de côté : présenter le virage le plus éloigné du centre.
    const pointe = points.reduce((a, b) => a[0] ** 2 + a[1] ** 2 > b[0] ** 2 + b[1] ** 2 ? a : b);
    const cap = Math.atan2(pointe[1], pointe[0]);
    const lignes = points.map(([x, z, y], i) => {
      const a = points[i ? i - 1 : c.ouvert ? 0 : SEGMENTS_TRACE - 1];
      const b = points[i < SEGMENTS_TRACE ? i + 1 : c.ouvert ? i : 1];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      return (d, h) => [x - d * dz / l, y + h, z + d * dx / l];
    });
    const dessus = (a, b, c) => {
      const t = face(a, b, c);
      return t[3][1] < 0 ? face(a, c, b) : t;
    };
    const bande = (d, h) => {
      const triangles = [];
      for (let i = 0; i < SEGMENTS_TRACE; i++) {
        const a = lignes[i], b = lignes[i + 1], p = points[i], q = points[i + 1];
        // Prendre la pente de l'axe. Au bord intérieur d'une épingle très
        // serrée, le même dénivelé sur un côté écrasé donnerait une paroi.
        const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1;
        const pente = borne((q[2] - p[2]) / l, -.13, .13);
        const n = [-pente * dx / l, 1, -pente * dz / l].map(k => k / Math.hypot(1, pente));
        for (const t of [dessus(a(d, h), b(d, h), b(-d, h)), dessus(a(d, h), b(-d, h), a(-d, h))]) {
          triangles.push([t[0], t[1], t[2], n, n, n]);
        }
      }
      return aplatir(triangles);
    };
    // Écart à la polyligne, et plancher sous les chaussées proches. Le seuil
    // inclut la diagonale maximale d'une maille, y compris au bord du plateau.
    function profil(x, z) {
      let d2 = Infinity, plancher = Infinity, proche = 0;
      for (let i = 0; i < SEGMENTS_TRACE; i++) {
        const a = points[i], b = points[i + 1], dx = b[0] - a[0], dz = b[1] - a[1];
        const t = borne(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        const q = (x - a[0] - dx * t) ** 2 + (z - a[1] - dz * t) ** 2;
        if (q < d2) { d2 = q; proche = a[2] + t * (b[2] - a[2]); }
        if (q < .074 ** 2) plancher = Math.min(plancher, a[2], b[2]);
      }
      return { d: Math.sqrt(d2), proche, plancher };
    }
    const sommet = (x, z, r) => {
      const { d, proche, plancher } = profil(x, z);
      const bosse = .023 + .012 * Math.sin(x * 29 + z * 6) + .008 * Math.cos(z * 32 - x * 12) + .005 * Math.sin(x * 71 - z * 58);
      const y = Math.min(plancher, proche + bosse * borne((d - .035) * 11, 0, 1)) - .001;
      return [x, y + (-.045 - y) * borne((r - .445) / .045, 0, 1), z];
    };
    const racine = sommet(0, 0, 0), sol = [], arbres = [];
    let precedent = Array(SECTEURS).fill(racine);
    for (let j = 1; j <= COURONNES; j++) {
      const r = .49 * j / COURONNES;
      const anneau = precedent.map((_, i) => {
        const a = i / SECTEURS * 2 * Math.PI;
        return sommet(r * Math.cos(a), r * Math.sin(a), r);
      });
      for (let i = 0; i < SECTEURS; i++) {
        const k = (i + 1) % SECTEURS;
        sol.push(dessus(precedent[i], anneau[k], anneau[i]));
        if (j > 1) sol.push(dessus(precedent[i], precedent[k], anneau[k]));
      }
      precedent = anneau;
    }
    // Une normale commune aux sommets des versants, pondérée par l'aire.
    const sommes = new Map();
    for (const [a, b, c] of sol) {
      const n = croix(b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k]));
      for (const p of [a, b, c]) {
        const s = sommes.get(p) || [0, 0, 0];
        for (let k = 0; k < 3; k++) s[k] += n[k];
        sommes.set(p, s);
      }
    }
    for (const [p, n] of sommes) {
      const l = Math.hypot(...n) || 1;
      sommes.set(p, n.map(v => v / l));
    }
    for (const t of sol) for (let j = 0; j < 3; j++) t[j + 3] = sommes.get(t[j]);
    // Pied au barycentre d'une vraie face du sol. Le houppier laisse le passage libre.
    for (let i = 0; i < sol.length; i++) {
      const t = sol[i * 673 % sol.length];
      const [x, y, z] = t[0].map((v, k) => (v + t[1][k] + t[2][k]) / 3);
      if (Math.hypot(x, z) > .46 || profil(x, z).d < .05) continue;
      const h = .056 + .024 * Math.sin(i * 17);
      if (!arbres.some(a => (x - a.x) ** 2 + (z - a.z) ** 2 < (.43 * (a.h + h)) ** 2)) arbres.push({ x, y, z, h });
    }
    return { cap, route: bande(.022, .003), bordures: bande(.024, .0015), sol: aplatir(sol), arbres };
  }
  // Deux lisses et des piquets sur la maquette. La hauteur et la section
  // suivent la largeur de présentation, sans toucher aux données de course.
  const GLISSIERES_ILE = SEGMENTS_TRACE * 2 * 16;
  function glissieresIle(points, demiRoute) {
    const tri = [], boucle = Math.hypot(...points[0].map((v, k) => v - points.at(-1)[k])) < demiRoute * .2;
    const supports = points.map((p, i) => {
      const a = points[i ? i - 1 : boucle ? points.length - 2 : 0], b = points[i + 1] || points[boucle ? 1 : i];
      const dx = b[0] - a[0], dz = b[2] - a[2], f = demiRoute / (Math.hypot(dx, dz) || 1);
      return (cote, y, d = 0, e = 0) => {
        const ecart = (1.14 + e) * cote;
        return [p[0] + (d * dx - ecart * dz) * f, p[1] + y * demiRoute, p[2] + (d * dz + ecart * dx) * f];
      };
    });
    function pan(a, b, c, d) {
      tri.push(face(a, b, c), face(a, c, d), face(c, b, a), face(d, c, a));
    }
    for (let i = 0; i + 1 < supports.length; i++) for (const k of [-1, 1]) {
      const a = supports[i], b = supports[i + 1];
      for (const y of [.12, .23]) pan(a(k, y), b(k, y), b(k, y + .048), a(k, y + .048));
      pan(a(k, .278), b(k, .278), b(k, .278, 0, .048), a(k, .278, 0, .048));
      pan(a(k, -.12, -.024, .012), a(k, -.12, .024, .012), a(k, .27, .024, .012), a(k, .27, -.024, .012));
    }
    return rembourrer(tri, GLISSIERES_ILE);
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
    return { route, bordures, socle };
  }
  function enveloppeConvexe(points) {
    const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const sens = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const moitie = liste => {
      const sortie = [];
      for (const q of liste) { while (sortie.length > 1 && sens(sortie.at(-2), sortie.at(-1), q) <= 1e-8) sortie.pop(); sortie.push(q); }
      sortie.pop(); return sortie;
    };
    return moitie(p).concat(moitie(p.reverse()));
  }
  function decouperTriangle(triangle, contour) {
    let points = triangle;
    for (let i = 0; i < contour.length && points.length; i++) {
      const a = contour[i], b = contour[(i + 1) % contour.length], suite = [];
      const distance = p => (b[0] - a[0]) * (p[2] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      for (let j = 0; j < points.length; j++) {
        const p = points[j], q = points[(j + 1) % points.length], dp = distance(p), dq = distance(q);
        if (dp >= -1e-7) suite.push(p);
        if ((dp >= -1e-7) !== (dq >= -1e-7)) {
          const t = dp / (dp - dq);
          suite.push(p.map((v, k) => v + (q[k] - v) * t));
        }
      }
      points = suite;
    }
    const faces = [];
    for (let i = 1; i + 1 < points.length; i++) {
      const a = points[0], b = points[i], c = points[i + 1];
      if (Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) > 1e-7) faces.push([a, b, c]);
    }
    return faces;
  }
  function altitudeGrille(g, x, z) {
    const fx = (x - g.x0) / g.pas, fz = (z - g.z0) / g.pas;
    const i = borne(Math.floor(fx), 0, g.nx - 2), j = borne(Math.floor(fz), 0, g.nz - 2), u = borne(fx - i, 0, 1), v = borne(fz - j, 0, 1);
    const a = g.H[j * g.nx + i], b = g.H[j * g.nx + i + 1], c = g.H[(j + 1) * g.nx + i + 1], d = g.H[(j + 1) * g.nx + i];
    if (g.alterne && ((i + j) & 1)) return u + v <= 1 ? a + (b - a) * u + (d - a) * v : c + (d - c) * (1 - u) + (b - c) * (1 - v);
    return u >= v ? a + (b - a) * u + (c - b) * v : a + (c - d) * u + (d - a) * v;
  }
  function couperPlan(points, distance, positif) {
    const sortie = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i], q = points[(i + 1) % points.length], dp = distance(p), dq = distance(q);
      const a = positif ? dp >= 0 : dp <= 0, b = positif ? dq >= 0 : dq <= 0;
      if (a) sortie.push(p);
      if (a !== b) sortie.push(p.map((v, k) => v + (q[k] - v) * dp / (dp - dq)));
    }
    return sortie;
  }
  // La réduction du terrain peut franchir une épingle plus basse. On découpe
  // seulement l'emprise de la chaussée qui serait recouverte : ni route relevée,
  // ni sommets de terrain abaissés. Les ponts conservent le terrain en dessous.
  function degagerMiniature(faces, route) {
    const coupes = route.map(t => {
      const p = [t[0], t[2], t[1]], a = p[0], b = p[1], c = p[2];
      const bx = b[0] - a[0], bz = b[2] - a[2], cx = c[0] - a[0], cz = c[2] - a[2], determinant = bx * cz - bz * cx;
      const hauteur = q => a[1] + ((q[0] - a[0]) * cz - (q[2] - a[2]) * cx) / determinant * (b[1] - a[1]) +
        (bx * (q[2] - a[2]) - bz * (q[0] - a[0])) / determinant * (c[1] - a[1]);
      const plans = p.map((a, i) => { const b = p[(i + 1) % 3]; return q => (b[0] - a[0]) * (q[2] - a[2]) - (b[2] - a[2]) * (q[0] - a[0]); });
      plans.push(q => q[1] - hauteur(q) + .01);
      return { plans, minX: Math.min(...p.map(v => v[0])), maxX: Math.max(...p.map(v => v[0])), minZ: Math.min(...p.map(v => v[2])), maxZ: Math.max(...p.map(v => v[2])) };
    });
    const resultat = [];
    let nombre = 0;
    for (const triangle of faces) {
      const minX = Math.min(...triangle.map(p => p[0])), maxX = Math.max(...triangle.map(p => p[0])), minZ = Math.min(...triangle.map(p => p[2])), maxZ = Math.max(...triangle.map(p => p[2]));
      let morceaux = [triangle];
      for (const coupe of coupes) {
        if (coupe.minX > maxX || coupe.maxX < minX || coupe.minZ > maxZ || coupe.maxZ < minZ) continue;
        const suite = [];
        for (const polygone of morceaux) {
          let intersection = polygone;
          for (const plan of coupe.plans) { intersection = couperPlan(intersection, plan, true); if (!intersection.length) break; }
          if (intersection.length < 3) { suite.push(polygone); continue; }
          nombre++;
          let dedans = polygone;
          for (const plan of coupe.plans) {
            const dehors = couperPlan(dedans, plan, false);
            if (dehors.length >= 3) suite.push(dehors);
            dedans = couperPlan(dedans, plan, true);
          }
        }
        morceaux = suite;
      }
      for (const p of morceaux) for (let i = 1; i + 1 < p.length; i++) {
        const a = p[0], b = p[i], c = p[i + 1];
        if (Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) > 1e-7) resultat.push([a, b, c]);
      }
    }
    return { faces: resultat, coupes: nombre };
  }
  function rembourrer(triangles, nombre) {
    if (triangles.length > nombre) throw new RangeError('Budget de géométrie de miniature dépassé');
    const resultat = new Float32Array(nombre * 18);
    resultat.set(aplatir(triangles));
    // Les places inutilisées sont des triangles sans surface. Les normales
    // restent valides et aucun point de remplissage n'élargit la boîte unité.
    for (let k = triangles.length * 18; k < resultat.length; k += 6) resultat[k + 4] = 1;
    return resultat;
  }
  function ileCircuit(c, decor) {
    if (!decor || typeof decor.sol !== 'function') throw new TypeError('Topographie du décor absente');
    const t = B.menuArcade.preparerTrace(c, SEGMENTS_TRACE), grille = decor.maillageSol;
    const origine = [t.centre[0], (t.altitudeMin + t.altitudeMax) / 2, t.centre[2]], marge = Math.max(Number(c.largeur) * 3 || 33, Math.min(120, t.diametre * .035));
    const candidats = [];
    for (let i = 0; i < t.n; i++) for (let a = 0; a < 8; a++) {
      const angle = a * Math.PI / 4;
      candidats.push([t.points[i * 3] * t.diametre + t.centre[0] + Math.cos(angle) * marge,
        t.points[i * 3 + 2] * t.diametre + t.centre[2] + Math.sin(angle) * marge]);
    }
    const contour = enveloppeConvexe(candidats), limites = [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of contour) { limites[0] = Math.min(limites[0], p[0]); limites[1] = Math.min(limites[1], p[1]); limites[2] = Math.max(limites[2], p[0]); limites[3] = Math.max(limites[3], p[1]); }
    const altitude = grille?.H ? (x, z) => altitudeGrille(grille, x, z) : (x, z) => decor.sol(x, z);
    const pasSource = grille?.pas || 16, x0 = grille?.x0 ?? 0, z0 = grille?.z0 ?? 0;
    const i0 = Math.floor((limites[0] - x0) / pasSource), j0 = Math.floor((limites[1] - z0) / pasSource);
    const i1 = Math.ceil((limites[2] - x0) / pasSource), j1 = Math.ceil((limites[3] - z0) / pasSource);
    const facteurTrace = .88 / Math.max(1, t.relief) / t.diametre;
    const route = traceCircuit(c).route.map(t => t.slice(0, 3).map(p => p.map((v, k) => v / facteurTrace + origine[k])));
    let saut = Math.max(1, Math.ceil(Math.sqrt(2 * (i1 - i0) * (j1 - j0) / (ILE_SOL - 2048)))), faces = [], facesBrutes = [], mesures = 0, coupes = 0;
    for (;;) {
      faces = [];
      const nx = Math.ceil((i1 - i0) / saut), nz = Math.ceil((j1 - j0) / saut), sommets = new Array((nx + 1) * (nz + 1));
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const x = x0 + Math.min(i1, i0 + i * saut) * pasSource, z = z0 + Math.min(j1, j0 + j * saut) * pasSource;
        sommets[j * (nx + 1) + i] = [x, altitude(x, z), z]; mesures++;
      }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const n = j * (nx + 1) + i, a = sommets[n], b = sommets[n + 1], d = sommets[n + nx + 1], cc = sommets[n + nx + 2];
        if (![a, b, cc, d].every(p => Number.isFinite(p[1]))) continue;
        const diagonales = grille?.alterne && ((i0 + i * saut + j0 + j * saut) & 1) ? [[a, d, b], [b, d, cc]] : [[a, cc, b], [a, d, cc]];
        for (const triangle of diagonales) faces.push(...decouperTriangle(triangle, contour));
      }
      facesBrutes = faces;
      const degage = degagerMiniature(faces, route); faces = degage.faces; coupes = degage.coupes;
      if (faces.length <= ILE_SOL) break;
      saut++;
    }
    if (!faces.length) throw new RangeError('Aucune surface de terrain dans la miniature');
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], aretes = new Map();
    const clePoint = p => p.map(v => v.toFixed(5)).join(',');
    for (const triangle of facesBrutes) {
      for (const p of triangle) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
      for (let i = 0; i < 3; i++) {
        const a = triangle[i], b = triangle[(i + 1) % 3], ca = clePoint(a), cb = clePoint(b), cle = ca < cb ? ca + '/' + cb : cb + '/' + ca;
        if (aretes.has(cle)) aretes.delete(cle); else aretes.set(cle, [a, b]);
      }
    }
    const profondeurSocle = Math.min(30, t.diametre * .012), base = min[1] - profondeurSocle, parois = [];
    for (const [a, b] of aretes.values()) {
      const aa = [a[0], base, a[2]], bb = [b[0], base, b[2]];
      parois.push([a, aa, bb], [a, bb, b]);
    }
    if (parois.length > ILE_TRANCHE) throw new RangeError('Contour du terrain trop complexe pour la miniature');
    min[1] = base;
    const rayon = Math.max(...min.map((v, k) => Math.abs(v - origine[k])), ...max.map((v, k) => Math.abs(v - origine[k])));
    const unite = Math.min(facteurTrace, .48 / Math.max(1, rayon));
    const normaliser = p => p.map((v, k) => (v - origine[k]) * unite);
    const convertir = triangles => triangles.map(t => face(...t.map(normaliser)));
    const arbres = [], uniques = new Map();
    for (const lot of decor.lots || []) for (const o of lot.objets || []) {
      if (!o.shape?.startsWith('arbre-') || !o.p || !o.s) continue;
      const cle = o.p[0].toFixed(3) + '/' + o.p[2].toFixed(3);
      if (!uniques.has(cle)) uniques.set(cle, []);
      const groupe = uniques.get(cle);
      if (!groupe.some(a => a.shape === o.shape)) groupe.push(o);
    }
    const groupes = [...uniques.values()].filter(g => {
      const p = g[0].p;
      for (let i = 0; i < contour.length; i++) {
        const a = contour[i], b = contour[(i + 1) % contour.length];
        if ((b[0] - a[0]) * (p[2] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) < 0) return false;
      }
      return true;
    });
    const nombre = Math.min(ILE_ARBRES, groupes.length);
    for (let i = 0; i < nombre; i++) for (const o of groupes[Math.floor(i * groupes.length / nombre)].slice(0, 3))
      arbres.push({ shape: o.shape, p: normaliser(o.p), s: o.s.map(v => v * unite), r: o.r?.slice() || [0, 0, 0], color: o.color?.slice() || [.16, .23, .08], mat: o.mat || 27 });
    return { sol: rembourrer(convertir(faces), ILE_SOL), tranche: rembourrer(convertir(parois), ILE_TRANCHE), arbres,
      bornes: [normaliser(min), normaliser(max)], origine, unite, reductionTrace: unite / facteurTrace,
      stats: { source: grille?.H ? 'grille du décor' : 'sonde du décor', trianglesSol: faces.length, trianglesTranche: parois.length,
        trianglesReserves: ILE_SOL + ILE_TRANCHE, arbres: nombre, objetsArbres: arbres.length, pasSourceMetres: pasSource, pasMiniatureMetres: saut * pasSource,
        echelleAltitude: 1, sondes: mesures, coupesChaussee: coupes, profondeurSocleMetres: profondeurSocle } };
  }
  // Une maquette de présentation se lit à l'écran, indépendamment de l'échelle
  // métrique du circuit. Les données ci-dessus restent intactes. Cette copie
  // explicite accentue relief, chaussée et arbres ; aucune donnée de course ne
  // passe dans le sens inverse. Le Worker réalise aussi les raccords de terrain.
  function presentationCircuit(c, ile, decor = null) {
    const trace = traceCircuit(c), largeur = Math.max(ile.bornes[1][0] - ile.bornes[0][0], ile.bornes[1][2] - ile.bornes[0][2]);
    const sommets = new Map(), faces = [];
    for (let i = 0; i < ile.stats.trianglesSol * 18; i += 18) {
      const triangle = [];
      for (let j = 0; j < 3; j++) {
        const p = Array.from(ile.sol.slice(i + j * 6, i + j * 6 + 3)), cle = p.map(v => v.toFixed(7)).join('/');
        if (!sommets.has(cle)) sommets.set(cle, p);
        triangle.push(sommets.get(cle));
      }
      faces.push(triangle);
    }
    const hauts = [...sommets.values()].map(p => p[1]), bas = Math.min(...hauts), haut = Math.max(...hauts);
    const altitude = haut - bas > 1e-7 ? borne(largeur * .11 / (haut - bas), 1, 10) : 1;
    for (const p of sommets.values()) p[1] *= altitude;
    let points = trace.points.map(p => p.map((v, k) => v * ile.reductionTrace * (k === 1 ? altitude : 1)));
    // Présentation : la polyligne échantillonnée devient une courbe, comme le ruban souple de la maquette.
    const boucle = Math.hypot(...points[0].map((v, k) => v - points.at(-1)[k])) < largeur * .004, dernier = points.length - 1;
    for (let passe = 0; passe < 9; passe++) {
      const avant = points;
      points = avant.map((p, i) => {
        if (!boucle && (i === 0 || i === dernier)) return p;
        const a = avant[i === 0 ? dernier - 1 : i - 1], b = avant[i === dernier ? 1 : i + 1];
        return p.map((v, k) => v * .5 + (a[k] + b[k]) * .25);
      });
    }
    const demiRoute = Math.max(trace.demiRoute * ile.reductionTrace, largeur * .0255), demiBord = demiRoute * 1.11;
    const pres = (p, a, b) => {
      const dx = b[0] - a[0], dz = b[2] - a[2], t = borne(((p[0] - a[0]) * dx + (p[2] - a[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      return { d: Math.hypot(p[0] - a[0] - dx * t, p[2] - a[2] - dz * t), y: a[1] + (b[1] - a[1]) * t };
    };
    const procheRoute = p => {
      let proche = { d: Infinity, y: 0 };
      for (let i = 0; i < points.length - 1; i++) { const q = pres(p, points[i], points[i + 1]); if (q.d < proche.d) proche = q; }
      return proche;
    };
    const dans = (p, triangle) => {
      const [a, b, c] = triangle, bx = b[0] - a[0], bz = b[2] - a[2], cx = c[0] - a[0], cz = c[2] - a[2], det = bx * cz - bz * cx;
      if (Math.abs(det) < 1e-14) return null;
      const u = ((p[0] - a[0]) * cz - (p[2] - a[2]) * cx) / det, v = (bx * (p[2] - a[2]) - bz * (p[0] - a[0])) / det;
      return u >= -1e-7 && v >= -1e-7 && u + v <= 1.0000001 ? [1 - u - v, u, v] : null;
    };
    // Les sommets partagés restent communs. Le talus cède sous la chaussée
    // élargie, et les arbres s'ancrent ensuite sur ces facettes effectivement vues.
    for (const triangle of faces) {
      const marge = Math.max(...triangle.map((p, i) => Math.hypot(p[0] - triangle[(i + 1) % 3][0], p[2] - triangle[(i + 1) % 3][2])));
      let plafond = Infinity;
      for (const p of triangle) { const q = procheRoute(p); if (q.d <= demiBord + marge * .45) plafond = Math.min(plafond, q.y - .0016); }
      if (Number.isFinite(plafond)) for (const p of triangle) p[1] = Math.min(p[1], plafond);
    }
    const solA = p => {
      for (const t of faces) { const w = dans(p, t); if (w) return t[0][1] * w[0] + t[1][1] * w[1] + t[2][1] * w[2]; }
      return null;
    };
    const route = [], bordures = [], socle = [], paires = [];
    const quad = (liste, a, b, cc, d) => liste.push(face(a, b, cc), face(a, cc, d));
    for (let i = 0; i < points.length; i++) {
      const p = points[i], a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], longueur = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      const nx = -(b[2] - a[2]) / longueur, nz = (b[0] - a[0]) / longueur;
      const paire = (rayon, y) => [-1, 1].map(s => [p[0] + nx * rayon * s, p[1] + y, p[2] + nz * rayon * s]);
      paires.push({ route: paire(demiRoute, .0008), bord: paire(demiBord, 0), bas: paire(demiBord, -.0018) });
    }
    for (let i = 0; i < SEGMENTS_TRACE; i++) {
      const a = paires[i], b = paires[i + 1];
      quad(route, a.route[1], b.route[1], b.route[0], a.route[0]);
      quad(bordures, a.bord[1], b.bord[1], b.bord[0], a.bord[0]);
      quad(socle, a.bas[0], b.bas[0], b.bord[0], a.bord[0]);
      quad(socle, a.bord[1], b.bord[1], b.bas[1], a.bas[1]);
      quad(socle, a.bas[1], b.bas[1], b.bas[0], a.bas[0]);
    }
    const profondeur = largeur * .021, plancher = bas * altitude - profondeur, tranche = [];
    for (let i = 0; i < ile.stats.trianglesTranche * 18; i += 18) {
      const triangle = [];
      for (let j = 0; j < 3; j++) {
        const p = Array.from(ile.tranche.slice(i + j * 6, i + j * 6 + 3));
        p[1] = Math.abs(p[1] - ile.bornes[0][1]) < 1e-6 ? plancher : p[1] * altitude;
        triangle.push(p);
      }
      tranche.push(face(...triangle));
    }
    // Choisir après le calcul de la chaussée permet de conserver de vraies
    // couronnes lisibles. L'ancien prélèvement de 128 arbres en éliminait
    // ensuite une grande partie, et amincissait les autres sur X/Z à .68.
    // Le décor optionnel est seulement lu ; le chemin sans décor reste utile
    // aux caches anciens et aux contrôles synthétiques de la miniature.
    const sourcesArbres = [];
    if (decor?.lots) for (const lot of decor.lots) for (const a of lot.objets || []) {
      if (!a.shape?.startsWith('arbre-') || !a.p || !a.s) continue;
      sourcesArbres.push({ ...a, p: a.p.map((v, k) => (v - ile.origine[k]) * ile.unite),
        s: a.s.map(v => v * ile.unite), r: a.r?.slice() || [0, 0, 0], color: a.color?.slice() || [.16, .23, .08] });
    }
    if (!sourcesArbres.length) sourcesArbres.push(...ile.arbres);
    const groupes = new Map();
    for (const a of sourcesArbres) {
      const cle = a.p[0] + '/' + a.p[2];
      if (!groupes.has(cle)) groupes.set(cle, []);
      const groupe = groupes.get(cle);
      if (!groupe.some(o => o.shape === a.shape) && groupe.length < 3) groupe.push(a);
    }
    const hauteurs = [...groupes.values()].map(g => g[0].s[1]).sort((a, b) => a - b);
    const facteurArbres = hauteurs.length ? borne(largeur * .075 / hauteurs[Math.floor(hauteurs.length / 2)], 1, 44) : 1;
    const finesseArbres = 1, budgetArbres = 192, budgetTrianglesArbres = 2400000, mesuresFormes = new Map();
    // Le rayon vient des sommets du modèle réellement dessiné, pas du cube
    // vide qui l'entoure. Il est invariant par le lacet conservé ci-dessous.
    // Sans catalogue botanique, la demi-diagonale fournit une borne prudente.
    const mesureArbre = o => {
      const shape = o.shape.replace('-proche-low', '-proche-medium'), x = o.s[0] / o.s[1], z = o.s[2] / o.s[1];
      const cle = shape + '/' + x.toFixed(7) + '/' + z.toFixed(7);
      if (!mesuresFormes.has(cle)) {
        const m = shape.match(/^arbre-(.+)-(proche|loin)-(low|medium|high)(?:-v(\d+))?-(bois|feuillage|clair)$/);
        let rayon = .5 * Math.hypot(x, z), triangles = null;
        if (m && B.botanique?.ESSENCES?.includes(m[1]) && B.botanique.forme) {
          const forme = B.botanique.forme(m[1], m[2] === 'loin', m[3], m[5], Number(m[4]) || 0);
          rayon = 0; triangles = forme.length;
          for (const t of forme) for (let i = 0; i < 3; i++) rayon = Math.max(rayon, Math.hypot(t[i][0] * x, t[i][2] * z));
        }
        mesuresFormes.set(cle, { rayon, triangles });
      }
      const m = mesuresFormes.get(cle);
      return { shape, rayon: m.rayon * o.s[1], triangles: m.triangles };
    };
    const candidats = [];
    for (const groupe of groupes.values()) {
      const a = groupe[0], y = solA(a.p);
      if (!Number.isFinite(y)) continue;
      const mesures = groupe.map(mesureArbre), rayon = Math.max(...mesures.map(m => m.rayon));
      const distance = procheRoute(a.p).d, libre = distance - demiBord - largeur * .0015;
      const facteur = Math.min(facteurArbres, Math.max(0, libre) * .92 / Math.max(1e-9, rayon));
      const h = a.s[1] * facteur;
      if (h < largeur * .019) continue;
      candidats.push({ groupe, mesures, y, facteur, h, rayon: rayon * facteur, distance,
        triangles: mesures.every(m => m.triangles !== null) ? mesures.reduce((n, m) => n + m.triangles, 0) : null,
        voisin: Infinity, choisi: false });
    }
    const arbres = []; let arbresVisibles = 0, hauteurMin = Infinity, hauteurMax = 0, trianglesArbres = 0, formesArbresInconnues = 0;
    // La sélection garde les grands houppiers et répartit leurs empreintes.
    // Les couronnes peuvent se rejoindre ; les centres ne sont jamais inventés
    // ni déplacés, et leur cercle reste hors de l'emprise de la chaussée.
    while (arbresVisibles < budgetArbres) {
      let meilleur = null, score = -Infinity;
      for (const candidat of candidats) {
        if (candidat.choisi || candidat.voisin < .18 || candidat.triangles !== null && trianglesArbres + candidat.triangles > budgetTrianglesArbres) continue;
        const q = candidat.rayon * candidat.rayon * (.2 + .8 * Math.min(1, candidat.voisin * candidat.voisin));
        if (q > score) { meilleur = candidat; score = q; }
      }
      if (!meilleur) break;
      meilleur.choisi = true; arbresVisibles++;
      const { groupe, mesures, y, facteur, h, rayon, distance } = meilleur;
      hauteurMin = Math.min(hauteurMin, h); hauteurMax = Math.max(hauteurMax, h);
      if (meilleur.triangles === null) formesArbresInconnues += groupe.length; else trianglesArbres += meilleur.triangles;
      for (let i = 0; i < groupe.length; i++) {
        const o = groupe[i];
        arbres.push({ ...o, shape: mesures[i].shape, p: [o.p[0], y + h * .5, o.p[2]], s: o.s.map(v => v * facteur),
          r: [0, o.r?.[1] || 0, 0], color: o.color.slice(), piedPresentation: y, facteurPresentation: facteur,
          rayonPresentation: rayon, distanceChausseePresentation: distance, margeChausseePresentation: demiBord });
      }
      const p = groupe[0].p;
      for (const candidat of candidats) if (!candidat.choisi) {
        const q = candidat.groupe[0].p;
        candidat.voisin = Math.min(candidat.voisin, Math.hypot(p[0] - q[0], p[2] - q[2]) / (rayon + candidat.rayon));
      }
    }
    const toutes = [...sommets.values(), ...tranche.flatMap(t => t.slice(0, 3)), ...route.flatMap(t => t.slice(0, 3)),
      ...arbres.flatMap(a => Array.from({ length: 8 }, (_, i) => a.p.map((v, k) => v + (i & (1 << k) ? .5 : -.5) * a.s[k])))];
    const bornes = [0, 1].map(cote => [0, 1, 2].map(k => (cote ? Math.max : Math.min)(...toutes.map(p => p[k]))));
    // Normales continues sur le relief partagé : garder les vrais sommets et
    // les raccords, sans transformer chaque triangle en facette brillante.
    const normales = new Map([...sommets.values()].map(p => [p, [0, 0, 0]]));
    for (const [a, b, c] of faces) {
      const n = croix(b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k]));
      for (const p of [a, b, c]) for (let k = 0; k < 3; k++) normales.get(p)[k] += n[k];
    }
    for (const [p, n] of normales) { const h = Math.hypot(...n) || 1; normales.set(p, n.map(v => v / h)); }
    const facesLisses = faces.map(t => [...t, ...t.map(p => normales.get(p))]);
    // Les huit coins de la boîte 3D occupaient des positions vides au-dessus
    // du terrain. Le cadrage agrandissait ces coins, puis réduisait l'île à
    // ~880 px dans un cadre de 1 112 px. Cette enveloppe est faite uniquement
    // de points du relief et de la chaussée, avec les volumes des couronnes.
    const supports = new Set();
    for (let i = 0; i < 128; i++) {
      const y = 1 - 2 * (i + .5) / 128, rayon = Math.sqrt(1 - y * y), a = i * 2.399963229728653;
      const direction = [Math.cos(a) * rayon, y, Math.sin(a) * rayon];
      let meilleur = null, distance = -Infinity;
      for (const p of toutes) { const d = produit(p, direction); if (d > distance) { distance = d; meilleur = p; } }
      if (meilleur) supports.add(meilleur);
    }
    return { sol: rembourrer(facesLisses, ILE_SOL), tranche: rembourrer(tranche, ILE_TRANCHE),
      route: aplatir(route), bordures: aplatir(bordures), socle: aplatir(socle), arbres, points, pointsCadrage: [...supports], bornes,
      stats: { interpretation: 'maquette de présentation', echelleAltitude: altitude, facteurArbres, arbres: arbresVisibles,
        hauteurArbresMin: arbresVisibles ? hauteurMin : 0, hauteurArbresMax: hauteurMax, largeurChaussee: demiRoute * 2,
        sourceMetriqueConservee: true, trianglesSol: faces.length, normalesTerrain: 'continues', finesseArbres,
        budgetArbres, candidatsArbres: groupes.size, arbresAdmissibles: candidats.length, objetsArbres: arbres.length,
        trianglesArbres: formesArbresInconnues ? null : trianglesArbres, budgetTrianglesArbres, formesArbresInconnues } };
  }
  // À l'arrêt, les lames ne demandent pas le dégagement de la roue en butée.
  // Profils fermés de l'accueil, en mètres, dans le repère du modèle de course.
  const accueil = new Map(), surfacesMonoplace = new Map(), carrosseries = new WeakSet();
  function monoplaceAccueil(renderer) {
    const C = B.carene;
    if (!C || !B.voiture?.FORMES?.['robe-avant-lames'] || carrosseries.has(renderer)) return;
    if (accueil.size) {
      for (const [shape, triangles] of surfacesMonoplace) renderer.forme(shape, triangles);
      carrosseries.add(renderer);
      return;
    }
    const ajouter = (nom, peau) => {
      const shape = PREFIXE + 'accueil-' + nom;
      const { centre, taille, triangles } = C.normaliser(peau);
      renderer.forme(shape, triangles);
      surfacesMonoplace.set(shape, triangles);
      accueil.set(nom, { shape, p: centre, s: taille });
    };
    const panneaux = [], chants = [], dessous = [], aile = [], levres = [];
    // Les deux lèvres roulées prolongent la peinture au-delà de la ligne de
    // tangence. L'intrados se referme sur le bord de fuite, sans plan noir.
    function lame(profil, seuil) {
      for (const cote of [-1, 1]) {
        const bord = .815;
        const point = ([x, y], t) => {
          const z = cote * (.052 + t * (bord - .052));
          return [x + .044 * (1 - (z / bord) ** 2), y + Math.abs(z) * .008, z];
        };
        for (let j = 0; j < profil.length; j++) for (let i = 0; i < 10; i++) {
          const p = profil[j], q = profil[(j + 1) % profil.length];
          const a = point(p, i / 10), b = point(q, i / 10);
          const c = point(q, (i + 1) / 10), d = point(p, (i + 1) / 10);
          const lot = j < 5 ? levres : j < seuil ? aile : dessous;
          if (cote > 0) lot.push([a, b, c], [a, c, d]);
          else lot.push([a, c, b], [a, d, c]);
        }
      }
    }
    lame([[2.087,.146],[2.092,.149],[2.095,.154],[2.095,.160],[2.092,.165],[2.087,.169],
      [2.073,.172],[2.044,.176],[2.012,.181],[1.967,.189],[1.935,.193],
      [1.935,.188],[1.972,.174],[2.030,.156],[2.073,.146]], 10);
    lame([[2.010,.194],[2.017,.196],[2.020,.201],[2.020,.206],[2.017,.210],[2.012,.213],
      [1.996,.218],[1.964,.227],[1.930,.238],[1.901,.248],
      [1.901,.243],[1.943,.220],[1.976,.203],[1.997,.196]], 9);
    // Dérive de 9 mm, coins arrondis et chant apparent sur toute la hauteur.
    for (const z of [.815, -.815]) {
      const bord = [[1.753,.082],[1.761,.081],[2.080,.106],[2.091,.109],[2.098,.116],
        [2.098,.181],[2.094,.192],[2.085,.202],[2.068,.213],[1.809,.332],
        [1.798,.334],[1.789,.330],[1.783,.321],[1.749,.091]];
      const face = (i, dz) => [...bord[i % bord.length], z + dz];
      for (let i = 0; i < bord.length; i++) {
        const a = face(i, -.0045), b = face(i + 1, -.0045), c = face(i + 1, .0045), d = face(i, .0045);
        chants.push([a, b, c], [a, c, d]);
        (z < 0 ? panneaux : dessous).push([a, [1.856, .172, z - .0045], b]);
        (z > 0 ? panneaux : dessous).push([d, c, [1.856, .172, z + .0045]]);
      }
    }
    ajouter('avant-lames', C.lisser(aile, 65));
    ajouter('avant-levres', C.lisser(levres, 65));
    ajouter('avant-fente', C.lisser(dessous, 65));
    ajouter('avant-derives', C.lisser(panneaux.concat(chants), 65));

    // Resserrement progressif sur les 34 derniers centimètres du nez. La
    // pointe plonge de 15 mm. La doublure et les joints suivent la même peau.
    for (const nom of ['goutte-claire', 'goutte-dedans', 'joints', 'eclats']) {
      const f = B.voiture.FORMES['robe-' + nom];
      if (!f) continue;
      const tri = [];
      for (const t of f.tri) {
        const points = [], normales = [];
        for (let i = 0; i < 3; i++) {
          const [x, y, z] = t[i].map((v, k) => f.centre[k] + v * f.taille[k]);
          // Les anciens éclats des lames ne doivent pas rester suspendus.
          if (nom === 'eclats' && x > 1.56 && Math.abs(z) > .212) break;
          const u = Math.max(0, (x - 1.83) / .342), q = u * u;
          const sy = 1 - .09 * q, sz = 1 - .12 * q;
          const hauteur = .015 + .09 * (y - .145);
          points.push([x + .035 * q, y - hauteur * q, z * sz]);
          // Inverse transposée pour ne pas casser le reflet sur le galbe.
          const [nx, ny, nz] = t[i + 3].map((v, k) => v / f.taille[k]);
          const dq = 2 * u / .342;
          normales.push([(nx + dq * (hauteur * ny / sy + .12 * z * nz / sz)) / (1 + .035 * dq), ny / sy, nz / sz]);
        }
        if (points.length === 3) tri.push([...points, ...normales]);
      }
      ajouter(nom, tri);
    }
    carrosseries.add(renderer);
  }

  // Appel explicite, avant create(), exclusivement depuis la branche ?menus=ferroview.
  function enregistrer(renderer) {
    if (!renderer || typeof renderer.forme !== 'function') throw new TypeError('Registre FERRO absent');
    if (registres.has(renderer)) return false;
    const forme = ruban();
    for (let i = 0; i < PANNEAUX; i++) renderer.forme(PREFIXE + 'panneau-' + i, forme);
    // Les dessous ont leur propre réserve : seules les plaques épaisses en portent un.
    const dessous = jupe();
    for (let i = 0; i < PANNEAUX; i++) renderer.forme(PREFIXE + 'dessous-' + i, dessous);
    const t = traceInitiale();
    for (const type of ['route', 'bordures', 'socle']) renderer.forme(PREFIXE + 'trace-' + type, t[type]);
    for (const cote of [-1, 1]) for (const type of ['route', 'bordures']) renderer.forme(PREFIXE + 'voisin-' + cote + '-' + type, t[type]);
    const initiale = face([-.5, 0, -.5], [0, 0, .5], [.5, 0, -.5]);
    for (const cote of [-1, 1]) renderer.forme(PREFIXE + 'voisin-' + cote + '-sol', Array(SOL_VOISIN).fill(initiale));
    renderer.forme(PREFIXE + 'glissieres', Array(GLISSIERES_ILE).fill(initiale));
    renderer.forme(PREFIXE + 'ile-sol', Array(ILE_SOL).fill(initiale));
    renderer.forme(PREFIXE + 'ile-tranche', Array(ILE_TRANCHE).fill(initiale));
    B.ferroviewPneus?.enregistrer(renderer);
    B.ferroviewDecor?.enregistrer(renderer);
    if (B.ferroviewVoiture) {
      B.ferroviewVoiture.enregistrer(renderer);
      monoplaceAccueil(renderer);
    }
    registres.add(renderer);
    return true;
  }
  B.ferroviewGeometrie = { pieceAccueil: nom => accueil.get(nom), enregistrerMonoplace: monoplaceAccueil, trianglesMonoplace: shape => surfacesMonoplace.get(shape), enveloppeConvexe, PANNEAUX, CONTOUR, SEGMENTS_TRACE, ILE_SOL, ILE_TRANCHE, ILE_ARBRES, PREFIXE, enregistrer, ruban, jupe, aplatir, axes, cadre, projeter, angles,
    traceCircuit, apercuVoisin, glissieresIle, ileCircuit, presentationCircuit, echantillonnerContour };
})(globalThis.BITUME = globalThis.BITUME || {});
