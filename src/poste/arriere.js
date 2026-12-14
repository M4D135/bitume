/* BITUME — mécanique arrière originale, en mètres : x avant, y haut, z droite.
   Références 01/04 : les organes arrière sont masqués dans ces vues avant trois
   quarts. Leur construction suit donc les cotes et le descriptif de la mission.
   Aucun chargement : ce module fournit seulement des triangles en repère voiture.
   Niveau 1 conserve les deux conduits creux de 3 mm et les cinq canaux ouverts.
   Les normales sont lissées sur les courbes, séparées aux arêtes de fabrication. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI, TAU = 2 * PI;
  const FONTE = [0.20, 0.19, 0.18], BRONZE = [0.30, 0.24, 0.18];
  const CARBONE = [0.035, 0.034, 0.033], ROUGE = [0.45, 0.02, 0.015];
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const mul = (a, s) => a.map(v => v * s);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(...a));
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  function face(out, a, b, c, normal) {
    const n = cross(sub(b, a), sub(c, a));
    if (dot(n, normal) < 0) out.push([a, c, b]);
    else out.push([a, b, c]);
  }
  function quad(out, a, b, c, d, normal) {
    face(out, a, b, c, normal); face(out, a, c, d, normal);
  }
  function dehors(out, a, b, c, centre) {
    face(out, a, b, c, sub(mul(add(add(a, b), c), 1 / 3), centre));
  }

  // Moyenne pondérée par l'angle au sommet : les petites facettes ne tirent pas
  // les normales des grands panneaux. Les lèvres des tubes restent bien nettes.
  function lisser(faces, seuil = 48) {
    const cle = p => p.map(v => Math.round(v * 1e9)).join(',');
    const voisins = new Map(), ns = [], poids = [], cos = Math.cos(seuil * PI / 180);
    faces.forEach((f, i) => {
      ns.push(unit(cross(sub(f[1], f[0]), sub(f[2], f[0]))));
      poids.push(f.map((p, k) => {
        const a = unit(sub(f[(k + 1) % 3], p)), b = unit(sub(f[(k + 2) % 3], p));
        return Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
      }));
      f.forEach((p, k) => {
        const key = cle(p);
        if (!voisins.has(key)) voisins.set(key, []);
        voisins.get(key).push([i, k]);
      });
    });
    return faces.map((f, i) => f.concat(f.map(p => {
      let n = [0, 0, 0];
      for (const [j, k] of voisins.get(cle(p))) {
        if (dot(ns[i], ns[j]) >= cos) n = add(n, mul(ns[j], poids[j][k]));
      }
      return unit(n);
    })));
  }

  // Carène fermée de fonderie : sections [x, centreY, rayonY, rayonZ, exposant].
  function carter(out, sections, tours, subdivisions = 1, grain = 0) {
    const s = [];
    for (let i = 0; i + 1 < sections.length; i++) {
      for (let j = 0; j < subdivisions; j++) s.push(mix(sections[i], sections[i + 1], j / subdivisions));
    }
    s.push(sections[sections.length - 1]);
    const rings = s.map(([x, y, ry, rz, e]) => Array.from({ length: tours }, (_, j) => {
      const a = TAU * j / tours, co = Math.cos(a), si = Math.sin(a);
      const g = 1 + grain * Math.sin(37 * x + 7 * a) * Math.sin(11 * a - 13 * x);
      return [x, y + ry * Math.sign(co) * Math.pow(Math.abs(co), 2 / e) * g,
        rz * Math.sign(si) * Math.pow(Math.abs(si), 2 / e) * g];
    }));
    for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < tours; j++) {
      const k = (j + 1) % tours, a = rings[i][j], b = rings[i + 1][j];
      const c = rings[i + 1][k], d = rings[i][k];
      quad(out, a, b, c, d, [0, (a[1] + b[1] + c[1] + d[1]) / 4 - (s[i][1] + s[i + 1][1]) / 2,
        (a[2] + b[2] + c[2] + d[2]) / 4]);
    }
    for (const i of [0, rings.length - 1]) {
      const sign = Math.sign(s[s.length - 1][0] - s[0][0]) * (i === 0 ? -1 : 1);
      for (let j = 0; j < tours; j++) face(out, [s[i][0], s[i][1], 0], rings[i][j],
        rings[i][(j + 1) % tours], [sign, 0, 0]);
    }
  }

  function boite(out, c, taille, chanfrein = 0) {
    const h = taille.map(v => v / 2), r = Math.min(chanfrein, ...h.map(v => v * .45));
    const point = q => add(c, q);
    // Six faces centrales, puis douze biseaux et huit coins triangulaires.
    for (let axe = 0; axe < 3; axe++) for (const signe of [-1, 1]) {
      const u = (axe + 1) % 3, v = (axe + 2) % 3, p = [];
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const q = [0, 0, 0]; q[axe] = signe * h[axe]; q[u] = su * (h[u] - r); q[v] = sv * (h[v] - r);
        p.push(point(q));
      }
      const n = [0, 0, 0]; n[axe] = signe;
      quad(out, ...p, n);
    }
    if (!r) return;
    for (let axe = 0; axe < 3; axe++) {
      const u = (axe + 1) % 3, v = (axe + 2) % 3;
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        const p = [];
        for (const [long, bord] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
          const q = [0, 0, 0]; q[axe] = long * (h[axe] - r);
          q[u] = su * (h[u] - (bord ? r : 0)); q[v] = sv * (h[v] - (bord ? 0 : r));
          p.push(point(q));
        }
        const n = [0, 0, 0]; n[u] = su; n[v] = sv;
        quad(out, ...p, n);
      }
    }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const signe = [sx, sy, sz];
      const p = [0, 1, 2].map(axe => point(h.map((v, i) => signe[i] * (v - (i === axe ? 0 : r)))));
      dehors(out, ...p, c);
    }
  }

  // Repère parallèle transporté : pas de torsion brutale sur les durites.
  function reperes(chemin) {
    let u;
    return chemin.map((p, i) => {
      const t = unit(sub(chemin[Math.min(chemin.length - 1, i + 1)], chemin[Math.max(0, i - 1)]));
      u = u ? unit(sub(u, mul(t, dot(u, t)))) : unit(cross(t, Math.abs(t[1]) < .9 ? [0, 1, 0] : [0, 0, 1]));
      return { p, t, u, v: cross(t, u) };
    });
  }
  function tube(out, chemin, rayon, tours, interieur = 0, revetement = false) {
    const cadres = reperes(chemin);
    const anneaux = r => cadres.map(f => Array.from({ length: tours }, (_, j) =>
      add(f.p, add(mul(f.u, r * Math.cos(TAU * j / tours)), mul(f.v, r * Math.sin(TAU * j / tours))))));
    const dehorsR = anneaux(rayon), dedansR = interieur ? anneaux(interieur) : null;
    for (let i = 0; i + 1 < cadres.length; i++) for (let j = 0; j < tours; j++) {
      const k = (j + 1) % tours;
      const n = sub(mul(add(add(dehorsR[i][j], dehorsR[i + 1][j]), add(dehorsR[i + 1][k], dehorsR[i][k])), .25),
        mul(add(chemin[i], chemin[i + 1]), .5));
      quad(out, dehorsR[i][j], dehorsR[i + 1][j], dehorsR[i + 1][k], dehorsR[i][k], revetement ? mul(n, -1) : n);
      if (dedansR) quad(out, dedansR[i][j], dedansR[i + 1][j], dedansR[i + 1][k], dedansR[i][k], mul(n, -1));
    }
    // Un dépôt sur la paroi interne ne forme aucun bouchon aux extrémités.
    if (revetement) return;
    for (const i of [0, cadres.length - 1]) for (let j = 0; j < tours; j++) {
      const k = (j + 1) % tours, n = mul(cadres[i].t, i ? 1 : -1);
      if (dedansR) quad(out, dehorsR[i][j], dedansR[i][j], dedansR[i][k], dehorsR[i][k], n);
      else face(out, cadres[i].p, dehorsR[i][j], dehorsR[i][k], n);
    }
  }
  function courbe(points, pas) {
    if (pas === 1) return points;
    const resultat = [];
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(points.length - 1, i + 2)];
      for (let j = 0; j < pas; j++) {
        const t = j / pas, t2 = t * t, t3 = t2 * t;
        resultat.push(b.map((v, k) => .5 * (2 * v + (-a[k] + c[k]) * t +
          (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * v - 3 * c[k] + d[k]) * t3)));
      }
    }
    resultat.push(points[points.length - 1]);
    return resultat;
  }

  B.poste['arriere'] = {
    creer(options) {
      const fin = !(options && options.niveau >= 1), pieces = [];
      const ajouter = (nom, faces, mat = 1.125, couleur = FONTE, angle = 48) => {
        pieces.push({ nom: 'poste-arriere-' + nom, tri: lisser(faces, angle),
          mat, couleur: couleur.slice(), groupe: 'arriere' });
      };
      const n = fin ? 32 : 12;
      const profil = [
        [-1.075, .413, .147, .230, 3.1], [-1.17, .417, .171, .262, 3.4],
        [-1.35, .420, .177, .278, 3.5], [-1.48, .416, .163, .248, 3.2],
        [-1.70, .402, .139, .174, 2.8], [-1.86, .388, .105, .112, 2.5],
        [-1.925, .383, .078, .085, 2.2]
      ];
      const fonte = [];
      carter(fonte, profil, n, fin ? 2 : 1, fin ? .0015 : 0);
      ajouter('boite', fonte);
      const section = x => {
        for (let i = 0; i + 1 < profil.length; i++) if (x >= profil[i + 1][0]) {
          return mix(profil[i], profil[i + 1], (x - profil[i][0]) / (profil[i + 1][0] - profil[i][0]));
        }
        return profil[profil.length - 1].slice();
      };
      const nervures = [];
      for (const x of fin ? [-1.19, -1.285, -1.39, -1.50, -1.61, -1.72, -1.815] : [-1.19, -1.39, -1.61, -1.815]) {
        const s = section(x), w = .010;
        const r = (xx, extra) => [xx, s[1], s[2] + extra, s[3] + extra, s[4]];
        carter(nervures, [r(x + w, .002), r(x + w * .5, .012),
          r(x - w * .5, .012), r(x - w, .002)], fin ? 24 : 8);
      }
      // Deux nervures longitudinales donnent une lecture moulée, jamais une cage.
      for (const signe of [-1, 1]) {
        const p = [[-1.11, .559, signe * .097], [-1.28, .592, signe * .104],
          [-1.49, .574, signe * .095], [-1.71, .532, signe * .070]];
        tube(nervures, courbe(p, fin ? 2 : 1), .006, fin ? 8 : 4);
      }
      ajouter('boite-nervures', nervures, 1.125, FONTE, 52);
      const bride = [], joint = [];
      const s = section(-1.455);
      carter(bride, [[-1.44, s[1], .171, .259, 3.2], [-1.447, s[1], .181, .270, 3.2],
        [-1.466, s[1], .181, .270, 3.2], [-1.473, s[1], .171, .259, 3.2]], fin ? 32 : 8);
      carter(joint, [[-1.454, s[1], .1815, .2705, 3.2], [-1.457, s[1], .1815, .2705, 3.2]], fin ? 32 : 8);
      ajouter('boite-bride', bride); ajouter('boite-joint', joint, 7.125, CARBONE);
      const fixations = [], bossages = [];
      for (const signe of [-1, 1]) {
        tube(bossages, [[-1.35, .414, signe * .255], [-1.35, .414, signe * .308]], .057, fin ? 20 : 8);
        // Les couvercles de sortie de transmission portent de vraies têtes
        // hexagonales, conservées par paire au niveau éloigné.
        const nbVis = fin ? 6 : 2;
        for (let j = 0; j < nbVis; j++) {
          const a = TAU * j / nbVis, x = -1.35 + .040 * Math.cos(a), y = .414 + .040 * Math.sin(a);
          tube(fixations, [[x, y, signe * .307], [x, y, signe * .316]], .0065, 6);
        }
        for (const y of fin ? [.320, .416, .512] : [.335, .497]) {
          const z = signe * (y === .416 ? .269 : .236);
          tube(fixations, [[-1.478, y, z], [-1.490, y, z]], .011, 6);
        }
      }
      if (fin) {
        for (const z of [-.11, 0, .11]) tube(fixations, [[-1.478, .583, z], [-1.490, .583, z]], .009, 6);
        tube(fixations, [[-1.80, .491, 0], [-1.80, .508, 0]], .019, 6);
      }
      ajouter('boite-bossages', bossages); ajouter('visserie', fixations, 1.125, FONTE, 30);

      // Sorties courtes : paroi cylindrique extérieure Ø104 mm, intérieure Ø98 mm.
      // Les anneaux de chaque extrémité ferment la matière, jamais le conduit.
      const soudures = [], suie = [];
      for (const signe of [-1, 1]) {
        const p = [[-1.57, .515, signe * .296], [-1.69, .485, signe * .324],
          [-1.88, .461, signe * .338], [-2.085, .461, signe * .338]];
        const chemin = fin ? courbe(p, 2) : [p[0], p[2], p[3]], tuyau = [];
        // La bouche est perpendiculaire à -x aux deux niveaux. Le dernier
        // échantillon de la spline ne doit pas introduire de rebond à la coupe.
        if (fin) chemin[chemin.length - 2] = mix(p[2], p[3], .5);
        tube(tuyau, chemin, .052, fin ? 28 : 10, .049);
        ajouter('echappement-' + (signe < 0 ? 'g' : 'd'), tuyau, 1.125, BRONZE, 52);
        // Dépôt carboné de 0,2 mm, arrêté 15 mm avant la lèvre métallique.
        // En poursuite, il garde une profondeur sombre au lieu d'un reflet blanc.
        const interieur = chemin.map(p => p.slice());
        interieur[0] = mix(chemin[0], chemin[1], .1);
        interieur[interieur.length - 1] = [-2.070, .461, signe * .338];
        tube(suie, interieur, .0488, fin ? 28 : 10, 0, true);
        if (fin) for (const x of [-1.94, -2.055]) {
          // Cordons fins réels, hors de la lèvre de 3 mm à mesurer.
          const rond = Array.from({ length: 29 }, (_, j) => [x,
            .461 + .052 * Math.cos(TAU * j / 28), signe * .338 + .052 * Math.sin(TAU * j / 28)]);
          tube(soudures, rond, .0014, 5);
        }
      }
      ajouter('echappements-suie', suie, 7.125, CARBONE, 52);
      if (fin) ajouter('echappements-soudures', soudures, 1.125, BRONZE, 55);

      // Faisceau d'huile : ailettes séparées, fond en retrait et quatre traverses.
      const cadre = [], ailettes = [], fond = [], supports = [];
      for (const y of [.602, .744]) boite(cadre, [-1.693, y, 0], [.150, .012, .424], fin ? .003 : 0);
      for (const z of [-.206, .206]) boite(cadre, [-1.693, .673, z], [.150, .130, .012], fin ? .003 : 0);
      boite(fond, [-1.624, .673, 0], [.007, .128, .394]);
      const rangees = fin ? 25 : 8;
      for (let i = 0; i < rangees; i++) {
        const y = .614 + i * .118 / (rangees - 1);
        boite(ailettes, [-1.698, y, 0], [.130, fin ? .0016 : .0025, .395]);
      }
      for (const z of [-.153, .153]) {
        boite(supports, [-1.63, .550, z], [.036, .118, .010], fin ? .002 : 0);
        if (fin) tube(supports, [[-1.777, .741, z], [-1.783, .741, z]], .006, 6);
      }
      ajouter('radiateur-cadre', cadre, 1.125, FONTE, 35);
      ajouter('radiateur-ailettes', ailettes, 1.125, FONTE, 35);
      ajouter('radiateur-fond', fond, 7.125, CARBONE);
      ajouter('radiateur-supports', supports);

      const durites = [], colliers = [];
      for (const signe of [-1, 1]) {
        const p = [[-1.66, .709, signe * .209], [-1.55, .731, signe * .251],
          [-1.41, .690, signe * .271], [-1.25, .597, signe * .237], [-1.19, .543, signe * .208]];
        tube(durites, courbe(p, fin ? 3 : 1), .011, fin ? 12 : 6);
        for (const index of [0, p.length - 1]) {
          const axe = unit(sub(p[index === 0 ? 1 : index - 1], p[index]));
          tube(colliers, [add(p[index], mul(axe, .016)), add(p[index], mul(axe, .025))], .0135, fin ? 12 : 6);
          if (fin) {
            const centre = add(add(p[index], mul(axe, .0205)), [0, .013, 0]);
            boite(colliers, centre, [.012, .005, .008], .001);
          }
        }
      }
      ajouter('durites', durites, 7.125, CARBONE, 55); ajouter('colliers', colliers);

      // Diffuseur : plafond relevé, six cloisons pleines de 5 mm => cinq canaux.
      // Le dessous et les sorties arrière restent ouverts ; aucun panneau les bouche.
      const plancher = [], cloisons = [], nx = fin ? 10 : 3;
      const profilDiff = t => ({ x: -1.075 - 1.05 * t, y: .127 + .119 * t * t,
        largeur: .355 + .054 * t, bas: .105 + .008 * t });
      const grille = Array.from({ length: nx + 1 }, (_, i) => profilDiff(i / nx));
      for (let i = 0; i < nx; i++) {
        const a = grille[i], b = grille[i + 1];
        for (const dessous of [false, true]) {
          const d = dessous ? -.007 : 0;
          quad(plancher, [a.x, a.y + d, -a.largeur], [b.x, b.y + d, -b.largeur],
            [b.x, b.y + d, b.largeur], [a.x, a.y + d, a.largeur], [0, dessous ? -1 : 1, 0]);
        }
        for (const signe of [-1, 1]) quad(plancher, [a.x, a.y, signe * a.largeur],
          [b.x, b.y, signe * b.largeur], [b.x, b.y - .007, signe * b.largeur],
          [a.x, a.y - .007, signe * a.largeur], [0, 0, signe]);
      }
      for (const i of [0, nx]) {
        const a = grille[i];
        quad(plancher, [a.x, a.y, -a.largeur], [a.x, a.y, a.largeur],
          [a.x, a.y - .007, a.largeur], [a.x, a.y - .007, -a.largeur], [i ? -1 : 1, 0, 0]);
      }
      for (let canal = 0; canal <= 5; canal++) {
        const zRel = -1 + canal * .4, demi = .0025;
        for (let i = 0; i < nx; i++) {
          const a = grille[i], b = grille[i + 1], za = zRel * (a.largeur - demi), zb = zRel * (b.largeur - demi);
          for (const signe of [-1, 1]) quad(cloisons,
            [a.x, a.bas, za + signe * demi], [b.x, b.bas, zb + signe * demi],
            [b.x, b.y - .007, zb + signe * demi], [a.x, a.y - .007, za + signe * demi], [0, 0, signe]);
          for (const haut of [false, true]) quad(cloisons,
            [a.x, haut ? a.y - .007 : a.bas, za - demi], [b.x, haut ? b.y - .007 : b.bas, zb - demi],
            [b.x, haut ? b.y - .007 : b.bas, zb + demi], [a.x, haut ? a.y - .007 : a.bas, za + demi], [0, haut ? 1 : -1, 0]);
        }
        for (const i of [0, nx]) {
          const a = grille[i], z = zRel * (a.largeur - demi);
          quad(cloisons, [a.x, a.bas, z - demi], [a.x, a.bas, z + demi],
            [a.x, a.y - .007, z + demi], [a.x, a.y - .007, z - demi], [i ? -1 : 1, 0, 0]);
        }
      }
      ajouter('diffuseur-plancher', plancher, 7.125, CARBONE, 40);
      ajouter('diffuseur-cloisons', cloisons, 7.125, CARBONE, 40);

      const boitier = [], lentille = [], attache = [];
      boite(boitier, [-2.008, .365, 0], [.118, .114, .148], fin ? .009 : .005);
      boite(lentille, [-2.072, .365, 0], [.016, .090, .122], .004);
      boite(attache, [-1.944, .365, 0], [.065, .054, .060], fin ? .004 : 0);
      if (fin) {
        // Stries optiques de la lentille, même rouge et même matériau émissif.
        for (let j = 0; j < 11; j++) {
          const z = -.050 + j * .010;
          tube(lentille, [[-2.080, .329, z], [-2.080, .401, z]], .0018, 6);
        }
        for (const z of [-.063, .063]) for (const y of [.319, .411]) {
          tube(attache, [[-2.066, y, z], [-2.071, y, z]], .0038, 6);
        }
      }
      ajouter('feu-boitier', boitier, 7.125, CARBONE, 40);
      ajouter('feu-lentille', lentille, 16, ROUGE, 48);
      ajouter('feu-attache', attache);
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
