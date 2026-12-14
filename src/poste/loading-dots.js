(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Indicateur sans fond, face visible vers +x, y haut et z droite.
  // Temps explicite : tempsMs en millisecondes (prioritaire), temps en secondes.
  const PERIODE = 900, DECALAGE = 150, PULSE = 450;
  const R = .003, PROFONDEUR = .0013, PAS = .010, LEVEE = .0025;
  const SOMBRE = [.34, .135, .016], CLAIR = [1, .50, .052];
  const TAU = Math.PI * 2;
  const modulo = (t, p) => ((t % p) + p) % p;

  function boule(y, z, loin) {
    const n = loin ? 8 : 20, m = loin ? 2 : 4;
    const p = [[PROFONDEUR, y, z]], normals = [[1, 0, 0]];
    for (let j = 1; j < m; j++) {
      const a = Math.PI * j / m, x = Math.cos(a), r = Math.sin(a);
      for (let k = 0; k < n; k++) {
        const b = TAU * k / n, u = r * Math.cos(b), v = r * Math.sin(b);
        p.push([PROFONDEUR * x, y + R * u, z + R * v]);
        const nx = x / PROFONDEUR, ny = u / R, nz = v / R;
        const h = Math.hypot(nx, ny, nz);
        normals.push([nx / h, ny / h, nz / h]);
      }
    }
    const fin = p.length;
    p.push([-PROFONDEUR, y, z]);
    normals.push([-1, 0, 0]);
    const tri = [];
    const anneau = (j, k) => 1 + j * n + k % n;
    function face(a, b, c) {
      // Coordonnées paramétriques orientées de +x à -x.
      tri.push([p[a], p[b], p[c], normals[a], normals[b], normals[c]]);
    }
    for (let k = 0; k < n; k++) {
      face(0, anneau(0, k), anneau(0, k + 1));
      for (let j = 0; j < m - 2; j++) {
        const a = anneau(j, k), b = anneau(j + 1, k);
        const c = anneau(j + 1, k + 1), d = anneau(j, k + 1);
        face(a, b, c); face(a, c, d);
      }
      face(fin, anneau(m - 2, k + 1), anneau(m - 2, k));
    }
    return tri;
  }

  B.poste['loading-dots'] = {
    placement: { recul: [0, 0], pas: .030, souplesse: 0, rayon: .014, raccord: 0 },
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const t = Number.isFinite(o.tempsMs) ? modulo(o.tempsMs, PERIODE) :
        Number.isFinite(o.temps) ? modulo(o.temps, PERIODE / 1000) * 1000 : 0;
      const pieces = [];
      for (let i = 0; i < 3; i++) {
        const phase = modulo(t - i * DECALAGE, PERIODE);
        const pulse = phase < PULSE ? Math.sin(Math.PI * phase / PULSE) ** 2 : 0;
        pieces.push({
          nom: 'poste-loading-dots-point-' + (i + 1),
          tri: boule(R + LEVEE * pulse, (i - 1) * PAS, o.niveau === 1),
          mat: 17,
          couleur: SOMBRE.map((c, j) => c + (CLAIR[j] - c) * pulse),
          groupe: 'loading-dots'
        });
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
