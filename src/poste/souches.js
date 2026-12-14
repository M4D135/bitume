/* Bois mort de sous-bois, entièrement géométrique ; couleurs en espace linéaire.
 * Repère en mètres : x avant, y haut, z droite, point le plus bas à y = 0.
 * type 0 : souche cassée et empattement racinaire (~0,8 m de haut).
 * type 1 : tronc couché moussu (~2,7 m), type 2 : branche fourchue (~2 m).
 * type 3 : vieille souche creuse (~0,8 m), paroi intérieure et fond réels.
 * niveau 0 : proche, <= 2600 triangles ; niveau 1 : loin, <= 320 triangles.
 * Les détails sont échantillonnés sur la même forme à graine fixe aux deux niveaux.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = Math.PI * 2;
  const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const fois = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unite = a => fois(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const entier = (v, def, a, b) => Number.isFinite(v) ? borne(Math.floor(v), a, b) : def;

  B.poste['souches'] = { creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const type = entier(o.type, 0, 0, 3), niveau = entier(o.niveau, 0, 0, 1);
    const graine = (Number.isFinite(o.graine) ? Math.floor(o.graine) : 1) >>> 0;
    const loin = niveau === 1;
    // Tirages adressés : aucun état partagé, ni décalage des formes entre niveaux.
    function hasard(i) {
      let a = (graine ^ Math.imul(i + 1, 0x9e3779b9)) >>> 0;
      a = Math.imul(a ^ (a >>> 16), 0x21f0aaad);
      a = Math.imul(a ^ (a >>> 15), 0x735a2d97);
      return ((a ^ (a >>> 15)) >>> 0) / 4294967296;
    }
    const phase = hasard(1) * TAU, hauteur = .94 + .12 * hasard(2);
    const palette = [
      ['ecorce-ombre', 18.125, [.043, .031, .022]],
      ['ecorce', 18.125, [.058, .042, .030]],
      ['ecorce-relief', 18.125, [.073, .053, .037]],
      ['bois', 18.125, [.290, .190, .103]],
      ['cerne', 18.125, [.228, .144, .071]],
      ['bois-frais', 18.125, [.390, .272, .155]],
      ['creux', 7, [.022, .014, .009]],
      ['mousse-ombre', 27, [.029, .042, .009]],
      ['mousse', 27, [.043, .060, .013]],
      ['mousse-claire', 27, [.058, .077, .018]]
    ];
    const pieces = palette.map(([nom, mat, couleur]) => ({
      nom: 'poste-souches-t' + type + '-g' + graine + '-n' + niveau + '-' + nom,
      tri: [], mat, couleur: couleur.slice(), groupe: 'souches'
    }));

    // Le lissage traverse les changements de teinte, mais conserve les cassures.
    // Une face garde le sens extérieur donné par la surface qui l'a produite.
    function maillage(sommets, faces) {
      const voisins = sommets.map(() => []);
      const donnees = faces.map(f => {
        const n = croix(moins(sommets[f[1]], sommets[f[0]]), moins(sommets[f[2]], sommets[f[0]]));
        return { n, u: unite(n) };
      });
      faces.forEach((f, i) => { for (let k = 0; k < 3; k++) voisins[f[k]].push(i); });
      faces.forEach((f, i) => {
        const ns = f.slice(0, 3).map(v => {
          let n = [0, 0, 0];
          for (const j of voisins[v]) if (dot(donnees[i].u, donnees[j].u) > .42) n = plus(n, donnees[j].n);
          return unite(n);
        });
        pieces[f[3]].tri.push([sommets[f[0]], sommets[f[1]], sommets[f[2]], ...ns]);
      });
    }
    function face(v, f, a, b, c, mat, dehors) {
      if (dot(croix(moins(v[b], v[a]), moins(v[c], v[a])), dehors) < 0) f.push([a, c, b, mat]);
      else f.push([a, b, c, mat]);
    }

    function tube(id, centre, rayon, n, pas, opt) {
      opt = opt || {};
      function cadre(t) {
        const d = unite(moins(centre(Math.min(1, t + .001)), centre(Math.max(0, t - .001))));
        const aide = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
        const u = unite(moins(aide, fois(d, dot(aide, d))));
        return { c: centre(t), d, u, v: croix(d, u) };
      }
      function radial(t, a) {
        const c = cadre(t);
        return plus(fois(c.u, Math.cos(a)), fois(c.v, Math.sin(a)));
      }
      function eclat(a, fin) {
        const p = phase + id * .73;
        return (fin ? opt.casseFin || 0 : opt.casseDebut || 0) *
          (.27 * Math.sin(3 * a + p) + .57 * Math.pow(.5 + .5 * Math.sin(2 * a + p), 7) + .16 * Math.sin(9 * a - p));
      }
      function r(t, a) {
        const brut = rayon(t, a);
        const macro = 1 + .058 * Math.sin(5 * a + phase) + .025 * Math.sin(9 * a - 3 * t + id);
        const sillons = Math.pow(.5 + .5 * Math.sin(11 * a + .8 * Math.sin(7 * t + phase) + id), 4);
        return brut * (macro + .065 * sillons);
      }
      function point(t, a) {
        const c = cadre(t);
        const bout = eclat(a, true) * Math.pow(t, 9) - eclat(a, false) * Math.pow(1 - t, 9);
        return plus(plus(c.c, fois(radial(t, a), r(t, a))), fois(c.d, bout));
      }
      const v = [], f = [];
      for (let j = 0; j <= pas; j++) for (let i = 0; i < n; i++) v.push(point(j / pas, i * TAU / n));
      for (let j = 0; j < pas; j++) for (let i = 0; i < n; i++) {
        const a = i * TAU / n, t = (j + .5) / pas;
        const grain = Math.sin(7 * a + phase + .6 * t) + .25 * Math.sin(9 * t + 3 * a + id);
        const mat = grain < -.8 ? 0 : grain > .7 ? 2 : 1;
        const p = j * n + i, q = j * n + (i + 1) % n, s = p + n, u = q + n;
        const dehors = radial(t, a + Math.PI / n);
        face(v, f, p, q, s, mat, dehors); face(v, f, q, u, s, mat, dehors);
      }
      maillage(v, f);
      const objet = { id, n, point, radial, cadre, r };
      if (opt.sol) disque(objet, 0, true); else coupe(objet, 0, false);
      if (opt.creux) cavite(objet); else coupe(objet, 1, !!opt.simple);
      return objet;
    }

    function disque(tube, t, sol) {
      const c = tube.cadre(t), n = tube.n, v = [c.c], f = [], sens = fois(c.d, t ? 1 : -1);
      for (let i = 0; i < n; i++) v.push(tube.point(t, TAU * i / n));
      for (let i = 0; i < n; i++) face(v, f, 0, i + 1, (i + 1) % n + 1, sol ? 6 : 3, sens);
      maillage(v, f);
    }
    function coupe(tube, t, simple) {
      const n = tube.n, c = tube.cadre(t), sens = fois(c.d, t ? 1 : -1);
      const anneaux = loin || simple ? [.82, 1] : [.27, .30, .60, .63, .91, 1];
      const v = [plus(c.c, fois(sens, -.008))], f = [];
      for (let j = 0; j < anneaux.length; j++) {
        const r = anneaux[j];
        for (let i = 0; i < n; i++) {
          const bord = tube.point(t, i * TAU / n), d = moins(bord, c.c);
          // Cernes de croissance légèrement creusés, fibres arrachées au bord.
          const decal = (j === 1 || j === 3 ? -.003 : .001) * (1 - r);
          const axial = dot(d, c.d), radial = moins(d, fois(c.d, axial));
          v.push(r === 1 ? bord : plus(plus(c.c, fois(radial, r)),
            plus(fois(c.d, axial * Math.pow(r, 4)), fois(sens, decal))));
        }
      }
      // Fentes radiales en V, larges de quelques millimètres : la surface est
      // réellement creusée. Le dernier anneau rejoint le bord sans arête libre.
      const fentes = new Map();
      if (!loin && !simple) for (let k = 0; k < (tube.id === 1 ? 2 : 1); k++) {
        const secteur = (Math.floor(hasard(tube.id * 47 + t * 31 + 700) * n) + Math.floor(k * n * .43)) % n;
        const colonnes = [], profondeur = .008 * Math.min(1, tube.r(t, secteur * TAU / n) / .20);
        for (let j = 0; j < anneaux.length - 1; j++) {
          const a = 1 + j * n + secteur, b = 1 + j * n + (secteur + 1) % n;
          const inter = u => plus(fois(v[a], 1 - u), fois(v[b], u));
          const p = v.length;
          v.push(inter(.45), plus(inter(.50), fois(sens, -profondeur)), inter(.55));
          colonnes.push([a, p, p + 1, p + 2, b]);
        }
        fentes.set(secteur, colonnes);
      }
      for (let i = 0; i < n; i++) {
        const fente = fentes.get(i);
        if (fente) for (let k = 0; k < 4; k++) face(v, f, 0, fente[0][k], fente[0][k + 1], k === 1 || k === 2 ? 6 : 3, sens);
        else face(v, f, 0, i + 1, (i + 1) % n + 1, 3, sens);
      }
      for (let j = 1; j < anneaux.length; j++) for (let i = 0; i < n; i++) {
        const a = 1 + (j - 1) * n + i, b = 1 + (j - 1) * n + (i + 1) % n;
        const mat = !loin && !simple && (j === 1 || j === 3) ? 4 : j === anneaux.length - 1 ? 5 : 3;
        const fente = fentes.get(i);
        if (fente) {
          const bas = fente[j - 1];
          if (j === anneaux.length - 1) {
            for (let k = 0; k < 4; k++) face(v, f, a + n, bas[k], bas[k + 1], k === 1 || k === 2 ? 6 : mat, sens);
            face(v, f, a + n, b, b + n, mat, sens);
          } else {
            const haut = fente[j];
            for (let k = 0; k < 4; k++) {
              const m = k === 1 || k === 2 ? 6 : mat;
              face(v, f, bas[k], bas[k + 1], haut[k], m, sens);
              face(v, f, bas[k + 1], haut[k + 1], haut[k], m, sens);
            }
          }
        } else {
          face(v, f, a, b, a + n, mat, sens); face(v, f, b, b + n, a + n, mat, sens);
        }
      }
      maillage(v, f);
    }
    function cavite(tube) {
      const n = tube.n, c = tube.cadre(1), v = [], f = [];
      for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) {
        const a = i * TAU / n, bord = tube.point(1, a);
        if (j === 0) v.push(bord);
        else if (j === 1) v.push(plus(c.c, fois(moins(bord, c.c), .68 + .065 * Math.sin(3 * a + phase))));
        else v.push(plus(tube.cadre(.25).c, fois(tube.radial(.25, a), tube.r(.25, a) * .46)));
      }
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n;
        const mat = Math.sin(i * TAU / n * 3 + phase) > .84 ? 5 : 4;
        face(v, f, i, k, i + n, mat, c.d); face(v, f, k, k + n, i + n, mat, c.d);
      }
      maillage(v, f);
      const dedans = [], paroi = [];
      for (let i = n; i < n * 3; i++) dedans.push(v[i]);
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n, sens = fois(tube.radial(.7, (i + .5) * TAU / n), -1);
        face(dedans, paroi, i, k, i + n, 6, sens); face(dedans, paroi, k, k + n, i + n, 0, sens);
      }
      dedans.push(tube.cadre(.20).c);
      for (let i = 0; i < n; i++) face(dedans, paroi, 2 * n, n + i, n + (i + 1) % n, 6, c.d);
      maillage(dedans, paroi);
    }

    // Une plaque épouse la surface porteuse : mousse basse, ni sphères ni panneaux.
    function plaque(tube, t, a, dt, da, hauteurPlaque, id, mousse) {
      const n = loin ? 4 : mousse ? 8 : 6, c = tube.point(t, a), normale = tube.radial(t, a);
      const v = [plus(c, fois(normale, hauteurPlaque))], f = [];
      for (let i = 0; i < n; i++) {
        const phi = i * TAU / n, irr = .55 + .45 * hasard(id + i);
        const tt = borne(t + Math.cos(phi) * dt * irr, .015, .96);
        const aa = a + Math.sin(phi) * da * irr;
        v.push(plus(tube.point(tt, aa), fois(tube.radial(tt, aa), .0015)));
      }
      v.push(c);
      const mat = mousse ? 7 + Math.floor(hasard(id + 12) * 3) : id % 4 === 0 ? 0 : 2;
      for (let i = 0; i < n; i++) {
        const a = i + 1, b = 1 + (i + 1) % n;
        if (mousse && !loin && (i === id % n || i === (id + 3) % n)) {
          const q = v.length;
          // Deux petites bosses font partie de la plaque, avec des arêtes communes.
          v.push(plus(fois(plus(plus(v[0], v[a]), v[b]), 1 / 3), fois(normale, .002 + .003 * hasard(id + i + 90))));
          face(v, f, 0, a, q, mat, normale); face(v, f, a, b, q, mat, normale); face(v, f, b, 0, q, mat, normale);
        } else face(v, f, 0, a, b, mat, normale);
      }
      maillage(v, f);
      const dessous = [];
      for (let i = 0; i < n; i++) face(v, dessous, n + 1, 1 + (i + 1) % n, 1 + i, mousse ? 7 : 0, fois(normale, -1));
      maillage(v, dessous);
    }
    function details(tube, nombreMousse, nombreEcorce, vertical) {
      for (let i = 0; i < nombreMousse; i++) {
        const id = tube.id * 311 + i * 19 + 40;
        const t = vertical ? .10 + .52 * hasard(id) : .15 + .7 * hasard(id);
        const a = vertical ? phase + .6 + hasard(id + 1) * 2.4 : (hasard(id + 1) - .5) * 1.65;
        plaque(tube, t, a, .045 + .065 * hasard(id + 4), .22 + hasard(id + 2) * .22,
          .005 + .005 * hasard(id + 3), id + 20, true);
      }
      if (!loin) for (let i = 0; i < nombreEcorce; i++) {
        const id = tube.id * 641 + i * 23 + 1000;
        plaque(tube, .18 + .62 * hasard(id), hasard(id + 1) * TAU,
          (vertical ? .075 : .040) + .060 * hasard(id + 2), .023 + .025 * hasard(id + 3),
          .009 + .006 * hasard(id + 4), id + 40, false);
      }
    }
    function racine(t, a, rayon) {
      return rayon + .23 * Math.pow(1 - t, 4) *
        (.23 + .77 * Math.pow(.5 + .5 * Math.cos(5 * a + phase), 4));
    }

    if (type === 0) {
      const s = tube(1, t => [.025 * t * t, .70 * hauteur * t, .018 * Math.sin(t * Math.PI)],
        (t, a) => racine(t, a, .31 - .025 * t), loin ? 24 : 42, loin ? 3 : 8,
        { sol: true, casseFin: .13 });
      details(s, loin ? 6 : 25, 40, true);
    } else if (type === 1) {
      const c = t => [(t - .5) * 2.60, .27 + .050 * Math.sin(t * Math.PI), .090 * Math.sin(t * 3 + phase)];
      const s = tube(2, c, t => .255 - .065 * t, loin ? 10 : 36, loin ? 4 : 9,
        { casseDebut: .045, casseFin: .10 });
      const origine = c(.62);
      tube(3, t => plus(origine, [.14 * t, .12 + .23 * t, -.12 * t]),
        t => .080 - .038 * t, loin ? 6 : 10, loin ? 2 : 3, { simple: true, casseFin: .045 });
      details(s, loin ? 6 : 25, 30, false);
    } else if (type === 2) {
      const c = t => [-1 + 2 * t, .14 + .045 * Math.sin(t * Math.PI), .06 * Math.sin(3 * t + phase)];
      const s = tube(4, c, t => .116 - .076 * t, loin ? 8 : 20, loin ? 5 : 10,
        { simple: true, casseDebut: .045, casseFin: .055 });
      const a = c(.48), b = c(.72);
      tube(5, t => plus(a, [.86 * t - .18 * t * t, .10 * Math.sin(t * Math.PI), .12 * t + .64 * t * t]),
        t => .069 - .045 * t, loin ? 6 : 14, loin ? 3 : 6, { simple: true, casseFin: .045 });
      tube(6, t => plus(b, [.40 * t - .18 * t * t, .05 * t, -.08 * t - .29 * t * t]),
        t => .047 - .029 * t, loin ? 5 : 10, loin ? 2 : 4, { simple: true, casseFin: .03 });
      details(s, loin ? 3 : 11, 30, false);
    } else {
      const s = tube(7, t => [.027 * t, .63 * hauteur * t, .03 * Math.sin(t * Math.PI)],
        (t, a) => racine(t, a, .35 - .035 * t), loin ? 22 : 42, loin ? 3 : 9,
        { sol: true, casseFin: .20, creux: true });
      details(s, loin ? 7 : 30, 40, true);
    }
    // Ancrage au sol et centre de l'emprise. Les mêmes sommets sont partagés aux coutures.
    const sommets = new Set();
    for (const piece of pieces) for (const t of piece.tri) for (let i = 0; i < 3; i++) sommets.add(t[i]);
    const mini = [Infinity, Infinity, Infinity], maxi = [-Infinity, -Infinity, -Infinity];
    for (const p of sommets) for (let i = 0; i < 3; i++) { mini[i] = Math.min(mini[i], p[i]); maxi[i] = Math.max(maxi[i], p[i]); }
    const dx = (mini[0] + maxi[0]) / 2, dz = (mini[2] + maxi[2]) / 2;
    for (const p of sommets) { p[0] -= dx; p[1] -= mini[1]; p[2] -= dz; }
    return pieces.filter(p => p.tri.length);
  } };
})(globalThis.BITUME = globalThis.BITUME || {});
