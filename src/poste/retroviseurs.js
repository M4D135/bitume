/* BITUME — deux rétroviseurs du poste, en mètres et couleurs linéaires.
   Géométrie autonome. x avant, y haut, z droite. Aucune texture ni marque.
   glaces.g/d : contour CCW vu depuis l'extérieur, coins HG, HD, BD, BG dans
   le plan de la glace ; le consommateur y projette son propre rendu arrière. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI, FORME = 3.2;
  const ROUGE = [.62, .035, .018], CHROME = [.72, .73, .75];
  const plus = (a, b) => a.map((v, i) => v + b[i]);
  const moins = (a, b) => a.map((v, i) => v - b[i]);
  const fois = (a, s) => a.map(v => v * s);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unite = a => fois(a, 1 / Math.hypot(...a));
  const puissance = (a, e) => Math.abs(a) < 1e-12 ? 0 : Math.sign(a) * Math.pow(Math.abs(a), e);

  function repere(k) {
    const c = Math.cos(.179), s = Math.sin(.179), cp = Math.cos(.12), sp = Math.sin(.12);
    return {
      k,
      centre: [.295, k > 0 ? .557 : .5605, k > 0 ? .3377 : -.335],
      h: [-k * s, 0, c], v: [c * sp, cp, k * s * sp], n: [-c * cp, sp, -k * s * cp]
    };
  }
  const point = (r, h, v, d = 0) => plus(r.centre, plus(fois(r.h, h), plus(fois(r.v, v), fois(r.n, d))));
  const ovale = (a, b, t) => [a * puissance(Math.cos(t), 2 / FORME), b * puissance(Math.sin(t), 2 / FORME)];

  function glace(k) {
    const r = repere(k), a = .0465, b = .028;
    return {
      centre: r.centre.slice(), normale: r.n.slice(), largeur: 2 * a, hauteur: 2 * b,
      contour: Array.from({ length: 32 }, (_, i) => point(r, ...ovale(a, b, 2 * PI * i / 32))),
      coins: [[-a, b], [a, b], [a, -b], [-a, -b]].map(([h, v]) => point(r, h, v))
    };
  }

  // Les indices partagés donnent une seule normale lissée par sommet. Les
  // bouchons utilisent leurs propres indices afin de conserver leurs arêtes.
  function maillage(sommets, faces) {
    const normales = sommets.map(() => [0, 0, 0]);
    for (const [a, b, c] of faces) {
      const n = croix(moins(sommets[b], sommets[a]), moins(sommets[c], sommets[a]));
      for (const i of [a, b, c]) normales[i] = plus(normales[i], n);
    }
    const ns = normales.map(unite);
    return faces.map(([a, b, c]) => [sommets[a], sommets[b], sommets[c], ns[a], ns[b], ns[c]]);
  }
  const quad = (f, a, b, c, d) => { f.push([a, b, c], [a, c, d]); };

  // Repères du contour extérieur de 05-pause (1672 × 941), convertis
  // en mètres dans le plan de l’épaulement à 16 mm derrière la glace.
  // Les deux profils gardent leurs asymétries ; aucune donnée image au rendu.
  const PROFILS = {
    g: [
      [-0.04893686, 0.02168914], [-0.05064823, 0.01500780], [-0.05137792, 0.00830469],
      [-0.05100590, -0.00178312], [-0.04966036, -0.01188463], [-0.04681630, -0.01869409],
      [-0.04240938, -0.02390364], [-0.03250790, -0.02804224], [-0.01606864, -0.03116857],
      [0.00042172, -0.03296847], [0.01698261, -0.03376822], [0.03028891, -0.03373594],
      [0.04023843, -0.03049407], [0.04683203, -0.02538033], [0.05288692, -0.00965047],
      [0.05341609, -0.00283586], [0.05191383, 0.00407744], [0.04800047, 0.01281376],
      [0.04244598, 0.01921444], [0.03557472, 0.02428699], [0.02536108, 0.02878846],
      [0.01185914, 0.03202440], [-0.00154554, 0.03387574], [-0.01486702, 0.03503468],
      [-0.02805645, 0.03414182], [-0.03457784, 0.03233563], [-0.04105516, 0.02985568],
    ],
    d: [
      [-0.03826514, 0.02286670], [-0.04690029, 0.01462965], [-0.05111596, 0.00759645],
      [-0.05337298, -0.00277262], [-0.05284684, -0.00958281], [-0.04284127, -0.02816246],
      [-0.03622823, -0.03156603], [-0.02626114, -0.03310694], [-0.01300117, -0.03380527],
      [0.00354529, -0.03232462], [0.02001471, -0.03018346], [0.03315430, -0.02754400],
      [0.04308643, -0.02240047], [0.04855373, -0.01480563], [0.05041352, -0.00837333],
      [0.05176367, 0.00173131], [0.05181498, 0.01180893], [0.04989620, 0.02150343],
      [0.04493844, 0.02875044], [0.03852622, 0.03257967], [0.02542601, 0.03413876],
      [0.01223090, 0.03502277], [-0.00109626, 0.03385512], [-0.01450660, 0.03199510],
      [-0.02803175, 0.02806286],
    ],
  };

  // Courbe périodique C1 ; l'échantillonnage garde les vrais volumes en 3D.
  function profil(cote, t) {
    const p = PROFILS[cote], n = p.length, q = t * n, i = Math.floor(q), u = q - i;
    const a = p[(i + n - 1) % n], b = p[i % n], c = p[(i + 1) % n], d = p[(i + 2) % n];
    return [0, 1].map(j => .5 * ((2 * b[j]) + (-a[j] + c[j]) * u +
      (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u +
      (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * u * u * u));
  }

  // Coque en goutte : ouverture, épaulement galbé puis dos fermé de 69 mm.
  // La silhouette culmine à l'épaulement ; les sections arrière se resserrent.
  function coque(r) {
    const sections = [
      [0, .0006], [.60, .004], [.98, .010], [1, .016],
      [.985, .026], [.94, .038], [.82, .051], [.61, .061], [.33, .066], [.11, .068]
    ];
    const s = [], f = [], nb = 96, cote = r.k < 0 ? 'g' : 'd';
    const rayon = moins(r.centre, [-.61, .779, 0]), distance = -dot(r.n, rayon);
    const centre = profondeur => plus(r.centre, fois(rayon, profondeur / distance));
    for (let i = 0; i < sections.length; i++) {
      const [e, profondeur] = sections[i], rr = { ...r, centre: centre(profondeur) };
      for (let j = 0; j < nb; j++) {
        const [h, v] = profil(cote, j / nb);
        const t = Math.atan2(puissance(v / .033, FORME / 2), puissance(h / .053, FORME / 2));
        const bord = ovale(.04715, .02865, t);
        const perspective = (1 + profondeur / distance) / (1 + .016 / distance);
        const arriere = Math.max(0, (profondeur - .016) / .053);
        const x = i < 2 ? bord[0] * (1 - e) + h * perspective * e : h * perspective * e;
        const y = i < 2 ? bord[1] * (1 - e) + v * perspective * e : v * perspective * e;
        s.push(point(rr, x + r.k * .002 * arriere * arriere, y - .0015 * arriere * arriere));
      }
    }
    for (let i = 0; i < sections.length - 1; i++) for (let j = 0; j < nb; j++) {
      const a = i * nb + j, b = i * nb + (j + 1) % nb;
      quad(f, a, a + nb, b + nb, b);
    }
    const pole = s.length;
    s.push(point({ ...r, centre: centre(.0685) }, r.k * .002, -.0015));
    const dernier = (sections.length - 1) * nb;
    for (let j = 0; j < nb; j++) f.push([dernier + j, pole, dernier + (j + 1) % nb]);
    return maillage(s, f);
  }

  // Jonc fermé balayé sur la superellipse : vraie section elliptique en relief,
  // sans bandes peintes ni couleurs incorporées dans les triangles.
  function jonc(r, a, b, rayon, relief, d, cotes = 64, section = 8) {
    const s = [], f = [];
    for (let i = 0; i < cotes; i++) {
      const [h, v] = ovale(a, b, 2 * PI * i / cotes);
      const grad = unite([puissance(h / a, FORME - 1) / a, puissance(v / b, FORME - 1) / b, 0]);
      for (let j = 0; j < section; j++) {
        const t = 2 * PI * j / section, e = rayon * Math.cos(t);
        s.push(point(r, h + grad[0] * e, v + grad[1] * e, d + relief * Math.sin(t)));
      }
    }
    for (let i = 0; i < cotes; i++) for (let j = 0; j < section; j++) {
      const ni = (i + 1) % cotes, nj = (j + 1) % section;
      quad(f, i * section + j, ni * section + j, ni * section + nj, i * section + nj);
    }
    return maillage(s, f);
  }

  // Petit volume de révolution aplati pour les embases et les têtes de vis.
  function pastille(r, a, b, epaisseur, cotes = 24, forme = 'pleine') {
    const s = [], f = [];
    const profil = forme === 'col'
      ? [[1, 0], [.98, epaisseur * .2], [.78, epaisseur * .72], [.60, epaisseur]]
      : [[.82, 0], [1, epaisseur * .25], [1, epaisseur * .65], [.84, epaisseur]];
    if (forme === 'vis') profil.push([.36, epaisseur], [.36, epaisseur * .45]);
    for (let i = 0; i < profil.length; i++) for (let j = 0; j < cotes; j++) {
      const [e, d] = profil[i];
      const t = 2 * PI * j / cotes;
      // Empreinte hexagonale creusée dans la tête : véritable paroi et fond.
      const hex = forme === 'vis' && i >= 4 ? Math.cos(PI / 6) / Math.cos((t + PI / 6) % (PI / 3) - PI / 6) : 1;
      s.push(point(r, a * e * hex * Math.cos(t), b * e * hex * Math.sin(t), d));
    }
    for (let i = 0; i < profil.length - 1; i++) for (let j = 0; j < cotes; j++) {
      const a0 = i * cotes + j, a1 = i * cotes + (j + 1) % cotes;
      quad(f, a0, a1, a1 + cotes, a0 + cotes);
    }
    // Faces planes, sans lissage au raccord avec les flancs.
    const dernier = profil.length - 1;
    for (const [anneau, d, sens] of [[0, 0, -1], [dernier, profil[dernier][1], 1]]) {
      const debut = s.length;
      for (let j = 0; j < cotes; j++) s.push(s[anneau * cotes + j].slice());
      const centre = s.length; s.push(point(r, 0, 0, d));
      for (let j = 0; j < cotes; j++) {
        const a0 = debut + j, a1 = debut + (j + 1) % cotes;
        f.push(sens > 0 ? [centre, a0, a1] : [centre, a1, a0]);
      }
    }
    return maillage(s, f);
  }

  function tube(points, rayons, cotes = 16, profile = false) {
    const s = [], f = [];
    for (let i = 0; i < points.length; i++) {
      const axe = unite(moins(points[Math.min(i + 1, points.length - 1)], points[Math.max(0, i - 1)]));
      const u = unite(croix([0, 1, 0], axe)), v = croix(axe, u);
      for (let j = 0; j < cotes; j++) {
        const t = 2 * PI * j / cotes;
        // Section en goutte : corde allongée et flanc arrière aminci, sans pli.
        const a = profile ? 1.28 : 1, b = profile ? .93 * (1 + .18 * Math.cos(t)) : 1;
        s.push(plus(points[i], plus(fois(u, a * rayons[i] * Math.cos(t)), fois(v, b * rayons[i] * Math.sin(t)))));
      }
    }
    for (let i = 0; i < points.length - 1; i++) for (let j = 0; j < cotes; j++) {
      const a = i * cotes + j, b = i * cotes + (j + 1) % cotes;
      quad(f, a, b, b + cotes, a + cotes);
    }
    for (const [i, sens] of [[0, -1], [points.length - 1, 1]]) {
      const debut = s.length;
      for (let j = 0; j < cotes; j++) s.push(s[i * cotes + j].slice());
      const centre = s.length; s.push(points[i].slice());
      for (let j = 0; j < cotes; j++) {
        const a = debut + j, b = debut + (j + 1) % cotes;
        f.push(sens > 0 ? [centre, a, b] : [centre, b, a]);
      }
    }
    return maillage(s, f);
  }

  B.poste.retroviseurs = {
    glaces: { g: glace(-1), d: glace(1) },
    creer(options = {}) {
      // Argument réservé au contrat commun du poste ; les cotes restent fixes.
      const pieces = [];
      const ajouter = (nom, tri, mat, couleur, groupe = 'caisse') => pieces.push({ nom, tri, mat, couleur: couleur.slice(), groupe });
      const glaces = { g: glace(-1), d: glace(1) };
      for (const [cote, k] of [['g', -1], ['d', 1]]) {
        const r = repere(k), g = glaces[cote];
        ajouter('retroviseur-coque-' + cote, coque(r), 16, ROUGE);
        // Bord roulé, assez large pour que sa face convexe accroche la lumière
        // au-dessus du verre et du joint, y compris à l'échelle de la vue pilote.
        ajouter('retroviseur-jonc-' + cote, jonc(r, .0478, .0293, .00135, .00125, .00125, 64, 6), 1.25, CHROME);
        ajouter('retroviseur-gorge-' + cote, jonc(r, .04665, .02815, .00035, .0004, -.00015, 64, 4), 7.25, [.009, .008, .007]);
        ajouter('retroviseur-glace-' + cote, g.contour.map((p, i) => [g.centre.slice(), p.slice(), g.contour[(i + 1) % 32].slice(), g.normale.slice(), g.normale.slice(), g.normale.slice()]), 1.25, [.51, .55, .57], 'glace-' + cote);

        const embase = { centre: [.275, .533, k * .2565], h: [1, 0, 0], v: [0, k * .5, -Math.sqrt(.75)], n: [0, Math.sqrt(.75), k * .5] };
        ajouter('retroviseur-joint-embase-' + cote, pastille(embase, .0110, .0080, .0012), 7.25, [.012, .011, .010]);
        const metal = { ...embase, centre: point(embase, 0, 0, .00085) };
        ajouter('retroviseur-embase-' + cote, pastille(metal, .0105, .0075, .0031), 1.125, [.49, .50, .51]);

        const debut = point(embase, .001, 0, .0025), fin = point(r, -k * .0505, -.0195, -.016);
        const axe = moins(fin, debut);
        const p1 = plus(debut, fois(axe, 1 / 3)), p2 = plus(debut, fois(axe, 2 / 3));
        const points = [], rayons = [];
        for (let j = 0; j <= 8; j++) {
          const t = j / 8, u = 1 - t;
          points.push([0, 1, 2].map(i => u * u * u * debut[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * fin[i]));
          rayons.push(.0046 + .0007 * t + .0004 * t * t);
        }
        ajouter('retroviseur-pied-' + cote, tube(points, rayons, 24, true), 16, ROUGE);
        // Le col part dans le plan de la platine ; aucun anneau suspendu sous elle.
        const col = { ...embase, centre: point(embase, .001, 0, .00335) };
        ajouter('retroviseur-collier-' + cote, pastille(col, .0062, .0048, .0032, 24, 'col'), 1.25, CHROME);
        for (const sens of [-1, 1]) {
          const vis = { ...embase, centre: point(metal, sens * .0070, 0, .0028) };
          ajouter('retroviseur-vis-' + cote + (sens < 0 ? '-av' : '-ar'), pastille(vis, .00145, .00145, .0008, 12, 'vis'), 1.25, [.42, .43, .44]);
        }
      }
      B.poste.retroviseurs.glaces = glaces;
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
