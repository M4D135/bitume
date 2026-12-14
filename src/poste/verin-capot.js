(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, Y = .010;
  const unit = a => a.map(v => v / Math.hypot(...a));
  const add = (a, b) => a.map((v, i) => v + b[i]);
  // Surface de révolution orientée suivant +x ou +z. Les profils peuvent
  // revenir en arrière pour former une cuvette, sans boucher son ouverture.
  // Les normales des flancs sont analytiques, les fonds restent plans.
  function tourner(piece, axe, centre, profil, n) {
    const pos = (s, r, a) => axe === 'x'
      ? [s, Y + r * Math.cos(a), r * Math.sin(a)]
      : [centre + r * Math.cos(a), Y + r * Math.sin(a), s];
    const norm = (v, a) => axe === 'x'
      ? [v[0], v[1] * Math.cos(a), v[1] * Math.sin(a)]
      : [v[1] * Math.cos(a), v[1] * Math.sin(a), v[0]];
    const points = profil.map(([s, r]) => Array.from({ length: n }, (_, i) => pos(s, r, i * TAU / n)));
    const pentes = profil.slice(1).map(([s, r], i) => unit([profil[i][1] - r, s - profil[i][0]]));
    const normales = profil.map((_, i) => {
      const p = i ? pentes[i - 1] : pentes[0], q = i < pentes.length ? pentes[i] : p;
      return Array.from({ length: n }, (_, j) => norm(unit(add(p, q)), j * TAU / n));
    });
    for (let k = 0; k < profil.length - 1; k++) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = points[k][i], b = points[k][j], c = points[k + 1][j], d = points[k + 1][i];
      const na = normales[k][i], nb = normales[k][j], nc = normales[k + 1][j], nd = normales[k + 1][i];
      piece.tri.push([a, b, c, na, nb, nc], [a, c, d, na, nc, nd]);
    }
    const fin = points.length - 1;
    const bas = norm([-1, 0], 0), haut = norm([1, 0], 0);
    for (let i = 1; i < n - 1; i++) {
      piece.tri.push([points[0][0], points[0][i + 1], points[0][i], bas, bas, bas]);
      piece.tri.push([points[fin][0], points[fin][i], points[fin][i + 1], haut, haut, haut]);
    }
  }
  function rotuleLoin(piece, x) {
    const p = [[x - .0085, Y, 0], [x + .0085, Y, 0], [x, Y + .008, 0], [x, Y - .008, 0], [x, Y, -.006], [x, Y, .012]];
    const n = [[-1,0,0],[1,0,0],[0,1,0],[0,-1,0],[0,0,-1],[0,0,1]];
    for (const f of [[0,2,4],[2,1,4],[1,3,4],[3,0,4],[0,5,2],[2,5,1],[1,5,3],[3,5,0]]) {
      piece.tri.push([...f.map(i => p[i]), ...f.map(i => n[i])]);
    }
  }
  function teinte(graine) {
    let h = 2166136261;
    if (typeof graine === 'number' && Number.isFinite(graine)) h = graine >>> 0;
    else if (typeof graine === 'string') for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return .94 + .12 * ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  B.poste['verin-capot'] = {
    placement: { recul: [0, 0], pas: .30, souplesse: 0, rayon: .126, raccord: 0 },
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const loin = o.niveau === 1, t = teinte(o.graine), pieces = [];
      const piece = (nom, mat, couleur) => {
        const p = { nom: 'poste-verin-capot-' + nom, tri: [], mat, couleur, groupe: 'verin-capot' };
        pieces.push(p); return p;
      };
      const corps = piece('corps', 7, [.022*t, .025*t, .028*t]);
      const tige = piece('tige-chromee', 1.25, [.66, .69, .72]);
      const douilles = piece('douilles-rotules', 7.375, [.045, .048, .052]);
      tourner(corps, 'x', 0, loin ? [[-.111,.010],[.038,.010]] : [[-.111,.0072],[-.107,.010],[.036,.010],[.038,.0087]], loin ? 6 : 10);
      tourner(tige, 'x', 0, [[.037,.005],[.112,.005]], loin ? 4 : 10);
      for (const x of [-.1165,.1165]) {
        if (loin) rotuleLoin(douilles, x);
        else tourner(douilles, 'z', x, [[-.006,.0044],[-.0025,.0085],[.003,.0081],[.006,.0058],[.002,.0048]], 8);
      }
      if (!loin) {
        const billes = piece('billes-et-pions', 1.25, [.52,.55,.57]);
        for (const x of [-.1165,.1165]) tourner(billes, 'z', x, [[.0015,.0033],[.0047,.0047],[.0072,.0041],[.0087,.0025],[.012,.0025]], 6);
        const joint = piece('joint-racleur', 7.25, [.012,.014,.016]);
        tourner(joint, 'x', 0, [[.0378,.0066],[.0415,.0066]], 6);
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
