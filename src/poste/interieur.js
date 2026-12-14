/* Intérieur bas de la monoplace : mètres, x avant / y haut / z droite.
 * Référence 05 : les genoux se devinent sous les branches du volant ; bassin,
 * chaussures et pédalier sont largement occultés. Les cotes priment sur leur
 * visibilité. La consigne « groupe caisse » s'applique à toutes ces pièces.
 * Géométrie autonome : aucun enregistrement moteur, aucune texture importée.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = Math.PI * 2;
  const add = (a, b) => a.map((v, k) => v + b[k]);
  const sub = (a, b) => a.map((v, k) => v - b[k]);
  const mul = (a, s) => a.map(v => v * s);
  const dot = (a, b) => a.reduce((v, q, k) => v + q * b[k], 0);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(...a));
  const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
  const bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));

  // Hermite monotone : aucun dépassement des sections, même au sommet du genou.
  function profil(sections, x) {
    let i = 0;
    while (i < sections.length - 2 && x > sections[i + 1][0]) i++;
    const a = sections[i], b = sections[i + 1], h = b[0] - a[0];
    const t = Math.max(0, Math.min(1, (x - a[0]) / h));
    const pente = (j, k) => {
      if (j === 0) return (sections[1][k] - sections[0][k]) / (sections[1][0] - sections[0][0]);
      if (j === sections.length - 1) return (sections[j][k] - sections[j - 1][k]) / (sections[j][0] - sections[j - 1][0]);
      const ha = sections[j][0] - sections[j - 1][0], hb = sections[j + 1][0] - sections[j][0];
      const da = (sections[j][k] - sections[j - 1][k]) / ha, db = (sections[j + 1][k] - sections[j][k]) / hb;
      if (da * db <= 0) return 0;
      return 3 * (ha + hb) / ((2 * hb + ha) / da + (hb + 2 * ha) / db);
    };
    return a.map((v, k) => k === 0 ? x : (2 * t ** 3 - 3 * t * t + 1) * v
      + (t ** 3 - 2 * t * t + t) * h * pente(i, k)
      + (-2 * t ** 3 + 3 * t * t) * b[k] + (t ** 3 - t * t) * h * pente(i + 1, k));
  }

  function face(piece, a, b, c, na, nb, nc) {
    if (dot(cross(sub(b, a), sub(c, a)), add(add(na, nb), nc)) < 0) {
      [b, c] = [c, b]; [nb, nc] = [nc, nb];
    }
    piece.tri.push([a.slice(), b.slice(), c.slice(), na.slice(), nb.slice(), nc.slice()]);
  }

  // Dérivées de la vraie surface, plis inclus ; la couture angulaire est lissée.
  function enveloppe(piece, longueur, tour, point, centre) {
    const rings = [], normals = [], epsilon = 1e-5;
    for (let i = 0; i <= longueur; i++) {
      const t = i / longueur, lo = Math.max(0, t - epsilon), hi = Math.min(1, t + epsilon);
      const ring = [], nn = [];
      for (let j = 0; j < tour; j++) {
        const a = j / tour * TAU, p = point(t, a);
        const dt = sub(point(hi, a), point(lo, a));
        const da = sub(point(t, a + epsilon), point(t, a - epsilon));
        let n = unit(cross(da, dt));
        if (dot(n, sub(p, centre(t))) < 0) n = mul(n, -1);
        ring.push(p); nn.push(n);
      }
      rings.push(ring); normals.push(nn);
    }
    for (let i = 0; i < longueur; i++) for (let j = 0; j < tour; j++) {
      const k = (j + 1) % tour, a = rings[i], b = rings[i + 1], na = normals[i], nb = normals[i + 1];
      face(piece, a[j], a[k], b[k], na[j], na[k], nb[k]);
      face(piece, a[j], b[k], b[j], na[j], nb[k], nb[j]);
    }
    for (const end of [0, longueur]) {
      const t = end / longueur, c = centre(t);
      const dehors = mul(sub(centre(Math.min(1, t + epsilon)), centre(Math.max(0, t - epsilon))), end === 0 ? -1 : 1);
      let n = [0, 0, 0];
      for (let j = 0; j < tour; j++) n = add(n, cross(sub(rings[end][j], c), sub(rings[end][(j + 1) % tour], c)));
      n = unit(n);
      if (dot(n, dehors) < 0) n = mul(n, -1);
      for (let j = 0; j < tour; j++) face(piece, c, rings[end][j], rings[end][(j + 1) % tour], n, n, n);
    }
  }

  function tube(piece, route, rayon, longueur = 14, tour = 8) {
    const at = t => {
      const s = profil(route, t);
      return [s[1], s[2], s[3]];
    };
    const point = (t, a) => {
      const c = at(t), d = unit(sub(at(Math.min(1, t + 1e-5)), at(Math.max(0, t - 1e-5))));
      const ref = Math.abs(d[2]) < .9 ? [0, 0, 1] : [0, 1, 0];
      const u = unit(cross(ref, d)), v = cross(d, u), r = typeof rayon === 'function' ? rayon(t) : rayon;
      return add(c, add(mul(u, r * Math.cos(a)), mul(v, r * Math.sin(a))));
    };
    enveloppe(piece, longueur, tour, point, at);
  }

  function segment(piece, a, b, r, tour = 12) {
    tube(piece, [[0, ...a], [1, ...b]], r, 1, tour);
  }

  B.poste['interieur'] = {
    creer(options) {
      // Pose fixe : les options de l'assembleur ne déplacent pas les ancrages.
      const pieces = [];
      const piece = (nom, mat, couleur) => {
        const p = { nom: 'poste-interieur-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'caisse' };
        pieces.push(p); return p;
      };
      const tissu = [.030, .026, .024], couture = [.038, .032, .028];
      // Davantage d'anneaux sur les plis visibles, sans alourdir les hanches cachées.
      const abscisses = [.285, .340, .405, .470, .525, .570, .600, .625, .644, .657,
        .671, .682, .694, .710, .730, .750, .762, .773, .784, .800, .819, .833,
        .846, .863, .887, .920, .959, 1.000, 1.035, 1.070, 1.100];
      const xJambe = t => {
        const v = t * (abscisses.length - 1), i = Math.min(abscisses.length - 2, Math.floor(v));
        return abscisses[i] + (abscisses[i + 1] - abscisses[i]) * (v - i);
      };
      for (const side of [-1, 1]) {
        const suffix = side < 0 ? 'g' : 'd';
        // Hanche, cuisse, rotule, mollet puis cheville ; aucun bras ajouté.
        const sections = [
          [.285, .239, .068, .042, .058], [.340, .260, .073, .052, .061],
          [.430, .292, .081, .059, .063], [.540, .326, .087, .060, .062],
          [.650, .349, .090, .058, .058], [.730, .360, .089, .052, .053],
          [.790, .345, .086, .050, .050], [.860, .300, .082, .046, .046],
          [.950, .242, .077, .039, .040], [1.035, .201, .072, .029, .032],
          [1.100, .185, .070, .025, .028]
        ];
        const centre = t => {
          const s = profil(sections, xJambe(t));
          return [s[0], s[1], side * s[2]];
        };
        const peau = (t, angle) => {
          const x = xJambe(t), s = profil(sections, x), a = side * angle;
          // Plis obliques comprimés derrière le genou ; relief de 0,5 à 3 mm.
          const plis = .0026 * bell(x, .665 + .011 * Math.sin(a + .7), .016)
            - .0015 * bell(x, .687 + .009 * Math.sin(a + .7), .012)
            + .0021 * bell(x, .765 + .010 * Math.sin(a - .8), .014)
            + .0013 * bell(x, .838 + .012 * Math.sin(2 * a), .017)
            + .0007 * Math.sin(5 * a + x * 32 + side) * bell(x, .59, .25);
          const ry = s[3] + plis, rz = s[4] + plis * .7;
          return [x, s[1] + ry * Math.cos(a), side * (s[2] + rz * Math.sin(a))];
        };
        enveloppe(piece('jambe-' + suffix, 29.125, tissu), 30, 28, peau, centre);
        const seam = piece('couture-' + suffix, 29.125, couture);
        const route = [];
        for (let i = 0; i <= 16; i++) {
          const t = .09 + .84 * i / 16;
          const p = peau(t, side * 1.09);
          p[1] += .00055;
          route.push([i / 16, ...p]);
        }
        tube(seam, route, .00065, 24, 5);

        const chaussure = [
          [1.025, .185, .070, .026, .028], [1.065, .188, .070, .039, .032],
          [1.105, .174, .070, .048, .035], [1.150, .151, .071, .032, .036],
          [1.205, .143, .072, .023, .034], [1.238, .141, .072, .009, .020]
        ];
        const bootCentre = t => {
          const s = profil(chaussure, 1.025 + .213 * t); return [s[0], s[1], side * s[2]];
        };
        const bootPoint = (t, a) => {
          const s = profil(chaussure, 1.025 + .213 * t);
          const pli = .0012 * Math.sin(45 * s[0] + 2 * a) * bell(s[0], 1.08, .045);
          return [s[0], s[1] + (s[3] + pli) * Math.cos(a), side * (s[2] + s[4] * Math.sin(a))];
        };
        enveloppe(piece('bottine-' + suffix, 28, [.019, .017, .015]), 12, 20, bootPoint, bootCentre);
        // Liseré de semelle étroit, sans marquage ni lacets clairs dans l'ombre.
        const sole = piece('semelle-' + suffix, 7.25, [.012, .011, .010]);
        const soleRoute = [];
        for (let i = 0; i <= 12; i++) {
          const t = .12 + .84 * i / 12, s = profil(chaussure, 1.025 + .213 * t);
          soleRoute.push([i / 12, s[0], Math.max(.114, s[1] - s[3] * .75), side * (s[2] + s[4] * .64)]);
        }
        tube(sole, soleRoute, .0014, 12, 5);

        tube(piece('chassis-' + suffix, 17, [.035, .033, .029]), [
          [0, .232, .166, side * .166], [.24, .48, .239, side * .167],
          [.56, .80, .307, side * .164], [.84, 1.08, .284, side * .159],
          [1, 1.226, .236, side * .153]
        ], .009, 14, 12);
      }

      const bassinSections = [[.220, .228, .015, .034, .078], [.270, .237, 0, .046, .121],
        [.330, .250, 0, .049, .123], [.388, .263, 0, .034, .102]];
      const bassinCentre = t => { const s = profil(bassinSections, .220 + .168 * t); return [s[0], s[1], s[2]]; };
      enveloppe(piece('bassin', 29.125, tissu), 6, 16, (t, a) => {
        const s = profil(bassinSections, .220 + .168 * t);
        return [s[0], s[1] + s[3] * Math.cos(a), s[2] + s[4] * Math.sin(a)];
      }, bassinCentre);

      // Partie basse de la colonne : l'accouplement du moyeu reste au volant.
      const axeA = [.486, .408, 0], axeB = [1.071, .266, 0];
      segment(piece('colonne-arbre', 1.125, [.058, .053, .046]), axeA, axeB, .0095, 16);
      const colonne = piece('colonne-manchons', 17, [.022, .021, .019]);
      for (const t of [.18, .77]) segment(colonne, mix(axeA, axeB, t - .025), mix(axeA, axeB, t + .025), .013, 14);
      const bagues = piece('colonne-bagues', 1.125, [.10, .09, .075]);
      for (const t of [.145, .215, .735, .805]) segment(bagues, mix(axeA, axeB, t - .004), mix(axeA, axeB, t + .004), .0133, 10);

      const cables = piece('cables-gaines', 7.25, [.013, .012, .011]);
      const routeCableG = [[0, .50, .329, -.154], [.24, .66, .315, -.152], [.48, .84, .272, -.147],
        [.73, 1.00, .228, -.136], [1, 1.183, .157, -.111]];
      tube(cables, routeCableG, .0032, 18, 6);
      tube(cables, [[0, .49, .320, -.143], [.30, .71, .300, -.144], [.65, .96, .231, -.129],
        [1, 1.192, .173, -.089]], .0025, 18, 6);
      tube(cables, [[0, .49, .169, .139], [.23, .65, .168, .142], [.55, .91, .184, .137],
        [.80, 1.08, .192, .124], [1, 1.212, .195, .116]], .003, 18, 6);
      const attaches = piece('colliers-gaines', 17, [.044, .040, .033]);
      for (const t of [.195, .45, .73]) {
        // Même centre et même tangente que la gaine, sans collier flottant.
        const a = profil(routeCableG, t - .0045).slice(1), b = profil(routeCableG, t + .0045).slice(1);
        segment(attaches, a, b, .0044, 8);
      }

      const soufflet = piece('gaine-levier-soufflet', 7.375, [.018, .016, .014]);
      const levierCentre = t => [.605 + .025 * t, .140 + .160 * t, .144 - .004 * t];
      enveloppe(soufflet, 28, 12, (t, a) => {
        const c = levierCentre(t), r = .022 * (1 - t) + .008 * t;
        const pli = .0026 * Math.sin(t * TAU * 7) * Math.sin(Math.PI * t);
        return [c[0] + (r + pli) * Math.cos(a), c[1], c[2] + (r + pli) * Math.sin(a)];
      }, levierCentre);
      const socle = piece('gaine-levier-embase', 17, [.026, .024, .021]);
      segment(socle, [.605, .135, .144], [.605, .141, .144], .025, 16);

      const pedalier = piece('pedalier-platines', 1.125, [.15, .137, .116]);
      const grips = piece('pedalier-patins', 7.25, [.014, .013, .012]);
      for (const s of [-1, 1]) {
        const z = s * .071;
        const center = t => [1.219 + .012 * t, .208, z];
        enveloppe(pedalier, 3, 16, (t, a) => {
          const c = center(t), bevel = .88 + .12 * Math.sin(Math.PI * t);
          const q = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .45;
          const r = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .45;
          return [c[0] + q * .006, c[1] + q * .040 * bevel, c[2] + r * .023 * bevel];
        }, center);
        for (let i = 0; i < 4; i++) {
          const y = .183 + i * .016, x = 1.218 + (y - .208) * .15;
          segment(grips, [x, y, z - .016], [x, y, z + .016], .0016, 6);
        }
      }
      const supports = piece('pedalier-supports', 17, [.033, .030, .026]);
      segment(supports, [1.215, .146, -.116], [1.215, .146, .116], .005, 10);
      for (const s of [-1, 1]) segment(supports, [1.214, .146, s * .071], [1.226, .209, s * .071], .004, 10);
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
