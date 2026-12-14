/* Tribune forestière autonome, en mètres : x vers la piste, y haut, z droite.
 * Module de 10 m (rive de toit comprise), six rangs au pas de 0,70 / 0,32 m.
 * Bois vieilli et acier peint ; aucune ressource externe. Les couleurs sont
 * linéaires. Les surfaces courbes ont des normales lissées, les coupes restent
 * franches. Le niveau 1 conserve l'accès et les volumes avec une tôle plane,
 * des tubes simplifiés et des planches réunies ; il omet les petits détails.
 * Référence d'ambiance : 03-pilotage.png, qui ne montre pas de tribune.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI;
  const BOIS = [
    [0.190, 0.133, 0.080], [0.156, 0.111, 0.071],
    [0.218, 0.159, 0.102], [0.177, 0.136, 0.096],
    [0.143, 0.107, 0.073], [0.205, 0.147, 0.091]
  ];
  const ACIER = [0.052, 0.064, 0.061];
  const ZINC = [0.255, 0.280, 0.271];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function unit(a) {
    const l = Math.hypot(a[0], a[1], a[2]);
    return [a[0] / l, a[1] / l, a[2] / l];
  }
  function triangle(p, a, b, c, na, nb, nc) {
    const n = na || unit(cross(sub(b, a), sub(c, a)));
    p.tri.push([a, b, c, n, nb || n, nc || n]);
  }
  function quad(p, a, b, c, d, normale) {
    if (normale && dot(cross(sub(b, a), sub(c, a)), normale) < 0) {
      const q = b; b = d; d = q;
    }
    triangle(p, a, b, c);
    triangle(p, a, c, d);
  }
  function boite(p, cx, cy, cz, dx, dy, dz) {
    const v = [];
    for (let k = 0; k < 8; k++) v.push([
      cx + (k & 1 ? dx : -dx) / 2,
      cy + (k & 2 ? dy : -dy) / 2,
      cz + (k & 4 ? dz : -dz) / 2
    ]);
    const f = [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4],
      [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]];
    for (const q of f) quad(p, v[q[0]], v[q[1]], v[q[2]], v[q[3]]);
  }
  function repere(a, b) {
    const d = unit(sub(b, a));
    const u = unit(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    return [d, u, cross(d, u)];
  }
  function poutre(p, a, b, largeur, epaisseur) {
    const [d, u, v] = repere(a, b);
    const coins = [];
    for (let k = 0; k < 8; k++) {
      const o = k & 4 ? b : a, s = k & 1 ? 1 : -1, t = k & 2 ? 1 : -1;
      coins.push(o.map((n, j) => n + s * u[j] * largeur / 2 + t * v[j] * epaisseur / 2));
    }
    const f = [[0, 2, 6, 4], [1, 5, 7, 3], [0, 4, 5, 1],
      [2, 3, 7, 6], [0, 1, 3, 2], [4, 6, 7, 5]];
    const ns = [u.map(n => -n), u, v.map(n => -n), v, d.map(n => -n), d];
    f.forEach((q, i) => quad(p, coins[q[0]], coins[q[1]], coins[q[2]], coins[q[3]], ns[i]));
  }
  function tube(p, a, b, rayon, segments) {
    const [d, u, v] = repere(a, b), ar = [], br = [], nr = [];
    for (let i = 0; i < segments; i++) {
      const t = 2 * PI * i / segments;
      const n = u.map((x, j) => x * Math.cos(t) + v[j] * Math.sin(t));
      nr.push(n);
      ar.push(a.map((x, j) => x + rayon * n[j]));
      br.push(b.map((x, j) => x + rayon * n[j]));
    }
    for (let i = 0; i < segments; i++) {
      const j = (i + 1) % segments;
      triangle(p, ar[i], ar[j], br[j], nr[i], nr[j], nr[j]);
      triangle(p, ar[i], br[j], br[i], nr[i], nr[j], nr[i]);
    }
    for (let i = 1; i < segments - 1; i++) {
      triangle(p, ar[0], ar[i + 1], ar[i], d.map(n => -n));
      triangle(p, br[0], br[i], br[i + 1], d);
    }
  }
  // Planche chanfreinée : contour anti-horaire en x/y, extrudé suivant z.
  function planche(p, x, dessus, z0, z1, largeur, epaisseur, fin) {
    if (!fin) {
      boite(p, x, dessus - epaisseur / 2, (z0 + z1) / 2, largeur, epaisseur, z1 - z0);
      return;
    }
    const hx = largeur / 2, hy = epaisseur / 2, c = Math.min(0.006, hy * 0.3);
    const q = [[-hx + c, -hy], [hx - c, -hy], [hx, -hy + c], [hx, hy - c],
      [hx - c, hy], [-hx + c, hy], [-hx, hy - c], [-hx, -hy + c]];
    const a = q.map(v => [x + v[0], dessus - hy + v[1], z0]);
    const b = q.map(v => [x + v[0], dessus - hy + v[1], z1]);
    const normales = q.map((v, i) => {
      const prev = q[(i + 7) % 8], next = q[(i + 1) % 8];
      const n0 = unit([v[1] - prev[1], prev[0] - v[0], 0]);
      const n1 = unit([next[1] - v[1], v[0] - next[0], 0]);
      return unit(n0.map((n, k) => n + n1[k]));
    });
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      triangle(p, a[i], a[j], b[j], normales[i], normales[j], normales[j]);
      triangle(p, a[i], b[j], b[i], normales[i], normales[j], normales[i]);
    }
    for (let i = 1; i < 7; i++) {
      triangle(p, a[0], a[i + 1], a[i], [0, 0, -1]);
      triangle(p, b[0], b[i], b[i + 1], [0, 0, 1]);
    }
  }
  const hauteurToit = x => 4.18 - 0.15 * x;
  function couverture(p, z0, z1, fin) {
    const n = fin ? 64 : 1, amplitude = fin ? 0.023 : 0;
    const onde = z => amplitude * Math.cos(8 * PI * z);
    const y = (x, z) => hauteurToit(x) + onde(z) + (fin ? 0 : 0.023);
    const normale = z => unit([0.15, 1, amplitude * 8 * PI * Math.sin(8 * PI * z)]);
    const avant = 2.55, arriere = -2.55, epaisseur = 0.018;
    for (let i = 0; i < n; i++) {
      const za = z0 + (z1 - z0) * i / n, zb = z0 + (z1 - z0) * (i + 1) / n;
      const a = [avant, y(avant, za), za], b = [avant, y(avant, zb), zb];
      const c = [arriere, y(arriere, zb), zb], d = [arriere, y(arriere, za), za];
      const bas = v => [v[0], v[1] - epaisseur, v[2]];
      const aa = bas(a), bb = bas(b), cc = bas(c), dd = bas(d);
      const na = normale(za), nb = normale(zb), ma = na.map(v => -v), mb = nb.map(v => -v);
      triangle(p, a, d, c, na, na, nb); triangle(p, a, c, b, na, nb, nb);
      triangle(p, aa, bb, cc, ma, mb, mb); triangle(p, aa, cc, dd, ma, mb, ma);
      quad(p, a, aa, bb, b, [1, 0, 0]);
      quad(p, d, c, cc, dd, [-1, 0, 0]);
      if (i === 0) quad(p, a, d, dd, aa, [0, 0, -1]);
      if (i === n - 1) quad(p, b, bb, cc, c, [0, 0, 1]);
    }
  }

  B.poste['tribune'] = {
    creer(options) {
      const fin = !(options && options.niveau === 1), pieces = [];
      function piece(nom, mat, couleur) {
        const p = { nom: 'poste-tribune-' + nom, tri: [], mat,
          couleur: couleur.slice(), groupe: 'tribune' };
        pieces.push(p); return p;
      }
      const acier = piece('charpente-acier', 17, ACIER);
      const appuis = piece('appuis-beton', 23, [0.225, 0.221, 0.197]);
      const rails = piece('garde-corps-tubes', 17, [0.095, 0.109, 0.101]);
      const escalier = piece('escalier-marches', 18.125, BOIS[1]);
      const fibres = fin ? piece('bois-fibres-usees', 18.125, [0.122, 0.092, 0.065]) : null;
      const fixations = fin ? piece('bois-fixations', 1.125, [0.19, 0.20, 0.17]) : null;
      const cadres = fin ? [-4.72, 0, 4.72] : [-4.72, 4.72];
      for (const z of cadres) {
        for (const x of [-2.20, 2.20]) {
          boite(appuis, x, 0.055, z, 0.40, 0.11, 0.40);
          const h = hauteurToit(x) - 0.16;
          boite(acier, x, (0.11 + h) / 2, z, 0.10, h - 0.11, 0.10);
          const interieur = x > 0 ? x - 0.56 : x + 0.56;
          poutre(acier, [x, h - 0.66, z], [interieur, hauteurToit(interieur) - 0.17, z], 0.065, 0.065);
        }
        poutre(acier, [-2.40, hauteurToit(-2.40) - 0.105, z],
          [2.40, hauteurToit(2.40) - 0.105, z], 0.10, 0.14);
      }
      for (const x of [-2.20, 2.20]) {
        boite(acier, x, hauteurToit(x) - 0.12, 0, 0.12, 0.15, 9.60);
      }
      const limons = fin ? [-4.5, -1.6, 1.25, 3.60, 4.5] : [-4.5, 3.25];
      for (const z of limons) {
        // Le limon passe sous le bord arrière de chaque plancher, sans le percer.
        poutre(acier, [1.40, 0.060, z], [-2.10, 1.660, z], 0.09, 0.12);
        boite(acier, -1.96, 0.84, z, 0.08, 1.68, 0.08);
        for (let r = 0; r < 6; r++) {
          const sol = 0.16 + r * 0.32;
          const bas = Math.max(0.005, sol - (fin ? 0.26 : 0.164));
          const haut = fin ? sol - 0.052 : sol + 0.33;
          // Au loin, un même montant porte le plancher et le banc ajouré.
          boite(acier, (fin ? 1.75 : 1.54) - r * 0.70, (bas + haut) / 2,
            z, 0.065, haut - bas, 0.09);
        }
      }
      for (const z of [3.62, 4.48]) boite(acier, 2.28, 0.054, z, 0.28, 0.108, 0.065);
      for (const sens of [-1, 1]) {
        poutre(acier, [-2.19, 0.18, sens * 4.45], [-2.19, 1.72, 0], 0.045, 0.045);
        if (fin) poutre(acier, [-2.19, 1.72, sens * 4.45], [-2.19, 0.18, 0], 0.045, 0.045);
      }

      // Planchers et assises : six rangs, accès latéral de 1,10 m à droite.
      for (let r = 0; r < 6; r++) {
        const nom = 'gradin-' + String(r + 1).padStart(2, '0');
        const front = 2.10 - r * 0.70, sol = 0.16 + r * 0.32;
        if (fin) {
          for (let j = 0; j < 3; j++) {
            const p = piece(nom + '-plancher-' + j, 18.125, BOIS[(r + j * 2) % BOIS.length]);
            for (let s = 0; s < 2; s++) {
              const z0 = -4.65 + s * 4.65 + 0.006, z1 = z0 + 4.638;
              planche(p, front - (j + 0.5) * 0.70 / 3, sol, z0, z1, 0.70 / 3 - 0.009, 0.052, true);
            }
          }
          for (let j = 0; j < 2; j++) {
            const p = piece(nom + '-assise-' + j, 18.125, BOIS[(r * 3 + j + 2) % BOIS.length]);
            for (let s = 0; s < 3; s++) {
              const z0 = -4.65 + s * 2.70 + 0.006;
              planche(p, front - 0.485 - j * 0.15, sol + 0.38, z0, z0 + 2.688, 0.142, 0.05, true);
            }
          }
          for (const z of [-4.45, -0.60, 3.25]) {
            boite(acier, front - 0.56, sol + 0.16, z, 0.06, 0.32, 0.06);
            boite(acier, front - 0.56, sol + 0.325, z, 0.34, 0.055, 0.06);
            tube(fixations, [front - 0.485, sol + 0.38, z],
              [front - 0.485, sol + 0.383, z], 0.011, 6);
          }
          for (let s = 0; s < 3; s++) {
            // Relief millimétrique sous forme de solides, pas de décalques.
            const x = front - 0.485 + (((r * 5 + s * 3) % 7) - 3) * 0.012;
            const z = -3.55 + s * 2.67 + ((r + s) % 3) * 0.075;
            boite(fibres, x, sol + 0.3805, z, 0.002 + (r % 3) * 0.0006,
              0.001, 0.75 + ((r * 3 + s) % 5) * 0.12);
          }
          boite(acier, front - 0.35, sol - 0.085, 0, 0.065, 0.065, 9.28);
        } else {
          const p = piece(nom + '-bois', 18.125, BOIS[r]);
          planche(p, front - 0.35, sol, -4.65, 4.65, 0.688, 0.052, false);
          boite(p, front - 0.56, sol + 0.355, -0.60, 0.30, 0.05, 8.10);
        }
        // Entrée, puis cinq demi-marches. Les six planchers font les paliers :
        // ne pas redoubler leur surface (ni leur ajouter un triangle coplanaire).
        planche(escalier, front + 0.175, r === 0 ? sol : sol - 0.16,
          3.55, 4.65, 0.338, !fin && r > 0 ? 0.16 : 0.052, fin);
        if (fin && r > 0) for (const z of [3.62, 4.48]) {
          boite(acier, front + 0.175, sol - 0.266, z, 0.065, 0.108, 0.065);
        }
      }

      function rail(a, b, rayon) {
        if (fin) tube(rails, a, b, rayon || 0.024, 8);
        else poutre(rails, a, b, (rayon || 0.024) * 2, (rayon || 0.024) * 2);
      }
      const basGarde = x => 0.16 + (2.10 - x) * 1.60 / 4.20;
      for (const z of [-4.67, 4.67]) {
        for (const h of [0.52, 1.02]) rail([2.10, basGarde(2.10) + h, z], [-2.10, basGarde(-2.10) + h, z]);
        for (const x of (fin ? [2.10, 0, -2.10] : [2.10, -2.10])) {
          const sol = x === 0 ? 1.12 : x > 0 ? 0.16 : 1.76;
          rail([x, sol, z], [x, basGarde(x) + 1.02, z], 0.027);
        }
      }
      for (const h of [0.52, 1.02]) {
        rail([-2.10, 1.76 + h, -4.67], [-2.10, 1.76 + h, 4.67]);
        rail([2.14, 0.16 + h, -4.67], [2.14, 0.16 + h, 3.40]);
      }
      rail([-2.10, 1.76, 0], [-2.10, 2.78, 0], 0.027);
      rail([2.14, 0.16, -0.65], [2.14, 1.18, -0.65], 0.027);
      rail([2.14, 0.16, 3.40], [2.14, 1.18, 3.40], 0.027);
      rail([2.10, 1.18, 3.49], [-2.10, 2.78, 3.49]);
      for (const x of [2.10, -2.10]) rail([x, x > 0 ? 0.16 : 1.76, 3.49],
        [x, x > 0 ? 1.18 : 2.78, 3.49], 0.027);

      if (fin) {
        const barreaux = piece('garde-corps-barreaux', 17, [0.095, 0.109, 0.101]);
        for (const z of [-4.67, 4.67]) {
          rail([2.10, 0.34, z], [-2.10, 1.94, z], 0.018);
          for (const x of [1.40, 0.70, -0.70]) {
            poutre(barreaux, [x, basGarde(x) + 0.18, z],
              [x, basGarde(x) + 1.02, z], 0.016, 0.016);
          }
        }
        rail([-2.10, 1.94, -4.67], [-2.10, 1.94, 4.67], 0.018);
        for (const z of [-3.80, -2.60, -1.40, 1.40, 2.60, 3.80]) {
          poutre(barreaux, [-2.10, 1.94, z], [-2.10, 2.78, z], 0.016, 0.016);
        }
        for (let s = 0; s < 5; s++) {
          const teinte = [0.96, 1.025, 0.99, 1.04, 0.975][s];
          couverture(piece('toit-tole-' + s, 1.125, ZINC.map(c => c * teinte)), -5 + s * 2, -3 + s * 2, true);
        }
        const rives = piece('toit-rives', 1.125, [0.185, 0.204, 0.193]);
        for (const x of [-2.55, 2.55]) {
          boite(rives, x, hauteurToit(x) - 0.035, 0, 0.018, 0.080, 9.98);
        }
        for (const z of [-4.99, 4.99]) {
          poutre(rives, [-2.55, hauteurToit(-2.55) - 0.035, z],
            [2.55, hauteurToit(2.55) - 0.035, z], 0.018, 0.075);
        }
        const platines = piece('charpente-platines', 17, [0.07, 0.079, 0.072]);
        const vis = piece('charpente-boulons', 1.25, [0.29, 0.30, 0.27]);
        for (const z of cadres) for (const x of [-2.20, 2.20]) {
          boite(platines, x, 0.125, z, 0.25, 0.03, 0.25);
          for (const s of [-1, 1]) tube(vis, [x + s * 0.086, 0.14, z + s * 0.086],
            [x + s * 0.086, 0.158, z + s * 0.086], 0.016, 6);
        }
        // Pannes sous la tôle : la couverture reste soutenue sur toute sa pente.
        for (const x of [-1.25, 0, 1.25]) {
          boite(acier, x, hauteurToit(x) - 0.055, 0, 0.055, 0.06, 9.55);
        }
      } else couverture(piece('toit-tole', 1.125, ZINC), -5, 5, false);
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
