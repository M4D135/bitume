/* Station de la Sierra, années 1970, sans enseigne.
 * Mètres : x vers l'avant, y en hauteur, z à droite. Emprise 8 x 12 m.
 * Aucun état partagé entre créations. Les couleurs ci-dessous sont linéaires.
 * Les arrondis sont lissés ; les plans de maçonnerie conservent leurs arêtes.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI;
  const sub = (a, b) => a.map((v, k) => v - b[k]);
  const add = (a, b) => a.map((v, k) => v + b[k]);
  const mul = (a, s) => a.map(v => v * s);
  const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(...a));

  function face(p, a, b, c, normals) {
    let nf = cross(sub(b, a), sub(c, a));
    if (normals && dot(nf, add(add(normals[0], normals[1]), normals[2])) < 0) {
      [b, c] = [c, b];
      normals = [normals[0], normals[2], normals[1]];
      nf = mul(nf, -1);
    }
    const n = unit(nf);
    p.tri.push([a.slice(), b.slice(), c.slice(), ...(normals || [n, n, n]).map(v => v.slice())]);
  }
  function quad(p, a, b, c, d, n) {
    const ns = Array.isArray(n[0]) ? n : [n, n, n, n];
    face(p, a, b, c, [ns[0], ns[1], ns[2]]);
    face(p, a, c, d, [ns[0], ns[2], ns[3]]);
  }

  // Prisme fermé. Le petit chanfrein capte le soleil sans arrondir les murs.
  function block(p, c, size, bevel = 0) {
    const [hx, hy, hz] = size.map(v => v / 2);
    const b = Math.min(bevel, hx * .4, hy * .4, hz * .4);
    if (!b) {
      for (let k = 0; k < 3; k++) for (const sign of [-1, 1]) {
        const u = (k + 1) % 3, v = (k + 2) % 3, h = [hx, hy, hz];
        const points = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
          const a = c.slice(); a[k] += sign * h[k]; a[u] += i * h[u]; a[v] += j * h[v]; return a;
        });
        const n = [0, 0, 0]; n[k] = sign;
        quad(p, ...points, n);
      }
      return;
    }
    const outline = (x, z, cut) => [[-x + cut, -z], [x - cut, -z], [x, -z + cut], [x, z - cut], [x - cut, z], [-x + cut, z], [-x, z - cut], [-x, -z + cut]];
    const contours = [outline(hx - b, hz - b, b * .4), outline(hx, hz, b), outline(hx, hz, b), outline(hx - b, hz - b, b * .4)];
    const levels = [-hy, -hy + b, hy - b, hy];
    const rings = contours.map((o, j) => o.map(([x, z]) => [c[0] + x, c[1] + levels[j], c[2] + z]));
    for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) {
      const next = (i + 1) % 8;
      const a = rings[j][i], bb = rings[j][next], cc = rings[j + 1][next], d = rings[j + 1][i];
      let n = unit(cross(sub(bb, a), sub(d, a)));
      const outward = [(a[0] + bb[0]) / 2 - c[0], 0, (a[2] + bb[2]) / 2 - c[2]];
      if (dot(n, outward) < 0) n = mul(n, -1);
      quad(p, a, bb, cc, d, n);
    }
    for (const j of [0, 3]) for (let i = 0; i < 8; i++) {
      const n = [0, j === 0 ? -1 : 1, 0];
      face(p, [c[0], c[1] + levels[j], c[2]], rings[j][i], rings[j][(i + 1) % 8], [n, n, n]);
    }
  }

  // Profil de révolution : rayon/hauteur, dans l'ordre bas -> haut.
  // Un profil bouclé produit un pneu creux, jamais un disque plein.
  function lathe(p, c, profile, segments, closed = false, rotation = 0) {
    const rings = [], ns = [], count = profile.length;
    const rotate = v => [v[0] * Math.cos(rotation) - v[1] * Math.sin(rotation), v[0] * Math.sin(rotation) + v[1] * Math.cos(rotation), v[2]];
    for (let j = 0; j < count; j++) {
      const prev = profile[closed ? (j + count - 1) % count : Math.max(0, j - 1)];
      const next = profile[closed ? (j + 1) % count : Math.min(count - 1, j + 1)];
      const dr = next[0] - prev[0], dy = next[1] - prev[1];
      rings[j] = []; ns[j] = [];
      for (let i = 0; i < segments; i++) {
        const a = 2 * PI * i / segments, co = Math.cos(a), si = Math.sin(a);
        rings[j].push(add(c, rotate([profile[j][0] * co, profile[j][1], profile[j][0] * si])));
        ns[j].push(unit(rotate([dy * co, -dr, dy * si])));
      }
    }
    for (let j = 0; j < (closed ? count : count - 1); j++) for (let i = 0; i < segments; i++) {
      const jj = (j + 1) % count, ii = (i + 1) % segments;
      quad(p, rings[j][i], rings[j][ii], rings[jj][ii], rings[jj][i], [ns[j][i], ns[j][ii], ns[jj][ii], ns[jj][i]]);
    }
    if (!closed) for (const j of [0, count - 1]) for (let i = 0; i < segments; i++) {
      const n = rotate([0, j === 0 ? -1 : 1, 0]);
      face(p, add(c, rotate([0, profile[j][1], 0])), rings[j][i], rings[j][(i + 1) % segments], [n, n, n]);
    }
  }

  function tube(p, control, radius, sides, steps) {
    const path = [];
    for (let j = 0; j < control.length - 1; j++) for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      const a = control[Math.max(0, j - 1)], b = control[j], c = control[j + 1], d = control[Math.min(control.length - 1, j + 2)];
      path.push(b.map((v, k) => .5 * (2 * v + (-a[k] + c[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * v - 3 * c[k] + d[k]) * t3)));
    }
    path.push(control[control.length - 1]);
    const rings = [], normals = [], tangents = [];
    for (let j = 0; j < path.length; j++) {
      const tangent = unit(sub(path[Math.min(path.length - 1, j + 1)], path[Math.max(0, j - 1)]));
      const u = unit(cross(tangent, Math.abs(tangent[0]) < .9 ? [1, 0, 0] : [0, 0, 1]));
      const v = cross(tangent, u); tangents.push(tangent);
      normals[j] = []; rings[j] = [];
      for (let i = 0; i < sides; i++) {
        const a = 2 * PI * i / sides, n = add(mul(u, Math.cos(a)), mul(v, Math.sin(a)));
        normals[j].push(n); rings[j].push(add(path[j], mul(n, radius)));
      }
    }
    for (let j = 0; j < path.length - 1; j++) for (let i = 0; i < sides; i++) {
      const ii = (i + 1) % sides;
      quad(p, rings[j][i], rings[j][ii], rings[j + 1][ii], rings[j + 1][i], [normals[j][i], normals[j][ii], normals[j + 1][ii], normals[j + 1][i]]);
    }
    for (const j of [0, path.length - 1]) for (let i = 0; i < sides; i++) {
      const n = mul(tangents[j], j ? 1 : -1);
      face(p, path[j], rings[j][i], rings[j][(i + 1) % sides], [n, n, n]);
    }
  }

  // Écaille/patine en volume très mince, contour irrégulier plutôt qu'un carré.
  // Les normales et la fermeture restent valables sous tous les angles de vue.
  function stain(p, centre, u, v, width, height, index) {
    const n = unit(cross(u, v)), rings = [], count = 5, thickness = .0015;
    for (let layer = 0; layer < 2; layer++) {
      rings[layer] = [];
      for (let i = 0; i < count; i++) {
        const a = i * 2 * PI / count + (index % 5) * .17;
        const radius = .77 + ((index * 17 + i * 13) % 11) * .021;
        rings[layer].push(add(add(centre, mul(n, (layer - .5) * thickness)), add(mul(u, Math.cos(a) * width * radius / 2), mul(v, Math.sin(a) * height * radius / 2))));
      }
    }
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      const side = unit(cross(sub(rings[0][j], rings[0][i]), n));
      quad(p, rings[0][i], rings[0][j], rings[1][j], rings[1][i], side);
      for (let layer = 0; layer < 2; layer++) {
        const normal = mul(n, layer ? 1 : -1);
        face(p, add(centre, mul(n, (layer - .5) * thickness)), rings[layer][i], rings[layer][j], [normal, normal, normal]);
      }
    }
  }

  B.poste['station'] = {
    creer(options) {
      const low = !!(options && options.niveau === 1), pieces = [];
      function part(nom, mat, couleur) {
        const p = { nom: 'poste-station-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'station' };
        pieces.push(p); return p;
      }
      const concrete = part('beton', 23, [.39, .355, .285]);
      const slab = part('dalle', 23, [.28, .255, .205]);
      const wall = part('boutique-enduit', 23, [.57, .51, .395]);
      const ledge = part('boutique-soubassement', 23, [.27, .285, .245]);
      const dark = part('joints-et-renfoncements', 7, [.038, .034, .027]);
      const frame = part('menuiseries', 17, [.15, .175, .155]);
      const glass = part('vitrine', 17, [.115, .15, .145]);
      const roof = part('auvent-beton', 23, [.48, .445, .365]);
      const red = part('bandeau-peinture-passee', 17, [.245, .058, .035]);
      const steel = part('metal', 1.125, [.32, .33, .3]);
      const rubber = part('pneus', 7.25, [.022, .021, .018]);
      const b = low ? 0 : .025;

      block(slab, [0, .055, 0], [8, .11, 12]);
      // Boutique : volume creux, baies réellement ouvertes dans la façade.
      block(wall, [-3.61, 1.43, 0], [.22, 2.64, 10]);
      for (const z of [-4.89, 4.89]) block(wall, [-2.26, 1.43, z], [2.7, 2.64, .22]);
      block(concrete, [-2.26, 2.87, 0], [3.05, .24, 10.25], b);
      block(wall, [-.88, 2.57, 0], [.22, .36, 10]);
      for (const [z, w] of [[-4.8, .4], [-1.23, .18], [.18, .28], [4.38, 1.24]]) block(wall, [-.88, 1.32, z], [.22, 2.42, w]);
      for (const [z, w] of [[-2.95, 3.3], [2.08, 3.32]]) {
        block(ledge, [-.84, .56, z], [.28, .9, w], b);
        block(glass, [-.88, 1.71, z], [.025, 1.38, w]);
        for (const y of [1.01, 2.41]) block(frame, [-.76, y, z], [.075, .055, w + .08]);
        block(frame, [-.76, 1.71, z], [.075, 1.38, .055]);
        if (!low) {
          for (const s of [-1, 1]) block(frame, [-.76, 1.71, z + s * w / 2], [.075, 1.4, .055]);
          block(concrete, [-.66, .99, z], [.4, .065, w + .18], .015);
        }
      }
      block(glass, [-.85, 1.25, -.53], [.045, 2.26, 1.08]);
      for (const z of [-1.1, .04]) block(frame, [-.75, 1.25, z], [.09, 2.28, .07]);
      block(frame, [-.75, 2.4, -.53], [.09, .07, 1.2]);
      if (!low) {
        block(frame, [-.75, .32, -.53], [.09, .4, 1.08]);
        block(steel, [-.68, 1.21, -.18], [.05, .23, .032], .012);
        block(concrete, [-.55, .15, -.53], [.6, .08, 1.35], .025);
        block(dark, [-.746, 1.48, 4.32], [.012, .83, .67]);
        for (let i = 0; i < 8; i++) block(frame, [-.7, 1.11 + i * .105, 4.32], [.1, .032, .64]);
      }

      // Auvent en dalle béton avec débord. Hauteur libre 3,22 m.
      block(roof, [1.25, 3.36, 0], [5.15, .28, 11.35], low ? 0 : .045);
      block(concrete, [-1.03, 3.105, 0], [.45, .23, 10.1], low ? 0 : .02);
      block(red, [3.828, 3.36, 0], [.025, .14, 11.16]);
      for (const z of [-4.7, 4.7]) {
        block(concrete, [2.65, 1.665, z], [.24, 3.11, .26], b);
        if (!low) {
          block(concrete, [2.65, .19, z], [.48, .16, .5], .025);
          block(roof, [2.65, 3.13, z], [.42, .18, .44], .025);
        }
      }
      block(concrete, [1.38, .2, 0], [1.1, .18, 6.7], low ? 0 : .06);

      for (let i = 0; i < 2; i++) {
        const z = i ? 2.25 : -2.25, label = 'pompe-' + (i + 1);
        const enamel = part(label + '-carter', 17, i ? [.27, .077, .042] : [.31, .068, .04]);
        const ivory = part(label + '-tete', 17, [.68, .605, .465]);
        const display = part(label + '-compteurs', 7, [.012, .015, .012]);
        const hose = part(label + '-flexible', 7.25, [.016, .017, .015]);
        block(enamel, [1.38, .78, z], [.51, .98, .62], low ? 0 : .045);
        block(ivory, [1.38, 1.55, z], [.55, .58, .72], low ? 0 : .055);
        block(display, [1.661, 1.57, z], [.016, .28, .55], low ? 0 : .015);
        const path = low
          ? [[1.38, 1.57, z + .37], [1.4, 1.48, z + .65], [1.43, .75, z + .68], [1.48, .46, z + .59], [1.57, .55, z + .43], [1.64, 1.13, z + .36]]
          : [[1.38, 1.57, z + .37], [1.39, 1.68, z + .54], [1.4, 1.36, z + .68], [1.41, .5, z + .64], [1.5, .4, z + .48], [1.62, .68, z + .4], [1.64, 1.13, z + .36]];
        tube(hose, path, .027, low ? 4 : 8, low ? 2 : 3);
        block(hose, [1.67, 1.13, z + .36], [.08, .23, .075], low ? 0 : .015);
        if (!low) {
          block(dark, [1.38, .33, z], [.55, .08, .68], .018);
          block(steel, [1.38, 1.25, z], [.535, .035, .66], .009);
          block(steel, [1.38, 1.84, z], [.55, .035, .66], .01);
          // Rouleaux mécaniques, chiffres découpés en petits traits, sans texture.
          for (let row = 0; row < 2; row++) for (let digit = 0; digit < (row ? 3 : 4); digit++) {
            const zz = z - (row ? .102 : .153) + digit * .102, yy = 1.64 - row * .13;
            block(ivory, [1.673, yy, zz], [.006, .092, .081]);
            const masks = [63, 91, 79, 102, 109];
            const mask = masks[(digit + row + i) % masks.length];
            const bars = [[0, .031, .047, .007], [.026, .016, .007, .027], [.026, -.018, .007, .027], [0, -.034, .047, .007], [-.026, -.018, .007, .027], [-.026, .016, .007, .027], [0, 0, .047, .007]];
            bars.forEach(([dz, dy, w, h], k) => { if (mask & (1 << k)) block(display, [1.678, yy + dy, zz + dz], [.003, h, w]); });
          }
          block(ivory, [1.641, .96, z], [.008, .08, .22]);
          for (let j = 0; j < 5; j++) block(dark, [1.64, .48 + j * .045, z], [.006, .009, .35]);
          tube(steel, [[1.67, 1.24, z + .36], [1.68, 1.34, z + .33], [1.55, 1.4, z + .31]], .014, 6, 2);
        }
      }

      // Bidons : tonnelets nervurés et bouchons décentrés.
      for (let i = 0; i < 2; i++) {
        const c = i ? [-2.65, .11, 5.45] : [-.15, .11, 4.45];
        const barrel = part('bidon-' + (i + 1), 17, i ? [.24, .225, .125] : [.14, .185, .17]);
        const profile = low ? [[.27, 0], [.27, .86]] : [[.27, 0], [.284, .025], [.275, .07], [.275, .21], [.292, .23], [.292, .26], [.275, .28], [.275, .58], [.292, .6], [.292, .63], [.275, .65], [.275, .8], [.284, .835], [.27, .86]];
        lathe(barrel, c, profile, low ? 8 : 16);
        if (!low) {
          lathe(steel, [c[0] + .1, c[1] + .86, c[2] + .08], [[.032, 0], [.032, .018]], 10);
          lathe(dark, [c[0], c[1] + .861, c[2]], [[.237, 0], [.237, .003]], 24);
        }
      }

      const tireProfile = low ? [[.2, -.09], [.31, -.12], [.365, 0], [.31, .12], [.2, .09]] : [[.195, -.075], [.21, -.118], [.265, -.14], [.317, -.13], [.352, -.098], [.367, -.04], [.367, .04], [.352, .098], [.317, .13], [.265, .14], [.21, .118], [.195, .075]];
      for (let j = 0; j < 3; j++) lathe(rubber, [-.22 + j * .035, (low ? .23 + j * .24 : .25 + j * .27), -4.43 - j * .025], tireProfile, low ? 8 : 24, true);
      if (!low) {
        lathe(rubber, [-.58, .48, -5.3], tireProfile, 24, true, PI / 2);
        const tread = part('pneus-sculptures', 7.25, [.03, .028, .023]);
        for (let j = 0; j < 3; j++) for (let k = 0; k < 16; k++) {
          const a = k * 2 * PI / 16, c = [-.22 + j * .035, .25 + j * .27, -4.43 - j * .025];
          const v = [.365 * Math.cos(a), 0, .365 * Math.sin(a)];
          tube(tread, [add(c, add(v, [0, -.06, 0])), add(c, add(v, [.008 * Math.cos(a), .055, .008 * Math.sin(a)]))], .009, 4, 1);
        }
      }

      if (!low) {
        const dirt = part('poussiere-et-coulures', 18.125, [.31, .275, .205]);
        // Le contrat n'inclut pas de verre transmissif : reflet satiné sali.
        const haze = part('vitrine-voile', 17, [.155, .175, .157]);
        const rust = part('oxydation', 18.125, [.18, .073, .027]);
        const chalk = part('enduit-use', 23, [.36, .34, .28]);
        const patina = part('auvent-patine', 23, [.44, .408, .335]);
        // Détails stables par formule entière ; aucun tirage ni horloge.
        const chips = [-5.46, -5.31, -3.64, -3.58, .92, 1.04, 4.77, 5.37];
        for (let i = 0; i < chips.length; i++) {
          stain(i % 3 ? dirt : chalk, [3.842, 3.31 + (i % 3) * .04, chips[i]], [0, 0, 1], [0, -1, 0], .04 + (i % 4) * .038, .025 + (i % 3) * .022, i);
        }
        for (const z of [-2.95, 2.08]) for (let i = 0; i < 3; i++) {
          stain(chalk, [-.698, .21 + i * .06, z - 1.2 + i * 1.03], [0, 0, 1], [0, -1, 0], .16 + i * .055, .09 + i * .025, 11 + i);
        }
        for (let i = 0; i < 7; i++) {
          stain(patina, [-.65 + ((i * 31) % 37) / 10, 3.501, -4.8 + ((i * 29) % 93) / 10], [0, 0, 1], [1, 0, 0], .45 + (i % 3) * .2, .4 + (i % 4) * .11, i + 21);
        }
        for (const z of [-2.95, 2.08]) {
          for (const side of [-1, 1]) {
            const zz = z + side * .825;
            stain(dirt, [-.866, 1.105, zz], [0, 0, 1], [0, -1, 0], 1.52, .16, 31 + side);
            stain(haze, [-.866, 1.66, zz], [0, 0, 1], [0, -1, 0], 1.36, .86, 35 + side);
            for (let j = 0; j < 2; j++) {
              stain(haze, [-.8658, 2.07 - j * .19, zz + (j ? .34 : -.42)], [0, 0, 1], [0, -1, 0], .025 + j * .017, .51 + j * .17, 41 + j + side);
            }
          }
        }
        for (let i = 0; i < 2; i++) {
          const z = i ? 2.25 : -2.25;
          for (let j = 0; j < 9; j++) block(rust, [1.639, .37 + (j % 4) * .17, z - .25 + j * .056], [.007, .025 + (j % 3) * .014, .021]);
        }
        // Joints du parvis, drain et plafonniers sous la dalle.
        for (const x of [-2, 0, 2]) block(dark, [x, .1115, 0], [.012, .003, 11.9]);
        for (const z of [-3, 0, 3]) block(dark, [0, .1115, z], [7.9, .003, .012]);
        for (let i = 0; i < 4; i++) {
          const a = i * .37, u = [Math.cos(a), 0, Math.sin(a)], v = [Math.sin(a), 0, -Math.cos(a)];
          stain(dark, [3.1 - i * .13, .111, -3.4 + i * .63], u, v, .54, .008, 51 + i);
        }
        block(dark, [-.1, .113, 1.05], [.4, .006, .6]);
        for (let j = 0; j < 8; j++) block(steel, [-.1, .121, .79 + j * .074], [.38, .01, .018]);
        const lamp = part('plafonniers', 17, [.66, .61, .46]);
        for (const z of [-2.2, 2.2]) {
          block(frame, [1.3, 3.19, z], [.31, .06, 1.23], .012);
          block(lamp, [1.3, 3.15, z], [.2, .03, 1.06], .01);
        }
      } else {
        const dirt = part('vitrine-poussiere', 18.125, [.26, .245, .195]);
        for (const z of [-2.95, 2.08]) block(dirt, [-.866, 1.08, z], [.002, .1, 3.2]);
      }
      return pieces.filter(p => p.tri.length);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
