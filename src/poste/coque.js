/* BITUME — coque procédurale du poste, mètres, x avant / y haut / z droite.
   Peintures découpées dans la même peau, normales communes aux raccords.
   La lèvre roulée de 1 mm conserve le trait nominal (.256, .533) ; elle
   absorbe l'arrondi des repères photographiques sans déplacer le cockpit.
   Aucun réglage de caméra, aucune ressource externe, aucune marque. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const ROUGE = [.62, .035, .018], BLANC = [.72, .68, .62];
  const NOIR = [.009, .008, .007], METAL = [.55, .52, .47];
  const sous = (a, b) => a.map((v, k) => v - b[k]);
  const plus = (a, b) => a.map((v, k) => v + b[k]);
  const fois = (a, s) => a.map(v => v * s);
  const scal = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unite = a => fois(a, 1 / Math.hypot(...a));
  const cle = p => p.map(v => Math.round(v * 1e9)).join(',');
  const melange = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);

  // Hermite monotone : les cotes sont interpolées sans dépasser les sections.
  function profil(points) {
    const n = points.length, d = [], m = [];
    for (let i = 0; i < n - 1; i++) d[i] = (points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0]);
    m[0] = 0; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
    return z => {
      let i = 0;
      while (i < n - 2 && z > points[i + 1][0]) i++;
      const h = points[i + 1][0] - points[i][0], t = (z - points[i][0]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * points[i][1] + (t3 - 2 * t2 + t) * h * m[i]
        + (-2 * t3 + 3 * t2) * points[i + 1][1] + (t3 - t2) * h * m[i + 1];
    };
  }
  const ARCHE = [[0, .605], [.079, .594], [.121, .577], [.165, .563], [.2, .541], [.235, .51], [.256, .533]];
  const CAPOT = [[0, .634], [.049, .631], [.095, .616], [.137, .594], [.171, .569], [.22, .55], [.256, .532]];
  const archeY = profil(ARCHE), capotY = profil(CAPOT);
  const sections = [.64, .89, .90, 1.3, 1.9];
  const largeurs = [.256, .256, .256, .20, .12];
  const hauteurs = [.605, .634, .63244, .57, .35];
  function intervalle(x) {
    let i = 0;
    while (i < sections.length - 2 && x > sections[i + 1]) i++;
    return [i, (x - sections[i]) / (sections[i + 1] - sections[i])];
  }
  function point(x, q, cote) {
    const [i, t] = intervalle(x);
    const y = j => j === 0 ? archeY(q * .256) : hauteurs[j] + (capotY(q * .256) - .634) * largeurs[j] / .256;
    return [x, y(i) + (y(i + 1) - y(i)) * t, cote * q * (largeurs[i] + (largeurs[i + 1] - largeurs[i]) * t)];
  }
  const limiteBlanche = x => {
    const [i, t] = intervalle(x), a = [.52, .75, .75, .73, .60];
    return a[i] + (a[i + 1] - a[i]) * t;
  };
  const finBlanche = () => 1;

  function creer(options = {}) {
    // Réservé à l'assemblage ; la pièce conserve ses dimensions physiques.
    void options;
    const pieces = [], faces = [], groupes = new Map();
    function piece(nom, mat, couleur) {
      const p = { nom, tri: [], mat, couleur: couleur.slice(), groupe: 'caisse' };
      pieces.push(p); return p;
    }
    const rouge = piece('coque-capot-rouge', 16, ROUGE);
    const blancG = piece('coque-bande-gauche', 16, BLANC), blancD = piece('coque-bande-droite', 16, BLANC);
    const flancG = piece('coque-flanc-gauche-rouge', 16, ROUGE), flancD = piece('coque-flanc-droit-rouge', 16, ROUGE);
    const interieur = piece('coque-interieur-mat', 7, NOIR);
    const jonc = piece('coque-jonc-aluminium', 1.125, METAL);
    const plaque = piece('coque-plaque-grise', 1.125, [.28, .27, .25]);
    const rivets = piece('coque-rivets', 1.25, [.64, .61, .56]);
    const vis = piece('coque-vis-creuses', 1.125, [.40, .38, .34]);
    const fonds = piece('coque-fonds-vis', 7, [.018, .016, .014]);
    function face(p, a, b, c, normal, groupe = 'peau') {
      let n = croix(sous(b, a), sous(c, a));
      if (Math.hypot(...n) <= 1e-14) return;
      if (scal(n, normal) < 0) { const v = b; b = c; c = v; n = fois(n, -1); }
      const f = { p, v: [a, b, c], n, un: unite(n) };
      faces.push(f);
      for (const v of f.v) {
        const k = groupe + ':' + cle(v);
        if (!groupes.has(k)) groupes.set(k, []);
        groupes.get(k).push(f);
      }
      f.groupe = groupe;
    }
    function quad(p, a, b, c, d, n, groupe) {
      face(p, a, b, c, n, groupe); face(p, a, c, d, n, groupe);
    }
    // Découpage des triangles par les frontières de peinture ; les nouvelles
    // arêtes sont communes, sans calque coplanaire ni z-fighting.
    function couper(poly, limite, garder) {
      const out = [];
      for (let k = 0; k < poly.length; k++) {
        const a = poly[k], b = poly[(k + 1) % poly.length];
        const da = (a.q - limite(a.x)) * garder, db = (b.q - limite(b.x)) * garder;
        if (da >= -1e-12) out.push(a);
        if ((da < -1e-12 && db > 1e-12) || (da > 1e-12 && db < -1e-12)) {
          const t = da / (da - db);
          out.push({ x: a.x + (b.x - a.x) * t, q: a.q + (b.q - a.q) * t, p: melange(a.p, b.p, t) });
        }
      }
      return out;
    }
    function peindre(poly, cote, grise) {
      if (grise) { face(plaque, ...poly.map(v => v.p), [0, 1, 0]); return; }
      const zones = [
        [rouge, couper(poly, limiteBlanche, -1)],
        [cote < 0 ? blancG : blancD, couper(couper(poly, limiteBlanche, 1), finBlanche, -1)],
        [rouge, couper(poly, finBlanche, 1)]
      ];
      for (const [p, zone] of zones) for (let i = 1; i < zone.length - 1; i++) face(p, zone[0].p, zone[i].p, zone[i + 1].p, [0, 1, 0]);
    }
    const railZ = [.235, .240, .246, .251, .256];
    const q0 = [...new Set([0, .21, 1, ...ARCHE.map(p => p[0] / .256), ...CAPOT.map(p => p[0] / .256), ...railZ.map(z => z / .256)])].sort((a, b) => a - b);
    const qs = [];
    for (let i = 0; i < q0.length - 1; i++) { qs.push(q0[i], (q0[i] + q0[i + 1]) / 2); }
    qs.push(1);
    const xs = [.64, .68, .72, .76, .80, .82, .84, .86, .89, .90, .98, 1.06, 1.18, 1.3, 1.45, 1.6, 1.75, 1.9];
    for (const cote of [-1, 1]) {
      for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < qs.length - 1; j++) {
        const sommet = (x, q) => ({ x, q, p: point(x, q, cote) });
        const a = sommet(xs[i], qs[j]), b = sommet(xs[i], qs[j + 1]), c = sommet(xs[i + 1], qs[j + 1]), d = sommet(xs[i + 1], qs[j]);
        const grise = xs[i] >= .82 && xs[i + 1] <= .89 && qs[j + 1] <= .21;
        peindre([a, b, c], cote, grise); peindre([a, c, d], cote, grise);
        const dessous = v => [v.p[0], v.p[1] - .03, v.p[2]];
        quad(interieur, dessous(a), dessous(b), dessous(c), dessous(d), [0, -1, 0], 'dessous');
      }
      // Chants de l'arche et du nez : véritable épaisseur sous la peinture.
      for (const x of [.64, 1.9]) for (let j = 0; j < qs.length - 1; j++) {
        if (x === .64 && qs[j] >= .235 / .256 - 1e-12) continue;
        const a = point(x, qs[j], cote), b = point(x, qs[j + 1], cote);
        quad(interieur, a, b, [b[0], b[1] - .03, b[2]], [a[0], a[1] - .03, a[2]], [x === .64 ? -1 : 1, 0, 0], 'chants');
      }
      for (let i = 0; i < xs.length - 1; i++) {
        const a = point(xs[i], 1, cote), b = point(xs[i + 1], 1, cote);
        quad(rouge, a, b, [b[0], b[1] - .03, b[2]], [a[0], a[1] - .03, a[2]], [0, 0, cote], 'exterieur');
      }
      // Flanc du cockpit ouvert : découpe oblique de la bande blanche,
      // allant de x=.50 sur le bord externe à x=.64 sur l'arête intérieure.
      const flanc = cote < 0 ? flancG : flancD, blanc = cote < 0 ? blancG : blancD;
      // Même découpe que le capot à x=.64 : sommets soudés et tangentes
      // lissées jusque dans les épaules, sans raccord en T.
      const zs = qs.filter(q => q >= .235 / .256 - 1e-12).map(q => q * .256);
      const fin = z => .64 - .14 * (z - .235) / .021;
      const rail = (x, z) => [x, archeY(z), cote * z];
      for (let j = 0; j < zs.length - 1; j++) {
        const z0 = zs[j], z1 = zs[j + 1];
        for (const [a0, a1, b0, b1, p] of [
          [.15, .15, .30, .30, flanc], [.30, .30, .42, .42, flanc],
          [.42, .42, fin(z0), fin(z1), flanc], [fin(z0), fin(z1), .64, .64, blanc]
        ]) {
          const a = rail(a0, z0), b = rail(a1, z1), c = rail(b1, z1), d = rail(b0, z0);
          quad(p, a, b, c, d, [0, 1, -cote], 'peau');
          const bas = v => [v[0], v[1] - .03, v[2]];
          quad(interieur, bas(a), bas(b), bas(c), bas(d), [0, -1, cote], 'dessous');
        }
        const a = rail(.15, z0), b = rail(.15, z1);
        quad(interieur, a, b, [b[0], b[1] - .03, b[2]], [a[0], a[1] - .03, a[2]], [-1, 0, 0], 'chants');
      }
      for (const z of [.235, .256]) {
        const a = rail(.15, z), b = rail(.64, z);
        quad(z === .235 ? interieur : flanc, a, b, [b[0], b[1] - .03, b[2]], [a[0], a[1] - .03, a[2]], [0, 0, z === .235 ? -cote : cote], 'chants');
      }
      // Bord roulé, intégré au chant extérieur : rayon 1 mm et trait nominal
      // exact, sur toute la ligne droite x=.15 à .90.
      const rx = [.15, .30, .42, .50, .64, .76, .89, .90];
      for (let i = 0; i < rx.length - 1; i++) for (let j = 0; j < 4; j++) {
        const r = (x, k) => { const a = Math.PI * k / 4; return [x, .533 + .001 * Math.sin(a), cote * (.256 + .001 * Math.cos(a))]; };
        const p = rx[i] >= .50 ? blanc : flanc;
        quad(p, r(rx[i], j), r(rx[i], j + 1), r(rx[i + 1], j + 1), r(rx[i + 1], j), [0, 1, 0], 'roule');
      }
      for (const x of [.15, .90]) for (let j = 0; j < 4; j++) {
        const r = k => [x, .533 + .001 * Math.sin(Math.PI * k / 4), cote * (.256 + .001 * Math.cos(Math.PI * k / 4))];
        face(x === .15 ? flanc : blanc, [x, .533, cote * .256], r(j), r(j + 1), [x === .15 ? -1 : 1, 0, 0], 'bouts-roule');
      }
      // Le point nominal est aussi le pied du petit chant sous le roulé.
      for (let i = 0; i < rx.length - 1; i++) {
        const a = [rx[i], .533, cote * .256], b = [rx[i + 1], .533, cote * .256];
        quad(flanc, a, b, [b[0], .532, b[2]], [a[0], .532, a[2]], [0, 0, cote], 'chant-roule');
      }
    }

    // Jonc de diamètre 8 mm, balayé dans le plan de l'ouverture. Les points
    // d'axe sont ceux de l'arche, sans cache à travers l'ouverture.
    const path = [];
    const zArc = ARCHE.slice(0, -1).map(p => p[0]);
    const zp = [];
    for (let i = 0; i < zArc.length - 1; i++) for (let j = 0; j < 4; j++) zp.push(zArc[i] + (zArc[i + 1] - zArc[i]) * j / 4);
    zp.push(.235);
    for (const z of zp.slice(1).reverse()) path.push([.64, archeY(z), -z]);
    for (const z of zp) path.push([.64, archeY(z), z]);
    const rings = path.map((p, i) => {
      const tangent = unite(sous(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]));
      const v = unite(croix(tangent, [1, 0, 0]));
      return Array.from({ length: 10 }, (_, j) => plus(p, plus([.004 * Math.cos(j * Math.PI / 5), 0, 0], fois(v, .004 * Math.sin(j * Math.PI / 5)))));
    });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < 10; j++) {
      const k = (j + 1) % 10, centre = melange(path[i], path[i + 1], .5);
      const a = rings[i][j], b = rings[i][k], c = rings[i + 1][k], d = rings[i + 1][j];
      quad(jonc, a, b, c, d, sous(fois(plus(plus(a, b), plus(c, d)), .25), centre), 'jonc');
    }
    for (const i of [0, path.length - 1]) for (let j = 0; j < 10; j++) face(jonc, path[i], rings[i][j], rings[i][(j + 1) % 10], [0, 0, i === 0 ? -1 : 1], 'jonc-bouts');

    // Fixations en volumes : tête bombée ou fraisée, alésage hexagonal
    // réellement creusé (parois et fond), jamais un disque noir superposé.
    function fixation(centre, n, creuse, index) {
      const u = [1, 0, 0], v = unite(croix(n, u));
      const pos = (r, h, j) => plus(centre, plus(fois(n, h), plus(fois(u, r * Math.cos(j * Math.PI / 6)), fois(v, r * Math.sin(j * Math.PI / 6)))));
      const profilTete = creuse ? [[.0042, 0], [.0045, .0010], [.0035, .0020], [.00165, .0020]] : [[.0026, 0], [.0027, .0010], [.0019, .0020], [.0007, .0025]];
      const p = creuse ? vis : rivets, g = 'fixation-' + index;
      for (let k = 0; k < profilTete.length - 1; k++) for (let j = 0; j < 12; j++) {
        const a = pos(...profilTete[k], j), b = pos(...profilTete[k], j + 1), c = pos(...profilTete[k + 1], j + 1), d = pos(...profilTete[k + 1], j);
        const direction = plus(n, unite(plus(sous(a, centre), sous(b, centre))));
        quad(p, a, b, c, d, direction, g);
      }
      if (creuse) {
        const hex = (j, h) => {
          const a = Math.PI * Math.floor(j / 2) / 3, b = a + Math.PI / 3;
          const t = j % 2 / 2;
          const du = .00165 * ((1 - t) * Math.cos(a) + t * Math.cos(b));
          const dv = .00165 * ((1 - t) * Math.sin(a) + t * Math.sin(b));
          return plus(centre, plus(fois(n, h), plus(fois(u, du), fois(v, dv))));
        };
        for (let j = 0; j < 12; j++) {
          const a = pos(.00165, .002, j), b = pos(.00165, .002, j + 1), c = hex((j + 1) % 12, .002), d = hex(j, .002);
          quad(p, a, b, c, d, n, g + '-six-pans');
          const e = hex(j, .0002), f = hex((j + 1) % 12, .0002);
          quad(p, d, c, f, e, sous(plus(centre, fois(n, .001)), melange(d, c, .5)), g + '-alésage');
          face(fonds, plus(centre, fois(n, .0002)), e, f, n, g + '-fond');
        }
      } else for (let j = 0; j < 12; j++) face(p, pos(.0007, .0025, j), pos(.0007, .0025, j + 1), plus(centre, fois(n, .0026)), n, g);
    }
    let compteur = 0;
    for (const cote of [-1, 1]) {
      const n = unite([0, 1, -cote]);
      for (const x of [.21, .32, .43, .55, .62]) fixation([x, archeY(.245), cote * .245], n, false, compteur++);
      for (const x of [.24, .39, .55]) fixation([x, .496, cote * .235], [0, 0, -cote], true, compteur++);
    }
    for (const x of [.836, .876]) fixation([x, point(x, 0, 1)[1] + .0001, 0], [0, 1, 0], true, compteur++);

    // Même lissage avant séparation rouge/blanc : aucune couture lumineuse
    // aux frontières du décor. Les véritables chants gardent leurs arêtes.
    const seuil = Math.cos(70 * Math.PI / 180);
    for (const f of faces) {
      const normales = f.v.map(v => {
        let somme = [0, 0, 0];
        for (const autre of groupes.get(f.groupe + ':' + cle(v))) if (scal(f.un, autre.un) >= seuil) somme = plus(somme, autre.n);
        return unite(somme);
      });
      f.p.tri.push([...f.v, ...normales]);
    }
    return pieces.filter(p => p.tri.length);
  }
  B.poste.coque = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
