/* Hélicoptère léger de reportage, dessin original évoquant les années 1980.
 * Mètres : +x avant, +y haut, +z droite ; patins posés sur y = 0.
 * Longueur hors tout au repos : 9 m, de -5.90 à +3.10.
 * creer({niveau: 0}) : détail ; niveau >= 1 : silhouette simplifiée.
 * Repères d'animation (coordonnées monde des sommets, aucune animation ici) :
 *   rotor       : pivot [-0.80, 3.35, 0], axe [0, 1, 0] ;
 *   rotor-queue : pivot [-5.15, 1.98, 0.43], axe [0, 0, 1].
 * La palette imposée ne comprend pas de verre : la verrière est une laque
 * sombre réfléchissante, opaque. Aucun reflet ni éclairage n'est peint dessus.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI, TAU = 2 * PI;
  // Couleurs linéaires, sans marque ni inscription.
  const IVOIRE = [0.72, 0.68, 0.57], ROUGE = [0.42, 0.045, 0.018];
  const VITRE = [0.016, 0.036, 0.047], NOIR = [0.014, 0.017, 0.019];
  const ALU = [0.43, 0.47, 0.48], ACIER = [0.14, 0.16, 0.17];
  const REPERE = [0.69, 0.49, 0.12];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(a[0], a[1], a[2]));

  // Les normales fournies désignent l'extérieur. Les pôles sont triangulés
  // une seule fois ; les faces planes gardent leurs arêtes franches.
  function triangle(piece, a, b, c, na, nb, nc) {
    const f = cross(sub(b, a), sub(c, a));
    if (dot(f, f) < 1e-24) return;
    if (!na) na = nb = nc = unit(f);
    if (dot(f, add(add(na, nb), nc)) < 0) {
      [b, c] = [c, b]; [nb, nc] = [nc, nb];
    }
    piece.tri.push([a.slice(), b.slice(), c.slice(), na.slice(), nb.slice(), nc.slice()]);
  }

  // Peau lissée de sections fermées : moyenne des normales géométriques,
  // indépendante des séparations de couleur ; bouchons plans aux extrémités.
  function anneaux(pieces, rings, centers, choisir) {
    const n = rings[0].length, vertices = rings.flat();
    const normals = vertices.map(() => [0, 0, 0]), faces = [];
    // Un seul winding pour toute la peau, même sur les profils très minces.
    let aire = [0, 0, 0];
    for (let j = 0; j < n; j++) aire = add(aire, cross(sub(rings[0][j], centers[0]), sub(rings[0][(j + 1) % n], centers[0])));
    const inverser = dot(aire, sub(centers[1], centers[0])) < 0;
    function face(a, b, c, section) {
      if (inverser) [b, c] = [c, b];
      const normal = cross(sub(vertices[b], vertices[a]), sub(vertices[c], vertices[a]));
      if (dot(normal, normal) < 1e-24) return;
      const nf = unit(normal);
      // Pondération angulaire : les longues pales ne biaisent pas les
      // normales des bords vers la diagonale de triangulation.
      for (const [i, j, k] of [[a, b, c], [b, c, a], [c, a, b]]) {
        const u = sub(vertices[j], vertices[i]), v = sub(vertices[k], vertices[i]);
        const angle = Math.atan2(Math.hypot(...cross(u, v)), dot(u, v));
        normals[i] = add(normals[i], mul(nf, angle));
      }
      faces.push([a, b, c, section]);
    }
    for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < n; j++) {
      const a = k * n + j, b = k * n + (j + 1) % n;
      face(a, b, b + n, k); face(a, b + n, a + n, k);
    }
    const ns = normals.map(unit);
    for (const [a, b, c, k] of faces) {
      triangle(pieces[choisir ? choisir(k) : 0], vertices[a], vertices[b], vertices[c], ns[a], ns[b], ns[c]);
    }
    for (const k of [0, rings.length - 1]) {
      const normal = k === 0 ? unit(sub(centers[0], centers[1])) : unit(sub(centers[k], centers[k - 1]));
      const piece = pieces[choisir ? choisir(k === 0 ? 0 : k - 1) : 0];
      for (let j = 0; j < n; j++) triangle(piece, centers[k], rings[k][j], rings[k][(j + 1) % n], normal, normal, normal);
    }
  }

  function tube(piece, path, radius, sides) {
    let precedent;
    const rings = path.map((p, i) => {
      const tangent = unit(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]));
      // Transport parallèle : aucune bascule de repère dans les coudes.
      if (!precedent) {
        const axe = [0, 1, 2].sort((a, b) => Math.abs(tangent[a]) - Math.abs(tangent[b]))[0];
        precedent = [0, 0, 0]; precedent[axe] = 1;
      }
      const u = unit(sub(precedent, mul(tangent, dot(precedent, tangent))));
      precedent = u;
      const v = cross(tangent, u), r = Array.isArray(radius) ? radius[i] : radius;
      return Array.from({ length: sides }, (_, j) => {
        const a = j * TAU / sides;
        return add(p, add(mul(u, r * Math.cos(a)), mul(v, r * Math.sin(a))));
      });
    });
    anneaux([piece], rings, path);
  }

  function ellipsoide(piece, center, radii, around, levels) {
    const point = (k, j) => {
      const t = PI * k / levels, a = TAU * (j % around) / around;
      if (k === 0 || k === levels) return [center[0], center[1] + (k === 0 ? radii[1] : -radii[1]), center[2]];
      return [center[0] + radii[0] * Math.sin(t) * Math.cos(a), center[1] + radii[1] * Math.cos(t), center[2] + radii[2] * Math.sin(t) * Math.sin(a)];
    };
    const normal = p => unit(p.map((v, i) => (v - center[i]) / (radii[i] * radii[i])));
    for (let k = 0; k < levels; k++) for (let j = 0; j < around; j++) {
      const a = point(k, j), b = point(k + 1, j), c = point(k + 1, j + 1), d = point(k, j + 1);
      if (k !== levels - 1) triangle(piece, a, b, c, normal(a), normal(b), normal(c));
      if (k !== 0) triangle(piece, a, c, d, normal(a), normal(c), normal(d));
    }
  }

  function boite(piece, center, size) {
    const v = [];
    for (let i = 0; i < 8; i++) v.push(center.map((c, j) => c + ((i >> j) & 1 ? 0.5 : -0.5) * size[j]));
    for (const [a, b, c, d, normal] of [
      [0, 4, 6, 2, [-1, 0, 0]], [1, 3, 7, 5, [1, 0, 0]],
      [0, 1, 5, 4, [0, -1, 0]], [2, 6, 7, 3, [0, 1, 0]],
      [0, 2, 3, 1, [0, 0, -1]], [4, 5, 7, 6, [0, 0, 1]]
    ]) {
      triangle(piece, v[a], v[b], v[c], normal, normal, normal);
      triangle(piece, v[a], v[c], v[d], normal, normal, normal);
    }
  }

  // Profil biconvexe fermé, bord d'attaque arrondi et bord de fuite mince.
  function aile(pieces, stations, chordAxis, thickAxis, fin, choisir) {
    const profile = fin ? [[0.5, 0], [0.34, 0.055], [-0.06, 0.08], [-0.44, 0.035], [-0.5, 0], [-0.44, -0.035], [-0.06, -0.08], [0.34, -0.055]]
      : [[0.5, 0], [0, 0.075], [-0.5, 0], [0, -0.075]];
    const rings = stations.map(s => profile.map(([a, b]) => add(s.p, add(mul(chordAxis, a * s.c), mul(thickAxis, b * s.c * (s.e || 1) + a * s.c * (s.pas || 0))))));
    anneaux(pieces, rings, stations.map(s => s.p), choisir);
  }

  // Cabine commune à tous les niveaux : ovoïde à nez rond et arrière effilé.
  function cabine(t, a) {
    const s = Math.sin(t), c = Math.cos(t), cy = 1.65 + 0.13 * s * s + 0.04 * c;
    if (t === 0) return { p: [3.1, 1.69, 0], n: [1, 0, 0] };
    if (t === PI) return { p: [-2.3, 1.61, 0], n: [-1, 0, 0] };
    const ry = 0.94 * s * (1 + 0.10 * c), rz = 0.87 * s * (1 + 0.25 * c);
    const dy = 0.26 * s * c - 0.04 * s;
    const dry = 0.94 * (c + 0.1 * (c * c - s * s)), drz = 0.87 * (c + 0.25 * (c * c - s * s));
    const ca = Math.cos(a), sa = Math.sin(a);
    const dt = [-2.7 * s, dy + dry * ca, drz * sa], da = [0, -ry * sa, rz * ca];
    return { p: [0.4 + 2.7 * c, cy + ry * ca, rz * sa], n: unit(cross(dt, da)) };
  }

  B.poste['helicoptere'] = {
    creer(options) {
      const fin = !(options && Number.isFinite(options.niveau) && options.niveau >= 1);
      const pieces = [];
      function piece(nom, mat, couleur, groupe) {
        const p = { nom: 'poste-helicoptere-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: groupe || 'helicoptere' };
        pieces.push(p); return p;
      }
      const coque = piece('fuselage-ivoire', 17, IVOIRE);
      const bande = piece('fuselage-bande-rouge', 16, ROUGE);
      const verre = piece('verriere-bulle', 16, VITRE);
      const nt = fin ? 32 : 10, na = fin ? 36 : 12;
      for (let k = 0; k < nt; k++) for (let j = 0; j < na; j++) {
        const t0 = PI * k / nt, t1 = PI * (k + 1) / nt, a0 = TAU * j / na, a1 = TAU * ((j + 1) % na) / na;
        const am = TAU * (j + 0.5) / na, c = Math.cos(am);
        const p = k < nt / 2 && c > -0.5 ? verre : c < -0.5 && c > -0.88 ? bande : coque;
        const a = cabine(t0, a0), b = cabine(t1, a0), d = cabine(t0, a1), e = cabine(t1, a1);
        if (k !== nt - 1) triangle(p, a.p, b.p, e.p, a.n, b.n, e.n);
        if (k !== 0) triangle(p, a.p, e.p, d.p, a.n, e.n, d.n);
      }

      const cadre = piece('verriere-montants', 17, IVOIRE);
      const joint = fin ? piece('verriere-joints', 7.25, NOIR) : null;
      const steps = fin ? 14 : 4;
      function contour(fn) {
        const samples = Array.from({ length: steps + 1 }, (_, i) => fn(i / steps));
        function position(s, offset) {
          const p = add(s.p, mul(s.n, offset));
          p[0] = Math.min(p[0], 3.07); // joint rentré derrière le bombé du nez
          return p;
        }
        if (joint) tube(joint, samples.map(s => position(s, 0.004)), 0.024, 6);
        tube(cadre, samples.map(s => position(s, 0.020)), fin ? 0.014 : 0.020, fin ? 6 : 4);
      }
      contour(u => cabine(PI / 2, (u * 2 - 1) * 2 * PI / 3));
      for (const s of [-1, 1]) contour(u => cabine(u * PI / 2, s * 2 * PI / 3));
      contour(u => cabine(u * PI / 2, 0));

      const poutre = piece('poutre-fuselee', 17, IVOIRE);
      const sections = fin ? [[-1.45, 1.68, 0.48, 0.50], [-2.05, 1.69, 0.36, 0.32], [-2.85, 1.78, 0.21, 0.23], [-3.75, 1.86, 0.16, 0.17], [-4.70, 1.94, 0.12, 0.12], [-5.45, 1.98, 0.09, 0.09]]
        : [[-1.45, 1.68, 0.48, 0.50], [-2.05, 1.69, 0.36, 0.32], [-2.85, 1.78, 0.21, 0.23], [-4.70, 1.94, 0.12, 0.12], [-5.45, 1.98, 0.09, 0.09]];
      const centers = sections.map(s => [s[0], s[1], 0]);
      anneaux([poutre], sections.map(s => Array.from({ length: fin ? 20 : 6 }, (_, j) => {
        const a = TAU * j / (fin ? 20 : 6); return [s[0], s[1] + s[2] * Math.cos(a), s[3] * Math.sin(a)];
      })), centers);

      const capot = piece('capot-moteur', 16, ROUGE);
      ellipsoide(capot, [-0.74, 2.38, 0], [1.18, 0.43, 0.52], fin ? 24 : 8, fin ? 12 : 4);
      const mecanique = piece('mecanique-fixe', 1.125, ALU);
      tube(mecanique, [[-0.8, 2.70, 0], [-0.8, 3.31, 0]], 0.068, fin ? 16 : 6);
      const soufflet = piece('transmission-soufflet', 7.25, NOIR);
      tube(soufflet, [[-0.8, 2.78, 0], [-0.8, 3.02, 0]], 0.17, fin ? 20 : 6);

      const patins = piece('patins-tubes', 1.125, ALU);
      for (const side of [-1, 1]) {
        const z = side * 1.10;
        const path = fin ? [[-2.0, 0.14, z], [-1.88, 0.065, z], [-1.65, 0.045, z], [0, 0.045, z], [1.54, 0.045, z], [1.89, 0.075, z], [2.16, 0.17, z], [2.32, 0.32, z]]
          : [[-2.0, 0.14, z], [-1.65, 0.045, z], [0, 0.045, z], [1.54, 0.045, z], [2.32, 0.32, z]];
        tube(patins, path, 0.045, fin ? 12 : 4);
      }
      const supports = piece('patins-traverses', 17, IVOIRE);
      for (const x of [-0.95, 1.25]) {
        tube(supports, [[x, 0.12, -1.10], [x, 0.72, -0.75], [x, 0.90, -0.45], [x, 0.90, 0.45], [x, 0.72, 0.75], [x, 0.12, 1.10]], 0.052, fin ? 8 : 4);
      }

      const derive = piece('derive-ivoire', 17, IVOIRE), deriveBout = piece('derive-sommet-rouge', 16, ROUGE);
      const df = fin ? [
        { p: [-5.48, 1.28, 0], c: 0.46 }, { p: [-5.26, 1.70, 0], c: 1.05 },
        { p: [-5.42, 2.30, 0], c: 0.82 }, { p: [-5.66, 2.88, 0], c: 0.48 }, { p: [-5.70, 2.96, 0], c: 0.40 }
      ] : [{ p: [-5.48, 1.28, 0], c: 0.46 }, { p: [-5.26, 1.70, 0], c: 1.05 }, { p: [-5.66, 2.88, 0], c: 0.48 }, { p: [-5.70, 2.96, 0], c: 0.40 }];
      aile([derive, deriveBout], df, [1, 0, 0], [0, 0, 1], fin, k => k === df.length - 2 ? 1 : 0);
      const stabilisateur = piece('stabilisateurs', 16, ROUGE);
      for (const s of [-1, 1]) aile([stabilisateur], [
        { p: [-3.87, 1.90, s * 0.08], c: 0.67 }, { p: [-4.03, 1.91, s * 1.08], c: 0.37 }
      ], [1, 0, 0], [0, 1, 0], fin);

      const moyeu = piece('rotor-moyeu', 1.125, ACIER, 'rotor');
      ellipsoide(moyeu, [-0.8, 3.35, 0], [0.22, fin ? 0.08 : 0.105, 0.23], fin ? 16 : 6, fin ? 8 : 4);
      const pales = piece('rotor-pales', 17, [0.035, 0.040, 0.043], 'rotor');
      const bouts = piece('rotor-bouts-jaunes', 17, REPERE, 'rotor');
      for (const s of [-1, 1]) {
        tube(moyeu, [[-0.8, 3.35, s * 0.08], [-0.8, 3.35, s * 0.44]], 0.065, fin ? 10 : 4);
        const spans = fin ? [0.34, 0.64, 1.6, 2.8, 3.65, 3.90] : [0.34, 3.65, 3.90];
        aile([pales, bouts], spans.map(r => ({ p: [-0.8 - s * 0.03 * r, 3.35 - 0.035 * (r / 3.9) ** 2, s * r], c: 0.29 - 0.045 * r / 3.9, e: 0.7, pas: 0.075 })), [s, 0, 0], [0, 1, 0], fin, k => k === spans.length - 2 ? 1 : 0);
      }

      tube(mecanique, [[-5.15, 1.98, 0], [-5.15, 1.98, 0.43]], 0.057, fin ? 12 : 4);
      const queueHub = piece('rotor-queue-moyeu', 1.25, ALU, 'rotor-queue');
      ellipsoide(queueHub, [-5.15, 1.98, 0.43], [0.10, 0.10, 0.07], fin ? 12 : 6, fin ? 8 : 3);
      const queuePales = piece('rotor-queue-pales', 17, NOIR, 'rotor-queue');
      const queueBouts = piece('rotor-queue-bouts', 17, IVOIRE, 'rotor-queue');
      for (const s of [-1, 1]) {
        const spans = [0.075, 0.58, 0.75];
        aile([queuePales, queueBouts], spans.map(r => ({ p: [-5.15 + s * r, 1.98, 0.43], c: 0.14 - 0.025 * r, e: 0.85, pas: 0.12 })), [0, s, 0], [0, 0, 1], fin, k => k === 1 ? 1 : 0);
      }

      const camera = piece('camera-boule', 17, IVOIRE);
      ellipsoide(camera, [1.65, 0.53, 0], [0.34, 0.34, 0.34], fin ? 24 : 8, fin ? 14 : 4);
      const cameraSupport = piece('camera-fourche', 1.125, ACIER);
      for (const s of [-1, 1]) tube(cameraSupport, [[1.48, 1.00, s * 0.25], [1.48, 0.62, s * 0.37], [1.65, 0.53, s * 0.32]], 0.035, fin ? 8 : 4);
      const objectif = piece('camera-objectif-cerclage', 7.375, NOIR);
      tube(objectif, [[1.92, 0.50, 0], [2.07, 0.50, 0]], 0.154, fin ? 24 : 8);
      const lentille = piece('camera-lentille', 1.25, [0.012, 0.025, 0.038]);
      tube(lentille, [[2.071, 0.50, 0], [2.082, 0.50, 0]], 0.119, fin ? 24 : 8);

      if (fin) {
        const coutures = piece('portes-joints', 7.25, NOIR);
        for (const s of [-1, 1]) {
          const path = Array.from({ length: 14 }, (_, i) => {
            const v = cabine(1.11, s * (2 * PI / 3) * i / 13); return add(v.p, mul(v.n, 0.01));
          });
          tube(coutures, path, 0.012, 5);
        }
        const details = piece('ferrures', 1.125, ALU);
        // Chape et tourillons de la caméra ; garde au ventre de la cabine.
        boite(cameraSupport, [1.48, 0.96, 0], [0.20, 0.09, 0.56]);
        tube(moyeu, [[-0.8, 3.422, 0], [-0.8, 3.455, 0]], 0.11, 12);
        for (const s of [-1, 1]) {
          tube(cameraSupport, [[1.65, 0.53, s * 0.28], [1.65, 0.53, s * 0.38]], 0.080, 12);
          tube(details, [[1.65, 0.53, s * 0.381], [1.65, 0.53, s * 0.397]], 0.033, 6);
          tube(moyeu, [[-0.8, 3.35, s * 0.25], [-0.8, 3.35, s * 0.38]], 0.084, 8);
          tube(details, [[0.73, 1.49, s * 0.84], [0.73, 1.53, s * 0.91], [1.03, 1.53, s * 0.91], [1.03, 1.49, s * 0.84]], 0.017, 6);
          for (const x of [0.52, 1.45]) boite(details, [x, 1.39, s * 0.79], [0.15, 0.045, 0.055]);
          boite(piece('marche-antiderapante-' + (s < 0 ? 'gauche' : 'droite'), 7.25, NOIR), [0.95, 0.11, s * 1.10], [0.52, 0.035, 0.13]);
        }
        tube(details, [[-1.52, 2.04, 0], [-2.85, 2.015, 0], [-4.70, 2.075, 0], [-5.15, 2.10, 0]], 0.018, 6);
        const grille = piece('capot-aerations', 7, NOIR);
        for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
          const x = -1.30 + i * 0.135, u = (x + 0.74) / 1.18;
          const z = s * (0.52 * Math.sqrt(1 - u * u - (0.04 / 0.43) ** 2) + 0.003);
          boite(grille, [x, 2.42, z], [0.040, 0.11, 0.017]);
        }
        const echappement = piece('echappement', 1.125, ACIER);
        tube(echappement, [[-1.42, 2.50, 0.20], [-1.78, 2.54, 0.20]], 0.11, 16);
        const bouche = piece('echappement-interieur', 7, NOIR);
        tube(bouche, [[-1.781, 2.54, 0.20], [-1.79, 2.541, 0.20]], 0.084, 16);
        const fixations = piece('rivets', 1.125, ALU);
        for (const s of [-1, 1]) for (let i = 1; i < 12; i++) {
          const v = cabine(i * PI / 24, s * 2.23), p = add(v.p, mul(v.n, 0.009));
          ellipsoide(fixations, p, [0.011, 0.011, 0.011], 6, 3);
        }
        const tringlerie = piece('rotor-biellettes', 1.25, ALU, 'rotor');
        for (const s of [-1, 1]) tube(tringlerie, [[-0.94, 3.12, s * 0.15], [-0.91, 3.34, s * 0.34]], 0.016, 6);
        tube(details, [[-1.5, 1.50, -0.42], [-1.95, 1.13, -0.43]], [0.012, 0.006], 6);
        const balise = piece('balise-rouge', 16, [0.55, 0.015, 0.008]);
        ellipsoide(balise, [-5.68, 2.992, 0], [0.065, 0.04, 0.052], 10, 6);
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
