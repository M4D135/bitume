(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Futaie originale, en mètres : x avant, y haut, z droite.
  // Translation de 40 m sur x pour assembler les modules. Les demi-arbres
  // des bords partagent une graine fixe, même entre deux graines différentes.
  const TAU = Math.PI * 2;
  const BOIS = [[0.021, 0.016, 0.011], [0.034, 0.025, 0.017], [0.048, 0.035, 0.023]];
  const FEUILLES = [
    [0.018, 0.016, 0.009], [0.025, 0.018, 0.009], [0.038, 0.023, 0.009],
    [0.058, 0.032, 0.011], [0.090, 0.047, 0.015], [0.128, 0.074, 0.022],
    [0.190, 0.113, 0.029]
  ];
  const OCTA = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const FACES = [[2, 0, 4], [2, 4, 1], [2, 1, 5], [2, 5, 0],
    [3, 4, 0], [3, 1, 4], [3, 5, 1], [3, 0, 5]];
  const soustraire = (a, b) => a.map((v, k) => v - b[k]);
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const scalaire = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function unite(v) {
    const l = Math.hypot(v[0], v[1], v[2]);
    return l > 1e-14 ? v.map(n => n / l) : [0, 1, 0];
  }
  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 0x5f3759df;
    let h = 2166136261;
    for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function bruit(g, i) {
    let h = (g ^ Math.imul(i + 1, 0x9e3779b9)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x21f0aaad);
    h = Math.imul(h ^ (h >>> 15), 0x735a2d97);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  }

  B.poste['futaie'] = {
    creer(options) {
      options = options || {};
      const graine = graineEntiere(options.graine);
      const loin = options.niveau === 1;
      const pieces = [];
      function piece(nom, mat, couleur) {
        const p = { nom: 'poste-futaie-' + nom, tri: [], mat,
          couleur: couleur.slice(), groupe: 'futaie' };
        pieces.push(p);
        return p;
      }
      const bois = BOIS.map((c, i) => piece('ecorce-' + i, 7, c));
      const feuilles = FEUILLES.map((c, i) => piece('feuillage-' + i, 27, c));
      const pied = [piece('sous-bois-ombre', 27, [0.022, 0.025, 0.012]),
        piece('sous-bois-brun', 27, [0.039, 0.030, 0.013])];

      function couper(poly, bord, sens) {
        const sortie = [];
        let a = poly[poly.length - 1];
        let dedansA = sens * (a.p[0] - bord) >= 0;
        for (const b of poly) {
          const dedansB = sens * (b.p[0] - bord) >= 0;
          if (dedansA !== dedansB) {
            const t = (bord - a.p[0]) / (b.p[0] - a.p[0]);
            const p = a.p.map((v, k) => v + (b.p[k] - v) * t);
            p[0] = bord;
            sortie.push({ p, n: unite(a.n.map((v, k) => v + (b.n[k] - v) * t)) });
          }
          if (dedansB) sortie.push(b);
          a = b;
          dedansA = dedansB;
        }
        return sortie;
      }
      function triangle(p, a, b, c, na, nb, nc) {
        let poly = [{ p: a, n: na }, { p: b, n: nb }, { p: c, n: nc }];
        if (scalaire(croix(soustraire(b, a), soustraire(c, a)),
          na.map((v, k) => v + nb[k] + nc[k])) < 0) [poly[1], poly[2]] = [poly[2], poly[1]];
        if (poly.some(v => v.p[0] < -20)) poly = couper(poly, -20, 1);
        if (poly.length && poly.some(v => v.p[0] > 20)) poly = couper(poly, 20, -1);
        for (let j = 1; j + 1 < poly.length; j++) {
          const t = [poly[0], poly[j], poly[j + 1]];
          if (Math.hypot(...croix(soustraire(t[1].p, t[0].p), soustraire(t[2].p, t[0].p))) > 1e-10)
            p.tri.push([t[0].p, t[1].p, t[2].p, t[0].n, t[1].n, t[2].n]);
        }
      }

      function tube(p, chemin, rayons, cotes, phase) {
        const anneaux = [], axes = [];
        for (let j = 0; j < chemin.length; j++) {
          const avant = Math.max(0, j - 1), apres = Math.min(chemin.length - 1, j + 1);
          const delta = soustraire(chemin[apres], chemin[avant]);
          const axe = j === 0 && chemin[0][1] === 0 ? [0, 1, 0] : unite(delta);
          const u = unite(croix(Math.abs(axe[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], axe));
          const v = croix(axe, u);
          const pente = (rayons[apres] - rayons[avant]) / Math.hypot(...delta);
          axes.push(axe);
          anneaux.push(Array.from({ length: cotes }, (_, k) => {
            const a = phase + TAU * k / cotes;
            const r = u.map((val, n) => val * Math.cos(a) + v[n] * Math.sin(a));
            return { p: chemin[j].map((val, n) => val + r[n] * rayons[j]),
              n: unite(r.map((val, n) => val - axe[n] * pente)) };
          }));
        }
        for (let j = 0; j + 1 < anneaux.length; j++) {
          for (let k = 0; k < cotes; k++) {
            const l = (k + 1) % cotes;
            const a = anneaux[j][k], b = anneaux[j][l], c = anneaux[j + 1][l], d = anneaux[j + 1][k];
            triangle(p, a.p, b.p, c.p, a.n, b.n, c.n);
            triangle(p, a.p, c.p, d.p, a.n, c.n, d.n);
          }
        }
        for (const j of [0, anneaux.length - 1]) {
          const n = axes[j].map(v => v * (j === 0 ? -1 : 1));
          for (let k = 1; k + 1 < cotes; k++)
            triangle(p, anneaux[j][0].p, anneaux[j][k].p, anneaux[j][k + 1].p, n, n, n);
        }
      }

      function houppier(p, centre, taille, g, raccord) {
        // Borne analytique, y compris pour les petites pousses les plus avancées.
        centre[2] = Math.max(-3 + taille[2], Math.min(3 - taille[2], centre[2]));
        // Seuls les demi-arbres fixes traversent une extrémité du module.
        if (!raccord) centre[0] = Math.max(-19.99 + taille[0],
          Math.min(19.99 - taille[0], centre[0]));
        const angle = bruit(g, 9) * TAU, cs = Math.cos(angle), sn = Math.sin(angle);
        const pente = (bruit(g, 11) - 0.5) * 2.4;
        const cp = Math.cos(pente), sp = Math.sin(pente);
        const roulis = (bruit(g, 13) - 0.5) * 2.2;
        const cr = Math.cos(roulis), sr = Math.sin(roulis);
        const points = OCTA.map(v => {
          const x = v[0] * cs - v[2] * sn, z = v[0] * sn + v[2] * cs;
          const y = v[1] * cp - z * sp, zz = v[1] * sp + z * cp;
          return [centre[0] + taille[0] * (x * cr - y * sr),
            centre[1] + taille[1] * (x * sr + y * cr),
            centre[2] + taille[2] * zz];
        });
        const faces = FACES.map(f => f.slice());
        const normales = points.map(() => [0, 0, 0]);
        const voisines = points.map(() => []);
        for (const f of faces) {
          let n = croix(soustraire(points[f[1]], points[f[0]]), soustraire(points[f[2]], points[f[0]]));
          if (scalaire(n, soustraire(points[f[0]], centre)) < 0) {
            [f[1], f[2]] = [f[2], f[1]];
            n = n.map(v => -v);
          }
          const face = unite(n);
          for (const i of f) {
            voisines[i].push(face);
            for (let k = 0; k < 3; k++) normales[i][k] += n[k];
          }
        }
        // Le lissage d'un amas aplati reste dans l'hémisphère de chaque face.
        // La direction radiale d'un volume convexe est extérieure à toutes ses faces.
        const ns = normales.map((n, i) => {
          const lisse = unite(n), radial = unite(soustraire(points[i], centre));
          let correction = 0;
          for (const face of voisines[i])
            correction = Math.max(correction,
              (0.015 - scalaire(face, lisse)) / Math.max(1e-12, scalaire(face, radial)));
          return unite(lisse.map((v, k) => v + correction * radial[k]));
        });
        for (const [a, b, c] of faces) triangle(p, points[a], points[b], points[c], ns[a], ns[b], ns[c]);
      }

      // Deux rangs décalés en profondeur ; silhouettes communes aux deux niveaux.
      for (let rang = 0; rang < 2; rang++) {
        for (let i = 0; i <= 12; i++) {
          const bord = i === 0 || i === 12;
          const g = bord ? (0x4ab27519 ^ Math.imul(rang + 1, 7919)) :
            (graine ^ Math.imul(i + 1, 3571) ^ Math.imul(rang + 1, 104729));
          const r = k => bruit(g, k);
          const x = -20 + i * (40 / 12) + (bord ? 0 : (r(1) - 0.5) * 0.85);
          const z = (rang ? 1.35 : -1.35) + (r(2) - 0.5) * 0.25;
          const h = 25.4 + 3.4 * r(3), courbe = (r(4) - 0.5) * 0.7;
          const rayon = 0.15 + r(5) * 0.13;
          const ecorce = bois[Math.floor(r(6) * bois.length)];
          const c = t => [x + courbe * t * t, h * t,
            z + 0.12 * Math.sin(t * 3 + r(7)) - (rang ? 0 : 1.18 * (1 - t))];
          const pas = loin ? [0, 0.44, 0.9] : [0, 0.1, 0.46, 0.9];
          tube(ecorce, pas.map(c), pas.map(t => rayon * (1 - 0.94 * t)), loin ? 3 : 4, r(8) * TAU);
          for (let k = 0; k < (loin ? 1 : 2); k++) {
            const depart = c(0.19 + k * 0.12 + r(10 + k) * 0.09);
            const sens = r(12 + k) > 0.5 ? 1 : -1;
            const bout = [depart[0] + sens * (0.9 + r(14 + k)),
              depart[1] - 0.35 - r(16 + k) * 0.8,
              depart[2] + (rang ? -1 : 1) * (0.3 + r(18 + k) * 0.55)];
            const milieu = depart.map((v, a) => v + (bout[a] - v) * 0.62);
            milieu[1] += 0.22;
            tube(ecorce, loin ? [depart, bout] : [depart, milieu, bout],
              loin ? [0.065, 0] : [0.095, 0.046, 0], 3, r(20 + k) * TAU);
          }
          const hauteurs = [10.7 + r(25), 18.1 + r(26) * 0.9, h - 4.1];
          for (let k = 0; k < 3; k++) {
            const couleur = k === 0 ? 1 + Math.floor(r(30) * 2) :
              k === 1 ? 2 + Math.floor(r(31) * 3) : 3 + Math.floor(r(32) * 4);
            const centre = [x + courbe * (0.35 + k * 0.25) + (r(40 + k) - 0.5) * 0.5,
              hauteurs[k], z + (r(44 + k) - 0.5) * 0.12];
            const ry = k === 0 ? 5.9 : k === 1 ? 5.4 : 4.1;
            if (loin) {
              const base = k === 0;
              if (base) centre[1] -= rang ? 1.8 : 0.6;
              houppier(feuilles[Math.min(4, couleur)], centre,
                [rang ? 3.05 : 2.7, ry + (base ? 0.5 : 0), 1.12],
                g ^ Math.imul(k + 1, 65537), bord);
            } else {
              // Départs hélicoïdaux et hauteurs décalées : pas de bandes horizontales.
              for (let l = 0; l < 4; l++) {
                const q = k * 4 + l;
                let cy = 4.7 + (q + 0.3 + r(160 + q) * 0.7) / 12 * (h - 5.7);
                if (q === 0 && rang) cy = 3.7 + r(161) * 1.4;
                const rayonY = Math.min(2.2 + r(180 + q) * 0.9, h - cy);
                const angle = q * 2.3999632297 + r(71) * TAU;
                const coloris = q < 3 ? Math.floor(r(80 + q) * 2) :
                  q > 8 && r(80 + q) > 0.65 ? 4 + Math.floor(r(90 + q) * 3) :
                    1 + Math.floor(r(90 + q) * 3);
                const amas = [centre[0] + Math.cos(angle) * (0.5 + r(60 + q) * 1.25),
                  cy, centre[2] + (r(100 + q) - 0.5) * 0.35];
                const largeur = 1.85 + r(120 + q) * 0.8 + rang * 0.35;
                houppier(feuilles[coloris], amas, [largeur, rayonY, 0.92 + r(140 + q) * 0.18],
                  g ^ Math.imul(q + 1, 65537), bord);
                if (q === 4 || q === 9) {
                  // Petites pousses éclairées, à l'échelle des extrémités de branches.
                  houppier(feuilles[Math.min(6, coloris + 2)],
                    [amas[0] + (q === 4 ? -1 : 1) * largeur * 0.7,
                      Math.min(h - 0.8, cy + 0.5), amas[2] - 1.1],
                    [0.5 + r(200 + q) * 0.2, 0.6 + r(210 + q) * 0.2, 0.25],
                    g ^ Math.imul(q + 1, 17431), bord);
                }
              }
            }
          }
        }
      }

      // Taillis opaque au pied, jamais un panneau vertical de fond.
      for (let i = 0; i <= 20; i++) {
        const bord = i === 0 || i === 20;
        const g = bord ? 0x73129aab : graine ^ Math.imul(i + 1, 29573);
        const r = k => bruit(g, k);
        const hauteur = 2.1 + r(1) * 1.3, x = -20 + i * 2;
        if (loin) {
          houppier(pied[Math.floor(r(2) * 2)], [x, hauteur, (r(3) - 0.5) * 0.5],
            [Math.min(1.8 + r(4) * 0.4, bord ? 3 : 20 - Math.abs(x) - 0.01), hauteur, 2.45], g, bord);
        } else {
          for (let k = 0; k < 3; k++) {
            const h = hauteur * (0.5 + r(8 + k) * 0.5);
            houppier(pied[k % 2], [x + (r(12 + k) - 0.5) * 0.8,
              h, -1.6 + k * 1.5], [1.4, h, k === 0 ? 1.4 : k === 2 ? 1.6 : 1.8], g ^ Math.imul(k + 1, 3191), bord);
          }
        }
      }
      // Perches dans les trouées : même place à distance, section simplifiée.
      for (let i = 0; i < 18; i += loin ? 2 : 1) {
        const g = graine ^ Math.imul(i + 1, 48611), r = k => bruit(g, k);
        const x = -18.4 + i * (36.8 / 17), z = (r(1) - 0.5) * 1.1;
        const h = 8.5 + r(2) * 8, rayon = 0.045 + r(3) * 0.035;
        const chemin = [[x, 0, z], [x + (r(4) - 0.5) * 0.4, h * 0.45, z + 0.15],
          [x + (r(5) - 0.5) * 0.65, h, z - 0.1]];
        tube(bois[0], loin ? [chemin[0], chemin[2]] : chemin,
          loin ? [rayon, 0.008] : [rayon, rayon * 0.6, 0.008], 3, r(6) * TAU);
      }
      return pieces.filter(p => p.tri.length);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
