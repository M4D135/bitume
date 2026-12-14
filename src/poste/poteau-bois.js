(function (B) {
  'use strict';

  // Clôture de lisière : 4 m sur x, sol y = 0, fils côté +z.
  // Couleurs linéaires. Aucun raccordement au moteur n'est nécessaire.
  const TAU = Math.PI * 2;
  const BOIS = [[.205, .192, .165], [.255, .239, .207], [.164, .153, .132], [.046, .040, .031]];
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const mul = (a, s) => a.map(v => v * s);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unite = a => mul(a, 1 / Math.hypot(...a));
  const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  function hasard(graine) {
    let s = graine >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let n = Math.imul(s ^ (s >>> 15), 1 | s);
      n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Normales lissées par angle, communes aux teintes ; rupture aux plis rentrants.
  // Les sommets des coupes sont dupliqués pour garder leurs arêtes franches.
  function maillage(sommets, faces, destination) {
    const voisines = sommets.map(() => []);
    const directions = faces.map(f => unite(cross(sub(sommets[f[1]], sommets[f[0]]), sub(sommets[f[2]], sommets[f[0]]))));
    faces.forEach((f, index) => {
      for (let j = 0; j < 3; j++) {
        const a = unite(sub(sommets[f[(j + 1) % 3]], sommets[f[j]]));
        const b = unite(sub(sommets[f[(j + 2) % 3]], sommets[f[j]]));
        const poids = Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
        voisines[f[j]].push({ n: directions[index], poids });
      }
    });
    const normales = voisines.map(liste => {
      const n = unite(liste.reduce((s, f) => add(s, mul(f.n, f.poids)), [0, 0, 0]));
      return liste.every(f => dot(f.n, n) > 1e-5) ? n : null;
    });
    faces.forEach((f, index) => {
      const ns = f.slice(0, 3).map(k => normales[k] || unite(voisines[k]
        .filter(q => dot(q.n, directions[index]) > .15)
        .reduce((s, q) => add(s, mul(q.n, q.poids)), [0, 0, 0])));
      (f[3] || destination).tri.push([sommets[f[0]], sommets[f[1]], sommets[f[2]], ...ns]);
    });
  }

  function face(sommets, faces, a, b, c, dehors, destination) {
    const n = cross(sub(sommets[b], sommets[a]), sub(sommets[c], sommets[a]));
    faces.push(dot(n, dehors) >= 0 ? [a, b, c, destination] : [a, c, b, destination]);
  }

  function tube(points, rayon, cotes, destination, bornes) {
    const v = [], f = [], axes = [];
    let repere;
    points.forEach((p, i) => {
      const axe = unite(sub(points[Math.min(i + 1, points.length - 1)], points[Math.max(0, i - 1)]));
      const u = repere ? unite(sub(repere, mul(axe, dot(repere, axe)))) :
        unite(cross(axe, Math.abs(axe[1]) < .9 ? [0, 1, 0] : [1, 0, 0]));
      repere = u;
      const w = cross(u, axe);
      axes.push(axe);
      for (let k = 0; k < cotes; k++) {
        const a = TAU * k / cotes;
        const q = add(p, add(mul(u, rayon * Math.cos(a)), mul(w, rayon * Math.sin(a))));
        if (bornes && (i === 0 || i === points.length - 1)) q[0] = p[0];
        v.push(q);
      }
    });
    for (let j = 0; j < points.length - 1; j++) for (let k = 0; k < cotes; k++) {
      const a = j * cotes + k, b = a + cotes;
      const d = j * cotes + (k + 1) % cotes, c = d + cotes;
      f.push([a, b, c], [a, c, d]);
    }
    for (const j of [0, points.length - 1]) {
      const debut = v.length;
      for (let k = 0; k < cotes; k++) v.push(v[j * cotes + k].slice());
      for (let k = 1; k < cotes - 1; k++) face(v, f, debut, debut + k, debut + k + 1,
        mul(axes[j], j === 0 ? -1 : 1));
    }
    maillage(v, f, destination);
  }

  function creer(options) {
    const o = options || {};
    const graine = Number.isFinite(o.graine) ? o.graine >>> 0 : 32;
    const loin = Number.isFinite(o.niveau) && o.niveau >= 1;
    const alea = hasard(graine), pieces = [];
    function piece(nom, mat, couleur) {
      const p = { nom: 'poste-poteau-bois-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'poteau-bois' };
      pieces.push(p);
      return p;
    }
    // Paramètres tirés avant toute tessellation : les deux niveaux gardent leur pose.
    const poteaux = [-1.86, 0, 1.86].map((x, i) => ({
      x, h: [1.12, 1.21, 1.15][i] + (alea() - .5) * .075,
      rx: .072 + alea() * .012, rz: .064 + alea() * .014,
      dx: (alea() - .5) * .080, dz: (alea() - .5) * .090,
      phase: alea() * TAU, detail: (alea() * 4294967296) >>> 0
    }));
    const fleches = [.025 + alea() * .013, .031 + alea() * .014, .022 + alea() * .015];
    const angles = loin ? [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2] :
      [0, Math.PI / 4, Math.PI / 2 - .09, Math.PI / 2, Math.PI / 2 + .09,
        3 * Math.PI / 4, Math.PI, 5 * Math.PI / 4, 3 * Math.PI / 2 - .09,
        3 * Math.PI / 2, 3 * Math.PI / 2 + .09, 7 * Math.PI / 4];
    const niveaux = loin ? [0, 1] : [0, .18, .43, .69, .94, 1];
    const fibres = !loin && [piece('fibres-patine', 7, [.244, .230, .198]), piece('fibres-creuses', 7, [.118, .104, .082])];
    const cernes = !loin && piece('cernes-coupes', 7, [.105, .093, .074]);
    const noeudsBois = !loin && piece('noeuds-bois', 7, [.090, .077, .056]);
    const coeurs = !loin && piece('coeurs-noeuds', 7, [.063, .056, .043]);
    const mousses = [piece('mousse-ombre', 27, [.038, .054, .023]),
      ...(!loin ? [piece('mousse-olive', 27, [.063, .079, .032])] : [])];

    poteaux.forEach((p, numero) => {
      const v = [], f = [], n = angles.length;
      const teintes = BOIS.map((c, i) => piece('poteau-' + numero + '-bois-' + i, 7, c));
      function point(t, a, k) {
        const r = (1 - .12 * t) * (1 + .045 * Math.sin(3 * a + p.phase) + .026 * Math.sin(7 * t + a + p.phase));
        const fente = !loin && (k === 3 || k === 9) ? .010 * (.25 + .75 * t) : 0;
        const haut = t === 1 ? .026 * Math.sin(3 * a + p.phase) - (fente ? .018 : 0) : 0;
        const torsion = a + .055 * t + .075 * Math.sin(t * 7 + p.phase);
        const courbe = Math.sin(Math.PI * t);
        return [p.x + p.dx * t + .008 * courbe * Math.cos(p.phase) + (p.rx * r - fente) * Math.cos(torsion),
          p.h * t + haut + (t === .18 ? .020 * Math.sin(2 * a + p.phase) : 0), p.dz * t + .006 * courbe * Math.sin(p.phase) + (p.rz * r - fente) * Math.sin(torsion)];
      }
      for (const t of niveaux) angles.forEach((a, k) => v.push(point(t, a, k)));
      for (let j = 0; j < niveaux.length - 1; j++) for (let k = 0; k < n; k++) {
        const a = j * n + k, b = a + n, d = j * n + (k + 1) % n, c = d + n;
        const couleur = !loin && [2, 3, 8, 9].includes(k) ? 3 : (!loin && j === 0 ? 2 : (k + numero) % 3);
        f.push([a, b, c, teintes[couleur]], [a, c, d, teintes[couleur]]);
      }
      p.v = v.slice(); p.angles = angles; p.niveaux = niveaux;
      // Coupes fermées ; le centre de la coupe fine suit les lèvres fendues.
      for (const j of [0, niveaux.length - 1]) {
        const debut = v.length;
        for (let k = 0; k < n; k++) v.push(v[j * n + k].slice());
        if (loin) {
          for (let k = 1; k < n - 1; k++) face(v, f, debut, debut + k, debut + k + 1,
            [0, j === 0 ? -1 : 1, 0], teintes[1]);
        } else {
          const centre = v.length;
          v.push([p.x + (j ? p.dx : 0), j ? p.h - .006 : 0, j ? p.dz : 0]);
          for (let k = 0; k < n; k++) face(v, f, centre, debut + k, debut + (k + 1) % n,
            [0, j === 0 ? -1 : 1, 0], teintes[1]);
        }
      }
      maillage(v, f);

      // Position sur les vrais triangles de la peau, pas sur un cylindre idéal.
      p.peau = function (t, a, retrait) {
        a = (a % TAU + TAU) % TAU;
        let k = 0, j = 0;
        while (k + 1 < n && angles[k + 1] <= a) k++;
        while (j + 2 < niveaux.length && niveaux[j + 1] < t) j++;
        const u = (a - angles[k]) / ((k + 1 < n ? angles[k + 1] : TAU) - angles[k]);
        const w = (t - niveaux[j]) / (niveaux[j + 1] - niveaux[j]);
        const a0 = p.v[j * n + k], b = p.v[(j + 1) * n + k];
        const c = p.v[(j + 1) * n + (k + 1) % n], d = p.v[j * n + (k + 1) % n];
        const q = w >= u ? add(add(mul(a0, 1 - w), mul(b, w - u)), mul(c, u)) :
          add(add(mul(a0, 1 - u), mul(c, w)), mul(d, u - w));
        const normale = unite(w >= u ? cross(sub(b, a0), sub(c, a0)) : cross(sub(c, a0), sub(d, a0)));
        return { p: add(q, mul(normale, retrait || 0)), n: normale };
      };

      const r = hasard(p.detail);
      if (!loin) {
        for (let i = 0; i < 21; i++) {
          const a = TAU * r(), bas = .035 + r() * .30, haut = Math.min(.98, bas + .20 + r() * .50);
          const largeur = .010 + r() * .025, sommets = [], faces = [];
          const direction = [Math.cos(a), 0, Math.sin(a)];
          for (let j = 0; j < 4; j++) {
            const t = bas + (haut - bas) * j / 3;
            const sinuosite = .014 * Math.sin(j * 2 + i);
            const effile = j === 0 || j === 3 ? .16 : 1;
            for (const cote of [-1, 1]) sommets.push(p.peau(t, a + sinuosite + cote * largeur * effile, .0007).p);
          }
          for (let j = 0; j < 3; j++) {
            face(sommets, faces, j * 2, j * 2 + 1, j * 2 + 3, direction);
            face(sommets, faces, j * 2, j * 2 + 3, j * 2 + 2, direction);
          }
          maillage(sommets, faces, fibres[i % 2]);
        }
      }

      if (!loin) {
        // Deux cernes fermés sur chaque coupe irrégulière, réellement sur le bois.
        const haut = niveaux.length - 1;
        const centre = [p.x + p.dx, p.h - .006, p.dz];
        for (const rayon of [.42, .72]) {
          const v = [], f = [];
          for (let k = 0; k < n; k++) for (const bord of [-1, 1]) {
            const q = lerp(centre, p.v[haut * n + k], rayon + bord * .012);
            q[1] += .0006;
            v.push(q);
          }
          for (let k = 0; k < n; k++) {
            const a = k * 2, b = ((k + 1) % n) * 2;
            face(v, f, a, a + 1, b + 1, [0, 1, 0]);
            face(v, f, a, b + 1, b, [0, 1, 0]);
          }
          maillage(v, f, cernes);
        }
        // Un petit nœud ovale, d'échelle centimétrique, par poteau.
        const a = 1.02 + r() * .16, t = .40 + r() * .27;
        const v = [], f = [], coeur = [], triangles = [];
        const segmentsNoeud = 10, normale = p.peau(t, a).n;
        const demiLargeur = .16 + r() * .14, demiHauteur = .023 + r() * .023;
        coeur.push(p.peau(t, a, .0011).p);
        for (let k = 0; k < segmentsNoeud; k++) {
          const angle = TAU * k / segmentsNoeud;
          const da = demiLargeur * Math.cos(angle) * (1 + .09 * Math.sin(3 * angle + p.phase));
          const dt = demiHauteur * Math.sin(angle);
          v.push(p.peau(t + dt, a + da, .001).p,
            p.peau(t + dt * .70, a + da * .70, .001).p);
          coeur.push(p.peau(t + dt * .67, a + da * .67, .0011).p);
        }
        for (let k = 0; k < segmentsNoeud; k++) {
          const a0 = k * 2, b = ((k + 1) % segmentsNoeud) * 2;
          face(v, f, a0, a0 + 1, b + 1, normale);
          face(v, f, a0, b + 1, b, normale);
          face(coeur, triangles, 0, k + 1, (k + 1) % segmentsNoeud + 1, normale);
        }
        maillage(v, f, noeudsBois);
        maillage(coeur, triangles, coeurs);
      }

      // Mousse en plaques irrégulières plaquées sur les facettes du bois.
      // Les deux tétraèdres lointains coûtent 8 triangles.
      const mousseAlea = hasard(p.detail ^ 0x7f4a7c15);
      const nombre = loin ? (numero === 1 ? 0 : 1) : 4;
      for (let i = 0; i < nombre; i++) {
        const a = 1.10 + (mousseAlea() - .5) * .45;
        const t = .09 + mousseAlea() * .17;
        const largeur = .18 + mousseAlea() * .20;
        const hauteur = .025 + mousseAlea() * .040;
        const v = [], f = [];
        const s = p.peau(t, a, .004);
        if (loin) {
          v.push(p.peau(t - hauteur, a - largeur, .001).p,
            p.peau(t - hauteur, a + largeur, .001).p,
            p.peau(t + hauteur, a, .001).p, s.p);
          const centre = mul(v.reduce((s, q) => add(s, q), [0, 0, 0]), .25);
          for (const indices of [[0, 1, 2], [0, 1, 3], [1, 2, 3], [2, 0, 3]]) {
            const dehors = sub(mul(indices.reduce((s, k) => add(s, v[k]), [0, 0, 0]), 1 / 3), centre);
            face(v, f, ...indices, dehors);
          }
        } else {
          const cotes = 7;
          v.push(s.p);
          for (let k = 0; k < cotes; k++) {
            const angle = TAU * k / cotes, bosse = .68 + mousseAlea() * .42;
            v.push(p.peau(t + Math.sin(angle) * hauteur * bosse,
              a + Math.cos(angle) * largeur * bosse, .001).p);
          }
          for (let k = 0; k < cotes; k++) face(v, f, 0, k + 1, (k + 1) % cotes + 1, s.n);
          // Revers enfoui : les deux faces de la croûte ne partagent pas leurs normales.
          const debut = v.length;
          for (let k = 0; k <= cotes; k++) v.push(sub(v[k], mul(s.n, .004)));
          for (let k = 0; k < cotes; k++) face(v, f, debut, debut + k + 1,
            debut + (k + 1) % cotes + 1, mul(s.n, -1));
        }
        maillage(v, f, mousses[i % mousses.length]);
      }
    });

    const fer = piece('fil-fer', 1.125, [.12, .128, .119]);
    const agrafes = !loin && piece('agrafes', 1.125, [.088, .081, .063]);
    for (let rang = 0; rang < 3; rang++) {
      const attaches = poteaux.map(p => {
        const t = [.32, .59, .84][rang], a = Math.PI / 2;
        const r = (1 - .12 * t) * (1 + .045 * Math.sin(3 * a + p.phase) + .026 * Math.sin(7 * t + a + p.phase));
        return [p.x + p.dx * t - .014, p.h * t,
          p.dz * t + .006 * Math.sin(Math.PI * t) * Math.sin(p.phase) + p.rz * r + .004];
      });
      const noeuds = [[-2, attaches[0][1], attaches[0][2]], attaches[0],
        lerp(attaches[0], attaches[1], .5), attaches[1], lerp(attaches[1], attaches[2], .5),
        attaches[2], [2, attaches[2][1], attaches[2][2]]];
      noeuds[2][1] -= fleches[rang]; noeuds[4][1] -= fleches[rang] * .83;
      const points = [];
      for (let j = 0; j < noeuds.length - 1; j++) {
        points.push(noeuds[j]);
        if (!loin) {
          const milieu = lerp(noeuds[j], noeuds[j + 1], .5);
          // Quart de parabole : les grandes travées ont une flèche douce.
          if (j === 1 || j === 2) milieu[1] -= fleches[rang] * .25;
          if (j === 3 || j === 4) milieu[1] -= fleches[rang] * .83 * .25;
          points.push(milieu);
        }
      }
      points.push(noeuds[noeuds.length - 1]);
      tube(points, .0019, loin ? 3 : 5, fer, true);
      if (!loin) for (const q of attaches) {
        tube([[q[0], q[1] - .015, q[2] - .010], [q[0], q[1] - .009, q[2] + .010],
          [q[0], q[1] + .009, q[2] + .010], [q[0], q[1] + .015, q[2] - .010]],
        .0019, 3, agrafes, false);
      }
    }
    return pieces.filter(p => p.tri.length);
  }

  B.poste = B.poste || {};
  B.poste['poteau-bois'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
