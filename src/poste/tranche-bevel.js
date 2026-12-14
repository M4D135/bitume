(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Distance métrique vers l'intérieur du contour ; directions vers la lumière
  // et l'observateur. Bord = normale extérieure du chant, face = normale du panneau.
  // Sortie réutilisable : [Nx, Ny, Nz, cosIncident, angle(rad), diffus,
  // spéculaire, masqueChanfrein, rugosité, couverture]. Intensités linéaires.
  const indices = Object.freeze({ nx: 0, ny: 1, nz: 2, cosIncident: 3,
    angle: 4, diffus: 5, speculaire: 6, masque: 7, rugosite: 8, couverture: 9 });
  const borne = (x, a, b) => Math.min(b, Math.max(a, x));
  const fini = (x, repli) => Number.isFinite(x) ? x : repli;
  const lisse = x => { x = borne(x, 0, 1); return x * x * (3 - 2 * x); };
  const composante = (v, i) => fini(v == null ? 0 : v[i], 0);

  function creer(options) {
    const o = options || {};
    const rugosite = borne(fini(o.rugosite, .28), .08, .65);
    const f0 = borne(fini(o.f0, .055), .02, .95);
    return {
      parametres: Object.freeze({
        largeur: borne(fini(o.largeur, .002), .001, .003),
        rugosite,
        // Le chant satiné élargit réellement le lobe GGX, pas la géométrie.
        rugositeBord: borne(Math.max(rugosite + .08, fini(o.rugositeBord, .40)), .16, .85),
        f0,
        f0Bord: borne(fini(o.f0Bord, Math.max(f0, .14)), .02, .95)
      }),
      sortie: new Float64Array(10)
    };
  }

  // Aucune allocation ici. Seul le tampon fourni par l'appelant est modifié.
  // Face et bord peuvent ne pas être orthogonaux : Gram-Schmidt stabilise le repère.
  function evaluer(p, distance, face, bord, lumiere, vue, sortie) {
    let nx = composante(face, 0), ny = composante(face, 1), nz = composante(face, 2);
    let q = Math.hypot(nx, ny, nz);
    if (q > 1e-12 && Number.isFinite(q)) { nx /= q; ny /= q; nz /= q; }
    else { nx = 0; ny = 0; nz = 1; }
    let bx = composante(bord, 0), by = composante(bord, 1), bz = composante(bord, 2);
    q = Math.hypot(bx, by, bz);
    if (q > 1e-12 && Number.isFinite(q)) { bx /= q; by /= q; bz /= q; }
    else { bx = 0; by = 0; bz = 0; }
    const projection = nx * bx + ny * by + nz * bz;
    bx -= projection * nx; by -= projection * ny; bz -= projection * nz;
    q = Math.hypot(bx, by, bz);
    if (q <= 1e-10) {
      // Axe de repli le moins parallèle à la face.
      bx = Math.abs(nx) < .8 ? 1 : 0; by = 1 - bx; bz = 0;
      const d = nx * bx + ny * by;
      bx -= d * nx; by -= d * ny; bz -= d * nz;
      q = Math.hypot(bx, by, bz);
    }
    bx /= q; by /= q; bz /= q;
    const d = fini(distance, p.largeur);
    const t = borne(d / p.largeur, 0, 1);
    // Chanfrein 45° central, micro-arrondis de raccord côté chant et face.
    const angleBiseau = Math.PI / 4 * (1 + (1 - lisse(t / .22)) - lisse((t - .62) / .38));
    const c = Math.cos(angleBiseau), s = Math.sin(angleBiseau);
    nx = nx * c + bx * s; ny = ny * c + by * s; nz = nz * c + bz * s;
    const masque = 1 - lisse((t - .55) / .45);
    const rugosite = p.rugosite + (p.rugositeBord - p.rugosite) * masque;
    let lx = composante(lumiere, 0), ly = composante(lumiere, 1), lz = composante(lumiere, 2);
    q = Math.hypot(lx, ly, lz);
    if (q > 1e-12 && Number.isFinite(q)) { lx /= q; ly /= q; lz /= q; }
    else { lx = 0; ly = 0; lz = 0; }
    let vx = composante(vue, 0), vy = composante(vue, 1), vz = composante(vue, 2);
    q = Math.hypot(vx, vy, vz);
    if (q > 1e-12 && Number.isFinite(q)) { vx /= q; vy /= q; vz /= q; }
    else { vx = 0; vy = 0; vz = 0; }
    const nl = borne(nx * lx + ny * ly + nz * lz, -1, 1);
    const nv = borne(nx * vx + ny * vy + nz * vz, -1, 1);
    let speculaire = 0, diffus = 0;
    if (d >= 0 && nl > 0 && nv > 0) {
      const hx = lx + vx, hy = ly + vy, hz = lz + vz;
      const h = Math.hypot(hx, hy, hz);
      if (h > 1e-12) {
        const nh = borne((nx * hx + ny * hy + nz * hz) / h, 0, 1);
        const vh = borne((vx * hx + vy * hy + vz * hz) / h, 0, 1);
        const f0 = p.f0 + (p.f0Bord - p.f0) * masque;
        const f = f0 + (1 - f0) * (1 - vh) ** 5;
        // GGX, Smith corrélé, Fresnel de Schlick. Résultat déjà multiplié par N.L.
        const a2 = rugosite ** 4;
        const div = 1 + nh * nh * (a2 - 1);
        const D = a2 / (Math.PI * div * div);
        const g = nl * Math.sqrt(nv * nv * (1 - a2) + a2)
          + nv * Math.sqrt(nl * nl * (1 - a2) + a2);
        speculaire = D * f * nl / (2 * Math.max(g, 1e-12));
        diffus = (1 - f) * nl / Math.PI;
      }
    }
    sortie[0] = nx; sortie[1] = ny; sortie[2] = nz;
    sortie[3] = nl; sortie[4] = Math.acos(nl);
    sortie[5] = diffus; sortie[6] = speculaire;
    sortie[7] = d >= 0 ? masque : 0; sortie[8] = rugosite;
    sortie[9] = d >= 0 ? 1 : 0;
    return sortie;
  }

  B.poste['tranche-bevel'] = { creer, evaluer, indices };
})(globalThis.BITUME = globalThis.BITUME || {});
