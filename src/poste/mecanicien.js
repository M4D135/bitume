/* BITUME — mécanicien de stand original, mètres, x avant / y haut / z droite.
 * creer({ pose: 0|1|2, niveau: 0|1 }) : debout / accroupi / signal du bras droit.
 * Hauteur avec casquette : 1,780 m. Cuisse 0,430, tibia 0,420, bras 0,300,
 * avant-bras 0,255 m. Les poses sont exclusivement des transformations rigides.
 * L'image 02 de FerroView guide les matières : elle ne contient pas de personnage.
 * Couleurs linéaires ; aucun éclairage, texture ou ressource précalculé dans le modèle.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI, TAU = 2 * PI;
  const TEINTES = {
    toile: [0.023, 0.030, 0.039], renfort: [0.018, 0.024, 0.030],
    couture: [0.043, 0.050, 0.057], col: [0.012, 0.017, 0.022],
    gant: [0.065, 0.058, 0.046], gantCouture: [0.087, 0.078, 0.062],
    chaussure: [0.021, 0.019, 0.017], semelle: [0.011, 0.013, 0.015],
    peau: [0.43, 0.255, 0.164], levre: [0.245, 0.107, 0.071],
    ombre: [0.035, 0.023, 0.017], cheveux: [0.037, 0.027, 0.020],
    metal: [0.23, 0.24, 0.25]
  };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function unit(a) {
    const l = Math.hypot(a[0], a[1], a[2]);
    return l > 1e-14 ? mul(a, 1 / l) : [0, 1, 0];
  }
  function frame(o, direction, avant) {
    const y = unit(direction), h = avant || [1, 0, 0];
    let x = sub(h, mul(y, dot(h, y)));
    if (dot(x, x) < 1e-10) x = cross(y, [0, 0, 1]);
    x = unit(x);
    return { o, x, y, z: unit(cross(x, y)) };
  }
  function incline(o, a) {
    return frame(o, [Math.sin(a), Math.cos(a), 0]);
  }
  function rotate(f, p) {
    return [f.x[0] * p[0] + f.y[0] * p[1] + f.z[0] * p[2],
      f.x[1] * p[0] + f.y[1] * p[1] + f.z[1] * p[2],
      f.x[2] * p[0] + f.y[2] * p[1] + f.z[2] * p[2]];
  }
  const point = (f, p) => add(f.o, rotate(f, p));

  // Maillage fermé indexé : les normales sont moyennées sur les vrais voisins,
  // y compris à la couture angulaire. Aucune normale indépendante par triangle.
  function mesh(v, faces) { return { v, faces }; }
  function capConcave(v, bord, n) {
    const contour = Array.from({ length: n }, (_, i) => bord + i), faces = [];
    const aire = (a, b, c) => (v[b][0] - v[a][0]) * (v[c][2] - v[a][2])
      - (v[b][2] - v[a][2]) * (v[c][0] - v[a][0]);
    while (contour.length > 3) {
      let coupe = false;
      for (let i = 0; i < contour.length; i++) {
        const a = contour[(i + contour.length - 1) % contour.length], b = contour[i];
        const c = contour[(i + 1) % contour.length];
        if (aire(a, b, c) <= 1e-14) continue;
        const occupe = contour.some(p => p !== a && p !== b && p !== c
          && aire(a, b, p) >= -1e-14 && aire(b, c, p) >= -1e-14 && aire(c, a, p) >= -1e-14);
        if (occupe) continue;
        faces.push([a, b, c]); contour.splice(i, 1); coupe = true; break;
      }
      if (!coupe) throw new Error('Contour de poche non triangulable');
    }
    faces.push(contour.slice());
    return faces;
  }
  function rings(sections, concave) {
    const n = sections[0].length, v = sections.flat(), faces = [];
    for (let j = 0; j < sections.length - 1; j++) for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, a = j * n + i, b = a + n;
      const c = (j + 1) * n + k, d = j * n + k;
      faces.push([a, b, c], [a, c, d]);
    }
    for (const top of [false, true]) {
      const offset = top ? (sections.length - 1) * n : 0;
      const centre = [0, 0, 0];
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) centre[k] += v[offset + i][k] / n;
      // Le couvercle a son propre anneau : son bord ne doit pas tirer les
      // normales des flancs, surtout pour les gants et les panneaux très fins.
      const bord = v.length;
      for (let i = 0; i < n; i++) v.push(v[offset + i].slice());
      if (concave) {
        // Une poche épousant le thorax a une section en croissant. Son centre
        // moyen est extérieur : un éventail retournerait une partie du cap.
        for (const [a, b, c] of capConcave(v, bord, n)) faces.push(top ? [c, b, a] : [a, b, c]);
        continue;
      }
      const c = v.length; v.push(centre);
      for (let i = 0; i < n; i++) {
        const a = bord + i, b = bord + (i + 1) % n;
        faces.push(top ? [c, b, a] : [c, a, b]);
      }
    }
    return mesh(v, faces);
  }
  // Profil [y, rayon avant/arrière, demi-largeur, centre x, centre z].
  function loft(profil, n, sculpter, concave) {
    return rings(profil.map((p, j) => Array.from({ length: n }, (_, i) => {
      const a = TAU * i / n;
      const q = [(p[3] || 0) + p[1] * Math.cos(a), p[0], (p[4] || 0) + p[2] * Math.sin(a)];
      return sculpter ? sculpter(q, a, j, p) : q;
    })), concave);
  }
  function ellipsoid(c, r, n, etages) {
    const v = [[c[0], c[1] - r[1], c[2]]], faces = [];
    for (let j = 1; j < etages; j++) {
      const a = -PI / 2 + PI * j / etages;
      for (let i = 0; i < n; i++) {
        const b = TAU * i / n;
        v.push([c[0] + r[0] * Math.cos(a) * Math.cos(b),
          c[1] + r[1] * Math.sin(a), c[2] + r[2] * Math.cos(a) * Math.sin(b)]);
      }
    }
    const sommet = v.length; v.push([c[0], c[1] + r[1], c[2]]);
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      faces.push([0, 1 + i, 1 + k]);
      for (let j = 0; j < etages - 2; j++) {
        const a = 1 + j * n + i, b = a + n, cc = 1 + (j + 1) * n + k, d = 1 + j * n + k;
        faces.push([a, b, cc], [a, cc, d]);
      }
      const offset = 1 + (etages - 2) * n;
      faces.push([sommet, offset + k, offset + i]);
    }
    return mesh(v, faces);
  }
  function tube(path, radius, n) {
    let orientation;
    return rings(path.map((p, j) => {
      const tangent = sub(path[Math.min(j + 1, path.length - 1)], path[Math.max(0, j - 1)]);
      const initial = Math.abs(unit(tangent)[2]) < .9 ? [0, 0, 1] : [1, 0, 0];
      const f = frame(p, tangent, orientation || initial);
      orientation = f.x;
      const r = Array.isArray(radius) ? radius[j] : radius;
      return Array.from({ length: n }, (_, i) => point(f, [r * Math.cos(TAU * i / n), 0, r * Math.sin(TAU * i / n)]));
    }));
  }
  // Abscisse avant du maillage à (y,z). Utilisée pour coudre les détails sur
  // la surface réelle, sans lignes flottantes ni aplats au-dessus du tissu.
  function devant(geometry, y, z) {
    let x = -Infinity;
    for (const [ia, ib, ic] of geometry.faces) {
      const a = geometry.v[ia], b = geometry.v[ib], c = geometry.v[ic];
      const d = (b[2] - c[2]) * (a[1] - c[1]) + (c[1] - b[1]) * (a[2] - c[2]);
      if (Math.abs(d) < 1e-14) continue;
      const u = ((b[2] - c[2]) * (y - c[1]) + (c[1] - b[1]) * (z - c[2])) / d;
      const v = ((c[2] - a[2]) * (y - c[1]) + (a[1] - c[1]) * (z - c[2])) / d;
      if (u >= -1e-9 && v >= -1e-9 && u + v <= 1 + 1e-9)
        x = Math.max(x, u * a[0] + v * b[0] + (1 - u - v) * c[0]);
    }
    return x;
  }
  function genou(hanche, cheville) {
    const delta = sub(cheville, hanche), d = Math.hypot(...delta), axe = unit(delta);
    const a = (.430 * .430 - .420 * .420 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, .430 * .430 - a * a));
    const avant = unit(sub([1, 0, 0], mul(axe, axe[0])));
    return add(hanche, add(mul(axe, a), mul(avant, h)));
  }

  B.poste['mecanicien'] = {
    creer(options) {
      const o = options || {};
      const pose = Number.isFinite(o.pose) ? Math.max(0, Math.min(2, Math.round(o.pose))) : 0;
      const fin = !(Number.isFinite(o.niveau) && o.niveau >= 1);
      const pieces = [];
      const bassin = pose === 1 ? [-.250, .515, 0] : [0, .940, 0];
      const torse = incline(bassin, pose === 1 ? .436 : 0);
      const tete = incline(point(torse, [0, .595, 0]), pose === 1 ? .110 : 0);
      function emit(nom, geometry, mat, couleur, transform) {
        const normals = geometry.v.map(() => [0, 0, 0]);
        for (const [a, b, c] of geometry.faces) {
          const n = unit(cross(sub(geometry.v[b], geometry.v[a]), sub(geometry.v[c], geometry.v[a])));
          // Pondération angulaire : un long triangle de couture ne doit pas
          // écraser les normales du petit triangle voisin.
          for (const [i, j, l] of [[a, b, c], [b, c, a], [c, a, b]]) {
            const u = unit(sub(geometry.v[j], geometry.v[i]));
            const v = unit(sub(geometry.v[l], geometry.v[i]));
            const angle = Math.acos(Math.max(-1, Math.min(1, dot(u, v))));
            for (let k = 0; k < 3; k++) normals[i][k] += n[k] * angle;
          }
        }
        const vertices = geometry.v.map(p => point(transform, p));
        const ns = normals.map(n => unit(rotate(transform, unit(n))));
        pieces.push({ nom: 'poste-mecanicien-' + nom,
          tri: geometry.faces.map(([a, b, c]) => [vertices[a], vertices[b], vertices[c], ns[a], ns[b], ns[c]]),
          mat, couleur: couleur.slice(), groupe: 'mecanicien' });
      }
      const cloth = (nom, geom, f, couleur) => emit(nom, geom, 29.125, couleur || TEINTES.toile, f);
      function plis(longueur, amplitude) {
        return (q, a) => {
          const t = q[1] / longueur;
          const masque = Math.exp(-Math.pow((t - .83) / .16, 2)) + .4 * Math.exp(-Math.pow((t - .12) / .14, 2));
          const relief = fin ? amplitude * masque * (Math.sin(t * 40 + a * 2 + .6 * Math.sin(3 * a)) + .35 * Math.sin(t * 71 - a * 3)) : 0;
          return [q[0] + relief * Math.cos(a), q[1], q[2] + relief * Math.sin(a)];
        };
      }
      function seam(nom, path, r, f, color, mat) {
        emit(nom, tube(path, r, 5), mat || 29.125, color || TEINTES.couture, f);
      }

      const corps = fin ? [
        [-.115, .052, .085, .006], [-.085, .085, .147, -.006], [-.030, .113, .178, -.010],
        [.035, .121, .176, -.009], [.095, .113, .158, -.004], [.132, .106, .144],
        [.151, .112, .146], [.176, .108, .142], [.205, .116, .150],
        [.270, .128, .166], [.345, .132, .179], [.405, .126, .184],
        [.452, .110, .180], [.486, .087, .166], [.515, .063, .110], [.530, .056, .064]
      ] : [[-.115, .052, .085, .006], [-.030, .113, .178, -.010], [.095, .113, .158, -.004],
        [.176, .108, .142], [.345, .132, .179], [.452, .110, .180], [.515, .063, .110], [.530, .056, .064]];
      const buste = loft(corps, fin ? 28 : 8, (q, a) => {
        const r = fin ? .0045 * Math.exp(-Math.pow((q[1] - .15) / .065, 2)) * Math.sin(72 * q[1] + 2 * a) : 0;
        return [q[0] + r * Math.cos(a), q[1], q[2] + r * Math.sin(a)];
      });
      cloth('combinaison-buste', buste, torse);
      const surBuste = (path, retrait) => path.map(p => [devant(buste, p[1], p[2]) + (retrait || .0007), p[1], p[2]]);
      emit('cou', loft(fin ? [[.515, .049, .055], [.545, .044, .051], [.570, .040, .048],
        [.600, .047, .052], [.630, .049, .049]] : [[.515, .049, .055], [.550, .043, .050], [.590, .045, .050], [.630, .049, .049]], fin ? 20 : 6),
        18.125, TEINTES.peau, torse);
      cloth('col-droit', loft([[.502, .061, .067], [.524, .062, .068], [.546, .058, .063]], fin ? 24 : 6), torse, TEINTES.col);

      if (fin) {
        seam('fermeture', surBuste([[0, .12, 0], [0, .18, 0], [0, .27, 0], [0, .345, 0], [0, .41, 0], [0, .49, 0]]), .0025, torse, TEINTES.col);
        seam('dents-fermeture', surBuste([[0, .15, 0], [0, .18, 0], [0, .27, 0], [0, .345, 0], [0, .41, 0], [0, .48, 0]], .0022), .0008, torse, TEINTES.metal, 1.125);
        emit('curseur-fermeture', ellipsoid([.099, .474, 0], [.003, .008, .004], 8, 4), 1.125, TEINTES.metal, torse);
        for (const s of [-1, 1]) {
          const suffixe = s < 0 ? 'gauche' : 'droite';
          cloth('poche-poitrine-' + suffixe, loft([[.303, .0015, .026, .122, s * .070],
            [.313, .0028, .034, .124, s * .070], [.386, .0025, .034, .116, s * .070], [.397, .0015, .029, .113, s * .070]], 12,
          (q, angle, j, p) => [devant(buste, q[1], q[2]) + .0015 + q[0] - p[3], q[1], q[2]], true), torse, TEINTES.renfort);
          seam('rabat-poche-' + suffixe, surBuste([[0, .390, s * .040], [0, .387, s * .070], [0, .390, s * .099]], .004), .0012, torse);
          seam('couture-buste-' + suffixe, surBuste([[0, .185, s * .092], [0, .270, s * .114], [0, .370, s * .134], [0, .444, s * .130]]), .0010, torse);
          seam('poche-hanche-' + suffixe, surBuste([[0, .066, s * .092], [0, .027, s * .099], [0, -.017, s * .105]]), .0014, torse, TEINTES.col);
        }
      }

      for (const s of [-1, 1]) {
        const cote = s < 0 ? 'gauche' : 'droite';
        const h = add(bassin, [0, 0, s * .105]), a = [0, .095, s * .130], k = genou(h, a);
        const cuisse = frame(h, sub(k, h)), tibia = frame(k, sub(a, k));
        const chaussure = incline([0, 0, s * .130], 0);
        const profilCuisse = fin ? [[-.055, .038, .046], [-.025, .089, .087], [0, .103, .091],
          [.065, .111, .095], [.13, .106, .092], [.21, .091, .083], [.285, .078, .072],
          [.332, .075, .068], [.355, .078, .070], [.377, .069, .067], [.405, .071, .066],
          [.433, .069, .063], [.463, .058, .054], [.482, .025, .026]] : [[-.055, .038, .046], [.03, .107, .094],
          [.19, .095, .085], [.345, .075, .070], [.433, .069, .063], [.463, .058, .054], [.482, .025, .026]];
        const profilTibia = fin ? [[-.040, .052, .050], [-.010, .068, .063], [.040, .069, .064],
          [.10, .076, .066], [.17, .071, .061], [.235, .060, .055], [.295, .051, .048],
          [.320, .052, .048], [.342, .047, .044], [.363, .052, .047], [.389, .046, .044], [.435, .044, .043]] :
          [[-.040, .052, .050], [.055, .072, .065], [.17, .071, .061], [.30, .051, .048], [.435, .044, .043]];
        cloth('cuisse-' + cote, loft(profilCuisse, fin ? 22 : 8, plis(.43, .0045)), cuisse);
        cloth('jambe-' + cote, loft(profilTibia, fin ? 20 : 8, plis(.42, .0048)), tibia);
        if (fin) {
          seam('couture-pantalon-' + cote, [[-.005, .07, s * .096], [-.004, .18, s * .088],
            [-.005, .29, s * .074], [-.006, .40, s * .067]], .0010, cuisse);
          seam('couture-mollet-' + cote, [[0, .06, s * .066], [0, .17, s * .062],
            [0, .29, s * .050], [0, .39, s * .046]], .0010, tibia);
        }
        const bout = (q, angle, j, p) => [(p[3] || 0) + p[1] * Math.sign(Math.cos(angle)) * Math.pow(Math.abs(Math.cos(angle)), .78),
          q[1], p[2] * Math.sign(Math.sin(angle)) * Math.pow(Math.abs(Math.sin(angle)), .84)];
        emit('semelle-' + cote, loft(fin ? [[0, .140, .052, .035], [.007, .147, .056, .035],
          [.024, .147, .056, .035], [.031, .141, .053, .035]] : [[0, .145, .055, .035], [.029, .145, .055, .035]], fin ? 24 : 8, bout),
        7.25, TEINTES.semelle, chaussure);
        emit('bottine-' + cote, loft(fin ? [[.026, .140, .053, .035], [.043, .140, .054, .035],
          [.066, .132, .053, .031], [.086, .105, .051, .018], [.111, .070, .048, .002],
          [.150, .051, .043, -.004], [.173, .047, .042, -.004]] : [[.026, .140, .053, .035],
          [.066, .132, .053, .031], [.111, .070, .048, .002], [.173, .047, .042, -.004]], fin ? 24 : 8, bout),
        28, TEINTES.chaussure, chaussure);
        if (fin) {
          for (let j = 0; j < 5; j++) {
            const x = .018 + j * .015, y = .123 - j * .0073;
            seam('lacet-' + cote + '-' + j, [[x, y, -.027], [x + .006, y + .002, 0], [x, y, .027]], .0016,
              chaussure, TEINTES.col);
          }
          const tour = Array.from({ length: 11 }, (_, i) => {
            const a = (i - 5) * PI / 6, c = Math.cos(a), sn = Math.sin(a);
            return [.03343478 + .13717 * Math.sign(c) * Math.pow(Math.abs(c), .78), .052,
              .05391 * Math.sign(sn) * Math.pow(Math.abs(sn), .84)];
          });
          seam('surpiqure-bottine-' + cote, tour, .0008, chaussure, TEINTES.couture);
        }

        const epaule = point(torse, [0, .478, s * .174]);
        const dBras = unit(pose === 2 && s === 1 ? [.08, .88, .47] : pose === 1 ? [.36, -.94, s * .08] : [-.070, -1, s * .110]);
        const coude = add(epaule, mul(dBras, .300));
        const dAvant = unit(pose === 2 && s === 1 ? [-.02, .985, -.16] : pose === 1 ? [.88, -.43, s * .08] : [.130, -1, s * .025]);
        const poignet = add(coude, mul(dAvant, .255));
        const bras = frame(epaule, dBras), avant = frame(coude, dAvant);
        const main = frame(poignet, dAvant, pose === 2 && s === 1 ? [1, 0, 0] : pose === 1 ? [0, 1, 0] : [0, 0, s]);
        cloth('manche-bras-' + cote, loft(fin ? [[-.038, .018, .021], [-.020, .052, .050],
          [0, .065, .060], [.055, .069, .063], [.12, .064, .060], [.18, .061, .058],
          [.226, .057, .054], [.249, .059, .053], [.272, .052, .050], [.303, .049, .047],
          [.325, .030, .031]] : [[-.038, .018, .021], [.025, .068, .063], [.15, .065, .060],
          [.265, .055, .052], [.325, .030, .031]], fin ? 20 : 6, plis(.30, .0038)), bras);
        cloth('manche-avant-bras-' + cote, loft(fin ? [[-.040, .046, .044], [0, .050, .049],
          [.045, .055, .050], [.09, .051, .046], [.135, .045, .041], [.173, .041, .037],
          [.194, .044, .039], [.217, .035, .034], [.242, .032, .032], [.262, .031, .031]] :
          [[-.040, .046, .044], [.045, .055, .050], [.145, .045, .041], [.262, .031, .031]], fin ? 18 : 6, plis(.255, .0036)), avant);
        cloth('poignet-' + cote, loft([[.232, .033, .033], [.265, .032, .032]], fin ? 16 : 6), avant, TEINTES.col);
        if (fin) seam('couture-manche-' + cote, [[0, .03, -.067], [0, .14, -.061], [0, .24, -.054], [0, .29, -.048]], .0009, bras);

        emit('gant-paume-' + cote, loft(fin ? [[-.008, .022, .025], [.015, .023, .033],
          [.043, .025, .042], [.072, .023, .043], [.097, .019, .037]] :
          [[-.008, .022, .025], [.045, .025, .042], [.097, .019, .037]], fin ? 16 : 6), 28, TEINTES.gant, main);
        if (fin) {
          const longueurs = [.064, .078, .074, .054];
          for (let d = 0; d < 4; d++) {
            const z = (d - 1.5) * .020, l = longueurs[d], y = .087;
            const profil = [[y, .0113, .0094, 0, z], [y + l * .22, .0115, .0094, -.001, z],
              [y + l * .52, .0105, .0090, -.006, z], [y + l * .79, .0094, .0082, -.014, z],
              [y + l, .0040, .0040, -.022, z]];
            emit('gant-doigt-' + cote + '-' + d, loft(profil, 10), 28, TEINTES.gant, main);
            seam('gant-couture-doigt-' + cote + '-' + d, [[.012, y + .002, z], [.010, y + l * .35, z],
              [.005, y + l * .61, z]], .00065, main, TEINTES.gantCouture, 28);
          }
          seam('gant-dos-' + cote, [[.017, .015, -.023], [.0175, .045, -.031], [.017, .078, -.028]], .001,
            main, TEINTES.gantCouture, 28);
        } else {
          emit('gant-doigts-' + cote, loft([[.087, .019, .038], [.127, .018, .038, -.006],
            [.165, .007, .026, -.022]], 6), 28, TEINTES.gant, main);
        }
        emit('gant-pouce-' + cote, loft(fin ? [[.025, .015, .014, -.001, s * .027],
          [.040, .015, .014, -.004, s * .044], [.061, .013, .013, -.012, s * .052],
          [.081, .010, .010, -.021, s * .050], [.091, .004, .004, -.026, s * .045]] :
          [[.025, .015, .014, -.001, s * .027], [.058, .014, .014, -.010, s * .050], [.091, .004, .004, -.026, s * .045]], fin ? 12 : 6),
        28, TEINTES.gant, main);
      }

      const profilTete = fin ? [[0, .023, .027, .015], [.012, .049, .045, .009],
        [.030, .064, .056, .006], [.047, .074, .064, .001], [.066, .081, .071, -.001],
        [.084, .085, .076, -.002], [.101, .085, .078, -.003], [.118, .084, .077, -.003],
        [.133, .086, .077, -.003], [.151, .084, .076, -.004], [.177, .077, .070, -.006],
        [.198, .063, .058, -.008], [.215, .042, .039, -.009], [.225, .012, .012, -.009]] :
        [[0, .023, .027, .015], [.030, .064, .056, .006], [.066, .081, .071, -.001],
          [.101, .085, .078, -.003], [.133, .086, .077, -.003], [.177, .077, .070, -.006], [.215, .042, .039, -.009]];
      const visage = loft(profilTete, fin ? 40 : 10, (q, a) => {
        if (Math.cos(a) <= 0) return q;
        const nez = .027 * Math.exp(-Math.pow((q[1] - .094) / .032, 2) - Math.pow(q[2] / .019, 2));
        const pommette = .004 * Math.exp(-Math.pow((q[1] - .090) / .025, 2) - Math.pow((Math.abs(q[2]) - .042) / .018, 2));
        const orbite = -.004 * Math.exp(-Math.pow((q[1] - .124) / .010, 2) - Math.pow((Math.abs(q[2]) - .030) / .013, 2));
        const menton = .012 * Math.exp(-Math.pow((q[1] - .024) / .023, 2) - Math.pow(q[2] / .043, 2));
        return [q[0] + nez + pommette + orbite + menton, q[1], q[2]];
      });
      emit('visage', visage, 18.125, TEINTES.peau, tete);
      // Intersection d'un rayon +x avec les vrais triangles du visage : les
      // paupières et les lèvres épousent la peau, même sur la version simplifiée.
      const devantVisage = (y, z) => devant(visage, y, z);
      const surVisage = path => path.map(p => [devantVisage(p[1], p[2]) + .0004, p[1], p[2]]);
      for (const s of [-1, 1]) {
        const cote = s < 0 ? 'gauche' : 'droite';
        emit('oreille-' + cote, ellipsoid([-.006, .104, s * .078], [.017, .031, .012], fin ? 14 : 6, fin ? 8 : 3), 18.125, TEINTES.peau, tete);
        emit('oeil-' + cote, ellipsoid([devantVisage(.123, s * .030) + .0004, .123, s * .030], [.0022, .0020, .010], fin ? 12 : 6, fin ? 4 : 2), 7, TEINTES.ombre, tete);
        if (fin) {
          emit('conque-oreille-' + cote, ellipsoid([.005, .105, s * .085], [.006, .016, .003], 8, 5), 18.125, TEINTES.levre, tete);
          seam('sourcil-' + cote, surVisage([[0, .135, s * .017], [0, .138, s * .030], [0, .135, s * .044]]), .0014, tete, TEINTES.cheveux, 7);
          seam('paupiere-' + cote, surVisage([[0, .123, s * .020], [0, .1255, s * .030], [0, .123, s * .040]]), .0009, tete, TEINTES.peau, 18.125);
          emit('narine-' + cote, ellipsoid([devantVisage(.081, s * .009) + .0004, .081, s * .009], [.0015, .0013, .0026], 8, 3), 7, TEINTES.ombre, tete);
        }
      }
      if (fin) {
        seam('bouche', surVisage([[0, .043, -.018], [0, .041, -.007], [0, .042, 0], [0, .041, .007], [0, .043, .018]]), .0008, tete, TEINTES.levre, 18.125);
        seam('levre-inferieure', surVisage([[0, .038, -.013], [0, .037, 0], [0, .038, .013]]), .0010, tete, TEINTES.peau, 18.125);
      }

      cloth('casquette-calotte', loft(fin ? [[.164, .087, .080, -.005], [.181, .088, .081, -.006],
        [.201, .082, .075, -.007], [.220, .067, .062, -.008], [.235, .045, .044, -.009],
        [.245, .006, .007, -.009]] : [[.164, .087, .080, -.005], [.195, .084, .077, -.007],
          [.225, .062, .060, -.008], [.245, .006, .007, -.009]], fin ? 32 : 10), tete);
      if (fin) cloth('casquette-bande', loft([[.162, .088, .081, -.005], [.171, .090, .082, -.005]], 32), tete, TEINTES.renfort);
      cloth('casquette-visiere', loft([[.160, .088, .083, .079], [.166, .088, .083, .079]], fin ? 32 : 10, q =>
        [q[0], q[1] - .010 * Math.pow(Math.max(0, q[0]) / .167, 2) + .004 * Math.pow(q[2] / .083, 2), q[2]]), tete, TEINTES.renfort);
      if (fin) {
        for (let j = 0; j < 6; j++) {
          const a = j * TAU / 6, path = [];
          for (const [y, rx, rz, cx] of [[.174, .089, .082, -.005], [.201, .083, .076, -.007],
            [.220, .068, .063, -.008], [.236, .044, .044, -.009]]) path.push([cx + rx * Math.cos(a), y, rz * Math.sin(a)]);
          seam('casquette-couture-' + j, path, .00065, tete);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
