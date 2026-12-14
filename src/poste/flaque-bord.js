/* Accotement d'automne, metres et couleurs lineaires. Reference : 04-conditions.
 * x : route (5 m), y : haut, z : largeur (2 m). Le bord du sol est a y=0.
 * Eau statique plane : les reflets appartiennent au moteur, jamais au maillage.
 * Chaque LOD echantillonne les memes formes et les memes graines de details.
 * Budgets fixes : niveau 0 = 2594 triangles, niveau 1 = 298 triangles.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = Math.PI * 2;
  const EAU = 0.012;
  const HAUT = [0, 1, 0];
  const FEUILLE = [[-0.8, 0], [-0.63, -0.52], [-0.2, -0.35], [-0.12, -0.95],
    [0.22, -0.42], [0.6, -0.48], [1, 0], [0.6, 0.48], [0.22, 0.42],
    [-0.12, 0.95], [-0.2, 0.35], [-0.63, 0.52]];

  function croix(a, b, c) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0]];
  }
  function unitaire(v) {
    const l = Math.hypot(v[0], v[1], v[2]);
    return l > 1e-20 ? v.map(x => x / l) : HAUT.slice();
  }
  function hasard(graine, index) {
    let a = (graine + Math.imul(index + 1, 0x9e3779b9)) >>> 0;
    a = Math.imul(a ^ (a >>> 16), 0x21f0aaad);
    a = Math.imul(a ^ (a >>> 15), 0x735a2d97);
    return ((a ^ (a >>> 15)) >>> 0) / 4294967296;
  }

  B.poste['flaque-bord'] = {
    creer(options) {
      const o = options || {};
      const graine = Number.isFinite(o.graine) ? o.graine >>> 0 : 31;
      const loin = Number.isFinite(o.niveau) && o.niveau >= 1;
      const alea = i => hasard(graine, i);
      const pieces = [];
      const terres = []; // Triangles de support, avant les feuilles et les graviers.
      function lot(nom, mat, couleur) {
        const p = { nom: 'poste-flaque-bord-' + nom, tri: [], mat,
          couleur: couleur.slice(), groupe: 'flaque-bord' };
        pieces.push(p);
        return p;
      }
      const eau = lot('eau', 1.25, [0.02, 0.02, 0.02]);
      const sols = [lot('boue-fond', 18.125, [0.044, 0.033, 0.021]),
        lot('boue-fond-sombre', 18.125, [0.039, 0.029, 0.019])];
      // Au loin la bande remplace deux pentes : eviter un halo speculaire elargi.
      const mouille = lot('boue-saturee', loin ? 7 : 17, [0.027, 0.021, 0.014]);
      const cretes = [lot('boue-bourrelets', 7, [0.054, 0.039, 0.023]),
        lot('boue-bourrelets-sombres', 7, [0.046, 0.033, 0.021])];
      const talus = lot('boue-raccord', 18.125, [0.047, 0.035, 0.022]);
      const feuilles = [[0.24, 0.105, 0.025], [0.135, 0.047, 0.014],
        [0.21, 0.065, 0.017], [0.29, 0.16, 0.038]].map((c, i) => lot('feuilles-' + i, 27, c));
      const petioles = lot('feuilles-petioles', 7, [0.10, 0.052, 0.019]);
      const graviers = [[0.09, 0.082, 0.067], [0.15, 0.135, 0.11],
        [0.057, 0.052, 0.045]].map((c, i) => lot('gravier-' + i, 23, c));

      // Les normales se calculent AVANT la separation des matieres/couleurs :
      // les changements de pigment ne produisent pas de cassure d'eclairage.
      function maillage(sommets, faces, support, normalesImposees) {
        const normales = sommets.map(() => [0, 0, 0]);
        for (const f of faces) {
          const n = croix(sommets[f[0]], sommets[f[1]], sommets[f[2]]);
          for (let k = 0; k < 3; k++) {
            for (let axe = 0; axe < 3; axe++) normales[f[k]][axe] += n[axe];
          }
        }
        const lissees = (normalesImposees || normales).map(unitaire);
        for (const f of faces) {
          const t = [sommets[f[0]].slice(), sommets[f[1]].slice(), sommets[f[2]].slice(),
            lissees[f[0]].slice(), lissees[f[1]].slice(), lissees[f[2]].slice()];
          f[3].tri.push(t);
          if (support) terres.push(t);
        }
      }
      function dessus(v, f, a, b, c, piece) {
        if (croix(v[a], v[b], v[c])[1] < 0) f.push([a, c, b, piece]);
        else f.push([a, b, c, piece]);
      }
      function hauteur(x, z) {
        let y = 0;
        for (const t of terres) {
          const a = t[0], b = t[1], c = t[2];
          const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
          if (Math.abs(d) < 1e-15) continue;
          const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d;
          const v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
          if (u >= -1e-8 && v >= -1e-8 && u + v <= 1 + 1e-8) {
            y = Math.max(y, u * a[1] + v * b[1] + (1 - u - v) * c[1]);
          }
        }
        return y;
      }

      // Sol mince et gaufre de quelques millimetres, sous le niveau de l'eau.
      // Diagonales alternees, bord dechiquete a zero : aucune dalle verticale.
      {
        const nx = loin ? 4 : 20, nz = loin ? 2 : 6, v = [], f = [], phase = alea(12) * TAU;
        for (let ix = 0; ix <= nx; ix++) {
          const u = 2 * ix / nx - 1;
          for (let iz = 0; iz <= nz; iz++) {
            const w = 2 * iz / nz - 1;
            const x = 2.5 * u * (1 - 0.12 * w ** 4) -
              0.06 * u * Math.abs(w) * Math.sin(4.5 * w + phase) ** 2;
            const z = w * (1 - 0.18 * u ** 6) - 0.05 * w * Math.abs(u) * Math.sin(6.7 * u + phase) ** 2;
            const bord = Math.min(1, (1 - Math.abs(u)) * nx, (1 - Math.abs(w)) * nz);
            const relief = (0.003 + 0.005 * Math.sin(7 * x + phase) ** 2 *
              (0.5 + 0.5 * Math.cos(4 * z + 1.7 * x + phase))) * bord;
            v.push([x, relief, z]);
          }
        }
        for (let ix = 0; ix < nx; ix++) {
          for (let iz = 0; iz < nz; iz++) {
            const a = ix * (nz + 1) + iz, b = a + nz + 1, c = b + 1, d = a + 1;
            const p = sols[Math.sin(ix * 0.57 + iz * 0.73 + phase) > 0.45 ? 1 : 0];
            if ((ix + iz) % 2) { dessus(v, f, a, b, d, p); dessus(v, f, b, c, d, p); }
            else { dessus(v, f, a, b, c, p); dessus(v, f, a, c, d, p); }
          }
        }
        maillage(v, f, true);
      }

      const bassins = [
        { x: -0.08, z: -0.43, rx: 1.99, rz: 0.245, n: loin ? 16 : 80 },
        { x: -1.20, z: 0.43, rx: 0.86, rz: 0.225, n: loin ? 16 : 48 },
        { x: 1.03, z: 0.43, rx: 1.02, rz: 0.235, n: loin ? 16 : 48 }
      ];
      function rive(b, t, r) {
        const co = Math.cos(t), si = Math.sin(t);
        const forme = 0.82 + 0.25 * Math.sin(4.2 * co + b.phase) +
          0.12 * Math.sin(9.3 * co + b.phase * 0.6);
        const meandre = 0.045 * Math.sin(3 * co + b.phase) +
          0.018 * Math.sin(7 * co + b.phase * 1.6);
        const largeur = 0.125 + 0.045 * Math.sin(3 * t + b.phase + 1);
        const distance = r === 0 ? 0 : r === 1 ? 0.026 : r === 2 ? largeur * 0.48 : largeur;
        const pousse = (0.5 + 0.5 * Math.sin(3 * t + b.phase + 0.6)) ** 2;
        const crete = 0.0145 + 0.029 * pousse;
        const y = r === 0 ? EAU : r === 1 ? EAU + 0.0025 : r === 2 ? crete : 0.0035;
        return [b.x + (b.rx + distance) * co,
          y, b.z + meandre + (b.rz * forme + distance) * si];
      }

      // Chaque rive est monotone en x. Des bandes triangulees remplissent les
      // etranglements sans eventail qui traverserait une berge concave.
      bassins.forEach((b, ib) => {
        b.phase = alea(50 + ib) * TAU;
        const v = [], f = [], n = b.n, niveaux = loin ? [0, 2, 3] : [0, 1, 2, 3];
        for (const r of niveaux) {
          for (let i = 0; i < n; i++) v.push(rive(b, TAU * i / n, r));
        }
        const nappes = [];
        for (let i = 0; i < n / 2; i++) {
          const a = i, b0 = (n - i) % n, c = i + 1, d = (n - i - 1) % n;
          if (a === b0) dessus(v, nappes, a, d, c, eau);
          else if (c === d) dessus(v, nappes, a, b0, c, eau);
          else { dessus(v, nappes, a, b0, d, eau); dessus(v, nappes, a, d, c, eau); }
        }
        for (const f0 of nappes) {
          const t0 = [v[f0[0]].slice(), v[f0[1]].slice(), v[f0[2]].slice(),
            HAUT.slice(), HAUT.slice(), HAUT.slice()];
          eau.tri.push(t0); terres.push(t0);
        }
        for (let r = 0; r < niveaux.length - 1; r++) {
          for (let i = 0; i < n; i++) {
            const a = r * n + i, c = (r + 1) * n + i;
            const j = (i + 1) % n, d = (r + 1) * n + j, e = r * n + j;
            const t = TAU * (i + 0.5) / n;
            const p = r === 0 ? mouille : r === niveaux.length - 2 ? talus :
              cretes[Math.sin(t * 3 + b.phase) > 0.3 ? 1 : 0];
            dessus(v, f, a, c, d, p); dessus(v, f, a, d, e, p);
          }
        }
        maillage(v, f, true);
      });

      // Les details ont des adresses de hasard fixes : reduire le LOD ne decale
      // ni les bassins ni les autres objets. Points de contact pris sur le vrai sol.
      function emplacement(i, famille) {
        const h = famille + i * 19;
        const amas = i % 4 < 2;
        const ib = amas ? i % 2 : Math.floor(alea(h) * bassins.length);
        const b = bassins[ib];
        const t = amas ? TAU * alea(80 + ib) + 0.4 * (alea(h + 1) - 0.5) : alea(h + 1) * TAU;
        const a = rive(b, t, 0), c = rive(b, t, 3);
        const r = 0.18 + 0.66 * alea(h + 2);
        // Garder 10 cm pour le limbe et son petiole a l'interieur du module.
        return [a[0] + (c[0] - a[0]) * r,
          Math.max(-0.9, Math.min(0.9, a[2] + (c[2] - a[2]) * r))];
      }

      for (let i = 0; i < (loin ? 3 : 24); i++) {
        const id = loin ? i * 5 : i;
        const h = 1000 + id * 19;
        const [x, z] = emplacement(id, 1000);
        const angle = alea(h + 3) * TAU, co = Math.cos(angle), si = Math.sin(angle);
        const longueur = 0.046 + 0.025 * alea(h + 4), largeur = longueur * (0.65 + 0.17 * alea(h + 5));
        const couche = 0.0014 + 0.0005 * alea(h + 7) + 0.0003 * (id % 3);
        const contour = loin ? [[-0.8, 0], [0, -0.8], [1, 0], [0, 0.8]] : FEUILLE;
        const v = [], f = [], n = contour.length;
        for (const q of contour) {
          const px = x + q[0] * longueur * co - q[1] * largeur * si;
          const pz = z + q[0] * longueur * si + q[1] * largeur * co;
          v.push([px, hauteur(px, pz) + couche + 0.003 * Math.abs(q[1]) ** 2, pz]);
        }
        v.push([x, hauteur(x, z) + couche + 0.0031, z]);
        // Deux faces bombees rejoignent le meme bord fin. Normales distinctes
        // dessus/dessous : pas de moyenne qui retournerait la bordure du limbe.
        for (let k = 0; k < n; k++) v.push(v[k].slice());
        v.push([x, hauteur(x, z) + couche - 0.0007, z]);
        const p = feuilles[Math.floor(alea(h + 6) * feuilles.length)];
        for (let k = 0; k < n; k++) {
          const j = (k + 1) % n;
          dessus(v, f, n, k, j, p);
          const a = n + 1 + k, b = n + 1 + j, c = 2 * n + 1;
          if (croix(v[c], v[a], v[b])[1] > 0) f.push([c, b, a, p]);
          else f.push([c, a, b, p]);
        }
        maillage(v, f, false);
        if (!loin) {
          const q = [-0.82 * longueur, -1.12 * longueur];
          const tige = [];
          for (const xx of q) for (const zz of [-0.001, 0.001]) {
            const px = x + xx * co - zz * si, pz = z + xx * si + zz * co;
            tige.push([px, hauteur(px, pz) + couche + 0.0002, pz]);
          }
          const tf = [];
          dessus(tige, tf, 0, 1, 2, petioles); dessus(tige, tf, 1, 3, 2, petioles);
          maillage(tige, tf, false);
        }
      }

      for (let i = 0; i < (loin ? 3 : 42); i++) {
        const id = loin ? i * 11 : i, h = 3000 + id * 19;
        const [x, z] = emplacement(id, 3000), sol = hauteur(x, z);
        const rx = 0.010 + 0.019 * alea(h + 3), rz = rx * (0.57 + 0.38 * alea(h + 4));
        const ry = rx * (0.38 + 0.25 * alea(h + 5));
        const angle = TAU * alea(h + 6), co = Math.cos(angle), si = Math.sin(angle);
        const n = loin ? 4 : 6, v = [], f = [], normales = [];
        for (let k = 0; k < n; k++) {
          const t = TAU * k / n, r = 0.88 + 0.12 * alea(h + 8 + k);
          const u = rx * Math.cos(t) * r, w = rz * Math.sin(t) * r;
          v.push([x + u * co - w * si, Math.max(0.001, sol + 0.12 * ry), z + u * si + w * co]);
          normales.push([co * u / (rx * rx) - si * w / (rz * rz), 0,
            si * u / (rx * rx) + co * w / (rz * rz)]);
        }
        v.push([x - rx * 0.13, sol + ry, z + rz * 0.08]);
        v.push([x, Math.max(0.001, sol - ry * 0.52), z]);
        normales.push([0, 1, 0], [0, -1, 0]);
        const p = graviers[Math.floor(alea(h + 7) * graviers.length)];
        for (let k = 0; k < n; k++) {
          const j = (k + 1) % n;
          dessus(v, f, n, k, j, p);
          if (croix(v[n + 1], v[k], v[j])[1] > 0) f.push([n + 1, j, k, p]);
          else f.push([n + 1, k, j, p]);
        }
        maillage(v, f, false, normales);
      }
      return pieces.filter(p => p.tri.length !== 0);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
