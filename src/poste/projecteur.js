/* BITUME — mât de circuit, référence d'ambiance 02-circuit.png.
 * Mètres : x vers la piste, y vertical, z à droite. Hauteur hors tout : 18 m.
 * Aucun raccordement de scène ici. Les verres portent emissif et son alias
 * emissive pour FERRO ; leur émission ne crée pas de source lumineuse monde.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI;
  const add = (a, b) => a.map((v, k) => v + b[k]);
  const sub = (a, b) => a.map((v, k) => v - b[k]);
  const mul = (a, s) => a.map(v => v * s);
  const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(...a));

  function triangle(piece, a, b, c, na, nb = na, nc = na) {
    // Les normales analytiques déterminent l'extérieur, y compris les bouchons.
    if (dot(cross(sub(b, a), sub(c, a)), add(add(na, nb), nc)) < 0)
      piece.tri.push([a, c, b, na, nc, nb]);
    else piece.tri.push([a, b, c, na, nb, nc]);
  }
  function quad(piece, a, b, c, d, n) {
    triangle(piece, a, b, c, n);
    triangle(piece, a, c, d, n);
  }
  function boite(piece, centre, taille, axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
    const point = (x, y, z) => add(centre, add(add(mul(axes[0], x * taille[0] / 2), mul(axes[1], y * taille[1] / 2)), mul(axes[2], z * taille[2] / 2)));
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
      const i = (k + 1) % 3, j = (k + 2) % 3;
      const face = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
        const q = [0, 0, 0]; q[k] = s; q[i] = u; q[j] = v;
        return point(...q);
      });
      quad(piece, ...face, mul(axes[k], s));
    }
  }
  function tube(piece, a, b, r0, r1, n, ferme = true) {
    const delta = sub(b, a), longueur = Math.hypot(...delta), axe = unit(delta);
    const u = unit(cross(Math.abs(axe[1]) < .9 ? [0, 1, 0] : [1, 0, 0], axe));
    const v = cross(axe, u);
    const rayon = i => add(mul(u, Math.cos(2 * PI * i / n)), mul(v, Math.sin(2 * PI * i / n)));
    for (let i = 0; i < n; i++) {
      const r = rayon(i), s = rayon((i + 1) % n);
      const a0 = add(a, mul(r, r0)), a1 = add(a, mul(s, r0));
      const b0 = add(b, mul(r, r1)), b1 = add(b, mul(s, r1));
      const nr = unit(add(r, mul(axe, (r0 - r1) / longueur)));
      const ns = unit(add(s, mul(axe, (r0 - r1) / longueur)));
      triangle(piece, a0, b0, b1, nr, nr, ns);
      triangle(piece, a0, b1, a1, nr, ns, ns);
      if (ferme) {
        triangle(piece, a, a1, a0, mul(axe, -1));
        triangle(piece, b, b0, b1, axe);
      }
    }
  }

  // Tube courbé continu : les sections partagées évitent les joints en dents de scie.
  function courbe(piece, points, rayon, sections) {
    const cercles = [], normales = [];
    for (let i = 0; i < points.length; i++) {
      const tangent = unit(sub(points[Math.min(i + 1, points.length - 1)], points[Math.max(0, i - 1)]));
      // Transport du repère : aucun retournement à l'approche de la verticale.
      const precedent = i ? normales[i - 1][0] : null;
      const projete = precedent && sub(precedent, mul(tangent, dot(precedent, tangent)));
      const u = projete && Math.hypot(...projete) > 1e-8 ? unit(projete)
        : unit(cross(Math.abs(tangent[1]) < .95 ? [0, 1, 0] : [1, 0, 0], tangent));
      const v = cross(tangent, u);
      const ns = Array.from({ length: sections }, (_, j) => add(mul(u, Math.cos(2 * PI * j / sections)), mul(v, Math.sin(2 * PI * j / sections))));
      normales.push(ns); cercles.push(ns.map(n => add(points[i], mul(n, rayon))));
    }
    for (let i = 0; i + 1 < points.length; i++) for (let j = 0; j < sections; j++) {
      const k = (j + 1) % sections;
      triangle(piece, cercles[i][j], cercles[i + 1][j], cercles[i + 1][k], normales[i][j], normales[i + 1][j], normales[i + 1][k]);
      triangle(piece, cercles[i][j], cercles[i + 1][k], cercles[i][k], normales[i][j], normales[i + 1][k], normales[i][k]);
    }
  }

  // Profil de révolution en coordonnées locales du projecteur : [avance, rayon].
  function revolution(piece, origine, axes, profil, n, fond) {
    const [axe, haut, droite] = axes;
    const radial = i => add(mul(haut, Math.cos(2 * PI * i / n)), mul(droite, Math.sin(2 * PI * i / n)));
    const point = (k, i) => add(origine, add(mul(axe, profil[k][0]), mul(radial(i), profil[k][1])));
    const normal = (k, i) => {
      const p = profil[Math.max(0, k - 1)], q = profil[Math.min(profil.length - 1, k + 1)];
      return unit(add(mul(radial(i), q[0] - p[0]), mul(axe, p[1] - q[1])));
    };
    for (let k = 0; k + 1 < profil.length; k++) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      triangle(piece, point(k, i), point(k + 1, i), point(k + 1, j), normal(k, i), normal(k + 1, i), normal(k + 1, j));
      triangle(piece, point(k, i), point(k + 1, j), point(k, j), normal(k, i), normal(k + 1, j), normal(k, j));
    }
    if (fond) for (let i = 0; i < n; i++)
      triangle(piece, add(origine, mul(axe, profil[0][0])), point(0, i), point(0, (i + 1) % n), mul(axe, -1));
  }

  B.poste['projecteur'] = {
    creer(options) {
      const leger = !!(options && Number.isFinite(options.niveau) && options.niveau >= 1);
      const pieces = [];
      function piece(nom, mat, couleur, emission) {
        const p = { nom: 'poste-projecteur-' + nom, tri: [], mat, couleur, groupe: 'projecteur' };
        if (emission) { p.emissif = emission; p.emissive = emission; }
        pieces.push(p); return p;
      }
      // Teintes directement linéaires ; pas de texture ni de matériau multicolore.
      const mat = piece('mat', 1.125, [.25, .28, .29]);
      const socle = piece('socle', 23, [.24, .225, .20]);
      const platine = piece('platine', 17, [.12, .14, .15]);
      const echelle = piece('echelle', 1.125, [.31, .34, .35]);
      const crinoline = piece('crinoline', 1.125, [.23, .26, .27]);
      const plateforme = piece('plateforme', 1.125, [.15, .175, .18]);
      const garde = piece('garde-corps', 1.125, [.25, .28, .29]);
      const traverses = piece('traverses', 17, [.085, .105, .11]);
      const coques = piece('coques', 17, [.085, .105, .115]);
      const verres = piece('verres', 1.25, [.82, .88, .91], 2.4);
      const cables = piece('cables', 7.25, [.012, .015, .018]);
      const cerclages = leger ? null : piece('cerclages', 1.25, [.43, .46, .47]);
      const supports = leger ? null : piece('supports', 17, [.11, .13, .14]);
      const boulons = leger ? null : piece('boulons', 1.125, [.33, .34, .34]);

      boite(socle, [0, .10, 0], [1.08, .20, 1.08]);
      boite(platine, [0, .245, 0], [.86, .09, .86]);
      tube(mat, [0, .29, 0], [0, 18, 0], .285, .105, leger ? 6 : 16);
      if (!leger) {
        for (const x of [-.32, .32]) for (const z of [-.32, .32]) {
          tube(boulons, [x, .29, z], [x, .345, z], .042, .042, 6);
          tube(platine, [x, .29, z], [x, .302, z], .06, .06, 8);
        }
        for (const y of [6.1, 12.1]) {
          const r = .285 - (y - .29) * .18 / 17.71;
          tube(platine, [0, y - .035, 0], [0, y + .035, 0], r + .012, r + .011, 16, false);
        }
        boite(platine, [.275, .93, 0], [.045, .36, .20]);
      }

      // Échelle en arrière ; émergence de 1,1 m au-dessus du plancher.
      for (const z of [-.29, .29])
        tube(echelle, [-.46, .28, z], [-.46, 16.28, z], .026, .026, leger ? 3 : 6, false);
      const barreaux = leger ? 16 : 50;
      for (let i = 0; i < barreaux; i++) {
        const y = .4 + i * 14.7 / (barreaux - 1);
        tube(echelle, [-.46, y, -.29], [-.46, y, .29], .016, .016, leger ? 3 : 5, false);
      }
      if (!leger) for (const y of [1, 4, 7, 10, 13, 15.1]) for (const z of [-.29, .29])
        tube(echelle, [-.46, y, z], [-.05, y, z * .50], .018, .018, 4, false);

      const cage = (t, y) => [-.46 - .70 * Math.cos(t), y, .29 * Math.sin(t) + .19 * Math.sin(2 * t)];
      const arceaux = leger ? 3 : 9, divisions = leger ? 4 : 12;
      for (let j = 0; j < arceaux; j++) {
        const y = 3 + j * 12.15 / (arceaux - 1);
        courbe(crinoline, Array.from({ length: divisions + 1 }, (_, i) => cage(-PI / 2 + i * PI / divisions, y)), .017, 3);
      }
      for (const t of (leger ? [-.86, .86] : [-.95, 0, .95]))
        tube(crinoline, cage(t, 3), cage(t, 15.15), .012, .012, leger ? 3 : 4, false);

      // Passage de l'échelle laissé ouvert entre les deux ailes du plancher.
      if (leger) {
        for (const z of [-.63, .63]) boite(plateforme, [-.35, 15.15, z], [1.7, .07, .64]);
      } else {
        for (const z of [-.63, .63]) for (let i = 0; i < 9; i++)
          boite(plateforme, [-1.12 + i * .19, 15.15, z], [.165, .06, .64]);
        for (const z of [-.88, .88]) boite(traverses, [-.35, 15.07, z], [1.7, .10, .055]);
      }
      boite(plateforme, [.40, 15.15, 0], [.20, .07, .62]);
      for (const z of [-.95, .95]) {
        tube(garde, [-1.2, 15.18, z], [-1.2, 16.27, z], .024, .024, leger ? 3 : 6, false);
        tube(garde, [-1.2, 16.27, z], [.50, 16.27, z], .024, .024, leger ? 3 : 6, false);
      }
      tube(garde, [-1.2, 16.27, -.95], [-1.2, 16.27, .95], .024, .024, leger ? 3 : 6, false);
      if (!leger) {
        for (const z of [-.95, .95]) {
          tube(garde, [.50, 15.18, z], [.50, 16.27, z], .024, .024, 6, false);
          tube(garde, [-1.2, 15.73, z], [.50, 15.73, z], .019, .019, 5, false);
          boite(plateforme, [-.35, 15.25, z], [1.7, .14, .025]);
          tube(supports, [0, 13.95, z * .15], [-1.15, 15.05, z * .87], .03, .03, 5, false);
        }
        tube(garde, [-1.2, 15.73, -.95], [-1.2, 15.73, .95], .019, .019, 5, false);
      }

      // Deux rangées de quatre, légèrement ouvertes en éventail vers la piste.
      for (const z of [-.78, .78])
        tube(traverses, [0, 15.13, z], [0, leger ? 17.52 : 17.19, z], .055, .055, leger ? 3 : 6, false);
      for (let ligne = 0; ligne < 2; ligne++) {
        const y = ligne ? 17.55 : 16.60;
        const assise = y - (leger ? 0 : .36);
        tube(traverses, [0, assise, -1.60], [0, assise, 1.60], .075, .075, leger ? 3 : 8, false);
        for (let colonne = 0; colonne < 4; colonne++) {
          const z = (colonne - 1.5) * .85;
          const inclinaison = ligne ? .16 : .34, azimut = (colonne - 1.5) * .06;
          const axe = [Math.cos(inclinaison) * Math.cos(azimut), -Math.sin(inclinaison), Math.cos(inclinaison) * Math.sin(azimut)];
          const haut = [Math.sin(inclinaison) * Math.cos(azimut), Math.cos(inclinaison), Math.sin(inclinaison) * Math.sin(azimut)];
          const droite = [-Math.sin(azimut), 0, Math.cos(azimut)];
          const axes = [axe, haut, droite], origine = [.25, y, z];
          const local = (x, u, v) => add(origine, add(add(mul(axe, x), mul(haut, u)), mul(droite, v)));
          const n = leger ? 8 : 18;
          if (leger) {
            // Huit côtés au verre, quatre au dos : silhouette ronde à coût réduit.
            const face = Array.from({ length: 8 }, (_, i) => local(.20, .327 * Math.cos(i * PI / 4), .327 * Math.sin(i * PI / 4)));
            const dos = Array.from({ length: 4 }, (_, i) => local(-.19, .24 * Math.cos(i * PI / 2), .24 * Math.sin(i * PI / 2)));
            const normal = t => unit(add(add(mul(haut, Math.cos(t)), mul(droite, Math.sin(t))), mul(axe, -.087 / .39)));
            for (let i = 0; i < 4; i++) {
              const j = (i + 1) % 4, a = i * 2, b = a + 1, c = (a + 2) % 8;
              const na = normal(a * PI / 4), nb = normal(b * PI / 4), nc = normal(c * PI / 4);
              triangle(coques, dos[i], face[a], face[b], na, na, nb);
              triangle(coques, dos[i], face[b], dos[j], na, nb, nc);
              triangle(coques, dos[j], face[b], face[c], nc, nb, nc);
            }
            triangle(coques, dos[0], dos[1], dos[2], mul(axe, -1));
            triangle(coques, dos[0], dos[2], dos[3], mul(axe, -1));
          } else revolution(coques, origine, axes, [[-.25, .115], [-.16, .22], [.06, .308], [.18, .327]], n, true);
          if (!leger) {
            revolution(cerclages, origine, axes, [[.18, .327], [.23, .327], [.245, .288]], n, false);
            boite(supports, local(-.07, -.38, 0), [.13, .06, .76], axes);
            for (const s of [-1, 1]) {
              boite(supports, local(-.07, -.18, s * .36), [.13, .40, .045], axes);
              tube(boulons, local(-.07, 0, s * .245), local(-.07, 0, s * .40), .045, .045, 6);
            }
          }
          const avance = leger ? .20 : .245, rayon = leger ? .327 : .288;
          const centre = local(avance + (leger ? 0 : .012), 0, 0);
          if (leger) {
            const bord = Array.from({ length: n }, (_, i) => local(avance, rayon * Math.cos(i * 2 * PI / n), rayon * Math.sin(i * 2 * PI / n)));
            for (let i = 1; i < n - 1; i++) triangle(verres, bord[0], bord[i], bord[i + 1], axe);
          } else for (let i = 0; i < n; i++) {
            const a = i * 2 * PI / n, b = ((i + 1) % n) * 2 * PI / n;
            const radial = t => add(mul(haut, Math.cos(t)), mul(droite, Math.sin(t)));
            triangle(verres, centre, local(avance, rayon * Math.cos(a), rayon * Math.sin(a)), local(avance, rayon * Math.cos(b), rayon * Math.sin(b)), axe, unit(add(axe, mul(radial(a), .04))), unit(add(axe, mul(radial(b), .04))));
          }
        }
      }
      tube(cables, [.12, .34, -.10], [.12, 17.53, -.10], .014, .014, leger ? 3 : 5, false);
      if (!leger) for (const y of [16.60, 17.55]) for (const z of [-1.275, -.425, .425, 1.275])
        courbe(cables, [[.02, y - .36, z], [.08, y - .46, z], [.16, y - .37, z], [.16, y - .10, z]], .012, 4);
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
