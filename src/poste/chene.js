/* Chêne d'automne. Mètres : x avant, y haut, z droite.
 * Bouquets en volume, sans plan orienté vers la caméra.
 * Budgets : 9000 / 1600 / 180 triangles pour les niveaux 0 / 1 / 2.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = Math.PI * 2;
  const plus = (a, b) => a.map((v, i) => v + b[i]);
  const moins = (a, b) => a.map((v, i) => v - b[i]);
  const fois = (a, k) => a.map(v => v * k);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unite = a => fois(a, 1 / (Math.hypot(...a) || 1));
  const melange = (a, b, t) => plus(fois(a, 1 - t), fois(b, t));
  function hasard(graine) {
    let etat = graine >>> 0;
    return function () {
      etat = (etat + 0x6D2B79F5) >>> 0;
      let t = Math.imul(etat ^ (etat >>> 15), 1 | etat);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function repere(axe) {
    const w = unite(axe);
    const u = unite(croix(Math.abs(w[1]) < .92 ? [0, 1, 0] : [1, 0, 0], w));
    return [u, croix(w, u), w];
  }
  B.poste['chene'] = {
    creer(options) {
      const o = options || {};
      const g = Number.isFinite(Number(o.graine)) ? Number(o.graine) >>> 0 : 1;
      const n = Number.isFinite(Number(o.niveau)) ? Math.max(0, Math.min(2, Math.floor(Number(o.niveau)))) : 0;
      const r = hasard(g), tour = r() * TAU, pieces = [];
      function matiere(nom, mat, couleur) {
        const p = { nom: 'poste-chene-' + nom, tri: [], mat, couleur, groupe: 'chene' };
        pieces.push(p); return p;
      }
      // Albédos linéaires : écorce grise chaude, cuivre patiné, olive et or sourd.
      const bois = [matiere('ecorce-creux', 7.375, [.059, .048, .036]),
        matiere('ecorce-grise', 7.375, [.079, .066, .051]),
        matiere('ecorce-cretes', 7.375, [.102, .084, .063])];
      const feuilles = [[.115, .071, .018], [.174, .106, .024], [.091, .065, .018],
        [.219, .129, .027], [.141, .054, .015], [.082, .073, .024]]
        .map((c, i) => matiere('feuillage-' + i, 27, c));

      // Normales partagées à chaque sommet ; les bouchons des tubes ont leur
      // propre anneau pour conserver la cassure du bois sans inverser une face.
      function maillage(v, f, choix) {
        const ns = v.map(() => [0, 0, 0]);
        for (const t of f) {
          const q = croix(moins(v[t[1]], v[t[0]]), moins(v[t[2]], v[t[0]]));
          for (const k of t) ns[k] = plus(ns[k], q);
        }
        const un = ns.map(unite);
        for (let i = 0; i < f.length; i++) {
          const t = f[i], nf = unite(croix(moins(v[t[1]], v[t[0]]), moins(v[t[2]], v[t[0]])));
          const normals = t.map(k => {
            const d = dot(un[k], nf);
            return d > .035 ? un[k] : unite(plus(un[k], fois(nf, .04 - d)));
          });
          choix(i).tri.push([v[t[0]], v[t[1]], v[t[2]], ...normals]);
        }
      }
      function tube(points, rayons, cotes, phase, contraste) {
        const v = [], f = [], longueur = points.length;
        const axes = points.map((p, i) => unite(moins(points[Math.min(i + 1, longueur - 1)], points[Math.max(0, i - 1)])));
        let u = repere(axes[0])[0];
        for (let j = 0; j < longueur; j++) {
          u = unite(moins(u, fois(axes[j], dot(u, axes[j]))));
          const z = croix(axes[j], u);
          for (let k = 0; k < cotes; k++) {
            const a = TAU * k / cotes;
            const sillon = 1 + .10 * Math.sin(a * 5 + phase + j * .23) + .045 * Math.cos(a * 3 - j * .3);
            const radial = fois(plus(fois(u, Math.cos(a)), fois(z, Math.sin(a))), rayons[j] * sillon);
            const p = plus(points[j], radial);
            if (points[j][1] === 0) p[1] = 0;
            v.push(p);
          }
        }
        function face(a, b, c, attendu) {
          if (dot(croix(moins(v[b], v[a]), moins(v[c], v[a])), attendu) < 0) f.push([a, c, b]);
          else f.push([a, b, c]);
        }
        for (let j = 0; j < longueur - 1; j++) for (let k = 0; k < cotes; k++) {
          const a = j * cotes + k, b = j * cotes + (k + 1) % cotes, c = b + cotes, d = a + cotes;
          const centre = melange(points[j], points[j + 1], .5);
          const attendu = moins(fois(plus(plus(v[a], v[b]), plus(v[c], v[d])), .25), centre);
          face(a, b, c, attendu); face(a, c, d, attendu);
        }
        for (const bout of [0, longueur - 1]) {
          const centre = v.length; v.push(points[bout].slice());
          const debut = v.length;
          for (let k = 0; k < cotes; k++) v.push(v[bout * cotes + k].slice());
          for (let k = 0; k < cotes; k++) face(centre, debut + k, debut + (k + 1) % cotes, fois(axes[bout], bout ? 1 : -1));
        }
        maillage(v, f, i => bois[contraste ? (Math.floor(i / 2) % cotes % 5 === 0 ? 0 : Math.floor(i / 2) % 3 === 0 ? 2 : 1) : 1]);
      }
      function bouquet(centre, taille, axe, phase, cotes, teinte) {
        const [u, v, w] = repere(axe), sommets = [], f = [];
        // Lentilles lobées superposées en profondeur, avec des vides entre
        // pousses. Chaque petite masse a sa teinte, sans damier par triangle.
        for (let k = 0; k < cotes; k++) {
          const a = TAU * k / cotes;
          const encoche = cotes === 6 && (k === Math.floor(phase) % 6 || k === (Math.floor(phase) + 2) % 6) ? .56 : 1;
          const bord = (1 + .17 * Math.sin(k * 2.71 + phase) + .09 * Math.cos(k * 4.4 - phase)) * encoche;
          sommets.push(plus(centre, plus(fois(u, Math.cos(a) * taille[0] * bord), plus(
            fois(v, Math.sin(a) * taille[1] * bord), fois(w, Math.sin(a * 3 + phase) * taille[2] * .18)))));
        }
        const bordFin = cotes === 6;
        if (bordFin) for (let k = 0; k < cotes; k++) sommets.push(sommets[k].slice());
        const haut = sommets.length;
        const pli = fois(u, Math.sin(phase) * taille[0] * .10);
        sommets.push(plus(plus(centre, pli), fois(w, taille[2])), plus(moins(centre, pli), fois(w, -taille[2] * .6)));
        for (let k = 0; k < cotes; k++) {
          f.push([haut, k, (k + 1) % cotes]);
          const base = bordFin ? cotes : 0;
          f.push([haut + 1, base + (k + 1) % cotes, base + k]);
        }
        maillage(sommets, f, () => feuilles[teinte % feuilles.length]);
      }
      function limbe(centre, axe, longueur, phase, teinte) {
        const [u, v, w] = repere(axe);
        const a = plus(centre, fois(u, -longueur * .5));
        const b = plus(centre, plus(fois(v, longueur * .27), fois(w, -.025)));
        const c = plus(centre, fois(u, longueur * .5));
        const d = plus(centre, plus(fois(v, -longueur * .27), fois(w, -.025)));
        const vtx = [a, b, c, d, a.slice(), b.slice(), c.slice(), d.slice()];
        maillage(vtx, [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7]], () => feuilles[(teinte + (phase > 3 ? 1 : 0)) % feuilles.length]);
      }
      function brancheCourbe(b) {
        const courbe = [], rs = [], radii = [b.rayon, b.rayon * .84, b.rayon * .60, .09, .025];
        for (let k = 0; k < 8; k++) {
          const j = Math.floor(k / 2), t = (k % 2) * .5;
          const a = b.points[Math.max(0, j - 1)], c = b.points[j], d = b.points[j + 1], e = b.points[Math.min(4, j + 2)];
          courbe.push(c.map((v, q) => .5 * (2 * v + (-a[q] + d[q]) * t +
            (2 * a[q] - 5 * v + 4 * d[q] - e[q]) * t * t + (-a[q] + 3 * v - 3 * d[q] + e[q]) * t * t * t)));
          rs.push(radii[j] * (1 - t) + radii[j + 1] * t);
        }
        courbe.push(b.points[4]); rs.push(.025);
        tube(courbe, rs, 6, b.phase, true);
      }
      const tronc = [[0, 0, 0], [.05, .45, -.04], [.12, 1.5, .04], [-.08, 3.0, .13],
        [.2, 4.8, .03], [.45, 6.4, -.12], [.17, 8.0, -.2], [.58, 9.8, .12],
        [.30, 11.6, .35], [.72, 13.4, .14], [.58, 15.1, .30], [.94, 19.8, .18]];
      const rayons = [.98, .80, .65, .60, .54, .47, .39, .31, .23, .16, .095, .025];
      function surTronc(y) {
        let i = 0;
        while (i < tronc.length - 2 && tronc[i + 1][1] < y) i++;
        return melange(tronc[i], tronc[i + 1], (y - tronc[i][1]) / (tronc[i + 1][1] - tronc[i][1]));
      }
      // Tous les tirages précèdent le choix du niveau : les attaches restent
      // identiques quand la tessellation diminue.
      const branches = [], pousses = [];
      for (let i = 0; i < 12; i++) {
        const a = tour + i * 2.399963 + (r() - .5) * .28;
        const depart = surTronc(4.8 + i * .65);
        const portee = (7.2 - Math.max(0, i - 5) * .50) * (.93 + .14 * r());
        const h = 9.2 + i * .68 + (r() - .5) * .9;
        const fin = [Math.cos(a) * portee, h, Math.sin(a) * portee];
        const tangent = [-Math.sin(a), 0, Math.cos(a)];
        const points = [depart,
          plus(melange(depart, fin, .24), plus(fois(tangent, .58), [0, -.75, 0])),
          plus(melange(depart, fin, .50), plus(fois(tangent, -.40), [0, -.38, 0])),
          plus(melange(depart, fin, .77), plus(fois(tangent, .25), [0, .35, 0])), fin];
        branches.push({ points, a, phase: r() * TAU, rayon: .43 - i * .016 });
        for (let j = 0; j < 3; j++) {
          const racine = points[j === 0 ? 2 : 3];
          const angle = a + (j - 1) * .38;
          const ext = j === 1 ? .9 : .35;
          const centre = plus(melange(depart, fin, [.73, 1, .84][j]), [Math.cos(angle) * ext + tangent[0] * (j - 1) * 1.35,
            (j - 1) * .9 + .55, Math.sin(angle) * ext + tangent[2] * (j - 1) * 1.35]);
          const q = [racine, plus(melange(racine, centre, .44), [0, -.18, 0]), centre];
          const amas = [];
          for (let k = 0; k < 12; k++) {
            const az = k * 2.399963 + r() * .6;
            const rad = .32 + .93 * Math.sqrt((k + .5) / 12);
            const cc = plus(centre, [Math.cos(az) * rad, (r() - .5) * 2.25, Math.sin(az) * rad]);
            const taille = [.48 + r() * .28, .57 + r() * .31, .08 + r() * .06];
            const axe = unite([Math.cos(angle) * .40 + (r() - .5) * 1.6, .25 + r() * .75, Math.sin(angle) * .4 + (r() - .5) * 1.6]);
            amas.push({ centre: cc, taille, axe, phase: r() * TAU, teinte: Math.floor(r() * feuilles.length) });
          }
          pousses.push({ points: q, centre, amas, a: angle, teinte: Math.floor(r() * feuilles.length) });
        }
      }
      const sommet = { centre: [.8, 18.3, .15], taille: [2.4, 2.15, 1.7], axe: [0, 1, 0], phase: tour, teinte: 1 };
      if (n === 0) {
        tube(tronc, rayons, 14, tour, true);
        for (let i = 0; i < 6; i++) {
          const a = tour + i * TAU / 6;
          tube([[Math.cos(a) * .28, .68, Math.sin(a) * .28], [Math.cos(a) * 1.2, .22, Math.sin(a) * 1.2],
            [Math.cos(a + .12) * 2.0, 0, Math.sin(a + .12) * 2.0]], [.31, .20, .04], 5, a, true);
        }
        for (const b of branches) brancheCourbe(b);
        for (const p of pousses) {
          tube(p.points, [.105, .060, .016], 4, p.a, false);
          for (let i = 0; i < p.amas.length; i++) {
            const f = p.amas[i]; bouquet(f.centre, f.taille, f.axe, f.phase, 6, f.teinte);
            if (i % 2 === 0) {
              const [u, v] = repere(f.axe), a = f.phase;
              const pos = plus(f.centre, plus(fois(u, Math.cos(a) * f.taille[0]), fois(v, Math.sin(a) * f.taille[1])));
              limbe(pos, f.axe, .24 + (i % 3) * .035, f.phase, f.teinte);
            }
          }
        }
        for (let i = 0; i < 22; i++) {
          const a = tour + i * 2.399963;
          const rayon = i === 0 ? 0 : i < 8 ? .45 + i * .12 : 1.4 + (i % 3) * .25;
          const hauteur = i === 0 ? 19.92 : i < 8 ? 19.5 - i * .09 : 17.5 + (i % 5) * .37;
          bouquet([.8 + Math.cos(a) * rayon, hauteur, .15 + Math.sin(a) * rayon],
            [.56, .68, .08], i ? [Math.cos(a) * .6, 1, Math.sin(a) * .6] : [0, 1, 0],
            a, 6, i % feuilles.length);
        }
      } else if (n === 1) {
        const ids = [0, 2, 4, 6, 8, 10, 11];
        tube(ids.map(i => tronc[i]), ids.map(i => rayons[i]), 8, tour, true);
        for (const b of branches) tube([b.points[0], b.points[2], b.points[4]], [b.rayon, b.rayon * .60, .03], 5, b.phase, false);
        for (const p of pousses) {
          const t = [-Math.sin(p.a), 0, Math.cos(p.a)];
          bouquet(plus(p.centre, plus(fois(t, -.60), [0, -.25, 0])), [1.25, 1.55, .90],
            [Math.cos(p.a) * .50, 1, Math.sin(p.a) * .50], p.a, 7, p.teinte);
          bouquet(plus(p.centre, plus(fois(t, .55), [0, .35, 0])), [1.45, 1.3, 1.0],
            [t[0] * .50, 1, t[2] * .50], p.a + 1.3, 7, (p.teinte + 1) % feuilles.length);
        }
        bouquet(sommet.centre, sommet.taille, sommet.axe, sommet.phase, 10, sommet.teinte);
      } else {
        // Trois départs et douze masses indépendantes à grande distance.
        tube([tronc[0], tronc[4], tronc[11]], [rayons[0], rayons[4], rayons[11]], 4, tour, false);
        for (let i = 0; i < 3; i++) {
          const b = branches[i * 3];
          tube([b.points[0], b.points[2], b.points[4]], [b.rayon, .19, .035], 3, b.phase, false);
        }
        for (let i = 0; i < 11; i++) {
          const b = branches[i], p = pousses[i * 3 + 1];
          bouquet(p.centre, [2.65, 2.75, 2.6], [Math.cos(b.a) * .15, 1, Math.sin(b.a) * .15], b.phase, 4, p.teinte);
        }
        bouquet(sommet.centre, sommet.taille, sommet.axe, sommet.phase, 4, sommet.teinte);
      }
      // Pointe y=20 dans les trois niveaux, sans remise à l'échelle par LOD.
      return pieces.filter(p => p.tri.length);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
