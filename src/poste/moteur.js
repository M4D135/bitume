/* BITUME — V6 biturbo longitudinal original, sans marque ni pièce importée.
 * Repère local en mètres : x avant, y haut, z droite. Enveloppe centrée à
 * l'origine (le poseur relève le moteur de 0,30 m pour le poser sur y = 0).
 * creer({niveau: 0}) : détail proche ; niveau 1 : silhouette mécanique allégée.
 * Les couleurs sont linéaires. Les surfaces courbes ont des normales lissées ;
 * plans de joint et faces usinées conservent leurs arêtes franches.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const PI = Math.PI, TAU = 2 * PI;
  // Translation commune aux deux niveaux : centre de l'enveloppe, sans
  // normalisation d'échelle ni déplacement relatif lors du changement de détail.
  const ORIGINE = [0.0085, 0.003, 0];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(a[0], a[1], a[2]));
  const rot = (p, a) => [p[0], p[1] * Math.cos(a) - p[2] * Math.sin(a), p[1] * Math.sin(a) + p[2] * Math.cos(a)];

  function triangle(piece, a, b, c, na, nb, nc) {
    if (dot(cross(sub(b, a), sub(c, a)), add(add(na, nb), nc)) < 0) {
      [b, c] = [c, b]; [nb, nc] = [nc, nb];
    }
    piece.tri.push([add(a, ORIGINE), add(b, ORIGINE), add(c, ORIGINE), na.slice(), nb.slice(), nc.slice()]);
  }

  // Peau d'anneaux : les normales sont la somme pondérée des faces réellement
  // produites, sans couture artificielle au raccord angulaire.
  function skin(piece, rings, hints, close) {
    const n = rings[0].length, m = rings.length, vertices = rings.flat();
    const normals = vertices.map(() => [0, 0, 0]), faces = [];
    function face(a, b, c) {
      let normal = cross(sub(vertices[b], vertices[a]), sub(vertices[c], vertices[a]));
      const expected = add(add(hints[Math.floor(a / n)][a % n], hints[Math.floor(b / n)][b % n]), hints[Math.floor(c / n)][c % n]);
      if (dot(normal, expected) < 0) { [b, c] = [c, b]; normal = mul(normal, -1); }
      faces.push([a, b, c]);
      // Pondération par angle : une longue face ne tord pas la normale d'une
      // petite lèvre d'admission ou d'une durite au même sommet.
      const nf = unit(normal);
      for (const [k, l, r] of [[a, b, c], [b, c, a], [c, a, b]]) {
        const u = unit(sub(vertices[l], vertices[k])), v = unit(sub(vertices[r], vertices[k]));
        const angle = Math.acos(Math.max(-1, Math.min(1, dot(u, v))));
        normals[k] = add(normals[k], mul(nf, angle));
      }
    }
    for (let j = 0; j < m - (close ? 0 : 1); j++) {
      const next = (j + 1) % m;
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n, a = j * n + i, b = j * n + k, c = next * n + k, d = next * n + i;
        face(a, b, c); face(a, c, d);
      }
    }
    const smoothed = normals.map(unit);
    for (const [a, b, c] of faces) triangle(piece, vertices[a], vertices[b], vertices[c], smoothed[a], smoothed[b], smoothed[c]);
  }

  function cap(piece, ring, center, normal) {
    for (let i = 0; i < ring.length; i++) triangle(piece, center, ring[i], ring[(i + 1) % ring.length], normal, normal, normal);
  }

  function frame(axis) {
    const a = unit(axis), u = unit(cross(a, Math.abs(a[1]) < 0.85 ? [0, 1, 0] : [0, 0, 1]));
    return [a, u, cross(a, u)];
  }

  // Profil tourné autour d'un axe quelconque, ouvert avec fonds ou annulaire.
  function turn(piece, center, axis, profile, segments, hollow, sharp) {
    const [a, u, v] = frame(axis), rings = [], hints = [];
    for (let k = 0; k < profile.length; k++) {
      const [x, r] = profile[k], before = profile[hollow ? (k + profile.length - 1) % profile.length : Math.max(0, k - 1)], after = profile[hollow ? (k + 1) % profile.length : Math.min(profile.length - 1, k + 1)];
      const dx = after[0] - before[0], dr = after[1] - before[1];
      const ring = [], normals = [];
      for (let i = 0; i < segments; i++) {
        const angle = TAU * i / segments, radial = add(mul(u, Math.cos(angle)), mul(v, Math.sin(angle)));
        ring.push(add(center, add(mul(a, x), mul(radial, r))));
        normals.push(unit(sub(mul(radial, dx || (hollow ? 0 : 1)), mul(a, dr))));
      }
      rings.push(ring); hints.push(normals);
    }
    if (sharp) {
      // Arêtes franches sur une chemise mince : le rebord ne partage pas les
      // normales des deux parois presque parallèles, de sens opposés.
      for (let k = 0; k < profile.length - (hollow ? 0 : 1); k++) {
        const next = (k + 1) % profile.length;
        const dx = profile[next][0] - profile[k][0], dr = profile[next][1] - profile[k][1];
        const ns = Array.from({length: segments}, (_, i) => {
          const angle = TAU * i / segments;
          const radial = add(mul(u, Math.cos(angle)), mul(v, Math.sin(angle)));
          return unit(sub(mul(radial, dx), mul(a, dr)));
        });
        skin(piece, [rings[k], rings[next]], [ns, ns], false);
      }
    } else skin(piece, rings, hints, !!hollow);
    if (!hollow) {
      cap(piece, rings[0], add(center, mul(a, profile[0][0])), mul(a, -1));
      cap(piece, rings[rings.length - 1], add(center, mul(a, profile[profile.length - 1][0])), a);
    }
  }

  function cylinder(piece, start, end, radius, sides) {
    const delta = sub(end, start), length = Math.hypot(...delta);
    turn(piece, start, delta, [[0, radius], [length, radius]], sides, false);
  }

  function housing(piece, center, size, bevel, angle, detail) {
    const [lx, ly, lz] = size.map(x => x / 2), rings = [], hints = [];
    const steps = detail ? 3 : 1;
    const sections = detail ? [[-lx, bevel], [-lx + bevel, 0], [lx - bevel, 0], [lx, bevel]] : [[-lx, 0], [lx, 0]];
    for (const [x, inset] of sections) {
      const ring = [], normals = [], r = Math.min(bevel, ly * 0.42, lz * 0.42);
      for (let corner = 0; corner < 4; corner++) {
        const cy = (corner === 0 || corner === 3 ? 1 : -1) * (ly - r - inset * 0.4);
        const cz = (corner < 2 ? 1 : -1) * (lz - r - inset * 0.4);
        for (let j = 0; j <= steps; j++) {
          const a = corner * PI / 2 + j * PI / (2 * steps);
          // Tour dans le plan yz : droite/haut, gauche/haut, gauche/bas, droite/bas.
          const ny = Math.cos(a), nz = Math.sin(a);
          const yy = cy + ny * r;
          const zz = cz + nz * r;
          // Les coins sont échantillonnés sans dupliquer les extrémités d'un pan.
          ring.push(add(center, rot([x, yy, zz], angle)));
          normals.push(rot([0, ny, nz], angle));
        }
      }
      rings.push(ring); hints.push(normals);
    }
    skin(piece, rings, hints, false);
    cap(piece, rings[0], add(center, [-lx, 0, 0]), [-1, 0, 0]);
    cap(piece, rings[rings.length - 1], add(center, [lx, 0, 0]), [1, 0, 0]);
  }

  function box(piece, c, size, angle) {
    const d = size.map(x => x / 2), p = [];
    for (let i = 0; i < 8; i++) p.push(add(c, rot([i & 1 ? d[0] : -d[0], i & 2 ? d[1] : -d[1], i & 4 ? d[2] : -d[2]], angle || 0)));
    for (const [a, b, c0, d0, n] of [[0, 4, 6, 2, [-1, 0, 0]], [1, 3, 7, 5, [1, 0, 0]], [0, 1, 5, 4, [0, -1, 0]], [2, 6, 7, 3, [0, 1, 0]], [0, 2, 3, 1, [0, 0, -1]], [4, 5, 7, 6, [0, 0, 1]]]) {
      const nr = rot(n, angle || 0);
      triangle(piece, p[a], p[b], p[c0], nr, nr, nr); triangle(piece, p[a], p[c0], p[d0], nr, nr, nr);
    }
  }

  function curve(points, subdivisions) {
    if (subdivisions === 1) return points;
    const out = [];
    for (let j = 0; j < points.length - 1; j++) {
      const p0 = points[Math.max(0, j - 1)], p1 = points[j], p2 = points[j + 1], p3 = points[Math.min(points.length - 1, j + 2)];
      for (let k = 0; k < subdivisions; k++) {
        const t = k / subdivisions, t2 = t * t, t3 = t2 * t;
        out.push(p1.map((v, i) => 0.5 * (2 * v + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * v + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * v - 3 * p2[i] + p3[i]) * t3)));
      }
    }
    out.push(points[points.length - 1]);
    return out;
  }

  function tube(piece, points, radius, sides, subdivisions, caps) {
    const path = curve(points, subdivisions), rings = [], hints = [];
    let previous;
    for (let j = 0; j < path.length; j++) {
      const t = unit(sub(path[Math.min(path.length - 1, j + 1)], path[Math.max(0, j - 1)]));
      const u = previous ? unit(sub(previous, mul(t, dot(t, previous)))) : frame(t)[1], v = cross(t, u);
      previous = u;
      const ring = [], normals = [], r = typeof radius === 'function' ? radius(j / (path.length - 1)) : radius;
      for (let i = 0; i < sides; i++) {
        const a = TAU * i / sides, n = add(mul(u, Math.cos(a)), mul(v, Math.sin(a)));
        ring.push(add(path[j], mul(n, r))); normals.push(n);
      }
      rings.push(ring); hints.push(normals);
    }
    skin(piece, rings, hints, false);
    if (caps !== false) {
      cap(piece, rings[0], path[0], unit(sub(path[0], path[1])));
      cap(piece, rings[rings.length - 1], path[path.length - 1], unit(sub(path[path.length - 1], path[path.length - 2])));
    }
  }

  function volute(piece, center, handed, detail, hot) {
    const rings = [], hints = [], steps = detail ? 28 : 6, sides = detail ? 10 : 4;
    // La bouche tangentielle rejoint le collecteur chaud en bas et le conduit
    // de charge froid en haut ; chaque volute est un escargot, pas un tore.
    const fin = hot ? -PI / 2 : PI / 3, debut = fin - TAU * 0.94;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, a = debut + TAU * 0.94 * t, r = (hot ? 0.034 : 0.038) + t * 0.010;
      const rr = (hot ? 0.010 : 0.011) + 0.010 * t, normal = [0, Math.sin(a), handed * Math.cos(a)];
      const c = add(center, mul(normal, r)), ring = [], ns = [];
      for (let i = 0; i < sides; i++) {
        const b = TAU * i / sides, n = add(mul([1, 0, 0], Math.sin(b)), mul(normal, Math.cos(b)));
        ring.push(add(c, mul(n, rr))); ns.push(n);
      }
      rings.push(ring); hints.push(ns);
    }
    skin(piece, rings, hints, false);
    // Deux bouchons enfoncés dans le col tangent et dans le corps central.
    cap(piece, rings[0], rings[0].reduce((a, v) => add(a, mul(v, 1 / sides)), [0, 0, 0]), [0, -Math.cos(debut), handed * Math.sin(debut)]);
    const end = rings[rings.length - 1], a = fin;
    cap(piece, end, end.reduce((a0, v) => add(a0, mul(v, 1 / sides)), [0, 0, 0]), [0, Math.cos(a), -handed * Math.sin(a)]);
  }

  // Courroie fermée en vraie bande (rectangulaire), tangente à deux poulies.
  function belt(piece, x, c1, c2, r1, r2, detail) {
    const dy = c2[0] - c1[0], dz = c2[1] - c1[1], phi = Math.atan2(dz, dy);
    const alpha = Math.acos((r1 - r2) / Math.hypot(dy, dz)), steps = detail ? 14 : 3;
    const path = [], ns = [];
    function arc(c, r, a, b) {
      for (let i = 0; i <= steps; i++) {
        const t = a + (b - a) * i / steps, n = [0, Math.cos(t), Math.sin(t)];
        path.push([x, c[0] + n[1] * r, c[1] + n[2] * r]); ns.push(n);
      }
    }
    arc(c1, r1, phi + alpha, phi + TAU - alpha);
    arc(c2, r2, phi - alpha, phi + alpha);
    for (let j = 0; j < path.length; j++) {
      const k = (j + 1) % path.length, a = path[j], b = path[k];
      const va = [[-0.007, -0.0015], [0.007, -0.0015], [0.007, 0.0015], [-0.007, 0.0015]].map(([xx, rr]) => add(add(a, [xx, 0, 0]), mul(ns[j], rr)));
      const vb = [[-0.007, -0.0015], [0.007, -0.0015], [0.007, 0.0015], [-0.007, 0.0015]].map(([xx, rr]) => add(add(b, [xx, 0, 0]), mul(ns[k], rr)));
      for (let i = 0; i < 4; i++) {
        const next = (i + 1) % 4, na = i === 0 ? mul(ns[j], -1) : i === 2 ? ns[j] : [i === 1 ? 1 : -1, 0, 0];
        const nb = i === 0 ? mul(ns[k], -1) : i === 2 ? ns[k] : [i === 1 ? 1 : -1, 0, 0];
        triangle(piece, va[i], va[next], vb[next], na, na, nb); triangle(piece, va[i], vb[next], vb[i], na, nb, nb);
      }
    }
  }

  B.poste['moteur'] = {
    creer(options) {
      const detail = !(options && options.niveau === 1), pieces = [];
      const S = detail ? 16 : 6, T = detail ? 8 : 3, D = detail ? 3 : 1;
      const colors = {
        fonte: [0.24, 0.265, 0.28], usine: [0.48, 0.51, 0.53], poli: [0.66, 0.68, 0.70],
        noir: [0.012, 0.016, 0.018], joint: [0.009, 0.011, 0.012], chaud: [0.17, 0.145, 0.12],
        durite: [0.019, 0.025, 0.027], rouge: [0.045, 0.004, 0.003], ceramique: [0.64, 0.61, 0.53]
      };
      function part(name, mat, color) {
        const p = {nom: 'poste-moteur-' + name, tri: [], mat, couleur: (colors[color] || color).slice(), groupe: 'moteur'};
        pieces.push(p); return p;
      }
      const cast = part('bloc-alu-coule', 1.125, 'fonte');
      housing(cast, [0, -0.112, 0], [0.51, 0.18, 0.23], 0.018, 0, detail);
      const sump = part('carter-sec-nervure', 1.125, [0.20, 0.22, 0.23]);
      housing(sump, [0, -0.253, 0], [0.455, 0.094, 0.19], 0.014, 0, detail);
      const gasket = part('joints-carter-culasses', 7.25, 'joint');
      box(gasket, [0, -0.202, 0], [0.49, 0.006, 0.224]);
      const metal = part('plans-joints-usines', 1.125, 'usine');
      housing(metal, [0, -0.212, 0], [0.50, 0.014, 0.235], 0.006, 0, detail);
      const ribs = part('nervures-fonderie', 1.125, 'fonte');
      for (let j = 0; j < (detail ? 7 : 3); j++) {
        const x = -0.207 + j * 0.414 / (detail ? 6 : 2);
        box(ribs, [x, -0.122, 0], [0.010, 0.16, 0.244]);
        if (detail) box(ribs, [x, -0.261, 0], [0.008, 0.059, 0.202]);
      }
      const bolts = detail ? part('visserie-six-pans', 1.25, 'poli') : null;
      function bolt(c, axis, radius) { if (detail) cylinder(bolts, c, add(c, mul(axis, 0.005)), radius || 0.006, 6); }
      const rails = part('rampes-injection', 1.125, 'usine');
      const plugs = part('isolants-bougies', 18.125, 'ceramique');
      const wires = part('cables-allumage', 7.25, 'noir');
      const runners = part('six-conduits-admission', 1.125, 'usine');
      const manifolds = part('collecteurs-six-tubes', 1.125, 'chaud');
      const detailsMetal = detail ? part('colliers-raccords-usines', 1.25, 'poli') : null;
      const couplings = detail ? part('manchettes-suralimentation', 7.25, 'durite') : null;
      const soot = detail ? part('suie-interieure-echappements', 7, 'joint') : null;
      const ignition = part('allumeur-six-sorties', 7.375, 'noir');
      turn(ignition, [-0.315, 0.073, 0], [1, 0, 0], detail ?
        [[0, 0.047], [0.004, 0.052], [0.036, 0.052], [0.041, 0.046]] :
        [[0, 0.049], [0.041, 0.049]], S, false);
      if (detail) cylinder(metal, [-0.283, -0.015, 0], [-0.283, 0.032, 0], 0.014, S);
      else box(metal, [-0.283, 0.006, 0], [0.026, 0.050, 0.028]);
      for (const side of [-1, 1]) {
        const sideName = side === 1 ? 'droite' : 'gauche', angle = side * PI / 6;
        const head = [0, 0.092, side * 0.117], cover = [0, 0.151, side * 0.151];
        const at = p => add(head, rot(p, angle));
        housing(cast, [0, 0.009, side * 0.071], [0.48, 0.22, 0.135], 0.014, angle, detail);
        housing(metal, head, [0.52, 0.070, 0.164], 0.009, angle, detail);
        box(gasket, add(cover, rot([0, -0.026, 0], angle)), [0.511, 0.004, 0.156], angle);
        const valve = part('cache-culbuteurs-' + sideName, 17, 'noir');
        housing(valve, cover, [0.515, 0.046, 0.151], 0.012, angle, detail);
        const fins = part('ailettes-cache-' + sideName, 1.125, 'usine');
        for (const z of detail ? [-0.050, -0.026, 0, 0.026, 0.050] : [-0.046, 0.046]) {
          box(fins, add(cover, rot([0, 0.025, z], angle)), [0.446, 0.004, 0.004], angle);
        }
        cylinder(rails, [-0.23, 0.155, side * 0.061], [0.23, 0.155, side * 0.061], 0.009, T);
        for (let j = 0; j < 3; j++) {
          const x = -0.166 + j * 0.166, top = add(cover, rot([x, 0.026, 0], angle)), normal = rot([0, 1, 0], angle);
          cylinder(plugs, top, add(top, mul(normal, 0.017)), 0.009, T);
          // Bézier monotone : aucun retour de câble à la sortie des bougies.
          const p0 = add(top, mul(normal, 0.017));
          const p1 = add(p0, [-0.022, 0.064, -side * 0.012]);
          const aContact = (j + 0.5) * PI / 3;
          const cy = 0.073 + 0.041 * Math.cos(aContact), cz = side * 0.041 * Math.sin(aContact);
          const p2 = [-0.333, 0.213, side * (0.106 + j * 0.013)];
          const p3 = [detail ? -0.329 : -0.315, cy, cz];
          if (detail) cylinder(ignition, [-0.329, cy, cz], [-0.311, cy, cz], 0.006, 6);
          const count = detail ? 12 : 4;
          const wirePath = Array.from({length: count}, (_, k) => {
            const t = k / (count - 1), u = 1 - t;
            return p0.map((v, i) => u * u * u * v + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i]);
          });
          tube(wires, wirePath, detail ? 0.0034 : 0.004, detail ? 5 : 3, 1);
          tube(runners, [[x, 0.225, side * 0.035], [x, 0.195, side * 0.056], [x, 0.125, side * 0.080]], 0.017, T, D);
          tube(manifolds, [at([x, 0.003, side * 0.076]), [x + 0.015, 0.025, side * 0.236], [x - 0.020, -0.066 - j * 0.014, side * 0.267], [-0.245, -0.089, side * 0.244]], 0.0145, detail ? T : 4, D);
          if (detail) {
            bolt(add(cover, rot([x, 0.027, side * 0.060], angle)), normal, 0.0055);
            bolt(add(cover, rot([x, 0.027, -side * 0.060], angle)), normal, 0.0055);
            if (side < 0) for (const z of [-0.112, 0.112]) bolt([x, -0.203, z], [0, 1, 0], 0.005);
            cylinder(detailsMetal, at([x, 0.003, side * 0.075]), at([x, 0.003, side * 0.085]), 0.021, 8);
          }
        }
        // Compresseur froid en avant, turbine chaude en arrière, arbre commun.
        const compressor = part('turbo-compresseur-' + sideName, 1.125, 'usine');
        const hot = part('turbo-turbine-' + sideName, 7, [0.07, 0.06, 0.05]);
        const center = [-0.174, -0.050, side * 0.239];
        volute(compressor, center, side, detail, false);
        volute(hot, [-0.254, -0.050, side * 0.239], side, detail, true);
        turn(compressor, center, [1, 0, 0], [[-0.008, 0.042], [0.013, 0.045], [0.026, 0.033], [0.045, 0.029]], S, false);
        cylinder(hot, [-0.299, -0.050, side * 0.239], [-0.196, -0.050, side * 0.239], 0.027, S);
        // Entrée creuse : double paroi avec lèvre, fond sombre en retrait.
        const mouth = part('levre-admission-' + sideName, 1.25, 'poli');
        turn(mouth, [-0.129, -0.050, side * 0.239], [1, 0, 0], (detail ? [[0, 0.029], [0.039, 0.036], [0.045, 0.039], [0.046, 0.034], [0.038, 0.031], [0, 0.024]] : [[0, 0.029], [0.046, 0.039], [0.046, 0.034], [0, 0.024]]), S, true);
        const recess = part('fond-admission-' + sideName, 7, 'joint');
        cylinder(recess, [-0.128, -0.050, side * 0.239], [-0.125, -0.050, side * 0.239], 0.024, S);
        if (detail) {
          const impeller = part('aubes-compresseur-' + sideName, 1.25, 'usine');
          for (let i = 0; i < 9; i++) {
            const a = TAU * i / 9;
            const p0 = [-0.119, -0.050 + Math.cos(a) * 0.005, side * 0.239 + Math.sin(a) * 0.005];
            const p1 = [-0.115, -0.050 + Math.cos(a + 0.23) * 0.022, side * 0.239 + Math.sin(a + 0.23) * 0.022];
            tube(impeller, [p0, p1], 0.0018, 3, 1);
          }
          bolt([-0.109, -0.050, side * 0.239], [1, 0, 0], 0.0045);
        }
        const exhaust = part('echappement-' + sideName, 1.125, 'chaud');
        turn(exhaust, [-0.375, -0.050, side * 0.239], [1, 0, 0], (detail ? [[0, 0.027], [0.007, 0.028], [0.076, 0.024], [0.091, 0.034], [0.094, 0.027], [0.076, 0.019], [0, 0.022]] : [[0, 0.027], [0.094, 0.034], [0.094, 0.027], [0, 0.022]]), S, true);
        if (detail) turn(soot, [-0.3745, -0.050, side * 0.239], [1, 0, 0],
          [[0, 0.0220], [0.055, 0.0197], [0.055, 0.0193], [0, 0.0216]], 12, true, true);
        const charge = part('tube-suralimentation-' + sideName, 1.125, 'usine');
        tube(charge, [[-0.175, -0.001, side * 0.269], [-0.131, 0.093, side * 0.261], [-0.105, 0.251, side * 0.194], [-0.060, 0.246, side * 0.052]], 0.019, T, D);
        const hoses = part('durites-refroidissement-' + sideName, 7.25, 'durite');
        tube(hoses, [[0.238, 0.046, side * 0.147], [0.283, -0.013, side * 0.207], [0.243, -0.146, side * 0.193], [0.102, -0.163, side * 0.115]], 0.013, T, D);
        if (detail) {
          // Colliers coaxiaux au dernier tronçon, manchette emmanchée dans le
          // plénum : aucune bague perpendiculaire au conduit ou en suspension.
          const end = [-0.060, 0.246, side * 0.052];
          const tangent = unit(sub(end, [-0.105, 0.251, side * 0.194]));
          cylinder(couplings, add(end, mul(tangent, -0.055)), add(end, mul(tangent, -0.004)), 0.022, S);
          for (const t of [-0.050, -0.012]) {
            cylinder(detailsMetal, add(end, mul(tangent, t)), add(end, mul(tangent, t + 0.004)), 0.024, 12);
          }
          const oil = part('canalisations-huile-' + sideName, 1.125, [0.30, 0.29, 0.25]);
          tube(oil, [[-0.217, -0.063, side * 0.241], [-0.195, -0.177, side * 0.208], [-0.108, -0.224, side * 0.100]], 0.0045, 5, 3);
        }
      }
      const plenum = part('plenum-admission', 1.125, 'fonte');
      housing(plenum, [0.025, 0.246, 0], [0.409, 0.082, 0.118], 0.018, 0, detail);
      box(metal, [0.025, 0.269, 0], [0.378, 0.005, 0.124]);
      const plate = part('plaque-plenum-satinee', 17, 'rouge');
      housing(plate, [0.025, 0.291, 0], [0.230, 0.006, 0.050], 0.002, 0, detail);
      if (detail) for (const x of [-0.147, 0.195]) for (const z of [-0.044, 0.044]) bolt([x, 0.289, z], [0, 1, 0], 0.0045);
      // Bride arrière de transmission : perçage central et nervures radiales.
      turn(cast, [-0.319, -0.103, 0], [1, 0, 0], [[0, 0.104], [0.011, 0.108], [0.047, 0.087], [0.065, 0.087]], detail ? 24 : 8, false);
      const seal = part('joint-sortie-vilebrequin', 7.25, 'joint');
      turn(seal, [-0.323, -0.103, 0], [1, 0, 0], [[0, 0.040], [0.004, 0.040], [0.004, 0.025], [0, 0.025]], S, true);
      cylinder(metal, [-0.343, -0.103, 0], [-0.319, -0.103, 0], 0.023, S);
      const pulleys = part('poulies-distribution', 1.125, [0.27, 0.29, 0.30]);
      const beltPart = part('courroies-distribution', 7.25, 'joint');
      // Arbres réels jusqu'aux culasses : les poulies ne flottent pas devant le V.
      const supports = part('arbres-paliers-avant', 1.125, 'fonte');
      cylinder(supports, [0.245, -0.110, 0], [0.329, -0.110, 0], 0.022, detail ? 16 : 4);
      for (const side of [-1, 1]) cylinder(supports,
        [0.245, 0.136, side * 0.135], [side < 0 ? 0.306 : 0.328, 0.136, side * 0.135], 0.026, detail ? 16 : 4);
      for (const side of [-1, 1]) {
        const crank = [-0.110, 0], cam = [0.136, side * 0.135], x = side < 0 ? 0.296 : 0.318;
        for (const [y, z, r] of [[...crank, 0.043], [...cam, 0.048]]) {
          turn(pulleys, [x - 0.010, y, z], [1, 0, 0], detail ? [[0, r], [0.003, r], [0.004, r - 0.002], [0.017, r - 0.002], [0.018, r], [0.021, r]] : [[0, r], [0.021, r]], S, false);
          bolt([x + 0.012, y, z], [1, 0, 0], 0.009);
        }
        belt(beltPart, x + 0.001, crank, cam, 0.043, 0.048, detail);
      }
      const pump = part('pompe-eau-avant', 1.125, 'fonte');
      cylinder(pump, [0.253, -0.018, 0], [detail ? 0.353 : 0.358, -0.018, 0], 0.034, S);
      bolt([0.353, -0.018, 0], [1, 0, 0], 0.011);
      if (detail) {
        // Couvercle frontal moulé et pastilles d'obturation : les grands pans
        // de fonderie portent leurs raccords mécaniques, sans texture ajoutée.
        const coverFront = part('couvercle-avant-fonderie', 1.125, 'fonte');
        housing(gasket, [0.257, -0.110, 0], [0.006, 0.151, 0.187], 0.002, 0, true);
        housing(coverFront, [0.265, -0.110, 0], [0.012, 0.145, 0.180], 0.004, 0, true);
        for (const y of [-0.166, -0.110, -0.054]) for (const z of [-0.077, 0.077]) bolt([0.272, y, z], [1, 0, 0], 0.005);
        for (const x of [-0.170, 0, 0.170]) for (const side of [-1, 1]) {
          turn(metal, [x, -0.055, side * 0.113], [0, 0, side], [[0, 0.014], [0.003, 0.017], [0.006, 0.016]], 8, false);
        }
        // Bossages de montage, colliers de culasse et bouchon d'huile.
        for (const x of [-0.215, 0.215]) for (const side of [-1, 1]) {
          cylinder(cast, [x, -0.157, side * 0.101], [x, -0.157, side * 0.157], 0.023, 10);
          bolt([x, -0.157, side * 0.157], [0, 0, side], 0.009);
        }
        cylinder(metal, [0.205, 0.176, -0.166], [0.205, 0.198, -0.176], 0.020, 12);
        cylinder(plate, [0.205, 0.198, -0.176], [0.205, 0.202, -0.178], 0.021, 12);
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
