(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Cadran de patinage : face +x, haut +y, droite +z. Métrologie en mètres.
  const LIMITE = Math.PI / 4, R = .025, INTERIEUR = .014;
  const CY = -INTERIEUR * Math.cos(LIMITE);
  const SEUIL = .85;
  const borne = (v, min, max) => Math.max(min, Math.min(max, v));
  const fini = (v, def) => Number.isFinite(v) ? v : def;
  const point = (x, r, a) => [x, CY + r * Math.cos(a), r * Math.sin(a)];
  const normal = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)];
  const rectangle = (x0, x1, r0, r1) => [[x0, r0], [x1, r0], [x1, r1], [x0, r1]];
  function chanfrein(x0, x1, r0, r1, c) {
    return [[x0, r0+c], [x0+c, r0], [x1-c, r0], [x1, r0+c],
      [x1, r1-c], [x1-c, r1], [x0+c, r1], [x0, r1-c]];
  }
  function phase(graine) {
    let h = 2166136261;
    if (typeof graine === 'string') {
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
    } else if (Number.isFinite(graine)) h = Math.imul(graine >>> 0, 0x9e3779b1);
    return (h >>> 0) / 4294967296 * 2 * Math.PI;
  }

  // Profil convexe antihoraire (x,r), balayé autour du centre du cadran.
  // Normales analytiques continues sur chaque bande ; arêtes de chanfrein
  // et bouchons plans restent des plis réels. Volumes fermés vers l'extérieur.
  function arc(piece, profil, debut, fin, n) {
    const m = profil.length, angles = [], p = [];
    for (let i = 0; i <= n; i++) {
      const a = debut + (fin - debut) * i / n;
      angles.push(a);
      p.push(profil.map(([x, r]) => point(x, r, a)));
    }
    for (let j = 0; j < m; j++) {
      const k = (j+1)%m, dx = profil[k][0]-profil[j][0], dr = profil[k][1]-profil[j][1];
      const l = Math.hypot(dx, dr), ns = angles.map(a => normal(dr/l, -dx/l, a));
      for (let i = 0; i < n; i++) {
        const a = p[i][j], b = p[i][k], c = p[i+1][k], d = p[i+1][j];
        piece.tri.push([a,b,c,ns[i],ns[i],ns[i+1]], [a,c,d,ns[i],ns[i+1],ns[i+1]]);
      }
    }
    const na = [0, Math.sin(debut), -Math.cos(debut)], nb = [0, -Math.sin(fin), Math.cos(fin)];
    for (let j = 1; j < m-1; j++) {
      piece.tri.push([p[0][0],p[0][j+1],p[0][j],na,na,na], [p[n][0],p[n][j],p[n][j+1],nb,nb,nb]);
    }
  }

  // Entrée signée normalisée [-1,1] (les dépassements restent détectés),
  // temps en secondes fourni par l'appelant. Oscillation amortie au repos.
  // Flash de 5 Hz au-delà de 85 %, sans horloge interne ni état partagé.
  function etat(options) {
    const o = options && typeof options === 'object' ? options : {};
    const s = fini(o.patinage, 0), t = borne(fini(o.temps, 0), 0, 1e9);
    const q = borne(s, -1, 1), a = Math.abs(q);
    const oscillation = .065 * a * (1-a) * 4 * Math.sin(2*Math.PI*3*(t%1)+phase(o.graine));
    const angle = borne(q + oscillation, -1, 1) * (LIMITE-.085);
    const pic = Math.abs(s) > SEUIL ? (s < 0 ? -1 : 1) : 0;
    const flash = pic !== 0 && (t*5%1) < .5;
    return { angle, pic, flash };
  }
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const loin = o.niveau === 1, n = loin ? 8 : 32, e = etat(o), pieces = [];
    const piece = (nom, mat, couleur) => {
      const p = { nom: 'poste-slip-meter-' + nom, tri: [], mat, couleur, groupe: 'slip-meter' };
      pieces.push(p); return p;
    };
    const anneau = (nom, mat, col, profil, a = -LIMITE, b = LIMITE, segments = n) => {
      const p = piece(nom, mat, col); arc(p, profil, a, b, segments); return p;
    };
    const coque = loin ? rectangle(-.0038,.0028,INTERIEUR,R) : chanfrein(-.0038,.0028,INTERIEUR,R,.00055);
    anneau('coque', 1.125, [.078,.057,.039], coque);
    anneau('cadran', 7.375, [.021,.018,.015], rectangle(.0027,.0034,.0151,.0237));
    if (!loin) {
      anneau('gorge', 7, [.008,.007,.006], rectangle(.00335,.00357,.0159,.02145), -LIMITE+.035,LIMITE-.035);
      anneau('liseret', 1.25, [.32,.167,.046], rectangle(.00278,.00306,.01467,.01505));
      anneau('liseret-exterieur', 1.25, [.46,.208,.052], rectangle(.00277,.00308,.0239,.02425));
    }
    const traits = piece('graduations', 17, [.33,.27,.19]);
    const divisions = loin ? 2 : 8;
    for (let i = 0; i <= divisions; i++) {
      const a = (i/divisions*2-1)*(LIMITE-.11), long = i%2 === 0;
      arc(traits, rectangle(.00335,.00372,long?.02175:.02232,.02327), a-.013,a+.013,1);
    }
    const demi = .052, a = e.angle;
    const barre = loin ? rectangle(.00352,.0043,.01605,.0212) : chanfrein(.00352,.0043,.01605,.0212,.00018);
    anneau('barre-ambre', 16, [.94,.35,.035], barre, a-demi,a+demi,loin?1:2);
    anneau('reflet-barre', 17, [1,.62,.16], rectangle(.00429,.00448,.0167,.02055), a-.018,a+.018,1);
    for (const cote of [-1,1]) {
      const active = e.pic === cote && e.flash;
      const angle = cote*(LIMITE-.047);
      anneau(cote < 0 ? 'pic-gauche' : 'pic-droite', 16,
        active ? [1,.021,.009] : [.16,.012,.008], rectangle(.00335,.004,.0217,.02345),angle-.032,angle+.032,1);
    }
    return pieces;
  }
  B.poste['slip-meter'] = {
    placement: { recul: [0,0], pas: .05, souplesse: 0, rayon: R, raccord: 0 },
    creer, etat
  };
})(globalThis.BITUME = globalThis.BITUME || {});
