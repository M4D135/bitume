/* BITUME — six spectateurs d'automne, géométrie originale en mètres.
 * Repère du module : x le long de la route, y haut, z droite. Emprise réservée
 * 4 x 1 m, centrée sur (0, 0, 0), semelles à y=0. Regards vers -z : placer
 * l'ensemble derrière la glissière du décor (côté route z <= -0.55), puis
 * appliquer au groupe la rotation du bord de piste. La glissière est externe.
 * Image 03-pilotage : référence de lumière et de matières, sans public visible.
 * niveau 0 : vêtements, visages, mains et baleines ; niveau 1 : mêmes six poses.
 * Couleurs déjà linéaires ; aucune ressource, dépendance ou animation implicite.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = Math.PI * 2;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
  const mix = (a, b, t) => add(mul(a, 1 - t), mul(b, t));
  const shade = (a, k) => a.map(v => Math.min(1, v * k));
  const identity = p => p;

  function alea(graine) {
    let s = Number.isFinite(graine) ? graine >>> 0 : 30;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let n = Math.imul(s ^ (s >>> 15), s | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Lissage pondéré par l'angle, et non par l'aire : les longues diagonales
  // des doigts et de la toile ne doivent pas retourner une normale de bord.
  // Les bouchons restent francs.
  // Les indices décrivent toujours la face extérieure, y compris le dessous.
  function peau(piece, positions, indices, poser = identity) {
    const p = positions.map(poser), n = p.map(() => [0, 0, 0]);
    for (const [a, b, c] of indices) {
      const f = cross(sub(p[b], p[a]), sub(p[c], p[a]));
      const normale = unit(f);
      for (const [i, j, k] of [[a, b, c], [b, c, a], [c, a, b]]) {
        const u = unit(sub(p[j], p[i])), v = unit(sub(p[k], p[i]));
        const angle = Math.acos(Math.max(-1, Math.min(1, dot(u, v))));
        n[i] = add(n[i], mul(normale, angle));
      }
    }
    const normales = n.map(unit);
    for (const [a, b, c] of indices) piece.tri.push([p[a], p[b], p[c], normales[a], normales[b], normales[c]]);
  }

  function plat(piece, points, poser = identity) {
    const p = points.map(poser), n = unit(cross(sub(p[1], p[0]), sub(p[2], p[0])));
    piece.tri.push([p[0], p[1], p[2], n, n.slice(), n.slice()]);
  }

  // Sections {p, a, b}. Le repère transporté évite les torsions des coudes.
  function loft(piece, sections, tours, poser, horizontal = false, plis = 0, phase = 0) {
    const vertices = [], faces = [];
    let precedent;
    sections.forEach((s, i) => {
      const tangent = unit(sub(sections[Math.min(i + 1, sections.length - 1)].p, sections[Math.max(0, i - 1)].p));
      let u, v;
      if (horizontal) { u = [1, 0, 0]; v = [0, 0, 1]; }
      else {
        u = precedent ? sub(precedent, mul(tangent, dot(precedent, tangent))) : cross(tangent, [0, 0, 1]);
        if (Math.hypot(...u) < .01) u = cross(tangent, [1, 0, 0]);
        u = unit(u); v = cross(u, tangent); precedent = u;
      }
      for (let j = 0; j < tours; j++) {
        const t = TAU * j / tours;
        const pli = 1 + plis * Math.sin(3 * t + phase + i * 1.7) * Math.sin(Math.PI * i / (sections.length - 1));
        vertices.push(add(s.p, add(mul(u, Math.cos(t) * s.a * pli), mul(v, Math.sin(t) * s.b * pli))));
      }
    });
    for (let i = 0; i < sections.length - 1; i++) for (let j = 0; j < tours; j++) {
      const a = i * tours + j, b = a + tours;
      const d = i * tours + (j + 1) % tours, c = d + tours;
      faces.push([a, b, c], [a, c, d]);
    }
    peau(piece, vertices, faces, poser);
    const fin = (sections.length - 1) * tours;
    for (let j = 0; j < tours; j++) {
      const k = (j + 1) % tours;
      plat(piece, [sections[0].p, vertices[j], vertices[k]], poser);
      plat(piece, [sections[sections.length - 1].p, vertices[fin + k], vertices[fin + j]], poser);
    }
  }

  function boule(piece, centre, rayons, tours, etages, poser = identity) {
    const vertices = [[centre[0], centre[1] - rayons[1], centre[2]]], faces = [];
    for (let i = 1; i < etages; i++) {
      const t = Math.PI * i / etages;
      for (let j = 0; j < tours; j++) {
        const a = TAU * j / tours;
        vertices.push([centre[0] + rayons[0] * Math.sin(t) * Math.cos(a), centre[1] - rayons[1] * Math.cos(t), centre[2] + rayons[2] * Math.sin(t) * Math.sin(a)]);
      }
    }
    const haut = vertices.length;
    vertices.push([centre[0], centre[1] + rayons[1], centre[2]]);
    for (let j = 0; j < tours; j++) {
      const k = (j + 1) % tours;
      faces.push([0, 1 + j, 1 + k]);
      for (let i = 0; i < etages - 2; i++) {
        const a = 1 + i * tours + j, d = 1 + i * tours + k;
        faces.push([a, a + tours, d + tours], [a, d + tours, d]);
      }
      const base = 1 + (etages - 2) * tours;
      faces.push([haut, base + k, base + j]);
    }
    peau(piece, vertices, faces, poser);
  }

  function tube(piece, points, rayons, tours, poser) {
    loft(piece, points.map((p, i) => ({ p, a: rayons[i], b: rayons[i] })), tours, poser);
  }

  function boite(piece, c, s, poser) {
    const v = [];
    for (let i = 0; i < 8; i++) v.push([c[0] + (i & 1 ? 1 : -1) * s[0], c[1] + (i & 2 ? 1 : -1) * s[1], c[2] + (i & 4 ? 1 : -1) * s[2]]);
    for (const f of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3]]) {
      plat(piece, [v[f[0]], v[f[1]], v[f[2]]], poser);
      plat(piece, [v[f[0]], v[f[2]], v[f[3]]], poser);
    }
  }

  function creer(options) {
    options = options || {};
    const fin = !(Number.isFinite(options.niveau) && options.niveau >= 1);
    const hasard = alea(options.graine), pieces = [];
    const piece = (nom, mat, couleur) => {
      const p = { nom: 'poste-spectateurs-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'spectateurs' };
      pieces.push(p); return p;
    };
    const vestes = [[.105, .135, .068], [.28, .092, .045], [.031, .060, .098], [.28, .225, .155], [.25, .183, .065], [.19, .046, .044]];
    const pantalons = [[.050, .058, .047], [.042, .035, .031], [.038, .046, .056], [.064, .060, .051], [.055, .061, .073], [.055, .043, .033]];
    const peaux = [[.44, .265, .17], [.60, .365, .25], [.20, .099, .057], [.49, .29, .19], [.32, .17, .095], [.57, .36, .245]];
    const echarpes = [[.22, .17, .11], [.41, .36, .27], [.15, .12, .09], [.19, .11, .069], [.12, .14, .12], [.20, .19, .17]];
    const cheveux = [[.040, .028, .018], [.090, .039, .017], [.018, .014, .012], [.095, .069, .045], [.032, .027, .024], [.16, .15, .125]];
    const tailles = [1.035, .958, 1.02, .947, 1.045, 1.005];
    const places = [-1.66, -.99, -.33, .33, .99, 1.65];
    const centreParapluie = [.08, 2.19, 0];

    for (let i = 0; i < 6; i++) {
      // Tous les tirages sont communs aux deux niveaux : aucune pose ne saute.
      const taille = tailles[i] * (.991 + hasard() * .018);
      const angle = [-.10, .12, -.04, -.12, .16, -.16][i] + (hasard() - .5) * .065;
      const ox = places[i] + (hasard() - .5) * .024, oz = [0, .04, -.035, .045, -.015, .03][i] + (hasard() - .5) * .020;
      const dehanche = (hasard() - .5) * .038, phase = hasard() * TAU;
      const variation = .93 + hasard() * .14, ca = Math.cos(angle), sa = Math.sin(angle);
      const poser = p => [ox + taille * (p[0] * ca + p[2] * sa), taille * p[1], oz + taille * (-p[0] * sa + p[2] * ca)];
      const local = p => { const x = (p[0] - ox) / taille, z = (p[2] - oz) / taille; return [x * ca - z * sa, p[1] / taille, x * sa + z * ca]; };
      const largeurVisage = [1.035, .94, 1.055, .95, 1.025, .98][i];
      const longueurVisage = [1.015, 1.025, .99, .98, 1.02, 1.0][i];
      const regard = [-.10, .08, .02, .13, -.12, .10][i];
      const inclinaison = [-.018, .025, 0, -.024, .012, .018][i];
      const poserTete = p => {
        const x = p[0] * largeurVisage, y = (p[1] - 1.49) * longueurVisage, z = p[2] - .012;
        const a = x * Math.cos(regard) + z * Math.sin(regard);
        const b = -x * Math.sin(regard) + z * Math.cos(regard);
        return poser([a * Math.cos(inclinaison) - y * Math.sin(inclinaison), 1.49 + a * Math.sin(inclinaison) + y * Math.cos(inclinaison), b + .012]);
      };
      const id = 'personne-' + String(i + 1).padStart(2, '0') + '-';
      const tissu = piece(id + 'manteau', 29.125, shade(vestes[i], variation));
      const pantalon = piece(id + 'pantalon', 29.125, pantalons[i]);
      const chaussures = piece(id + 'chaussures', 28, [.034, .026, .019]);
      const tete = piece(id + 'tete', 18.125, peaux[i]);
      const mains = piece(id + 'mains', i === 3 ? 28 : 18.125, i === 3 ? [.053, .041, .032] : peaux[i]);
      const coiffure = piece(id + (i === 0 || i === 4 ? 'bonnet' : 'cheveux'), i === 0 || i === 4 ? 29.125 : 18.125, i === 0 ? [.16, .13, .095] : cheveux[i]);
      const echarpe = piece(id + 'echarpe', 29.125, echarpes[i]);
      const long = i === 1 || i === 3 || i === 5;
      const bas = long ? .685 : .875;
      const torse = [
        { p: [dehanche, bas, .014], a: long ? .230 : .181, b: long ? .155 : .138 },
        { p: [dehanche * .75, .99, .010], a: .185, b: long ? .130 : .119 },
        { p: [dehanche * .45, 1.12, .005], a: .166, b: .110 },
        { p: [0, 1.245, .006], a: .191, b: .126 },
        { p: [0, 1.345, .010], a: .217, b: .118 },
        { p: [0, 1.395, .014], a: .184, b: .101 },
        { p: [0, 1.444, .019], a: .110, b: .072 },
        { p: [0, 1.464, .018], a: .067, b: .059 }
      ];
      loft(tissu, fin ? torse : [torse[0], torse[4], torse[7]], fin ? 12 : 6, poser, true, fin ? .022 : 0, phase);

      // Appui différencié, pieds ouverts et genou libre légèrement fléchi.
      for (let cote = -1; cote <= 1; cote += 2) {
        const libre = cote === (i % 2 ? -1 : 1);
        const pied = [cote * (libre ? .118 : .096) + dehanche * .15, .12, libre ? -.024 : .050];
        const genou = [cote * .093 + dehanche * .4, .49, libre ? -.065 : .033];
        const hanche = [cote * .082 + dehanche, .97, .024];
        const s = [
          { p: pied, a: .049, b: .047 },
          { p: mix(pied, genou, .22), a: .056, b: .053 },
          { p: genou, a: .061, b: .064 },
          { p: mix(genou, hanche, .57), a: .074, b: .084 },
          { p: hanche, a: .086, b: .091 }
        ];
        loft(pantalon, fin ? s : [s[0], s[2], s[4]], fin ? 8 : 4, poser, false, fin ? .032 : 0, phase + cote);
        const rotation = cote * .12, cs = Math.cos(rotation), sn = Math.sin(rotation);
        const chaussure = p => poser([pied[0] + p[0] * cs + p[2] * sn, p[1], pied[2] - p[0] * sn + p[2] * cs]);
        if (fin) {
          const semelle = piece(id + 'semelle-' + (cote < 0 ? 'gauche' : 'droite'), 7.25, [.019, .019, .017]);
          loft(semelle, [{ p: [0, 0, -.047], a: .058, b: .133 }, { p: [0, .025, -.047], a: .058, b: .133 }], 8, chaussure, true);
          loft(chaussures, [
            { p: [0, .024, -.047], a: .056, b: .130 },
            { p: [0, .053, -.048], a: .057, b: .123 },
            { p: [0, .084, -.031], a: .052, b: .101 },
            { p: [0, .160, .011], a: .045, b: .047 }
          ], 8, chaussure, true);
        } else boite(chaussures, [0, .0675, -.047], [.056, .0675, .127], chaussure);
      }

      const epaules = [[-.139, 1.353, .013], [.139, 1.353, .013]];
      let coudes = [[-.245, 1.16, .035], [.245, 1.16, .035]];
      let poignets = [[-.145, 1.015, -.119], [.145, 1.015, -.119]];
      if (i === 1) { coudes = [[-.239, 1.16, -.025], [.241, 1.18, -.030]]; poignets = [[.094, 1.18, -.178], [-.10, 1.225, -.19]]; }
      if (i === 2) { coudes = [[-.247, 1.19, -.055], [.239, 1.21, -.067]]; poignets = [[-.073, 1.505, -.229], [.095, 1.495, -.230]]; }
      if (i === 3) {
        coudes[0] = [-.267, 1.12, .015];
        const prise = local([centreParapluie[0], 1.255 * taille, centreParapluie[2]]);
        poignets[0] = sub(prise, mul(unit(sub(prise, coudes[0])), .047));
      }
      if (i === 4) { coudes[0] = [-.258, 1.57, -.025]; poignets[0] = [-.286, 1.815, -.055]; }
      if (i === 5) { coudes[0] = [-.246, 1.10, .020]; poignets[0] = [-.246, .89, -.015]; coudes[1] = [.241, 1.13, -.020]; poignets[1] = [.072, 1.215, -.197]; }
      for (let bras = 0; bras < 2; bras++) {
        const a = epaules[bras], b = coudes[bras], c = poignets[bras];
        // Deux peaux raccordées dans le volume du coude : aucun anneau
        // ne se replie sur lui-même lorsque l'avant-bras remonte au visage.
        const haut = [
          { p: a, a: .066, b: .066 },
          { p: mix(a, b, .40), a: .077, b: .074 },
          { p: b, a: .056, b: .056 }
        ];
        const avant = [
          { p: b, a: .056, b: .056 },
          { p: mix(b, c, .60), a: .052, b: .050 },
          { p: c, a: .041, b: .040 }
        ];
        loft(tissu, fin ? haut : [haut[0], haut[2]], fin ? 8 : 4, poser);
        loft(tissu, fin ? avant : [avant[0], avant[2]], fin ? 8 : 4, poser);
        if (fin) boule(tissu, b, [.057, .057, .057], 6, 3, poser);
        const direction = unit(sub(c, b));
        const centre = add(c, mul(direction, .047));
        if (!fin) boule(mains, centre, [.032, .048, .026], 4, 2, poser);
        else if (i === 3 && bras === 0) {
          // Poing fermé autour du mât : les phalanges entourent la prise,
          // contrairement à la paume ouverte du spectateur qui salue.
          boule(mains, add(centre, [.009, 0, .013]), [.029, .042, .023], 6, 3, poser);
          for (let doigt = 0; doigt < 4; doigt++) {
            boule(mains, add(centre, [-.003, -.027 + doigt * .018, -.009]), [.028, .009, .014], 6, 2, poser);
          }
          tube(mains, [add(centre, [.027, .020, -.004]), add(centre, [.015, -.003, -.023])], [.012, .009], 4, poser);
        } else {
          const paume = [c, add(c, mul(direction, .030)), add(c, mul(direction, .075))];
          loft(mains, paume.map((p, j) => ({ p, a: [.024, .034, .027][j], b: [.019, .022, .017][j] })), 6, poser);
          const lateral = unit(cross(direction, Math.abs(direction[2]) < .85 ? [0, 0, 1] : [0, 1, 0]));
          const ouvert = i === 4 && bras === 0;
          for (let doigt = 0; doigt < 4; doigt++) {
            const depart = add(paume[2], mul(lateral, (doigt - 1.5) * .014));
            const flexion = ouvert ? [0, 0, 0] : [0, 0, -.016];
            const bout = add(add(depart, mul(direction, ouvert ? .036 - Math.abs(doigt - 1.5) * .005 : .019)), flexion);
            tube(mains, [depart, bout], [.008, .005], 3, poser);
          }
          const pouce = add(centre, mul(lateral, bras ? -.030 : .030));
          tube(mains, [pouce, add(pouce, mul(direction, .026))], [.011, .007], 4, poser);
        }
      }

      // Visage : menton, mâchoire, pommettes et crâne, pas une tête sphérique.
      const profil = [
        [1.480, .031, .042, -.008], [1.505, .055, .062, -.010],
        [1.544, .074, .076, -.002], [1.587, .086, .083, .002],
        [1.630, .084, .084, .005], [1.679, .077, .081, .009],
        [1.717, .056, .062, .013], [1.741, .017, .024, .013]
      ];
      const hd = profil.map(q => ({ p: [0, q[0], q[3]], a: q[1], b: q[2] }));
      if (fin) {
        loft(tete, hd, 12, poserTete, true);
        loft(tete, [{ p: [0, 1.442, .016], a: .042, b: .039 }, { p: [0, 1.515, .008], a: .044, b: .042 }], 8, poserTete, true);
        boule(tete, [-.084, 1.586, .006], [.014, .025, .017], 6, 3, poserTete);
        boule(tete, [.084, 1.586, .006], [.014, .025, .017], 6, 3, poserTete);
        loft(tete, [
          { p: [0, 1.563, -.084], a: .018, b: .010 },
          { p: [0, 1.580, -.094], a: .017, b: .022 },
          { p: [0, 1.624, -.078], a: .008, b: .009 }
        ], 8, poserTete, true);
        const yeux = piece(id + 'yeux', 18.125, [.055, .047, .035]);
        const blancs = piece(id + 'blancs-yeux', 18.125, [.42, .38, .30]);
        const levres = piece(id + 'levres', 18.125, shade(peaux[i], .62));
        for (const cote of [-1, 1]) {
          boule(blancs, [cote * .032, 1.617, -.077], [.014, .006, .003], 4, 2, poserTete);
          boule(yeux, [cote * .032, 1.617, -.080], [.0045, .0045, .0025], 5, 3, poserTete);
          tube(coiffure, [[cote * .016, 1.638, -.074], [cote * .035, 1.642, -.073], [cote * .049, 1.636, -.066]], [.003, .004, .002], 5, poserTete);
        }
        boule(levres, [0, 1.539, -.072], [.025, .004, .006], 6, 3, poserTete);
      } else {
        boule(tete, [0, 1.610, .005], [.087, .132, .087], 4, 3, poserTete);
      }

      const bonnet = i === 0 || i === 4;
      if (fin) {
        loft(coiffure, [
          { p: [0, bonnet ? 1.650 : 1.664, .010], a: bonnet ? .090 : .087, b: bonnet ? .094 : .091 },
          { p: [0, 1.706, .015], a: .078, b: .078 },
          { p: [i === 1 ? -.006 : .004, bonnet ? 1.754 : 1.735, .016], a: .049, b: .052 },
          { p: [i === 1 ? -.004 : .004, bonnet ? 1.767 : 1.749, .017], a: .012, b: .014 }
        ], 10, poserTete, true, .025, phase);
        if (bonnet) {
          loft(coiffure, [{ p: [0, 1.650, .010], a: .093, b: .096 }, { p: [0, 1.683, .010], a: .092, b: .095 }], 10, poserTete, true);
        } else {
          // Chevelure latérale et nuque ; le visage demeure ouvert.
          for (const cote of [-1, 1]) {
            boule(coiffure, [cote * .074, i === 1 || i === 3 ? 1.565 : 1.642, .038], [.021, i === 1 || i === 3 ? .105 : .051, .059], 6, 4, poserTete);
          }
        }
      } else {
        loft(coiffure, [{ p: [0, 1.661, .010], a: .090, b: .094 }, { p: [.005, 1.759, .018], a: .035, b: .036 }], 4, poserTete, true);
      }

      // Écharpe au col et pan qui porte sa propre épaisseur.
      if (fin) {
        loft(echarpe, [{ p: [0, 1.428, .014], a: .079, b: .075 }, { p: [0, 1.462, .012], a: .076, b: .072 }, { p: [0, 1.482, .010], a: .061, b: .061 }], 10, poser, true, .018, phase);
        loft(echarpe, [
          { p: [i % 2 ? .045 : -.045, 1.155, -.125], a: .034, b: .009 },
          { p: [i % 2 ? .039 : -.031, 1.300, -.133], a: .039, b: .012 },
          { p: [i % 2 ? .024 : -.020, 1.442, -.064], a: .036, b: .018 }
        ], 6, poser);
        const details = piece(id + 'coutures-poches', 29.125, shade(vestes[i], .70 * variation));
        tube(details, [[0, bas + .014, -.095], [0, 1.12, -.108], [0, 1.33, -.113], [0, 1.424, -.066]], [.003, .004, .004, .003], 5, poser);
        for (const cote of [-1, 1]) {
          tube(details, [[cote * .076, 1.041, -.101], [cote * .13, 1.010, -.084], [cote * .149, .989, -.069]], [.006, .007, .004], 5, poser);
          if (long) boite(details, [cote * .105, .914, -.109], [.043, .020, .003], poser);
        }
        if (i === 2) {
          // Boudins peu saillants d'une doudoune, même tissu et même couleur.
          for (const y of [1.02, 1.13, 1.24]) {
            tube(details, [[-.14, y, -.075], [-.07, y - .005, -.113], [0, y, -.125], [.07, y - .003, -.113], [.14, y, -.075]], [.003, .003, .003, .003, .003], 4, poser);
          }
        }
      } else boule(echarpe, [0, 1.448, -.020], [.077, .035, .066], 4, 2, poser);

      if (i === 2) {
        const appareil = piece(id + 'appareil-photo', 7.375, [.022, .023, .021]);
        boite(appareil, [0, 1.516, -.266], [.078, .041, .029], poser);
        if (fin) {
          const objectif = piece(id + 'objectif', 1.25, [.025, .036, .041]);
          tube(appareil, [[0, 1.516, -.291], [0, 1.516, -.348]], [.030, .033], 12, poser);
          tube(objectif, [[0, 1.516, -.346], [0, 1.516, -.351]], [.027, .027], 12, poser);
        }
      }
      if (i === 5) {
        const gobelet = piece(id + 'gobelet', 7.375, [.40, .32, .21]);
        const basGobelet = { p: [.035, 1.207, -.237], a: .024, b: .024 };
        const hautGobelet = { p: [.035, 1.290, -.237], a: .033, b: .033 };
        loft(gobelet, fin ? [basGobelet, { p: [.035, 1.274, -.237], a: .031, b: .031 }, hautGobelet] : [basGobelet, hautGobelet], fin ? 8 : 4, poser, true);
        if (fin) {
          const couvercle = piece(id + 'gobelet-couvercle', 7.375, [.038, .034, .027]);
          loft(couvercle, [{ p: [.035, 1.290, -.237], a: .034, b: .034 }, { p: [.035, 1.297, -.237], a: .032, b: .032 }], 4, poser, true);
        }
      }
    }

    // Parapluie réellement creux : toile dessus/dessous séparés de 2 mm,
    // huit pans festonnés, jonc fermé. Le manche est dans la main de la 04.
    const toile = piece('parapluie-toile', 29.125, [.047, .075, .065]);
    const dessous = piece('parapluie-doublure', 29.125, [.029, .044, .038]);
    const armature = piece('parapluie-armature', 1.125, [.15, .16, .15]);
    const poignee = piece('parapluie-poignee', 7.375, [.022, .024, .021]);
    const tours = fin ? 32 : 8, etages = fin ? 4 : 1;
    const couronne = (r, a, interieur) => {
      const feston = .96 + .04 * Math.cos(a * 8);
      const rayon = .475 * r * feston;
      return [centreParapluie[0] + rayon * Math.cos(a), centreParapluie[1] - .222 * r * r - (interieur ? .002 : 0), rayon * Math.sin(a)];
    };
    for (let interieur = 0; interieur < 2; interieur++) {
      const v = [[centreParapluie[0], centreParapluie[1] - (interieur ? .002 : 0), 0]], f = [];
      for (let ring = 1; ring <= etages; ring++) for (let j = 0; j < tours; j++) v.push(couronne(ring / etages, TAU * j / tours, interieur));
      for (let j = 0; j < tours; j++) {
        const k = (j + 1) % tours;
        f.push(interieur ? [0, 1 + j, 1 + k] : [0, 1 + k, 1 + j]);
        for (let ring = 0; ring < etages - 1; ring++) {
          const a = 1 + ring * tours + j, b = 1 + ring * tours + k, c = b + tours, d = a + tours;
          if (interieur) f.push([a, d, c], [a, c, b]); else f.push([a, c, d], [a, b, c]);
        }
      }
      peau(interieur ? dessous : toile, v, f);
    }
    for (let j = 0; j < tours; j++) {
      const a = TAU * j / tours, b = TAU * (j + 1) / tours;
      const p = couronne(1, a, false), q = couronne(1, b, false), r = couronne(1, b, true), s = couronne(1, a, true);
      plat(toile, [p, q, r]); plat(toile, [p, r, s]);
    }
    tube(armature, [[centreParapluie[0], 1.115, 0], [centreParapluie[0], 2.225, 0]], [.006, .005], fin ? 10 : 4, identity);
    if (fin) {
      for (let k = 0; k < 8; k++) {
        const a = TAU * k / 8, points = [];
        for (let j = 1; j <= 4; j++) { const p = couronne(j / 4, a, true); p[1] -= .004; points.push(p); }
        tube(armature, [[centreParapluie[0], 2.18, 0], ...points], [.003, .003, .003, .003, .002], 3, identity);
      }
      const crochet = [];
      for (let j = 0; j <= 8; j++) { const t = Math.PI * j / 8; crochet.push([centreParapluie[0] - .027 + .027 * Math.cos(t), 1.115 - .038 * Math.sin(t), 0]); }
      tube(poignee, crochet, crochet.map(() => .010), 5, identity);
    } else tube(poignee, [[centreParapluie[0], 1.10, 0], [centreParapluie[0], 1.18, 0]], [.011, .011], 4, identity);
    return pieces;
  }

  B.poste['spectateurs'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
