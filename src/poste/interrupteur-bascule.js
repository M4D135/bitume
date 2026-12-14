(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'interrupteur-bascule';
  const clamp = x => Math.max(0, Math.min(1, x));
  const lisse = x => x * x * (3 - 2 * x);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const n = Math.hypot(...a); return a.map(v => v / n); };
  function empreinte(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 46;
    let h = 2166136261;
    for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  // Profil en millimètres ; les coordonnées de sortie sont en mètres.
  // Boucles arrondies dans le plan x/z, dans le sens trigonométrique.
  function contour(y, x, z, r, cx, n, transformer) {
    const p = [];
    for (let q = 0; q < 4; q++) {
      const sx = q === 0 || q === 3 ? 1 : -1;
      const sz = q < 2 ? 1 : -1;
      for (let k = 0; k < n; k++) {
        const a = (q + (n === 1 ? .5 : k / (n - 1))) * Math.PI / 2;
        p.push(transformer([cx + (n === 1 ? sx*x : sx*(x-r)+r*Math.cos(a)), y,
          n === 1 ? sz*z : sz*(z-r)+r*Math.sin(a)]));
      }
    }
    return p;
  }
  // Profil orienté de bas en haut, ou boucle fermée autour d'un logement.
  // Normales pondérées par l'angle, sans biais dû aux diagonales.
  function volume(piece, profil, n, transformer, anneau = false) {
    const m = 4*n, p = profil.flatMap(r => contour(...r, n, transformer));
    const f = [], kmax = profil.length;
    for (let k = 0; k < kmax - (anneau ? 0 : 1); k++) {
      const a = k*m, b = ((k+1)%kmax)*m;
      for (let i = 0; i < m; i++) {
        const j = (i+1)%m;
        f.push([a+i,b+i,b+j], [a+i,b+j,a+j]);
      }
    }
    if (!anneau) for (let i = 1; i < m-1; i++) {
      const t = (kmax-1)*m;
      f.push([0,i,i+1], [t,t+i+1,t+i]);
    }
    const ns = p.map(() => [0,0,0]);
    for (const t of f) {
      const normal = unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for (let j = 0; j < 3; j++) {
        const i = t[j], a = sub(p[t[(j+1)%3]],p[i]), b = sub(p[t[(j+2)%3]],p[i]);
        const w = Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for (let c = 0; c < 3; c++) ns[i][c] += normal[c]*w;
      }
    }
    const normales = ns.map(unit);
    for (const t of f) piece.tri.push([...t.map(i => p[i]), ...t.map(i => normales[i])]);
  }
  B.poste[NOM] = {
    placement: { recul: [0, 0], pas: .024, souplesse: 0, rayon: .0112, raccord: 0 },
    // etat : false/gauche ou true/droite. position (0..1) prime pour
    // interpoler les deux crans ; pression (0..1) enfonce le levier de .28 mm.
    // Une seule bande ambre, sur l'extrémité effectivement abaissée.
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const loin = o.niveau === 1, n = loin ? 1 : 4;
      const pos = Number.isFinite(o.position) ? clamp(o.position) : (o.etat === true || o.etat === 1 ? 1 : 0);
      const pression = Number.isFinite(o.pression) ? lisse(clamp(o.pression)) : 0;
      const a = (.5 - lisse(pos)) * .36, c = Math.cos(a), s = Math.sin(a);
      const fixe = p => p.map(v => v*.001);
      const mobile = ([x,y,z]) => fixe([c*x-s*y, 3.40-.28*pression+s*x+c*y,z]);
      const h = Math.imul(empreinte(o.graine) ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
      const nuance = .95 + .1*h/4294967295;
      const pieces = [];
      const piece = (nom, mat, couleur) => {
        const p = { nom: 'poste-'+NOM+'-'+nom, tri: [], mat, couleur, groupe: NOM };
        pieces.push(p); return p;
      };
      const socle = piece('socle', 7.375, [.017,.019,.022]);
      volume(socle, loin ? [[0,9.7,4.7,.8,0],[1.35,9.7,4.7,.8,0]] :
        [[0,9.5,4.5,.9,0],[.22,9.8,4.8,1,0],[1.35,9.8,4.8,1,0]],n,fixe);
      const cadre = piece('cadre', 17, [.048,.043,.039]);
      volume(cadre, (loin ? [[1.05,10,5,1.25,0],[2.65,10,5,1.25,0],[3.05,9.7,4.7,1.1,0],
        [3.05,8.35,3.8,.85,0],[2.7,8.12,3.57,.72,0],[1.05,8.12,3.57,.72,0]] :
        [[1.05,9.85,4.85,1.15,0],[1.30,10,5,1.25,0],[2.55,10,5,1.25,0],
          [2.91,9.86,4.86,1.16,0],[3.05,9.54,4.54,1.0,0],[3.05,8.41,3.84,.85,0],
          [2.82,8.18,3.63,.74,0],[1.05,8.18,3.63,.74,0]]),n,fixe,true);
      const pivot = piece('pivot', 7.25, [.012,.014,.017]);
      volume(pivot, [[1.25,2.4,2.9,.45,0],[3.3,2.4,2.9,.45,0]],loin?1:3,fixe);
      const levier = piece('levier', 7.375, [.031,.034,.039].map(v=>v*nuance));
      volume(levier, loin ? [[-.68,5.7,3.15,.65,0],[.85,7.65,3.25,.65,0],[1.22,7.25,2.95,.6,0]] :
        [[-.68,5.7,3.12,.65,0],[-.15,7.83,3.36,.9,0],[.75,7.83,3.36,.9,0],
          [1.12,7.63,3.17,.82,0],[1.22,7.27,2.92,.75,0]],n,mobile);
      const actif = pos >= .5 ? 1 : -1;
      for (const cote of [-1,1]) {
        const p = cote === actif ? piece('lisere-actif',16,[.98,.32,.035]) : piece('lisere-veille',7,[.013,.014,.016]);
        const cx = cote*6.68;
        volume(p, loin ? [[1.19,.25,2.48,.18,cx],[1.30,.25,2.48,.18,cx]] :
          [[1.19,.28,2.53,.21,cx],[1.25,.28,2.53,.21,cx],[1.31,.23,2.48,.18,cx]],loin?1:3,mobile);
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
