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

  // Coque creuse : lèvre frontale, épaulement de 108 × 67 mm et dos bombé.
  // Le dos recule légèrement vers le bas et l'extérieur, dans le prolongement
  // du regard du pilote : le bombé reste centré malgré sa profondeur.
  function coque(r) {
    const sections = [
      [.0490, .0302, -.0006], [.0510, .0320, -.0015],
      [.0520, .0324, -.017], [.0540, .0335, -.039],
      [.0525, .0326, -.046], [.0470, .0292, -.054],
      [.0360, .0224, -.060], [.0190, .0118, -.063], [.0060, .0037, -.064]
    ];
    const s = [], f = [], nb = 64;
    const rayon = moins(r.centre, [-.61, .779, 0]), distance = -dot(r.n, rayon);
    const centre = profondeur => plus(plus(r.centre, fois(rayon, profondeur / distance)), fois(r.h, -r.k * .0012 * Math.max(0, 1 - profondeur / .017)));
    for (const [a, b, d] of sections) {
      const rr = { ...r, centre: centre(-d) };
      for (let j = 0; j < nb; j++) s.push(point(rr, ...ovale(a, b, 2 * PI * j / nb)));
    }
    for (let i = 0; i < sections.length - 1; i++) for (let j = 0; j < nb; j++) {
      const a = i * nb + j, b = i * nb + (j + 1) % nb;
      quad(f, a, a + nb, b + nb, b);
    }
    const pole = s.length;
    s.push(centre(.06415));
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
  function pastille(r, a, b, epaisseur, cotes = 24) {
    const s = [], f = [];
    const profil = [[.82, 0], [1, epaisseur * .25], [1, epaisseur * .65], [.84, epaisseur]];
    for (const [e, d] of profil) for (let j = 0; j < cotes; j++) {
      const t = 2 * PI * j / cotes;
      s.push(point(r, a * e * Math.cos(t), b * e * Math.sin(t), d));
    }
    for (let i = 0; i < profil.length - 1; i++) for (let j = 0; j < cotes; j++) {
      const a0 = i * cotes + j, a1 = i * cotes + (j + 1) % cotes;
      quad(f, a0, a1, a1 + cotes, a0 + cotes);
    }
    // Faces planes, sans lissage au raccord avec les flancs.
    for (const [anneau, d, sens] of [[0, 0, -1], [3, epaisseur, 1]]) {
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

  function tube(points, rayons, cotes = 16) {
    const s = [], f = [];
    for (let i = 0; i < points.length; i++) {
      const axe = unite(moins(points[Math.min(i + 1, points.length - 1)], points[Math.max(0, i - 1)]));
      const u = unite(croix([0, 1, 0], axe)), v = croix(axe, u);
      for (let j = 0; j < cotes; j++) {
        const t = 2 * PI * j / cotes;
        s.push(plus(points[i], plus(fois(u, rayons[i] * Math.cos(t)), fois(v, rayons[i] * Math.sin(t)))));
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
        ajouter('retroviseur-jonc-' + cote, jonc(r, .0491, .03065, .0011, .0012, .0005), 1.25, CHROME);
        ajouter('retroviseur-gorge-' + cote, jonc(r, .0474, .0289, .0009, .00045, -.00025, 32, 6), 7.25, [.009, .008, .007]);
        ajouter('retroviseur-glace-' + cote, g.contour.map((p, i) => [g.centre.slice(), p.slice(), g.contour[(i + 1) % 32].slice(), g.normale.slice(), g.normale.slice(), g.normale.slice()]), 1.25, [.51, .55, .57], 'glace-' + cote);

        const embase = { centre: [.275, .533, k * .2565], h: [1, 0, 0], v: [0, k * .5, -Math.sqrt(.75)], n: [0, Math.sqrt(.75), k * .5] };
        ajouter('retroviseur-joint-embase-' + cote, pastille(embase, .0110, .0080, .0012), 7.25, [.012, .011, .010]);
        const metal = { ...embase, centre: point(embase, 0, 0, .00085) };
        ajouter('retroviseur-embase-' + cote, pastille(metal, .0105, .0075, .0031), 1.125, [.49, .50, .51]);

        const debut = point(embase, .001, 0, .0025), fin = point(r, -k * .049, -.017, -.014);
        const p1 = plus(debut, [.006, .002, k * .009]), p2 = plus(fin, [-.006, -.002, -k * .010]);
        const points = [], rayons = [];
        for (let j = 0; j <= 8; j++) {
          const t = j / 8, u = 1 - t;
          points.push([0, 1, 2].map(i => u * u * u * debut[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * fin[i]));
          rayons.push(.0043 + .0012 * t * t);
        }
        ajouter('retroviseur-pied-' + cote, tube(points, rayons), 16, ROUGE);
        const col = [points[0], plus(points[0], fois(moins(points[1], points[0]), .8))];
        ajouter('retroviseur-collier-' + cote, tube(col, [.0050, .0050]), 1.25, CHROME);
        for (const sens of [-1, 1]) {
          const vis = { ...embase, centre: point(metal, sens * .0070, 0, .0028) };
          ajouter('retroviseur-vis-' + cote + (sens < 0 ? '-av' : '-ar'), pastille(vis, .00145, .00145, .0008, 12), 1.25, [.42, .43, .44]);
        }
      }
      B.poste.retroviseurs.glaces = glaces;
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
