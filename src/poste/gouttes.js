/* BITUME — pluie fine déposée, en mètres, sans état partagé ni dépendance au rendu.
   creer({surfaces, densite=6500, graine=1, oeil=[-.61,.779,0], niveau='auto'})
   Perles : diamètre 1–4 mm, hauteur = .35 rayon ; quelques coulures de 10–40 mm.
   Corps sombre et petit éclat côté soleil dans deux maillages par support,
   noms des corps et groupes conservés. Le dessous reste ouvert au contact.
   niveau 12/32 conservé ; auto simplifie les perles sous-pixel à 6 triangles,
   sans jamais grossir leur diamètre. Budget, éclats inclus : 14 000 triangles.
   Au plus 20 000 propositions, arrêt géométrique et jamais selon l'horloge. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const { sin, cos, sqrt, hypot, pow, max, min, floor, ceil, imul } = Math;
  const BUDGET = 14000, FOCALE = 1314, CELLULE = .045, TAU = 2 * Math.PI;
  const SOLEIL = [.35, .78, .52]; // Soleil de la référence, en haut à droite du poste.
  const fini3 = p => p && p.length >= 3 && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[2]);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unite = (a, repli = [0, 1, 0]) => { const l = hypot(...a); return l > 1e-12 && Number.isFinite(l) ? a.map(v => v / l) : repli.slice(); };
  const decale = (p, n, d) => [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d];
  const cle = (x, y, z) => imul(x, 73856093) ^ imul(y, 19349663) ^ imul(z, 83492791);
  const CERCLES = {};
  for (const compte of [3, 4, 6, 8]) {
    CERCLES[compte] = Array.from({ length: compte }, (_, j) => [cos(j * TAU / compte), sin(j * TAU / compte)]);
  }

  function hasard(graine) {
    let s = Number.isFinite(graine) ? graine >>> 0 : 1;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = imul(s ^ s >>> 15, 1 | s);
      t ^= t + imul(t ^ t >>> 7, 61 | t);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function profil(surface) {
    const nom = String(surface.nom || '').toLowerCase();
    if (/pneu|gomme|caoutchouc|slick|roulement/.test(nom)) return [.28, false];
    if (/chrome|m[eé]tal|jante|visserie|r[eé]tro|jonc|tube/.test(nom)) return [.18, false];
    return [/capot|coque|flanc|carros|ponton/.test(nom) ? 1.15 : .9, true];
  }

  function tangente(n, direction) {
    const d = dot(n, direction), t = direction.map((v, i) => v - d * n[i]);
    return hypot(...t) > 1e-8 ? unite(t) : unite(cross(n, Math.abs(n[2]) < .9 ? [0, 0, 1] : [1, 0, 0]));
  }

  // Calotte parabolique aplatie. Le contour ne dépend ni de l'œil ni du détail.
  function perle(p, n, rayon, detail, angle, etroit) {
    const t0 = tangente(n, [-1, 0, 0]), s0 = cross(n, t0);
    const t = t0.map((v, i) => v * cos(angle) + s0[i] * sin(angle)), s = cross(n, t);
    const a = rayon, b = rayon * etroit, h = .35 * rayon, points = [], normales = [], tri = [];
    function sommet(u, v) {
      const z = h * max(0, 1 - u * u - v * v);
      points.push(p.map((q, i) => q + t[i] * a * u + s[i] * b * v + n[i] * z));
      normales.push(unite(n.map((q, i) => q + t[i] * 2 * h * u / a + s[i] * 2 * h * v / b)));
      return points.length - 1;
    }
    function anneau(compte, r) {
      const debut = points.length;
      for (const c of CERCLES[compte]) sommet(r * c[0], r * c[1]);
      return { debut, compte };
    }
    const face = (a, b, c) => tri.push([points[a], points[b], points[c], normales[a], normales[b], normales[c]]);
    function relier(exterieur, interieur) {
      const m = interieur.compte, o = exterieur.debut, q = interieur.debut;
      for (let j = 0; j < m; j++) {
        const k = (j + 1) % m;
        if (exterieur.compte === m) {
          face(q + j, o + j, o + k); face(q + j, o + k, q + k);
        } else {
          const a0 = o + 2 * j, a1 = a0 + 1, a2 = o + (2 * j + 2) % (2 * m);
          face(q + j, a0, a1); face(q + j, a1, q + k); face(q + k, a1, a2);
        }
      }
    }
    let coeur = anneau(detail === 32 ? 8 : 6, 1);
    if (detail > 6) {
      const milieu = anneau(detail === 32 ? 8 : 3, detail === 32 ? .64 : .48);
      relier(coeur, milieu); coeur = milieu;
      if (detail === 32) { const haut = anneau(4, .28); relier(coeur, haut); coeur = haut; }
    }
    const pole = sommet(0, 0);
    for (let j = 0; j < coeur.compte; j++) face(pole, coeur.debut + j, coeur.debut + (j + 1) % coeur.compte);
    return tri;
  }

  // Intersection locale pour que les filets longs épousent la coque courbe et
  // s'arrêtent aux vrais bords du support, sans couture aux arêtes de triangles.
  function surSurface(p, n, supports) {
    let meilleur = .008, resultat = null;
    for (const s of supports) {
      const den = dot(n, s.face);
      if (den < .35) continue;
      const d = dot(sub(s.t[0], p), s.face) / den;
      if (Math.abs(d) > meilleur) continue;
      const q = decale(p, n, d), w = sub(q, s.t[0]);
      const wu = dot(w, s.u), wv = dot(w, s.v);
      const b = (s.vv * wu - s.uv * wv) / s.det, c = (s.uu * wv - s.uv * wu) / s.det;
      if (b < -1e-8 || c < -1e-8 || b + c > 1 + 1e-8) continue;
      const normale = unite(s.ns[0].map((v, i) => v * (1 - b - c) + s.ns[1][i] * b + s.ns[2][i] * c), n);
      meilleur = Math.abs(d); resultat = { p: q, n: normale };
    }
    return resultat;
  }

  function coulure(p, n, rayon, longueur, supports) {
    const t = tangente(n, [-1, -.45, 0]), s = cross(n, t), points = [], faces = [];
    function sommet(u, v) {
      const enveloppe = sqrt(max(0, 4 * u * (1 - u)));
      const largeur = rayon * enveloppe * (.73 + .24 * cos(6 * Math.PI * u + .3)) * (.88 + .12 * u);
      const base = p.map((q, i) => q + t[i] * (u - .5) * longueur + s[i] * largeur * v);
      const pose = surSurface(base, n, supports);
      if (!pose) return false;
      points.push(decale(pose.p, pose.n, .35 * largeur * (1 - v * v)));
      return true;
    }
    if (!sommet(0, 0)) return null;
    for (const u of [.06, .16, .28, .40, .53, .66, .80, .92]) {
      for (const v of [-1, 0, 1]) if (!sommet(u, v)) return null;
    }
    if (!sommet(1, 0)) return null;
    faces.push([0, 1, 2], [0, 2, 3]);
    for (let i = 0; i < 7; i++) {
      const a = 1 + i * 3, b = a + 3;
      for (let j = 0; j < 2; j++) faces.push([a + j, b + j, b + j + 1], [a + j, b + j + 1, a + j + 1]);
    }
    faces.push([22, 25, 23], [23, 25, 24]);
    const ns = points.map(() => [0, 0, 0]);
    for (const [a, b, c] of faces) {
      const normale = cross(sub(points[b], points[a]), sub(points[c], points[a]));
      for (const i of [a, b, c]) for (let j = 0; j < 3; j++) ns[i][j] += normale[j];
    }
    const normales = ns.map(v => unite(v, n));
    return faces.map(([a, b, c]) => [points[a], points[b], points[c], normales[a], normales[b], normales[c]]);
  }

  // Petit losange posé SUR les triangles, avec 6 µm de séparation contre le
  // conflit de profondeur. Il couvre moins de 4 % de la perle, jamais tout son dos.
  function eclat(tri, p, n, rayon, longueur, oeil) {
    if (dot(n, SOLEIL) <= .04) return [];
    const vue = unite(sub(oeil, p)), demi = SOLEIL.map((v, i) => v + vue[i]);
    let t = tangente(n, demi);
    // Le demi-vecteur rend l'éclat visible en incidence rasante tout en restant
    // dans l'hémisphère du soleil ; seule cette facette dépend de l'œil.
    if (dot(t, SOLEIL) < 0) t = tangente(n, SOLEIL);
    const s = cross(n, t), courant = tangente(n, [-1, -.45, 0]);
    const centre = decale(decale(p, t, rayon * .32), courant, longueur * .27);
    function dessus(q) {
      const x = dot(sub(q, p), t), y = dot(sub(q, p), s);
      for (const f of tri) {
        const uv = f.slice(0, 3).map(v => [dot(sub(v, p), t), dot(sub(v, p), s)]);
        const ax = uv[1][0] - uv[0][0], ay = uv[1][1] - uv[0][1], bx = uv[2][0] - uv[0][0], by = uv[2][1] - uv[0][1];
        const det = ax * by - ay * bx;
        if (Math.abs(det) < 1e-20) continue;
        const b = ((x - uv[0][0]) * by - (y - uv[0][1]) * bx) / det;
        const c = (ax * (y - uv[0][1]) - ay * (x - uv[0][0])) / det;
        if (b < -1e-8 || c < -1e-8 || b + c > 1 + 1e-8) continue;
        const nn = unite(f[3].map((v, i) => v * (1 - b - c) + f[4][i] * b + f[5][i] * c), n);
        const pp = f[0].map((v, i) => v * (1 - b - c) + f[1][i] * b + f[2][i] * c);
        return { p: decale(pp, nn, .000006), n: nn };
      }
      return null;
    }
    const points = [decale(centre, t, rayon * .23), decale(centre, s, rayon * .19), decale(centre, t, -rayon * .23), decale(centre, s, -rayon * .19)].map(dessus);
    if (points.some(p => !p)) return [];
    return [[0, 1, 2], [0, 2, 3]].map(ids => [...ids.map(i => points[i].p), ...ids.map(i => points[i].n)]);
  }

  // Distance entre capsules : une coulure ne chasse pas les perles dans un
  // disque de 40 mm ; seules sa largeur et sa trajectoire occupent la surface.
  function distance2(a, b) {
    const u = sub(a.b, a.a), v = sub(b.b, b.a), w = sub(a.a, b.a);
    const aa = dot(u, u), bb = dot(v, v), uv = dot(u, v), uw = dot(u, w), vw = dot(v, w);
    let s = 0, t = 0;
    if (aa <= 1e-20) t = bb <= 1e-20 ? 0 : max(0, min(1, vw / bb));
    else if (bb <= 1e-20) s = max(0, min(1, -uw / aa));
    else {
      const den = aa * bb - uv * uv;
      s = den > 1e-20 ? max(0, min(1, (uv * vw - uw * bb) / den)) : 0;
      t = (uv * s + vw) / bb;
      if (t < 0) { t = 0; s = max(0, min(1, -uw / aa)); }
      else if (t > 1) { t = 1; s = max(0, min(1, (uv - uw) / aa)); }
    }
    return w.reduce((d, x, i) => d + (x + s * u[i] - t * v[i]) ** 2, 0);
  }

  function creer(options = {}) {
    options = options || {};
    const surfaces = Array.isArray(options.surfaces) ? options.surfaces : [];
    const densite = options.densite === undefined ? 6500 : options.densite, echelle = options.echelle > 0 && options.echelle < 8 ? options.echelle : 1;
    // budget : triangles admis ; visibles : ne sème que les faces tournées vers l'œil (le poste ne bouge pas sous lui).
    const budget = options.budget > 0 ? options.budget : BUDGET, visibles = options.visibles === true;
    if (!(Number.isFinite(densite) && densite > 0) || !surfaces.length) return [];
    const oeil = fini3(options.oeil) ? options.oeil : [-.61, .779, 0];
    const alea = hasard(options.graine), candidats = [], parSurface = [], sorties = [], maillages = new Map();
    let aire = 0;
    for (let si = 0; si < surfaces.length; si++) {
      const surface = surfaces[si];
      if (!surface || !Array.isArray(surface.tri)) continue;
      const pr = profil(surface), support = { triangles: [], bas: Infinity, haut: -Infinity };
      parSurface[si] = support;
      for (const t of surface.tri) {
        if (!t || !fini3(t[0]) || !fini3(t[1]) || !fini3(t[2])) continue;
        const u = sub(t[1], t[0]), v = sub(t[2], t[0]), g = cross(u, v), l = hypot(...g);
        if (!(l > 1e-14 && Number.isFinite(l))) continue;
        const face = g.map(x => x / l), ns = [3, 4, 5].map(i => fini3(t[i]) ? unite(t[i], face) : face);
        if (max(ns[0][1], ns[1][1], ns[2][1]) < 0) continue;
        const uu = dot(u, u), uv = dot(u, v), vv = dot(v, v), det = uu * vv - uv * uv;
        if (!(det > 0 && Number.isFinite(det))) continue;
        aire += l * .5 * pr[0];
        if (!Number.isFinite(aire)) return [];
        const candidat = { t, ns, face, pr, si, u, v, uu, uv, vv, det, fin: aire };
        candidats.push(candidat); support.triangles.push(candidat);
        for (let i = 0; i < 3; i++) { support.bas = min(support.bas, t[i][1]); support.haut = max(support.haut, t[i][1]); }
      }
    }
    if (!candidats.length) return [];
    const cellules = new Map(), poses = [], essais = min(visibles ? 160000 : 20000, ceil(aire * densite));
    let triangles = 0;
    for (let essai = 0; essai < essais && triangles + 8 <= budget; essai++) {
      const choix = alea() * aire;
      let lo = 0, hi = candidats.length - 1;
      while (lo < hi) { const mi = (lo + hi) >>> 1; if (candidats[mi].fin <= choix) lo = mi + 1; else hi = mi; }
      const support = candidats[lo], t = support.t, ns = support.ns, surface = parSurface[support.si];
      const racine = sqrt(alea()), b = racine * alea(), a = 1 - racine, c = racine - b;
      const n = unite(ns[0].map((v, i) => a * v + b * ns[1][i] + c * ns[2][i]), support.face);
      const p = t[0].map((v, i) => a * v + b * t[1][i] + c * t[2][i]);
      const haut = surface.haut - surface.bas > .001 ? (p[1] - surface.bas) / (surface.haut - surface.bas) : 1;
      const exposition = (.18 + .82 * n[1] * n[1]) * (support.pr[1] ? .32 + .68 * max(n[1], haut) : 1);
      if (n[1] < 0 || !fini3(p) || alea() >= exposition) continue;
      if (visibles && dot(n, sub(oeil, p)) < .06 * hypot(...sub(oeil, p))) continue;
      const rayon = echelle * (.0005 + .0015 * pow(alea(), 2.8)), angle = alea() * TAU, etroit = .90 + .10 * alea();
      let longueur = support.pr[1] && alea() < .045 ? .010 + .030 * alea() : 0;
      const courant = tangente(n, [-1, -.45, 0]);
      const pose = { a: decale(p, courant, -longueur * .5), b: decale(p, courant, longueur * .5), r: rayon };
      const ix = floor(p[0] / CELLULE), iy = floor(p[1] / CELLULE), iz = floor(p[2] / CELLULE);
      let libre = true;
      voisinage: for (let x = ix - 1; x <= ix + 1; x++) for (let y = iy - 1; y <= iy + 1; y++) for (let z = iz - 1; z <= iz + 1; z++) {
        let j = cellules.get(cle(x, y, z));
        while (j !== undefined) {
          const q = poses[j], ecart = rayon + q.r + .00012;
          if (distance2(pose, q) < ecart * ecart) { libre = false; break voisinage; }
          j = q.suivant;
        }
      }
      if (!libre) continue;
      const distance = hypot(p[0] - oeil[0], p[1] - oeil[1], p[2] - oeil[2]);
      const pixels = 2 * rayon * FOCALE / max(distance, .001);
      const detail = options.niveau === 32 ? 32 : options.niveau === 12 ? 12 : pixels >= 4 ? 32 : pixels >= 1.7 ? 12 : 6;
      let corps = longueur ? coulure(p, n, rayon, longueur, surface.triangles) : null;
      if (!corps) { longueur = 0; pose.a = p; pose.b = p; corps = perle(p, n, rayon, detail, angle, etroit); }
      const reflet = eclat(corps, p, n, rayon, longueur, oeil), cout = corps.length + reflet.length;
      if (triangles + cout > budget) continue;
      const k = cle(ix, iy, iz); pose.suivant = cellules.get(k); poses.push(pose); cellules.set(k, poses.length - 1);
      let pieces = maillages.get(support.si);
      if (!pieces) {
        const source = surfaces[support.si], nom = 'gouttes-' + (source.nom || support.si) + '-' + support.si;
        pieces = [
          { nom, tri: [], mat: 1.25, couleur: [.20, .19, .18], groupe: source.groupe, support: support.si },
          { nom: nom + '-eclats', tri: [], mat: 1.25, couleur: [.78, .74, .66], groupe: source.groupe }
        ];
        maillages.set(support.si, pieces); sorties.push(...pieces);
      }
      pieces[0].tri.push(...corps); pieces[1].tri.push(...reflet); triangles += cout;
    }
    return sorties.filter(p => p.tri.length);
  }

  B.poste.gouttes = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
