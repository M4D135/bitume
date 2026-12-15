/* BITUME — cuve du poste, mètres, x avant / y haut / z droite.
   Tout ce que la coque laisse ouvert sous ses bords : parois, plancher, cloison avant, prolongement des flancs sous le
   cadre. Sans elle, l'œil voyait la route et les bras de suspension à travers la voiture, sous le volant.
   Les parois pendent au bord intérieur de la coque (z ±.235, y .505) et rentrent avant les ancrages des triangles. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOIR = [.005, .0045, .004], TOLE = [.030, .029, .028], JONC = [.10, .098, .094], ROUGE = [.62, .035, .018];
  const sous = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function face(tri, a, b, c, n) {
    const v = croix(sous(b, a), sous(c, a)), l = Math.hypot(v[0], v[1], v[2]);
    if (l < 1e-12) return;
    const k = (scal(v, n) < 0 ? -1 : 1) / l, u = [v[0] * k, v[1] * k, v[2] * k];
    tri.push(k < 0 ? [a, c, b, u, u, u] : [a, b, c, u, u, u]);
  }
  function quad(tri, a, b, c, d, n) { face(tri, a, b, c, n); face(tri, a, c, d, n); }

  const ARRIERE = -.10, AVANT = 1.28;
  // Coupe d'une paroi, du bord de la coque au plancher : [y, z]. Le haut suit la coque, le reste rentre vers les pieds.
  const X = [ARRIERE, .15, .40, .64, .86, 1.06, AVANT];
  const HAUT = [.505, .505, .505, .505, .505, .488, .470], LARGE = [.236, .236, .236, .236, .234, .222, .200];
  const coupe = i => {
    const serre = Math.max(0, Math.min(1, (X[i] - .30) / .40)), l = LARGE[i];
    // Garder le doublage derrière la tôle verticale et ses vis jusqu'au
    // retour inférieur. La pente partait auparavant du sommet du rail et
    // recouvrait les coupelles au lieu de passer derrière elles.
    const tablette = Math.min(HAUT[i] - .012, .474);
    return [[HAUT[i], l], [tablette, l], [.43, l - .010 - .050 * serre], [.34, l - .022 - .092 * serre], [.20, l - .040 - .085 * serre], [.125, l - .075 - .065 * serre], [.105, 0]];
  };

  function creer() {
    const pieces = [], piece = (nom, mat, couleur) => { const p = { nom, mat, couleur, groupe: 'caisse', tri: [] }; pieces.push(p); return p.tri; };
    const tole = piece('cuve-parois', 7, NOIR), plancher = piece('cuve-plancher', 7, TOLE), nervures = piece('cuve-nervures', 7.375, JONC);
    const coupes = X.map((x, i) => coupe(i).map(q => [x, q[0], q[1]]));
    const cote = (p, k) => [p[0], p[1], p[2] * k];
    for (const k of [-1, 1]) {
      for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j + 1 < coupes[i].length; j++) {
        const a = coupes[i][j], b = coupes[i + 1][j], c = coupes[i + 1][j + 1], d = coupes[i][j + 1], bas = j >= 4;
        quad(bas ? plancher : tole, cote(a, k), cote(b, k), cote(c, k), cote(d, k), bas ? [0, 1, -k * .2] : [0, .12, -k]);
      }
      // Cloison avant, derrière les pieds : ferme la cuve jusque sous le capot.
      const f = coupes[X.length - 1], haut = [AVANT, .56, 0];
      for (let j = 0; j + 1 < f.length; j++) face(tole, haut, cote(f[j], k), cote(f[j + 1], k), [-1, 0, 0]);
      // Longerons et couples : trois lisses en relief qui accrochent un peu de jour, comme l'ombre de la maquette.
      for (const [j, t] of [[2, .0], [3, .0]]) for (let i = 0; i + 1 < X.length; i++) {
        const p = coupes[i][j], q = coupes[i + 1][j], e = .007, s = .009;
        const P = (v, dy, dz) => [v[0], v[1] + dy + t, k * (v[2] - dz)];
        quad(nervures, P(p, e, s), P(q, e, s), P(q, -e, s), P(p, -e, s), [0, 0, -k]);
        quad(nervures, P(p, e, s), P(q, e, s), P(q, e, -.004), P(p, e, -.004), [0, 1, 0]);
        quad(nervures, P(p, -e, s), P(q, -e, s), P(q, -e, -.004), P(p, -e, -.004), [0, -1, 0]);
      }
      // Le flanc peint continue sous le bord bas de l'image : il s'arrêtait net à x = .15, juste dans le cadre.
      const flanc = piece('cuve-flanc-' + (k < 0 ? 'gauche' : 'droit') + '-rouge', 16, ROUGE);
      const r = (x, y, z) => [x, y, k * z];
      quad(flanc, r(ARRIERE, .51, .235), r(.1505, .51, .235), r(.1505, .533, .256), r(ARRIERE, .533, .256), [0, 1, -k * .9]);
      quad(flanc, r(ARRIERE, .533, .256), r(.1505, .533, .256), r(.1505, .470, .262), r(ARRIERE, .470, .262), [0, 0, k]);
    }
    return pieces;
  }
  B.poste.cuve = { creer, OUVERTURE: { avant: AVANT, arriere: ARRIERE } };
})(globalThis.BITUME = globalThis.BITUME || {});
