/* BITUME — lettrage moulé des flancs de pneus.
   « BITUME » en capitales bâton, deux fois autour du flanc extérieur, en très léger relief trapézoïdal noir sur noir,
   avec de discrets témoins près de l'épaule. Le relief suit la vraie surface du pneu de voiture.js : même profil de
   flanc (ventre, nervures, bourrelet), mêmes facettes de révolution (angles 2πj/segments), même repère (axe y, roue
   centrée, point = [q·cos a, y, q·sin a]). Chaque trait est un prisme dont les pieds s'ancrent sous la gomme :
   aucun plan flottant. Module procédural pur, sans aucune ressource extérieure.
   API : BITUME.pneusLettrage.creer({ rayon, largeur, cote: 1 | -1, segments: 96 [, jante, relief] })
         → triangles [a, b, c, nA, nB, nC] en mètres, sens direct vu de dehors, normales unitaires. */
(function (B) {
  'use strict';

  const RELIEF = .0012;          // lettres : 1,2 mm au-dessus de la gomme (borné à 1 … 1,4 mm)
  const RELIEF_TEMOIN = .001;    // témoins : 1 mm
  const FRUIT = .0005;           // recul du pied des parois : section trapézoïdale
  const ANCRAGE = .00015;        // les pieds descendent de 0,15 mm sous la surface
  const BUDGET = 1800;
  const TEXTE = 'BITUME';

  // ---------------------------------------------------------------- alphabet bâton (hauteur 1, trait T)
  // Polygones convexes qui se touchent bord à bord : aucun sommet de lettre ne recouvre celui d'un autre trait.
  const T = .16, CH = .10, ESPACE = .22;
  const rect = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const LETTRES = {
    B: { l: .62, p: [rect(0, 0, T, 1), rect(T, 0, .46, T), rect(T, .42, .46, .58), rect(T, 1 - T, .46, 1),
      [[.46, .5], [.54, .5], [.62, .58], [.62, 1 - CH], [.62 - CH, 1], [.46, 1]],
      [[.46, 0], [.62 - CH, 0], [.62, CH], [.62, .42], [.54, .5], [.46, .5]]] },
    I: { l: T, p: [rect(0, 0, T, 1)] },
    T: { l: .62, p: [rect(.23, 0, .39, 1 - T), rect(0, 1 - T, .62, 1)] },
    U: { l: .62, p: [rect(0, T, T, 1), rect(.46, T, .62, 1),
      [[CH, 0], [.62 - CH, 0], [.62, CH], [.62, T], [0, T], [0, CH]]] },
    M: { l: .80, p: [rect(0, 0, T, 1), rect(.64, 0, .80, 1),
      [[T, .74], [.40, .33], [.40, .59], [T, 1]], [[.40, .33], [.64, .74], [.64, 1], [.40, .59]]] },
    E: { l: .56, p: [rect(0, 0, T, 1), rect(T, 1 - T, .56, 1), rect(T, .42, .48, .58), rect(T, 0, .56, T)] }
  };

  // ---------------------------------------------------------------- profil du flanc (copie des cotes de pneu() dans voiture.js)
  // Points [y, q] du côté +y, q croissant : bourrelet, nervures, ventre, puis début de l'épaule.
  function profilFlanc(r, w, jante, detail) {
    const h = w / 2, q0 = jante + .009, dq = r - .074 - q0;
    const p = detail ? [[h - .030, q0], [h - .027, q0 + .006], [h - .028, q0 + .009], [h - .013, q0 + dq * .38],
      [h - .0145, q0 + dq * .44], [h - .004, q0 + dq * .56], [h, q0 + dq * .70], [h - .003, q0 + dq * .78],
      [h - .001, q0 + dq * .87], [h - .006, r - .074], [h - .012, r - .046], [h - .024, r - .020]]
      : [[h, q0], [h, r - .060], [h - .013, r - .026]];
    return { p, q0, dq };
  }
  // Normales [ny, nr] de chaque tronçon et profil décalé de `haut` (onglets aux cassures : la peau décalée reste à
  // `haut` de chaque tronçon, sans pli dans les creux ni trou sur les crêtes).
  function normales(p) {
    const n = [];
    for (let i = 0; i + 1 < p.length; i++) {
      const dy = p[i + 1][0] - p[i][0], dq = p[i + 1][1] - p[i][1], l = Math.hypot(dy, dq);
      n.push([dq / l, -dy / l]);
    }
    return n;
  }
  function decaler(p, nor, haut) {
    return p.map((s, i) => {
      const a = nor[Math.max(0, i - 1)], b = nor[Math.min(nor.length - 1, i)], k = haut / (1 + a[0] * b[0] + a[1] * b[1]);
      return [s[0] + (a[0] + b[0]) * k, s[1] + (a[1] + b[1]) * k];
    });
  }

  // ---------------------------------------------------------------- polygones plans (X : arc au rayon moyen, V : rayon)
  const aire = s => { let a = 0; for (let i = 0; i < s.length; i++) { const u = s[i], v = s[(i + 1) % s.length]; a += u[0] * v[1] - v[0] * u[1]; } return a / 2; };
  // Coupe par la droite `axe` = c. Chaque sommet porte le numéro de l'arête d'origine qui part de lui, −1 sur une coupe.
  function couper(s, axe, c, garde) {
    const out = [], n = s.length;
    for (let i = 0; i < n; i++) {
      const a = s[i], b = s[(i + 1) % n], ia = (a[axe] - c) * garde >= 0, ib = (b[axe] - c) * garde >= 0;
      if (ia) out.push(a);
      if (ia !== ib) {
        const t = (c - a[axe]) / (b[axe] - a[axe]), m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, ia ? -1 : a[2]];
        m[axe] = c;
        out.push(m);
      }
    }
    return out;
  }
  const nettoyer = s => s.filter((v, k) => { const w = s[(k + 1) % s.length]; return Math.abs(v[0] - w[0]) > 1e-12 || Math.abs(v[1] - w[1]) > 1e-12; });

  function triangle(tris, a, b, c, ref, na, nb, nc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (!(l > 1e-16)) return;
    if (nx * ref[0] + ny * ref[1] + nz * ref[2] < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; nx = -nx; ny = -ny; nz = -nz; }
    const n = [nx / l, ny / l, nz / l];
    tris.push([a.slice(), b.slice(), c.slice(), (na || n).slice(), (nb || n).slice(), (nc || n).slice()]);
  }

  // ---------------------------------------------------------------- construction d'un flanc
  function batir(g, pasGrille) {
    const { p, nor, bas, qMid, cote, segments } = g, n = p.length, tris = [];
    const pas = 2 * Math.PI / segments, cPas = Math.cos(pas / 2), cellule = pasGrille ? pasGrille * pas * qMid : Infinity;
    // Point de la peau décalée `dec` au droit de (X, V) : même facette plane que le pneu entre deux méridiens.
    const point = (X, V, dec) => {
      let i = 0;
      while (i < n - 2 && V >= p[i + 1][1]) i++;
      const t = (V - p[i][1]) / (p[i + 1][1] - p[i][1]), A = dec[i], D = dec[i + 1];
      const y = A[0] * (1 - t) + D[0] * t, q = A[1] * (1 - t) + D[1] * t;
      const a = X / qMid, k = cPas / Math.cos(a - (Math.floor(a / pas) + .5) * pas);
      return [q * k * Math.cos(a), cote * y, q * k * Math.sin(a)];
    };
    const morceau = (m, bande, poly, pied, haut) => {
      const [ny, nr] = nor[bande], len = m.length;
      const dessus = m.map(v => point(v[0], v[1], haut));
      const nd = m.map(v => { const a = v[0] / qMid; return [nr * Math.cos(a), cote * ny, nr * Math.sin(a)]; });
      for (let k = 1; k + 1 < len; k++) triangle(tris, dessus[0], dessus[k], dessus[k + 1], nd[0], nd[0], nd[k], nd[k + 1]);
      let cx = 0, cv = 0;
      for (const v of m) { cx += v[0] / len; cv += v[1] / len; }
      const coeur = point(cx, cv, bas);
      for (let k = 0; k < len; k++) {
        const f = m[k][2];
        if (f < 0) continue;
        const j = (k + 1) % len, A = poly[f], A2 = poly[(f + 1) % poly.length], F = pied[f], F2 = pied[(f + 1) % poly.length];
        const dx = A2[0] - A[0], dv = A2[1] - A[1], dd = dx * dx + dv * dv;
        const auPied = v => {
          const t = ((v[0] - A[0]) * dx + (v[1] - A[1]) * dv) / dd;
          return point(F[0] * (1 - t) + F2[0] * t, F[1] * (1 - t) + F2[1] * t, bas);
        };
        const P = dessus[k], Q = dessus[j], Pp = auPied(m[k]), Qp = auPied(m[j]);
        const ref = [0, 1, 2].map(c => (P[c] + Q[c] + Pp[c] + Qp[c]) / 4 - coeur[c]);
        triangle(tris, P, Q, Qp, ref);
        triangle(tris, P, Qp, Pp, ref);
      }
    };
    // Prisme d'un polygone convexe : dessus découpé aux cassures du profil et aux méridiens du pneu, parois en fruit.
    const extruder = (poly, haut) => {
      if (aire(poly) < 0) poly = poly.slice().reverse();
      const m = poly.length, pied = [];
      for (let i = 0; i < m; i++) {
        const a = poly[(i + m - 1) % m], b = poly[i], c = poly[(i + 1) % m];
        const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
        const n1 = [(b[1] - a[1]) / l1, -(b[0] - a[0]) / l1], n2 = [(c[1] - b[1]) / l2, -(c[0] - b[0]) / l2];
        const k = FRUIT / (1 + n1[0] * n2[0] + n1[1] * n2[1]);
        pied.push([b[0] + (n1[0] + n2[0]) * k, b[1] + (n1[1] + n2[1]) * k]);
      }
      // La lettre se compose de traits jointifs. Retirer un dixième de
      // millimètre à leur sommet évite les arêtes communes à quatre faces.
      poly = poly.map((q, i) => [q[0] + .20 * (q[0] - pied[i][0]), q[1] + .20 * (q[1] - pied[i][1])]);
      const sommets = poly.map((q, i) => [q[0], q[1], i]);
      let vMin = Infinity, vMax = -Infinity;
      for (const q of poly) { vMin = Math.min(vMin, q[1]); vMax = Math.max(vMax, q[1]); }
      for (let i = 0; i < n - 1; i++) {
        if ((i > 0 && vMax <= p[i][1]) || (i < n - 2 && vMin >= p[i + 1][1])) continue;
        let bande = sommets;
        if (i > 0) bande = couper(bande, 1, p[i][1], 1);
        if (i < n - 2) bande = couper(bande, 1, p[i + 1][1], -1);
        if (bande.length < 3) continue;
        let j0 = 0, j1 = 0;
        if (cellule !== Infinity) {
          let xMin = Infinity, xMax = -Infinity;
          for (const q of bande) { xMin = Math.min(xMin, q[0]); xMax = Math.max(xMax, q[0]); }
          j0 = Math.floor(xMin / cellule); j1 = Math.floor(xMax / cellule);
        }
        for (let j = j0; j <= j1; j++) {
          const piece = nettoyer(cellule === Infinity ? bande : couper(couper(bande, 0, j * cellule, 1), 0, (j + 1) * cellule, -1));
          if (piece.length < 3 || !(Math.abs(aire(piece)) > 1e-16)) continue;
          morceau(piece, i, poly, pied, haut);
        }
      }
    };
    for (const f of g.formes) extruder(f.poly, f.haut);
    return tris;
  }

  function creer(o) {
    o = o || {};
    const r = +o.rayon, w = +o.largeur, cote = o.cote < 0 ? -1 : 1;
    const segments = Math.max(3, Math.round(+o.segments || 96));
    const jante = o.jante > 0 ? +o.jante : (B.pneus && B.pneus.JANTE_VUE) || .205;
    const relief = Math.min(.0014, Math.max(.001, o.relief > 0 ? +o.relief : RELIEF));
    if (!(r > 0) || !(w > 0) || ![r, w, segments, jante].every(Number.isFinite)) return [];
    const { p, q0, dq } = profilFlanc(r, w, jante, segments >= 64);
    if (!(dq >= .03)) return [];                    // flanc trop bas pour porter un marquage
    const nor = normales(p), hautLettres = decaler(p, nor, relief), hautTemoins = decaler(p, nor, Math.min(relief, RELIEF_TEMOIN));
    // Bandeau des lettres : du creux sous le ventre à la dernière nervure ; témoins sur le haut du flanc, sous l'épaule.
    const H = .41 * dq, vBas = q0 + .45 * dq, qMid = q0 + .655 * dq, formes = [];
    let large = -ESPACE;
    for (const c of TEXTE) large += LETTRES[c].l + ESPACE;
    // Vu de dehors, l'angle croît dans le sens de lecture du côté +y et à rebours du côté −y : le texte se lit des deux côtés.
    for (const centre of [Math.PI / 2, 3 * Math.PI / 2]) {
      let u0 = -large / 2;
      for (const c of TEXTE) {
        for (const poly of LETTRES[c].p) formes.push({ haut: hautLettres, poly: poly.map(([u, v]) => [centre * qMid + cote * (u0 + u) * H, vBas + v * H]) });
        u0 += LETTRES[c].l + ESPACE;
      }
    }
    for (const a of [0, Math.PI]) {                 // petits triangles pointés vers la bande de roulement
      const x = a * qMid, d = .045 * dq;
      formes.push({ haut: hautTemoins, poly: [[x - d, q0 + .89 * dq], [x + d, q0 + .89 * dq], [x, q0 + .97 * dq]] });
    }
    for (const a of [1, 5, 7, 11]) {                // pavés courts entre les deux inscriptions
      const x = a * Math.PI / 6 * qMid, d = .025 * dq;
      formes.push({ haut: hautTemoins, poly: rect(x - d, q0 + .90 * dq, x + d, q0 + .96 * dq) });
    }
    const g = { p, nor, bas: decaler(p, nor, -ANCRAGE), qMid, cote, segments, formes };
    // Découpe au pas des facettes du pneu ; au-delà du budget, un méridien sur deux, sur quatre, puis plus aucun.
    let tris = [];
    for (const pasGrille of [1, 2, 4, 8, 0]) {
      tris = batir(g, pasGrille);
      if (tris.length <= BUDGET) break;
    }
    return tris;
  }

  B.pneusLettrage = { creer, BUDGET, RELIEF, TEXTE };
})(globalThis.BITUME = globalThis.BITUME || {});
