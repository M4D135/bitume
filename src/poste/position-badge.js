(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // x : face avant, y : haut, z : droite. Toutes les cotes sont en mètres.
  // Un seul index commande la roue complète P1…P20, sans texture ni police.
  const W = .025, H = .015, Y = H / 2;
  const PALETTE = {
    cadre: [1.125, [.095, .087, .074]],
    ambre: [17, [.78, .35, .038]], graphite: [7.375, [.028, .031, .035]],
    sombre: [7, [.027, .020, .013]], clair: [18.125, [.91, .77, .52]]
  };
  const CHIFFRES = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const n = Math.hypot(...a); return a.map(v => v / n); };
  const point = (x, p) => [x, Y + p[1], p[0]];

  function piece(nom, teinte) {
    const [mat, couleur] = PALETTE[teinte];
    return { nom: 'poste-position-badge-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'position-badge' };
  }

  function contour(w, h, r, subdivisions) {
    const points = [];
    for (let c = 0; c < 4; c++) {
      const a = c * Math.PI / 2, milieu = a + Math.PI / 4;
      const z = Math.sign(Math.cos(milieu)) * (w / 2 - r);
      const y = Math.sign(Math.sin(milieu)) * (h / 2 - r);
      for (let i = 0; i <= subdivisions; i++) {
        const t = a + i * Math.PI / (2 * subdivisions);
        points.push([z + r * Math.cos(t), y + r * Math.sin(t)]);
      }
    }
    return points;
  }

  // Volumes convexes fermés. Caps plans, normales latérales pondérées par angle
  // et séparées des caps : aucun arrondi artificiel au centre de la face.
  function volume(p, anneaux) {
    const n = anneaux[0].length, points = anneaux.flat();
    const centre = [0, 0, 0];
    for (const v of points) for (let i = 0; i < 3; i++) centre[i] += v[i] / points.length;
    const lisses = points.map(() => [0, 0, 0]), faces = [];
    function face(a, b, c, cap) {
      let normale = cross(sub(points[b], points[a]), sub(points[c], points[a]));
      if (dot(normale, sub(points[a], centre)) < 0) {
        [b, c] = [c, b]; normale = normale.map(v => -v);
      }
      normale = unit(normale);
      const ids = [a, b, c];
      faces.push({ ids, normale, cap });
      if (!cap) for (let j = 0; j < 3; j++) {
        const i = ids[j], u = sub(points[ids[(j + 1) % 3]], points[i]);
        const v = sub(points[ids[(j + 2) % 3]], points[i]);
        const angle = Math.atan2(Math.hypot(...cross(u, v)), dot(u, v));
        for (let k = 0; k < 3; k++) lisses[i][k] += normale[k] * angle;
      }
    }
    for (let k = 0; k < anneaux.length - 1; k++) for (let i = 0; i < n; i++) {
      const a = k * n + i, b = k * n + (i + 1) % n;
      face(a, b, b + n, false); face(a, b + n, a + n, false);
    }
    const fin = points.length - n;
    for (let i = 1; i < n - 1; i++) {
      face(0, i, i + 1, true); face(fin, fin + i, fin + i + 1, true);
    }
    const normales = lisses.map(unit);
    for (const { ids, normale, cap } of faces) {
      p.tri.push([...ids.map(i => points[i]), ...ids.map(i => cap ? normale : normales[i])]);
    }
  }

  function coque(p, profils, subdivisions) {
    volume(p, profils.map(([x, retrait, rayon]) => contour(W - 2 * retrait, H - 2 * retrait, rayon, subdivisions).map(v => point(x, v))));
  }

  // Les segments sont de vrais petits reliefs chanfreinés, tous regroupés dans
  // UNE pièce digit-wheel. Au LOD distant, tétraèdres aplatis à silhouette
  // quadrangulaire : deux faces avant, deux arrière, aucun volume ouvert.
  function segment(p, z, y, longueur, epaisseur, vertical, loin) {
    const xy = (u, v) => typeof vertical === 'number'
      ? [z + u * Math.cos(vertical) - v * Math.sin(vertical), y + u * Math.sin(vertical) + v * Math.cos(vertical)]
      : vertical ? [z + v, y + u] : [z + u, y + v];
    const x = .0011;
    if (loin) {
      const l = longueur / 2, e = epaisseur / 2;
      const pts = [point(x + .00008, xy(-l, -e)), point(x + .000045, xy(l, -e)),
        point(x + .00008, xy(l, e)), point(x + .000045, xy(-l, e))];
      const centre = pts[0].map((_, i) => pts.reduce((s, a) => s + a[i], 0) / 4);
      for (const ids of [[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 3, 2]]) {
        let [a, b, c] = ids.map(i => pts[i]);
        let n = cross(sub(b, a), sub(c, a));
        if (dot(n, sub(a, centre)) < 0) { [b, c] = [c, b]; n = n.map(v => -v); }
        n = unit(n); p.tri.push([a, b, c, n, n, n]);
      }
      return;
    }
    function profil(profondeur, marge) {
      const l = longueur / 2 - marge, e = epaisseur / 2 - marge, b = e * .72;
      return [[-l, 0], [-l + b, -e], [l - b, -e], [l, 0], [l - b, e], [-l + b, e]]
        .map(([u, v]) => point(profondeur, xy(u, v)));
    }
    volume(p, [profil(x + .000012, 0), profil(x + .000085, 0), profil(x + .00018, .000065)]);
  }

  function glyphes(p, position, loin) {
    const signes = ['P', ...String(position)];
    const largeurs = signes.map(c => c === '1' ? .0034 : .0046);
    const espace = .00120, total = largeurs.reduce((a, b) => a + b, 0) + espace * (signes.length - 1);
    let bord = -total / 2;
    signes.forEach((c, i) => {
      const w = largeurs[i], z = bord + w / 2;
      bord += w + espace;
      const t = .00098, dz = w / 2 - t / 2, yh = .00422, yv = .00218;
      if (c === '1') {
        segment(p, z + .0007, 0, .0089, t, true, loin);
        segment(p, z - .00065, .00325, .00165, .00066, Math.PI / 4, loin);
        return;
      }
      const s = c === 'P' ? 'abefg' : CHIFFRES[Number(c)];
      const segments = {
        a: [z, yh, w - .00125, false], g: [z, 0, w - .00125, false], d: [z, -yh, w - .00125, false],
        f: [z - dz, yv, .00312, true], b: [z + dz, yv, .00312, true],
        e: [z - dz, -yv, .00312, true], c: [z + dz, -yv, .00312, true]
      };
      for (const lettre of s) {
        const [u, v, l, vertical] = segments[lettre];
        segment(p, u, v, l, t, vertical, loin);
      }
    });
  }

  B.poste['position-badge'] = {
    placement: { recul: [0, 0], pas: .03, souplesse: 0, rayon: .013, raccord: 0 },
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const valeur = o.position ?? o.rang;
      const position = typeof valeur === 'number' && Number.isFinite(valeur) ? Math.max(1, Math.min(20, Math.trunc(valeur))) : 1;
      const loin = o.niveau === 1, top = position <= 3, teinte = top ? 'ambre' : 'graphite';
      const face = piece('fond', teinte), roue = piece('digit-wheel', top ? 'sombre' : 'clair');
      if (loin) {
        coque(face, [[-.00155, 0, .0020], [.0011, 0, .0020]], 1);
        glyphes(roue, position, true);
        return [face, roue];
      }
      const cadre = piece('cadre', 'cadre');
      coque(cadre, [[-.00155, .00035, .00185], [-.00118, 0, .0022], [.00027, 0, .0022], [.00058, .00034, .00186]], 5);
      coque(face, [[.00038, .00066, .00152], [.00084, .00060, .00158], [.0011, .00081, .00137]], 5);
      glyphes(roue, position, false);
      return [cadre, face, roue];
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
