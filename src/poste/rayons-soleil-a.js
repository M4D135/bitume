(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Accueil 01 (1672 x 941) : trouée à droite, trois rais dominants et
  // onze voiles plus fins. Repère monde du décor FerroView, mètres, y haut.
  const OEIL = [5.50711, .72017, 2.07289];
  const AZ = -1.30062185, SITE = -.00326737;
  const F = [Math.sin(AZ) * Math.cos(SITE), Math.sin(SITE), -Math.cos(AZ) * Math.cos(SITE)];
  const R = [Math.cos(AZ), 0, Math.sin(AZ)];
  const U = [-Math.sin(AZ) * Math.sin(SITE), Math.cos(SITE), Math.cos(AZ) * Math.sin(SITE)];
  const FOCALE = 470.5 / Math.tan(35 * Math.PI / 360);
  const SOLEIL = [-.75, .22, -.65];
  // x, y (pixels de la trouée), profondeur, fraction parcourue en profondeur,
  // largeur transversale totale (m), opacité de crête (linéaire, avant phase).
  const PROFILS = [
    [1476,175,60,.77,.72,.098], [1432,178,53,.73,.76,.089],
    [1501,145,72,.82,.65,.099], [1420,194,71,.66,.89,.052],
    [1480,190,77,.70,1.20,.043], [1397,190,67,.64,.42,.028],
    [1504,173,60,.76,.51,.042], [1531,143,80,.79,.78,.026],
    [1375,207,80,.61,1.05,.026], [1455,205,83,.68,1.65,.035],
    [1499,220,89,.65,1.40,.027], [1403,240,92,.53,1.60,.022],
    [1515,260,93,.50,1.90,.016], [1340,246,97,.52,1.85,.016]
  ];
  // Ancrages dans les houppiers, calculés une seule fois ; aucun panneau
  // collé à l'écran. La caméra peut tourner ou se déplacer sans les entraîner.
  const ANCRAGES = PROFILS.map(p => {
    const h = (p[0] - 836) / FOCALE, v = (470.5 - p[1]) / FOCALE;
    return [OEIL[0] + p[2] * (F[0] + h * R[0] + v * U[0]),
      OEIL[1] + p[2] * (F[1] + h * R[1] + v * U[1]),
      OEIL[2] + p[2] * (F[2] + h * R[2] + v * U[2]), p[2] * p[3] / .884];
  });
  const TAU = 2 * Math.PI, VIDE = Object.freeze({});
  const borne = (v, a, b) => Math.min(b, Math.max(a, v));
  function doux(a, b, x) {
    const t = borne((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function bruit(g, i, canal) {
    let h = g ^ Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(canal + 1, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function composante(v, i, cle) {
    if (!v || typeof v !== 'object') return NaN;
    const n = v[i] ?? v[cle];
    return Number.isFinite(n) ? n : NaN;
  }
  function coord(v, i, cle) {
    const n = composante(v, i, cle);
    return Number.isFinite(n) ? borne(n, -1e8, 1e8) : OEIL[i];
  }

  // Une instance par vue. Le tableau et ses vecteurs sont empruntés jusqu'au
  // prochain appel de cette instance. Valeurs déterministes, sans état temporel
  // caché ; ne pas conserver/modifier le tampon si l'on veut un instantané.
  function creer() {
    const nappes = PROFILS.map(() => ({ position: [0, 0, 0], direction: [0, -1, 0],
      longueur: 0, largeur: 0, opacite: 0 }));
    function calculer(options) {
      const o = options && typeof options === 'object' ? options : VIDE;
      const s = o.soleil?.direction ?? o.soleil?.sunDirection ?? o.soleil;
      let sx = composante(s, 0, 'x'), sy = composante(s, 1, 'y'), sz = composante(s, 2, 'z');
      let m = Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz));
      if (!(m > 0) || !Number.isFinite(m)) {
        sx = SOLEIL[0]; sy = SOLEIL[1]; sz = SOLEIL[2]; m = .75;
      }
      sx /= m; sy /= m; sz /= m;
      const n = Math.hypot(sx, sy, sz);
      sx /= n; sy /= n; sz /= n;
      const c = o.camera?.position ?? o.camera?.pos ?? o.camera;
      const cx = coord(c, 0, 'x'), cy = coord(c, 1, 'y'), cz = coord(c, 2, 'z');
      const g = graineEntiere(o.graine);
      const t = Number.isFinite(o.temps) ? (o.temps % 240) * TAU / 240 : 0;
      const jour = doux(.008, .085, sy) * (1 - doux(.38, .85, sy));
      for (let i = 0; i < 14; i++) {
        const p = PROFILS[i], a = ANCRAGES[i], r = nappes[i];
        const phase = bruit(g, i, 4) * TAU;
        // Trouées irrégulières, fixes pour une graine. Le vent n'entraîne que
        // la transmission lumineuse, jamais une translation de toute la nappe.
        const dx = (bruit(g, i, 0) - .5) * 1.15;
        const dz = (bruit(g, i, 1) - .5) * 1.15;
        const y = a[1] + (bruit(g, i, 2) - .5) * .44;
        const x = a[0] + dx, z = a[2] + dz;
        const largeur = p[4] * (.89 + .22 * bruit(g, i, 3));
        const longueur = Math.min(a[3], (y - .22) / Math.max(.001, sy));
        r.position[0] = x; r.position[1] = y; r.position[2] = z;
        r.direction[0] = -sx; r.direction[1] = -sy; r.direction[2] = -sz;
        r.longueur = longueur; r.largeur = largeur;
        const vx = cx - (x - sx * longueur * .5), vy = cy - (y - sy * longueur * .5);
        const vz = cz - (z - sz * longueur * .5), d = Math.hypot(vx, vy, vz);
        const cos = borne((-sx * vx - sy * vy - sz * vz) / Math.max(d, .001), -1, 1);
        // Diffusion avant ; voiles plus discrets vus de côté, disparition
        // douce hors du décor. Deux variations lentes évitent tout battement.
        const diffusion = .24 + .76 * doux(-.15, .95, cos);
        const distance = doux(1, 8, d) * (1 - doux(95, 175, d));
        const souffle = 1 + .095 * Math.sin(t * (6 + i % 5) + phase)
          + .045 * Math.sin(t * (13 + i % 3) + phase * 1.73);
        r.opacite = borne(p[5] * (.87 + .26 * bruit(g, i, 5)) * jour * diffusion * distance * souffle, 0, .18);
      }
      return nappes;
    }
    return { calculer };
  }
  B.poste['rayons-soleil-a'] = { creer, calculer: creer().calculer };
})(globalThis.BITUME = globalThis.BITUME || {});
