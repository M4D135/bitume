/* BITUME — intégral et haut du pilote, dessin original sans marque.
   Mètres, x avant, y haut, z droite. L'origine est le centre de l'enveloppe
   rigide 0,335 × 0,300 × 0,262 m ; le buste finit à y = -0,400 m.
   La peinture remplace des panneaux de la coque : aucune peau superposée.
   Le niveau 2 conserve les signes de lecture, avec évents et pivots simplifiés.
   Les normales sont celles des surfaces, indépendantes du découpage des LOD.
   Les références 05 (vue subjective) et 03 (siège vide) ne montrent aucun
   casque : leurs contours ne permettent pas un recalage de cette pièce. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI, OUVERTURE = 1.32;
  const BLANC = [0.72, 0.69, 0.63], ROUGE = [0.50, 0.028, 0.015];
  const FUME = [0.020, 0.017, 0.015], JOINT = [0.05, 0.05, 0.05];
  const TISSU = [0.48, 0.035, 0.022], SANGLE = [0.05, 0.05, 0.055];
  const add = (a, b) => a.map((v, k) => v + b[k]);
  const sub = (a, b) => a.map((v, k) => v - b[k]);
  const mul = (a, s) => a.map(v => v * s);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / (Math.hypot(...a) || 1));
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));

  // Hermite monotone : courbes C1, sans dépassement des cotes entre anneaux.
  function profil(rows) {
    const m = rows.map(r => r.map(() => 0));
    for (let k = 1; k < rows[0].length; k++) {
      const d = rows.slice(1).map((r, i) => (r[k] - rows[i][k]) / (r[0] - rows[i][0]));
      m[0][k] = d[0]; m[rows.length - 1][k] = d[d.length - 1];
      for (let i = 1; i < rows.length - 1; i++) {
        const h0 = rows[i][0] - rows[i - 1][0], h1 = rows[i + 1][0] - rows[i][0];
        m[i][k] = d[i - 1] * d[i] <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]);
      }
    }
    return y => {
      let i = 0;
      while (i < rows.length - 2 && y > rows[i + 1][0]) i++;
      const a = rows[i], b = rows[i + 1], h = b[0] - a[0], t = clamp((y - a[0]) / h, 0, 1);
      return a.slice(1).map((v, k) => {
        const j = k + 1;
        return (2 * t ** 3 - 3 * t ** 2 + 1) * v + (t ** 3 - 2 * t ** 2 + t) * h * m[i][j]
          + (-2 * t ** 3 + 3 * t ** 2) * b[j] + (t ** 3 - t ** 2) * h * m[i + 1][j];
      });
    };
  }

  const tete = profil([
    [-.150, .102, -.110, .079], [-.125, .142, -.146, .110],
    [-.075, .1675, -.163, .126], [-.020, .151, -.1675, .131],
    [.040, .141, -.154, .128], [.090, .105, -.126, .105],
    [.130, .053, -.082, .063], [.147, .010, -.045, .027],
    [.150, -.018, -.018, 0]
  ]);
  const torse = profil([
    [-.400, .106, .211, -.025], [-.355, .117, .224, -.027],
    [-.318, .120, .230, -.028], [-.285, .108, .211, -.027],
    [-.255, .088, .149, -.025], [-.220, .064, .074, -.021]
  ]);
  function peau(a, y) {
    let [f, r, w] = tete(y);
    if (y >= .13) {
      // Sommet elliptique à tangente horizontale : pas de pointe conique.
      const q = Math.sqrt(Math.max(0, (.15 - y) * (.17 + y) / .006));
      const cx = lerp(-.0145, -.018, (y - .13) / .02);
      f = cx + .0675 * q; r = cx - .0675 * q; w = .063 * q;
    }
    return [(f + r) / 2 + (f - r) / 2 * Math.cos(a), y, w * Math.sin(a)];
  }
  function normalePeau(a, y) {
    if (y > .149999) return [0, 1, 0];
    const h = 1e-5;
    return unit(cross(sub(peau(a, Math.min(.149999, y + h)), peau(a, Math.max(-.15, y - h))), sub(peau(a + h, y), peau(a - h, y))));
  }
  function bord(a, haut) {
    const t = Math.min(1, Math.abs(a) / OUVERTURE);
    return haut ? .063 - .021 * t ** 4 : -.035 + .021 * t ** 4;
  }

  function creer(options = {}) {
    const niveau = options && (options.niveau === 1 || options.niveau === 2) ? options.niveau : 0;
    const fin = niveau === 0, loin = niveau === 2;
    const pieces = [];
    function piece(nom, mat, couleur, groupe = 'casque') {
      const p = { nom: 'poste-casque-' + nom, tri: [], mat, couleur: couleur.slice(), groupe };
      pieces.push(p); return p;
    }
    const coque = piece('coque', 16, BLANC), peinture = piece('bande-rouge', 16, ROUGE);
    const vitre = piece('visiere', 16, FUME), joint = piece('joint-visiere', 7.25, JOINT);
    const menton = piece('mentonniere', 16, BLANC), events = piece('fentes', 7.25, JOINT);
    const jonc = piece('jonc-inferieur', 7.25, JOINT), levre = piece('levre-arriere', 16, BLANC);

    function triangle(p, a, b, c, na, nb, nc) {
      const nf = cross(sub(b, a), sub(c, a));
      if (Math.hypot(...nf) < 1e-13) return;
      if (dot(nf, add(add(na, nb), nc)) < 0) { const t = b; b = c; c = t; const n = nb; nb = nc; nc = n; }
      p.tri.push([a.slice(), b.slice(), c.slice(), na.slice(), nb.slice(), nc.slice()]);
    }
    function epaissir(p, epaisseur) {
      // Revers et chants réellement fermés, avec les mêmes sommets aux pattes.
      // Les arêtes intérieures restent invisibles : seules les rives sont bordées.
      const face = p.tri.slice(), aretes = new Map();
      const cle = v => v.map(x => Math.round(x * 1e9)).join(',');
      for (const tri of face) {
        const ns = tri.slice(3), dedans = tri.slice(0, 3).map((v, i) => sub(v, mul(ns[i], epaisseur)));
        triangle(p, ...dedans, ...ns.map(n => mul(n, -1)));
        for (let i = 0; i < 3; i++) {
          const j = (i + 1) % 3, a = tri[i], b = tri[j];
          const k = [cle(a), cle(b)].sort().join('|');
          if (aretes.has(k)) aretes.get(k).nombre++;
          else aretes.set(k, { a, b, na: ns[i], nb: ns[j], nombre: 1 });
        }
      }
      for (const { a, b, na, nb, nombre } of aretes.values()) if (nombre === 1) {
        const c = sub(b, mul(nb, epaisseur)), d = sub(a, mul(na, epaisseur));
        const n = unit(cross(sub(b, a), add(na, nb)));
        triangle(p, a, b, c, n, n, n); triangle(p, a, c, d, n, n, n);
      }
    }
    function patch(p, fn, us, vs, normal, ignorer) {
      const n = normal || ((u, v) => {
        const h = 1e-5;
        return unit(cross(sub(fn(u + h, v), fn(u - h, v)), sub(fn(u, v + h), fn(u, v - h))));
      });
      const grid = vs.map(v => us.map(u => [fn(u, v), n(u, v)]));
      for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < us.length - 1; i++) {
        if (ignorer && ignorer((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)) continue;
        const [a, na] = grid[j][i], [b, nb] = grid[j][i + 1], [c, nc] = grid[j + 1][i + 1], [d, nd] = grid[j + 1][i];
        // Diagonales en miroir : la surface facettée reste symétrique elle
        // aussi, notamment quand une sangle est découpée dans ses triangles.
        if (us[i] + us[i + 1] > 0) {
          triangle(p, a, b, d, na, nb, nd); triangle(p, b, c, d, nb, nc, nd);
        } else {
          triangle(p, a, b, c, na, nb, nc); triangle(p, a, c, d, na, nc, nd);
        }
      }
    }
    const nFront = fin ? 24 : loin ? 4 : 8;
    const front = steps(-OUVERTURE, OUVERTURE, nFront);
    if (!loin) front.push(-.30, .30);
    const nDos = fin ? 18 : loin ? 3 : 7;
    const angles = [...steps(-PI, -OUVERTURE, nDos).slice(0, -1), ...front,
      ...steps(OUVERTURE, PI, nDos).slice(1)].sort((a, b) => a - b);
    const unique = angles.filter((v, i) => !i || v - angles[i - 1] > 1e-10);
    const aVerre = demiVisiere(.006), basVerre = retraitBord(aVerre, false, .006), hautVerre = retraitBord(aVerre, true, .006);
    // Même segmentation à chaque raccord, y compris les racines des pattes.
    const hauteursVerre = [...steps(0, 1, fin ? 8 : loin ? 1 : 3),
      (-.003 - basVerre) / (hautVerre - basVerre), (.023 - basVerre) / (hautVerre - basVerre)].sort((a, b) => a - b);
    function rubanPeau(p, bas, haut, n, ignorer) {
      patch(p, (a, t) => peau(a, lerp(typeof bas === 'function' ? bas(a) : bas, typeof haut === 'function' ? haut(a) : haut, t)),
        unique, steps(0, 1, n), (a, t) => normalePeau(a, lerp(typeof bas === 'function' ? bas(a) : bas, typeof haut === 'function' ? haut(a) : haut, t)), ignorer);
    }
    rubanPeau(coque, a => bord(a, true), .077, fin ? 3 : 1);
    rubanPeau(peinture, .077, .094, fin ? 3 : 1);
    patch(coque, (a, t) => peau(a, .094 + .056 * Math.sin(PI * t / 2)), unique,
      steps(0, 1, fin ? 16 : loin ? 2 : 7), (a, t) => normalePeau(a, .094 + .056 * Math.sin(PI * t / 2)));
    rubanPeau(menton, -.143, -.112, fin ? 3 : 1);
    if (loin) rubanPeau(menton, -.112, a => bord(a, false), 1);
    else {
      const ys = [-.112, -.099, -.094, -.079, -.074, -.059, -.054, -.045];
      patch(menton, peau, unique, ys, normalePeau, (a, y) => Math.abs(a) < .30 &&
        ((y > -.099 && y < -.094) || (y > -.079 && y < -.074) || (y > -.059 && y < -.054)));
      rubanPeau(menton, -.045, a => bord(a, false), fin ? 2 : 1);
    }
    // Panneau arrière entre les deux bords : aucune coque derrière la visière.
    for (const [a0, a1] of [[-PI, -OUVERTURE], [OUVERTURE, PI]]) {
      patch(coque, (a, t) => peau(a, lerp(bord(a, false), bord(a, true), t)), steps(a0, a1, nDos),
        hauteursVerre, (a, t) => normalePeau(a, lerp(bord(a, false), bord(a, true), t)));
    }

    const vf = front.slice().sort((a, b) => a - b).map(a => a / OUVERTURE), vj = fin ? 3 : 1;
    // Joint nominal de 6 mm perpendiculairement à son contour. Le bord
    // extérieur partage les points de la coque ; aucun jour sous le joint.
    function demiVisiere(inset) {
      const h = 1e-5, vitesse = Math.hypot(...sub(peau(OUVERTURE + h, .014), peau(OUVERTURE - h, .014))) / (2 * h);
      return OUVERTURE - inset / vitesse;
    }
    function retraitBord(a, haut, largeur) {
      const y = bord(a, haut);
      if (!largeur) return y;
      const h = 1e-5, origine = peau(a, y);
      const tangent = sub(peau(a + h, bord(a + h, haut)), peau(a - h, bord(a - h, haut)));
      let direction = unit(cross(normalePeau(a, y), tangent));
      if (direction[1] * (haut ? -1 : 1) < 0) direction = mul(direction, -1);
      let q = y;
      for (let i = 0; i < 4; i++) {
        const derivee = mul(sub(peau(a, q + h), peau(a, q - h)), 1 / (2 * h));
        q += (largeur - dot(sub(peau(a, q), origine), direction)) / dot(derivee, direction);
      }
      return q;
    }
    function ecran(u, v, inset = 0) {
      const a = u * demiVisiere(inset);
      const y = lerp(retraitBord(a, false, inset), retraitBord(a, true, inset), v);
      const p = peau(a, y), n = normalePeau(a, y);
      return add(p, mul(n, .0030 * (1 - u * u) * Math.sin(PI * v)));
    }
    function normaleEcran(u, v) {
      const h = 1e-5;
      return unit(cross(sub(ecran(u, v + h, .006), ecran(u, v - h, .006)), sub(ecran(u + h, v, .006), ecran(u - h, v, .006))));
    }
    patch(vitre, (u, v) => ecran(u, v, .006), vf, hauteursVerre, normaleEcran);
    for (const v of [0, 1]) patch(joint, (u, t) => {
      const p = ecran(u, v, .006 * t);
      return add(p, mul(normalePeau(u * OUVERTURE, p[1]), .0008 * Math.sin(PI * t) * (1 - u * u)));
    }, vf, steps(0, 1, vj), (u, t) => normalePeau(u * demiVisiere(.006 * t), ecran(u, v, .006 * t)[1]));
    for (const u of [-1, 1]) patch(joint, (v, t) => ecran(u, v, .006 * t), hauteursVerre,
      steps(0, 1, vj), (v, t) => normalePeau(u * demiVisiere(.006 * t), ecran(u, v, .006 * t)[1]));
    // Pattes solidaires de la visière jusqu'aux deux axes latéraux. Les hauteurs
    // communes soudent leurs racines au verre, sans jonction en T ni chant caché.
    const hauteursPatte = loin ? [-1, 1] : [-1, ...hauteursVerre.map(v =>
      (lerp(basVerre, hautVerre, v) - .010) / .013).filter(v => v > -1 + 1e-8 && v < 1 - 1e-8), 1];
    for (const s of [-1, 1]) patch(vitre, (t, v) => {
      const a = s * lerp(demiVisiere(.006), 1.46, t), y = .010 + v * lerp(.013, .0105, t);
      return add(peau(a, y), mul(normalePeau(a, y), .0015 * t));
    }, steps(0, 1, fin ? 4 : 1), hauteursPatte, (t, v) => {
      const a = s * lerp(demiVisiere(.006), 1.46, t), y = .010 + v * lerp(.013, .0105, t);
      return unit(add(mul(normaleEcran(s, (y - basVerre) / (hautVerre - basVerre)), 1 - t),
        mul(normalePeau(a, y), t)));
    });
    // Polycarbonate fumé de 2,4 mm ; le niveau lointain conserve une seule peau.
    if (!loin) epaissir(vitre, .0024);

    // Trois évents traversent la mentonnière (parois + fond en retrait).
    for (const y of [-.0965, -.0765, -.0565]) {
      const as = loin ? [-.30, .30] : unique.filter(a => a >= -.30000001 && a <= .30000001);
      const fond = (a, h) => add(peau(a, h), mul(normalePeau(a, h), loin ? .0003 : -.0035));
      patch(events, fond, as, [y - .0025, y + .0025], normalePeau);
      if (!loin) for (const h of [y - .0025, y + .0025]) patch(events,
        (a, t) => add(peau(a, h), mul(normalePeau(a, h), -.0035 * t)), as, [0, 1], () => [0, h < y ? 1 : -1, 0]);
      if (!loin) for (const a of [-.30, .30]) patch(events,
        (h, t) => add(peau(a, h), mul(normalePeau(a, h), -.0035 * t)), [y - .0025, y + .0025], [0, 1],
        () => [0, 0, a < 0 ? 1 : -1]);
    }

    patch(jonc, (a, t) => {
      const y = lerp(-.150, -.143, t), p = peau(a, y);
      return add(p, mul(normalePeau(a, y), .0015 * Math.sin(PI * t)));
    }, unique, steps(0, 1, fin ? 4 : 1), (a, t) => normalePeau(a, lerp(-.15, -.143, t)));
    // Petite lèvre arrière de 3 mm, au-dessus du jonc (pas d'aileron moderne).
    for (const s of [-1, 1]) patch(levre, (a, t) => {
      const p = peau(s * a, -.119 + .008 * t);
      return add(p, mul(normalePeau(s * a, p[1]), .003 * Math.sin(PI * t / 2)));
    }, steps(2.18, PI, fin ? 14 : loin ? 1 : 4), [0, 1], (a, t) => normalePeau(s * a, -.119 + .008 * t));

    // Pivots en résine et vis en aluminium : une tête saillante biseautée
    // accroche la lumière, avec sa fente de tournevis sombre et sans logo.
    const axes = loin ? null : piece('axes-pivots', 1.125, [.46, .48, .50]);
    for (const s of [-1, 1]) {
      const pivot = piece('pivot-' + (s < 0 ? 'g' : 'd'), 7.25, JOINT);
      const centre = peau(s * 1.46, .010), normale = normalePeau(s * 1.46, .010);
      const U = unit(cross([0, 1, 0], normale)), V = unit(cross(normale, U));
      const n = fin ? 24 : loin ? 4 : 10, c = add(centre, mul(normale, .0024));
      const cercle = (a, r, h) => add(add(add(c, mul(U, r * Math.cos(a))), mul(V, r * Math.sin(a))), mul(normale, h));
      for (let i = 0; i < n; i++) {
        const a = 2 * PI * i / n, b = 2 * PI * (i + 1) / n;
        triangle(pivot, c, cercle(a, .0105, 0), cercle(b, .0105, 0), normale, normale, normale);
        if (!loin) {
          const a0 = cercle(a, .012, -.0024), b0 = cercle(b, .012, -.0024), a1 = cercle(a, .0105, 0), b1 = cercle(b, .0105, 0);
          const biseau = q => unit(add(mul(add(mul(U, Math.cos(q)), mul(V, Math.sin(q))), .0024), mul(normale, .0015)));
          const an = biseau(a), bn = biseau(b);
          triangle(pivot, a0, b0, b1, an, bn, bn); triangle(pivot, a0, b1, a1, an, bn, an);
        }
      }
      if (axes) {
        const nAxe = fin ? 16 : 8, centreAxe = add(c, mul(normale, .0011));
        const biseau = a => unit(add(mul(add(mul(U, Math.cos(a)), mul(V, Math.sin(a))), .00095), mul(normale, .001)));
        for (let i = 0; i < nAxe; i++) {
          const a = 2 * PI * i / nAxe, b = 2 * PI * (i + 1) / nAxe;
          const a0 = cercle(a, .0048, .00015), b0 = cercle(b, .0048, .00015);
          const a1 = cercle(a, .0038, .0011), b1 = cercle(b, .0038, .0011);
          const an = biseau(a), bn = biseau(b);
          triangle(axes, centreAxe, a1, b1, normale, normale, normale);
          triangle(axes, a0, b0, b1, an, bn, bn); triangle(axes, a0, b1, a1, an, bn, an);
        }
        patch(pivot, (u, v) => add(add(add(c, mul(U, .0028 * u)), mul(V, .00045 * v)), mul(normale, .00115)), [-1, 1], [-1, 1], () => normale);
      }
    }

    const col = piece('col-ignifuge', 29.125, TISSU, 'buste');
    const corps = piece('epaules', 29.125, TISSU, 'buste');
    const jugulaire = piece('jugulaire', 29.375, SANGLE);
    const na = fin ? 72 : loin ? 8 : 28;
    function corpsPoint(a, y) {
      const [rx, rz, cx] = torse(y), t = clamp((y + .40) / .18, 0, 1);
      const plis = loin ? 0 : .0013 * Math.sin(12 * a) ** 2 * Math.sin(PI * t) *
        (Math.sin(29 * t + 2 * Math.cos(4 * a)) + .35 * Math.sin(51 * t + .5 * Math.cos(6 * a)));
      return [cx + (rx + plis) * Math.cos(a), y, (rz + plis * Math.cos(a) ** 2) * Math.sin(a)];
    }
    function normaleCorps(a, y) {
      const h = 1e-5;
      return unit(cross(sub(corpsPoint(a, Math.min(-.22, y + h)), corpsPoint(a, Math.max(-.4, y - h))), sub(corpsPoint(a + h, y), corpsPoint(a - h, y))));
    }
    const cercle = steps(-PI, PI, na), ysCorps = loin ? [-.400, -.318, -.220] :
      [...steps(-.4, -.318, fin ? 7 : 2).slice(0, -1), ...steps(-.318, -.22, fin ? 10 : 4)];
    patch(corps, corpsPoint, cercle, ysCorps, normaleCorps);
    // Fermetures cachées : pas de vue du dessous à travers le buste.
    for (const y of [-.4, -.22]) for (let i = 0; i < na; i++) {
      const n = [0, y === -.4 ? -1 : 1, 0];
      triangle(corps, [torse(y)[2], y, 0], corpsPoint(cercle[i], y), corpsPoint(cercle[i + 1], y), n, n, n);
    }
    function colPoint(a, t) {
      const y = lerp(-.240, -.139, t), w = lerp(.077, .060, t);
      const pli = loin ? 0 : .0012 * Math.cos(16 * a) * Math.sin(PI * t) ** 2;
      return [-.015 + (w + pli) * Math.cos(a), y, (w * .96 + pli) * Math.sin(a)];
    }
    patch(col, colPoint, steps(-PI, PI, fin ? 40 : loin ? 8 : 16), steps(0, 1, fin ? 8 : loin ? 1 : 3),
      (a, t) => unit([Math.cos(a), .17, Math.sin(a) / .96]));
    patch(jugulaire, (u, v) => [.048 + .010 * Math.sin(PI * u) + (v - .5) * .018,
      -.134 - .067 * Math.sin(PI * u), lerp(-.096, .096, u)], steps(0, 1, fin ? 20 : loin ? 2 : 8), [0, 1],
      (u, v) => unit([0, -.192, -.067 * PI * Math.cos(PI * u)]));
    // La sangle ne doit pas disparaître vue du dessous. Épaisseur textile près,
    // deux faces sur une même feuille aux LOD distants pour garder leurs budgets.
    if (fin) epaissir(jugulaire, .0012);
    else for (const tri of jugulaire.tri.slice()) {
      triangle(jugulaire, ...tri.slice(0, 3), ...tri.slice(3).map(n => mul(n, -1)));
    }

    for (const s of [-1, 1]) {
      const harnais = piece('harnais-' + (s < 0 ? 'g' : 'd'), 29.375, SANGLE, 'buste');
      if (loin) {
        // Au loin, découper les sangles sur les vraies faces du buste. Une
        // courbe lisse indépendante traverserait les grandes facettes du LOD.
        function couper(poly, limite, sens) {
          const out = [];
          for (let i = 0; i < poly.length; i++) {
            const a = poly[i], b = poly[(i + 1) % poly.length];
            const dedansA = sens * (a.a - limite) >= 0, dedansB = sens * (b.a - limite) >= 0;
            if (dedansA) out.push(a);
            if (dedansA !== dedansB) {
              const t = (limite - a.a) / (b.a - a.a);
              out.push({ a: limite, p: add(a.p, mul(sub(b.p, a.p), t)), n: unit(add(a.n, mul(sub(b.n, a.n), t))) });
            }
          }
          return out;
        }
        for (const centre of [s * PI / 4, s * 3 * PI / 4]) for (const tri of corps.tri) {
          if (Math.max(tri[0][1], tri[1][1], tri[2][1]) - Math.min(tri[0][1], tri[1][1], tri[2][1]) < 1e-8) continue;
          let poly = tri.slice(0, 3).map((p, i) => {
            const [rx, rz, cx] = torse(p[1]);
            return { p, n: tri[i + 3], a: Math.atan2(p[2] / rz, (p[0] - cx) / rx) };
          });
          poly = couper(couper(poly, centre - .18, 1), centre + .18, -1);
          for (let i = 1; i < poly.length - 1; i++) {
            const a = poly[0], b = poly[i], c = poly[i + 1], point = v => add(v.p, mul(v.n, .0015));
            triangle(harnais, point(a), point(b), point(c), a.n, b.n, c.n);
          }
        }
        continue;
      }
      function chemin(t) {
        const a = lerp(.37, PI - .37, t), y = -.382 + .137 * Math.sin(PI * t);
        return { a: s * a, y, p: corpsPoint(s * a, y), n: normaleCorps(s * a, y) };
      }
      function coordBande(u, t) {
        const c = chemin(t), h = 1e-5, tangent = unit(sub(chemin(t + h).p, chemin(t - h).p));
        const largeur = unit(cross(tangent, c.n));
        const da = mul(sub(corpsPoint(c.a + h, c.y), corpsPoint(c.a - h, c.y)), 1 / (2 * h));
        const dy = mul(sub(corpsPoint(c.a, c.y + h), corpsPoint(c.a, c.y - h)), 1 / (2 * h));
        const aa = dot(da, da), yy = dot(dy, dy), ay = dot(da, dy), det = aa * yy - ay * ay;
        const wa = dot(largeur, da), wy = dot(largeur, dy), distance = .0225 * u;
        return [c.a + distance * (wa * yy - wy * ay) / det, c.y + distance * (wy * aa - wa * ay) / det];
      }
      function bande(u, t) {
        const [a, y] = coordBande(u, t);
        return add(corpsPoint(a, y), mul(normaleCorps(a, y), .0032 + .0005 * (1 - u * u)));
      }
      patch(harnais, bande, fin ? [-1, -.75, 0, .75, 1] : [-1, 0, 1], steps(0, 1, fin ? 48 : loin ? 4 : 16),
        (u, t) => { const [a, y] = coordBande(u, t); return normaleCorps(a, y); });
    }

    // Enveloppe rigide identique aux trois niveaux. Recalage millimétrique des
    // extrêmes échantillonnés ; normales corrigées par l'inverse transposée.
    const rigid = pieces.filter(p => p.groupe === 'casque' && p.mat !== 29.375);
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const p of rigid) for (const tri of p.tri) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], tri[i][k]); hi[k] = Math.max(hi[k], tri[i][k]);
    }
    const cible = [.335, .300, .262], echelle = cible.map((v, k) => v / (hi[k] - lo[k]));
    for (const p of pieces) if (p.groupe === 'casque') for (const tri of p.tri) {
      for (let i = 0; i < 3; i++) tri[i] = tri[i].map((v, k) => (v - (lo[k] + hi[k]) / 2) * echelle[k]);
      for (let i = 3; i < 6; i++) tri[i] = unit(tri[i].map((v, k) => v / echelle[k]));
    }
    return pieces.filter(p => p.tri.length);
  }
  B.poste['casque'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
