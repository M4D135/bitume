/* BITUME — géométrie procédurale de l'essai FerroView. Aucun enregistrement au chargement. */
(function (B) {
  'use strict';
  const PANNEAUX = 80, CONTOUR = 32, SEGMENTS_TRACE = 192;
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
      let trouve = false;
      for (let i = 0; i < restants.length; i++) {
        const a = restants[(i + restants.length - 1) % restants.length], b = restants[i], c = restants[(i + 1) % restants.length];
        if (cote(points[a], points[b], points[c]) <= 1e-12) continue;
        const occupe = restants.some(j => j !== a && j !== b && j !== c &&
          cote(points[a], points[b], points[j]) >= -1e-12 && cote(points[b], points[c], points[j]) >= -1e-12 && cote(points[c], points[a], points[j]) >= -1e-12);
        if (occupe) continue;
        triangles.push([a, b, c]); restants.splice(i, 1); trouve = true; break;
      }
      // Les contours de l'UI sont simples ; un contour croisé n'est jamais envoyé au GPU.
      if (!trouve) throw new RangeError('Contour FerroView croisé ou dégénéré');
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
    const biseau = Math.min(Number(options.bevel) || 2.6, largeur * .12, hauteur * .12);
    const bombement = x => .18 * (1 - 4 * x * x);
    const devant = contour.map(([x, y]) => [x * (1 - 2 * biseau / largeur), y * (1 - 2 * biseau / hauteur), .32 + bombement(x)]);
    const bord = contour.map(([x, y]) => [x, y, .08 + bombement(x)]);
    const dos = contour.map(([x, y]) => [x * .998, y * .998, -.5 + bombement(x)]);
    const triangles = [];
    for (const [a, b, c] of trianguler(contour)) {
      triangles.push(face(devant[a], devant[b], devant[c]), face(dos[c], dos[b], dos[a]));
    }
    for (let i = 0; i < CONTOUR; i++) {
      const j = (i + 1) % CONTOUR;
      triangles.push(face(devant[i], bord[i], bord[j]), face(devant[i], bord[j], devant[j]),
        face(bord[i], dos[i], dos[j]), face(bord[i], dos[j], bord[j]));
    }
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
  // Appel explicite, avant create(), exclusivement depuis la branche ?menus=ferroview.
  function enregistrer(renderer) {
    if (!renderer || typeof renderer.forme !== 'function') throw new TypeError('Registre FERRO absent');
    if (registres.has(renderer)) return false;
    const forme = ruban();
    for (let i = 0; i < PANNEAUX; i++) renderer.forme(PREFIXE + 'panneau-' + i, forme);
    const t = traceInitiale();
    for (const type of ['route', 'bordures', 'socle']) renderer.forme(PREFIXE + 'trace-' + type, t[type]);
    registres.add(renderer);
    return true;
  }
  B.ferroviewGeometrie = { PANNEAUX, CONTOUR, SEGMENTS_TRACE, PREFIXE, enregistrer, ruban, aplatir, axes, cadre, projeter, angles, traceCircuit, echantillonnerContour };
})(globalThis.BITUME = globalThis.BITUME || {});
