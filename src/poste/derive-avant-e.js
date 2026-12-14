(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'derive-avant-e';
  const TAU = 2 * Math.PI;
  const unit = a => { const h = Math.hypot(...a); return a.map(x => x / h); };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  function alea(graine) {
    let s = 46;
    if (typeof graine === 'number' && Number.isFinite(graine)) s = graine >>> 0;
    if (typeof graine === 'string') {
      s = 2166136261;
      for (let i = 0; i < graine.length; i++) s = Math.imul(s ^ graine.charCodeAt(i), 16777619) >>> 0;
    }
    return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ s >>> 15, s | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  // Profil CCW vu de l'extérieur (+z), arrière à gauche, nez à droite.
  const PROFIL = [[-.26, 0], [.26, 0], [.26, .068], [-.194, .32], [-.26, .32]];
  function contour(loin) {
    if (loin) return PROFIL.map(p => p.slice());
    const p = PROFIL.flatMap((b, i, a) => {
      const v = a[(i + a.length - 1) % a.length], w = a[(i + 1) % a.length];
      const r = i === 3 ? .006 : .004;
      const u = mix(b, v, r / Math.hypot(v[0] - b[0], v[1] - b[1]));
      const t = mix(b, w, r / Math.hypot(w[0] - b[0], w[1] - b[1]));
      return [u, mix(mix(u, b, .5), mix(b, t, .5), .5), t];
    });
    return p;
  }
  // Normale de bissectrice et décalage d'un contour convexe, en mètres.
  function inset(p, d) {
    return p.map((a, i) => {
      const b = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length];
      const u = unit([a[1] - b[1], b[0] - a[0]]), v = unit([c[1] - a[1], a[0] - c[0]]);
      const n = unit([u[0] + v[0], u[1] + v[1]]), k = d / (n[0] * u[0] + n[1] * u[1]);
      return [a[0] - k * n[0], a[1] - k * n[1]];
    });
  }
  // Chaque anneau décrit une section fermée. Les normales de face restent
  // planes, tandis que le chanfrein et les bords ont des normales lissées.
  function volume(piece, sections) {
    const n = sections[0].p.length;
    const rings = sections.map(({ p, z, nz }) => {
      const xyz = p.map(v => [v[0], v[1], z]);
      const normals = p.map((a, i) => {
        const b = p[(i + n - 1) % n], c = p[(i + 1) % n];
        const u = unit([a[1] - b[1], b[0] - a[0]]), v = unit([c[1] - a[1], a[0] - c[0]]);
        const xy = unit([u[0] + v[0], u[1] + v[1]]), t = Math.sqrt(1 - nz * nz);
        return [xy[0] * t, xy[1] * t, nz];
      });
      return { xyz, normals };
    });
    const tri = (a, b, c, na, nb, nc) => piece.tri.push([a, b, c, na, nb, nc]);
    for (let k = 0; k < rings.length - 1; k++) {
      const a = rings[k], b = rings[k + 1];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        tri(a.xyz[i], a.xyz[j], b.xyz[j], a.normals[i], a.normals[j], b.normals[j]);
        tri(a.xyz[i], b.xyz[j], b.xyz[i], a.normals[i], b.normals[j], b.normals[i]);
      }
    }
    for (const k of [0, rings.length - 1]) {
      const p = rings[k].xyz, normal = [0, 0, k ? 1 : -1];
      const c = [p.reduce((s, a) => s + a[0], 0) / n, p.reduce((s, a) => s + a[1], 0) / n, p[0][2]];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        tri(c, p[k ? i : j], p[k ? j : i], normal, normal, normal);
      }
    }
  }
  function biseau(piece, p, bas, haut, rayon) {
    const q = inset(p, rayon), milieu = Math.min(rayon, (haut - bas) * .35);
    volume(piece, [{ p: q, z: bas, nz: -.92 }, { p, z: bas + milieu, nz: -.12 },
      { p, z: haut - milieu, nz: .12 }, { p: q, z: haut, nz: .92 }]);
  }
  function cylindre(piece, x, y, r, a, n, bas, haut, bord) {
    const p = Array.from({ length: n }, (_, i) => [x + r * Math.cos(a + TAU * i / n), y + r * Math.sin(a + TAU * i / n)]);
    if (bord) biseau(piece, p, bas, haut, bord);
    else volume(piece, [{ p, z: bas, nz: 0 }, { p, z: haut, nz: 0 }]);
  }
  function eclat(piece, x, y, l, w, a, z, r, grain) {
    const c = Math.cos(a), s = Math.sin(a);
    const p = (grain ? [[-1, -.55], [1, -.27], [.2, 1]] : [[-1, -.28], [.25, -1], [1, .2], [-.35, 1]]).map(([u, v]) => {
      const k = .76 + .24 * r(); u *= l * k; v *= w * k;
      return [x + c * u - s * v, y + s * u + c * v];
    });
    const bas = z < 0 ? z - .00005 : z - .00002;
    volume(piece, [{ p, z: bas, nz: 0 }, { p, z: bas + .00007, nz: 0 }]);
  }
  B.poste[NOM] = {
    placement: { recul: [0, 0], pas: .52, souplesse: 0, rayon: .265, raccord: 0 },
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const loin = o.niveau === 1, r = alea(o.graine), pieces = [];
      const piece = (nom, mat, couleur) => {
        const p = { nom: 'poste-' + NOM + '-' + nom, tri: [], mat, couleur, groupe: NOM };
        pieces.push(p); return p;
      };
      const laque = piece('ivoire', 16, [.72, .62, .50]);
      biseau(laque, contour(loin), -.006, .006, .0019);
      const rondelle = loin ? null : piece('rondelles', 1.125, [.27, .25, .22]);
      const vis = piece('vis', 1.125, [.40, .37, .31]);
      for (const [x, y] of [[-.166, .076], [.128, .039]]) {
        const a = r() * TAU;
        if (rondelle) cylindre(rondelle, x, y, .0084, 0, 10, .0057, .0076, .00055);
        cylindre(vis, x, y, loin ? .0073 : .0058, a, 6, loin ? .0058 : .0074, .0105, loin ? 0 : .00065);
        cylindre(vis, x, y, .0054, a, loin ? 5 : 8, -.0072, -.0058, 0);
      }
      if (!loin) {
        const appret = piece('appret-use', 17, [.38, .30, .21]);
        const poussiere = piece('poussiere', 18.125, [.22, .155, .10]);
        for (const signe of [-1, 1]) {
          for (let i = 0; i < 4; i++) {
            const x = -.218 + .434 * (i + .16 + .65 * r()) / 4;
            eclat(appret, x, .0037 + .0013 * r(), .004 + .004 * r(), .0007 + .00065 * r(), .16 * (r() - .5), signe * .006, r);
          }
          for (let i = 0; i < 2; i++) {
            const x = .02 + .20 * (i + .2 + .6 * r()) / 2;
            const y = .068 + (.26 - x) * .252 / .454 - .004;
            eclat(appret, x, y, .004 + .003 * r(), .0007 + .00045 * r(), -.507, signe * .006, r);
          }
          for (let i = 0; i < 10; i++) {
            const x = -.226 + .444 * (i + .14 + .72 * r()) / 10, limite = x < -.194 ? .32 : .068 + (.26 - x) * .252 / .454;
            const y = .012 + (limite - .032) * r() * r();
            eclat(poussiere, x, y, .0013 + .0023 * r(), .00065 + .0012 * r(), r() * TAU, signe * .006, r, true);
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
