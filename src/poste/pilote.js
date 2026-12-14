/* BITUME — pilote original, combinaison de course et gants, mètres / couleurs linéaires.
 * Référence de silhouette et de confection : ferroview-20261213/references/05-pause.png.
 * Pose unique, indépendante du navigateur et du moteur ; aucun casque ni volant livré.
 *
 * Cotes : stature de conception 1,76 m ; humérus 0,31, avant-bras 0,26,
 * fémur 0,43, tibia 0,42. Les pivots ci-dessous ne sont jamais mis à l'échelle.
 * Le rachis est courbé : bassin (.32,.20), épaules (.12,.62), partie supérieure
 * du dos à 32° de la verticale ; l'axe global bassin-épaules fait 25,46°.
 * ÉCART DE CONCEPTION EXPLICITE : avec ces longueurs et des genoux pliés, le bout
 * des bottines est en x=1,35, à 17 cm du pédalier demandé en x=1,52. Allonger les
 * jambes pour cacher cet écart donnerait précisément des membres irréalistes.
 * Volant de référence : C=(.74,.62,0), R=.135 ; plan incliné de 22° sur la verticale.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI, TAU = 2 * PI;
  const ROUGE = [0.48, 0.035, 0.022], BEIGE = [0.42, 0.34, 0.24];
  const NOIR = [0.035, 0.032, 0.030], FIL = [0.29, 0.225, 0.15];
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const mul = (a, k) => a.map(v => v * k);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / (Math.hypot(...a) || 1));
  const mix = (a, b, t) => add(mul(a, 1 - t), mul(b, t));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const gauss = (x, m, w) => Math.exp(-(((x - m) / w) ** 2));

  // Hermite monotone : aucun rayon négatif ni dépassement de cote entre sections.
  function profil(sections) {
    const n = sections.length, dim = sections[0].length - 1;
    const slopes = Array.from({ length: n }, () => new Array(dim).fill(0));
    for (let k = 0; k < dim; k++) {
      const d = sections.slice(1).map((s, i) => (s[k + 1] - sections[i][k + 1]) / (s[0] - sections[i][0]));
      slopes[0][k] = d[0]; slopes[n - 1][k] = d[n - 2];
      for (let i = 1; i < n - 1; i++) {
        const h0 = sections[i][0] - sections[i - 1][0], h1 = sections[i + 1][0] - sections[i][0];
        const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0;
        slopes[i][k] = d[i - 1] * d[i] <= 0 ? 0 : (w0 + w1) / (w0 / d[i - 1] + w1 / d[i]);
      }
    }
    return t => {
      t = clamp(t, sections[0][0], sections[n - 1][0]);
      let i = 0;
      while (i < n - 2 && sections[i + 1][0] < t) i++;
      const a = sections[i], b = sections[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u;
      return slopes[i].map((m, k) => (2 * u3 - 3 * u2 + 1) * a[k + 1] +
        (u3 - 2 * u2 + u) * h * m + (-2 * u3 + 3 * u2) * b[k + 1] + (u3 - u2) * h * slopes[i + 1][k]);
    };
  }

  function triangles(vertices, faces) {
    const normals = vertices.map(() => [0, 0, 0]), voisins = vertices.map(() => []), faceNormals = [];
    for (const [a, b, c] of faces) {
      const n = cross(sub(vertices[b], vertices[a]), sub(vertices[c], vertices[a]));
      faceNormals.push(n);
      for (const i of [a, b, c]) { normals[i] = add(normals[i], n); voisins[i].push(n); }
    }
    const smooth = normals.map(unit);
    // Dans le creux d'un pli très fermé, ne pas mélanger les deux versants opposés.
    const norm = (i, face) => {
      const n = unit(faceNormals[face]);
      return dot(smooth[i], n) > .12 ? smooth[i].slice() :
        unit(voisins[i].filter(v => dot(unit(v), n) > .25).reduce((a, b) => add(a, b), [0, 0, 0]));
    };
    return faces.map((f, j) => [...f.map(i => vertices[i].slice()), ...f.map(i => norm(i, j))]);
  }

  // Peau fermée, indexée avant lissage. Les bouchons ont leurs propres normales ;
  // les coutures angulaires sont soudées, sans normale plate par triangle.
  function peau(sample, longitudinal, radial, options = {}) {
    const vertices = [], faces = [], rings = [], centers = [], axes = [];
    const guide = options.guide || [0, 0, 1], exponent = options.exposant || 1;
    function cadre(t) {
      const s = sample(t), c = s.slice(0, 3);
      const d = unit(sub(sample(Math.min(1, t + 0.0001)).slice(0, 3), sample(Math.max(0, t - 0.0001)).slice(0, 3)));
      let u = sub(guide, mul(d, dot(guide, d)));
      if (Math.hypot(...u) < 0.001) u = cross(d, [0, 1, 0]);
      u = unit(u);
      return { c, d, u, v: unit(cross(d, u)), s };
    }
    function surface(t, angle, extra = 0) {
      const f = cadre(t), co = Math.cos(angle), si = Math.sin(angle);
      const wrinkle = options.plis ? options.plis(t, angle) : 0;
      const ru = Math.max(0.0001, f.s[3] + wrinkle + extra), rv = Math.max(0.0001, f.s[4] + wrinkle + extra);
      return add(f.c, add(mul(f.u, Math.sign(co) * Math.abs(co) ** exponent * ru), mul(f.v, Math.sign(si) * Math.abs(si) ** exponent * rv)));
    }
    for (let i = 0; i <= longitudinal; i++) {
      const t = i / longitudinal, f = cadre(t), ring = [];
      centers.push(f.c); axes.push(f.d);
      for (let j = 0; j < radial; j++) { ring.push(vertices.length); vertices.push(surface(t, TAU * j / radial)); }
      rings.push(ring);
    }
    for (let i = 0; i < longitudinal; i++) for (let j = 0; j < radial; j++) {
      const k = (j + 1) % radial, a = rings[i][j], b = rings[i][k], c = rings[i + 1][k], d = rings[i + 1][j];
      faces.push([a, b, c], [a, c, d]);
    }
    // Dupliquer uniquement les sommets de bord pour garder un bouchon plan.
    for (const end of [0, longitudinal]) {
      const indices = rings[end].map(i => { vertices.push(vertices[i].slice()); return vertices.length - 1; });
      const middle = vertices.length; vertices.push(centers[end].slice());
      for (let j = 0; j < radial; j++) {
        const k = (j + 1) % radial;
        faces.push(end === 0 ? [middle, indices[k], indices[j]] : [middle, indices[j], indices[k]]);
      }
    }
    return { tri: triangles(vertices, faces), surface };
  }

  function creer(options) {
    const fin = !(options && options.niveau === 1), pieces = [];
    function piece(nom, shape, mat, couleur) {
      pieces.push({ nom: 'poste-pilote-' + nom, tri: shape.tri, mat, couleur: couleur.slice(), groupe: 'pilote' });
      return shape;
    }
    function loft(nom, sections, n, r, mat = 7, couleur = ROUGE, opt) {
      return piece(nom, peau(profil(sections), n, r, opt), mat, couleur);
    }
    function tube(nom, points, radius, mat, couleur, steps, sides = fin ? 6 : 4, guide) {
      const sections = points.map((p, i) => [i / (points.length - 1), ...p, radius, radius]);
      return loft(nom, sections, steps || (points.length - 1) * 2, sides, mat, couleur, { guide });
    }
    function empiecement(nom, shape, t, a, dt, da, relief, couleur, bordure) {
      // Le passepoil fin disparaît au niveau lointain ; la bande du poignet reste.
      if (bordure && !fin) return;
      const n = fin ? 16 : 8, nr = fin ? 2 : 1, vertices = [], faces = [];
      for (const h of [relief - .0006, relief]) for (let ring = 1; ring <= nr; ring++) for (let j = 0; j < n; j++) {
        const phi = TAU * j / n, co = Math.cos(phi), si = Math.sin(phi), r = ring / nr;
        const rt = bordure && ring === 1 ? bordure[0] : r * dt, ra = bordure && ring === 1 ? bordure[1] : r * da;
        vertices.push(shape.surface(t + rt * Math.sign(co) * Math.abs(co) ** .65,
          a + ra * Math.sign(si) * Math.abs(si) ** .65, h));
      }
      const ct = vertices.length, cb = ct + 1, idx = (layer, ring, j) => (layer * nr + ring - 1) * n + j;
      vertices.push(shape.surface(t, a, relief), shape.surface(t, a, relief - .0006));
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        if (bordure) {
          const aa = idx(1, 1, j), b = idx(1, 1, k), c = idx(0, 1, k), d = idx(0, 1, j);
          faces.push([aa, c, b], [aa, d, c]);
        } else faces.push([ct, idx(1, 1, k), idx(1, 1, j)], [cb, idx(0, 1, j), idx(0, 1, k)]);
        for (let ring = 2; ring <= nr; ring++) for (const layer of [0, 1]) {
          const aa = idx(layer, ring - 1, j), b = idx(layer, ring - 1, k), c = idx(layer, ring, k), d = idx(layer, ring, j);
          faces.push(...(layer ? [[aa, b, c], [aa, c, d]] : [[aa, c, b], [aa, d, c]]));
        }
        const top = idx(1, nr, j), topK = idx(1, nr, k), bottom = idx(0, nr, j), bottomK = idx(0, nr, k);
        faces.push([top, topK, bottomK], [top, bottomK, bottom]);
      }
      piece(nom, { tri: triangles(vertices, faces) }, 29.25, couleur);
    }
    // Plis non périodiques : lobes de compression, lignes obliques, amplitudes en mètres.
    const plis = (centres, amp, phase) => (t, a) => {
      const envelope = Math.sin(PI * t) ** 2;
      let value = 0;
      for (let i = 0; i < centres.length; i++) {
        const shift = 0.017 * Math.cos(a * 2 + phase + i * 0.8), at = centres[i] + shift;
        const side = 0.42 + 0.58 * (0.5 + 0.5 * Math.cos(a - phase + i * 0.47));
        value += side * (gauss(t, at, 0.025 + i * 0.003) - 0.6 * gauss(t, at + 0.039, 0.021));
      }
      return amp * value * envelope;
    };

    const bassin = loft('bassin', [
      [0, .32, .114, 0, .095, .052], [.18, .32, .148, 0, .145, .092],
      [.52, .32, .211, 0, .158, .099], [.8, .314, .265, 0, .151, .090], [1, .30, .30, 0, .142, .084]
    ], fin ? 14 : 4, fin ? 18 : 8, 7, ROUGE, { exposant: .88, plis: plis([.24, .45, .68], .004, .6) });
    const torsoSections = [
      [0, .315, .245, 0, .144, .084], [.12, .304, .30, 0, .145, .089],
      [.25, .282466031, .36, 0, .133, .092], [.43, .21997919, .46, 0, .165, .101],
      [.63, .169989595, .54, 0, .181, .096], [.79, .12, .62, 0, .175, .080],
      [.9, .106, .655, 0, .131, .064], [1, .10, .691, 0, .057, .044]
    ];
    const torse = loft('torse', torsoSections, fin ? 26 : 8, fin ? 18 : 10, 7, ROUGE,
      { exposant: .9, plis: plis([.18, .27, .36], .0045, 1.5) });
    loft('col', [[0, .1, .690, 0, .058, .047], [.3, .1, .705, 0, .060, .048], [1, .1, .734, 0, .055, .043]],
      fin ? 4 : 2, fin ? 16 : 8, 7, ROUGE);
    loft('col-interieur', [[0, .1, .733, 0, .048, .036], [1, .1, .7345, 0, .048, .036]], 1, fin ? 16 : 8, 7, [0.075, .016, .011]);

    // Ceinture textile sur la taille, épaisse de 1,7 mm ; boucle sans emblème.
    loft('ceinture', [[0, .300, .297, 0, .147, .091], [.5, .292, .317, 0, .143, .093], [1, .284, .337, 0, .139, .094]],
      fin ? 4 : 2, fin ? 18 : 8, 7, [.105, .018, .013], { exposant: .9 });
    loft('boucle', [[0, .385, .317, 0, .026, .014], [.5, .390, .317, 0, .026, .014], [1, .395, .317, 0, .024, .012]],
      2, fin ? 12 : 8, 29.25, [.21, .20, .17], { exposant: .5 });
    const faceTorse = (t, z = 0, relief = .001) => torse.surface(t, PI / 2 - z, relief);
    tube('fermeture-tissu', [.12, .28, .45, .63, .79, .89, .97].map(t => faceTorse(t, 0, .0015)), .0035, 7, [.20, .026, .016], fin ? 20 : 5, 4);
    tube('fermeture-glissiere', [.13, .29, .45, .63, .79, .89, .96].map(t => faceTorse(t, 0, .004)), .0012, 29.25, [.30, .27, .22], fin ? 20 : 5, 4);

    const A = [Math.cos(22 * PI / 180), Math.sin(22 * PI / 180), 0];
    const V = [-Math.sin(22 * PI / 180), Math.cos(22 * PI / 180), 0];
    for (const side of [-1, 1]) {
      const suffix = side < 0 ? 'g' : 'd', R = [0, 0, side];
      const S = [.12, .62, .175 * side], E = [.4132246178450511, .5206672720348795, .19088498173216223 * side];
      const W = [.655, .605, .1458 * side], G = [.74, .62, .135 * side];
      const H = [.32, .20, .102 * side], K = [.7294516045331945, .3313125865821444, .09947252095967164 * side];
      const F = [1.13, .205, .097 * side];
      function membre(nom, a, b, radii, n, r, creases) {
        const sections = radii.map(([t, ru, rv]) => [t, ...mix(a, b, t), ru, rv]);
        return loft(nom + '-' + suffix, sections, n, r, 7, ROUGE, { plis: creases });
      }
      const bras = membre('bras', S, E, [[0, .063, .065], [.17, .068, .068], [.46, .060, .062], [.72, .051, .053], [1, .045, .046]],
        fin ? 21 : 4, fin ? 16 : 8, plis([.62, .75, .88], .006, side * .8));
      const avant = membre('avant-bras', E, W, [[0, .046, .047], [.18, .047, .045], [.40, .044, .042], [.72, .034, .032], [1, .026, .026]],
        fin ? 22 : 4, fin ? 12 : 8, plis([.12, .24, .4, .77, .89], .005, side * 1.2));
      const cuisse = membre('cuisse', H, K, [[0, .087, .080], [.15, .091, .086], [.42, .084, .077], [.73, .069, .067], [1, .057, .059]],
        fin ? 23 : 4, fin ? 14 : 8, plis([.15, .26, .76, .9], .006, .7 + side));
      const jambe = membre('jambe', K, F, [[0, .057, .059], [.22, .059, .060], [.43, .054, .055], [.75, .039, .041], [1, .030, .032]],
        fin ? 19 : 4, fin ? 14 : 8, plis([.10, .23, .79, .91], .005, 1.6 + side));

      // Soufflets arrondis autour des articulations : couvrir la face extérieure
      // de la flexion, sans prolonger les segments osseux ni déplacer leurs pivots.
      function articulation(nom, center, axis, radius, length) {
        const q = unit(axis);
        return loft(nom + '-' + suffix, [[0, ...add(center, mul(q, -length)), .004, .004],
          [.24, ...add(center, mul(q, -length * .55)), radius * .81, radius * .81],
          [.5, ...center, radius, radius], [.76, ...add(center, mul(q, length * .55)), radius * .81, radius * .81],
          [1, ...add(center, mul(q, length)), .004, .004]], fin ? 6 : 4, fin ? 12 : 6, 7, ROUGE,
          { plis: fin ? plis([.32, .62], .003, side) : undefined });
      }
      articulation('coude', E, sub(W, S), .048, .064);
      articulation('genou', K, sub(F, H), .060, .073);
      if (fin) articulation('epaule', S, sub(E, S), .065, .054);

      // Bottines de 28,2 cm, talon arrondi, cou-de-pied et pointe aplatie.
      const boot = loft('bottine-' + suffix, [
        [0, F[0] - .062, .211, F[2], .018, .032], [.13, F[0] - .025, .218, F[2], .042, .064],
        [.30, F[0] + .022, .228, F[2], .046, .058], [.49, F[0] + .076, .226, F[2], .047, .041],
        [.78, F[0] + .158, .227, F[2], .045, .030], [.95, F[0] + .206, .238, F[2], .035, .019],
        [1, 1.35, .24, F[2], .020, .011]
      ], fin ? 16 : 5, fin ? 14 : 8, 29.25, NOIR, { exposant: .72, plis: fin ? plis([.36, .49, .60], .0018, 1) : undefined });
      const fw = unit(sub(W, E));
      const cuffProfile = profil([[0, ...add(W, mul(fw, -.060)), .040, .037],
        [.45, ...add(W, mul(fw, -.014)), .034, .031], [1, ...add(W, mul(fw, .023)), .030, .027]]);
      const cuffPlis = plis([.25, .5, .75], .0024, side);
      piece('manchette-' + suffix, peau(cuffProfile, fin ? 10 : 2, fin ? 12 : 6, { plis: cuffPlis }), 29.25, BEIGE);
      piece('bande-manchette-' + suffix, peau(t => {
        const s = cuffProfile(.1 + .18 * t); s[3] += .001; s[4] += .001; return s;
      }, fin ? 2 : 1, fin ? 12 : 6, { plis: (t, a) => cuffPlis(.1 + .18 * t, a) }), 7, ROUGE);

      // Le cuir de la paume monte vers les jointures. Dos visible depuis le siège,
      // doigts séparés qui enveloppent une jante de rayon de section 13 mm.
      const endPalm = add(G, add(mul(A, -.018), mul(R, .030)));
      const startPalm = add(W, mul(fw, -.008)), finalPalm = add(endPalm, mul(A, .009));
      const palm = loft('gant-' + suffix, [
        [0, ...startPalm, .027, .026], [.22, ...mix(startPalm, finalPalm, .22), .033, .027],
        [.55, ...mix(startPalm, finalPalm, .55), .043, .025], [.83, ...mix(startPalm, finalPalm, .83), .044, .024],
        [1, ...finalPalm, .036, .020]
      ], fin ? 22 : 5, fin ? 14 : 8, 29.25, BEIGE,
      { guide: V, exposant: .84, plis: plis([.2, .4, .65], .002, .3 + side) });
      empiecement('passepoil-gant-' + suffix, palm, .56, side * .87, .30, .48, .0022, ROUGE, [.265, .38]);
      empiecement('renfort-gant-' + suffix, palm, .56, side * .87, .265, .38, .0030, [.041, .032, .027]);
      for (let digit = 0; digit < 4; digit++) {
        const across = .031 - digit * .0205, base = add(G, mul(V, across));
        const length = [1.00, 1.06, 1.02, .87][digit], steps = fin ? 10 : 4;
        const sections = [];
        for (let j = 0; j <= 6; j++) {
          const t = j / 6, angle = -.94 + t * 3.20 * length;
          const radius = .022 + .0006 * Math.sin(t * PI);
          const c = add(base, add(mul(R, radius * Math.cos(angle)), mul(A, radius * Math.sin(angle))));
          const thick = (digit === 3 ? .0085 : .0095) * (1 - .24 * t);
          sections.push([t, ...c, thick, thick * .90]);
        }
        loft('doigt-' + suffix + '-' + digit, sections, steps, fin ? 8 : 4, 29.25, BEIGE,
          { guide: V, plis: fin ? plis([.30, .66], .0007, side) : undefined });
      }
      const thumbPoints = [
        add(W, add(mul(fw, .025), add(mul(R, -.007), mul(V, .012)))),
        add(G, add(mul(A, -.035), add(mul(R, -.016), mul(V, .031)))),
        add(G, add(mul(A, -.018), add(mul(R, -.027), mul(V, .031)))),
        add(G, add(mul(A, .003), add(mul(R, -.030), mul(V, .025)))),
        add(G, add(mul(A, .015), add(mul(R, -.021), mul(V, .020))))
      ];
      loft('pouce-' + suffix, thumbPoints.map((p, i) => [i / 4, ...p, [.019, .018, .014, .012, .008][i], [.017, .017, .013, .011, .007][i]]),
        fin ? 14 : 5, fin ? 10 : 5, 29.25, BEIGE, { guide: V });

      if (fin) {
        // Coutures en relief posées sur la peau réelle, jamais droites flottantes.
        for (const [name, shape, angle] of [['couture-bras', bras, PI], ['couture-jambe', jambe, 0], ['couture-cuisse', cuisse, 0]]) {
          tube(name + '-' + suffix, [.06, .20, .37, .55, .74, .91].map(t => shape.surface(t, angle, .00065)), .0007, 7, [.32, .021, .014], 10, 5);
        }
        // Deux nervures du gant et empiècement dorsal sombre, bordé de rouge.
        for (let j = 0; j < 2; j++) {
          const a = side * (j ? .65 : -.65);
          tube('surpiqure-gant-' + suffix + '-' + j, [.08, .28, .5, .72, .89].map(t => palm.surface(t, a, .0008)), .00065, 29.25, FIL, 10, 5);
        }
        // Lacets et ligne de semelle restent sobres sous l'ombre du pédalier.
        for (let j = 0; j < 4; j++) {
          const t = .26 + j * .07;
          tube('lacet-' + suffix + '-' + j, [boot.surface(t, -PI / 2 - .45, .001), boot.surface(t + .012, -PI / 2, .0018), boot.surface(t, -PI / 2 + .45, .001)], .0012, 29.25, [.085, .075, .062], 3, 5, [1, 0, 0]);
        }
      }
    }

    if (fin) {
      // Dents métalliques espacées de 7 mm ; tirant discret sous le col.
      for (let i = 0; i < 32; i++) {
        const t = .15 + i * .023;
        tube('dent-fermeture-' + i, [faceTorse(t, -.024, .004), faceTorse(t, .024, .004)], .00085, 29.25, [.34, .31, .26], 1, 4);
      }
      tube('tirette', [faceTorse(.93, 0, .006), add(faceTorse(.90, 0, .006), [.005, 0, 0])], .0018, 29.25, [.29, .27, .23], 2, 6);
      tube('couture-aine', [.16, .29, .42, .56].map(t => bassin.surface(t, PI / 2, .001)), .0008, 7, [.29, .022, .015], 12, 5);
    }
    return pieces;
  }
  B.poste['pilote'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
