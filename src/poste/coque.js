/* BITUME — coque procédurale du poste, mètres, x avant / y haut / z droite.
   Peintures découpées dans la même peau, normales communes aux raccords.
   Flancs prolongés jusqu'à x=-.20 ; lèvre roulée de rayon 1 mm.
   Galbes gauche/droit et fixations relevés séparément sur l'image 05.
   Aucun réglage de caméra, aucune ressource externe, aucune marque. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const ROUGE = [.62, .035, .018], BLANC = [.42, .40, .37];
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
  const ARCHE_G = [[0, .605], [.079, .594], [.121, .577], [.151578393, .563059252],
    [.170499585, .554569481], [.189408542, .544196623], [.208306883, .532885204],
    [.227189788, .519694381], [.235, .51], [.256, .533]];
  const ARCHE_D = [[0, .605], [.079, .594], [.121, .577], [.146831575, .559285699],
    [.165747978, .549382567], [.184654485, .538540336], [.203548407, .526289007],
    [.217712444, .516868593], [.235, .51], [.256, .533]];
  // Sections relevées indépendamment à gauche et à droite sur l'image 05.
  // La légère dissymétrie appartient à la tôle ; aucune correction de caméra.
  const CAPOT_G = [[0, .633278330], [.017081631, .633278330], [.045549462, .631006397],
    [.074011570, .625327244], [.102458353, .612836511], [.130890017, .598080771],
    [.159300954, .579928828], [.204749267, .558386239], [.255823357, .528929478], [.256, .52880]];
  const CAPOT_D = [[0, .633278330], [.011387754, .633278330], [.039855100, .629870489],
    [.068317208, .624191529], [.096762925, .610565972], [.125190617, .593541857],
    [.153595941, .573124399], [.193361142, .553852732], [.238760341, .526664653], [.256, .51634]];
  const archeG = profil(ARCHE_G), archeD = profil(ARCHE_D), capotG = profil(CAPOT_G), capotD = profil(CAPOT_D);
  const bordG = profil([[-.20, .542], [.15, .542], [.463500161, .540942828], [.641586773, .538235092], [.89, .52880]]);
  const bordD = profil([[-.20, .542], [.15, .5405], [.555785667, .531893628], [.741598780, .524092610], [.89, .51634]]);
  const relever = (z, ecart) => { const t = Math.max(0, Math.min(1, (z - .235) / .021)); return ecart * t * t * (3 - 2 * t); };
  const railPoint = (x, z, cote) => [x, (cote < 0 ? archeG : archeD)(z) + relever(z, (cote < 0 ? bordG : bordD)(x) - .533), cote * z];
  const sections = [.64, .89, .90, 1.3, 1.9];
  const largeurs = [.256, .256, .256, .20, .12];
  const hauteurs = [.605, .633278330, .63172, .57, .35];
  function intervalle(x) {
    let i = 0;
    while (i < sections.length - 2 && x > sections[i + 1]) i++;
    return [i, (x - sections[i]) / (sections[i + 1] - sections[i])];
  }
  function point(x, q, cote) {
    const [i, t] = intervalle(x);
    const y = j => j === 0 ? railPoint(.64, q * .256, cote)[1] : hauteurs[j] + ((cote < 0 ? capotG : capotD)(q * .256) - .633278330) * largeurs[j] / .256;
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
    // Retour visible du panneau de carrosserie. Le dessous reste mat et
    // le retour, qui porte les quatre vis, reprend la livrée des flancs.
    const retour = piece('coque-retour-laque', 17.125, ROUGE);
    const jonc = piece('coque-jonc-aluminium', 1.125, METAL);
    const plaque = piece('coque-plaque-grise', 17.125, [.065, .061, .055]);
    const rivets = piece('coque-rivets', 1.25, [.64, .61, .56]);
    const vis = piece('coque-vis-creuses', 1.125, [.40, .38, .34]);
    const fonds = piece('coque-fonds-vis', 7, [.018, .016, .014]);
    const contacts = piece('coque-joints-vis', 7, [.018, .016, .014]);
    const joints = piece('coque-joints-toles', 7, [.026, .024, .021]);
    const patines = [-1, 1].map(cote => [cote < 0 ? blancG : blancD,
      ...[.975, .95, .925].map((t, i) => piece('coque-patine-' + (cote < 0 ? 'gauche-' : 'droite-') + i, 16, fois(BLANC, t)))]);
    const bordPlaque = new Map();
    function normaleSurface(fn, x, z, cote) {
      const a = sous(fn(x + .00001, z, cote), fn(x - .00001, z, cote));
      const b = sous(fn(x, z + .00001, cote), fn(x, z - .00001, cote));
      let n = unite(croix(b, a));
      if (n[1] < 0) n = fois(n, -1);
      return n;
    }
    function enCreux(v, cote) {
      const n = normaleSurface((x, z, c) => point(x, z / .256, c), v.x, v.q * .256, cote);
      return sous(v.p, fois(n, .001));
    }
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
    function decouper(poly, distance, garder) {
      const out = [];
      for (let k = 0; k < poly.length; k++) {
        const a = poly[k], b = poly[(k + 1) % poly.length];
        const da = distance(a) * garder, db = distance(b) * garder;
        if (da >= -1e-12) out.push(a);
        if ((da < -1e-12 && db > 1e-12) || (da > 1e-12 && db < -1e-12)) {
          const t = da / (da - db);
          out.push({ x: a.x + (b.x - a.x) * t, q: a.q + (b.q - a.q) * t, p: melange(a.p, b.p, t) });
        }
      }
      return out;
    }
    const couper = (poly, limite, garder) => decouper(poly, a => a.q - limite(a.x), garder);
    function peindre(poly, cote) {
      const zones = [
        [rouge, couper(poly, limiteBlanche, -1)],
        [cote < 0 ? blancG : blancD, couper(couper(poly, limiteBlanche, 1), finBlanche, -1)],
        [rouge, couper(poly, finBlanche, 1)]
      ];
      for (const [p, zone] of zones) for (let i = 1; i < zone.length - 1; i++) {
        let mat = p;
        if (p === blancG || p === blancD) {
          const x = (zone[0].x + zone[i].x + zone[i + 1].x) / 3;
          const q = (zone[0].q + zone[i].q + zone[i + 1].q) / 3;
          const grain = .5 + .32 * Math.sin(x * 63 + q * 21) + .18 * Math.sin(q * 47 - x * 19);
          mat = patines[cote < 0 ? 0 : 1][Math.min(3, Math.floor(grain * 4))];
        }
        face(mat, zone[0].p, zone[i].p, zone[i + 1].p, [0, 1, 0]);
      }
    }
    // Plaque galbée découpée dans la peau, abaissée de 1 mm et fermée
    // par de vraies parois. Aucun calque coplanaire ni z-fighting.
    function panneau(poly, cote) {
      let dedans = poly;
      for (const distance of [v => v.x - (.82 + .035 * Math.pow(v.q / .42, 4)),
        v => .90 - v.x, v => .42 - v.q]) {
        peindre(decouper(dedans, distance, -1), cote);
        dedans = decouper(dedans, distance, 1);
        if (dedans.length < 3) return;
      }
      for (let i = 1; i < dedans.length - 1; i++) face(plaque, enCreux(dedans[0], cote), enCreux(dedans[i], cote), enCreux(dedans[i + 1], cote), [0, 1, 0], 'plaque');
      for (let i = 0; i < dedans.length; i++) {
        const a = dedans[i], b = dedans[(i + 1) % dedans.length], k = [cle(a.p), cle(b.p)].sort().join('|');
        if (bordPlaque.has(k)) bordPlaque.delete(k); else bordPlaque.set(k, { a, b, cote });
      }
    }
    const railZ = [.235, .240, .246, .251, .256];
    const xs = [.64, .68, .72, .76, .80, .82, .84, .86, .89, .90, .98, 1.06, 1.18, 1.3, 1.45, 1.6, 1.75, 1.9];
    for (const cote of [-1, 1]) {
      const courbe = cote < 0 ? ARCHE_G : ARCHE_D, capot = cote < 0 ? CAPOT_G : CAPOT_D;
      const q0 = [...new Set([0, .40, .42, 1, ...courbe.map(p => p[0] / .256), ...capot.map(p => p[0] / .256), ...railZ.map(z => z / .256)])].sort((a, b) => a - b);
      const qs = [];
      for (let i = 0; i < q0.length - 1; i++) qs.push(q0[i], (q0[i] + q0[i + 1]) / 2);
      qs.push(1);
      for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < qs.length - 1; j++) {
        const sommet = (x, q) => ({ x, q, p: point(x, q, cote) });
        const a = sommet(xs[i], qs[j]), b = sommet(xs[i], qs[j + 1]), c = sommet(xs[i + 1], qs[j + 1]), d = sommet(xs[i + 1], qs[j]);
        panneau([a, b, c], cote); panneau([a, c, d], cote);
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
      // Flanc du cockpit ouvert : fin oblique des bandes, relevée de chaque
      // côté, avec un joint de tôle réellement creusé entre les panneaux.
      const flanc = cote < 0 ? flancG : flancD, blanc = cote < 0 ? blancG : blancD;
      // Même découpe que le capot à x=.64 : sommets soudés et tangentes
      // lissées jusque dans les épaules, sans raccord en T.
      const zs = qs.filter(q => q >= .235 / .256 - 1e-12).map(q => q * .256);
      const fin = z => .639 - (cote < 0 ? .176 : .211) * (z - .235) / .021;
      const rail = (x, z) => railPoint(x, z, cote);
      for (let j = 0; j < zs.length - 1; j++) {
        const z0 = zs[j], z1 = zs[j + 1];
        for (const [a0, a1, b0, b1, p] of [
          [-.20, -.20, .15, .15, flanc], [.15, .15, .30, .30, flanc], [.30, .30, .42, .42, flanc],
          [.42, .42, fin(z0) - .0006, fin(z1) - .0006, flanc], [fin(z0) + .0006, fin(z1) + .0006, .64, .64, blanc]
        ]) {
          const a = rail(a0, z0), b = rail(a1, z1), c = rail(b1, z1), d = rail(b0, z0);
          quad(p, a, b, c, d, [0, 1, -cote], 'peau');
          const bas = v => [v[0], v[1] - .03, v[2]];
          quad(interieur, bas(a), bas(b), bas(c), bas(d), [0, -1, cote], 'dessous');
        }
        // Joint oblique : largeur 1,2 mm, profondeur normale 1 mm.
        const a0 = rail(fin(z0) - .0006, z0), a1 = rail(fin(z1) - .0006, z1);
        const b0 = rail(fin(z0) + .0006, z0), b1 = rail(fin(z1) + .0006, z1);
        const creux = p => sous(p, fois(normaleSurface(railPoint, p[0], Math.abs(p[2]), cote), .001));
        const c0 = creux(a0), c1 = creux(a1), d0 = creux(b0), d1 = creux(b1);
        quad(joints, c0, c1, d1, d0, [0, 1, 0], 'fond-joint-' + cote);
        quad(joints, a0, a1, c1, c0, [1, 0, 0], 'levre-joint-' + cote);
        quad(joints, b1, b0, d0, d1, [-1, 0, 0], 'levre-joint-opposee-' + cote);
        const a = rail(-.20, z0), b = rail(-.20, z1);
        quad(interieur, a, b, [b[0], b[1] - .03, b[2]], [a[0], a[1] - .03, a[2]], [-1, 0, 0], 'chants');
      }
      for (const z of [.235, .256]) {
        // La paroi reprend les mêmes stations que la peau ; une seule face
        // ferme le chant, y compris sous le roulé de 1 mm.
        const stations = [-.20, .15, .30, .42, fin(z) - .0006, fin(z) + .0006, .64];
        for (let i = 0; i < stations.length - 1; i++) {
          const a = rail(stations[i], z), b = rail(stations[i + 1], z);
          const x = (stations[i] + stations[i + 1]) / 2;
          const p = z === .235 ? retour : Math.abs(x - fin(z)) < .0006 ? joints : x > fin(z) ? blanc : flanc;
          // Garder assez de tôle sous le joint de l'attache basse.
          const hauteur = z === .235 ? .034 : .030;
          quad(p, a, b, [b[0], b[1] - hauteur, b[2]], [a[0], a[1] - hauteur, a[2]], [0, 0, z === .235 ? -cote : cote], 'chants');
        }
      }
      // Bord roulé, intégré au chant extérieur : rayon 1 mm et trait nominal
      // exact, sur toute la ligne droite x=-.20 à .90.
      const raccord = fin(.256);
      const rx = [...new Set([-.20, 0, .15, .30, .42, raccord - .0006, raccord + .0006,
        .463500161, .50, .555785667, .64, .641586773, .741598780, .76, .89, .90])].sort((a, b) => a - b);
      const bord = x => x < .64 ? railPoint(x, .256, cote)[1] : point(x, 1, cote)[1];
      for (let i = 0; i < rx.length - 1; i++) for (let j = 0; j < 4; j++) {
        const r = (x, k) => { const a = Math.PI * k / 4; return [x, bord(x) + .001 * Math.sin(a), cote * (.256 + .001 * Math.cos(a))]; };
        const x = (rx[i] + rx[i + 1]) / 2;
        const p = Math.abs(x - raccord) < .0006 ? joints : x > raccord ? blanc : flanc;
        quad(p, r(rx[i], j), r(rx[i], j + 1), r(rx[i + 1], j + 1), r(rx[i + 1], j), [0, 1, 0], 'roule');
      }
      for (const x of [-.20, .90]) for (let j = 0; j < 4; j++) {
        const r = k => [x, bord(x) + .001 * Math.sin(Math.PI * k / 4), cote * (.256 + .001 * Math.cos(Math.PI * k / 4))];
        face(x === -.20 ? flanc : blanc, [x, bord(x), cote * .256], r(j), r(j + 1), [x === -.20 ? -1 : 1, 0, 0], 'bouts-roule');
      }

    }

    // Jonc de diamètre 3 mm, balayé dans le plan de l'ouverture. Les points
    // d'axe sont ceux de l'arche, sans cache à travers l'ouverture.
    for (const { a, b, cote } of bordPlaque.values()) {
      const c = enCreux(b, cote), d = enCreux(a, cote);
      const versPlaque = [(.86 - (a.x + b.x) / 2), 0, -cote * (a.q + b.q) / 2];
      quad(joints, a.p, b.p, c, d, versPlaque, 'chant-plaque');
    }
    const path = [];
    for (const cote of [-1, 1]) {
      const courbe = (cote < 0 ? ARCHE_G : ARCHE_D).slice(0, -1), zp = [];
      for (let i = 0; i < courbe.length - 1; i++) for (let j = 0; j < 4; j++) zp.push(courbe[i][0] + (courbe[i + 1][0] - courbe[i][0]) * j / 4);
      zp.push(.235);
      const ordre = cote < 0 ? zp.slice(1).reverse() : zp;
      for (const z of ordre) path.push(railPoint(.64, z, cote));
    }
    const rings = path.map((p, i) => {
      const tangent = unite(sous(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]));
      const v = unite(croix(tangent, [1, 0, 0]));
      return Array.from({ length: 10 }, (_, j) => plus(p, plus([.0015 * Math.cos(j * Math.PI / 5), 0, 0], fois(v, .0015 * Math.sin(j * Math.PI / 5)))));
    });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < 10; j++) {
      const k = (j + 1) % 10, centre = melange(path[i], path[i + 1], .5);
      const a = rings[i][j], b = rings[i][k], c = rings[i + 1][k], d = rings[i + 1][j];
      quad(jonc, a, b, c, d, sous(fois(plus(plus(a, b), plus(c, d)), .25), centre), 'jonc');
    }
    for (const i of [0, path.length - 1]) for (let j = 0; j < 10; j++) face(jonc, path[i], rings[i][j], rings[i][(j + 1) % 10], [0, 0, i === 0 ? -1 : 1], 'jonc-bouts');

    // Fixations en volumes, jamais un disque noir superposé.
    // Visserie photo, dimensions en millimètres, géométrie en mètres :
    //  - quart de tour : tête Ø 7,6 bombée, fente 1,1 × 1,82 mm réellement
    //    taillée (parois métal, fond sombre), dans une coupelle inox Ø 12,7
    //    à lèvre chanfreinée et cuvette conique ;
    //  - rivet : tête Ø 6,4 à flanc, chanfrein et dôme.
    // `sol` rend le point de la vraie surface sous un point du plan tangent.
    // Le corps reste rigide, calé sur le point le plus haut de son empreinte ;
    // seul le joint sombre épouse la tôle (bord enfoui de 0,25 mm) : ni
    // flottement, ni calque coplanaire. Chaque chanfrein a son propre groupe
    // de lissage, donc une arête franche qui accroche la lumière.
    const R_QUART = .0070, R_RIVET = .0038;
    function fixation(centre, n, sol, quart, index) {
      const u = unite(sous([1, 0, 0], fois(n, n[0]))), v = unite(croix(n, u));
      const g = 'fixation-' + index, N = quart ? 20 : 14, R = quart ? R_QUART : R_RIVET;
      const plan = (r, j) => plus(centre, plus(fois(u, r * Math.cos(2 * Math.PI * j / N)), fois(v, r * Math.sin(2 * Math.PI * j / N))));
      let h0 = 0;
      for (const r of [R, R * .5]) for (let j = 0; j < N; j++) {
        const p = plan(r, j);
        h0 = Math.max(h0, scal(sous(sol(p), p), n));
      }
      const tour = f => Array.from({ length: N }, (_, j) => f(j));
      const rigide = (r, h) => tour(j => plus(plan(r, j), fois(n, h0 + h)));
      const pose = r => tour(j => sous(sol(plan(r, j)), fois(n, .00025)));
      // Orientation attendue : part axiale cn, part radiale cr.
      const vers = (cn, cr) => m => {
        if (!cr) return fois(n, cn);
        const d = sous(m, centre);
        return plus(fois(n, cn), fois(unite(sous(d, fois(n, scal(d, n)))), cr));
      };
      function ruban(p, a, b, dir, nom, ferme = true) {
        for (let i = 0; i < a.length - (ferme ? 0 : 1); i++) {
          const k = (i + 1) % a.length;
          quad(p, a[i], a[k], b[k], b[i], dir(fois(plus(plus(a[i], a[k]), plus(b[k], b[i])), .25)), g + nom);
        }
      }
      if (!quart) {
        ruban(contacts, pose(R_RIVET), rigide(.0031, .00025), vers(1, 1), '-contact');
        const flanc = rigide(.0032, 0), arete = rigide(.0032, .00030), epaule = rigide(.00275, .00080), calotte = rigide(.0015, .00130);
        ruban(rivets, flanc, arete, vers(0, 1), '-flanc');
        ruban(rivets, arete, epaule, vers(1, 1), '-chanfrein');
        ruban(rivets, epaule, calotte, vers(1, .3), '-dome');
        const sommet = plus(centre, fois(n, h0 + .00148));
        for (let j = 0; j < N; j++) face(rivets, sommet, calotte[j], calotte[(j + 1) % N], n, g + '-dome');
        return;
      }
      // Joint de contact sombre, puis coupelle inox.
      const joint = rigide(.0065, .00030);
      ruban(contacts, pose(R_QUART), joint, vers(1, 1), '-contact');
      ruban(contacts, joint, rigide(.0062, .00030), vers(1, 0), '-contact');
      const coupelle = [[.00635, .00010], [.00635, .00100], [.00585, .00150], [.00535, .00150], [.00415, .00075]].map(c => rigide(...c));
      [vers(0, 1), vers(1, 1), vers(1, 0), vers(1, -.6)].forEach((dir, k) => ruban(vis, coupelle[k], coupelle[k + 1], dir, '-coupelle-' + k));
      ruban(contacts, coupelle[4], rigide(.0037, .00075), vers(1, 0), '-ombre');
      // Tête fendue : deux demi-têtes séparées par la fente, verrouillées
      // dans l'axe de la coque à quelques degrés près.
      const angle = .14 * Math.sin(index * 2.4);
      const us = plus(fois(u, Math.cos(angle)), fois(v, Math.sin(angle)));
      const vs = plus(fois(u, -Math.sin(angle)), fois(v, Math.cos(angle)));
      const tete = (s, t, h) => plus(centre, plus(fois(n, h0 + h), plus(fois(us, s), fois(vs, t))));
      const W = .00055, FOND = .00045, M = 8;
      const arc = (r, h, sg) => Array.from({ length: M + 1 }, (_, i) => {
        const a0 = Math.asin(W / r), a = a0 + (Math.PI - 2 * a0) * i / M;
        return tete(r * Math.cos(a), sg * r * Math.sin(a), h);
      });
      const auFond = p => sous(p, fois(n, scal(sous(p, centre), n) - h0 - FOND));
      const pieds = [], bords = [];
      for (const sg of [1, -1]) {
        const pied = arc(.0038, .00022, sg);
        const arcs = [[.0038, .00155], [.00335, .00195], [.0023, .00215], [.0012, .00224]].map(c => arc(c[0], c[1], sg));
        ruban(vis, pied, arcs[0], vers(0, 1), '-tete-flanc', false);
        ruban(vis, arcs[0], arcs[1], vers(1, 1), '-tete-chanfrein', false);
        ruban(vis, arcs[1], arcs[2], vers(1, .2), '-tete-dome', false);
        ruban(vis, arcs[2], arcs[3], vers(1, .1), '-tete-dome', false);
        const sommet = tete(0, sg * W, .00227);
        for (let i = 0; i < M; i++) face(vis, sommet, arcs[3][i], arcs[3][i + 1], n, g + '-tete-dome');
        // Paroi de fente : son arête haute suit le bombé de la tête.
        const haut = [...arcs.map(a => a[0]), sommet, ...arcs.map(a => a[M]).reverse()];
        const bas = haut.map(auFond);
        ruban(vis, haut, bas, () => fois(vs, -sg), '-fente', false);
        pieds.push(pied); bords.push(bas);
      }
      ruban(fonds, bords[0], bords[1], () => n, '-fond-fente', false);
      // Le flanc de tête descend jusqu'au fond de fente aux deux débouchés.
      for (const [e, sens] of [[0, 1], [M, -1]]) {
        const f = e ? bords[0].length - 1 : 0;
        quad(vis, pieds[0][e], pieds[1][e], bords[1][f], bords[0][f], fois(us, sens), g + '-tete-flanc');
      }
    }
    let compteur = 0;
    for (const cote of [-1, 1]) {
      const solRail = p => railPoint(p[0], Math.abs(p[2]), cote);
      const [x, z] = cote < 0 ? [.491387161, .2509684] : [.473953853, .25187665];
      fixation(railPoint(x, z, cote), normaleSurface(railPoint, x, z, cote), solRail, true, compteur++);
      // La paroi intérieure descend sous la coupelle, de y=.51 à .476.
      const solParoi = p => [p[0], p[1], cote * .235];
      const visInterieures = cote < 0
        ? [[.476302500, .496417381], [.326569292, .500895400]]
        : [[.499712293, .484488520], [.296733481, .500909745]];
      for (const [vx, y] of visInterieures) {
        fixation([vx, y, cote * .235], [0, 0, -cote], solParoi, true, compteur++);
      }
      // Rivets du bord de coque : les deux des prolongements, puis trois au
      // même pas de 165 mm dans le cadrage, à l'écart du joint oblique.
      for (const vx of [-.08, .08, .245, .41, .575]) {
        fixation(railPoint(vx, .246, cote), normaleSurface(railPoint, vx, .246, cote), solRail, false, compteur++);
      }
    }
    // Attache de la plaque grise, posée sur son fond abaissé de 1 mm.
    const solPlaque = p => {
      const c = p[2] < 0 ? -1 : 1, q = Math.abs(p[2]) / .256;
      return enCreux({ x: p[0], q, p: point(p[0], q, c) }, c);
    };
    fixation(solPlaque([.867, 0, -.0011]), normaleSurface((x, z, c) => point(x, z / .256, c), .867, .0011, -1), solPlaque, true, compteur++);

    // Même lissage avant séparation rouge/blanc : aucune couture lumineuse
    // aux frontières du décor. Les véritables chants gardent leurs arêtes.
    // Le profil relevé est une ligne brisée : ses pans se voyaient au soleil. La silhouette reste au point près ; la normale,
    // elle, est prise sur une corde de cinq centimètres, comme une tôle formée d'une seule pièce.
    const CORDE = .026;
    const surCapot = (x, z) => {
      const [i, t] = intervalle(x), l = largeurs[i] + (largeurs[i + 1] - largeurs[i]) * t;
      return point(x, Math.min(1, Math.abs(z) / l), z < 0 ? -1 : 1);
    };
    const demiLargeur = x => { const [i, t] = intervalle(x); return largeurs[i] + (largeurs[i + 1] - largeurs[i]) * t; };
    function normaleTole(v) {
      const [x, , z] = v; if (x < .6401 || x > 1.8999) return null;
      const l = demiLargeur(x); if (Math.abs(z) > l - .004) return null;
      if (Math.abs(surCapot(x, z)[1] - v[1]) > .0002) return null;
      const h = Math.min(CORDE, l - Math.abs(z)), m = Math.min(CORDE, x - .64, 1.9 - x) + .0005;
      let a = [0, 0, 0];
      for (const k of [.34, .67, 1]) a = plus(a, fois(sous(surCapot(x, z + h * k), surCapot(x, z - h * k)), 1 / k));
      const n = unite(croix(a, sous(surCapot(x + m, z), surCapot(x - m, z))));
      return n[1] < 0 ? fois(n, -1) : n;
    }
    const seuil = Math.cos(70 * Math.PI / 180);
    for (const f of faces) {
      const normales = f.v.map(v => {
        const tole = f.groupe === 'peau' && f.un[1] > .2 ? normaleTole(v) : null;
        if (tole) return tole;
        let somme = [0, 0, 0];
        for (const autre of groupes.get(f.groupe + ':' + cle(v))) if (scal(f.un, autre.un) >= seuil) somme = plus(somme, autre.n);
        return unite(somme);
      });
      f.p.tri.push([...f.v, ...normales]);
    }
    return pieces.filter(p => p.tri.length);
  }
  // 0.2.512 (15/12/2026) : hauteur de la tôle peinte en (x, z), sections de la peau avant triangulation. voiture.js y
  // assied le pied du saute-vent commun (robe-bulle) : ce fichier est chargé avant lui.
  function dessus(x, z) {
    const [i, t] = intervalle(x), largeur = largeurs[i] + (largeurs[i + 1] - largeurs[i]) * t;
    return point(x, Math.min(1, Math.abs(z) / largeur), z < 0 ? -1 : 1)[1];
  }
  B.poste.coque = { creer, dessus };
})(globalThis.BITUME = globalThis.BITUME || {});



