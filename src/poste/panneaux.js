/* BITUME — panneaux peints originaux, mobilier de piste de la fin des années 1970–1980.
   Mètres, y vertical, face lisible vers -z ; le texte va donc de +x vers -x.
   Bandeau : tôle 8 × .9, bas .18 ; grand : 7 × 2.8, bas 1.15, deux pieds.
   Passerelle : largeur hors tout 16, panneau de 5.5 à 6.9, passage libre
   |x| < 7.45 sur 0 <= y < 5.5. Le cadre est contenu dans les cotes de la tôle.
   Couleurs déjà linéaires. Matière 24 : peinture/tôle ; .25 : acier du cadre.
   Niveau 0 : relief et vieillissement ; niveau 1 : silhouette et lettrage conservés.
   Aucun cache partagé entre créations ; graine entière uint32 ou chaîne FNV-1a. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const ACIER = [.19, .19, .185];
  const PALETTES = [
    { fond: [.61, .54, .40], encre: [.35, .038, .020], accent: [.072, .105, .078], mot: 'QEVRAN' },
    { fond: [.018, .072, .10], encre: [.67, .59, .44], accent: [.38, .095, .03], mot: 'ZUNEKI' },
    { fond: [.43, .23, .055], encre: [.035, .030, .021], accent: [.62, .56, .42], mot: 'VYRELO' },
    { fond: [.038, .095, .060], encre: [.65, .58, .44], accent: [.29, .034, .020], mot: 'OXUVEN' }
  ];
  // Alphabet dessiné ici : bâtons et pans coupés, sans police ni signe commercial.
  const O = [[.12, 0, .56, 0], [.56, 0, .68, .14], [.68, .14, .68, .86],
    [.68, .86, .56, 1], [.56, 1, .12, 1], [.12, 1, 0, .86],
    [0, .86, 0, .14], [0, .14, .12, 0]];
  const GLYPHES = {
    A: [[0, 0, .34, 1], [.34, 1, .68, 0], [.15, .41, .53, .41]],
    E: [[0, 0, 0, 1], [0, 1, .65, 1], [0, .52, .53, .52], [0, 0, .65, 0]],
    I: [[0, 1, .60, 1], [.30, 0, .30, 1], [0, 0, .60, 0]],
    K: [[0, 0, 0, 1], [.04, .46, .65, 1], [.22, .62, .68, 0]],
    L: [[0, 1, 0, 0], [0, 0, .65, 0]],
    N: [[0, 0, 0, 1], [0, 1, .68, 0], [.68, 0, .68, 1]],
    O,
    Q: O.concat([[.43, .22, .74, -.05]]),
    R: [[0, 0, 0, 1], [0, 1, .52, 1], [.52, 1, .68, .85],
      [.68, .85, .68, .64], [.68, .64, .50, .51], [.50, .51, 0, .51], [.35, .51, .70, 0]],
    U: [[0, 1, 0, .14], [0, .14, .14, 0], [.14, 0, .54, 0], [.54, 0, .68, .14], [.68, .14, .68, 1]],
    V: [[0, 1, .34, 0], [.34, 0, .68, 1]],
    X: [[0, 0, .68, 1], [0, 1, .68, 0]],
    Y: [[0, 1, .34, .50], [.68, 1, .34, .50], [.34, .50, .34, 0]],
    Z: [[0, 1, .68, 1], [.68, 1, 0, 0], [0, 0, .68, 0]]
  };

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
  const mix = (a, b, t) => a.map((v, i) => v * (1 - t) + b[i] * t);
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));

  function graineDe(v) {
    if (typeof v === 'string') {
      let n = 2166136261;
      for (let i = 0; i < v.length; i++) n = Math.imul(n ^ v.charCodeAt(i), 16777619);
      return n >>> 0;
    }
    return typeof v === 'number' && Number.isFinite(v) ? v >>> 0 : 1;
  }
  function hasard(g) {
    let s = g >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Chaque primitive fournit sa direction extérieure ; les courbes conservent leurs
  // normales analytiques, les arêtes vives des chants et embouts restent franches.
  function triangle(p, a, b, c, na, nb = na, nc = na) {
    let f = cross(sub(b, a), sub(c, a));
    if (dot(f, f) < 1e-24) return;
    if (!na) na = nb = nc = unit(f);
    if (dot(f, add(add(na, nb), nc)) < 0) {
      [b, c] = [c, b]; [nb, nc] = [nc, nb];
    }
    p.tri.push([a, b, c, na, nb, nc]);
  }
  function quad(p, a, b, c, d, n) {
    triangle(p, a, b, c, n); triangle(p, a, c, d, n);
  }

  // Profil rectangulaire chanfreiné, extrudé entre deux points. 28 triangles
  // près de la caméra, 12 au loin ; aucune sphère de raccord cachée.
  function barre(p, a, b, largeur, profondeur, detail) {
    const axe = unit(sub(b, a));
    const u = unit(cross(axe, Math.abs(axe[2]) > .95 ? [0, 1, 0] : [0, 0, 1]));
    const v = cross(axe, u), w = largeur / 2, h = profondeur / 2;
    const r = Math.min(.006, w * .18, h * .18);
    const profil = detail ? [[-w + r, -h], [w - r, -h], [w, -h + r], [w, h - r],
      [w - r, h], [-w + r, h], [-w, h - r], [-w, -h + r]] : [[-w, -h], [w, -h], [w, h], [-w, h]];
    const point = (centre, q) => add(centre, add(mul(u, q[0]), mul(v, q[1])));
    const n = profil.length, debut = profil.map(q => point(a, q)), fin = profil.map(q => point(b, q));
    const nf = profil.map((q, i) => {
      const t = profil[(i + 1) % n];
      return unit(add(mul(u, t[1] - q[1]), mul(v, q[0] - t[0])));
    });
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ni = detail ? unit(add(nf[(i + n - 1) % n], nf[i])) : nf[i];
      const nj = detail ? unit(add(nf[i], nf[j])) : nf[i];
      triangle(p, debut[i], debut[j], fin[j], ni, nj, nj);
      triangle(p, debut[i], fin[j], fin[i], ni, nj, ni);
    }
    for (let i = 1; i < n - 1; i++) {
      triangle(p, debut[0], debut[i + 1], debut[i], mul(axe, -1));
      triangle(p, fin[0], fin[i], fin[i + 1], axe);
    }
  }

  // Tête bombée à huit côtés, deux anneaux et un sommet. Normales lissées
  // vers le sommet ; le disque inférieur est fermé contre la surface porteuse.
  function rivet(p, centre, n, rayon) {
    const u = unit(cross(n, Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0]));
    const v = cross(n, u), bas = [], haut = [], nb = [], nh = [];
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4, d = add(mul(u, Math.cos(angle)), mul(v, Math.sin(angle)));
      bas.push(add(centre, mul(d, rayon)));
      haut.push(add(centre, add(mul(d, rayon * .72), mul(n, rayon * .45))));
      nb.push(unit(add(d, mul(n, .25)))); nh.push(unit(add(mul(d, .65), n)));
    }
    const sommet = add(centre, mul(n, rayon * .64));
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      triangle(p, bas[i], bas[j], haut[j], nb[i], nb[j], nh[j]);
      triangle(p, bas[i], haut[j], haut[i], nb[i], nh[j], nh[i]);
      triangle(p, haut[i], haut[j], sommet, nh[i], nh[j], n);
    }
    for (let i = 1; i < 7; i++) triangle(p, bas[0], bas[i + 1], bas[i], mul(n, -1));
  }

  // Découpage convexe 2D : les couches de peinture suivent EXACTEMENT les
  // triangles cabossés du support, sans traverser la tôle ni flotter au-dessus.
  function couper(poly, a, b) {
    const cote = q => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
    const sortie = [];
    if (!poly.length) return sortie;
    let s = poly[poly.length - 1], ds = cote(s);
    for (const e of poly) {
      const de = cote(e);
      if ((ds >= 0) !== (de >= 0)) {
        const t = ds / (ds - de);
        sortie.push([s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t]);
      }
      if (de >= 0) sortie.push(e);
      s = e; ds = de;
    }
    return sortie;
  }

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const type = o.type === 'grand' || o.type === 'passerelle' ? o.type : 'bandeau';
    const detail = o.niveau !== 1, g = graineDe(o.graine), palette = PALETTES[g & 3];
    const rng = hasard(g ^ 0x927c3d5b), patine = hasard(g ^ 0x35ef0217);
    const W = type === 'bandeau' ? 8 : type === 'grand' ? 7 : 16;
    const H = type === 'bandeau' ? .9 : type === 'grand' ? 2.8 : 1.4;
    const Y = type === 'bandeau' ? .18 : type === 'grand' ? 1.15 : 5.5;
    const nx = detail ? (type === 'bandeau' ? 32 : type === 'grand' ? 28 : 40) : (type === 'passerelle' ? 4 : 2);
    const ny = detail ? (type === 'grand' ? 10 : type === 'passerelle' ? 5 : 6) : 1;
    const panneaux = type === 'grand' ? 3 : type === 'bandeau' ? 4 : 8;
    const pieces = [];
    function piece(nom, mat, couleur) {
      const p = { nom: 'poste-panneaux-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'panneaux' };
      pieces.push(p); return p;
    }
    const face = piece('tole-facade', 24, palette.fond);
    const dos = piece('tole-dos', 24, mix(palette.fond, [.10, .105, .085], .65));
    const chants = piece('tole-chants', 24, mix(palette.fond, [.20, .18, .13], .35));
    const cadre = piece('cadre', .25, ACIER);
    const encre = piece('lettres-' + palette.mot.toLowerCase(), 24, palette.encre);
    const encreUse = piece('peinture-usee', 24, mix(palette.fond, palette.encre, .18));
    const dessin = piece('dessins-abstraits', 24, palette.accent);
    const joints = piece('joints', 24, mix(palette.fond, [.025, .025, .020], .52));
    const metal = piece('eclats-metal', .25, ACIER);
    const oxyde = piece('eclats-oxyde', 24, [.105, .042, .018]);
    const salissure = piece('coulures', 24, mix(palette.fond, [.075, .044, .020], .46));
    const pouss = piece('poussiere', 24, mix(palette.fond, [.13, .095, .050], .24));
    const fix = piece('rivets', .25, ACIER);

    const phase = rng() * 6.283185307179586;
    const bosses = Array.from({ length: 7 }, () => ({
      x: (rng() - .5) * W * .9, y: Y + H * (.12 + rng() * .76),
      rx: .20 + rng() * .45, ry: .12 + rng() * Math.min(.55, H * .3), a: (rng() - .4) * .022
    }));
    function zT( x, y ) {
      if (!detail) return -.060;
      const u = (x + W / 2) / W, v = (y - Y) / H;
      let dz = .0038 * Math.sin(u * panneaux * Math.PI * 2 + phase) * Math.sin(v * Math.PI);
      for (const b of bosses) {
        const r2 = ((x - b.x) / b.rx) ** 2 + ((y - b.y) / b.ry) ** 2;
        if (r2 < 1) dz += b.a * (1 - r2) ** 3;
      }
      return -.060 + dz * Math.sin(Math.PI * borne(u, 0, 1)) * Math.sin(Math.PI * borne(v, 0, 1));
    }
    function normale(x, y) {
      if (!detail) return [0, 0, -1];
      const e = .0001;
      return unit([(zT(x + e, y) - zT(x - e, y)) / (2 * e), (zT(x, y + e) - zT(x, y - e)) / (2 * e), -1]);
    }
    const grille = [];
    for (let j = 0; j <= ny; j++) {
      const ligne = [];
      for (let i = 0; i <= nx; i++) {
        const x = W / 2 - i * W / nx, y = Y + j * H / ny;
        ligne.push({ p: [x, y, zT(x, y)], n: normale(x, y) });
      }
      grille.push(ligne);
    }
    const arriere = a => [a[0], a[1], a[2] + .006];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = grille[j][i], b = grille[j][i + 1], c = grille[j + 1][i + 1], d = grille[j + 1][i];
      triangle(face, a.p, b.p, c.p, a.n, b.n, c.n);
      triangle(face, a.p, c.p, d.p, a.n, c.n, d.n);
      triangle(dos, arriere(a.p), arriere(c.p), arriere(b.p), mul(a.n, -1), mul(c.n, -1), mul(b.n, -1));
      triangle(dos, arriere(a.p), arriere(d.p), arriere(c.p), mul(a.n, -1), mul(d.n, -1), mul(c.n, -1));
    }
    for (let i = 0; i < nx; i++) for (const j of [0, ny]) {
      const a = grille[j][i].p, b = grille[j][i + 1].p;
      quad(chants, a, b, arriere(b), arriere(a), [0, j === 0 ? -1 : 1, 0]);
    }
    for (let j = 0; j < ny; j++) for (const i of [0, nx]) {
      const a = grille[j][i].p, b = grille[j + 1][i].p;
      quad(chants, a, b, arriere(b), arriere(a), [i === 0 ? 1 : -1, 0, 0]);
    }

    function surface(u, v) {
      const fu = borne(u / W * nx, 0, nx), fv = borne(v / H * ny, 0, ny);
      const i = Math.min(nx - 1, Math.floor(fu)), j = Math.min(ny - 1, Math.floor(fv));
      const a = fu - i, b = fv - j;
      const q = b <= a ? [grille[j][i], grille[j][i + 1], grille[j + 1][i + 1]] :
        [grille[j][i], grille[j + 1][i + 1], grille[j + 1][i]];
      const poids = b <= a ? [1 - a, a - b, b] : [1 - b, a, b - a];
      let z = 0, n = [0, 0, 0];
      for (let k = 0; k < 3; k++) { z += q[k].p[2] * poids[k]; n = add(n, mul(q[k].n, poids[k])); }
      return { p: [W / 2 - u, Y + v, z], n: unit(n) };
    }
    function peindre(p, poly, epaisseur = .0007) {
      const dessiner = pp => {
        if (pp.length < 3) return;
        const points = pp.map(q => { const s = surface(q[0], q[1]); s.p[2] -= epaisseur; return s; });
        for (let k = 1; k < points.length - 1; k++) {
          const a = points[0], b = points[k], c = points[k + 1];
          triangle(p, a.p, b.p, c.p, a.n, b.n, c.n);
        }
      };
      if (!detail) { dessiner(poly); return; }
      const imin = borne(Math.floor(Math.min(...poly.map(q => q[0])) / W * nx), 0, nx - 1);
      const imax = borne(Math.floor(Math.max(...poly.map(q => q[0])) / W * nx), 0, nx - 1);
      const jmin = borne(Math.floor(Math.min(...poly.map(q => q[1])) / H * ny), 0, ny - 1);
      const jmax = borne(Math.floor(Math.max(...poly.map(q => q[1])) / H * ny), 0, ny - 1);
      for (let j = jmin; j <= jmax; j++) for (let i = imin; i <= imax; i++) {
        const a = [i * W / nx, j * H / ny], b = [(i + 1) * W / nx, j * H / ny];
        const c = [(i + 1) * W / nx, (j + 1) * H / ny], d = [i * W / nx, (j + 1) * H / ny];
        for (const t of [[a, b, c], [a, c, d]]) {
          let pp = poly;
          for (let k = 0; k < 3 && pp.length; k++) pp = couper(pp, t[k], t[(k + 1) % 3]);
          dessiner(pp);
        }
      }
    }
    const rect = (p, x, y, w, h, e) => peindre(p, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], e);

    // Lettrage large peint au pochoir. Les bâtons sont de vrais polygones,
    // découpés contre la tôle ; ils restent dans les deux niveaux de détail.
    const tracesLettre = [];
    function mot(texte, u, v, largeur, hauteur) {
      const sx = largeur / (texte.length * .90 - .13), trait = .115;
      for (let k = 0; k < texte.length; k++) {
        const segments = GLYPHES[texte[k]];
        for (const s of segments) {
          const dx = s[2] - s[0], dy = s[3] - s[1], l = Math.hypot(dx, dy);
          const n = [-dy / l, dx / l];
          // Onglets communs aux deux segments : les angles du Q/O/R sont
          // continus et ne laissent plus dépasser les bouts des bâtons.
          function onglet(x, y, debut) {
            const voisins = segments.filter(t => t !== s &&
              ((t[0] === x && t[1] === y) || (t[2] === x && t[3] === y)));
            if (voisins.length !== 1) return n.map(a => a * trait / 2);
            const t = voisins[0], inverse = t[0] === x && t[1] === y;
            let vx = (inverse ? t[2] : t[0]) - x, vy = (inverse ? t[3] : t[1]) - y;
            const ll = Math.hypot(vx, vy);
            vx /= ll; vy /= ll;
            if (debut) { vx = -vx; vy = -vy; }
            const mx = n[0] - vy, my = n[1] + vx, ml = Math.hypot(mx, my);
            if (ml < .05) return n.map(a => a * trait / 2);
            const c = (mx * n[0] + my * n[1]) / ml;
            const facteur = trait / (2 * Math.max(.40, c) * ml);
            return [mx * facteur, my * facteur];
          }
          const a = onglet(s[0], s[1], true), b = onglet(s[2], s[3], false);
          const monde = q => [u + (k * .90 + q[0]) * sx, v + q[1] * hauteur];
          peindre(encre, [[s[0] + a[0], s[1] + a[1]], [s[2] + b[0], s[3] + b[1]],
            [s[2] - b[0], s[3] - b[1]], [s[0] - a[0], s[1] - a[1]]].map(monde));
          tracesLettre.push([monde([s[0], s[1]]), monde([s[2], s[3]])]);
        }
      }
    }
    if (type === 'grand') {
      mot(palette.mot, .66, 1.18, 5.78, 1.14);
      for (let k = 0; k < 4; k++) {
        const x = .40 + k * .59, haut = [.73, .86, .67, .78][k];
        peindre(dessin, [[x, .38], [x + .32, .38], [x + .74, haut], [x + .42, haut]]);
      }
      rect(encre, 3.03, .41, 3.28, .045);
      rect(dessin, 3.03, .54, 2.46, .11);
    } else {
      const portique = type === 'passerelle';
      mot(palette.mot, portique ? 4.12 : 2.10, H * .23, portique ? 8.15 : 4.85, H * .53);
      const echelle = portique ? 1.4 : 1;
      for (let k = 0; k < 4; k++) {
        const x = .27 + k * .30 * echelle, haut = H * [.76, .64, .81, .57][k];
        peindre(dessin, [[x, H * .19], [x + .15, H * .19], [x + .54, haut], [x + .39, haut]]);
      }
      rect(dessin, W - (portique ? 2.55 : .74), H * .27, portique ? 1.85 : .40, H * .12);
      rect(encre, W - (portique ? 2.55 : .74), H * .48, portique ? 1.30 : .40, H * .045);
    }

    const bord = type === 'passerelle' ? .055 : .032;
    const profondeur = type === 'passerelle' ? .18 : .08;
    const zCadre = type === 'passerelle' ? .008 : -.025;
    for (const y of [Y + bord / 2, Y + H - bord / 2])
      barre(cadre, [-W / 2, y, zCadre], [W / 2, y, zCadre], bord, profondeur, detail);
    for (const x of [-W / 2 + bord / 2, W / 2 - bord / 2])
      barre(cadre, [x, Y + bord, zCadre], [x, Y + H - bord, zCadre], bord, profondeur, detail);

    const xs = type === 'bandeau' ? [-3.35, 0, 3.35] : type === 'grand' ? [-2.45, 2.45] : [-7.74, 7.74];
    const piedL = type === 'passerelle' ? .28 : type === 'grand' ? .12 : .055;
    const piedP = type === 'passerelle' ? .42 : type === 'grand' ? .16 : .075;
    const socleL = type === 'passerelle' ? .52 : type === 'grand' ? .36 : .16;
    const socleP = type === 'passerelle' ? .68 : type === 'grand' ? .42 : .22;
    // Poteaux en contact avec le dos des traverses, sans flotter ni percer la tôle.
    const zPied = type === 'passerelle' ? .28 : type === 'grand' ? .09 : .05;
    xs.forEach((x, i) => {
      const pied = piece('pied-' + (i === 0 ? 'g' : i === xs.length - 1 ? 'd' : 'm'), .25, ACIER);
      barre(pied, [x, .018, zPied], [x, Y + H - .02, zPied], piedL, piedP, detail);
      barre(pied, [x, 0, zPied], [x, .018, zPied], socleL, socleP, detail);
      if (detail) for (const sens of [-1, 1]) rivet(fix,
        [x + sens * socleL * .33, .018, zPied - socleP * .24], [0, 1, 0], .012);
    });
    if (detail) {
      const renforts = piece('renforts-dos', .25, ACIER);
      for (const y of [Y + H * .22, Y + H * .80])
        barre(renforts, [-W / 2 + .08, y, zPied + .035], [W / 2 - .08, y, zPied + .035], .055, .065, true);
      if (type === 'passerelle') for (let i = 0; i < 8; i++) {
        const x = -7.7 + i * 1.925;
        barre(renforts, [x, Y + H * (i % 2 ? .80 : .22), .35],
          [x + 1.925, Y + H * (i % 2 ? .22 : .80), .35], .045, .045, true);
      }
    }
    for (let i = 1; i < panneaux; i++) rect(joints, W * i / panneaux - .004, bord, .008, H - bord * 2, .0008);

    const pointsRivets = [];
    const nR = detail ? panneaux : 1;
    for (let i = 0; i <= nR; i++) for (const v of [.067, H - .067]) {
      const u = .07 + (W - .14) * i / nR;
      pointsRivets.push([u, v]);
      const s = surface(u, v);
      if (detail) rivet(fix, add(s.p, mul(s.n, .001)), s.n, type === 'bandeau' ? .009 : .012);
      else peindre(fix, [[u, v + .014], [u + .014, v], [u, v - .014], [u - .014, v]], .001);
    }

    // Coulures qui partent des fixations ; leur extrémité s'amincit. Toutes
    // les variations utilisent un flux séparé, identique d'un niveau à l'autre.
    const nombreCoulures = detail ? panneaux * 2 : 2;
    for (let i = 0; i < nombreCoulures; i++) {
      const u = .10 + patine() * (W - .20), debut = H - .068;
      const longueur = H * (.10 + patine() * .25), l = .004 + patine() * .010;
      peindre(salissure, [[u - l, debut], [u + l, debut], [u + l * .4, debut - longueur * .55],
        [u, debut - longueur], [u - l * .3, debut - longueur * .6]], .0010);
    }
    if (detail) {
      for (let i = 0; i < pointsRivets.length; i++) {
        const q = pointsRivets[i];
        if (q[1] < H / 2) continue;
        const longueur = H * (.12 + patine() * .20);
        peindre(salissure, [[q[0] - .008, q[1]], [q[0] + .009, q[1]],
          [q[0] + .005, q[1] - longueur * .6], [q[0] + .002, q[1] - longueur]], .0011);
      }
      peindre(pouss, [[bord, bord], [W - bord, bord], [W - bord, H * .105],
        [W * .65, H * .071], [W * .30, H * .090], [bord, H * .06]], .0009);
      // Usure très localisée de l'encre : trous irréguliers posés sur les
      // traits eux-mêmes, conservant une lecture propre à distance.
      const usureEncre = hasard(g ^ 0x4dd083a7);
      for (const trace of tracesLettre) {
        if (usureEncre() > .70) continue;
        const t = .12 + usureEncre() * .76, r = .0025 + usureEncre() * .006;
        const q = [trace[0][0] * (1 - t) + trace[1][0] * t, trace[0][1] * (1 - t) + trace[1][1] * t];
        const etirement = .8 + usureEncre() * 1.6;
        peindre(encreUse, [[q[0] - r * etirement, q[1]], [q[0] - r, q[1] - r * .8],
          [q[0] + r * etirement, q[1] - r * .4], [q[0] + r, q[1] + r], [q[0] - r * .7, q[1] + r * .5]], .0016);
      }
    }

    const nEclats = detail ? (type === 'grand' ? 46 : 36) : 3;
    // Flux indépendant : mêmes premiers éclats et même palette aux deux niveaux.
    const usure = hasard(g ^ 0xa173b42c);
    for (let i = 0; i < nEclats; i++) {
      const u = .09 + usure() * (W - .18);
      const v = i % 3 === 0 ? H * (.14 + usure() * .72) :
        (i % 2 ? .055 + usure() * H * .06 : H - .055 - usure() * H * .06);
      const rx = .008 + usure() * .032, ry = .005 + usure() * .015;
      const poly = [[u - rx, v - ry * .35], [u - rx * .45, v - ry], [u + rx * .78, v - ry * .55],
        [u + rx, v + ry * .50], [u - rx * .14, v + ry]];
      peindre(oxyde, poly, .0012);
      if (detail) {
        peindre(metal, poly.map(q => [u + (q[0] - u) * .64, v + (q[1] - v) * .62]), .0014);
        if (i % 4 === 0) {
          const a = surface(u - rx * .7, v + ry * .4).p;
          const b = surface(u + rx * .6, v + ry * .5).p;
          const c = surface(u, v + ry * 1.2).p;
          a[2] -= .0014; b[2] -= .0014; c[2] -= .0032;
          triangle(chants, a, b, c, unit(cross(sub(b, a), sub(c, a))));
          // La petite écaille retournée garde aussi son revers visible.
          const n = unit(cross(sub(b, a), sub(c, a)));
          triangle(oxyde, a.slice(), c.slice(), b.slice(), mul(n, -1));
        }
      }
    }
    return pieces.filter(p => p.tri.length);
  }

  B.poste['panneaux'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
