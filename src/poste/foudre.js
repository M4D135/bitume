(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // x avant, y haut, z droite, mètres. t en secondes depuis l'amorce.
  // Epaisseur = diamètre apparent du canal (hors halo) ; intensité relative.
  // Les branches sont des listes ordonnées, ancrées à un sommet existant.
  // Le rendu peut parcourir segments, et multiplier son intensité par intensite(t).
  const TAU = 2 * Math.PI;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const norm = a => Math.hypot(a[0], a[1], a[2]);
  const unit = a => mul(a, 1 / norm(a));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const mix = (a, b, t) => add(a, mul(sub(b, a), t));

  function alea(graine) {
    let s = 4;
    if (typeof graine === 'number' && Number.isFinite(graine)) s = graine >>> 0;
    if (typeof graine === 'string') {
      s = 2166136261;
      for (let i = 0; i < graine.length; i++) s = Math.imul(s ^ graine.charCodeAt(i), 16777619);
    }
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function point(p, repli) {
    if (p && !Array.isArray(p) && !ArrayBuffer.isView(p)) p = [p.x, p.y, p.z];
    if (p && p.length === 3 && Array.from(p).every(v => Number.isFinite(v) && Math.abs(v) <= 1e7)) return Array.from(p);
    return repli.slice();
  }

  function repere(a, b) {
    const w = unit(sub(b, a));
    const u = unit(cross(w, Math.abs(w[1]) < .9 ? [0, 1, 0] : [1, 0, 0]));
    return [w, u, cross(w, u)];
  }

  // Déplacement fractal des milieux dans le plan transversal à l'axe du canal.
  // Amplitudes décroissantes : méandres larges, cassures fines. Extrémités fixes.
  function canal(a, b, profondeur, rugosite, rnd, sol) {
    const [, u, v] = repere(a, b);
    const longueur = norm(sub(b, a));
    const points = [a];
    function diviser(p, q, n, amplitude) {
      if (!n) { points.push(q); return; }
      const angle = TAU * rnd();
      const d = amplitude * (.30 + .70 * rnd());
      const m = add(mix(p, q, .5), add(mul(u, d * Math.cos(angle)), mul(v, d * Math.sin(angle))));
      if (sol) m[1] = clamp(m[1], Math.min(p[1], q[1]), Math.max(p[1], q[1]));
      else if (p[1] >= 0 && q[1] >= 0) m[1] = Math.max(0, m[1]);
      diviser(p, m, n - 1, amplitude * .57);
      diviser(m, q, n - 1, amplitude * .57);
    }
    diviser(a, b, profondeur, longueur * rugosite);
    return points;
  }

  function convertir(points, largeur, lumiere, branche) {
    const segments = [];
    for (let i = 0; i < points.length - 1; i++) {
      const f = i / (points.length - 1);
      const g = branche ? Math.pow(1 - f, .85) : 1 - .25 * f;
      segments.push({ a: points[i], b: points[i + 1], epaisseur: largeur * g,
        intensite: lumiere * (branche ? .13 + .87 * g : .92 + .08 * g) });
    }
    return segments;
  }

  function lisse(x) { return x * x * (3 - 2 * x); }
  // Front rapide mais continu, décroissance biexponentielle (canal chaud).
  function impulsion(t, debut, front, amplitude, queue) {
    const d = t - debut;
    if (d <= 0 || d >= queue) return 0;
    if (d < front) return amplitude * lisse(d / front);
    const x = d - front;
    return amplitude * (.78 * Math.exp(-x / .013) + .22 * Math.exp(-x / .047)) * lisse(clamp((queue - d) / .025, 0, 1));
  }

  function chronologie(rnd) {
    const coup = .045 + .012 * rnd();
    const n = rnd() < .5 ? 2 : 3;
    const reprises = [];
    let instant = coup;
    for (let i = 0; i < n; i++) {
      instant += .085 + .055 * rnd();
      reprises.push([instant, (.76 - .12 * i) * (.85 + .15 * rnd())]);
    }
    const duree = instant + .155;
    function intensite(t) {
      if (!Number.isFinite(t) || t <= 0 || t >= duree) return 0;
      if (t < coup) {
        const f = t / coup;
        return .055 * Math.pow(f, 1.7) * (.35 + .65 * Math.pow(Math.sin(44 * Math.PI * f), 2)) * lisse(clamp((coup - t) / .004, 0, 1));
      }
      let v = impulsion(t, coup, .0014, 1, .155);
      for (let i = 0; i < reprises.length; i++) v += impulsion(t, reprises[i][0], .0018, reprises[i][1], .155);
      return Math.min(1, v);
    }
    return { intensite, duree, rallumages: n };
  }

  function creer(options) {
    options = options && typeof options === 'object' ? options : {};
    const rnd = alea(options.graine);
    const formeDemandee = options.forme;
    const forceForme = formeDemandee === 'nuage-sol' || formeDemandee === 'dans-le-nuage' || formeDemandee === 'lointain';
    const defautA = formeDemandee === 'lointain' ? [-800, 1700, 11000] : [0, 1100, 0];
    const defautB = formeDemandee === 'dans-le-nuage' ? [150, 1000, 1300] : formeDemandee === 'lointain' ? [100, 0, 11200] : [120, 0, 80];
    const depart = point(options.depart, defautA);
    const arrivee = point(options.arrivee, defautB);
    const forme = forceForme ? formeDemandee : Math.min(depart[1], arrivee[1]) <= 1 ? 'nuage-sol' : 'dans-le-nuage';
    const loin = forme === 'lointain';
    const sol = forme !== 'dans-le-nuage' && depart[1] >= 0 && arrivee[1] >= 0;
    const longueur = norm(sub(arrivee, depart));
    if (longueur < 1e-6) return { forme, tronc: [], branches: [], segments: [], intensite: () => 0, duree: 0, rallumages: 0 };
    const [w, u, v] = repere(depart, arrivee);
    const profondeur = clamp(Math.ceil(Math.log2(longueur / (loin ? 65 : 23))), 4, loin ? 6 : 7);
    const points = canal(depart, arrivee, profondeur, forme === 'dans-le-nuage' ? .23 : .19, rnd, sol);
    const largeur = clamp(longueur * .00048, .008, 1.2);
    const lumiere = loin ? .62 : 1;
    const tronc = convertir(points, largeur, lumiere, false);
    const branches = [];
    const nb = loin ? 3 : forme === 'dans-le-nuage' ? 8 : 6;
    const angle0 = TAU * rnd();

    function fourche(origine, longueurB, angle, axial, largeurB, lumB, profondeurB, enfant) {
      const lateral = add(mul(u, Math.cos(angle)), mul(v, Math.sin(angle)));
      const direction = unit(add(mul(w, axial), lateral));
      const fin = add(origine, mul(direction, longueurB));
      if (sol) fin[1] = clamp(fin[1], Math.min(depart[1], arrivee[1]) + .02 * Math.abs(depart[1] - arrivee[1]), Math.max(depart[1], arrivee[1]));
      else if (depart[1] >= 0 && arrivee[1] >= 0) fin[1] = Math.max(0, fin[1]);
      if (norm(sub(fin, origine)) < 1e-7) return;
      const pts = canal(origine, fin, profondeurB, .16, rnd, sol);
      branches.push(convertir(pts, largeurB, lumB, true));
      if (enfant) {
        const j = clamp(Math.floor((pts.length - 1) * (.28 + .30 * rnd())), 1, pts.length - 2);
        fourche(pts[j], longueurB * (.36 + .23 * rnd()), angle + (rnd() < .5 ? -1 : 1) * (.55 + .55 * rnd()), axial * .8,
          largeurB * .55, lumB * .78, Math.max(2, profondeurB - 1), false);
      }
    }
    for (let i = 0; i < nb; i++) {
      const f = .06 + .78 * (i + .15 + .7 * rnd()) / nb;
      const j = clamp(Math.floor(f * (points.length - 1)), 1, points.length - 2);
      const longueurB = longueur * (i === 1 ? .35 + .14 * rnd() : .10 + .29 * rnd()) * (1 - .38 * f);
      const angle = angle0 + i * 2.39996323 + .60 * (rnd() - .5);
      fourche(points[j], longueurB, angle, .35 + .95 * rnd(), largeur * (.34 + .24 * rnd()), lumiere * (.56 + .23 * rnd()),
        clamp(Math.ceil(Math.log2(longueurB / (loin ? 65 : 23))), 2, loin ? 3 : 5), !loin && i % 2 === 0);
    }
    const segments = tronc.concat(...branches);
    return { forme, tronc, branches, segments, ...chronologie(alea(options.graine)) };
  }

  B.poste.foudre = { creer, intensite: chronologie(alea(4)).intensite };
})(globalThis.BITUME = globalThis.BITUME || {});
