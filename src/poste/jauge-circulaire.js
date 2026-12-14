(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Instrument vertical, diamètre 80 mm, x avant, y haut, z droite.
  // La calotte, le fond et la mécanique sont indépendants pour le tri FX.
  const TAU = 2 * Math.PI, Y = .04, R = .04;
  const NOM = 'jauge-circulaire';
  const unit = a => {
    const l = Math.hypot(...a);
    return a.map(v => v / l);
  };
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const point = (x, r, a) => [x, Y + r * Math.cos(a), r * Math.sin(a)];
  const normale = (n, a) => [n[0], n[1] * Math.cos(a), n[1] * Math.sin(a)];
  const bord = (a, b) => unit([a[1] - b[1], b[0] - a[0]]);

  // Profil de révolution orienté du dos vers l'avant à l'extérieur.
  // Pour une bague, le retour passe par l'alésage, jamais par un disque fictif.
  // Normales analytiques : bissectrice des normales des deux segments du profil.
  function revolution(piece, profil, n, ferme, arc) {
    const k = profil.length, anneaux = [], normales = [];
    for (let j = 0; j < k; j++) {
      const p = profil[j], pole = p[1] === 0;
      let m;
      if (pole) m = [j === 0 ? -1 : 1, 0];
      else {
        const a = bord(profil[(j + k - 1) % k], p);
        const b = bord(p, profil[(j + 1) % k]);
        m = arc && j >= arc.debut ? unit([p[0] - arc.centre, p[1]]) : unit([a[0] + b[0], a[1] + b[1]]);
      }
      anneaux.push(Array.from({ length: n }, (_, i) => point(p[0], p[1], pole ? 0 : TAU * i / n)));
      normales.push(Array.from({ length: n }, (_, i) => normale(m, TAU * i / n)));
    }
    function face(j, a, l, b, m, c) {
      const pj = anneaux[j][a], pl = anneaux[l][b], pm = anneaux[m][c];
      // Fond plat : le pli du disque ne doit pas courber son éclairage.
      if (pj[0] === pl[0] && pj[0] === pm[0] && (profil[j][1] === 0 || profil[l][1] === 0 || profil[m][1] === 0)) {
        const n = [j === 0 && profil[j][1] === 0 ? -1 : 1, 0, 0];
        piece.tri.push([pj, pl, pm, n, n, n]);
      } else piece.tri.push([pj, pl, pm, normales[j][a], normales[l][b], normales[m][c]]);
    }
    for (let j = 0; j < (ferme ? k : k - 1); j++) {
      const l = (j + 1) % k;
      for (let i = 0; i < n; i++) {
        const v = (i + 1) % n;
        if (profil[j][1] === 0) face(j, i, l, v, l, i);
        else if (profil[l][1] === 0) face(j, i, j, v, l, i);
        else { face(j, i, j, v, l, v); face(j, i, l, v, l, i); }
      }
    }
  }

  // Prisme fermé. Le contour est direct dans le plan yz (vu depuis +x).
  // Les chants gardent le pli de la gravure et la face sa normale exacte.
  function prisme(piece, contour, x0, x1) {
    const dos = contour.map(([y, z]) => [x0, Y + y, z]);
    const avant = contour.map(([y, z]) => [x1, Y + y, z]);
    const k = contour.length, nf = [1, 0, 0], nd = [-1, 0, 0];
    for (let i = 1; i < k - 1; i++) {
      piece.tri.push([avant[0], avant[i], avant[i + 1], nf, nf, nf]);
      piece.tri.push([dos[0], dos[i + 1], dos[i], nd, nd, nd]);
    }
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k, n = unit(cross(sub(dos[j], dos[i]), sub(avant[j], dos[i])));
      piece.tri.push([dos[i], dos[j], avant[j], n, n, n], [dos[i], avant[j], avant[i], n, n, n]);
    }
  }
  // Aiguille laquée : dos plat, deux pans longitudinaux sur une arête fine.
  // Le toit remplace la face plane sans augmenter le budget du LOD de plus de 2.
  function aiguilleBiseautee(piece, angle) {
    const contour = tourner([[-.0056, 0], [.0015, -.00066], [.029, 0], [.0015, .00066]], angle);
    const dos = contour.map(([y, z]) => [.00115, Y + y, z]);
    const face = contour.map(([y, z]) => [.00165, Y + y, z]);
    const sommet = [.00205, Y + .0015 * Math.cos(angle), .0015 * Math.sin(angle)];
    function tri(a, b, c) {
      const n = unit(cross(sub(b, a), sub(c, a)));
      piece.tri.push([a, b, c, n, n, n]);
    }
    tri(dos[0], dos[2], dos[1]); tri(dos[0], dos[3], dos[2]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      tri(dos[i], dos[j], face[j]); tri(dos[i], face[j], face[i]);
      tri(face[i], face[j], sommet);
    }
  }
  // LOD : trait de section pyramidale à face plane, 6 triangles fermés.
  function traitLoin(piece, contour, x0, x1) {
    const haut = contour.map(([y, z]) => [x1, Y + y, z]);
    const bas = [x0, haut.reduce((s, p) => s + p[1], 0) / 4,
      haut.reduce((s, p) => s + p[2], 0) / 4];
    const n = [1, 0, 0];
    piece.tri.push([haut[0], haut[1], haut[2], n, n, n], [haut[0], haut[2], haut[3], n, n, n]);
    for (let i = 0; i < 4; i++) {
      const a = haut[(i + 1) % 4], b = haut[i], m = unit(cross(sub(b, a), sub(bas, a)));
      piece.tri.push([a, b, bas, m, m, m]);
    }
  }
  // Coordonnées locales radiale/tangentielle, conservant le sens des faces.
  function tourner(contour, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return contour.map(([r, t]) => [r * c - t * s, r * s + t * c]);
  }
  function teinte(graine) {
    let h = 2166136261;
    if (typeof graine === 'number' && Number.isFinite(graine)) h = graine >>> 0;
    else if (typeof graine === 'string') {
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
    }
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return .95 + .10 * (((h ^ (h >>> 16)) >>> 0) / 4294967295);
  }

  B.poste[NOM] = {
    placement: { recul: [0, 0], pas: .10, souplesse: 0, rayon: R, raccord: 0 },
    // valeur : fraction 0..1 du balayage de 270°, sans unité ni chiffre imprimé.
    // Les saisons et le vent n'affectent pas un instrument de tableau de bord.
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const loin = o.niveau === 1, n = loin ? 16 : 64;
      const v = Number.isFinite(o.valeur) ? Math.max(0, Math.min(1, o.valeur)) : .62;
      const pieces = [], t = teinte(o.graine);
      function piece(nom, mat, couleur, alpha) {
        const p = { nom: 'poste-' + NOM + '-' + nom, tri: [], mat, couleur, groupe: NOM };
        // Même convention FX que le saute-vent de voiture.js ; pas de nouveau matériau.
        if (alpha !== undefined) { p.fx = true; p.alpha = alpha; }
        pieces.push(p);
        return p;
      }
      const corps = piece('cerclage', 1.125, [.073, .059, .048]);
      revolution(corps, loin ? [[-.005, R], [.0028, R], [.0028, .0355]] :
        [[-.005, R], [.0007, R], [.003, .038], [.003, .0355], [-.005, .0355]], n, true);
      if (!loin) {
        const filet = piece('filet-ambre', 1.25, [.62, .28, .072]);
        revolution(filet, [[.003, .0382], [.00342, .0378], [.003, .03735]], n, true);
      }
      const fond = piece('fond-graphite', 17, [.019 * t, .020 * t, .021 * t], .88);
      revolution(fond, loin ? [[-.0014, 0], [.0004, .036], [.0004, 0]] :
        [[-.0014, 0], [-.0014, .036], [.0004, .036], [.0004, 0]], n, false);
      const majeures = piece('graduations-majeures', 18.125, [.68, .47, .28]);
      const mineures = loin ? null : piece('graduations-mineures', 18.125, [.37, .27, .16]);
      for (let i = 0; i <= 30; i++) {
        const majeur = i % 5 === 0;
        if (loin && !majeur) continue;
        const a = (-135 + 9 * i) * Math.PI / 180;
        const r0 = majeur ? .0267 : .0304, r1 = .0335, w = majeur ? .00048 : .00024;
        const contour = [[r0, -w * .68], [r1, -w], [r1, w], [r0, w * .68]];
        (loin ? traitLoin : prisme)(majeur ? majeures : mineures, tourner(contour, a), .00043, .00065);
      }
      const aiguille = piece('aiguille', 16, [.94, .32, .045]);
      const angle = (-135 + 270 * v) * Math.PI / 180;
      aiguilleBiseautee(aiguille, angle);
      const pivot = piece('pivot', 1.125, [.17, .125, .087]);
      revolution(pivot, loin ? [[.001, 0], [.00165, .0029], [.00255, 0]] :
        [[.001, 0], [.001, .0029], [.00225, .0029], [.00255, .00255], [.00255, 0]], loin ? 8 : 16, false);
      // Calotte fermée : face arrière à 3,2 mm, bombé de 3,6 mm au centre.
      // Coefficient de transmission via la passe FX (le mesh ne simule pas l'IOR).
      const verre = piece('verre-bombe', 1.25, [.63, .60, .55], .09);
      const rs = (.035 * .035 + .0028 * .0028) / (.0028 * 2), centre = .0068 - rs;
      const calotte = r => centre + Math.sqrt(rs * rs - r * r);
      revolution(verre, loin ? [[.0032, 0], [.0032, .0353], [.004, .035], [calotte(.021), .021], [.0068, 0]] :
        [[.0032, 0], [.0032, .0349], [.0036, .0353], [.004, .035], [calotte(.021), .021], [.0068, 0]], n, false,
      { debut: loin ? 2 : 3, centre });
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
