/* Pin parasol méditerranéen — mètres, x avant / y haut / z droite.
 * La silhouette et les fourches sont tirées une fois par graine, avant le LOD.
 * Les volumes d'aiguilles restent fermés : ni billboards ni textures à charger.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = Math.PI * 2;
  const addition = (a, b) => a.map((v, i) => v + b[i]);
  const difference = (a, b) => a.map((v, i) => v - b[i]);
  const fois = (a, k) => a.map(v => v * k);
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unite = a => fois(a, 1 / (Math.hypot(...a) || 1));
  const melange = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  function hasard(graine) {
    let s = graine >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let n = Math.imul(s ^ (s >>> 15), s | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }

  function repere(axe) {
    const u = unite(croix(axe, Math.abs(axe[2]) < .9 ? [0, 0, 1] : [0, 1, 0]));
    return [u, unite(croix(axe, u))];
  }

  // Normales partagées sur chaque peau, même entre deux bandes de matière.
  function maillage(piece, points, faces) {
    const normales = points.map(() => [0, 0, 0]);
    for (const [a, b, c] of faces) {
      const n = unite(croix(difference(points[b], points[a]), difference(points[c], points[a])));
      const ids = [a, b, c];
      for (let k = 0; k < 3; k++) {
        const i = ids[k];
        const e = unite(difference(points[ids[(k + 1) % 3]], points[i]));
        const f = unite(difference(points[ids[(k + 2) % 3]], points[i]));
        const angle = Math.acos(Math.max(-1, Math.min(1, produit(e, f))));
        normales[i] = addition(normales[i], fois(n, angle));
      }
    }
    const ns = normales.map(unite);
    for (const [a, b, c] of faces) piece.tri.push([points[a], points[b], points[c], ns[a], ns[b], ns[c]]);
  }

  function face(piece, a, b, c) {
    const n = unite(croix(difference(b, a), difference(c, a)));
    piece.tri.push([a, b, c, n, n, n]);
  }

  function tube(piece, centres, rayons, cotes, cannelure = 0, sol = false) {
    const points = [], faces = [];
    let precedent;
    for (let j = 0; j < centres.length; j++) {
      const axe = unite(difference(centres[Math.min(j + 1, centres.length - 1)], centres[Math.max(j - 1, 0)]));
      // Transport continu du repère : aucune torsion au passage près d'un axe.
      const u = precedent ? unite(difference(precedent, fois(axe, produit(precedent, axe)))) : repere(axe)[0];
      const v = unite(croix(axe, u));
      precedent = u;
      for (let i = 0; i < cotes; i++) {
        const a = i * TAU / cotes;
        const r = rayons[j] * (1 + cannelure * Math.cos(5 * a + j * .21));
        const p = addition(centres[j], fois(addition(fois(u, Math.cos(a)), fois(v, Math.sin(a))), r));
        if (sol && j === 0) p[1] = 0;
        points.push(p);
      }
    }
    for (let j = 0; j < centres.length - 1; j++) for (let i = 0; i < cotes; i++) {
      const a = j * cotes + i, b = j * cotes + (i + 1) % cotes;
      faces.push([a, b, a + cotes], [b, b + cotes, a + cotes]);
    }
    maillage(piece, points, faces);
    // Les coupes ont leurs normales propres, sans arrondir le contact au sol.
    const dernier = (centres.length - 1) * cotes;
    for (let i = 0; i < cotes; i++) {
      const suivant = (i + 1) % cotes;
      face(piece, centres[0], points[suivant], points[i]);
      face(piece, centres[centres.length - 1], points[dernier + i], points[dernier + suivant]);
    }
  }

  function courbe(a, b, c, d, nombre) {
    const points = [];
    for (let i = 0; i < nombre; i++) {
      const t = i / (nombre - 1), s = 1 - t;
      points.push(a.map((v, k) => v * s * s * s + 3 * b[k] * s * s * t + 3 * c[k] * s * t * t + d[k] * t * t * t));
    }
    return points;
  }

  function lobe(piece, l, cotes, bandes) {
    const points = [[l.c[0], l.c[1] + l.r[1], l.c[2]]], faces = [];
    for (let j = 1; j < bandes; j++) {
      // Le niveau moyen garde un épaulement arrondi, sans flanc cylindrique.
      const b = Math.PI * (bandes === 3 ? [0, .28, .66, 1][j] : j / bandes), sb = Math.sin(b);
      for (let i = 0; i < cotes; i++) {
        const a = TAU * i / cotes;
        const grain = 1 + .095 * Math.sin(3 * a + l.phase) * sb + .045 * Math.cos(5 * a - b * 2 + l.phase);
        const x = l.r[0] * sb * Math.cos(a) * grain, z = l.r[2] * sb * Math.sin(a) * grain;
        points.push([l.c[0] + x * Math.cos(l.angle) - z * Math.sin(l.angle),
          l.c[1] + l.r[1] * Math.cos(b) + .05 * Math.sin(3 * a + l.phase) * sb,
          l.c[2] + x * Math.sin(l.angle) + z * Math.cos(l.angle)]);
      }
    }
    const bas = points.length;
    points.push([l.c[0], l.c[1] - l.r[1], l.c[2]]);
    for (let i = 0; i < cotes; i++) {
      const k = (i + 1) % cotes;
      faces.push([0, 1 + k, 1 + i]);
      for (let j = 0; j < bandes - 2; j++) {
        const a = 1 + j * cotes + i, b = 1 + j * cotes + k;
        faces.push([a, b, a + cotes], [b, b + cotes, a + cotes]);
      }
      const fin = 1 + (bandes - 2) * cotes;
      faces.push([fin + i, fin + k, bas]);
    }
    // L'axe paramétrique est y : remettre toutes les faces vers l'extérieur.
    for (const f of faces) {
      const [a, b, c] = f.map(i => points[i]);
      if (produit(croix(difference(b, a), difference(c, a)), difference(a, l.c)) < 0) [f[1], f[2]] = [f[2], f[1]];
    }
    maillage(piece, points, faces);
    return faces.map(f => f.map(i => points[i]));
  }

  // Enveloppe lointaine commune, festonnée autour des sept charpentières.
  // Trois anneaux conservent les vides sous les branches sans feuilles en losange.
  function ombrelle(piece, centre, phase) {
    const points = [[centre[0] - .12, 12, centre[2] + .1]], faces = [], cotes = 14;
    for (let j = 0; j < 3; j++) for (let i = 0; i < cotes; i++) {
      const a = phase + TAU * i / cotes;
      const rayon = (i % 2 ? 4.64 : 5.18) * [ .66, 1, .73 ][j];
      points.push([centre[0] + Math.cos(a) * rayon,
        [11.53, 10.77, 10.18][j] + Math.sin(a * 3 + phase) * .10,
        centre[2] + Math.sin(a) * rayon * .97]);
    }
    const bas = points.length;
    points.push([centre[0], 10.0, centre[2]]);
    for (let i = 0; i < cotes; i++) {
      const k = (i + 1) % cotes;
      faces.push([0, k + 1, i + 1]);
      for (let j = 0; j < 2; j++) {
        const a = 1 + j * cotes + i, b = 1 + j * cotes + k;
        faces.push([a, b, a + cotes], [b, b + cotes, a + cotes]);
      }
      faces.push([1 + 2 * cotes + i, 1 + 2 * cotes + k, bas]);
    }
    maillage(piece, points, faces);
  }

  // Une aiguille est un volume triangulaire effilé, fermé à sa naissance.
  function aiguille(piece, depart, direction, longueur, rayon) {
    const d = unite(direction), [u, v] = repere(d);
    if (d[1] > 0) longueur = Math.min(longueur, (12 - depart[1] - rayon) / d[1]);
    const bout = addition(depart, fois(d, longueur));
    const points = [], ns = [];
    for (let k = 0; k < 3; k++) {
      const r = addition(fois(u, Math.cos(TAU * k / 3)), fois(v, Math.sin(TAU * k / 3)));
      points.push(addition(depart, fois(r, rayon)));
      ns.push(unite(addition(r, fois(d, rayon / longueur))));
    }
    for (let k = 0; k < 3; k++) {
      const j = (k + 1) % 3;
      piece.tri.push([points[k], points[j], bout, ns[k], ns[j], d]);
    }
    face(piece, points[0], points[2], points[1]);
  }

  function creer(options) {
    options = options || {};
    const graine = Number.isFinite(options.graine) ? options.graine >>> 0 : 33;
    const niveau = Number.isFinite(options.niveau) ? Math.max(0, Math.min(2, Math.floor(options.niveau))) : 0;
    const rng = hasard(graine), pieces = [];
    function piece(nom, mat, couleur) {
      const p = { nom: 'poste-pin-parasol-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'pin-parasol' };
      pieces.push(p); return p;
    }
    const tronc = piece('tronc', 7, [.115, .052, .028]);
    const branches = piece('branches', 7, [.145, .070, .037]);
    const ecaille = [[.205, .085, .037], [.165, .069, .034], [.151, .087, .050]].map((c, i) => piece('ecorce-' + i, 18.125, c));
    const verts = [[.027, .049, .023], [.040, .069, .032], [.052, .086, .038], [.033, .061, .029]];
    const feuillage = verts.map((c, i) => piece('houppier-' + i, 27, c));
    const aiguilles = [[.061, .105, .042], [.042, .080, .033], [.079, .112, .049]].map((c, i) => piece('aiguilles-' + i, 27, c));
    const orientation = .25 + rng() * .5, penchant = 1.65 + rng() * .35, phase = rng() * TAU;
    const co = Math.cos(orientation), si = Math.sin(orientation);
    const axe = t => {
      const x = penchant * (t * .65 + t * t * .35), z = .24 * Math.sin(Math.PI * t);
      return [x * co - z * si, 10.77 * t, x * si + z * co];
    };
    const rayonTronc = t => .37 * (1 - .74 * t) + .14 * Math.exp(-t * 22);
    const centre = axe(.93);
    const lobes = [], groupes = [];
    // Un squelette identique aux trois niveaux : sept charpentières et leurs bouquets.
    for (let i = 0; i < 7; i++) {
      const a = phase + TAU * i / 7 + (rng() - .5) * .17;
      const r = 3.05 + rng() * .40, h = 10.77 + rng() * .22;
      const g = { a, r, h, depart: .63 + rng() * .16, teinte: i % 4, lobes: [] };
      for (let j = 0; j < 4; j++) {
        const dr = [-.67, .9, .18, .18][j] + (rng() - .5) * .23;
        const dt = [.03, -.12, .98, -.98][j] + (rng() - .5) * .35;
        const rayon = .96 + rng() * .26, hauteur = .53 + rng() * .17;
        const haut = 11.86 - .035 * (r + dr) * (r + dr) + (rng() - .5) * .14;
        const l = { c: [centre[0] + Math.cos(a) * (r + dr) - Math.sin(a) * dt,
          haut - hauteur, centre[2] + Math.sin(a) * (r + dr) + Math.cos(a) * dt],
        r: [rayon * (j === 1 ? 1.13 : 1), hauteur, rayon], angle: a + (rng() - .5), phase: rng() * TAU, teinte: Math.floor(rng() * 4) };
        g.lobes.push(l); lobes.push(l);
      }
      groupes.push(g);
    }
    const central = { c: [centre[0] - .12, 11.27, centre[2] + .10], r: [1.73, .73, 1.61], angle: phase, phase, teinte: 2 };
    lobes.push(central);

    const n = [18, 7, 4][niveau], tc = [], rr = [];
    for (let i = 0; i < n; i++) { const t = i / (n - 1); tc.push(axe(t)); rr.push(rayonTronc(t)); }
    tube(tronc, tc, rr, [12, 8, 5][niveau], niveau === 0 ? .065 : .025, true);
    if (niveau < 2) for (let i = 0; i < (niveau === 0 ? 5 : 3); i++) {
      const a = phase + i * TAU / 5;
      const d = [Math.cos(a), 0, Math.sin(a)];
      const pts = [addition(fois(d, .89), [0, .075, 0]), addition(fois(d, .47), [0, .18, 0]), axe(.055)];
      if (niveau === 1) pts.splice(1, 1);
      tube(tronc, pts, niveau === 0 ? [.055, .15, .20] : [.06, .20], niveau === 0 ? 5 : 3);
    }
    groupes.forEach((g, i) => {
      if (niveau === 2 && i !== 0 && i !== 2 && i !== 5) return;
      const a = axe(g.depart), bout = [centre[0] + Math.cos(g.a) * g.r, g.h - .35, centre[2] + Math.sin(g.a) * g.r];
      const b = addition(a, [Math.cos(g.a) * .32, 1.15, Math.sin(g.a) * .32]);
      const c = [centre[0] + Math.cos(g.a) * g.r * .66, g.h - .48, centre[2] + Math.sin(g.a) * g.r * .66];
      const path = courbe(a, b, c, bout, [5, 3, 2][niveau]);
      const rayons = path.map((_, j) => .18 + (.046 - .18) * j / (path.length - 1));
      tube(branches, path, rayons, [7, 4, 3][niveau]);
      if (niveau === 2) return;
      for (let k = 0; k < 2; k++) {
        const l = g.lobes[k + 2], arrivee = [l.c[0], l.c[1] - l.r[1] * .18, l.c[2]];
        const depart = courbe(a, b, c, bout, 5)[3];
        const ps = courbe(depart, melange(depart, arrivee, .35), melange(depart, arrivee, .72), arrivee, niveau === 0 ? 4 : 2);
        tube(branches, ps, ps.map((_, j) => .064 - .043 * j / (ps.length - 1)), niveau === 0 ? 4 : 3);
      }
      if (niveau === 0) for (const l of g.lobes) {
        tube(branches, [bout, [l.c[0], l.c[1], l.c[2]]], [.035, .012], 3);
      }
    });

    // Plaques rousses en relief, séparées par les fissures sombres du fût.
    const erng = hasard(graine ^ 0x8c67ea21);
    if (niveau < 2) for (let j = 0; j < 24; j++) for (let i = 0; i < 8; i++) {
      const t = .026 + j * .034 + (erng() - .5) * .015;
      const a = TAU * (i + (j % 2) * .48) / 8 + (erng() - .5) * .32;
      const largeur = .24 + erng() * .13, longueur = .010 + erng() * .007;
      const choix = Math.floor(erng() * 3);
      if (niveau === 1 && (j % 8 !== 0 || i % 2 !== 0)) continue;
      const surface = (u, v, relief) => addition(axe(v), [Math.cos(u) * (rayonTronc(v) + relief), 0, Math.sin(u) * (rayonTronc(v) + relief)]);
      const points = [surface(a - largeur, t - longueur, .009), surface(a + largeur, t - longueur * .8, .009),
        surface(a + largeur * .82, t + longueur, .009), surface(a - largeur * .85, t + longueur * .9, .009),
        surface(a, t, .025)];
      const fs = [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]];
      for (const f of fs) {
        const [p, q, r] = f.map(v => points[v]);
        if (produit(croix(difference(q, p), difference(r, p)), difference(p, surface(a, t, .008))) < 0) [f[1], f[2]] = [f[2], f[1]];
      }
      maillage(ecaille[choix], points, fs);
      face(ecaille[choix], points[0], points[1], points[2]);
      face(ecaille[choix], points[0], points[2], points[3]);
    }

    if (niveau === 2) ombrelle(feuillage[1], centre, phase);
    else {
      const surfaces = [];
      for (const l of lobes) {
        const surface = [];
        if (niveau === 1) surface.push(...lobe(feuillage[l.teinte], l, 6, 3));
        else for (let k = 0; k < 2; k++) {
          const a = l.phase + Math.PI * k;
          const petit = { c: addition(l.c, [Math.cos(a) * l.r[0] * .28, (k === 0 ? .08 : -.06) * l.r[1], Math.sin(a) * l.r[2] * .28]),
            r: [l.r[0] * .81, l.r[1] * .92, l.r[2] * .81], angle: l.angle + a * .1, phase: l.phase + k, teinte: l.teinte };
          surface.push(...lobe(feuillage[(l.teinte + k) % 4], petit, 7, 4));
        }
        surfaces.push(surface.filter(f => {
          const c = fois(addition(addition(f[0], f[1]), f[2]), 1 / 3);
          const bord = Math.hypot((c[0] - l.c[0]) / l.r[0], (c[2] - l.c[2]) / l.r[2]);
          return c[1] > l.c[1] - l.r[1] * .45 && (bord > .45 || c[1] > l.c[1] + l.r[1] * .4);
        }));
      }
      const nrng = hasard(graine ^ 0x45d9f3b);
      lobes.forEach((l, i) => {
        for (let touffe = 0; touffe < 2; touffe++) {
          const surface = surfaces[i], f = surface[Math.floor((touffe * .5 + nrng() * .30) * surface.length)];
          const n = unite(croix(difference(f[1], f[0]), difference(f[2], f[0]))), [u, v] = repere(n);
          const nombre = touffe === 0 ? 6 : 5;
          for (let j = 0; j < nombre; j++) {
            const s = .25 + nrng() * .16, t = .25 + nrng() * .16;
            const depart = addition(addition(fois(f[0], 1 - s - t), addition(fois(f[1], s), fois(f[2], t))), fois(n, -.004));
            const a = j * TAU / nombre + nrng() * .22;
            const direction = unite(addition(fois(n, .68), addition(fois(u, Math.cos(a) * .73), fois(v, Math.sin(a) * .73))));
            const longueur = .20 + nrng() * .15, couleur = Math.floor(nrng() * 3);
            if (niveau === 1 && (i >= 18 || touffe !== 0 || j !== 0)) continue;
            for (const ecart of [-1, 1]) aiguille(aiguilles[couleur], depart,
              addition(direction, fois(u, .11 * ecart)), longueur, .005);
          }
        }
      });
    }
    return pieces.filter(p => p.tri.length);
  }

  B.poste['pin-parasol'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
