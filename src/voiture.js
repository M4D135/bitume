/* BITUME — monoplace de 1980 : carrosserie en reprise d'après la 126 CK RenderBlade,
   train roulant historique conservé ; livrée originale rouge à détails blancs,
   sans nom, emblème ni marque de commanditaire. Primitives du moteur : vue extérieure, cockpit vu du siège, fantôme.
   Repère local : x vers l'avant, y vers le haut, z vers la droite ; origine au sol, au milieu de l'empattement. */
(function (B) {
  'use strict';

  // ---------------------------------------------------------------- matrices 3×3 (colonnes : images de x, y, z)
  function euler(rx, ry, rz) { // même ordre que le moteur : Rz·Ry·Rx
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    return [[cz * cy, sz * cy, -sy], [cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx], [cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx]];
  }
  const mul = (m, v) => [m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2], m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2], m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2]];
  const mulM = (a, b) => [mul(a, b[0]), mul(a, b[1]), mul(a, b[2])];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norme = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  function angles(m) {
    const b = -Math.asin(Math.max(-1, Math.min(1, m[0][2])));
    return [Math.atan2(m[1][2], m[2][2]), b, Math.atan2(m[0][1], m[0][0])];
  }
  // Repère direct dont l'axe y suit `axe` (cylindre, bras) : colonnes x, y, z.
  function selonAxe(axe) {
    const y = norme(axe), aide = Math.abs(y[1]) < .9 ? [0, 1, 0] : [1, 0, 0], x = norme(croix(y, aide));
    return [x, y, croix(x, y)];
  }
  // Attitude de la caisse : cap h (tangente (cos h, sin h) dans le plan x, z), tangage p (nez vers le haut positif),
  // roulis q (côté droit vers le bas positif). M = Ry(−h)·Rz(p)·Rx(q).
  function attitude(h, p, q) { return mulM(euler(0, -h, 0), mulM(euler(0, 0, p), euler(q, 0, 0))); }

  // Mêmes calculs sans tableau neuf, pour la pose de chaque image. Une matrice y est un Float64Array de neuf nombres,
  // colonne après colonne (m[c][r] → m[3c + r]). Les opérations et leur ordre sont exactement ceux de euler, mul, mulM
  // et angles : les objets de rendu reçoivent les mêmes nombres au bit près, zéros signés compris (atan2 en dépend).
  // Les fonctions appelées à chaque pose ne reçoivent ni ne rendent de nombre à virgule calculé : un appel que le
  // compilateur ne développe pas en ligne emballerait ce nombre dans un objet neuf. Il passe par un Float64Array.
  // euler(a, 0, 0), euler(0, a, 0) ou euler(0, 0, a) (axe 0, 1 ou 2), a = A[i], dans o : cos 0 vaut exactement 1 et
  // sin 0 exactement 0 ; les produits par 0 et 1 restent (ils gardent zéros signés et NaN).
  function eulerDe(o, A, i, axe) {
    const a = A[i], c = Math.cos(a), s = Math.sin(a);
    const cx = axe === 0 ? c : 1, sx = axe === 0 ? s : 0, cy = axe === 1 ? c : 1, sy = axe === 1 ? s : 0, cz = axe === 2 ? c : 1, sz = axe === 2 ? s : 0;
    o[0] = cz * cy; o[1] = sz * cy; o[2] = -sy;
    o[3] = cz * sy * sx - sz * cx; o[4] = sz * sy * sx + cz * cx; o[5] = cy * sx;
    o[6] = cz * sy * cx + sz * sx; o[7] = sz * sy * cx - cz * sx; o[8] = cy * cx;
    return o;
  }
  function produitDans(o, a, b) { // mulM(a, b) ; o n'est ni a ni b
    for (let c = 0; c < 9; c += 3) {
      const x = b[c], y = b[c + 1], z = b[c + 2];
      o[c] = a[0] * x + a[3] * y + a[6] * z; o[c + 1] = a[1] * x + a[4] * y + a[7] * z; o[c + 2] = a[2] * x + a[5] * y + a[8] * z;
    }
    return o;
  }
  function anglesDans(r, m) {
    r[0] = Math.atan2(m[5], m[8]); r[1] = -Math.asin(Math.max(-1, Math.min(1, m[2]))); r[2] = Math.atan2(m[1], m[0]);
    return r;
  }
  // angles(mulM(M, m)) : cinq cases du produit suffisent
  function anglesProduit(r, M, m) {
    const x = m[0], y = m[1], z = m[2];
    const a00 = M[0] * x + M[3] * y + M[6] * z, a01 = M[1] * x + M[4] * y + M[7] * z, a02 = M[2] * x + M[5] * y + M[8] * z;
    const a12 = M[2] * m[3] + M[5] * m[4] + M[8] * m[5], a22 = M[2] * m[6] + M[5] * m[7] + M[8] * m[8];
    r[0] = Math.atan2(a12, a22); r[1] = -Math.asin(Math.max(-1, Math.min(1, a02))); r[2] = Math.atan2(a01, a00);
    return r;
  }
  function anglesPiloteProduit(r, M, m) {
    anglesProduit(r, M, m);
    const a02 = M[2] * m[0] + M[5] * m[1] + M[8] * m[2];
    // Planche transverse : à ±90° de lacet, les deux atan2(0,0) perdaient sa pente de 25°.
    // Fixer un angle libre et retrouver l'autre garde la vraie matrice, y compris voiture retournée.
    if (Math.abs(a02) > 1 - 1e-12) {
      const a10 = M[0] * m[3] + M[3] * m[4] + M[6] * m[5], a11 = M[1] * m[3] + M[4] * m[4] + M[7] * m[5];
      r[0] = Math.atan2(-a02 * a10, a11); r[2] = 0;
    }
    return r;
  }
  const T_A = new Float64Array(9), T_B = new Float64Array(9), T_C = new Float64Array(9), T_D = new Float64Array(9), ANG = new Float64Array(3);
  // attitude(ev.cap, ev.tangage || 0, ev.roulis || 0), dans M
  function attitudeDans(M, ev) {
    ANG[0] = -ev.cap; ANG[1] = ev.tangage || 0; ANG[2] = ev.roulis || 0;
    return produitDans(M, eulerDe(T_A, ANG, 0, 1), produitDans(T_B, eulerDe(T_C, ANG, 1, 2), eulerDe(T_D, ANG, 2, 0)));
  }
  // p = P + mul(M, o) (P : ev.p)
  function monde(p, M, o, P) {
    const x = o[0], y = o[1], z = o[2];
    p[0] = P[0] + (M[0] * x + M[3] * y + M[6] * z); p[1] = P[1] + (M[1] * x + M[4] * y + M[7] * z); p[2] = P[2] + (M[2] * x + M[5] * y + M[8] * z);
    return p;
  }
  const aplatir = m => Float64Array.of(m[0][0], m[0][1], m[0][2], m[1][0], m[1][1], m[1][2], m[2][0], m[2][1], m[2][2]);
  const memes = (a, b) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  // vecteur de trois nombres réécrit en place (rangé d'emblée en nombres à virgule : aucune conversion à la première pose)
  const trois = () => { const v = [.5, .5, .5]; v[0] = 0; v[1] = 0; v[2] = 0; return v; };

  const ROUE_AXE = euler(Math.PI / 2, 0, 0);       // cylindre couché : son axe suit z (la droite de la voiture)
  const VERS_AVANT = euler(0, 0, -Math.PI / 2);    // cylindre dont l'axe suit x

  // ---------------------------------------------------------------- cotes de la 312 T5
  // Empattement 2,70 m, voies 1,70 m à l'avant et 1,615 m à l'arrière, longueur 4,53 m, largeur 2,12 m, hauteur 1,02 m.
  const EMPATTEMENT = 2.70, DEMI_VOIE_AV = .85, DEMI_VOIE_AR = .8075, JANTE_R = B.pneus?.JANTE_VUE || .205, JANTE_K = JANTE_R / .165;
  // Implantation relevée sur les vues 09/29, contrôlée par les profils 02/04/11.
  // Proportions de reconstruction sur l'empattement du jeu, pas cotes constructeur.
  const POSTE_126CK = Object.freeze({ ouvertureAvant: 1.30, ouvertureArriere: .42,
    volant: Object.freeze([1.10, .655, 0]), planche: Object.freeze([1.25, .68, 0]),
    assise: Object.freeze([.68, .29, 0]), arceauX: .32 });
  // Cotes d'affichage seulement : la physique garde B.pneus.ROUES.
  const ROUES = B.pneus ? B.pneus.ROUES_VUES || B.pneus.ROUES : [
    { x: 1.35, z: -DEMI_VOIE_AV, r: .345, l: .34, avant: true }, { x: 1.35, z: DEMI_VOIE_AV, r: .345, l: .34, avant: true },
    { x: -1.02, z: -.883, r: .369, l: .44, avant: false }, { x: -1.02, z: .883, r: .369, l: .44, avant: false }
  ];

  const LAQUE = 16, PEINTURE = 17, MAT = 7, METAL_MAT = 0, TISSU = 18;
  // Catalogue de matières FERRO (0.3.62) : variantes fractionnaires de la famille mat, cuites en relief. Sans le
  // catalogue, elles retombent sur leur famille : gomme, carbone et plastique restent des mats.
  const GOMME = 7, PLASTIQUE = 7.375, CARBONE_TISSE = 7.125;
  // Gomme de slick usée du catalogue FERRO (grain moulé, boulettes arrachées, bandes polies, dépôts) : la matière des pneus
  // des maquettes, à la place de la gomme lisse (David, 14/12/2026 : « c'est la matière pneu usé qu'on n'a pas »).
  const GOMME_PNEU = 7.25;
  // Baquet en alcantara et harnais en sangle tissée (famille 29, tissu tissé ; sans le catalogue, tissu tissé uni).
  const ALCANTARA = 29.25, SANGLE = 29.375;
  // Émail uni : le reflet du ciel suit la courbure des panneaux dans la passe de peinture FERRO.
  const EMAIL_CAISSE = PEINTURE + .125;
  // Inox brossé, inox poli et carbone verni du catalogue FERRO (0.3.64). Sans le catalogue, ils retombent sur leurs
  // familles : métal satiné, métal et laque unis.
  const INOX = 1.125, INOX_POLI = 1.25, CARBONE_VERNI = 16.375;
  const TEINTE_INOX = [.40, .41, .43], TEINTE_POLI = [.58, .59, .61];
  // Le catalogue commun peut être absent des outils qui chargent seulement le modèle.
  const PNEUS_TYPES = B.pneus ? B.pneus.CATALOGUE : { slicks: { cercle: [.95, .76, .08] }, inter: { cercle: [.16, .72, .30] }, pluie: { cercle: [.16, .46, .90] }, neige: { cercle: [.82, .85, .89] } };
  const PNEU = [.058, .053, .049], FOND_JANTE = [.11, .11, .12], JANTE = [.32, .33, .34], NOIR = [.03, .03, .035],
    CARBONE = [.06, .065, .07], ARGENT = [.76, .77, .79], BLANC = [.95, .94, .9], GANT = [.9, .9, .87],
    ACIER = [.56, .57, .59], SOMBRE = [.17, .175, .19], IVOIRE = [.93, .92, .87];
  const VITESSE_FLOU = 30;   // m/s : au-delà, la rotation des roues ne se lit plus image par image

  // Braquage d'Ackermann : la roue intérieure au virage braque plus que l'extérieure. d > 0 : virage à droite.
  // Rend les angles des roues 0 (avant gauche) et 1 (avant droite).
  function braquages(d) {
    if (Math.abs(d) < 1e-5) return [d, d];
    const R = EMPATTEMENT / Math.tan(Math.abs(d));
    const interieur = Math.atan(EMPATTEMENT / (R - DEMI_VOIE_AV)), exterieur = Math.atan(EMPATTEMENT / (R + DEMI_VOIE_AV));
    return d > 0 ? [exterieur, interieur] : [-interieur, -exterieur];
  }

  // ---------------------------------------------------------------- carènes de la 312 T5
  // Volumes lisses bâtis une fois au chargement (src/carene.js) et enregistrés comme formes libres du moteur. Une pièce
  // de carène porte le centre et la taille de sa forme (repère de la voiture) ; sa couleur est celle de la livrée.
  const C = B.carene, FORMES = {};
  // Le passage de roue et les trains détaillés reprennent ces pièces après leur construction.
  // Seul le maillage final entre dans le registre du moteur, y compris si aucun sommet ne bouge.
  const PANNEAUX_A_CREUSER = new Set(['robe-caisson-claire', 'robe-caisson-vive', 'robe-caisson-bouche', 'robe-avant-derives', 'robe-avant-lames', 'robe-deflecteur']);
  const TRAIN_A_REMPLACER = new Set(B.poste?.train
    ? ['basculeurs', 'triangles', 'etriers-freins', 'suspension-arriere', 'cardans-arriere', 'freins-arriere'] : []);
  function enregistrerForme(f) {
    const R = globalThis.window && globalThis.window.FRender;
    if (R && R.forme) R.forme(f.nom, f.tri);
  }
  function forme(nom, triangles, bornes) {
    const large = CAISSE_LARGE.has(nom) ? largeZ : AILES_LARGES.has(nom) ? z => z * AILES_K : null;
    if (large) {
      triangles = etirerZ(triangles, large, CAISSE_LARGE.has(nom) ? z => Math.abs(z) <= LARGE_Z0 ? 1 : LARGE_K : () => AILES_K);
      if (bornes) bornes = Object.assign({}, bornes, { lo: [bornes.lo[0], bornes.lo[1], large(bornes.lo[2])], hi: [bornes.hi[0], bornes.hi[1], large(bornes.hi[2])] });
    }
    const n = C.normaliser(triangles, bornes), f = { nom: 'bitume-' + nom, centre: n.centre, taille: n.taille, triangles: n.triangles.length, tri: n.triangles };
    if (!PANNEAUX_A_CREUSER.has(nom) && !TRAIN_A_REMPLACER.delete(nom)) enregistrerForme(f);
    return (FORMES[nom] = f);
  }
  const deuxCotes = t => t.concat(C.miroir(t));
  // Coupe une peau en deux selon le signe de f : [côté négatif, côté positif], bord franc, normales interpolées.
  function couperPeau(triangles, f) {
    const cotes = [[], []];
    for (const t of triangles) {
      const sommets = [0, 1, 2].map(i => ({ p: t[i], n: t[3 + i], d: f(t[i]) }));
      for (const c of [0, 1]) {
        const signe = c ? 1 : -1, poly = [];
        for (let i = 0; i < 3; i++) {
          const a = sommets[i], b = sommets[(i + 1) % 3];
          if (a.d * signe >= 0) poly.push(a);
          if (a.d * b.d < 0) {
            const k = a.d / (a.d - b.d), m = (u, v) => u.map((x, j) => x + (v[j] - x) * k);
            let n = a.n && b.n ? m(a.n, b.n) : null;
            if (n) { const l = Math.hypot(...n) || 1; n = n.map(x => x / l); }
            poly.push({ p: m(a.p, b.p), n, d: 0 });
          }
        }
        if (poly.length < 3 || poly.every(q => q.d === 0)) continue;
        for (let i = 1; i + 1 < poly.length; i++) {
          const q = [poly[0], poly[i], poly[i + 1]];
          cotes[c].push(q[0].n ? [q[0].p, q[1].p, q[2].p, q[0].n, q[1].n, q[2].n] : [q[0].p, q[1].p, q[2].p]);
        }
      }
    }
    return cotes;
  }
  // Carrosserie élargie (David, 13/12/2026 : « 20 % plus large », voies inchangées). Au-delà des épaules du cockpit
  // (|z| > 0,40), les pontons, leurs détails et le fond plat s'étirent en largeur ; cockpit, nez et mécanique ne
  // bougent pas. Les ailes sont rebâties aux cotes finales (lots 2 et 3) : elles ne sortent pas d'ici. Les normales
  // suivent l'étirement (inverse transposé du stretch).
  const LARGE_Z0 = .40, LARGE_K = (.68 * 1.2 - LARGE_Z0) / (.68 - LARGE_Z0), AILES_K = 1.2;
  const largeZ = z => Math.abs(z) <= LARGE_Z0 ? z : Math.sign(z) * (LARGE_Z0 + (Math.abs(z) - LARGE_Z0) * LARGE_K);
  const etirerZ = (triangles, f, pente) => triangles.map(t => {
    const u = t.slice();
    for (let r = 0; r < 3; r++) u[r] = [t[r][0], t[r][1], f(t[r][2])];
    if (t.length >= 6) for (let r = 0; r < 3; r++) { const n = t[3 + r]; u[3 + r] = norme([n[0], n[1], n[2] / pente(t[r][2])]); }
    return u;
  });
  const CAISSE_LARGE = new Set(['pontons', 'pontons-conduits', 'pontons-grilles', 'pontons-joints', 'pontons-radiateurs',
    'bande', 'filet', 'fond-plat', 'loin-caisse']);
  const AILES_LARGES = new Set(['diffuseur']);
  // Tête procédurale d'EMPRISE (copies exactes du commit 509b2ec) sous un casque intégral : la coque est ouverte
  // devant les yeux, avec une visière et le visage derrière. Le thorax propre à l'assise est construit plus bas ;
  // il remplace le torse filtré qui conservait des fragments de bras rigides et des bords ouverts.
  const HUMAIN = (() => {
    const R = globalThis.RADE, h = R && R.humanData, b = R && R.bodyData;
    if (!h || !b) return null;
    // EMPRISE (visage vers +z, y du sol) → voiture (avant +x, droite +z, y du sol de la voiture) : une rotation, l'ordre
    // des indices d'EMPRISE est gardé (sens direct vu de dehors, comme les carènes ; l'ordre 0, 2, 1 retournait les
    // faces et le pilote se voyait de l'intérieur)
    const rot = q => [q[2], q[1], -q[0]], place = q => [q[2], q[1] - .781, -q[0]];
    const triangles = (pos, nor, ids, garder, filtre = pos) => {
      const t = [];
      for (let i = 0; i < ids.length; i += 3) {
        const a = ids[i], c = ids[i + 1], d = ids[i + 2], f = filtre;
        if (garder && !garder((f[a][0] + f[c][0] + f[d][0]) / 3, (f[a][1] + f[c][1] + f[d][1]) / 3, (f[a][2] + f[c][2] + f[d][2]) / 3, b.materials && b.materials[a])) continue;
        t.push([place(pos[a]), place(pos[c]), place(pos[d]), rot(nor[a]), rot(nor[c]), rot(nor[d])]);
      }
      return t;
    };
    // Casque intégral de 27,6 cm, aux yeux d'EMPRISE (1,701 m). Les anneaux partagés
    // entre la coque, les joints et l'écran évitent jours et surfaces superposées.
    const cy = 1.695, cz = .018, rx = .138, ry = .165, rz = .136, N = 36;
    const NIVEAUX = [1.545, 1.56, 1.575, 1.583, 1.597, 1.603, 1.613, 1.619, 1.64, 1.657,
      1.664, 1.703, 1.738, 1.746, 1.776, 1.804, 1.826, 1.843, 1.853, cy + ry];
    const point = (y, k, relief = 0) => {
      const a = k / N * 2 * Math.PI, avant = Math.max(0, Math.cos(a));
      // La mentonnière avance sous l'écran, qui se resserre vers ses charnières.
      const menton = Math.max(0, 1 - ((y - 1.607) / .068) ** 2) ** 2;
      const tempe = Math.min(1, (1 - avant) * 2) ** 2;
      const h = y + tempe * (.014 * Math.max(0, 1 - Math.abs(y - 1.66) / .038)
                            - .008 * Math.max(0, 1 - Math.abs(y - 1.742) / .033));
      const c = Math.sqrt(Math.max(0, 1 - ((h - cy) / ry) ** 2));
      return [(rx * c + relief + .009 * menton) * Math.sin(a), h,
        cz + (rz * c + relief) * Math.cos(a) + .051 * menton * avant ** 2];
    };
    const croix = (A, C, D) => { const u = A.map((v, k) => C[k] - v), v = A.map((x, k) => D[k] - x); return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
    const crane = triangles(h.positions, h.normals, h.indices, (x, y) => y > 1.79)[0];
    const sens = Math.sign(croix(crane[0], crane[1], crane[2]).reduce((m, v, k) => m + v * crane[3][k], 0)) || 1;
    const sommet = (y, k, relief = 0) => {
      const p = point(y, k, relief);
      const n = y === cy + ry ? [0, 1, 0] : croix(p, point(y, k + .001, relief), point(y + .00001, k, relief));
      const longueur = Math.hypot(...n);
      return [place(p), rot(n.map(v => v / longueur))];
    };
    const face = (dest, a, b, d) => {
      const n = croix(a[0], b[0], d[0]);
      if (Math.hypot(...n) < 1e-12) return;
      if (sens * n.reduce((s, v, i) => s + v * a[1][i], 0) < 0) [b, d] = [d, b];
      dest.push([a[0], b[0], d[0], a[1], b[1], d[1]]);
    };
    const coque = [], visiere = [], bande = [], joint = [], attaches = [];
    const anneaux = NIVEAUX.map(y => Array.from({ length: N }, (_, k) => sommet(y, k)));
    for (let j = 0; j + 1 < NIVEAUX.length; j++) for (let k = 0; k < N; k++) {
      const y = NIVEAUX[j], secteur = Math.min(k, N - k - 1), suivant = (k + 1) % N;
      const ouvert = y >= 1.664 && y < 1.738 && secteur < 6;
      const cadre = y >= 1.657 && y < 1.746 && secteur < 7;
      const event = (y === 1.597 || y === 1.613) && secteur < 1;
      const dest = ouvert ? visiere : cadre || event || y === 1.545 ? joint :
        y === 1.746 || y === 1.575 ? bande : coque;
      const bas = anneaux[j], haut = anneaux[j + 1];
      face(dest, bas[k], bas[suivant], haut[suivant]);
      face(dest, bas[k], haut[suivant], haut[k]);
    }
    // Rondelles bombées sur les deux tempes, avec axe sombre au centre.
    for (const cote of [-1, 1]) {
      const disque = (r, relief) => Array.from({ length: 16 }, (_, i) => {
        const a = i * 2 * Math.PI / 16;
        return sommet(1.703 + r * Math.sin(a), cote * (6.5 + r * Math.cos(a) / .024), relief);
      });
      const base = disque(.015, .0004), bord = disque(.012, .003), axe = disque(.004, .003);
      const centre = sommet(1.703, cote * 6.5, .002);
      for (let i = 0; i < base.length; i++) {
        const k = (i + 1) % base.length;
        face(attaches, base[i], base[k], bord[k]); face(attaches, base[i], bord[k], bord[i]);
        face(attaches, bord[i], bord[k], axe[k]); face(attaches, bord[i], axe[k], axe[i]);
        face(joint, axe[i], axe[k], centre);
      }
    }
    return {
      casque: coque, visiere, bande, joint, attaches,
      visage: triangles(h.positions, h.normals, h.indices, (x, y, z) => z > -.01 && y > 1.6)
    };
  })();
  if (HUMAIN) for (const nom of ['casque', 'visiere', 'bande', 'visage', 'joint', 'attaches']) if (HUMAIN[nom].length) forme('pilote-' + nom, HUMAIN[nom]);
  // ---------------------------------------------------------------- pilote assis
  // David, 13/12 : « un vrai humain dedans avec des jambes et une position adaptée, des vrais membres non élastiques ».
  // Les épaules, les jambes et les bottines d'EMPRISE sont posées une fois sur
  // leurs os. La combinaison entre bassin et col suit le profil du baquet.
  // Le casque et les yeux gardent leur repère. Les deux os de chaque bras
  // (33 et 27 cm) portent les manches rigides, animées séparément.
  // EMPRISE (x gauche, y hauteur, z avant) → voiture (x avant, y hauteur, z droite).
  const POSE_PILOTE = (() => {
    const deg = Math.PI / 180, LX = .80, LZ = .85, HANCHE_REPOS = .95, COU_REPOS = [0, 1.515, -.01];
    const hanche = [0, .27, 0], cou = [.515, .70];
    const lc = Math.hypot(COU_REPOS[2] * LZ, COU_REPOS[1] - HANCHE_REPOS), dy = cou[1] - hanche[1], dx = Math.sqrt(lc * lc - dy * dy);
    hanche[0] = cou[0] + dx;
    const P = { largeur: LX, epaisseur: LZ, hancheRepos: HANCHE_REPOS, epauleRepos: 1.42, epauleX: .235, retraitEpaule: .018,
      hancheX: .105, genouRepos: .52, chevilleRepos: .095, hanche, couRepos: COU_REPOS, coupeEpaule: 1.33,
      dossier: Math.atan2(dx, dy) + Math.atan2(COU_REPOS[2] * LZ, COU_REPOS[1] - HANCHE_REPOS),
      bras: 10 * deg, cuisse: 102 * deg, jambe: 82 * deg, pied: 67 * deg };
    const c = Math.cos(P.dossier), s = Math.sin(P.dossier);
    // Point ou normale du torse au repos (repère voiture avant pose) → voiture.
    P.torse = v => { const x = v[0], y = v[1] - HANCHE_REPOS; return [hanche[0] + x * c - y * s, hanche[1] + x * s + y * c, v[2]]; };
    P.torseN = n => [n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]];
    const e = P.torse([0, P.epauleRepos, 0]);
    P.epaule = [e[0], e[1], P.epauleX * LX - P.retraitEpaule];
    return P;
  })();
  // Dans la coque courte, fléchir le dos au-dessus du bassin sans modifier
  // la longueur de la colonne. Au repos, y mesure la distance le long du dos.
  // Deux parties droites encadrent un arc de cercle tangent à leurs extrémités.
  // La même rotation locale sert aux normales aux raccords des membres.
  const ABAISSE_ROBE = .10, RECUL_CASQUE_ROBE = .045, ABAISSE_CASQUE_ROBE = .010;
  const POSTURE_COURTE = (() => {
    const rad = Math.PI / 180, dossier = -rad;
    const hanche = [.704, .26 + ABAISSE_ROBE, 0];
    const P = { ...POSE_PILOTE, epaisseur: .72, hanche, dossier, cuisse: 95 * rad, jambe: 76 * rad };
    const debut = 79 * rad, bas = .045, haut = .335, rayon = (haut - bas) / (dossier - debut);
    const angle = y => debut + (Math.max(bas, Math.min(haut, y)) - bas) / rayon;
    P.torse = v => {
      const x = v[0], y = v[1] - P.hancheRepos;
      const t = angle(y), c = Math.cos(t), s = Math.sin(t);
      const u = Math.min(bas, y), w = Math.max(0, y - haut);
      return [hanche[0] - u * Math.sin(debut) + rayon * (c - Math.cos(debut)) - w * s + x * c,
        hanche[1] + u * Math.cos(debut) + rayon * (s - Math.sin(debut)) + w * c + x * s, v[2]];
    };
    P.torseN = (n, v) => {
      const t = angle(v[1] - P.hancheRepos), c = Math.cos(t), s = Math.sin(t);
      return [n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]];
    };
    return P;
  })();
  // La combinaison serrée dans le baquet a une seule enveloppe fermée
  // du bassin au col. Les profils donnent hauteur, dos, devant, demi-largeur.
  // Le haut de manche recouvre la rotule, le tissu sous l'aisselle est rentré
  // pour laisser pivoter le bras. Même axe des hanches et mêmes yeux.
  const PILOTE_ASSISE = Object.freeze([POSE_PILOTE.hanche[0],
    POSE_PILOTE.torse([-.108 * POSE_PILOTE.epaisseur, .87, 0])[1] - .003, 0]);
  const [xAssis, yAssis] = PILOTE_ASSISE;
  const DOS_LONG = [
    [yAssis, xAssis - .026, xAssis + .026, .073], [.176, .788, .965, .116],
    [.226, .748, .981, .141], [.292, .689, .955, .141], [.375, .623, .884, .128],
    [.480, .543, .779, .115], [.550, .493, .716, .117], [.596, .476, .685, .121],
    [POSE_PILOTE.epaule[1], .472, 2 * POSE_PILOTE.epaule[0] - .472, .151],
    [.668, .470, .655, .129], [.702, .476, .612, .070], [.738, .492, .567, .051]
  ];
  // Le double fond de la coque courte remonte sous le bassin. La mousse,
  // plus épaisse, garde sa face inférieure sur les traverses.
  const REHAUSSE_COURTE = .023;
  // Les coudes passent au niveau de la ceinture dans le baquet court.
  // Rentrer les flancs sous les bras sans déplacer la hanche ni le dossier.
  const DOS_COURT = [
    [yAssis + ABAISSE_ROBE + REHAUSSE_COURTE, .678, .730, .073], [.298, .611, .771, .112],
    [.325, .566, .790, .117], [.380, .503, .666, .097], [.433, .457, .587, .100],
    [.510, .427, .557, .110], [.555, .409, .546, .107], [.610, .400, .526, .102],
    [.649, .393, .491, .151], [.697, .401, .546, .123], [.755, .482, .565, .076],
    [.809, .487, .571, .052]
  ];
  function torsePilote(cotes, pas, P = POSE_PILOTE) {
    const dos = P === POSTURE_COURTE ? DOS_COURT : DOS_LONG;
    // Au niveau de l'emmanchure, rabattre le coin antérieur de la
    // combinaison. Le coude rentre vers l'axe du volant à plein braquage.
    const epaule = P === POSTURE_COURTE ? .649 : POSE_PILOTE.epaule[1];
    const sections = dos.map(([x, y0, y1, l]) =>
      ({ x, y0, y1, l, n: Math.abs(x - epaule) < .053 ? 1.24 : 2 }));
    const tourner = p => [p[1], p[0], p[2]];
    return C.carene(sections, { cotes, pas, bouts: true }).map(t =>
      [tourner(t[0]), tourner(t[2]), tourner(t[1]), tourner(t[3]), tourner(t[5]), tourner(t[4])]);
  }
  function corpsPiloteAssis(b, P) {
    const LX = P.largeur, LZ = P.epaisseur;
    const repos = p => [p[2] * LZ, p[1], -p[0] * LX];
    const reposN = n => norme([n[2] / LZ, n[1], -n[0] / LX]);
    const rz = (a, v) => { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; };
    // Os d'EMPRISE : 0 torse ; côté x > 0 d'EMPRISE (gauche du pilote, z < 0) 3 humérus, 5 cuisse, 17 jambe, 21 pied ;
    // côté droit 2, 4, 16, 20. Pivots au repos dans le repère voiture.
    const cote = { 2: 1, 3: -1, 4: 1, 5: -1, 16: 1, 17: -1, 20: 1, 21: -1 };
    const pivot = { 0: [0, P.hancheRepos, 0] };
    for (const [o, y, x] of [[2, P.epauleRepos, P.epauleX], [3, P.epauleRepos, P.epauleX], [4, P.hancheRepos, P.hancheX],
      [5, P.hancheRepos, P.hancheX], [16, P.genouRepos, P.hancheX], [17, P.genouRepos, P.hancheX], [20, P.chevilleRepos, P.hancheX],
      [21, P.chevilleRepos, P.hancheX]]) pivot[o] = [0, y, cote[o] * x * LX];
    // Angles autour de z (+ relève l'avant), chaîne torse → humérus / cuisse → jambe → pied.
    const angle = { 0: P.dossier, 2: P.dossier + P.bras, 3: P.dossier + P.bras, 4: P.cuisse, 5: P.cuisse, 16: P.jambe, 17: P.jambe, 20: P.pied, 21: P.pied };
    const parent = { 2: 0, 3: 0, 4: 0, 5: 0, 16: 4, 17: 5, 20: 16, 21: 17 };
    const os = {};
    const poser = (o, v) => {
      if (o === 0) return P.torse(v);
      const T = os[o], d = rz(T.a, [v[0] - T.p[0], v[1] - T.p[1], v[2] - T.p[2]]);
      return [T.c[0] + d[0], T.c[1] + d[1], T.c[2] + d[2]];
    };
    const normale = (o, v, n) => o === 0 ? P.torseN(n, v) : rz(os[o].a, n);
    os[0] = { a: angle[0], p: pivot[0], c: P.hanche };
    for (const o of [2, 3, 4, 5, 16, 17, 20, 21]) {
      os[o] = { a: angle[o], p: pivot[o], c: poser(parent[o], pivot[o]) };
      if (o === 2 || o === 3) os[o].c[2] -= cote[o] * P.retraitEpaule;
    }
    // Mains (matière 0) et avant-bras exclus ; des manches, seul le haut de l'épaule (raccord au torse) reste ici.
    const garder = i => { const b1 = b.bones[i][0];
      return b.materials[i] !== 0 && (b1 === 4 || b1 === 5 || b1 === 20 || b1 === 21 ||
        ((b1 === 2 || b1 === 3) && b.positions[i][1] >= P.coupeEpaule)); };
    const pos = [], nor = [];
    for (let i = 0; i < b.positions.length; i++) {
      if (!garder(i)) { pos.push(null); nor.push(null); continue; }
      const [b1, b2, w] = b.bones[i], v = repos(b.positions[i]), n = reposN(b.normals[i]);
      const a = poser(b1, v), d = w > 0 ? poser(b2, v) : a, na = normale(b1, v, n), nd = w > 0 ? normale(b2, v, n) : na;
      pos.push([a[0] + (d[0] - a[0]) * w, a[1] + (d[1] - a[1]) * w, a[2] + (d[2] - a[2]) * w]);
      nor.push(norme([na[0] + (nd[0] - na[0]) * w, na[1] + (nd[1] - na[1]) * w, na[2] + (nd[2] - na[2]) * w]));
    }
    const costume = torsePilote(28, 3, P), bottines = [];
    for (let i = 0; i < b.indices.length; i += 3) {
      const t = [b.indices[i], b.indices[i + 1], b.indices[i + 2]];
      if (t.some(k => !pos[k])) continue;
      (b.materials[t[0]] === 4 ? bottines : costume).push([pos[t[0]], pos[t[1]], pos[t[2]], nor[t[0]], nor[t[1]], nor[t[2]]]);
    }
    return { costume, bottines, genoux: [poser(17, pivot[17]), poser(16, pivot[16])], chevilles: [poser(21, pivot[21]), poser(20, pivot[20])] };
  }
  const CORPS_ASSIS = globalThis.RADE && globalThis.RADE.bodyData ? corpsPiloteAssis(globalThis.RADE.bodyData, POSE_PILOTE) : null;
  if (CORPS_ASSIS) { forme('pilote-corps', CORPS_ASSIS.costume); forme('pilote-bottines', CORPS_ASSIS.bottines); }
  if (CORPS_ASSIS) {
    const court = corpsPiloteAssis(globalThis.RADE.bodyData, POSTURE_COURTE);
    forme('pilote-corps-robe', court.costume);
    forme('pilote-bottines-robe', court.bottines);
  }
  forme('pilote-cou-robe', C.tube([[.500, .755, 0], [.515, .795, 0], [.500, .860, 0], [.536 - RECUL_CASQUE_ROBE, .845 + ABAISSE_ROBE - ABAISSE_CASQUE_ROBE, 0]],
    .043, { cotes: 18, pas: 3 }));
  // Cagoule : du fond du col jusque dans le casque, sous l'ouverture du cou (rayon 5,7 cm) même tête tournée.
  // Le tube suit l'axe du torse dans le col puis se redresse vers l'ouverture du casque (cou porté en avant).
  forme('pilote-cou', C.tube([POSE_PILOTE.torse([-.0085, 1.47, 0]), POSE_PILOTE.torse([-.0085, 1.515, 0]), [.528, .760, 0], [.536, .805, 0]],
    .043, { cotes: 18, pas: 3 }));
  // Les enveloppes allégées et le repli sans EMPRISE partagent leurs sections avec la combinaison.
  forme('pilote-buste', torsePilote(28, 2));
  forme('pilote-buste-moyen', torsePilote(16, 1));
  forme('pilote-buste-simple', torsePilote(12, 1));
  forme('pilote-buste-robe', torsePilote(28, 2, POSTURE_COURTE));
  forme('pilote-buste-moyen-robe', torsePilote(16, 1, POSTURE_COURTE));
  forme('pilote-buste-simple-robe', torsePilote(12, 1, POSTURE_COURTE));
  // Humérus et avant-bras : profils d'EMPRISE (moyenne des deux demi-axes, mêmes facteurs que le torse) étirés aux os
  // de l'IK, calotte sphérique à chaque articulation (même rayon des deux côtés du coude : aucun jour quel que soit
  // l'angle). Axe y de l'articulation de départ (y = 0) vers celle d'arrivée (y = longueur).
  const PROFIL_MANCHE = [[.955, .039, .041], [1.04, .039, .043], [1.12, .044, .048], [1.19, .044, .048], [1.30, .069, .076],
    [1.40, .070, .076], [1.43, .061, .068]];
  const rayonManche = y => {
    const P = POSE_PILOTE, p = PROFIL_MANCHE;
    let i = 0; while (i < p.length - 2 && y > p[i + 1][0]) i++;
    const u = Math.max(0, Math.min(1, (y - p[i][0]) / (p[i + 1][0] - p[i][0])));
    return ((p[i][1] + (p[i + 1][1] - p[i][1]) * u) * P.largeur + (p[i][2] + (p[i + 1][2] - p[i][2]) * u) * P.epaisseur) / 2;
  };
  function segmentPilote(longueur, yDepart, yArrivee, prolonge, cotes) {
    // L'épaulette dessine déjà le volume du deltoïde ; la rotule est cachée à l'intérieur.
    const humerus = yDepart === POSE_PILOTE.epauleRepos;
    const r0 = humerus ? .023 : rayonManche(yDepart), r1 = rayonManche(yArrivee), sections = [];
    const subdivisions = humerus ? 4 : 6;
    for (let k = 1; k <= subdivisions; k++) {
      const a = k / subdivisions * Math.PI / 2;
      sections.push([k === subdivisions ? 0 : -r0 * Math.cos(a), r0 * Math.sin(a)]);
    }
    // Bord roulé de l'épaulette sur le plan de joint. Les deux anneaux
    // remplacent les deux derniers méridiens d'arrondi, à budget constant.
    if (humerus) sections.push([0, .0325], [.012, .0235]);
    for (let k = 1; k < 12; k++) {
      const u = k / 12, r = rayonManche(yDepart + (yArrivee - yDepart) * u);
      sections.push([u * longueur, humerus ? Math.min(r, r0 + .07 * u * u) : r]);
    }
    if (prolonge > 0) sections.push([longueur, r1], [longueur + prolonge, .031]);
    else for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI / 2; sections.push([longueur + r1 * Math.sin(a), r1 * Math.cos(a)]); }
    const tourner = p => [p[1], p[0], p[2]];
    return C.carene(sections.map(([x, r]) => ({ x, y0: -r, y1: r, l: r, n: 2 })), { cotes, pas: 1, bouts: true })
      .map(t => [tourner(t[0]), tourner(t[2]), tourner(t[1]), tourner(t[3]), tourner(t[5]), tourner(t[4])]);
  }
  const OS_BRAS = .33, OS_AVANT_BRAS = .27;
  forme('pilote-humerus', segmentPilote(OS_BRAS, 1.42, 1.19, 0, 20));
  forme('pilote-humerus-simple', segmentPilote(OS_BRAS, 1.42, 1.19, 0, 10));
  // L'avant-bras entre de 1,5 cm dans la manchette du gant, à son rayon de poignet.
  forme('pilote-avant-bras', segmentPilote(OS_AVANT_BRAS, 1.19, .955, .015, 18));
  forme('pilote-avant-bras-simple', segmentPilote(OS_AVANT_BRAS, 1.19, .955, .015, 10));
  // Les peaux de carrosserie avaient un fond plein sous le pilote. Retirer uniquement la cavité
  // intérieure, sous le jonc, laisse la vraie silhouette extérieure et ses normales intactes.
  // Découpe exacte des faces (pas un filtrage par leur centre) : aucune grande face ne traverse le siège.
  function creuserCellule(triangles, plans = [[0, .39, 1], [0, 1.35, -1], [1, .105, 1], [1, .755, -1], [2, -.25, 1], [2, .25, -1]]) {
    const sortie = [];
    const decouper = (poly, axe, limite, sens, dedans) => {
      const resultat = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], da = (a.p[axe] - limite) * sens, db = (b.p[axe] - limite) * sens;
        const ia = dedans ? da >= 0 : da <= 0, ib = dedans ? db >= 0 : db <= 0;
        if (ia) resultat.push(a);
        if (ia !== ib) {
          const t = da / (da - db);
          resultat.push({ p: a.p.map((v, k) => v + (b.p[k] - v) * t), n: norme(a.n.map((v, k) => v + (b.n[k] - v) * t)) });
        }
      }
      return resultat;
    };
    const ajouter = poly => {
      for (let i = 1; i + 1 < poly.length; i++) {
        const a = poly[0], b = poly[i], c = poly[i + 1], ab = b.p.map((v, k) => v - a.p[k]), ac = c.p.map((v, k) => v - a.p[k]);
        if (Math.hypot(...croix(ab, ac)) > 1e-12) sortie.push([a.p, b.p, c.p, a.n, b.n, c.n]);
      }
    };
    for (const t of triangles) {
      if (plans.some(([axe, limite, sens]) => t.slice(0, 3).every(p => (p[axe] - limite) * sens < 0))) { sortie.push(t); continue; }
      let poly = [0, 1, 2].map(i => ({ p: t[i], n: t[i + 3] }));
      for (const [axe, limite, sens] of plans) {
        ajouter(decouper(poly, axe, limite, sens, false));
        poly = decouper(poly, axe, limite, sens, true);
        if (poly.length < 3) break;
      }
    }
    return sortie;
  }
  // Quille sous la cuve 126 CK : derrière x = 0,94 les pontons ferment le flanc (on dégage la
  // cloison arrière de quille dans la cellule) ; entre x = 0,94 et 1,35 la carène basse
  // (y <= 0,145) enveloppe l'extérieur du fond de cuve (zQ > zC) sans jamais entrer dedans
  // ni laisser de fente de jour sous le châssis (voi-1).
  function creuserQuille(triangles) {
    let t = creuserCellule(triangles, [[0, .39, 1], [0, .94, -1], [1, .105, 1], [1, .755, -1], [2, -.25, 1], [2, .25, -1]]);
    t = creuserCellule(t, [[0, .94, 1], [0, 1.00, -1], [1, .128, 1], [1, .755, -1], [2, -.25, 1], [2, .25, -1]]);
    return creuserCellule(t, [[0, 1.00, 1], [0, 1.35, -1], [1, .145, 1], [1, .755, -1], [2, -.25, 1], [2, .25, -1]]);
  }

  // Sections (x : abscisse, y0–y1 : bas et haut, l : demi-largeur, n : exposant), de l'avant vers l'arrière.
  // Fusée (David, 13/12/2026) : museau bas en biseau droit, épaules entre les roues, raccord sous la
  // cellule ; proportions de monoplaces de la fin des années 1980, dessin original. Le nez ne s'élargit
  // plus jusqu'au bord des pontons. Les cotes du nez sont celles de la mission ; le test du lot 5 les
  // tiendra au 3 mm.
  // Quille de nez : pour x ≥ 1,55 elle reste dans la goutte — au moins 12 mm de jeu sur les flancs, bas
  // jamais sous celui du nez — et elle ne va pas au-delà de x = 2,20 ; sous la cellule elle plonge vers
  // son profil d'avant, raccord continu.
  const S_QUILLE = [{ x: 2.20, y0: .105, y1: .195, l: .055, n: 4 }, { x: 1.95, y0: .125, y1: .29, l: .115, n: 4 },
    { x: 1.72, y0: .175, y1: .42, l: .165, n: 4 }, { x: 1.56, y0: .25, y1: .52, l: .20, n: 4 },
    { x: 1.30, y0: .12, y1: .32, l: .175, n: 4.5 }, { x: .98, y0: .07, y1: .28, l: .16, n: 5 }, { x: .55, y0: .07, y1: .30, l: .20, n: 5 }];
  // Flèche (capot du nez) : même conte que la quille — dans la goutte pour x ≥ 1,55, arrêt avant 2,20,
  // plongée sous la cellule, raccord continu jusqu'à x = 0,70. Vers x = 1,45 son sommet ressort sous la
  // goutte : c'est le capot du nez, comme avant ; le numéro du nez suit ce profil.
  const S_FLECHE = [{ x: 2.16, y0: .118, y1: .205, l: .05, n: 4.5 }, { x: 1.95, y0: .128, y1: .31, l: .105, n: 4.2 },
    { x: 1.75, y0: .172, y1: .43, l: .155, n: 4.0 }, { x: 1.56, y0: .25, y1: .52, l: .19, n: 4.0 },
    { x: 1.45, y0: .155, y1: .34, l: .245, n: 4.0 }, { x: 1.10, y0: .15, y1: .35, l: .30, n: 4.0 }, { x: .70, y0: .18, y1: .38, l: .20, n: 4.0 }];
  // Pontons en obus (mission, lot 4 : sections de la variante « fusee » de mission/carro.py) —
  // superellipses douces n 2.0–2.3, même largeur maximale étirée (l .68 → |z| .816), resserrement vers les roues arrière.
  const S_PONTONS = [{ x: .96, y0: .140, y1: .43, l: .60, n: 2.2 }, { x: .90, y0: .105, y1: .48, l: .68, n: 2.3 }, { x: -.28, y0: .105, y1: .50, l: .68, n: 2.3 },
    { x: -.62, y0: .100, y1: .46, l: .60, n: 2.2 }, { x: -.90, y0: .115, y1: .38, l: .44, n: 2.0 }];
  // Goutte (carénage du cockpit et nez) : une seule peau de la pointe à l'arceau, d'une seule matière.
  // Devant x = 1,40, museau bas en biseau presque droit et pointe basse (cotes de la mission) ; derrière,
  // les sections du cockpit, inchangées.
  const S_GOUTTE = [{ x: 2.34, y0: .112, y1: .160, l: .040, n: 2.4 }, { x: 2.29, y0: .094, y1: .198, l: .078, n: 2.6 },
    { x: 2.10, y0: .094, y1: .300, l: .122, n: 2.8 }, { x: 1.90, y0: .105, y1: .408, l: .166, n: 3.0 },
    { x: 1.72, y0: .150, y1: .505, l: .205, n: 3.0 }, { x: 1.55, y0: .230, y1: .598, l: .248, n: 3.2 },
    { x: 1.40, y0: .295, y1: .68, l: .285, n: 3.4 }, { x: 1.30, y0: .28, y1: .705, l: .298, n: 3.5 },
    { x: .95, y0: .28, y1: .725, l: .30, n: 3.8 }, { x: .44, y0: .28, y1: .745, l: .298, n: 3.8 },
    { x: .35, y0: .35, y1: .84, l: .285, n: 3.6 }];
  const OUVERTURE = { de: POSTE_126CK.ouvertureAvant, a: POSTE_126CK.ouvertureArriere, angle: 1.35 }, OUVERTURE_ROBE = { de: .856, a: POSTE_126CK.ouvertureArriere, angle: 1.92 };
  // Robe d'exposition : coque des maquettes 01 et 04, stations relevées sur l'image. Nez carré plus court, capot qui plonge dès
  // le saute-vent, flancs droits jusqu'au plancher.
  const S_GOUTTE_ROBE = [{ x: 2.172, y0: .132, y1: .158, l: .050, n: 2.6 }, { x: 2.166, y0: .118, y1: .172, l: .082, n: 2.8 }, { x: 2.150, y0: .108, y1: .186, l: .104, n: 3.0 },
    { x: 2.120, y0: .102, y1: .204, l: .120, n: 3.1 }, { x: 2.00, y0: .100, y1: .276, l: .146, n: 3.2 }, { x: 1.80, y0: .100, y1: .392, l: .182, n: 3.1 }, { x: 1.55, y0: .105, y1: .505, l: .224, n: 3.1 },
    { x: 1.30, y0: .115, y1: .578, l: .255, n: 3.2 }, { x: 1.10, y0: .125, y1: .616, l: .272, n: 3.3 }, { x: .95, y0: .130, y1: .645, l: .285, n: 3.5 },
    { x: .44, y0: .145, y1: .690, l: .298, n: 3.7 }, { x: .35, y0: .350, y1: .790, l: .285, n: 3.6 }];
  // Capot moteur (mission, lot 4) : sections finales d'une seule peau lisse, de derrière l'arceau (x .32)
  // jusqu'aux tuyères. Le capot n'est pas dans CAISSE_LARGE : ces largeurs sont finales, sans étirement.
  const S_MOTEUR = [{ x: .24, y0: .40, y1: .862, l: .205, n: 3.0 }, { x: -.10, y0: .40, y1: .815, l: .215, n: 2.9 },
    { x: -.45, y0: .40, y1: .730, l: .215, n: 2.8 }, { x: -.90, y0: .38, y1: .610, l: .185, n: 2.6 },
    { x: -1.35, y0: .36, y1: .500, l: .135, n: 2.4 }];
  // Capot de la robe d'exposition : dos plus haut et plus long derrière l'arceau, relevé sur la silhouette de la maquette 01.
  const S_MOTEUR_ROBE = [{ x: .24, y0: .40, y1: .886, l: .205, n: 2.9 }, { x: -.10, y0: .40, y1: .874, l: .222, n: 2.7 },
    { x: -.45, y0: .40, y1: .832, l: .232, n: 2.5 }, { x: -.90, y0: .38, y1: .752, l: .215, n: 2.3 }, { x: -1.35, y0: .36, y1: .640, l: .165, n: 2.2 }];
  const profilCapot = C.profil(S_MOTEUR);
  // Ouïes latérales 126 CK (02/22, 04/24 et 11/31), décroissantes vers les roues avant.
  // Le contour est découpé dans les triangles : pas de panneau noir sur une peau pleine.
  const PONTON_OUIE = Object.freeze([[.10, .302], [.51, .302], [.73, .392], [.73, .416], [.10, .438]].map(Object.freeze));
// Coques d'écopes de refroidissement latérales 126 CK (vue profil et vue axiale) :
  const ECOPE_GAUCHE = Object.freeze(C.carene([{ x: .85, y0: .25, y1: .55, l: .15, n: 3 }, { x: .70, y0: .20, y1: .50, l: .20, n: 3 }, { x: .55, y0: .18, y1: .45, l: .25, n: 4 }, { x: .40, y0: .15, y1: .40, l: .22, n: 4 }]));
  const ECOPE_DROITE = Object.freeze(C.carene([{ x: .85, y0: .25, y1: .55, l: .15, n: 3 }, { x: .70, y0: .20, y1: .50, l: .20, n: 3 }, { x: .55, y0: .18, y1: .45, l: .25, n: 4 }, { x: .40, y0: .15, y1: .40, l: .22, n: 4 }]).map(t => t.map(v => v[0] * -1)));
  const profilPonton = C.profil(S_PONTONS);
  const flancPonton = (x, y) => { const s = profilPonton(x), h = (s.y1 - s.y0) / 2,
    r = Math.min(1, Math.abs(y - (s.y0 + s.y1) / 2) / h) ** (s.n / 2);
    return s.l * Math.sqrt(Math.max(0, 1 - r * r)) ** (2 / s.n); };
  const dessusPonton = (x, z) => { const s = profilPonton(x), r = Math.min(1, Math.abs(z) / s.l) ** (s.n / 2);
    return (s.y0 + s.y1) / 2 + (s.y1 - s.y0) / 2 * Math.sqrt(Math.max(0, 1 - r * r)) ** (2 / s.n); };

  // La découpe garde ses proportions sur le dessus du ponton qui se resserre vers la roue arrière.
  // Les profondeurs suivent la peau, même sur la partie arrondie du plateau.
  const PONTON_PRISE = [[-.855, .425], [-.64, .488], [-.64, .512], [-.855, .575]]
    .map(([x, z]) => [x, z * profilPonton(x).l / .72]);
  const hautPrise = PONTON_PRISE.map(([x, z]) => [x, dessusPonton(x, z), z]);
  const basPrise = hautPrise.map(([x, y, z]) => [x, y - (.043 - .029 * (x + .855) / .215), z]);
  const plancherDecoupe = Math.min(...basPrise.map(p => p[1])) - .015;

  const plansPrisme = (contour, axes, min, max) => {
    const plans = [], axeLibre = 3 - axes[0] - axes[1];
    for (let i = 0; i < contour.length; i++) {
      const a = contour[i], b = contour[(i + 1) % contour.length], n = [0, 0, 0];
      n[axes[0]] = -(b[1] - a[1]); n[axes[1]] = b[0] - a[0];
      plans.push([n, -n[axes[0]] * a[0] - n[axes[1]] * a[1]]);
    }
    const n = [0, 0, 0]; n[axeLibre] = 1; plans.push([n, -min]);
    const r = [0, 0, 0]; r[axeLibre] = -1; plans.push([r, max]);
    return plans;
  };
  function retirerVolumePonton(triangles, plans) {
    const sortie = [], distance = (p, plan) => plan[0].reduce((s, v, i) => s + v * p[i], plan[1]);
    const decoupe = (poly, plan, dedans) => {
      const resultat = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], da = distance(a.p, plan), db = distance(b.p, plan);
        const ia = dedans ? da >= 0 : da <= 0, ib = dedans ? db >= 0 : db <= 0;
        if (ia) resultat.push(a);
        if (ia !== ib) { const t = da / (da - db); resultat.push({p: a.p.map((v, k) => v + (b.p[k] - v) * t),
          n: norme(a.n.map((v, k) => v + (b.n[k] - v) * t))}); }
      }
      return resultat;
    };
    const ajouter = poly => {
      for (let i = 1; i + 1 < poly.length; i++) {
        const a = poly[0], b = poly[i], c = poly[i + 1];
        if (Math.hypot(...croix(b.p.map((v, k) => v - a.p[k]), c.p.map((v, k) => v - a.p[k]))) > 1e-12)
          sortie.push([a.p, b.p, c.p, a.n, b.n, c.n]);
      }
    };
    for (const t of triangles) {
      if (plans.some(p => t.slice(0, 3).every(v => distance(v, p) < 0))) { sortie.push(t); continue; }
      let poly = [0, 1, 2].map(i => ({p: t[i], n: t[i + 3]}));
      for (const plan of plans) { ajouter(decoupe(poly, plan, false)); poly = decoupe(poly, plan, true); if (poly.length < 3) break; }
    }
    return sortie;
  }
  function ouvrirFlancsPontons(triangles) {
    for (const k of [-1, 1]) {
      triangles = retirerVolumePonton(triangles, plansPrisme(PONTON_OUIE, [0, 1], k < 0 ? -.86 : .62, k < 0 ? -.62 : .86));
      const prise = k < 0 ? PONTON_PRISE.map(p => [p[0], -p[1]]).reverse() : PONTON_PRISE;
      triangles = retirerVolumePonton(triangles, plansPrisme(prise, [0, 2], plancherDecoupe, .56));
    }
    return triangles;
  }
  // Prises frontales sous les plateaux des pontons (vues 12/32). La peau est
  // réellement ouverte, avec quatre parois et un fond de radiateur en retrait.
  // Même découpe aux trois LOD : aucun rectangle noir collé sur une face pleine.
  function ouvrirPontons(triangles) {
    for (const k of [-1, 1]) triangles = creuserCellule(triangles,
      [[0, .755, 1], [0, 1.005, -1], [1, .175, 1], [1, .365, -1],
        [2, k < 0 ? -.640 : .335, 1], [2, k < 0 ? -.335 : .640, -1]]);
    return ouvrirFlancsPontons(triangles);
  }
  {
    const parois = [], ailettes = [], avant = [.982, .175, .365, .335, .608], arriere = [.760, .190, .350, .350, .625];
    const anneau = s => [[s[0], s[1], s[3]], [s[0], s[1], s[4]], [s[0], s[2], s[4]], [s[0], s[2], s[3]]];
    const a = anneau(avant), b = anneau(arriere), milieu = [.875, .27, .4875];
    const face = (p, q, r) => {
      const n = croix(q.map((v, i) => v - p[i]), r.map((v, i) => v - p[i]));
      parois.push(n.reduce((s, v, i) => s + v * (milieu[i] - p[i]), 0) < 0 ? [p, r, q] : [p, q, r]);
    };
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face(a[i], b[i], b[j]); face(a[i], b[j], a[j]); }
    face(b[0], b[1], b[2]); face(b[0], b[2], b[3]);
    // Flanc ouvert, conduit de 7–9 cm et fond de radiateur ; même fond aux trois détails.
    const bord = PONTON_OUIE.map(p => [p[0], p[1], flancPonton(...p)]), fond = PONTON_OUIE.map(p => [p[0], p[1], .625]);
    const orientee = (dest, p, q, r, normale) => { const n = croix(q.map((v, i) => v - p[i]), r.map((v, i) => v - p[i]));
      dest.push(n.reduce((s, v, i) => s + v * normale[i], 0) < 0 ? [p, r, q] : [p, q, r]); };
    const quad = (dest, p, q, r, s, n) => { orientee(dest, p, q, r, n); orientee(dest, p, r, s, n); };
    for (let i = 0; i < bord.length; i++) { const j = (i + 1) % bord.length;
      quad(parois, bord[i], fond[i], fond[j], bord[j], [.40 - (bord[i][0] + bord[j][0]) / 2, .37 - (bord[i][1] + bord[j][1]) / 2, 0]); }
    for (let i = 1; i + 1 < fond.length; i++) orientee(parois, fond[0], fond[i], fond[i + 1], [0, 0, 1]);
    // Dépressions triangulaires à l'arrière du dessus (09/29) : rampe et parois,
    // la peau du ponton est réellement retirée au-dessus, jusqu'à un fond sous la lèvre.
    const haut = hautPrise, bas = basPrise;
    const milieuPrise = haut.reduce((centre, p) => [centre[0] + p[0] / haut.length, centre[1] + p[2] / haut.length], [0, 0]);
    for (let i = 0; i < haut.length; i++) { const j = (i + 1) % haut.length;
      quad(parois, haut[i], haut[j], bas[j], bas[i], [milieuPrise[0] - (haut[i][0] + haut[j][0]) / 2, 0, milieuPrise[1] - (haut[i][2] + haut[j][2]) / 2]); }
    for (let i = 1; i + 1 < bas.length; i++) orientee(parois, bas[0], bas[i], bas[i + 1], [0, 1, 0]);
    const conduits = deuxCotes(C.lisser(parois, 70)), bornesConduits = C.boite(conduits);
    // Garder l’ancrage longitudinal commun aux poses, aux rétroviseurs et aux modèles distants.
    bornesConduits.lo[0] = Math.min(-.97, bornesConduits.lo[0]);
    forme('pontons-conduits', conduits, bornesConduits);
    // Montants de grille peints, réunis en un seul maillage. Aucun barreau au loin.
    const grille = [], joints = [];
    for (let i = 0; i < 22; i++) {
      const x = .113 + i * .0285, bas = x <= .51 ? .302 : .302 + (x - .51) * .09 / .22;
      const haut = .438 - (x - .10) * .022 / .63, zBas = flancPonton(x, bas), zHaut = flancPonton(x, haut);
      const points = [[x - .0032, bas, zBas], [x + .0032, bas, zBas], [x + .0032, haut, zHaut], [x - .0032, haut, zHaut]], fond = points.map(p => [p[0], p[1], p[2] - .025]);
      quad(grille, points[0], points[1], points[2], points[3], [0, 0, 1]);
      quad(grille, points[0], fond[0], fond[3], points[3], [-1, 0, 0]);
      quad(grille, points[1], points[2], fond[2], fond[1], [1, 0, 0]);
    }
    forme('pontons-grilles', deuxCotes(C.lisser(grille, 45)));
    // Joint vertical du panneau arrière et joint bas sous l'ouïe, posés sur la peau.
    const vertical = [], traverse = [], basJoint = [];
    for (let i = 0; i <= 12; i++) { const y = .115 + .365 * i / 12;
      vertical.push([-.30, y, flancPonton(-.30, y) + .0015]); }
    for (let i = 0; i <= 12; i++) { const z = .30 + .415 * i / 12;
      traverse.push([-.30, dessusPonton(-.30, z) + .0015, z]); }
    for (let i = 0; i <= 20; i++) { const x = -.965 + 1.86 * i / 20;
      basJoint.push([x, .195, flancPonton(x, .195) + .0015]); }
    for (const chemin of [vertical, traverse, basJoint]) joints.push(...C.tube(chemin, .0018, {cotes: 4, pas: 1}));
    forme('pontons-joints', deuxCotes(joints));
    for (let i = 0; i < 6; i++) ailettes.push(...C.tube([[.772, .205 + i * .025, .355], [.772, .205 + i * .025, .620]], .0025, { cotes: 4, pas: 1 }));
    forme('pontons-radiateurs', deuxCotes(ailettes));
  }
  forme('quille', creuserQuille(C.carene(S_QUILLE, { cotes: 16 })));
  forme('fleche', creuserCellule(C.carene(S_FLECHE, { cotes: 28, pas: 5 })));
  const peauPontons = ouvrirPontons(creuserCellule(C.carene(S_PONTONS, { cotes: 28 })));
  forme('pontons', peauPontons);
  // Pontons en caisson de la maquette 01, réservés à la robe d'exposition : flanc plan jusqu'au plancher, arête arrondie,
  // arrière incliné, bouche avant ouverte sur un fond sombre. Cotes relevées sur l'image, dans le repère de la voiture.
  {
    const BAS = .112, HAUT = .462, FLANC = .822, RAYON = .050, DEDANS = .24, AVANT = 1.225, peau = [], bouche = [];
    const coupe = retrait => { const pts = [[DEDANS, HAUT - retrait]], h = HAUT - retrait, l = FLANC - retrait, rayon = Math.max(.012, RAYON - retrait);
      for (let i = 1; i <= 5; i++) pts.push([DEDANS + (l - rayon - DEDANS) * i / 5, h]);
      for (let i = 1; i <= 8; i++) { const a = Math.PI / 2 * i / 8; pts.push([l - rayon + rayon * Math.sin(a), h - rayon + rayon * Math.cos(a)]); }
      for (let i = 1; i <= 7; i++) pts.push([l, h - rayon + (BAS - h + rayon) * i / 7]); return pts; };
    const arriere = y => -.40 - .75 * (HAUT - y), rangs = [];
    // Devant, l'épaule du ponton se resserre vers la coque pour passer à l'intérieur de la roue.
    const serre = (x, z) => { const t = Math.min(1, Math.max(0, (x - .66) / .34)); return z <= DEDANS ? z : DEDANS + (z - DEDANS) * (1 - .40 * t * t * (3 - 2 * t)); };
    // Le dessus plonge à peine vers l'avant ; le flanc garde son aplomb.
    for (let j = 0; j <= 16; j++) rangs.push(coupe(0).map(([z, y]) => { const a = arriere(y); const x = a + (AVANT - a) * j / 16; return [x, y - (y > .40 ? .012 * (j / 16) ** 2 : 0), serre(x, z)]; }));
    for (const [x, e] of [[1.236, .005], [1.240, .013], [1.233, .021], [1.060, .021]]) rangs.push(coupe(e).map(([z, y]) => [x, y - (y > .39 ? .012 : 0), serre(x, z)]));
    const poser = (dest, a, b, c, d) => dest.push([a, c, b], [a, d, c]);
    for (let j = 0; j < rangs.length - 1; j++) for (let i = 0; i < rangs[j].length - 1; i++) poser(peau, rangs[j][i], rangs[j + 1][i], rangs[j + 1][i + 1], rangs[j][i + 1]);
    // Fond arrière dans le plan incliné, puis cloison sombre au fond de la bouche.
    const dos = rangs[0], coin = [arriere(BAS), BAS, DEDANS];
    for (let i = 0; i < dos.length - 1; i++) peau.push([coin, dos[i + 1], dos[i]]);
    const cloison = coupe(.021).map(([z, y]) => [1.062, y - (y > .39 ? .012 : 0), serre(1.062, z)]), pied = [1.062, BAS, DEDANS];
    for (let i = 0; i < cloison.length - 1; i++) bouche.push([pied, cloison[i], cloison[i + 1]]);
    const lisse = deuxCotes(C.lisser(peau, 38)), [vive, claire] = couperPeau(lisse, p => p[0] + .06 + .68 * (HAUT - p[1]));
    forme('robe-caisson-claire', claire); forme('robe-caisson-vive', vive); forme('robe-caisson-bouche', deuxCotes(C.lisser(bouche, 38)));
  }
  // voi-6 : la bande suit la peau des pontons, décalée de 4 mm le long des normales (une carène à part, à
  // flancs presque droits, sortait jusqu'à 19 cm de la peau), coupée sous y0 + 0,07
  {
    const decalee = [];
    for (const t of peauPontons) {
      if ((t[0][1] + t[1][1] + t[2][1]) / 3 >= .17) continue;
      decalee.push([0, 1, 2].map(r => [0, 1, 2].map(k => t[r][k] + t[3 + r][k] * .004)).concat([0, 1, 2].map(r => t[3 + r])));
    }
    forme('bande', decalee);
  }
  {
    const exterieur = C.carene(S_GOUTTE, { cotes: 28, pas: 5, ouverture: OUVERTURE });
    const peau = creuserCellule(exterieur);
    forme('goutte', peau);
    // Robe d'exposition des maquettes : museau et flancs de cockpit clairs, capot de nez vif. La même peau, coupée
    // net selon deux plans penchés ; aucune surface n'est doublée.
    // Son ouverture est courte et reculée, comme sur les maquettes 01 et 04 : le capot rouge se prolonge jusqu'au saute-vent.
    const gr = C.profil(S_GOUTTE_ROBE), hautCoque = (profil, x, z) => { const c = profil(x), m = (c.y0 + c.y1) / 2; return m + (c.y1 - c.y0) / 2 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z) / c.l, c.n)), 1 / c.n); };
    const tole = B.poste?.coque?.dessus;
    const rampe = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
    // Le dessus peint du poste et la robe suivent la même tôle sous le verre.
    // Les flancs retrouvent leur hauteur au plancher et le nez reprend son profil initial.
    const raccorder = p => {
      const [x, y, z] = p;
      if (!tole || x < .50 || x > 1.36 || y < .32) return p;
      const u = Math.max(-.210, Math.min(.210, z));
      const cible = tole(x, u);
      const force = rampe((x - .50) / .24) * rampe((1.36 - x) / .29);
      const niveau = Math.abs(z) <= .210 ? cible : .32 + (y - .32) * (cible - .32) / (hautCoque(gr, x, u) - .32);
      return [x, y + force * (niveau - y), z];
    };
    let peauRobe = C.carene(S_GOUTTE_ROBE, { cotes: 36, pas: 5, ouverture: OUVERTURE_ROBE });
    // Évaser le rebord autour des poignets. Le bas de caisse et la
    // surface d'appui du pare-brise conservent leurs cotes.
    peauRobe = peauRobe.map(t => t.slice(0, 3).map(p => {
      const flanc = rampe((Math.abs(p[2]) - .146) / .070) * rampe((p[1] - .256) / .124);
      const volume = rampe((p[0] - .38) / .14) * rampe((1.05 - p[0]) / .21);
      return [p[0], p[1], p[2] + Math.sign(p[2]) * .037 * flanc * volume];
    }));
    if (tole) {
      // Raffiner uniquement l'épaulement. Les deux triangles adjacents prennent
      // le même milieu d'arête afin de garder une peau continue.
      const faces = [];
      function affiner(a, b, c) {
        const f = [a, b, c];
        let k = -1, max = 1;
        for (let i = 0; i < 3; i++) {
          const p = f[i], q = f[(i + 1) % 3];
          if (Math.max(Math.abs(p[2]), Math.abs(q[2])) > .225 || p[1] < .54 || q[1] < .54 || Math.min(p[0], q[0]) < .73 || Math.max(p[0], q[0]) > 1.12) continue;
          const dx = (p[0] - q[0]) / .080, dz = (p[2] - q[2]) / .042;
          if (dx * dx + dz * dz > max) { k = i; max = dx * dx + dz * dz; }
        }
        if (k < 0) { faces.push(f.map(raccorder)); return; }
        const u = f[k], v = f[(k + 1) % 3], w = f[(k + 2) % 3];
        const milieu = u.map((x, d) => (x + v[d]) / 2);
        affiner(u, milieu, w); affiner(milieu, v, w);
      }
      for (const [a, b, c] of peauRobe) affiner(a, b, c);
      peauRobe = C.lisser(faces, 50);
    } else peauRobe = C.lisser(peauRobe, 50);
    // Le haut du flanc droit, derrière le saute-vent, se confondait avec une bosse noire : les maquettes y montrent la forêt.
    const derriereVerre = f => f.slice(0, 3).every(p => p[0] < .66 && p[1] > .60 && p[2] < -.075);
    forme('robe-goutte-dedans', peauRobe.filter(f => !derriereVerre(f)).map(t => [t[0], t[2], t[1], t[3].map(v => -v), t[5].map(v => -v), t[4].map(v => -v)]));
    const [dosPoste, coqueRobe] = couperPeau(peauRobe, p => Math.max(p[0] - .478, .655 - p[1])); // encadrement noir de l'appuie-tête
    forme('robe-poste', dosPoste.filter(f => !derriereVerre(f)));
    { const [reste, museau] = couperPeau(coqueRobe, p => { const t = Math.min(1, Math.max(0, (Math.abs(p[2]) - .02) / .17)); return p[0] - 1.604 - .108 * t * t * (3 - 2 * t); }), [flancs, capot] = couperPeau(reste, p => p[0] - .95 + 1.9 * Math.max(0, p[1] - .55));
      forme('robe-goutte-claire', [...museau, ...flancs]); forme('robe-goutte-vive', capot); }
    // La doublure suit toute la vraie peau. Les anciennes cloisons en éventail fermaient la cavité
    // au niveau du ventre ; une peau intérieure complète les remplace sans trou vu depuis le siège.
    forme('goutte-dedans', peau.map(t => [t[0], t[2], t[1], t[3].map(v => -v), t[5].map(v => -v), t[4].map(v => -v)]));
    // jonc du bord de l'ouverture : il suit le bord gauche, l'arc arrière, le bord droit et l'arc avant de l'ouverture
    // (voi-4 : trois points par arc, sinon la corde de Catmull-Rom bombe hors de l'ouverture et passe sous la peau)
    const g = C.profil(S_GOUTTE), bord = [], w = OUVERTURE.angle / 2;
    for (let i = 0; i <= 6; i++) { const x = OUVERTURE.de + (OUVERTURE.a - OUVERTURE.de) * i / 6; bord.push(C.pointSection(g(x), Math.PI / 2 + w)); }
    for (let k = 1; k <= 3; k++) bord.push(C.pointSection(g(OUVERTURE.a), Math.PI / 2 + w - 2 * w * k / 4));
    for (let i = 6; i >= 0; i--) { const x = OUVERTURE.de + (OUVERTURE.a - OUVERTURE.de) * i / 6; bord.push(C.pointSection(g(x), Math.PI / 2 - w)); }
    for (let k = 1; k <= 3; k++) bord.push(C.pointSection(g(OUVERTURE.de), Math.PI / 2 - w + 2 * w * k / 4));
    const sauteVent = construireSauteVent(peau);
    forme('bulle', sauteVent.verre);
    // Poste vide de la voiture d'exposition : saute-vent étroit et reculé, posé sur la même coque, appuie-tête noir bas,
    // arceau serré et ses deux jambes. Largeurs, hauteurs et abscisses relevées sur les maquettes 01 et 04.
    const alImage = ([px, py, d]) => { const u = (px - 836) / 1800; return [6.262 + d * (-.96618 + .25784 * u), .766 + d * (436.3 - py) / 1800, 2.342 + d * (-.25784 - .96618 * u)]; };
    const pan = (a, b, n) => { const f = []; for (let i = 0; i < a.length - 1; i++) for (let j = 0; j < n; j++) { const p = (k, v) => { const s = j + v, w = s / n, e = Math.sin(Math.PI * w) * .012; return a[k].map((q, m) => q + (b[k][m] - q) * w + (m === 1 ? e : 0)); }; f.push([p(i, 0), p(i + 1, 0), p(i + 1, 1)], [p(i, 0), p(i + 1, 1), p(i, 1)]); } return f; };
    const deuxFaces = f => f.concat(f.map(q => [q[0], q[2], q[1]]));
    // Saute-vent commun aux caméras. L'arc de pied rejoint la coque réelle
    // et la lèvre culmine sous le regard du pilote (œil à 779 mm).
    const pied = [], levre = [];
    for (let i = 0; i <= 40; i++) {
      const t = Math.PI * (i / 40 - .5), k = Math.cos(t), z = .197 * Math.sin(t);
      const x = OUVERTURE_ROBE.de + .007 + (1.032 - OUVERTURE_ROBE.de) * k;
      // Le joint de 4 mm encastre le pied de verre de 2,8 mm dans la tôle.
      const y = tole ? tole(x, z) - .0028 : hautCoque(gr, x, z) - .014 - .084 * Math.pow(Math.abs(z)/.197, 1.8);
      pied.push([x, y, z]);
      levre.push([OUVERTURE_ROBE.de + .007 + .066 * k, y + .002 + (.720 - y) * k, z]);
    }
    const pans = [];
    for (let j = 0; j <= 6; j++) {
      const u = j/6, v = Math.sin(u*Math.PI/2);
      pans.push(pied.map(([x,y,z],i) => [x + (levre[i][0]-x)*u, y + (levre[i][1]-y)*v, z]));
    }
    const verre = [];
    for (let i = 0; i < 40; i++) {
      for (let j = 0; j < 6; j++) {
        const a = pans[j], b = pans[j+1];
        verre.push([a[i], b[i], a[i+1]], [a[i+1], b[i], b[i+1]]);
      }
    }
    forme('robe-bulle', C.lisser(deuxFaces(verre), 50));
    forme('robe-jonc-bulle', C.tube(levre, .00165, { cotes: 8, pas: 1 })
      .concat(C.tube(pied, .004, { cotes: 8, pas: 1 })));
    // Rétroviseurs : coques carrées aux coins ronds, une par côté, sur une patte noire.
    // La perspective de la photo raccourcit le bras côté gauche. Dans le
    // modèle, chaque miroir reprend l'écartement de la glace du poste.
    const retro = (position, points, rayon, cotes, pas) => {
      const c = alImage(position), zPoste = c[2] < 0 ? -.335 : .3377, dz = zPoste - c[2];
      const section = (x, e) => ({ x: c[0] + x, y0: c[1] - .0365 * e, y1: c[1] + .0365 * e, l: .071 * e, n: 6.5 });
      const boitier = C.carene([section(-.052, .80), section(-.048, .92), section(-.020, 1),
        section(.018, 1), section(.030, .95), section(.036, .82)], { cotes: 40, pas: 2 })
        .map(f => f.map((p, i) => i < 3 ? [p[0], p[1], p[2] + zPoste] : p));
      const chemin = points.map(alImage), fin = chemin.length - 1;
      // L'ancrage doit rester devant la découpe élargie pour le passage des mains.
      chemin[fin][0] = .91;
      const [x, y, z] = chemin[fin];
      const ancrage = tole ? raccorder([x, hautCoque(gr, x, z), z])[1] - .003 : y;
      for (let i = 0; i <= fin; i++) {
        chemin[i][1] += (ancrage - y) * i / fin;
        chemin[i][2] += dz * (1 - i / fin);
      }
      return { boitier, patte: C.tube(chemin, rayon, { cotes, pas }) };
    };
    const droit = retro([1017.5, 468.5, 5.70], [[1026, 479, 5.73], [1032, 486, 5.76], [1038, 491, 5.80]], .0065, 10, 2);
    const gauche = retro([1181, 467.5, 5.92], [[1172, 478, 5.93], [1166, 480, 5.90]], .005, 8, 1);
    forme('robe-retro', droit.boitier.concat(gauche.boitier));
    forme('robe-retro-patte', droit.patte.concat(gauche.patte));
    // Le jonc d'ouverture suit le bord réel de la peau. Les arêtes intérieures
    // se présentent deux fois en sens opposés, celles du bord une seule fois.
    const o = OUVERTURE_ROBE, bordRobe = new Map();
    for (const t of peauRobe) for (let i = 0; i < 3; i++) {
      const a = t[i], b = t[(i + 1) % 3];
      if (Math.max(a[0], b[0]) > o.de + 1e-6 || Math.min(a[1], b[1]) < .4) continue;
      if (!bordRobe.delete(b + ';' + a)) bordRobe.set(a + ';' + b, a);
    }
    const angle = p => Math.atan2(p[2], p[0] - (o.a + o.de) / 2);
    const tour = [...bordRobe.values()].sort((a, b) => angle(a) - angle(b));
    forme('robe-jonc', C.tube(tour, .007, { cotes: 8, ferme: true, pas: 1 }));
    // Appuie-tête de la maquette : un trapèze de cuir noir aux coins ronds, bombé, cerné par la coque.
    const trapeze = (haut, bas, y0, y1, zc, r) => { const c = [], coin = (z, y, a) => { for (let i = 0; i <= 6; i++) { const t = a + i / 6 * Math.PI / 2; c.push([y + r * Math.sin(t), z + r * Math.cos(t)]); } };
      coin(zc + haut - r, y1 - r, 0); coin(zc - haut + r, y1 - r, Math.PI / 2); coin(zc - bas + r, y0 + r, Math.PI); coin(zc + bas - r, y0 + r, 3 * Math.PI / 2); return c; };
    const coussin = (contour, etages) => { const cy = contour.reduce((s, p) => s + p[0], 0) / contour.length, cz = contour.reduce((s, p) => s + p[1], 0) / contour.length, f = [], p = (k, i) => { const [x, e] = etages[k], q = contour[i % contour.length]; return [x, cy + (q[0] - cy) * e, cz + (q[1] - cz) * e]; };
      for (let k = 0; k < etages.length - 1; k++) for (let i = 0; i < contour.length; i++) f.push([p(k, i), p(k, i + 1), p(k + 1, i + 1)], [p(k, i), p(k + 1, i + 1), p(k + 1, i)]);
      const fin = etages.length - 1; for (let i = 0; i < contour.length; i++) f.push([p(fin, i), p(fin, i + 1), [etages[fin][0] + .002, cy, cz]]);
      return C.lisser(deuxFaces(f), 60); };
    forme('robe-appui', coussin(trapeze(.076, .112, .675, .890, 0, .026), [[.260, 1], [.317, 1], [.334, .975], [.343, .90], [.347, .70], [.349, .35]]));
    // Garniture latérale : le soleil y glisse à gauche de l'appuie-tête.
    forme('robe-garniture', C.lisser(deuxFaces(pan([[992, 455, 5.98], [996, 440, 6.0], [1000, 425, 6.02], [1005, 412, 6.04]].map(alImage), [[999, 455, 5.98], [1002, 440, 6.0], [1006, 425, 6.02], [1010, 412.5, 6.04]].map(alImage), 2)), 50));
    const demi = [[.104, .83], [.099, .91], [.089, .965], [.069, 1.010], [.038, 1.036]], cintre = [...demi.map(([z, y]) => [.08 - .06 * (y - .83), y, -z]), [.068, 1.044, 0], ...demi.slice().reverse().map(([z, y]) => [.08 - .06 * (y - .83), y, z])];
    // Les quatre jambes traversent la peau du capot par une platine boulonnée qui en suit la courbure : les deux jambes
    // arrière s'arrêtaient net à sa surface (David, 19/12).
    const dessusCapot = (g => (x, z) => hautCoque(g, x, z))(C.profil(S_MOTEUR_ROBE));
    const platine = (dehors, dedans, demiLong, demiLarge) => {
      let u = 0, w = 1;
      const en = t => dehors.map((c, i) => c + (dedans[i] - c) * t);
      for (let i = 0; i < 30; i++) { const m = (u + w) / 2, q = en(m); if (q[1] > dessusCapot(q[0], q[2])) u = m; else w = m; }
      const p = en(u), dx = dedans[0] - dehors[0], dz = dedans[2] - dehors[2], l = Math.hypot(dx, dz), ex = dx / l, ez = dz / l, tour = 24;
      const pose = (a, b, h) => { const x = p[0] + a * ex - b * ez, z = p[2] + a * ez + b * ex; return [x, dessusCapot(x, z) + h, z]; };
      const anneaux = [[1, -.004], [1, .0022], [.90, .0040], [.04, .0044]].map(([e, h]) =>
        Array.from({ length: tour }, (_, i) => pose(demiLong * e * Math.cos(2 * Math.PI * i / tour), demiLarge * e * Math.sin(2 * Math.PI * i / tour), h)));
      const f = [];
      for (let k = 0; k < anneaux.length - 1; k++) for (let i = 0; i < tour; i++) {
        const j = (i + 1) % tour, [bas, haut] = [anneaux[k], anneaux[k + 1]];
        f.push([bas[i], haut[i], bas[j]], [bas[j], haut[i], haut[j]]);
      }
      const vis = [-1, 1].flatMap(c => C.tube([pose(c * demiLong * .74, 0, 0), pose(c * demiLong * .74, 0, .0050)], .0036, { cotes: 8, pas: 1 }));
      return C.lisser(f, 38).concat(vis);
    };
    const jambes = [-1, 1].map(k => [[.068, .985, k * .080], [-.10, .915, k * .092], [-.28, .835, k * .104], [-.36, .7994, k * .1093]]);
    forme('robe-arceau', C.tube(cintre, .0175, { cotes: 14, pas: 4 }).concat(...jambes.map(j => C.tube(j, .0085, { cotes: 10, pas: 3 })),
      ...jambes.map(j => platine(j[1], j[3], .038, .021)),
      ...[-1, 1].map(k => platine([.0752, .91, k * .099], [.08, .83, k * .104], .034, .030))));
    // Train avant de la maquette : bras noirs polis, épais comme un pouce, pris dans la coque par de vraies rotules, et fond de
    // roue fermé par son tambour. Le triangle du modèle de course, plus fin, n'est pas posé sur la voiture d'exposition.
    {
      const bras = [], rotules = [], fonds = [];
      for (const k of [-1, 1]) {
        const tube = (a, b, r) => bras.push(...C.tube([[a[0], a[1], a[2] * k], [b[0], b[1], b[2] * k]], r, { cotes: 14, pas: 1 }));
        const noeud = (p, r, l) => rotules.push(...C.tube([[p[0], p[1], (p[2] - l) * k], [p[0], p[1], (p[2] + l) * k]], r, { cotes: 16, pas: 1 }));
        tube([1.40, .455, .70], [1.607, .363, .235], .0165); tube([1.33, .452, .70], [1.500, .398, .238], .0150);
        tube([1.36, .245, .68], [1.455, .372, .245], .0135); tube([1.38, .205, .70], [1.600, .205, .225], .0150);
        tube([1.32, .200, .70], [1.210, .225, .26], .0140); tube([1.47, .315, .70], [1.560, .300, .225], .0095);
        for (const p of [[1.607, .363, .238], [1.500, .398, .240], [1.600, .205, .228], [1.455, .372, .247]]) { noeud(p, .030, .016); noeud(p, .019, .036); }
        for (const p of [[1.40, .455, .70], [1.33, .452, .70], [1.38, .205, .70], [1.32, .200, .70]]) noeud(p, .024, .020);
        const anneau = (r0, z0, r1, z1) => { for (let i = 0; i < 48; i++) { const a = i / 48 * 2 * Math.PI, b = (i + 1) / 48 * 2 * Math.PI, q = (r, z, w) => [1.35 + r * Math.cos(w), .345 + r * Math.sin(w), z * k];
          const f = [q(r0, z0, a), q(r0, z0, b), q(r1, z1, b), q(r1, z1, a)]; if (k > 0) f.reverse(); if (r0 > 0) fonds.push([f[0], f[1], f[2]]); fonds.push([f[0], f[2], f[3]]); } };
        anneau(.001, .735, .060, .735); anneau(.060, .735, .064, .715); anneau(.064, .715, .128, .715); anneau(.128, .715, .134, .735); anneau(.134, .735, .176, .745); anneau(.176, .745, .212, .800);
      }
      forme('robe-bras', bras); forme('robe-rotules', rotules); forme('robe-fonds', [...C.lisser(fonds, 30), ...C.lisser(fonds.map(f => [f[0], f[2], f[1]]), 30)]);
    }
    forme('jonc', C.tube(bord, .012, { cotes: 8, ferme: true, pas: 3 })
      .concat(C.tube(sauteVent.embase, .0045, { cotes: 8, pas: 2 })));
  }

  // L'embase du saute-vent suit les triangles peints du nez et revient de chaque côté de l'ouverture.
  // Le bord supérieur reste libre devant le pilote. Le dessous de la vitre pénètre de 3 mm dans son joint.
  function construireSauteVent(peau) {
    const embase = [], faces = [], lignes = [], largeur = .268, arcs = 48, etages = 5;
    function dessus(x, z) {
      let haut = -Infinity;
      for (const [a, b, c] of peau) {
        const bx = b[0] - a[0], bz = b[2] - a[2], cx = c[0] - a[0], cz = c[2] - a[2];
        const det = bx * cz - cx * bz;
        if (Math.abs(det) < 1e-12) continue;
        const u = ((x - a[0]) * cz - (z - a[2]) * cx) / det;
        const v = (bx * (z - a[2]) - bz * (x - a[0])) / det;
        if (u >= -1e-8 && v >= -1e-8 && u + v <= 1 + 1e-8)
          haut = Math.max(haut, a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]));
      }
      if (!Number.isFinite(haut)) throw Error('Saute-vent : fixation hors de la carrosserie');
      return haut;
    }
    const arriere = 1.245, avance = .255, levee = .82 - dessus(arriere + avance, 0);
    for (let i = 0; i <= arcs; i++) {
      const angle = Math.PI * (i / arcs - .5);
      const arrondi = i === 0 || i === arcs ? 0 : Math.pow(Math.cos(angle), .8);
      const x = arriere + avance * arrondi, z = largeur * Math.sin(angle), y = dessus(x, z);
      embase.push([x, y, z]);
      const ligne = [];
      for (let j = 0; j <= etages; j++) {
        const t = j / etages;
        ligne.push([x - avance * t * arrondi, y - .003 + levee * arrondi * Math.sin(t * Math.PI / 2), z]);
      }
      lignes.push(ligne);
    }
    for (let i = 0; i < arcs; i++) {
      const a = lignes[i], b = lignes[i + 1];
      for (let j = 0; j < etages; j++) {
        if (i > 0) faces.push([a[j], a[j + 1], b[j]]);
        if (i + 1 < arcs) faces.push([b[j], a[j + 1], b[j + 1]]);
      }
    }
    const interieur = faces.map(([a, b, c]) => [a, c, b]);
    return { verre: C.lisser(faces).concat(C.lisser(interieur)), embase, bord: lignes.slice(1, -1).map(l => l[etages]) };
  }
  // Une seule verrière : retirer le pilote ou changer de caméra ne change jamais sa peau.
  Object.defineProperty(FORMES, 'bulle-pilote', { value: FORMES.bulle });
  {
    // Deux filets posés sur leurs peaux respectives : aucune corde en l'air entre
    // le nez resserré et le ponton. La seconde couleur reste celle de la livrée originale.
    const f = C.profil(S_FLECHE), p = C.profil(S_PONTONS), nez = [], ponton = [];
    for (let x = 2.04; x > 1.00; x -= .12) { const s = f(x); nez.push([x, (s.y0 + s.y1) / 2, s.l + .002]); }
    for (const x of [.90, .50, -.15, -.52, -.85]) ponton.push([x, .208, p(x).l + .002]);
    forme('filet', deuxCotes(C.tube(nez, .008, { cotes: 6, pas: 2 }).concat(C.tube(ponton, .008, { cotes: 6, pas: 2 }))));
    forme('ecopes', deuxCotes(C.carene(ECOPE_GAUCHE.concat(ECOPE_DROITE))));
  }
  // rétroviseurs : boîtier profilé, glace vers l'arrière, sur une patte fine fixée au flanc du carénage
  forme('retros', deuxCotes(C.carene([{ x: .61, y0: .560, y1: .575, l: .02, n: 2, z: .47 }, { x: .57, y0: .540, y1: .592, l: .072, n: 3, z: .47 }, { x: .53, y0: .538, y1: .594, l: .078, n: 4, z: .47 }], { cotes: 16, pas: 3 })
    .concat(C.tube([[.565, .53, .27], [.565, .55, .40]], .009, { cotes: 6 }))));
  // Rétroviseurs avancés et surélevés sur le carénage avant (décision David 21/11) :
  // entièrement visibles et lisibles dans le champ du cockpit dès 60–70°, alignés optiquement sur OEIL.
  const RETRO = { x: 1.13, y: .700, z: .390, l: .152, h: .062, angle: .295, inclinaison: .1120 };
  // Repère d'une glace (k = −1 à gauche, 1 à droite) : normale vers le pilote et le haut, droite, haut.
  // La glace et son boîtier s'inclinent ensemble ; un plan vertical renverrait les yeux sur le sol.
  function cadreGlace(k, R = RETRO) {
    const a = k * R.angle, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(R.inclinaison), sb = Math.sin(R.inclinaison);
    const n = [-ca * cb, sb, -sa * cb], w = [-sa, 0, ca], u = [ca * sb, cb, sa * sb];
    return { k, c: [R.x, R.y, k * R.z], n, w, u, m: [[-n[0], -n[1], -n[2]], u, w] };
  }
  // Coins des deux glaces dans le monde (haut gauche, haut droit, bas droit, bas gauche, vus du pilote), leur centre,
  // leur normale et leur droite : jeu.js y pose l'image réelle de la scène arrière. dest : le résultat d'un appel
  // précédent, réécrit en place (aucun tableau neuf par image) ; sans lui, un résultat neuf. Les coins dans le repère
  // de la voiture ne dépendent que du gabarit (RETRO, ou celui d'un véhicule importé : mod.glaces) : calculés une fois.
  // garanties : côtés (−1 gauche, 1 droite) que le champ du cockpit garde entiers à l'écran (jeu.js, champCockpit) ;
  // la monoplace garde ses deux glaces, une voiture à conduite à gauche la sienne seulement.
  function glacesDe(R, garanties = [-1, 1]) {
    return [-1, 1].map(k => {
      // Face tournée vers le pilote du fond de glace : centre à +2 mm, demi-épaisseur de 1,5 mm.
      const g = cadreGlace(k, R), coin = (dz, dy) => g.c.map((v, i) => v + g.w[i] * dz + g.u[i] * dy + g.n[i] * .0035), l = R.l / 2, h = R.h / 2;
      return { k, coins: [coin(-l, h), coin(l, h), coin(l, -h), coin(-l, -h)], c: g.c, n: g.n, w: g.w, garantie: garanties.includes(k) };
    });
  }
  const GLACES = glacesDe(RETRO);
  function tourne(o, M, v) { o[0] = M[0] * v[0] + M[3] * v[1] + M[6] * v[2]; o[1] = M[1] * v[0] + M[4] * v[1] + M[7] * v[2]; o[2] = M[2] * v[0] + M[5] * v[1] + M[8] * v[2]; return o; }
  function glacesCockpit(ev, dest, mod) {
    const M = attitudeDans(MS, ev), P = ev.p, gabarit = mod && mod.glaces || GLACES;
    const glaces = dest || gabarit.map(G => ({ k: G.k, coins: [trois(), trois(), trois(), trois()], centre: trois(), normale: trois(), droite: trois(), garantie: true }));
    glaces.length = gabarit.length;
    for (let i = 0; i < gabarit.length; i++) {
      const G = gabarit[i], q = glaces[i] || (glaces[i] = { coins: [trois(),trois(),trois(),trois()],
        centre:trois(), normale:trois(), droite:trois() });
      q.reglee = !!G.optique;
      q.k = G.k; q.garantie = G.garantie;
      for (let j = 0; j < 4; j++) monde(q.coins[j], M, G.coins[j], P);
      monde(q.centre, M, G.c, P); tourne(q.normale, M, G.optique || G.n); tourne(q.droite, M, G.w);
    }
    return glaces;
  }
  // boîtier : face arrière autour de la glace (cadre de 8 mm), nez effilé vers l'avant
  { const h = RETRO.h / 2, l = RETRO.l / 2;
    forme('retro-boitier', C.carene([{ x: 0, y0: -h - .011, y1: h + .011, l: l + .017, n: 4.5 }, { x: .02, y0: -h - .013, y1: h + .013, l: l + .02, n: 4 },
      { x: .07, y0: -h, y1: h, l: l - .007, n: 3 }, { x: .118, y0: -.011, y1: .011, l: .03, n: 2 }], { cotes: 24, pas: 3 })); }
  {
    // suspension avant : basculeur supérieur noir, large à la coque et fin à la roue ; triangle inférieur et biellette
    const versZ = [[0, 0, 1], [0, 1, 0], [-1, 0, 0]];
    forme('basculeurs', deuxCotes(C.transformer(C.carene([{ x: 0, y0: .325, y1: .365, l: .075, n: 4 }, { x: .43, y0: .330, y1: .350, l: .028, n: 3 }], { cotes: 12, pas: 2 }), versZ, [1.35, 0, .28])));
    // voi-7 : attaches intérieures posées sur la peau de la quille (x 1,52, y 0,25, z 0,145) et sur le flanc extérieur
    // de la cuve avancée 126 CK (x 1,18, z 0,194, sans traversée intérieure du plancher de cockpit).
    forme('triangles', deuxCotes([].concat(C.tube([[1.52, .25, .145], [1.35, .17, .71]], .011, { cotes: 6 }), C.tube([[1.18, .15, .194], [1.35, .17, .71]], .011, { cotes: 6 }),
      C.tube([[1.47, .29, .22], [1.45, .30, .70]], .008, { cotes: 6 }))));
  }
  // 126 CK — implantation estimée sur RenderBlade 09/29, 02/22 et photographies réelles.
  // Ces proportions visuelles restent adaptées au train roulant p15, pas des cotes constructeur.
  // Lot 4 : plateauAvant/plateauArriere/capotArriere supprimés — le plateau et l'ancien capot à loft ont disparu.
  const ARRIERE_126CK = Object.freeze({ arceauX: .32, arceauY: 1.026, plateauY: .84, sortieHauteX: -1.42,
    sortieHauteY: .575, sortieHauteZ: .215, sortieHauteRayon: .052,
    sortieBasseX: -1.82, sortieBasseY: .16, sortieBasseZ: .36, sortieBasseRayon: .033 });
  {
    const A = ARRIERE_126CK;
    const face = (dest, a, b, c, n) => {
      const v = croix(b.map((x, i) => x - a[i]), c.map((x, i) => x - a[i]));
      dest.push(v.reduce((s, x, i) => s + x * n[i], 0) < 0 ? [a, c, b] : [a, b, c]);
    };
    const quad = (dest, a, b, c, d, n) => { face(dest, a, b, c, n); face(dest, a, c, d, n); };
    const tube = (a, b, r = .012) => C.tube([a, b], r, { cotes: 8, pas: 1, bouts: false });
    const plaque = (points, z0, z1) => {
      const faces = [], p = (i, z) => [points[i][0], points[i][1], z];
      const aire = points.reduce((s, a, i) => { const b = points[(i + 1) % points.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
      if (aire < 0) points = points.slice().reverse();
      for (let i = 1; i < points.length - 1; i++) {
        face(faces, p(0, z0), p(i + 1, z0), p(i, z0), [0, 0, -1]);
        face(faces, p(0, z1), p(i, z1), p(i + 1, z1), [0, 0, 1]);
      }
      for (let i = 0; i < points.length; i++) {
        const j = (i + 1) % points.length, n = [points[j][1] - points[i][1], points[i][0] - points[j][0], 0];
        quad(faces, p(i, z0), p(j, z0), p(j, z1), p(i, z1), n);
      }
      return C.lisser(faces, 55);
    };
    const arceau = C.tube([[A.arceauX, A.plateauY, -.185], [A.arceauX, .975, -.145],
      [A.arceauX, A.arceauY, -.07], [A.arceauX, A.arceauY, .07],
      [A.arceauX, .975, .145], [A.arceauX, A.plateauY, .185]], .017, { cotes: 10, pas: 3 });
    // Les renforts de l'arceau aboutissaient au plateau, supprimé par le capot (lot 4) : ils se posent
    // maintenant sur la peau du capot à x = −.255, avec 2 mm d'assise dans la tôle.
    const renforts = deuxCotes(tube([A.arceauX, 1.016, .105], [-.255, profilCapot(-.255).y1 + .012, .192], .014));
    forme('arceau', arceau);
    forme('arceau-renforts', renforts);
    // Capot moteur (mission, lot 4) : une seule peau lisse qui part derrière l'arceau et plonge jusqu'aux
    // tuyères ; il couvre le plateau plat d'avant mission, supprimé avec ses rivets, ses pieds et son bouchon.
    // Les échappements hauts sortent par deux découpes nettes : une boîte par côté (x −.98..−.71, y .49–.78,
    // |z| .115–.46), du bride (r .077) au dégagement de la peau, assez large pour qu'aucune arête n'atteigne le tube.
    const decoupeTuyere = (peau, k) => creuserCellule(peau,
      [[0, -.98, 1], [0, -.71, -1], [1, .49, 1], [1, .78, -1], [2, k * .115, k], [2, k * .46, -k]]);
    const peauCapot = decoupeTuyere(decoupeTuyere(C.carene(S_MOTEUR, { cotes: 24, pas: 2 }), 1), -1);
    forme('moteur', peauCapot);
    { const [avant, reste] = couperPeau(C.carene(S_MOTEUR_ROBE, { cotes: 32, pas: 3 }), p => .232 - p[0]); // la face avant, noire, borde l'appuie-tête
      const [arriere, dos] = couperPeau(reste, p => p[0] + .297 - 1.82 * (p[1] - .775));
      // À droite de l'appuie-tête, la maquette ne montre qu'un mince bord de coque : la face noire s'arrête derrière le coussin.
      forme('robe-capot-face', avant.filter(f => f.slice(0, 3).some(p => p[2] > -.085)));
      { const bord = [], g2 = C.profil(S_MOTEUR_ROBE)(.24); for (let i = 0; i <= 26; i++) bord.push(C.pointSection(g2, Math.PI * (.98 - i / 26 * .84))); forme('robe-jonc-capot', C.tube(bord, .0065, { cotes: 10, pas: 2 })); } forme('robe-capot-clair', dos); forme('robe-capot-vif', arriere);
      // Deux trappes vitrées par flanc, coins lancés depuis la maquette sur la peau : arrière bas, arrière haut, avant haut, avant bas.
      const gm = C.profil(S_MOTEUR_ROBE), flancCapot = (x, y, e) => { const c = gm(x), m = (c.y0 + c.y1) / 2, h = (c.y1 - c.y0) / 2; return [x, y, e + c.l * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y - m) / h, c.n)), 1 / c.n)]; };
      const vitres = [], cadres = [];
      for (const [a, b, c, d] of [[[-.067, .782], [-.067, .826], [.181, .831], [.143, .781]], [[-.329, .694], [-.227, .767], [.150, .774], [.039, .698]]]) {
        const pt = (u, v, e) => flancCapot(...[0, 1].map(k => (a[k] + (d[k] - a[k]) * u) * (1 - v) + (b[k] + (c[k] - b[k]) * u) * v), e);
        for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) { const [p, q, t, w] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => pt(u / 10, v / 5, .0022)); vitres.push([p, q, t], [p, t, w]); }
        const tour = []; for (let i = 0; i < 6; i++) tour.push(pt(i / 6, 0, .002)); for (let i = 0; i < 3; i++) tour.push(pt(1, i / 3, .002));
        for (let i = 6; i > 0; i--) tour.push(pt(i / 6, 1, .002)); for (let i = 3; i > 0; i--) tour.push(pt(0, i / 3, .002));
        cadres.push(...C.tube(tour, .0024, { cotes: 6, pas: 1, ferme: true }));
      }
      forme('robe-trappes', deuxCotes(C.lisser(vitres, 40))); forme('robe-trappes-cadre', deuxCotes(cadres)); }
    // Liseré du bord arrière : anneau complet de la section de fin, posé sur la peau.
    const bord = [];
    for (let j = 0; j < 16; j++) bord.push(C.pointSection(profilCapot(-1.35), 2 * Math.PI * j / 16));
    forme('capot-bord', C.tube(bord, .004, { cotes: 6, pas: 1, ferme: true }));
    // Admission/turbos sous l'arche et carter longitudinal, visibles entre les deux gros tubes.
    const turb = [], collecteurs = [], brides = [];
    for (const k of [-1, 1]) {
      turb.push(...C.carene([{ x: -.56, y0: .485, y1: .695, l: .115, n: 2, z: k * .215 },
        { x: -.66, y0: .47, y1: .70, l: .13, n: 2, z: k * .215 },
        { x: -.73, y0: .485, y1: .68, l: .112, n: 2, z: k * .215 }], { cotes: 16, pas: 2 }));
      collecteurs.push(...C.tube([[-.40, .43, k * .19], [-.51, .48, k * .31], [-.61, .59, k * .22]], .032, { cotes: 8, pas: 2 }));
      brides.push(...C.tube([[-.734, .58, k * .215], [-.75, .58, k * .215]], .077, { cotes: 16, pas: 1 }));
    }
    forme('turbos', turb);
    forme('collecteurs', collecteurs);
    forme('brides-turbos', brides);
    const bloc = C.carene([{ x: -.51, y0: .22, y1: .47, l: .20, n: 4 },
      { x: -1.06, y0: .18, y1: .465, l: .25, n: 5 }, { x: -1.39, y0: .19, y1: .44, l: .27, n: 5 }], { cotes: 16, pas: 2 });
    forme('bloc-moteur', bloc);
    const carter = [{ x: -1.31, y0: .18, y1: .44, l: .24, n: 3 }, { x: -1.49, y0: .17, y1: .43, l: .22, n: 3 },
      { x: -1.65, y0: .18, y1: .41, l: .17, n: 2.8 }, { x: -1.78, y0: .21, y1: .37, l: .12, n: 2.4 }];
    const boite = C.carene([{ x: -1.15, y0: .19, y1: .40, l: .27, n: 4 },
      { x: -1.34, y0: .18, y1: .44, l: .31, n: 4 }, { x: -1.46, y0: .19, y1: .41, l: .27, n: 3 }], { cotes: 12, pas: 1 });
    const carterTri = C.carene(carter, { cotes: 16, pas: 2 });
    forme('boite-transversale', boite); forme('carter-arriere', carterTri);
    const nervures = [], profilCarter = C.profil(carter);
    for (const x of [-1.40, -1.49, -1.58, -1.67]) {
      const s = profilCarter(x), bord = Array.from({ length: 16 }, (_, i) => C.pointSection(s, i * Math.PI / 8));
      nervures.push(...C.tube(bord, .005, { cotes: 4, pas: 1, ferme: true }));
    }
    for (const z of [-.11, -.055, .055, .11]) nervures.push(...tube([-.72, .468, z], [-1.24, .46, z], .004));
    forme('nervures-boite', nervures);
    const auxiliaires = C.tube([[-.87, .49, 0], [-1.01, .49, 0]], .083, { cotes: 16, pas: 1 });
    auxiliaires.push(...C.tube([[-.82, .48, 0], [-.82, .66, 0]], .025, { cotes: 10, pas: 1, bouts: false }));
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4, y = .49 + .07 * Math.sin(a), z = .07 * Math.cos(a);
      auxiliaires.push(...C.tube([[-1.012, y, z], [-1.022, y, z]], .009, { cotes: 6, pas: 1 }));
    }
    forme('moteur-auxiliaires', auxiliaires);
    const bras = [], cardans = [], freins = [], ressorts = [], amortisseurs = [], moyeuY = ROUES[2].r, hausse = moyeuY - .335;
    for (const [a, b] of [
      [[-1.02, .20, .22], [-1.35, .18 + hausse, .545]], [[-1.72, .20, .12], [-1.35, .18 + hausse, .545]],
      [[-1.12, .40, .23], [-1.35, .43 + hausse, .545]], [[-1.63, .39, .18], [-1.44, .37 + hausse, .545]],
      [[-1.68, .20, .14], [-1.48, .40, .32]], [[-1.48, .40, .32], [-1.35, .43 + hausse, .545]]
    ]) bras.push(...tube(a, b));
    cardans.push(...tube([-1.35, .335, .24], [-1.35, moyeuY, .56], .019));
    const disque = C.carene([{ x: -.011, y0: -.105, y1: .105, l: .105, n: 2 },
      { x: .011, y0: -.105, y1: .105, l: .105, n: 2 }], { cotes: 18, pas: 1 });
    freins.push(...C.transformer(disque, euler(0, -Math.PI / 2, 0), [-1.35, moyeuY, .50]));
    const ressortA = [-1.22, .36, .30], ressortB = [-1.41, .20 + hausse, .50], axe = norme(ressortB.map((v, i) => v - ressortA[i])), cadre = selonAxe(axe);
    const spire = [];
    for (let i = 0; i <= 72; i++) { const t = i / 72, a = t * 14 * Math.PI;
      spire.push(ressortA.map((v, k) => v + t * (ressortB[k] - v) + .025 * (cadre[0][k] * Math.cos(a) + cadre[2][k] * Math.sin(a)))); }
    ressorts.push(...C.tube(spire, .004, { cotes: 4, pas: 1 }));
    amortisseurs.push(...tube(ressortA, ressortB, .015));
    forme('suspension-arriere', deuxCotes(bras)); forme('cardans-arriere', deuxCotes(cardans)); forme('freins-arriere', deuxCotes(freins));
    forme('ressorts-arriere', deuxCotes(ressorts)); forme('amortisseurs-arriere', deuxCotes(amortisseurs));
    // Platines ajourées ; une ouverture réelle, pas une pastille noire.
    const platines = [], cy = .31, cz = .305;
    const contour = [[.405, .31], [.39, .39], [.31, .46], [.245, .39], [.205, .31], [.245, .22], [.31, .19], [.365, .23]];
    const anneau = (i, x, interieur) => { const a = i * Math.PI / 4, q = contour[i % 8];
      return interieur ? [x, cy + .030 * Math.sin(a), cz + .030 * Math.cos(a)] : [x, q[0], q[1]]; };
    // L'anneau est dans le plan y/z : contour exprimé (y,z).
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      for (const sens of [-1, 1]) {
        const x = -1.49 + sens * .007;
        quad(platines, anneau(i, x, false), anneau(j, x, false), anneau(j, x, true), anneau(i, x, true), [sens, 0, 0]);
      }
      for (const interieur of [false, true]) {
        const a = anneau(i, -1.497, interieur), b = anneau(j, -1.497, interieur), c = anneau(j, -1.483, interieur), d = anneau(i, -1.483, interieur);
        const signe = interieur ? -1 : 1, n = [0, signe * ((a[1] + b[1]) / 2 - cy), signe * ((a[2] + b[2]) / 2 - cz)];
        quad(platines, a, b, c, d, n);
      }
    }
    forme('platines-arriere', deuxCotes(C.lisser(platines)));
    const dedans = [], levres = [], sorties = [];
    for (const [nom, points, rayon] of [
      ['hauts', [[-.73, A.sortieHauteY, A.sortieHauteZ], [-1.02, A.sortieHauteY, A.sortieHauteZ], [A.sortieHauteX, A.sortieHauteY, A.sortieHauteZ]], A.sortieHauteRayon],
      ['bas', [[-.62, .25, .31], [-.92, .19, .36], [-1.36, A.sortieBasseY, A.sortieBasseZ], [-1.62, A.sortieBasseY, A.sortieBasseZ], [A.sortieBasseX, A.sortieBasseY, A.sortieBasseZ]], A.sortieBasseRayon]
    ]) {
      const options = { cotes: 16, pas: 2, bouts: false }, interieur = rayon - .004;
      const tubeTri = deuxCotes(C.tube(points, rayon, options));
      forme('echappements-' + nom, tubeTri); sorties.push(...tubeTri);
      const peau = C.tube(points, interieur, options);
      dedans.push(...peau.map(t => [t[0], t[2], t[1], t[3].map(v => -v), t[5].map(v => -v), t[4].map(v => -v)]));
      const fin = points[points.length - 1], precedent = points[points.length - 2], axe = norme(fin.map((v, i) => v - precedent[i])), cadre = selonAxe(axe);
      const cercle = (i, r) => fin.map((v, k) => v + r * (cadre[0][k] * Math.cos(i * Math.PI / 8) + cadre[2][k] * Math.sin(i * Math.PI / 8)));
      for (let i = 0; i < 16; i++) quad(levres, cercle(i, rayon), cercle(i + 1, rayon), cercle(i + 1, interieur), cercle(i, interieur), axe);
    }
    forme('echappements-interieurs', deuxCotes(dedans)); forme('echappements-levres', deuxCotes(C.lisser(levres)));
    // Aileron arrière (mission, lot 3) : bi-plan + petit plan bas à |z| ≤ .700, plaques latérales
    // arrondies |z| .700–.716, liseré d'arête ; deux mâts jumeaux (z ±.055, épaisseur .014) du carter
    // à l'intrados du plan principal — le mât central unique est supprimé.
    // Ailerons des maquettes FerroView (tournoi du 14/12/2026) : pièces livrées à plat, posées ici en mètres.
    const P = B.poste || {}, pieceAile = (nom, gardes, echelle, place) => P[nom].creer({ graine: 3, niveau: 0 }).filter(q => gardes.some(g => q.nom.endsWith('-' + g)))
      .flatMap(q => q.tri.map(t => t.map((v, i) => {
        if (i < 3) return v.map((c, k) => c * echelle[k] + place[k]);
        const n = v.map((c, k) => c / echelle[k]), l = Math.hypot(...n); return n.map(c => c / l);
      })));
    // Arête haute d'une plaque : les points de son enveloppe, de l'avant vers l'arrière, pour y poser le liseré.
    const areteHaute = (tris, z) => {
      const pts = tris.flatMap(t => t.slice(0, 3)).map(q => [q[0], q[1]]).sort((a, b) => b[0] - a[0] || a[1] - b[1]), haut = [];
      for (const q of pts) { while (haut.length > 1) { const [a, b] = haut.slice(-2); if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) >= 0) haut.pop(); else break; } haut.push(q); }
      return haut.map(q => [q[0], q[1], z]);
    };
    const ailerons = !!(P['aileron-avant-a'] && P['derive-avant-a'] && P['aileron-arriere-a']);
    const mat = deuxCotes(plaque(ailerons ? [[-1.72, .29], [-1.61, .33], [-1.87, .985], [-1.99, .985], [-1.85, .34]] : [[-1.72, .29], [-1.61, .33], [-1.81, .89], [-1.93, .89], [-1.85, .34]], .048, .062));
    forme('mat-aileron', mat);
    const profilAile = (x, y, corde, pente, epaisseur) => {
      const p = []; for (let j = 0; j <= 12; j++) { const t = j / 12; p.push([x - corde * t, y + pente * t + epaisseur * Math.sin(Math.PI * t) ** .65]); }
      for (let j = 11; j >= 1; j--) { const t = j / 12; p.push([x - corde * t, y + pente * t - epaisseur * .45 * Math.sin(Math.PI * t) ** .65]); }
      return p;
    };
    // Aile avant bi-plan sans mâts (mission, lot 2) : deux demi-plans du flanc du nez au bord d'attaque
    // (x 2,27, z intérieur moins 1 cm) jusqu'à |z| = .955, entrant dans les flancs ; flap au-dessus du
    // plan principal, fente de 16,5 mm ; cordes élargies d'après la maquette 01 (14/12/2026) ; dérives basses devant / hautes derrière en |z| .955–.972, coins adoucis ;
    // liseré d'arête haute en tube r .005.
    const zAile = C.profil(S_GOUTTE)(2.27).l - .01;
    // Cotes relevées sur la maquette 01 : demi-envergure .74 (les dérives tombent au droit du flanc intérieur des pneus).
    const aileAvant = ailerons ? pieceAile('aileron-avant-a', ['plan-principal', 'volet'], [1, 1, .74 / .95], [1.985, .085, 0]) : deuxCotes(plaque(profilAile(2.27, .070, .33, .016, .016), zAile, .955))
      .concat(deuxCotes(plaque(profilAile(1.975, .106, .185, .042, .012), zAile, .955)));
    const arrondi = (contour, r, seg) => contour.map((p, i) => {
      const a = contour[(i + contour.length - 1) % contour.length], b = contour[(i + 1) % contour.length], pts = [];
      const la = Math.hypot(a[0] - p[0], a[1] - p[1]) || 1, lb = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
      const t1 = [p[0] + (a[0] - p[0]) / la * r, p[1] + (a[1] - p[1]) / la * r];
      const t2 = [p[0] + (b[0] - p[0]) / lb * r, p[1] + (b[1] - p[1]) / lb * r];
      for (let j = 1; j <= seg; j++) { const t = j / (seg + 1), w = (1 - t) * (1 - t), q = 2 * (1 - t) * t, e = t * t;
        pts.push([w * t1[0] + q * p[0] + e * t2[0], w * t1[1] + q * p[1] + e * t2[1]]); }
      return [t1, ...pts, t2];
    }).flat();
    const derivesAvant = ailerons ? deuxCotes(pieceAile('derive-avant-a', ['ivoire'], [1, .9, 1], [1.98, .064, .746])) : deuxCotes(plaque(arrondi([[2.30, .040], [2.30, .110], [1.845, .318], [1.790, .330], [1.780, .300], [1.780, .040]], .012, 3), .955, .972));
    forme('aileron-avant', aileAvant); forme('derives-avant', derivesAvant);
    forme('aileron-avant-simple', aileAvant.concat(derivesAvant));
    // Liseré d'arête haute, chemin deniché (B→C en 5 points, C→D en 2) : le lissage du tube sur trois
    // seuls points ferait déborder le liseré de 7 mm au-dessus du coin arrière des dérives.
    const bordHaut = [];
    for (let k = 0; k <= 4; k++) bordHaut.push([2.30 - .455 * k / 4, .110 + .208 * k / 4, .972]);
    for (let k = 1; k <= 2; k++) bordHaut.push([1.845 - .055 * k / 2, .318 + .012 * k / 2, .972]);
    const liseresAvant = deuxCotes(C.tube(ailerons ? areteHaute(derivesAvant, .752) : bordHaut, ailerons ? .003 : .005, { cotes: 6, pas: ailerons ? 1 : 2 }));
    forme('derives-liseres', liseresAvant);
    // Plans à cotes finales (lot 3) : plan principal, volet et petit plan bas, tous trois à |z| ≤ .700.
    // La mission ne donne pas de largeur au volet : il partage celle du plan principal pour rejoindre
    // les plaques (interprétation consignée au RAPPORT).
    // Plaques de 55 cm de haut : sur la maquette, l'aileron dépasse les pneus arrière de la moitié de sa hauteur.
    const ECHELLE_ARRIERE = [1, 1.28, 1.1], PLACE_ARRIERE = [-2.045, .625, 0];
    const ailes = ailerons ? pieceAile('aileron-arriere-a', ['blanc'], ECHELLE_ARRIERE, PLACE_ARRIERE) : plaque(profilAile(-1.720, .850, .34, .060, .028), -.700, .700)
      .concat(plaque(profilAile(-2.045, .945, .19, .085, .014), -.700, .700))
      .concat(plaque(profilAile(-1.800, .585, .22, .045, .014), -.700, .700));
    forme('aileron-arriere', ailes);
    // Plaques latérales presque rectangulaires : x −2,270 → −1,665, y .560 → 1,045, coins à rayon .03
    // en 4 segments (helper arrondi du lot 2). Remplacent les anciennes dérives en flèche.
    // Le coin bas avant est coupé : les roues agrandies (rayon .41) y entraient.
    const derives = ailerons ? pieceAile('aileron-arriere-a', ['rouge', 'filet'], ECHELLE_ARRIERE, PLACE_ARRIERE) : deuxCotes(plaque(arrondi([[-2.270, .560], [-2.270, 1.045], [-1.665, 1.045], [-1.665, .800], [-1.800, .560]], .03, 4), .700, .716));
    forme('derives-arriere', derives);
    // Aileron de la robe d'exposition, relevé sur les maquettes 01 et 04 : plus avancé, plus bas et plus étroit que celui de
    // course, deux volets clairs, une lèvre rouge au bord d'attaque, un ventre sombre, des dérives longues et deux mâts noirs.
    {
      const bandeZ = (ligne, l, de = -l, pas = 8, hauteur = z => 0) => {
        const f = [], point = ([x, y], z) => [x, y + hauteur(z), z];
        for (let i = 0; i < ligne.length - 1; i++) for (let k = 0; k < pas; k++) {
          const a = ligne[i], b = ligne[i + 1], z0 = de + (l - de) * k / pas, z1 = de + (l - de) * (k + 1) / pas;
          const A = point(a, z0), B1 = point(b, z0), C1 = point(b, z1), D1 = point(a, z1);
          f.push([A, C1, D1], [A, B1, C1]);
        }
        return C.lisser(f, 40);
      };
      const L_AILE = .512, levre = [], centre = [-1.520, .900];
      for (let i = 0; i <= 10; i++) { const t = -Math.PI * .56 + Math.PI * 1.08 * i / 10; levre.push([centre[0] + .024 * Math.cos(t), centre[1] + .0215 * Math.sin(t)]); }
      const bas = levre[0], haut = levre[10];
      forme('robe-aile-claire', bandeZ([haut, [-1.60, .930], [-1.70, .943], [-1.815, .961]], L_AILE)
        .concat(bandeZ([[-1.838, .974], [-1.90, .990], [-1.98, 1.018], [-2.05, 1.050], [-2.105, 1.084]], L_AILE)));
      forme('robe-aile-vive', bandeZ(levre, L_AILE).concat(deuxCotes(C.lisser(plaque(arrondi([[-2.14, .52], [-2.14, 1.088], [-1.478, 1.062], [-1.478, .62], [-1.60, .52]], .030), L_AILE - .004, L_AILE + .014).map(t => t.slice(0, 3)), 40))));
      forme('robe-aile-sombre', bandeZ([[-1.815, .961], [-1.79, .900], [-1.74, .850], [-1.66, .834], [-1.58, .848], bas], L_AILE)
        .concat(bandeZ([[-2.105, 1.084], [-2.05, 1.036], [-1.98, 1.004], [-1.90, .976], [-1.838, .974]], L_AILE),
          deuxCotes(plaque([[-1.50, .30], [-1.33, .34], [-1.54, .862], [-1.73, .862]], .047, .063))));
      // Aileron avant : deux lames droites à 45° qui entrent dans le nez, dérives en voile entre la pointe et les roues.
      // Comme sur la maquette, une fente sombre les sépare et la moitié droite, vue de plus loin, va jusqu'au bord de l'image.
      const lame = [[2.094, .121], [2.0945, .126], [2.092, .130], [2.084, .136], [2.059, .151], [2.019, .181], [2.007, .186], [1.997, .183], [1.990, .172]], dessousLame = [[1.990, .172], [2.030, .140], [2.078, .108], [2.086, .1084], [2.091, .112], [2.094, .121]];
      const volet = [[2.028, .196], [2.0284, .199], [2.027, .202], [2.018, .209], [1.994, .222], [1.959, .249], [1.944, .255], [1.936, .253], [1.930, .246]], dessousVolet = [[1.930, .246], [1.972, .210], [2.010, .187], [2.019, .1865], [2.024, .189], [2.028, .196]];
      // Chaque profil reçoit deux facettes supplémentaires sur son galbe.
      // Six intervalles en largeur suffisent pour la flèche de 14 mm. La gorge
      // et les deux peaux suivent la même courbe jusqu'aux dérives.
      const BORD_D = .835, fleche = z => .021 - .014 * (z / BORD_D) ** 2;
      const poserLame = (ligne, dedans) => bandeZ(ligne, .760, dedans, 6, fleche)
        .concat(C.miroir(bandeZ(ligne, BORD_D, dedans, 6, fleche)));
      forme('robe-avant-lames', poserLame(lame, .080).concat(poserLame(volet, .110)));
      forme('robe-avant-fente', poserLame([[1.990, .172], [1.979, .188], [1.972, .205]], .100).concat(poserLame(dessousLame, .080), poserLame(dessousVolet, .110)));
      // Déflecteur noir entre la roue et la coque.
      forme('robe-deflecteur', deuxCotes(plaque([[.95, .125], [1.47, .125], [1.47, .400], [1.42, .436], [1.35, .452], [.95, .446]], .302, .310)));
      const voile = (z0, z1) => plaque([[1.606, .075], [2.098, .073], [2.088, .168], [2.030, .186], [1.961, .212], [1.905, .238], [1.849, .266], [1.775, .303], [1.712, .326], [1.696, .320]], z0, z1);
      forme('robe-avant-derives', voile(.757, .769).concat(C.miroir(voile(BORD_D - .003, BORD_D + .009))));
    }
    // Liseré d'arête en inox poli fin (r .004) sur les plaques : bord avant, arête haute, bord arrière ;
    // chemin deniché suivant les coins arrondis (le lissage du tube ne doit pas déborder — lot 2).
    const levresAiles = [];
    for (let k = 0; k <= 3; k++) levresAiles.push([-1.665, .815 + .200 * k / 3, .716]);
    for (let k = 1; k <= 3; k++) { const a = Math.PI / 2 * k / 3; levresAiles.push([-1.695 + .03 * Math.cos(a), 1.015 + .03 * Math.sin(a), .716]); }
    for (let k = 1; k <= 5; k++) levresAiles.push([-1.695 - .545 * k / 5, 1.045, .716]);
    for (let k = 1; k <= 3; k++) { const a = Math.PI / 2 + Math.PI / 2 * k / 3; levresAiles.push([-2.240 + .03 * Math.cos(a), 1.015 + .03 * Math.sin(a), .716]); }
    for (let k = 1; k <= 3; k++) levresAiles.push([-2.270, 1.015 - .235 * k / 3, .716]);
    forme('ailerons-levres', deuxCotes(C.tube(ailerons ? areteHaute(pieceAile('aileron-arriere-a', ['rouge'], ECHELLE_ARRIERE, PLACE_ARRIERE), .5764) : levresAiles, ailerons ? .0025 : .004, { cotes: 6, pas: ailerons ? 1 : 2 })));
    // Fond plat carbone + jupes latérales sous les pontons et diffuseur arrière à 4 dérives verticales.
    // Il se resserre entre les roues arrière : pleine largeur, il entrait dans les pneus agrandis.
    const fondPlat = plaque([[-.96, .092], [.98, .092], [.98, .106], [-.96, .106]], -.735, .735)
      .concat(plaque([[-1.15, .092], [-.96, .092], [-.96, .106], [-1.15, .106]], -.42, .42))
      .concat(deuxCotes(plaque([[-.96, .082], [.96, .082], [.96, .112], [-.96, .112]], .725, .740)));
    forme('fond-plat', fondPlat);
    // Robe : l'essieu arrière avancé met ses pneus là où le plancher s'évasait. Il se resserre devant eux et file entre leurs flancs.
    // Décaler ensemble les deux parois de chaque jupe arrière, de .740 à .656 m.
    // Les écrêter à la même cote écrasait leur tranche de 15 mm et annulait huit triangles.
    const plancherCourt = fondPlat.map(t => t.slice(0, 3).map(([x, y, z]) => {
      const retrait = x < -.50 && Math.abs(z) > .42 ? .740 - .656 : 0;
      return [x, y, z - Math.sign(z) * retrait];
    }));
    forme('robe-fond-plat', C.lisser(plancherCourt, 55));
    const diffuseur = plaque([[-1.82, .195], [-1.14, .102], [-1.14, .122], [-1.82, .218]], -.42, .42);
    for (const z of [-.405, -.22, -.07, .07, .22, .405]) {
      diffuseur.push(...plaque([[-1.82, .102], [-1.20, .102], [-1.20, .130], [-1.82, .215]], z - .007, z + .007));
    }
    forme('diffuseur', diffuseur);
    // Feu stop centré sur le carter, lentille en saillie vers la voiture qui suit.
    forme('feu-stop-boitier', plaque([[-1.853, .252], [-1.765, .252], [-1.765, .390], [-1.853, .390]], -.112, .112));
    // Quinze cabochons convexes partagent une commande de frein et un seul objet.
    // Les interstices laissent voir le fond noir du boîtier, même au freinage.
    const cabochons = [];
    for (let j = -2; j <= 2; j++) for (let k = -1; k <= 1; k++) {
      const y = .321 + k * .036, z = j * .038;
      const anneau = (x, r, i) => [x, y + r * Math.cos(i * Math.PI / 4), z + r * Math.sin(i * Math.PI / 4)];
      const pied = i => anneau(-1.852, .017, i), bord = i => anneau(-1.860, .015, i);
      for (let i = 0; i < 8; i++) {
        const a = (i + .5) * Math.PI / 4;
        quad(cabochons, pied(i), pied(i + 1), bord(i + 1), bord(i), [-.25, Math.cos(a), Math.sin(a)]);
        face(cabochons, bord(i), bord(i + 1), [-1.864, y, z], [-1, 0, 0]);
      }
    }
    forme('feu-stop-lentille', C.lisser(cabochons, 48));
    // Détails propres à la caisse courte, dans son repère final. La face usinée
    // du bloc est à x = -1,39 m. Les goujons se vissent dans sa lèvre extérieure.
    const montures = [], fixations = [];
    const goujon = (x, y, z, r) => {
      fixations.push(...C.tube([[x + .002, y, z], [x - .002, y, z]], r * 1.34, { cotes: 10, pas: 1 }));
      fixations.push(...C.tube([[x - .002, y, z], [x - .008, y, z]], r, { cotes: 6, pas: 1 }));
    };
    for (const signe of [-1, 1]) {
      // Nervures du carter et attaches de la boîte, visibles entre les mâts et les roues.
      for (let j = 0; j < 5; j++) {
        const y = .247 + .038 * j;
        montures.push(...tube([-1.392, y, signe * .122], [-1.392, y, signe * .230], .0046));
      }
      for (const y of [.235, .323, .410]) goujon(-1.391, y, signe * .236, .0095);
      for (const y of [.265, .377]) goujon(-1.523, y, signe * .102, .0045);
      // Brides du pied et du raccord supérieur des deux mâts d'aileron.
      for (const [x, y] of [[-1.534, .396], [-1.707, .810]]) {
        const z = .055 * signe;
        montures.push(...plaque([[x - .007, y - .021], [x + .053, y - .021],
          [x + .053, y + .021], [x - .022, y + .021]], z - .023, z + .023));
        goujon(x - .015, y, z, .009);
      }
    }
    forme('robe-brides', montures);
    forme('robe-goujons', fixations);
    // Étriers de freins sport (fixes sur chaque porte-moyeu, visibles derrière les rayons de jante).
    const etriers = [];
    for (const w of ROUES) {
      const k = Math.sign(w.z), zi = w.z - k * (w.l / 2 - .072);
      const bx = w.avant ? w.x - .11 : w.x + .12;
      etriers.push(...plaque([[bx - .042, w.r - .055], [bx + .042, w.r - .055], [bx + .048, w.r + .055], [bx - .048, w.r + .055]], zi - .022, zi + .022));
    }
    forme('etriers-freins', etriers);
    // Trains des maquettes (src/poste/train.js) : triangles ovales noirs, porte-moyeux, disques ventilés, soufflets.
    // Les noms des pièces restent ceux d'avant : le train prend leur place, une pièce par matière et par essieu.
    if (B.poste && B.poste.train) {
      const av = B.poste.train.creer({ essieu: 'av', niveau: 0 }), ar = B.poste.train.creer({ essieu: 'ar', niveau: 0 });
      const prendre = (liste, f) => liste.filter(f).flatMap(p => p.tri), etrier = p => /-etrier$/.test(p.nom);
      // Le museau est plus étroit que la caisse de référence de la pièce : les attaches rentrent de 20 à 10 cm de l'axe.
      const K = (.64 - .10) / (.64 - .20), rentrer = tri => tri.map(t => t.map((v, i) => i > 2 || Math.abs(v[2]) >= .64 ? v
        : [v[0], v[1], Math.sign(v[2]) * (.64 - (.64 - Math.abs(v[2])) * K)]));
      forme('basculeurs', rentrer(prendre(av, p => p.mat === 7)));
      forme('triangles', rentrer(prendre(av, p => p.mat !== 7 && !etrier(p))));
      forme('etriers-freins', prendre([...av, ...ar], etrier));
      forme('suspension-arriere', prendre(ar, p => p.mat === 7 && !/soufflets$/.test(p.nom)));
      forme('cardans-arriere', prendre(ar, p => /-soufflets$|-demi-arbre$/.test(p.nom)));
      forme('freins-arriere', prendre(ar, p => p.mat !== 7 && !etrier(p) && !/-demi-arbre$/.test(p.nom)));
    }
    // Lots lointains par famille (mission, lot 5) : le lot métallique conserve arceau, renforts, mécanique
    // et échappements ; ailes et mât partent en carbone verni, plaques en rouge de livrée — les matières
    // de la variante fusee lues de près. Le capot (moteur) est posé à part. Rien n'ajoute d'instance
    // selon le nombre de petits boulons ou de spires : trois lots, pas un par pièce.
    forme('arriere-metal-simple', arceau.concat(renforts, bloc, boite, carterTri, sorties));
    forme('arriere-ailes-simple', ailes.concat(mat));
    forme('arriere-plaques-simple', derives);
  }
  // Version lointaine : mêmes sections, un seul lot. Les douze côtés des pontons préservent les lèvres des ouïes.
  // La bascule de détail ne rétablit pas l'ancienne flèche pleine entre les roues avant.
  forme('loin-caisse', ouvrirPontons(creuserCellule(C.carene(S_FLECHE, { cotes: 8, pas: 1 })
    .concat(C.carene(S_PONTONS, { cotes: 12, pas: 1 })))));
  forme('loin-dessus', creuserCellule(C.carene(S_GOUTTE,
    { cotes: 16, pas: 1, ouverture: OUVERTURE, interieur: true })));
  Object.defineProperty(FORMES, 'loin-dessus-pilote', { value: FORMES['loin-dessus'] });
  forme('loin-quille', creuserQuille(C.carene(S_QUILLE, { cotes: 8, pas: 1 })));
  // Pli du nez en coordonnées de la caisse. La cloison à x=.98 et le train roulant gardent leur pose.
  // Les petites variations de hauteur reproduisent un pli dans la peau, et le côté heurté soulève un bout d'aile.
  const PROFILS_NEZ = [[.38,0],[.82,0],[.62,-1],[.62,1]];
  function plierNez(p,n,force,cote,point=[]) {
    const u=Math.max(0,Math.min(1.25,(p[0]-.98)/1.20)), du=u>0&&u<1.25?1/1.20:0;
    const pli=Math.max(0,1-Math.abs(u-.49)/.27), dpli=pli>0?(u<.49?1:-1)/.27:0;
    const u2=u*u, recule=.57*force;
    const y=p[1]+force*(.11*pli*pli-.10*u2+cote*.12*p[2]*u),z=p[2]+cote*.29*force*u2;
    point[0]=p[0]-recule*u2;point[1]=y;point[2]=z;
    if(!n)return point;
    // Inverse transposée du jacobien local : pas de facette de lumière à la jonction du morceau intact.
    const xx=1-2*recule*u*du, yx=force*(.22*pli*dpli-.20*u+cote*.12*p[2])*du;
    const zx=cote*.58*force*u*du, yz=cote*.12*force*u, nz=n[2]-yz*n[1];
    return [point,[(n[0]-yx*n[1]-zx*nz)/xx,n[1],nz]];
  }
  const PIECES_NEZ = new Map();
  for(const nom of ['quille','fleche','filet','aileron-avant','derives-avant','derives-liseres','aileron-avant-simple','loin-caisse','loin-quille']){
    const origine=FORMES[nom];
    const variantes=PROFILS_NEZ.map(([force,cote],k)=>{
      const triangles=origine.tri.map(tri=>{
        const pts=[],normales=[];
        for(let i=0;i<3;i++){
          const p=tri[i].map((q,j)=>origine.centre[j]+q*origine.taille[j]);
          const n=tri[i+3].map((q,j)=>q/origine.taille[j]);
          const [point,normale]=plierNez(p,n,force,cote);
          pts.push(point);normales.push(normale);
        }
        return pts.concat(normales);
      });
      const f=C.normaliser(triangles), shape=origine.nom+'-plie-'+k;
      globalThis.window?.FRender?.forme?.(shape,f.triangles);
      return {nom:shape,centre:f.centre,taille:f.taille};
    });
    PIECES_NEZ.set(origine.nom,variantes);
  }
  function profilImpact(z) {
    if(!z || !(z.avant>=.12))return 0;
    if(Math.abs(z.pli)>.13 && Math.abs(z.pli)>z.avant*.28)return z.pli<0?3:4;
    return z.avant<.53?1:2;
  }
  function pointSurNez(shape,profil,point) {
    if(profil && PIECES_NEZ.has(shape)){
      const [force,cote]=PROFILS_NEZ[profil-1];
      plierNez(point,null,force,cote,point);
    }
    return point;
  }
  function preparerNez(t,zones) {
    // En vue cockpit, la cuve et sa cloison masquent tout le nez sain (flèche et quille montent à
    // y 0,43, sous le haut de cloison 0,64) ; plié, il déborde de la cuve (z 0,24 contre 0,20) et
    // montre ses tranches rouges derrière la planche. L'habitacle garde donc le nez intact.
    const profil=t.cockpit?0:profilImpact(zones);
    if(profil===t.profilNez)return;
    t.profilNez=profil;
    if(profil && !t.originesNez)t.originesNez=t.o.slice();
    for(const element of t.nez){
      const {i,pc,formes}=element, o=t.objets[i];
      if(!profil){o.shape=pc.shape;o.s=pc.s;continue;}
      let centre;
      if(formes) {
        const f=formes[profil-1];o.shape=f.nom;o.s=f.taille;centre=f.centre;
      } else {
        const [force,cote]=PROFILS_NEZ[profil-1];
        centre=plierNez(pc.o,null,force,cote);
      }
      t.originesNez.set(centre,i*3);
    }
  }
  // Roues : formes partagées, préparées avant le moteur. Aucun cylindre générique du décor n'est alourdi.
  // L'axe local y traverse la jante. Le profil est annulaire : aucune face en éventail ne bouche le moyeu.
  const SEGMENTS_ROUE = Object.freeze([96, 64, 32, 16]);
  const LIMITES_ROUE_PIXELS = Object.freeze([Infinity, 360, 84, 20]);
  const ROUES_FORMES = { av: {}, ar: {} }, JANTES_FORMES = { av: {}, ar: {} };
  const MATIERES_PNEUS = { av: {}, ar: {} };
  function revolutionRoue(profil, segments, lisse = true) {
    const faces = [], n = profil.length;
    const tangente = (a, b) => { const y = b[0] - a[0], r = b[1] - a[1], h = Math.hypot(y, r); return [y / h, r / h]; };
    const directions = profil.map((p, i) => {
      const a = tangente(profil[(i + n - 1) % n], p), b = tangente(p, profil[(i + 1) % n]);
      const h = Math.hypot(a[0] + b[0], a[1] + b[1]);
      return [(a[0] + b[0]) / h, (a[1] + b[1]) / h];
    });
    const point = (p, j) => { const a = 2 * Math.PI * (j % segments) / segments; return [p[1] * Math.cos(a), p[0], p[1] * Math.sin(a)]; };
    const normale = (t, j) => { const a = 2 * Math.PI * (j % segments) / segments; return [t[0] * Math.cos(a), -t[1], t[0] * Math.sin(a)]; };
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, t = tangente(profil[i], profil[k]), A = lisse ? directions[i] : t, D = lisse ? directions[k] : t;
      for (let j = 0; j < segments; j++) {
        const a = point(profil[i], j), b = point(profil[k], j), c = point(profil[k], j + 1), d = point(profil[i], j + 1);
        const na = normale(A, j), nb = normale(D, j), nc = normale(D, j + 1), nd = normale(A, j + 1);
        faces.push([a, b, c, na, nb, nc], [a, c, d, na, nc, nd]);
      }
    }
    return faces;
  }
  // Pavé courbe, avec ses quatre parois et son sommet à la vraie hauteur du pneu. Les fonds des rainures font
  // partie du profil de base ; pas de boîtes noires superposées ni de géométrie sous la surface qui scintille.
  function pavePneu(faces, r, profondeur, y0, y1, a0, a1, biais, pas) {
    const point = (a, y, rayon) => [rayon * Math.cos(a), y, rayon * Math.sin(a)];
    const normal = a => [Math.cos(a), 0, Math.sin(a)];
    const triangle = (a, b, c, dehors, na, nb, nc) => {
      const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]);
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (n[0] * dehors[0] + n[1] * dehors[1] + n[2] * dehors[2] < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; n = n.map(x => -x); }
      const h = Math.hypot(...n); if (h < 1e-12) return;
      n = n.map(x => x / h); faces.push([a, b, c, na || n, nb || n, nc || n]);
    };
    const quad = (a, b, c, d, dehors) => { triangle(a, b, c, dehors); triangle(a, c, d, dehors); };
    for (let j = 0; j < pas; j++) {
      const t0 = a0 + (a1 - a0) * j / pas, t1 = a0 + (a1 - a0) * (j + 1) / pas;
      const a = point(t0, y0, r), b = point(t0 + biais, y1, r), c = point(t1 + biais, y1, r), d = point(t1, y0, r);
      const na = normal(t0), nb = normal(t0 + biais), nc = normal(t1 + biais), nd = normal(t1);
      triangle(a, b, c, normal((t0 + t1 + biais) / 2), na, nb, nc);
      triangle(a, c, d, normal((t0 + t1) / 2), na, nc, nd);
      quad(point(t0, y0, r - profondeur), a, d, point(t1, y0, r - profondeur), [0, -1, 0]);
      quad(b, point(t0 + biais, y1, r - profondeur), point(t1 + biais, y1, r - profondeur), c, [0, 1, 0]);
    }
    for (const [a, signe] of [[a0, -1], [a1, 1]]) quad(point(a, y0, r), point(a, y0, r - profondeur),
      point(a + biais, y1, r - profondeur), point(a + biais, y1, r), [-signe * Math.sin(a), 0, signe * Math.cos(a)]);
  }
  function pneu(r, w, segments, type) {
    const h = w / 2, b = h - .049, detail = segments >= 64, sculpte = detail && type !== 'slicks';
    const profondeur = sculpte ? type === 'neige' ? .009 : type === 'pluie' ? .007 : .004 : 0;
    // La peau lisse est découpée finement dans sa largeur pour porter des traces courbes. Les subdivisions
    // restent sur le même cylindre : aucune bosse, aucune surépaisseur, aucun pavé ajouté au slick neuf.
    const bande = [-1, -.78, -.43, -.16, .11, .39, .67, 1].map(f => [f * b, r - profondeur]);
    // Flanc des maquettes : ventre à la cote, trois nervures circulaires, bourrelet rentré contre la jante. Le relief d'origine,
    // deux à quatre millimètres, ne se lisait pas (David, 14/12/2026 : « les pneus aussi, on n'a pas le flanc ») : le bourrelet
    // rentre de trois centimètres, les nervures se creusent jusqu'à trois millimètres et l'épaule s'arrondit sur 74 mm.
    const q0 = JANTE_R + .009, dq = r - .074 - q0;
    const flanc = [[h - .030, q0], [h - .027, q0 + .006], [h - .028, q0 + .009], [h - .013, q0 + dq * .38], [h - .0145, q0 + dq * .44],
      [h - .004, q0 + dq * .56], [h, q0 + dq * .70], [h - .003, q0 + dq * .78], [h - .001, q0 + dq * .87]];
    const profil = segments >= 64 ? [...flanc.map(([y, q]) => [-y, q]), [-h + .006, r - .074], [-h + .012, r - .046], [-h + .024, r - .020],
      [-h + .037, r - .005], [-b - .006, r], ...bande, [b + .006, r],
      [h - .037, r - .005], [h - .024, r - .020], [h - .012, r - .046], [h - .006, r - .074], ...flanc.slice().reverse(),
      [h - .036, JANTE_R + .005], [-h + .036, JANTE_R + .005]]
      : [[-h, JANTE_R + .009], [-h, r - .060], [-h + .013, r - .026], [-b, r], [b, r], [h - .013, r - .026],
        [h, r - .060], [h, JANTE_R + .009], [h - .009, JANTE_R + .005], [-h + .009, JANTE_R + .005]];
    const faces = revolutionRoue(profil, segments);
    if (!sculpte) return faces;
    const lignes = type === 'neige' ? 5 : type === 'pluie' ? 4 : 3;
    const repetitions = type === 'neige' ? 20 : type === 'pluie' ? 24 : 16, periode = 2 * Math.PI / repetitions;
    const canal = type === 'neige' ? .012 : type === 'pluie' ? .009 : .005, coupure = (type === 'neige' ? .018 : type === 'pluie' ? .012 : .006) / r;
    const largeur = 2 * b / lignes, lamelles = type === 'neige' && segments >= 96 ? 2 : 1;
    for (let ligne = 0; ligne < lignes; ligne++) {
      const y0 = -b + ligne * largeur + canal / 2, y1 = y0 + largeur - canal;
      const biais = (ligne < lignes / 2 ? 1 : -1) * periode * (type === 'inter' ? .36 : .2);
      for (let k = 0; k < repetitions; k++) for (let s = 0; s < lamelles; s++) {
        const debut = (k + (ligne % 2) * .22) * periode + coupure / 2, fin = debut + periode - coupure;
        const a0 = debut + (fin - debut) * s / lamelles + (s ? .0015 / r : 0);
        const a1 = debut + (fin - debut) * (s + 1) / lamelles;
        pavePneu(faces, r, profondeur, y0, y1, a0, a1, biais, Math.max(2, Math.ceil(segments / repetitions / lamelles)));
      }
    }
    return faces;
  }
  for (const [essieu, roue] of [['av', ROUES[0]], ['ar', ROUES[2]]]) {
    const { r, l: w } = roue, h = w / 2, f = JANTES_FORMES[essieu];
    // Un seul calcul pour les quatre montes. Le lettrage moulé fait partie de
    // la gomme qui tourne, y compris après usure. Les roues lointaines le perdent.
    const reliefs = SEGMENTS_ROUE.map(segments => segments >= 64 && B.pneusLettrage
      ? [-1, 1].flatMap(cote => B.pneusLettrage.creer({ rayon: r, largeur: w, cote, segments, jante: JANTE_R })) : []);
    const lointains = SEGMENTS_ROUE.map((segments, niveau) => niveau >= 2 ? forme('pneu-' + essieu + '-' + niveau, pneu(r, w, segments, 'slicks')) : null);
    for (const type of ['slicks', 'inter', 'pluie', 'neige']) ROUES_FORMES[essieu][type] = SEGMENTS_ROUE.map((segments, niveau) => lointains[niveau] ||
      forme('pneu-' + essieu + (type === 'slicks' && niveau === 0 ? '' : '-' + type + '-' + niveau), pneu(r, w, segments, type).concat(reliefs[niveau])));
    // Roue des maquettes (src/poste/roue.js) ; sans elle, la jante d'origine reste entière.
    const modele = B.poste && B.poste.roue, ancienne = modele ? () => null : forme;
    f.fut = SEGMENTS_ROUE.map((segments, n) => ancienne('jante-' + essieu + '-' + n, revolutionRoue([
      [-h - .005, .155], [-h - .004, .174], [-h + .006, .174], [-h + .013, .158],
      [h - .013, .158], [h - .006, .174], [h + .004, .174], [h + .005, .155]].map(([y, q]) => [y, q * JANTE_K]), segments)));
    f.rayons = SEGMENTS_ROUE.map((segments, n) => {
      const tris = [];
      for (const cote of [-1, 1]) for (let j = 0; j < 6; j++) {
        const a = 2 * Math.PI * j / 6, ca = Math.cos(a), sa = Math.sin(a);
        // Six branches moulées équilibrées : profil ovale et raccords galbés, sans lattes plates claires.
        const sections = [[.031, .012, .038, 0], [.052, .018, .034, .002], [.088, .014, .026, .004],
          [.125, .010, .020, .002], [.160, .014, .016, 0]].map(([x, l, creux, z]) =>
          ({ x: x * JANTE_K, y0: cote * (h - creux) - .008, y1: cote * (h - creux) + .008, l, n: 2, z }));
        tris.push(...C.transformer(C.carene(sections, { cotes: n < 2 ? 8 : 6, pas: n < 2 ? 2 : 1 }), [[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]]));
      }
      return ancienne('rayons-' + essieu + '-' + n, tris);
    });
    // Axe aminci dans l'ombre, écrous arrondis aux extrémités. Le cylindre argenté qui traversait toute
    // la largeur donnait une barre blanche dans le creux de la roue, particulièrement depuis le cockpit.
    f.moyeu = SEGMENTS_ROUE.map((segments, n) => ancienne('moyeu-roue-' + essieu + '-' + n, revolutionRoue([
      [-h - .010, .012], [-h - .010, .025], [-h - .006, .034], [-h + .007, .038], [-h + .025, .035],
      [-h + .037, .023], [h - .037, .023], [h - .025, .035], [h - .007, .038], [h + .006, .034],
      [h + .010, .025], [h + .010, .012]], [32, 24, 16, 12][n])));
    // Jante profonde, six branches galbées, lèvre usinée, écrou central.
    const niveaux = modele && [0, 1, 2].map(niveau => modele.creer({ essieu, niveau, largeur: w }));
    if (niveaux) for (const [nom, choix] of [['fut', /-jante$/], ['rayons', /-branche-|-moyeu$/], ['moyeu', /-levres$|-ecrou-/]])
      f[nom] = [0, 1, 2, 2].map((niveau, n) => forme({ fut: 'jante-', rayons: 'rayons-', moyeu: 'moyeu-roue-' }[nom] + essieu + '-' + n,
        niveaux[niveau].filter(p => choix.test(p.nom)).flatMap(p => p.tri)));
    f.bague = SEGMENTS_ROUE.map((segments, n) => {
      const tris = [];
      for (const cote of [-1, 1]) {
        const y = cote * (h + .001), q = r - .073;
        tris.push(...revolutionRoue([[y - .0003, q - .004], [y - .0003, q], [y + .0003, q], [y + .0003, q - .004]], segments, false));
      }
      return forme('bague-pneu-' + essieu + '-' + n, tris);
    });
  }
  forme('valve-roue', C.carene([
    { x: -.007, y0: -.0025, y1: .0025, l: .0025, n: 2 },
    { x: -.004, y0: -.0045, y1: .0045, l: .0045, n: 2 },
    { x: .004, y0: -.0045, y1: .0045, l: .0045, n: 2 },
    { x: .007, y0: -.0025, y1: .0025, l: .0025, n: 2 }
  ], { cotes: 8, pas: 2 }));
  // 12D : les surfaces usées sont une partition des triangles d'origine. Ni décalque flottant, ni
  // seconde peau coplanaire : coordonnées, normales et diamètre restent strictement les mêmes.
  // Les quatre pièces gardent le même repère normalisé que le pneu entier, même si leur boîte est plus petite.
  function surfacePneu(nom, tri, reference) {
    const f = { nom: 'bitume-' + nom, centre: reference.centre, taille: reference.taille, triangles: tri.length, tri };
    const R = globalThis.window && globalThis.window.FRender;
    if (R && R.forme) R.forme(f.nom, tri);
    FORMES[nom] = f; return f;
  }
  for (const [essieu, w] of [['av', ROUES[0]], ['ar', ROUES[2]]]) {
    const b = w.l / 2 - .049;
    for (const type of ['slicks', 'inter', 'pluie', 'neige']) {
      const parties = [[], [], [], [], []], profondeur = type === 'neige' ? .009 : type === 'pluie' ? .007 : type === 'inter' ? .004 : 0;
      for (let niveau = 0; niveau < 2; niveau++) {
        const reference = ROUES_FORMES[essieu][type][niveau], groupes = [[], [], [], [], []];
        for (const tri of reference.tri) {
          const a = tri[0], c = tri[1], d = tri[2], x = (a[0] + c[0] + d[0]) / 3,
            y = (a[1] + c[1] + d[1]) * reference.taille[1] / 3, z = (a[2] + c[2] + d[2]) / 3;
          // Seulement la bande qui touche le sol ; les flancs et les parois des sculptures restent d'un bloc.
          const dessus = Math.abs(y) <= b + 1e-9 && tri.slice(0, 3).every(p =>
            Math.abs(Math.hypot(p[0] * reference.taille[0], p[2] * reference.taille[2]) - w.r) < 1e-8);
          const fond = profondeur > 0 && Math.abs(y) <= b + 1e-9 && tri.slice(0, 3).every(p =>
            Math.abs(Math.hypot(p[0] * reference.taille[0], p[2] * reference.taille[2]) - (w.r - profondeur)) < 1e-8);
          let groupe = 0;
          if (fond) groupe = 4;
          else if (dessus) {
            // Champ continu autour du pneu, gauchi dans la largeur : pas de damier secteur × voie ni de
            // répétition en miroir. Calculé une fois au chargement, il reste fixe dans le caoutchouc qui tourne.
            const angle = Math.atan2(z, x), travers = y / b, phase = essieu === 'av' ? .73 : 2.17;
            const grain = Math.sin(3 * angle + phase + 2.1 * travers)
              + .48 * Math.sin(7 * angle - 5.3 * travers + 2 * phase)
              + .22 * Math.cos(13 * angle + 3 * travers + 3 * phase);
            groupe = grain < -.38 ? 1 : grain > .42 ? 3 : 2;
          }
          groupes[groupe].push(tri);
        }
        for (let j = 0; j < (profondeur > 0 ? 5 : 4); j++) parties[j].push(surfacePneu(
          (j === 4 ? 'fond-sculpture-' : 'matiere-pneu-') + essieu + '-' + type + '-' + j + '-' + niveau, groupes[j], reference));
      }
      MATIERES_PNEUS[essieu][type] = parties;
    }
  }
  const DISQUES_ROUE = SEGMENTS_ROUE.map((segments, n) => forme('disque-roue-' + n,
    revolutionRoue([[-.008, .045], [-.008, .135], [.008, .135], [.008, .045]], segments, false)));
  // Habitacle de la vue cockpit. L'œil du cockpit est plus bas et plus en arrière que celui du pilote : la goutte de la
  // vue extérieure boucherait la vue. À sa place, deux épaules galbées qui montent des coins du bas vers la planche et
  // se rejoignent devant elle, un dôme devant la planche, une cuve sombre entre les épaules, un saute-vent en arc.
  const S_EPAULE = [{ x: -.40, y0: .30, y1: .60, l: .10, n: 3, z: .30 }, { x: .00, y0: .30, y1: .62, l: .10, n: 3, z: .28 },
    { x: .30, y0: .32, y1: .64, l: .10, n: 3, z: .22 }, { x: .55, y0: .36, y1: .64, l: .08, n: 3, z: .14 }, { x: .75, y0: .40, y1: .60, l: .05, n: 3, z: .08 }];
  forme('epaules', deuxCotes(C.carene(S_EPAULE, { cotes: 24 })));
  // flanc intérieur sombre sous le jonc : l'épaule n'est rouge que dessus et dehors
  forme('flancs', deuxCotes(C.carene(S_EPAULE.map(sc => Object.assign({}, sc, { z: sc.z - .03, l: sc.l * .75, y1: sc.y1 - .035 })), { cotes: 16 })));
  {
    const e = C.profil(S_EPAULE), bord = [];
    for (let x = -.30; x <= .70; x += .1) bord.push(C.pointSection(e(x), 2.25));
    forme('epaules-jonc', deuxCotes(C.tube(bord, .008, { cotes: 8, pas: 3 })));
  }
  forme('dome', C.carene([{ x: .40, y0: .40, y1: .60, l: .14, n: 2.5 }, { x: .70, y0: .40, y1: .645, l: .19, n: 2.5 }, { x: 1.00, y0: .40, y1: .58, l: .17, n: 2.5 }, { x: 1.30, y0: .38, y1: .42, l: .04, n: 2.5 }], { cotes: 28 }));
  const S_CUVE = [{ x: .39, y0: .12, y1: .70, l: .25, n: 4 }, { x: 1.00, y0: .12, y1: .68, l: .25, n: 4 },
    { x: 1.30, y0: .13, y1: .66, l: .22, n: 4 }, { x: 1.345, y0: .135, y1: .64, l: .20, n: 4 }];
  // Cloison avant fermée en x = 1,345 (face intérieure doublée vers −x) : le pédalier reste clos en aluminium
  // sans laisser voir les tranches rouges de flèche/goutte/quille derrière la planche en vue cockpit.
  {
    const c = C.carene(S_CUVE, { cotes: 24, ouverture: { de: 1.30, a: .39, angle: 2.6 }, interieur: 'tout' });
    const cloison = c.filter(t => t.slice(0, 3).every(p => Math.abs(p[0] - 1.345) < 1e-6))
      .map(t => [t[0], t[2], t[1], t[3].map(v => -v), t[5].map(v => -v), t[4].map(v => -v)]);
    const longue = c.concat(cloison);
    forme('cuve-longue', longue);
    // Évaser la cuve courte au-dessus du bassin et reculer sa paroi côté coude. Le siège et
    // la console reposent sur le même fond pour les trois niveaux de détail.
    forme('cuve', C.lisser(longue.map(t => t.slice(0, 3).map(p => {
      const haut = Math.min(1, Math.max(0, (p[1] - .17) / .12));
      const arriere = Math.max(0, (.6 - p[0]) / .21);
      const cote = Math.min(1, Math.max(0, (1.25 - p[0]) / .25));
      // Bossage embouti sous la console à droite. Rattraper le rayon du flanc
      // sans rehausser l'assise ni repousser le pied du levier dans le capot.
      const bossage = .019 * Math.max(0, 1 - Math.abs(1 - p[0]) / .16)
        * Math.max(0, 1 - Math.abs(.13 - p[1]) / .055) * Math.max(0, Math.min(1, (p[2] - .06) / .05));
      return [p[0] - .043 * haut * arriere, p[1] <= .36 ? p[1] + bossage : .36 + (p[1] - .36) * .48,
        p[2] * (1 + .17 * haut * cote)];
    })), 38));
  }
  const PROFIL_CUVE = C.profil(S_CUVE);
  function fondCuve(x, z) {
    const s = PROFIL_CUVE(x), h = (s.y1 - s.y0) / 2;
    return (s.y1 + s.y0) / 2 - h * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z) / s.l, s.n)), 1 / s.n);
  }
  // Le bassin en charge aplatit le coussin au droit des hanches. Les
  // traverses s'enfoncent dans le coussin, jamais dans la combinaison.
  const ASSISE_X = [.74, .80, .88, .96, 1.02];
  const ASSISE_HAUT = ASSISE_X.map(() => yAssis);
  forme('assise-pilote', C.carene(ASSISE_X.map((x, i) => ({ x, y0: fondCuve(x, 0) - .004, y1: ASSISE_HAUT[i],
    l: i === 0 || i === ASSISE_X.length - 1 ? .12 : .155, n: 4 })), { cotes: 24, pas: 1 }));
  forme('siege-supports', [].concat(...[.80, .96].map(x => C.carene([
    { x: x - .012, y0: fondCuve(x, 0) - .004, y1: fondCuve(x, 0) + .006, l: .100, n: 4 },
    { x: x + .012, y0: fondCuve(x, 0) - .004, y1: fondCuve(x, 0) + .006, l: .100, n: 4 }
  ], { cotes: 12, pas: 1 }))));
  // Dossier incliné comme le dos, coussins striés : ce siège appartient à la voiture, y compris sans pilote ; les
  // harnais posés sont préparés sur cette même surface. Au-dessus des épaules, le haut du dossier reste droit.
  const DOSSIER_BAS = yAssis + .004, DOSSIER_EPAULES = POSE_PILOTE.epaule[1];
  const DOSSIER = [[DOSSIER_BAS, .780], [.176, .779], ...DOS_LONG.slice(2, -1).map(([y, x]) => [y, x])];
  const dossierSections = DOSSIER.map(([y, x]) => ({ x: y, y0: x - .028, y1: x - .004, l: .170, n: 4 }));
  const permuterDossier = p => [p[1], p[0], p[2]];
  forme('siege-dossier', C.carene(dossierSections, { cotes: 24, pas: 2 }).map(t =>
    [permuterDossier(t[0]), permuterDossier(t[2]), permuterDossier(t[1]),
      permuterDossier(t[3]), permuterDossier(t[5]), permuterDossier(t[4])]));
  {
    const cotes = [], couture = [], sangles = [];
    for (let i = 0; i < 8; i++) {
      const y = DOSSIER_BAS + .03 + i * (DOSSIER_EPAULES - DOSSIER_BAS - .04) / 7, x = C.profil(dossierSections)(y).y1 - .004;
      cotes.push(...C.tube([[x, y, -.143], [x, y, 0], [x, y, .143]], .003, { cotes: 6, pas: 2 }));
    }
    for (const k of [-1, 1]) {
      const dx = y => C.profil(dossierSections)(y).y1 - .002;
      couture.push(...C.tube([[ASSISE_X[3], ASSISE_HAUT[3] + .002, k * .148], [ASSISE_X[1], ASSISE_HAUT[1] + .002, k * .150],
        [dx(.40), .40, k * .166], [dx(.69), .69, k * .155]], .003, { cotes: 6, pas: 2 }));
      // Sangles libres visibles dans le témoin sans pilote, épousant le dossier.
      sangles.push(...C.carene(DOSSIER.map(([y, x]) => ({ x: y,
        y0: x - .011, y1: x - .005, l: .021, z: k * (.060 + .035 * (y - DOSSIER_BAS) / (.70 - DOSSIER_BAS)), n: 4 })),
        { cotes: 8, pas: 2 }).map(t => [permuterDossier(t[0]), permuterDossier(t[2]), permuterDossier(t[1]),
          permuterDossier(t[3]), permuterDossier(t[5]), permuterDossier(t[4])]));
    }
    forme('siege-stries', cotes); forme('siege-coutures', couture); forme('harnais-poses', sangles);
  }
  {
    // saute-vent : ruban mince en arc devant l'ouverture, vu des deux côtés, et son arête claire
    const haut = [], bas = [];
    for (let i = 0; i <= 16; i++) {
      const f = -1.25 + 2.5 * i / 16, x = .27 + .20 * Math.cos(f), z = .24 * Math.sin(f), y = .675 + .025 * Math.cos(f);
      haut.push([x, y, z]); bas.push([x - .015, y - .07, z]);
    }
    const faces = [];
    for (let i = 0; i < 16; i++) faces.push([bas[i], bas[i + 1], haut[i + 1]], [bas[i], haut[i + 1], haut[i]]);
    forme('pare-brise', C.lisser(faces).concat(C.lisser(faces.map(t => [t[0], t[2], t[1]]))));
    forme('pare-brise-arete', C.tube(haut, .003, { cotes: 6, pas: 2 }));
  }
  // ---------------------------------------------------------------- modèle
  function piece(shape, o, s, mat, color, extra) { return Object.assign({ shape, o, s, mat, color }, extra || {}); }

  const STOP_ETEINT = [.23, .008, .012], STOP_ALLUME = [1, .014, .006];
  // Les pastilles du catalogue sont en sRVB. Le modèle accepte aussi directement des couleurs linéaires (atelier,
  // outils de capture).
  // Robe d'exposition (maquette 01) : joints de panneaux du museau, éclats de route sur la peau et les pneus. De petites
  // formes calculées, posées à moins d'un millimètre de la surface ; seule la voiture des menus les porte.
  {
    const points = f => f.tri.map(t => [0, 1, 2].map(i => t[i].map((v, k) => v * f.taille[k] + f.centre[k])));
    const g = C.profil(S_GOUTTE_ROBE), joints = [], anneau = (x, de, a) => {
      const chemin = [];
      for (let i = 0; i <= 28; i++) {
        const angle = de + (a - de) * i / 28; let q = C.pointSection(g(x(0)), angle);
        for (let k = 0; k < 4; k++) q = C.pointSection(g(x(q[1])), angle);
        chemin.push([q[0], q[1], largeZ(q[2])]);
      }
      joints.push(...C.tube(chemin, .0009, { cotes: 5, pas: 1 }));
    };
    anneau(() => 1.95, -.35, Math.PI + .35);
    anneau(y => 1.78 - .12 * (y - .20), -.35, Math.PI + .35);
    forme('robe-joints', joints);
    // Éclats tirés selon l'aire des faces, d'une suite fixe : la même voiture à chaque ouverture.
    const semer = (peau, nombre, graine, petit, grand) => {
      let n = graine >>> 0; const hasard = () => ((n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) + 0x9e3779b9 >>> 0) / 4294967296), cumul = [], faces = [];
      let aire = 0;
      for (const [a, b, c] of peau) {
        const N = croix(b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k])), l = Math.hypot(...N);
        if (l < 1e-9) continue;
        aire += l; cumul.push(aire); faces.push([a, b, c, N.map(v => v / l)]);
      }
      const sortie = [];
      for (let i = 0; i < nombre; i++) {
        const cible = hasard() * aire; let bas = 0, haut = cumul.length - 1;
        while (bas < haut) { const m = bas + haut >> 1; if (cumul[m] < cible) bas = m + 1; else haut = m; }
        const [a, b, c, N] = faces[bas], u = Math.sqrt(hasard()), v = hasard(), o = a.map((q, k) => q * (1 - u) + b[k] * u * (1 - v) + c[k] * u * v + N[k] * .0007);
        const e = norme(croix(N, Math.abs(N[1]) < .8 ? [0, 1, 0] : [1, 0, 0])), f = croix(N, e), t = petit + (grand - petit) * hasard() ** 4, w = hasard() * 6.28;
        const coin = k => { const z = w + k * 1.5708, m = t * (.55 + .45 * hasard()); return o.map((q, j) => q + (e[j] * Math.cos(z) + f[j] * Math.sin(z)) * m); };
        const q = [coin(0), coin(1), coin(2), coin(3)];
        sortie.push([q[0], q[1], q[2], N, N, N], [q[0], q[2], q[3], N, N, N]);
      }
      return sortie;
    };
    // Dégagement des pneus avant : braqués à fond ou roue détendue, ils entraient dans le coin du ponton et dans la dérive de l'aileron.
    // Chaque sommet pris dans le volume d'un pneu (8 mm de garde) en sort le long du rayon : la tôle se creuse autour de la gomme
    // comme un passage de roue.
    { const etats = []; for (const i of [0, 1]) for (const c of [0, .075, -.085]) for (const d of [-.38, 0, .38]) etats.push([ROUES[i], c, braquages(d)[i]]);
      const dedans = (p, marge) => etats.some(([w, c, a]) => { const dx = p[0] - w.x, dz = p[2] - w.z, co = Math.cos(a), si = Math.sin(a); return Math.hypot(dx * co + dz * si, p[1] - (w.r + c)) < w.r + marge && Math.abs(-dx * si + dz * co) < w.l / 2 + marge; });
      const sortir = v => { let p = v, touche = false;
        for (let tour = 0; tour < 3; tour++) for (const [w, c, a] of etats) {
          const dx = p[0] - w.x, dz = p[2] - w.z, co = Math.cos(a), si = Math.sin(a), x = dx * co + dz * si, y = p[1] - (w.r + c), rad = Math.hypot(x, y), R = w.r + .008, L = w.l / 2 + .008, z = -dx * si + dz * co;
          if (rad >= R || Math.abs(z) >= L) continue; touche = true;
          const k = R / Math.max(rad, 1e-6);
          p = [w.x + x * k * co - z * si, w.r + c + y * k, w.z + x * k * si + z * co]; }
        return [p, touche]; };
      const mi = (a, b) => a.map((v, k) => (v + b[k]) / 2);
      for (const nom of PANNEAUX_A_CREUSER) {
        const f = FORMES[nom]; if (!f) continue; let touche = false;
        let mailles = f.tri.map(t => t.slice(0, 3).map(v => v.map((x, k) => x * f.taille[k] + f.centre[k])));
        // Les sommets sortent d'abord ; une face dont le milieu ou un milieu d'arête reste dans la gomme est recoupée en quatre, puis
        // l'on recommence. Seules les faces qui franchissent le creux sont affinées.
        for (let passe = 0; passe < 9; passe++) { const suite = []; let coupe = false;
          for (const face of mailles) { const [A, Bq, Cq] = face.map(v => { const [p, pris] = sortir(v); touche = touche || pris; return p; }), ab = mi(A, Bq), bc = mi(Bq, Cq), ca = mi(Cq, A), G = A.map((v, k) => (v + Bq[k] + Cq[k]) / 3);
            const long = Math.max(Math.hypot(...A.map((v, k) => v - Bq[k])), Math.hypot(...Bq.map((v, k) => v - Cq[k])), Math.hypot(...Cq.map((v, k) => v - A[k])));
            if (passe < 8 && long > .02 && [ab, bc, ca, G].some(p => dedans(p, .002))) { suite.push([A, ab, ca], [ab, Bq, bc], [ca, bc, Cq], [ab, bc, ca]); coupe = true; } else suite.push([A, Bq, Cq]); }
          mailles = suite; if (!coupe) break; }
        enregistrerForme(touche ? forme(nom, C.lisser(mailles, 50)) : f);
      }
    }
    forme('robe-eclats', [['robe-goutte-claire', 620], ['robe-goutte-vive', 300], ['robe-avant-lames', 190], ['robe-avant-derives', 260], ['robe-caisson-claire', 320], ['robe-aile-claire', 160]]
      .flatMap(([nom, nombre], i) => semer(points(FORMES[nom]), nombre, 911 + i * 7919, .0011, .0052)));
    for (const essieu of ['av', 'ar']) {
      const pneu = ROUES_FORMES[essieu].slicks[0], demi = pneu.taille.map(v => v / 2 + .002);
      forme('robe-poussiere-' + essieu, semer(points(pneu), 6400, essieu === 'av' ? 4219 : 8087, .0010, .0046), { lo: demi.map(v => -v), hi: demi });
      // En course, douze voitures roulent ensemble : cinq fois moins de grains par pneu, la même boîte.
      forme('robe-poussiere-course-' + essieu, semer(points(pneu), 1200, essieu === 'av' ? 4219 : 8087, .0012, .0052), { lo: demi.map(v => -v), hi: demi });
    }
  }

  // Dehors, le pilote, son volant et ses bras descendent de dix centimètres dans le poste de la robe, plus bas que l'ancienne coque :
  // la jante passe sous la lèvre du saute-vent et le casque contre l'appuie-tête, comme on les voit de l'intérieur (David, 14/12/2026).
  const RECUL_ROBE = POSTE_126CK.volant[0] - .745;
  const AVANCE_ROBE = .33;   // l'essieu arrière vu et la mécanique avancent d'autant sous le capot court de la robe
  const MECANIQUE_AVANCEE = new Set(['suspension-arriere', 'cardans-arriere', 'freins-arriere', 'ressorts-arriere', 'amortisseurs-arriere', 'boite-transversale', 'carter-arriere', 'nervures-boite',
    'platines-arriere', 'echappements-hauts', 'echappements-bas', 'echappements-interieurs', 'echappements-levres', 'diffuseur', 'feu-stop-boitier', 'feu-stop-lentille']);
  // La planche haute et ses cadrans restent au poste. Sous le capot court, la colonne
  // a sa traverse basse et les rétroviseurs sont ceux de la carrosserie.
  const SOUS_ROBE = /^(rapport|vitesse-|retro-)/;
  function modele(livree, { peintureSRVB = false } = {}) {
    const c1 = livree.couleur, c2 = livree.seconde || BLANC, casque = livree.casque || c2, combi = livree.combinaison || c1.map(v => v * .7);
    const pigment = couleur => peintureSRVB
      ? couleur.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
      : couleur;
    const email1 = pigment(c1), email2 = pigment(c2);
    const corps = [], simples = [], moyennes = new Set();
    const P = (shape, o, s, mat, color, extra) => {
      let origine = extra && (extra.pilote || extra.tetePilote) ? originePilote(o, !!extra.tetePilote) : o;
      if (robeVoulue && extra && (extra.pilote || extra.tetePilote))
        origine = extra.tetePilote ? [origine[0] - RECUL_CASQUE_ROBE, origine[1] - ABAISSE_CASQUE_ROBE, origine[2]]
          : [origine[0], origine[1] - ABAISSE_ROBE, origine[2]];
      const p = piece(shape, origine, s, mat, color, extra); corps.push(p); return p;
    };
    // Version moyenne (voir detailPour) : la silhouette sans ses détails de quelques centimètres. Carènes de la caisse,
    // bande de la seconde couleur, cuve, capot moteur, ailerons et dérives, casque et visière, pneus, fonds de jante et
    // moyeux ; ni numéros, filets, suspensions, mécanique arrière, rayons ni repères des pneus.
    const Moy = p => { moyennes.add(p); return p; };
    const AR = extra => Object.assign({ arriere: true }, extra); // pièces du train et du carénage arrière, communes aux vues
    const pilote = { pilote: true }, tetePilote = { pilote: true, tetePilote: true };

    // Carrosserie : quille de nez, épaules distinctes des pontons ouverts, carénage du cockpit en goutte sur
    // l'axe, capot moteur, saute-vent en bulle teintée. Filet et bande basse de la seconde couleur.
    // Carrosserie des maquettes FerroView : celle de toutes les voitures, au menu comme en course (David, 14/12/2026). L'ancienne
    // caisse ne sert plus qu'à la demande (livree.robe === 'ancienne'). Sous le capot court, la mécanique arrière avance de 33 cm
    // avec l'essieu (ROUES) ; l'aileron et le capot de la robe sont déjà modelés à leur place.
    const robeVoulue = livree.robe !== 'ancienne' && !!FORMES['robe-goutte-claire'];
    const L = (nom, mat, color, extra) => { const f = FORMES[nom], c = robeVoulue && MECANIQUE_AVANCEE.has(nom) ? [f.centre[0] + AVANCE_ROBE, f.centre[1], f.centre[2]] : f.centre; return P(f.nom, c, f.taille, mat, color, extra); };
    const robe = robeVoulue && FORMES['robe-goutte-claire'], E1 = robe ? email2 : email1, E2 = robe ? email1 : email2;
    Moy(L('quille', EMAIL_CAISSE, E1));
    Moy(L('fleche', EMAIL_CAISSE, E1));
    if (robe) { Moy(L('robe-caisson-claire', EMAIL_CAISSE, email2)); Moy(L('robe-caisson-vive', EMAIL_CAISSE, email1)); Moy(L('robe-caisson-bouche', MAT, [.020, .019, .018])); }
    else Moy(L('pontons', EMAIL_CAISSE, email1));
    Moy(L('pontons-conduits', MAT, [.025, .027, .030]));
    if (!robe) {
      L('pontons-radiateurs', METAL_MAT, [.12, .13, .14]);
      Moy(L('pontons-grilles', EMAIL_CAISSE, E1));
      L('pontons-joints', MAT, [.07, .055, .05]);
      Moy(L('bande', EMAIL_CAISSE, E2));
    }
    if (!robe) L('filet', INOX_POLI, TEINTE_POLI);
    if (robe) { Moy(L('robe-goutte-claire', EMAIL_CAISSE, email2)); Moy(L('robe-goutte-vive', EMAIL_CAISSE, email1)); }
    else Moy(L('goutte', EMAIL_CAISSE, email1));
    if (robe) { L('robe-goutte-dedans', MAT, [.022, .020, .019]); L('robe-poste', MAT, [.030, .028, .026]); L('robe-jonc', 1.125, [.10, .09, .08]); }
    else { L('goutte-dedans', MAT, c1.map(v => v * .22)); L('jonc', PLASTIQUE, NOIR); }
    const surfaceVerre = { id: livree.numero || 0, vitesse: 0, mouillage: 0 };
    // Saute-vent fumé des maquettes.
    if (robe) Moy(L('robe-bulle', METAL_MAT, [.112, .094, .080], { fx: true, alpha: .29, surfaceVerre }));
    else Moy(L('bulle', METAL_MAT, B.poste ? [.040, .034, .028] : [.30, .50, .86], { fx: true, alpha: B.poste ? .58 : .3, surfaceVerre }));
    // À plat face au ciel, le vernis brûlait en plaques blanches au soleil rasant : fond et diffuseur restent en carbone tissé.
    // Sous la robe, le plancher ne dépasse que de deux doigts et laisse passer les pneus arrière avancés.
    if (robe) { const f = FORMES['robe-fond-plat']; Moy(P(f.nom, f.centre, [f.taille[0], f.taille[1], f.taille[2] * .945], CARBONE_TISSE, CARBONE)); }
    else Moy(L('fond-plat', CARBONE_TISSE, CARBONE));
    // Capot du lot 4 : sa peau reste peinte, comme sur les maquettes et pour reconnaître l'équipe ; le liseré est en inox.
    if (robe) { Moy(L('robe-capot-clair', EMAIL_CAISSE, email2, AR())); Moy(L('robe-capot-vif', EMAIL_CAISSE, email1, AR())); L('robe-capot-face', MAT, [.030, .028, .026], AR()); L('robe-trappes', 17, [.36, .335, .30], AR()); L('robe-trappes-cadre', MAT, [.060, .045, .035], AR()); }
    else Moy(L('moteur', EMAIL_CAISSE, E1, AR()));
    if (!robe) L('capot-bord', INOX_POLI, TEINTE_POLI, AR());
    if (robe) Moy(L('robe-arceau', INOX_POLI, [.11, .105, .095], AR()));
    if (robe) { L('robe-bras', 17.375, [.050, .046, .043]); L('robe-rotules', 17.375, [.070, .064, .058]); L('robe-fonds', MAT, [.020, .018, .017]); }
    else { Moy(L('arceau', INOX_POLI, TEINTE_POLI, AR())); Moy(L('arceau-renforts', INOX_POLI, TEINTE_POLI, AR())); }
    if (robe) { L('robe-joints', MAT, [.15, .115, .09]); L('robe-eclats', MAT, [.105, .066, .038]); L('robe-appui', MAT, [.062, .054, .050]); L('robe-jonc-bulle', 1.125, [.10, .09, .08]); L('robe-jonc-capot', MAT, [.46, .38, .34], AR()); Moy(L('robe-retro', EMAIL_CAISSE, email1)); L('robe-retro-patte', MAT, [.030, .027, .026]); L('robe-garniture', MAT, [.30, .17, .08]); }
    if (!robe) L('basculeurs', MAT, NOIR);
    const trains = B.poste && B.poste.train;
    if (!robe) L('triangles', trains ? MAT : CARBONE_VERNI, trains ? [.085, .082, .077] : CARBONE);
    // Aile avant bi-plan en carbone verni entrant dans les flancs, dérives vernies de la caisse et
    // liseré d'arête haute en inox poli (détail de quelques millimètres, niveau complet seul).
    if (robe) { Moy(L('robe-avant-lames', EMAIL_CAISSE, email2)); Moy(L('robe-avant-derives', EMAIL_CAISSE, email2)); L('robe-avant-fente', MAT, [.030, .024, .020]); L('robe-deflecteur', MAT, [.040, .035, .031]); }
    else {
      Moy(L('aileron-avant', CARBONE_VERNI, CARBONE));
      Moy(L('derives-avant', EMAIL_CAISSE, email1));
      L('derives-liseres', INOX_POLI, TEINTE_POLI);
    }
    L('etriers-freins', robe ? MAT : LAQUE, robe ? [.05, .048, .045] : [.76, .09, .07]);
    // Cuve, coque, jonc et saute-vent sont identiques depuis le siège et depuis l'extérieur.
    Moy(L(robe ? 'cuve' : 'cuve-longue', METAL_MAT, [.27, .28, .29]));
    const assise = Moy(L('assise-pilote', ALCANTARA, [.23, .035, .027]));
    if (robe) {
      assise.o = [assise.o[0] - .175, assise.o[1] + REHAUSSE_COURTE / 2, assise.o[2]];
      assise.s = [assise.s[0], assise.s[1] + REHAUSSE_COURTE, assise.s[2]];
    }
    // Rentrer les flancs du dossier pour dégager les coudes en rétrogradant.
    // Stries et surpiqûres utilisent la même échelle que le coussin.
    const dossier = (nom, mat, couleur) => {
      const p = L(nom, mat, couleur);
      const [x, y, z] = p.o, [l, h, b] = p.s, largeur = robe ? .53 : .68;
      if (robe) {
        p.o = [.395 + .43 * (x - .475), DOSSIER_BAS + .788 * (y - DOSSIER_BAS), largeur * z];
        p.s = [.43 * l, .788 * h, largeur * b];
      } else {
        p.o = [x, y, largeur * z];
        p.s = [l, h, largeur * b];
      }
      return p;
    };
    const dos = Moy(dossier('siege-dossier', ALCANTARA, robe ? [.030, .028, .026] : [.23, .035, .027]));
    dossier('siege-stries', ALCANTARA, [.19, .025, .020]);
    dossier('siege-coutures', ALCANTARA, [.31, .055, .042]);
    dossier('harnais-poses', SANGLE, [.60, .045, .025]);
    const traverses = Moy(L('siege-supports', METAL_MAT, [.12, .125, .13]));
    if (robe) traverses.o = [traverses.o[0] - .175, traverses.o[1], traverses.o[2]];
    // Corps entier assis (EMPRISE) ; sans EMPRISE, le torse des LOD. La tête garde un repli en primitives sans HUMAIN.
    if (FORMES['pilote-corps']) {
      L(robe ? 'pilote-corps-robe' : 'pilote-corps', TISSU, combi, pilote);
      L(robe ? 'pilote-bottines-robe' : 'pilote-bottines', B.cockpitMatieres ? B.cockpitMatieres.cuirGraine : MAT, [.05, .05, .055], pilote);
    } else L(robe ? 'pilote-buste-robe' : 'pilote-buste', TISSU, combi, pilote);
    L(robe ? 'pilote-cou-robe' : 'pilote-cou', TISSU, [.84, .83, .80], pilote);
    if (FORMES['pilote-casque']) {
      const PEAUX = [[.86, .66, .54], [.74, .54, .41], [.55, .38, .27], [.92, .76, .64]], peau = PEAUX[(livree.numero || 0) % PEAUX.length];
      Moy(L('pilote-casque', LAQUE, casque, tetePilote));
      Moy(L('pilote-bande', LAQUE, c1, tetePilote));
      Moy(L('pilote-joint', GOMME, [.018, .016, .015], tetePilote));
      L('pilote-attaches', METAL_MAT, [.46, .43, .39], tetePilote);
      if (FORMES['pilote-visage']) L('pilote-visage', MAT, peau, tetePilote);
      // Écran miroir fumé comme celui du poste, solidaire du casque. L'intérieur
      // reste masqué depuis les tempes, y compris au niveau sans visage détaillé.
      Moy(L('pilote-visiere', LAQUE, [.017, .021, .027], tetePilote));
    } else {
      Moy(P('sphere', [.018, .914, 0], [.272, .33, .276], LAQUE, casque, tetePilote));
      Moy(P('box', [.13, .920, 0], [.07, .07, .2], METAL_MAT, [.05, .06, .09], tetePilote));
    }
    L('suspension-arriere', trains ? MAT : CARBONE_TISSE, trains ? NOIR : CARBONE, AR());
    L('cardans-arriere', trains ? MAT : METAL_MAT, trains ? [.022, .021, .020] : SOMBRE, AR());
    L('freins-arriere', trains ? MAT : METAL_MAT, trains ? [.085, .082, .077] : ACIER, AR());
    L('ressorts-arriere', METAL_MAT, ACIER, AR());
    L('amortisseurs-arriere', PEINTURE, [.42, .09, .06], AR());
    const profil = robe && B.ferroviewGeometrie?.pieceAccueil;
    const bord = profil && profil('avant-levres');
    // Numéro : grand chiffre penché, posé directement sur la caisse (lisible de face) et sur les flancs des pontons.
    // BITUME (voi-2) : blanc sur le rouge du joueur, noir sur les caisses claires — encre choisie pour un contraste ≥ 3
    if (livree.numero) {
      const lum = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2], encre = (lum(BLANC) + .05) / (lum(c1) + .05) >= 3 ? BLANC : NOIR;
      const texte = String(livree.numero).slice(0, 2), n = texte.length, penche = .21;
      // chiffre dans le plan (ex : sa droite, ey : son haut), centré en o, hauteur h ; colle(c) pose chaque segment sur
      // la peau
      const chiffres = (o, ex, ey, h, colle, extra) => {
        const l = h * .5, t = h * .15, pas = l + h * .24, nz = croix(ex, ey), eyp = norme(ey.map((v, k) => v + ex[k] * Math.tan(penche))), exp = croix(eyp, nz);
        const places = { a: [0, h / 2, l + t, t, 0], b: [l / 2, h / 4, t, h / 2 + t, 1], c: [l / 2, -h / 4, t, h / 2 + t, 1], d: [0, -h / 2, l + t, t, 0], e: [-l / 2, -h / 4, t, h / 2 + t, 1], f: [-l / 2, h / 4, t, h / 2 + t, 1], g: [0, 0, l + t, t, 0] };
        for (let i = 0; i < n; i++) for (const nom of SEGMENTS[texte[i]] || '') {
          const [x, y, sx, sy, vertical] = places[nom], dx = x + (i - (n - 1) / 2) * pas + y * Math.tan(penche);
          const c = colle(o.map((v, k) => v + ex[k] * dx + ey[k] * y));
          P('box', c, [sx, sy, .003], MAT, encre, Object.assign({ m: vertical ? [exp, eyp, nz] : [ex, ey, nz] }, extra));
        }
      };
      // nez : devant la pointe du carénage, le haut du chiffre vers l'habitacle ; flancs : sur la partie droite du ponton
      // hauteur du dessus d'une section en z, et largeur d'une section à la hauteur y (superellipse)
      const dessus = (sc, z) => { const c = Math.min(1, Math.abs(z - (sc.z || 0)) / sc.l) ** (sc.n / 2); return (sc.y0 + sc.y1) / 2 + (sc.y1 - sc.y0) / 2 * Math.sqrt(1 - c * c) ** (2 / sc.n); };
      const flanc = (sc, y) => { const h = (sc.y1 - sc.y0) / 2, t = Math.min(1, Math.abs(y - (sc.y0 + sc.y1) / 2) / h) ** (sc.n / 2); return sc.l * Math.sqrt(1 - t * t) ** (2 / sc.n); };
      // Le profil commun de l'accueil et de la course garde le nez nu.
      // Les segments droits, calculés sur la goutte longue, flotteraient
      // au-dessus du vernis. Les numéros latéraux restent dans la livrée.
      if (!bord) {
        const f = C.profil(S_GOUTTE), xN = 1.62, s0 = f(xN + .1), s1 = f(xN - .1), ey = norme([-.2, s1.y1 - s0.y1, 0]);
        chiffres([xN, f(xN).y1, 0], [0, 0, -1], ey, .18, c => [c[0], dessus(f(c[0]), c[2]) + .004, c[2]], { numeroNez:true });
      }
      const p = C.profil(S_PONTONS);
      // voi-3 : numéro de flanc calé entre la bande basse (haut y 0,17) et le filet (bas y 0,357)
      // Le ponton étant élargi en forme (ELARGIR), le numéro se cale sur la peau étirée, largeZ du flanc.
      for (const k of [-1, 1]) chiffres([-.62, .262, k * .72], [k, 0, 0], [0, 1, 0], .15, c => [c[0], c[1], k * (largeZ(flanc(p(c[0]), c[1])) + .004)], AR());
    }
    // Mécanique 126 CK apparente sous l'arche, même implantation aux trois détails.
    Moy(L('bloc-moteur', METAL_MAT, robe ? [.165, .16, .15] : [.37, .38, .39], AR()));
    if (robe) {
      L('robe-brides', 1.375, [.24, .225, .20], AR());
      L('robe-goujons', 17.375, [.31, .29, .28], AR());
    }
    if (!robe) Moy(L('turbos', METAL_MAT, [.19, .18, .17], AR()));   // la robe les couvre
    L('collecteurs', METAL_MAT, [.27, .23, .20], AR());
    L('brides-turbos', METAL_MAT, [.45, .44, .42], AR());
    L('moteur-auxiliaires', METAL_MAT, [.57, .58, .57], AR());
    Moy(L('boite-transversale', METAL_MAT, [.38, .39, .40], AR()));
    Moy(L('carter-arriere', METAL_MAT, [.43, .44, .44], AR()));
    L('nervures-boite', METAL_MAT, [.53, .54, .53], AR());
    L('platines-arriere', METAL_MAT, [.57, .58, .57], AR());
    Moy(L('echappements-hauts', INOX_POLI, TEINTE_POLI, AR()));
    Moy(L('echappements-bas', INOX_POLI, [.60, .56, .50], AR()));
    Moy(L('echappements-interieurs', MAT, [.018, .019, .021], AR()));
    Moy(L('echappements-levres', INOX_POLI, TEINTE_POLI, AR()));
    Moy(L('diffuseur', CARBONE_TISSE, CARBONE, AR()));
    Moy(L('feu-stop-boitier', PLASTIQUE, NOIR, AR()));
    const feuStop = Moy(L('feu-stop-lentille', LAQUE, STOP_ETEINT, AR({ feuStop: true })));
    simples.push(feuStop);
    // Aileron arrière : plans et mâts jumeaux en carbone verni, plaques vernies de la caisse, liseré
    // d'arête en inox poli fin (matières communes, lot 3). La robe d'exposition a ses plans rouges, bordés de clair (maquette 01).
    if (robe) { Moy(L('robe-aile-claire', EMAIL_CAISSE, email2, AR())); Moy(L('robe-aile-vive', EMAIL_CAISSE, email1, AR())); Moy(L('robe-aile-sombre', CARBONE_TISSE, [.093, .082, .076], AR())); }
    else {
      Moy(L('mat-aileron', CARBONE_VERNI, CARBONE, AR()));
      Moy(L('aileron-arriere', CARBONE_VERNI, CARBONE, AR()));
      Moy(L('derives-arriere', EMAIL_CAISSE, email1, AR()));
    }
    if (!robe) L('ailerons-levres', robe ? EMAIL_CAISSE : INOX_POLI, robe ? email2 : TEINTE_POLI, AR());
    // Chaque pneu porte sa vraie sculpture. La bande neuve d'un slick reste lisse ; pas de barrettes de craie
    // blanches sur ses flancs. Une petite valve arrondie reste un repère de rotation sur le côté extérieur.
    // L'orientation de montage varie d'une roue à l'autre, déterministe pour la livrée et sans hasard par image.
    // Ombres de secours : sous chaque pneu et sous la caisse, des disques sombres translucides au ras du sol. Sans elles, à l'ombre
    // des arbres, la voiture semblait flotter et sa roue arrière « en l'air » (David, 14/12/2026). Posées avec la voiture, de près
    // et à mi-distance ; elles ne portent pas d'ombre et ne comptent pas dans la carrosserie.
    for (const w of ROUES) for (const [k, alpha] of [[1.9, .20], [1.35, .30], [.85, .42]])
      Moy(P('cylinder', [w.x, .006, w.z], [(.30 + w.r * .55) * k, .003, w.l * 1.12 * k], MAT, [0, 0, 0], { fx: true, alpha, ombreContact: true }));
    // Cœur de l'ombre : l'empreinte même du pneu, presque noire. Sans lui le bord bas de la gomme se détachait sur un sol encore
    // clair et la roue semblait décollée (David, 14/12/2026 : « la roue ne touche pas le sol on dirait »).
    for (const w of ROUES) Moy(P('cylinder', [w.x, .007, w.z], [.36, .003, w.l * 1.04], MAT, [0, 0, 0], { fx: true, alpha: .55, ombreContact: true }));
    for (const [longueur, largeur, alpha] of [[3.7, 1.75, .20], [3.0, 1.30, .28], [2.3, .90, .34]])
      Moy(P('cylinder', [(ROUES[0].x + ROUES[2].x) / 2 + .1, .005, 0], [longueur, .003, largeur], MAT, [0, 0, 0], { fx: true, alpha, ombreContact: true }));
    const phasesRoues = ROUES.map((w, i) => (Math.imul((livree.numero || 0) ^ Math.imul(i + 1, 0x9e3779b9), 0x85ebca6b) >>> 0) / 4294967296 * 2 * Math.PI);
    const typePneus = B.pneus ? B.pneus.normaliserType(livree.pneus)
      : typeof livree.pneus === 'string' && Object.prototype.hasOwnProperty.call(PNEUS_TYPES, livree.pneus) ? livree.pneus : 'slicks';
    const pneus = PNEUS_TYPES[typePneus];
    ROUES.forEach((w, i) => {
      const base = { roue: i, m: ROUE_AXE, arriere: !w.avant, tourne: phasesRoues[i] }, essieu = w.avant ? 'av' : 'ar';
      const jante = JANTES_FORMES[essieu], k = Math.sign(w.z);
      const pieceRoue = (formes, mat, couleur, extra) => P(formes[0].nom, [w.x, w.r, w.z], formes[0].taille, mat, couleur,
        Object.assign({ formesRoues: formes }, base, extra));
      const surfaces = MATIERES_PNEUS[essieu][typePneus];
      Moy(pieceRoue(ROUES_FORMES[essieu][typePneus], GOMME_PNEU, PNEU,
        { pneu: typePneus, usureRoue: 1, formesUsees: surfaces[0] }));
      for (let j = 1; j < 4; j++) Moy(pieceRoue(surfaces[j], GOMME_PNEU, PNEU,
        { pneu: typePneus, usureRoue: j + 1, detailRoueMax: 1 }));
      if (typePneus !== 'slicks') Moy(pieceRoue(surfaces[4], GOMME_PNEU, PNEU,
        { pneu: typePneus, usureRoue: 5, profondeur: typePneus === 'neige' ? .009 : typePneus === 'pluie' ? .007 : .004, detailRoueMax: 1 }));
      // Jantes sombres des maquettes : magnésium bruni, moyeu acier.
      Moy(pieceRoue(jante.fut, MAT, [.073, .065, .059]));
      Moy(pieceRoue(jante.rayons, robe ? 17.375 : MAT, [.060, .055, .050]));
      Moy(pieceRoue(jante.moyeu, robe ? 1.375 : B.poste && B.poste.roue ? 1.125 : METAL_MAT, robe ? [.066, .062, .056] : [.26, .25, .235]));
      // Les grains de poussière semés sur la gomme ne sont plus posés (David, 14/12/2026 : « ces petits points sur les pneus, c'est pas trop réaliste »).
      // Les trains des maquettes portent déjà leurs disques, posés contre le porte-moyeu.
      if (!trains) pieceRoue(DISQUES_ROUE, METAL_MAT, [.40, .40, .42], { decale: [0, -k * (w.l / 2 - .055), 0], detailRoueMax: 1 });
      pieceRoue(jante.bague, MAT, pneus.cercle, { pneus: typePneus, detailRoueMax: 1 });
      const valve = FORMES['valve-roue'];
      P(valve.nom, [w.x, w.r, w.z], valve.taille, MAT, [.20, .18, .13],
        Object.assign({}, base, { decale: [.145, k * (w.l / 2 - .016), 0], detailRoueMax: 1 }));
    });

    // Version lointaine : trois carènes à huit côtés, les ailerons, le casque et les quatre roues. Les
    // panneaux portent la peinture de l'équipe, comme de près : une caisse en inox changeait de couleur avec la distance.
    const loin = (nom, mat, color) => piece(FORMES[nom].nom, FORMES[nom].centre, FORMES[nom].taille, mat, color);
    const casqueSimple = FORMES['pilote-casque'] || { centre: [.018, .914, 0], taille: [.272, .33, .276] };
    // Lointain de la robe : ses grandes peaux, sans détails. À alléger ensuite par des formes dédiées.
    if (robe) {
      for (const [nom, mat, couleur, extra] of [['robe-goutte-claire', EMAIL_CAISSE, email2], ['robe-goutte-vive', EMAIL_CAISSE, email1], ['robe-caisson-claire', EMAIL_CAISSE, email2], ['robe-caisson-vive', EMAIL_CAISSE, email1],
        ['robe-capot-clair', EMAIL_CAISSE, email2, AR()], ['robe-capot-vif', EMAIL_CAISSE, email1, AR()], ['robe-aile-claire', EMAIL_CAISSE, email2, AR()], ['robe-aile-vive', EMAIL_CAISSE, email1, AR()],
        ['robe-avant-lames', EMAIL_CAISSE, email2], ['robe-avant-derives', EMAIL_CAISSE, email2], ['robe-poste', MAT, [.030, .028, .026]], ['pontons-conduits', MAT, [.025, .027, .030]],
        ['cuve', METAL_MAT, [.27, .28, .29]]]) { const f = FORMES[nom]; simples.push(piece(f.nom, f.centre, f.taille, mat, couleur, extra)); }
      simples.push(piece(assise.shape, assise.o, assise.s, ALCANTARA, [.030, .028, .026]), traverses, dos);
      { const o = originePilote(casqueSimple.centre, true); simples.push(piece('sphere', [o[0] - RECUL_CASQUE_ROBE, o[1] - ABAISSE_CASQUE_ROBE, o[2]], casqueSimple.taille, LAQUE, casque, { tetePilote: true })); }
    } else
    simples.push(loin('loin-caisse', EMAIL_CAISSE, email1), loin('loin-dessus', EMAIL_CAISSE, email1), loin('loin-quille', EMAIL_CAISSE, email1),
      piece(FORMES['pontons-conduits'].nom, FORMES['pontons-conduits'].centre, FORMES['pontons-conduits'].taille, MAT, [.025, .027, .030]),
      loin('cuve-longue', METAL_MAT, [.27, .28, .29]),
      piece(FORMES['assise-pilote'].nom, FORMES['assise-pilote'].centre, FORMES['assise-pilote'].taille, ALCANTARA, [.23, .035, .027]),
      piece(FORMES['siege-dossier'].nom, FORMES['siege-dossier'].centre, FORMES['siege-dossier'].taille, ALCANTARA, [.23, .035, .027]),
      piece(FORMES['siege-supports'].nom, FORMES['siege-supports'].centre, FORMES['siege-supports'].taille, METAL_MAT, [.12, .125, .13]),
      // Aile avant lointaine : carbone verni comme l'aile réelle ; pas de liseré en lointain (tube de
      // 5 mm, invisible au niveau le plus lointain, le lot garde ses 600 triangles).
      piece(FORMES['aileron-avant-simple'].nom, FORMES['aileron-avant-simple'].centre, FORMES['aileron-avant-simple'].taille, CARBONE_VERNI, CARBONE),
      piece(FORMES.moteur.nom, FORMES.moteur.centre, FORMES.moteur.taille, EMAIL_CAISSE, email1, AR()),
      piece(FORMES['arriere-metal-simple'].nom, FORMES['arriere-metal-simple'].centre, FORMES['arriere-metal-simple'].taille, INOX_POLI, TEINTE_POLI, AR()),
      piece(FORMES['arriere-ailes-simple'].nom, FORMES['arriere-ailes-simple'].centre, FORMES['arriere-ailes-simple'].taille, CARBONE_VERNI, CARBONE, AR()),
      piece(FORMES['arriere-plaques-simple'].nom, FORMES['arriere-plaques-simple'].centre, FORMES['arriere-plaques-simple'].taille, EMAIL_CAISSE, email1, AR()),
      piece('sphere', originePilote(casqueSimple.centre, true), casqueSimple.taille, LAQUE, casque, { tetePilote: true }));
    ROUES.forEach((w, i) => {
      const formes = ROUES_FORMES[w.avant ? 'av' : 'ar'][typePneus], f = formes[3];
      simples.push(piece(f.nom, [w.x, w.r, w.z], f.taille, GOMME_PNEU, PNEU, { m: ROUE_AXE, roue: i, tourne: phasesRoues[i], formesRoues: formes, usureRoue: 1 }));
    });
    // Après casse, ne reste que la cellule du pilote et l'arceau ; roues et carrosserie sont des débris.
    const epave = corps.filter(p => p.pilote || ['cuve', 'cuve-longue', 'goutte', 'goutte-dedans', 'robe-goutte-claire', 'robe-goutte-vive', 'robe-goutte-dedans', 'robe-poste', 'robe-jonc', 'robe-appui', 'robe-arceau', 'arceau', 'arceau-renforts', 'assise-pilote', 'siege-dossier', 'siege-stries', 'siege-coutures', 'harnais-poses', 'siege-supports'].some(n => p.shape === FORMES[n].nom));
    // Un seul registre de triangles pour la piste, les reflets, le garage et
    // l'accueil. Les tables de pose sont construites après le raccord des
    // profils pour que la pluie et les ombres suivent les mêmes surfaces.
    if (bord) {
      const poserProfil = p => {
        // Les renforts de l'ancien museau traversaient le nouveau vernis.
        // On ne les voit qu'après un impact, sous la tôle déformée.
        if (p.shape === 'bitume-quille' || p.shape === 'bitume-fleche') p.renfortNez = true;
        if (!p.shape.startsWith('bitume-robe-')) return;
        const cle = p.shape.slice('bitume-robe-'.length), volume = profil(cle);
        if (volume) {
          p.shape = volume.shape; p.o = volume.p; p.s = volume.s;
        }
        // Le chant poli et les lames ont des rugosités différentes. Les
        // couleurs des concurrents restent celles de leur propre livrée.
        if (cle === 'avant-lames') p.mat = 16.125;
        if (cle === 'avant-fente') p.color = [.074, .059, .053];
        if (cle === 'goutte-claire') p.mat = 15.875;
        if (cle === 'goutte-vive') p.mat = 17.125;
        if (cle === 'bras' || cle === 'rotules') { p.mat = 17; p.color = [.013, .013, .018]; }
      };
      for (const p of corps) poserProfil(p);
      for (const p of simples) poserProfil(p);
      const levre = piece(bord.shape, bord.p, bord.s, 17.375, [.32, .254, .246]);
      corps.push(Moy(levre)); simples.push(levre);
    }
    const mod = { corps, simples, epave, moyens: corps.filter(p => moyennes.has(p)), livree };
    Object.defineProperty(mod, 'surfaceVerre', { value: surfaceVerre }); Object.defineProperty(mod, 'robe', { value: !!robe });
    B.cockpitMatieres?.pilote(corps);
    preparer(mod);
    return mod;
  }
  // Objets de rendu de toutes les variantes dont le jeu se sert, créés avec le modèle, au début du niveau : vue
  // extérieure aux trois niveaux de détail et en épave, vue cockpit entière et en épave, rétroviseur, habitacle.
  function preparer(mod) {
    const e = etatRendu(mod);
    for (const li of [CORPS, SIMPLES, EPAVE, MOYENS]) tableDe(e, mod, li, 0);
    for (const li of [CORPS, EPAVE]) { tableDe(e, mod, li, 3); tableRetro(e, mod, li); }
    e.habitacle = construireHabitacle(mod);
    e.pilote = construirePiloteExterieur(mod, e.habitacle);
  }

  // 12F2 : préparer les montes pendant le chargement, puis ne changer que leurs références et couleurs.
  // Les maillages des quatre types existent déjà. Aucun modèle, habitacle ni tableau de rendu n'est reconstruit
  // au stand ; les pièces de carrosserie et les objets permanents gardent leur identité pendant la course.
  function preparerPneusService(mod) {
    if (!mod || !Array.isArray(mod.corps) || !Array.isArray(mod.moyens) || !Array.isArray(mod.simples)) return false;
    const e = etatRendu(mod);
    if (e.pneusService) return true;
    const premier = mod.corps.find(p => p.usureRoue === 1), type = premier && premier.pneu;
    if (typeof type !== 'string' || !Object.prototype.hasOwnProperty.call(PNEUS_TYPES, type)) return false;
    // Les slicks n'avaient pas besoin de fond de sculpture. Réserver ces quatre supports une seule fois,
    // avant la première image de course ; detailRoueMax = -1 les masque tant que la monte reste lisse.
    for (let i = 0; i < ROUES.length; i++) {
      if (mod.corps.some(p => p.roue === i && p.usureRoue === 5)) continue;
      const w = ROUES[i], surfaces = MATIERES_PNEUS[w.avant ? 'av' : 'ar'].slicks[0];
      const pneu = mod.corps.find(p => p.roue === i && p.usureRoue === 1);
      const support = piece(surfaces[0].nom, [w.x, w.r, w.z], surfaces[0].taille, GOMME_PNEU, PNEU,
        { roue: i, m: ROUE_AXE, arriere: !w.avant, tourne: pneu.tourne, formesRoues: surfaces,
          pneu: 'slicks', usureRoue: 5, profondeur: 0, detailRoueMax: -1 });
      for (const liste of [mod.corps, mod.moyens]) {
        const k = liste.findIndex(p => p.roue === i && p.usureRoue === 4);
        liste.splice(k + 1, 0, support);
      }
    }
    const pieces = [...mod.corps, ...mod.simples].filter(p => p.usureRoue || p.pneus !== undefined);
    const indices = new Map(pieces.map((p, i) => [p, i])), variantes = Object.create(null), liens = [];
    for (const monte of Object.keys(PNEUS_TYPES)) variantes[monte] = pieces.map(p => {
      const essieu = ROUES[p.roue].avant ? 'av' : 'ar', role = p.usureRoue || 0;
      const surfaces = MATIERES_PNEUS[essieu][monte], lointain = mod.simples.includes(p);
      const formes = role === 1 ? ROUES_FORMES[essieu][monte]
        : role ? surfaces[role - 1].length ? surfaces[role - 1] : surfaces[0] : p.formesRoues;
      const f = formes[lointain ? 3 : 0];
      return { shape: f.nom, taille: f.taille, formes, usees: role === 1 && p.formesUsees ? surfaces[0] : null,
        detailMax: role === 5 && monte === 'slicks' ? -1 : p.detailRoueMax === -1 ? 1 : p.detailRoueMax ?? 3,
        profondeur: role === 5 ? monte === 'neige' ? .009 : monte === 'pluie' ? .007 : monte === 'inter' ? .004 : 0 : 0,
        couleur: role ? PNEU : PNEUS_TYPES[monte].cercle };
    });
    const lier = (t, cockpit) => {
      let i = 0;
      for (const p of t.liste) {
        if (cockpit && p.tetePilote) continue;
        const index = indices.get(p);
        if (index !== undefined) liens.push({ table: t, indexObjet: i, indexPiece: index });
        i++;
      }
    };
    // Préparer aussi les variantes moins fréquentes (overlay, vue du siège sans overlay et leurs LOD) :
    // un changement de caméra après le service ne doit ni compiler ni retrouver les anciennes sculptures.
    for (let li = CORPS; li <= MOYENS; li++) {
      for (let variante = 0; variante < 4; variante++) lier(tableDe(e, mod, li, variante), !!(variante & 2));
      lier(tableRetro(e, mod, li), false);
    }
    e.pneusService = { type, pieces, variantes, liens };
    return true;
  }

  // Transaction de rendu seulement : la simulation décide quand le service est terminé. Sans préparation,
  // refuser la bascule plutôt que provoquer une allocation imprévue au milieu d'une course.
  function changerPneus(mod, type) {
    const service = mod && mod.objetsRendu && mod.objetsRendu.pneusService;
    if (!service || typeof type !== 'string' || !Object.prototype.hasOwnProperty.call(service.variantes, type)) return false;
    if (service.type === type) return true;
    const changements = service.variantes[type], pieces = service.pieces, liens = service.liens;
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i], c = changements[i];
      p.shape = c.shape; p.s = c.taille; p.formesRoues = c.formes; p.formesUsees = c.usees;
      p.profondeur = c.profondeur; p.detailRoueMax = c.detailMax; p.color = c.couleur;
      if (p.usureRoue) p.pneu = type; else p.pneus = type;
    }
    for (let i = 0; i < liens.length; i++) {
      const lien = liens[i], t = lien.table, k = lien.indexObjet, c = changements[lien.indexPiece], objet = t.objets[k];
      t.formesRoues[k] = c.formes; t.formesUsees[k] = c.usees;
      t.profondeur[k] = c.profondeur; t.detailRoueMax[k] = c.detailMax; objet.shape = c.shape;
      if (t.usureRoue[k] === 5) { objet.s[0] = c.taille[0]; objet.s[1] = c.taille[1]; objet.s[2] = c.taille[2]; }
      else objet.s = c.taille;
      if (t.usureRoue[k]) { objet.color[0] = c.couleur[0]; objet.color[1] = c.couleur[1]; objet.color[2] = c.couleur[2]; }
      else objet.color = c.couleur;
    }
    service.type = type;
    return true;
  }

  // ---------------------------------------------------------------- pose dans le monde
  // ev = { p: [x, y, z] (sol sous le milieu de l'empattement), cap, tangage, roulis, braquage (rad, droite positive),
  //        roule (distance parcourue, m : fait tourner les roues), v (vitesse, m/s : repères ou flou des pneus) }
  // Même voiture dans les deux vues. Seule la propre tête est masquée depuis ses yeux ;
  // les roues gardent leur sélection de détail et leur flou selon la vitesse.
  function visible(pc, cockpit, v) {
    if (pc.usureRoue > 1) return false; // supports réservés à la pose dynamique ; le modèle sans état est neuf
    if (cockpit && pc.tetePilote) return false;
    return !(pc.lent && v > VITESSE_FLOU) && !(pc.vite && !(v > VITESSE_FLOU));
  }

  // Objets de rendu permanents : aucune allocation par image (fluidité, aucun ramasse-miettes en course). Le moteur
  // lit la liste au dessin (renderer.js : il la répartit, puis copie les valeurs dans ses tampons) et n'en garde rien
  // pour l'image suivante. Chaque voiture garde donc ses objets, créés avec son modèle : forme, taille, matière,
  // couleur et drapeaux y sont posés une fois ; place et rotation y sont réécrites en place à chaque pose. Chaque
  // variante a ses objets, pour qu'aucun drapeau ne passe de l'une à l'autre : vue extérieure (vue principale, glaces
  // et vue du joueur 2), vue cockpit (par-dessus la scène), rétroviseur, autres jeux d'options. Un objet vaut jusqu'à
  // la pose suivante de la même voiture dans la même variante : deux poses de la même voiture dans la même variante,
  // dans une même liste, se recouvriraient. jeu.js dessine chaque liste (vue du joueur 2, vue du joueur 1, glace)
  // avant de reposer la même voiture.
  const CORPS = 0, SIMPLES = 1, EPAVE = 2, MOYENS = 3, NOMS_LISTES = ['corps', 'simples', 'epave', 'moyens'];
  const SANS_OPTIONS = Object.freeze({}), MS = new Float64Array(9);   // MS : attitude de la pose en cours
  function etatRendu(mod) {
    let e = mod.objetsRendu;
    if (e === undefined) {
      e = { M3: [trois(), trois(), trois()], tables: new Array(4 * NOMS_LISTES.length).fill(null), retro: [null, null, null, null], habitacle: null, pilote: null,
        pose: { matrice: new Float64Array(9), epoque: 0, s: Float64Array.of(0, 0, 0, 0, 0, 0, NaN),
          suspension: false, courses: new Float64Array(4), moyeux: [], pieces: new WeakMap(),
          centresLOD: new Float64Array(12), epoqueLOD: -1, orientation: 0, rotationsRoues: [], rotationsFixes: [],
          braquages: new Float64Array(2) },
        pneus: { cle: new Float64Array(16).fill(NaN), couleurs: new Float64Array(4 * 15), actifs: new Uint8Array(4) } };
      Object.defineProperty(mod, 'objetsRendu', { value: e });   // ni énuméré, ni copié, ni sérialisé avec le modèle
    }
    return e;
  }
  // La caisse et les suspensions ont la même pose pour toutes les caméras. Les valeurs sont
  // relues car la simulation réutilise ses tableaux et un appelant peut reposer le même modèle ailleurs.
  function actualiserPose(p, ev) {
    const ps = p.s, cap = ev.cap, tangage = ev.tangage || 0, roulis = ev.roulis || 0;
    const rotation = !p.epoque || !Object.is(cap, ps[0]) || !Object.is(tangage, ps[1]) || !Object.is(roulis, ps[2]);
    if (rotation) {
      ps[0] = cap; ps[1] = tangage; ps[2] = roulis;
      attitudeDans(p.matrice, ev);
      p.orientation = p.orientation + 1 & 0x3fffffff;
    }
    const x = ev.p[0], y = ev.p[1], z = ev.p[2], suspension = !!ev.rebond;
    let change = rotation || !Object.is(x, ps[3]) || !Object.is(y, ps[4]) || !Object.is(z, ps[5]) || suspension !== p.suspension;
    ps[3] = x; ps[4] = y; ps[5] = z; p.suspension = suspension;
    for (let i = 0; i < p.courses.length; i++) {
      const h = suspension ? ev.rebond[i] || 0 : 0;
      if (!Object.is(p.courses[i], h)) { p.courses[i] = h; change = true; }
    }
    if (change) p.epoque = p.epoque + 1 & 0x3fffffff;
    return p.matrice;
  }
  // La projection d'une origine rigide est commune aux tables du modèle. La jante, le pneu,
  // le moyeu et la sculpture utilisent aussi le même axe. Une pièce décalée (disque, valve)
  // reprend seulement l'origine tournée : son décalage doit être ajouté AVANT la suspension.
  function ancrePiece(p, pc, o, roue) {
    const w = ROUES[roue], auMoyeu = w && Object.is(o[0], w.x) && Object.is(o[1], w.r) && Object.is(o[2], w.z);
    let a = auMoyeu ? p.moyeux[roue] : p.pieces.get(pc);
    if (!a || a.roue !== roue || !Object.is(a.v[0], o[0]) || !Object.is(a.v[1], o[1]) || !Object.is(a.v[2], o[2])) {
      const v = new Float64Array(9); v[0] = o[0]; v[1] = o[1]; v[2] = o[2];
      a = { roue, epoque: -1, v };
      if (auMoyeu) p.moyeux[roue] = a; else p.pieces.set(pc, a);
    }
    return a;
  }
  function placerAncre(p, a) {
    const M = p.matrice, ps = p.s, v = a.v, x = v[0], y = v[1], z = v[2];
    let dx = M[0] * x + M[3] * y + M[6] * z, dy = M[1] * x + M[4] * y + M[7] * z, dz = M[2] * x + M[5] * y + M[8] * z;
    v[3] = dx; v[4] = dy; v[5] = dz;
    if (p.suspension && a.roue >= 0) {
      const h = p.courses[a.roue];
      dx += M[3] * h; dy += M[4] * h; dz += M[5] * h;
    }
    v[6] = ps[3] + dx; v[7] = ps[4] + dy; v[8] = ps[5] + dz; a.epoque = p.epoque;
  }
  // Attitude rendue par poser et cockpit, en tableaux imbriqués comme attitude() : une par voiture, réécrite à chaque
  // pose de cette voiture.
  function imbriquee(N, M) {
    const a = N[0], b = N[1], c = N[2];
    a[0] = M[0]; a[1] = M[1]; a[2] = M[2]; b[0] = M[3]; b[1] = M[4]; b[2] = M[5]; c[0] = M[6]; c[1] = M[7]; c[2] = M[8];
    return N;
  }
  // Pièces d'une liste visibles dans une variante (overlay : par-dessus la scène ; cockpit : vue du siège), dans l'ordre
  // de la liste, chacune avec son objet. Les pièces d'une même roue qui tournent du même angle partagent leur rotation,
  // les pièces fixes de même repère la leur : chaque rotation est calculée une fois par pose, aux mêmes opérations que
  // pour une pièce seule. Les données de lecture seule sont rangées à plat (o, d : trois nombres par pièce) : un
  // tableau typé par table plutôt qu'un par pièce, quelques dizaines de Kio de moins par voiture.
  function compiler(liste, overlay, cockpit, e) {
    const t = { liste, longueur: liste.length, n: 0, nez: [], profilNez: 0, originesNez: null, objets: [], formesRoues: [], formesUsees: [], usureRoue: [], profondeur: [], detailRoueMax: [],
      pose: e.pose, ancres: [], pneusCourants: e.pneus.couleurs, pneusActifs: e.pneus.actifs, clePneus: e.pneus.cle,
      o: null, roue: null, groupe: [], fixe: [], decale: null, d: null, portee: null,
      lent: null, vite: null, tete: null, buste: null, bulle: -1, dessusLoin: -1, cockpit, rotTete: trois(), rotM: trois(), fixes: [], groupes: [], faitG: null, faitF: null };
    const o = [], roues = [], decale = [], d = [], portee = [], lent = [], vite = [], tete = [], buste = [];
    for (const pc of liste) {
      if (cockpit && pc.tetePilote) continue;
      // Alpha numérique dès la création, sinon V8 alloue un nombre
      // temporaire pour chaque disque translucide pendant le fondu.
      const objet = pc.ombreContact
        ? { shape: pc.shape, p: trois(), s: pc.s, r: t.rotM, mat: pc.mat, color: pc.color, surface: 'object', fx: true, alpha: .5 }
        : { shape: pc.shape, p: trois(), s: pc.s, r: t.rotM, mat: pc.mat, color: pc.color, surface: 'object' };
      const formesNez=PIECES_NEZ.get(pc.shape);
      if(formesNez || pc.numeroNez)t.nez.push({i:t.n,pc,formes:formesNez});
      // Une teinte locale à la table évite de salir la livrée des autres voitures.
      if (pc.salissable || (!pc.optique && !pc.fx && !pc.usureRoue && pc.roue == null && pc.color?.length === 3 && (pc.mat === LAQUE || pc.mat === PEINTURE || pc.mat === EMAIL_CAISSE))) {
        (t.salis || (t.salis = [])).push({ objet, base: pc.color, teinte: pc.color.slice(), prise: pc.salissable || .50 });
      }
      if (pc.feuStop) (t.feuxStop || (t.feuxStop = [])).push({ objet, repos: pc.color });
      if (pc.optique) (t.optiques || (t.optiques = [])).push({ objet, profil: pc.optique, repos: pc.color, teinte: pc.color.slice(), emission: -1 });
      if (pc.usureRoue) objet.color = pc.color.slice();
      if (pc.usureRoue === 5) objet.s = pc.s.slice();
      if (pc.fx) { objet.fx = true; objet.alpha = pc.alpha; }
      if (pc.renfortNez) (t.renforts || (t.renforts = []))[t.n] = true;
      if (pc.ombreContact) (t.appuis || (t.appuis = []))[t.n] = { objet, alpha: pc.alpha };
      if (overlay) objet.overlay = true;
      const roue = pc.roue === undefined ? -1 : pc.roue;
      let groupe = null, fixe = null;
      if (roue >= 0) {
        // rayon propre à la pièce (véhicule importé) ; négatif : roue retournée d'un demi-tour, son axe local pointe
        // vers l'autre côté, elle tourne donc en sens inverse dans son repère
        const m = aplatir(pc.m), w = ROUES[roue], rayon = pc.rayon || w.r;
        groupe = t.groupes.find(g => g.roue === roue && Object.is(g.tourne, pc.tourne) && g.rayon === rayon && memes(g.m, m)) || null;
        if (!groupe) {
          let commun = e.pose.rotationsRoues.find(g => g.roue === roue && Object.is(g.tourne, pc.tourne) && g.rayon === rayon && memes(g.m, m));
          if (!commun) e.pose.rotationsRoues.push(commun = { roue, tourne: pc.tourne, rayon, m, orientation: -1, s: new Float64Array(2), R: new Float64Array(9), r: trois() });
          t.groupes.push(groupe = { n: t.groupes.length, roue, avant: w.avant, rayon, tourne: pc.tourne, m, commun, R: commun.R, r: trois() });
        }
        objet.r = groupe.r;
      } else if (pc.direction) {
        if (!t.volant) t.volant = { direction: pc.direction, r: trois() };
        objet.r = t.volant.r;
      } else if (pc.m) {
        const m = aplatir(pc.m);
        fixe = t.fixes.find(x => memes(x.m, m)) || null;
        if (!fixe) {
          let commun = e.pose.rotationsFixes.find(f => memes(f.m, m));
          if (!commun) e.pose.rotationsFixes.push(commun = { m, orientation: -1, r: trois() });
          t.fixes.push(fixe = { n: t.fixes.length, m, commun, r: trois() });
        }
        objet.r = fixe.r;
      }
      const dc = roue >= 0 && pc.decale ? Float64Array.from(pc.decale) : null, oc = Float64Array.from(pc.o);
      t.ancres.push(formesNez || pc.numeroNez || pc.tetePilote ? null : ancrePiece(e.pose, pc, oc, roue));
      t.objets.push(objet); t.formesRoues.push(pc.formesRoues || null); t.detailRoueMax.push(pc.detailRoueMax === undefined ? 3 : pc.detailRoueMax);
      t.formesUsees.push(pc.formesUsees || null); t.usureRoue.push(pc.usureRoue || 0); t.profondeur.push(pc.profondeur || 0);
      t.groupe.push(groupe); t.fixe.push(fixe);
      if (pc.surfaceVerre) { objet.surfaceVerre = pc.surfaceVerre; t.bulle = t.n; }
      if (pc.shape === FORMES['loin-dessus'].nom) t.dessusLoin = t.n;
      o.push(oc[0], oc[1], oc[2]); roues.push(roue); decale.push(dc === null ? 0 : 1);
      if (dc === null) d.push(0, 0, 0); else d.push(dc[0], dc[1], dc[2]);
      portee.push(dc === null ? 0 : Math.hypot(dc[0], dc[1], dc[2]));
      lent.push(pc.lent ? 1 : 0); vite.push(pc.vite ? 1 : 0); tete.push(pc.tetePilote ? 1 : 0); buste.push(pc.pilote && !pc.tetePilote ? 1 : 0); t.n++;
    }
    t.o = Float64Array.from(o); t.roue = Int8Array.from(roues); t.decale = Uint8Array.from(decale); t.d = Float64Array.from(d);
    t.portee = Float64Array.from(portee); t.lent = Uint8Array.from(lent); t.vite = Uint8Array.from(vite);
    t.tete = Uint8Array.from(tete);
    t.buste = Uint8Array.from(buste);
    t.faitG = new Uint8Array(t.groupes.length); t.faitF = new Uint8Array(t.fixes.length);
    return t;
  }
  // Table d'une liste du modèle dans une variante (1 : overlay, 2 : cockpit), refaite si la liste a été remplacée
  function tableDe(e, mod, li, variante) {
    const liste = mod[NOMS_LISTES[li]] || mod.corps, k = li * 4 + variante;
    let t = e.tables[k];
    if (t === null || t.liste !== liste || t.longueur !== liste.length) t = e.tables[k] = compiler(liste, (variante & 1) !== 0, (variante & 2) !== 0, e);
    return t;
  }
  // Table du rétroviseur : les pièces de la vue extérieure, avec leurs propres objets et rotations
  function tableRetro(e, mod, li) {
    const liste = mod[NOMS_LISTES[li]] || mod.corps;
    let t = e.retro[li];
    if (t === null || t.liste !== liste || t.longueur !== liste.length) t = e.retro[li] = partager(compiler(liste, false, false, e), tableDe(e, mod, li, 0));
    return t;
  }
  // Deux tables compilées de la même liste dans la même variante ont les mêmes données de lecture seule (places
  // locales, décalages, drapeaux, matrices des pièces), dans le même ordre : t prend celles de source. Ses objets et
  // les rotations qu'elle calcule restent à elle.
  function partager(t, source) {
    t.o = source.o; t.roue = source.roue; t.decale = source.decale; t.d = source.d; t.portee = source.portee; t.lent = source.lent; t.vite = source.vite; t.tete = source.tete; t.buste = source.buste;
    for (let k = 0; k < t.groupes.length; k++) t.groupes[k].m = source.groupes[k].m;
    for (let k = 0; k < t.fixes.length; k++) t.fixes[k].m = source.fixes[k].m;
    return t;
  }
  const T_E = new Float64Array(9), T_F = new Float64Array(9), T_G = new Float64Array(9), T_H = new Float64Array(9), ANG_ROUE = new Float64Array(2);
  function braquagesDans(ps, angles) {
    const d = ps[6];
    if (Math.abs(d) < 1e-5) { angles[0] = d; angles[1] = d; return; }
    const R = EMPATTEMENT / Math.tan(Math.abs(d));
    const interieur = Math.atan(EMPATTEMENT / (R - DEMI_VOIE_AV)), exterieur = Math.atan(EMPATTEMENT / (R + DEMI_VOIE_AV));
    if (d > 0) { angles[0] = exterieur; angles[1] = interieur; } else { angles[0] = -interieur; angles[1] = -exterieur; }
  }
  // Les objets des variantes gardent leurs propres angles publiés. Le produit matriciel et
  // sa décomposition, communs aux variantes, dépendent seulement des entrées de rotation.
  function tournerRoue(g, pose, ev) {
    const commun = g.commun, cs = commun.s, roule = g.tourne !== undefined ? ev.roule || 0 : 0, d = g.avant ? ev.braquage || 0 : 0;
    if (commun.orientation !== pose.orientation || !Object.is(roule, cs[0]) || !Object.is(d, cs[1])) {
      let m = g.m;
      if (g.tourne !== undefined) { ANG_ROUE[0] = g.tourne - roule / g.rayon; m = produitDans(T_E, m, eulerDe(T_F, ANG_ROUE, 0, 1)); }
      if (g.avant) {
        if (!Object.is(d, pose.s[6])) { pose.s[6] = d; braquagesDans(pose.s, pose.braquages); }
        ANG_ROUE[1] = -pose.braquages[g.roue]; m = produitDans(T_G, eulerDe(T_H, ANG_ROUE, 1, 1), m);
      }
      anglesDans(commun.r, produitDans(commun.R, pose.matrice, m));
      commun.orientation = pose.orientation; cs[0] = roule; cs[1] = d;
    }
    g.r[0] = commun.r[0]; g.r[1] = commun.r[1]; g.r[2] = commun.r[2];
  }
  function tournerFixe(f, pose) {
    const commun = f.commun;
    if (commun.orientation !== pose.orientation) { anglesProduit(commun.r, pose.matrice, f.m); commun.orientation = pose.orientation; }
    f.r[0] = commun.r[0]; f.r[1] = commun.r[1]; f.r[2] = commun.r[2];
  }
  // Filtre des rétroviseurs de jeu.js (majGlaces) : près de l'essieu arrière (x) et hors de la caisse (z), dans le
  // repère du cap. Une pièce de roue décalée s'écarte de l'axe de sa roue d'au plus la longueur de son décalage, et
  // le rebond l'en écarte d'au plus |h| : loin du filtre de plus que cela (et d'une marge pour les arrondis), elle n'y
  // entre pas, sans qu'il faille calculer la rotation de sa roue.
  const X_ARRIERE = ROUES[2].x, MARGE_RETRO = 1e-6, LOIN_RETRO = 1e8;
  // Couleurs persistantes par modèle. La graine ne sert qu'à la matière : aucun hasard de simulation,
  // aucune réinitialisation d'usure en changeant de vue. Les données reçues restent en lecture seule.
  function preparerPneus(t, etats) {
    const valeurs = t.pneusCourants;
    for (let i = 0; i < 4; i++) {
      const e = etats && etats[i], j = i * 15;
      const u = e && Number.isFinite(e.usure) ? Math.max(0, Math.min(1, e.usure)) : 0;
      const s = e && Number.isFinite(e.salete) ? Math.max(0, Math.min(1, e.salete)) : 0;
      const g = e && Number.isFinite(e.grainage) ? Math.max(0, Math.min(1, e.grainage)) : 0;
      const graine = e && Number.isFinite(e.graine) ? e.graine >>> 0 : i + 1;
      const cle = t.clePneus, k = i * 4;
      if (cle[k] === u && cle[k + 1] === s && cle[k + 2] === g && cle[k + 3] === graine) continue;
      cle[k] = u; cle[k + 1] = s; cle[k + 2] = g; cle[k + 3] = graine;
      let h = Math.imul(graine ^ graine >>> 16, 0x45d9f3b); h = (h ^ h >>> 16) >>> 0;
      const a = .7 + (h & 255) / 425, b = .7 + (h >>> 8 & 255) / 425, c = .7 + (h >>> 16 & 255) / 425;
      t.pneusActifs[i] = u > 0 || s > 0 || g > 0 ? 1 : 0; valeurs[j] = u;
      // Le pneu neuf retrouve exactement la couleur historique ; les pigments restent gris/brun doux.
      for (let k = 0; k < 3; k++) {
        const base = PNEU[k] + .012 * u + (k === 0 ? .052 : k === 1 ? .042 : .025) * s;
        valeurs[j + 1 + k] = base;
        valeurs[j + 4 + k] = base + .012 * u * (1 - .5 * g) * a;
        valeurs[j + 7 + k] = base + (.018 * u + .012 * g) * b;
        valeurs[j + 10 + k] = base + (k === 0 ? .040 : k === 1 ? .030 : .017) * s * c - .003 * u * c;
      }
    }
  }
  // Pose d'une table : rotations partagées, puis place de chaque pièce. retro : seules les pièces qui passent le
  // filtre des rétroviseurs sont rendues, et seules leurs rotations sont calculées.
  const DEPOT_TERRE = [.19,.105,.051], DEPOT_NEIGE = [.73,.79,.84];
  function poserTable(t, M, ev, sortie, roues, retro, detailRoues = 0, tete = null, sansPilote = false, train = null, options = null) {
    const contactSol = options && options.contactSol > 0 ? options.contactSol : 0;
    const px = ev.p[0], py = ev.p[1], pz = ev.p[2], v = ev.v || 0, rebond = ev.rebond;
    const depot = Math.round((ev.salissure || 0)*32) * (ev.depotNeige ? -1 : 1);
    if (t.salis && depot !== (t.depot || 0)) {
      t.depot = depot;
      const pigment = depot < 0 ? DEPOT_NEIGE : DEPOT_TERRE;
      for (const p of t.salis) {
        const couverture = Math.abs(depot)/32*p.prise;
        for (let j=0;j<3;j++) p.teinte[j] = p.base[j] + (pigment[j]-p.base[j])*couverture;
        p.objet.color = depot ? p.teinte : p.base;
      }
    }
    if (t.volant) orienterVolant(t.volant.r, t.volant.direction, M, ev);
    if (t.feuxStop) for (const feu of t.feuxStop) {
      feu.objet.color = ev.feuStop ? STOP_ALLUME : feu.repos;
      feu.objet.emissive = ev.feuStop ? 2.4 : 0;
    }
    if (t.optiques) for (const feu of t.optiques) {
      const p = feu.profil;
      const emission = Math.max((p.veille || 0) * (ev.feuxRoute || 0), ev.feuStop && p.frein || 0, ev.marcheArriere && p.recul || 0);
      if (emission === feu.emission && depot === feu.depot) continue;
      feu.emission = emission; feu.depot = depot;
      const couverture = Math.min(1, Math.abs(depot)/32)*.50, pigment = depot < 0 ? DEPOT_NEIGE : DEPOT_TERRE;
      feu.objet.emissive = emission * (1-couverture);
      const poids = Math.min(1, emission);
      for (let k = 0; k < 3; k++) {
        const propre = feu.repos[k] + poids * (p.couleur[k] - feu.repos[k]);
        feu.teinte[k] = propre + couverture * (pigment[k] - propre);
      }
      feu.objet.color = emission || depot ? feu.teinte : feu.repos;
    }
    preparerNez(t,ev.zonesDegats);
    const origines=t.profilNez?t.originesNez:t.o;
    preparerPneus(t, ev.etatPneus);
    anglesDans(t.rotM, M);
    if (tete) anglesProduit(t.rotTete, M, tete);
    t.faitG.fill(0); t.faitF.fill(0);
    const ca = retro ? Math.cos(ev.cap) : 0, sa = retro ? Math.sin(ev.cap) : 0;
    const borne = retro && Math.abs(px) < LOIN_RETRO && Math.abs(pz) < LOIN_RETRO;   // arrondis de px + a − px négligeables
    const n = train ? train.length : t.n;
    for (let index = 0; index < n; index++) {
      const i = train ? train[index] : index;
      if (!t.profilNez && t.renforts && t.renforts[i]) continue;
      if (t.appuis && t.appuis[i]) {
        // La géométrie de secours est utile au loin. Les disques imbriqués
        // ne doivent pas doubler les ombres analytiques des voitures proches.
        if (contactSol >= .998) continue;
        const disque = t.appuis[i];
        disque.objet.alpha = disque.alpha * (1 - contactSol);
      }
      if (sansPilote && (t.tete[i] || t.buste[i])) continue;
      if (t.tete[i] && t.cockpit && ev.pilote) continue;
      if (detailRoues > t.detailRoueMax[i]) continue;
      if ((t.lent[i] === 1 && v > VITESSE_FLOU) || (t.vite[i] === 1 && !(v > VITESSE_FLOU))) continue;
      const roue = t.roue[i];
      const usureRoue = t.usureRoue[i];
      if (usureRoue > 1 && !t.pneusActifs[roue]) continue;
      // Chantier 3 : une roue détachée (degats.roues[i]) n'est plus dessinée
      if (roue >= 0 && roues && roues[roue]) continue;
      const k = 3 * i;
      const ancre = t.ancres[i];
      let a = 0, b = 0, c = 0, X = 0, Y = 0, Z = 0;
      if (ancre) {
        if (ancre.epoque !== t.pose.epoque) placerAncre(t.pose, ancre);
        const av = ancre.v; X = av[6]; Y = av[7]; Z = av[8];
      } else {
        let x = origines[k], y = origines[k + 1], z = origines[k + 2];
        if (t.tete[i]) {
          t.objets[i].r = tete ? t.rotTete : t.fixe[i] ? t.fixe[i].r : t.rotM;
          if (tete) {
            const dx = x - PILOTE_COU[0], dy = y - PILOTE_COU[1], dz = z - PILOTE_COU[2];
            x = PILOTE_COU[0] + tete[0] * dx + tete[3] * dy + tete[6] * dz;
            y = PILOTE_COU[1] + tete[1] * dx + tete[4] * dy + tete[7] * dz;
            z = PILOTE_COU[2] + tete[2] * dx + tete[5] * dy + tete[8] * dz;
          }
        }
        a = M[0] * x + M[3] * y + M[6] * z; b = M[1] * x + M[4] * y + M[7] * z; c = M[2] * x + M[5] * y + M[8] * z;
      }
      if (!ancre || t.decale[i]) {
        // `decale` place la pièce hors de l'axe, dans le repère de la roue ; `rebond` (m, par roue) : course de
        // suspension sur les bosses, purement visuelle
        if (t.decale[i] === 1) {
          if (ancre) { const av = ancre.v; a = av[3]; b = av[4]; c = av[5]; }
          const g = t.groupe[i];
          if (t.faitG[g.n] === 0) {
            if (borne) {
              const marge = t.portee[i] + (rebond ? Math.abs(rebond[roue] || 0) : 0) + MARGE_RETRO, xc = a * ca + c * sa, zc = c * ca - a * sa;
              if (Math.abs(xc - X_ARRIERE) >= .5 + marge || Math.abs(zc) <= .55 - marge) continue;
            }
            tournerRoue(g, t.pose, ev); t.faitG[g.n] = 1;
          }
          const R = g.R, dx = t.d[k], dy = t.d[k + 1], dz = t.d[k + 2];
          a = a + (R[0] * dx + R[3] * dy + R[6] * dz); b = b + (R[1] * dx + R[4] * dy + R[7] * dz); c = c + (R[2] * dx + R[5] * dy + R[8] * dz);
        }
        if (roue >= 0 && rebond) { const h = rebond[roue] || 0; a = a + M[3] * h; b = b + M[4] * h; c = c + M[5] * h; }
        X = px + a; Y = py + b; Z = pz + c;
      }
      if (retro) {
        const dx = X - px, dz = Z - pz, xc = dx * ca + dz * sa, zc = dz * ca - dx * sa;
        if (!(Math.abs(xc - X_ARRIERE) < .5 && Math.abs(zc) > .55)) continue;
      }
      if (roue >= 0) { const g = t.groupe[i]; if (t.faitG[g.n] === 0) { tournerRoue(g, t.pose, ev); t.faitG[g.n] = 1; } }
      else { const f = t.fixe[i]; if (f !== null && t.faitF[f.n] === 0) { tournerFixe(f, t.pose); t.faitF[f.n] = 1; } }
      const objet = t.objets[i], p = objet.p;
      const variantes = t.formesRoues[i];
      if (variantes) {
        const surfaces = t.formesUsees[i], f = surfaces && detailRoues < 2 && t.pneusActifs[roue] ? surfaces[detailRoues] : variantes[detailRoues];
        objet.shape = f.nom;
        if (usureRoue === 5) {
          // Le fond remonte vers le sommet des pavés, sans atteindre celui-ci : au moins 16 % de creux.
          const rayon = ROUES[roue].r, radial = (rayon - t.profondeur[i] * (1 - .84 * t.pneusCourants[roue * 15])) / (rayon - t.profondeur[i]);
          objet.s[0] = f.taille[0] * radial; objet.s[1] = f.taille[1]; objet.s[2] = f.taille[2] * radial;
        } else objet.s = f.taille;
      }
      if (usureRoue) {
        const j = roue * 15 + (usureRoue === 5 ? 1 : (usureRoue - 1) * 3 + 1), color = objet.color, valeurs = t.pneusCourants;
        color[0] = valeurs[j]; color[1] = valeurs[j + 1]; color[2] = valeurs[j + 2];
      }
      p[0] = X; p[1] = Y; p[2] = Z;
      sortie.push(objet);
    }
  }
  // Voiture posée sans pilote : pilote sorti de sa voiture en feu au box
  // (src/equipe-stands.js ; jeu.js le dit dans ev.pilote.dehors)
  function sansPilote(mod, ev) { return !!(ev && ev.pilote && ev.pilote.dehors); }
  // options = { simple, detail, rouesDetail, casse, roues, cockpit, overlay } ; rouesDetail : 0/1/2/3 = 96/64/32/16
  // segments, choisi par caméra avec detailRouesPour ; sans indication, suit le niveau de la voiture.
  // detail ('complet', 'moyen' ou 'simple', voir
  // detailPour) l'emporte sur simple quand il est donné. Rend l'attitude de la caisse (valable jusqu'à la pose
  // Voiture posée sans pilote : pilote sorti de sa voiture en feu au box.
  // suivante de cette voiture).
  function poser(mod, ev, sortie, options) {
    const o = options || SANS_OPTIONS, e = etatRendu(mod);
    const detail = o.detail !== undefined ? o.detail : o.simple ? 'simple' : 'complet';
    const li = o.casse ? EPAVE : detail === 'simple' ? SIMPLES : detail === 'moyen' ? MOYENS : CORPS;
    const t = tableDe(e, mod, li, (o.overlay ? 1 : 0) + (o.cockpit ? 2 : 0));
    const M = actualiserPose(e.pose, ev);
    const detailRoues = o.rouesDetail === undefined ? li === SIMPLES ? 3 : li === MOYENS ? 2 : 0 : Math.max(0, Math.min(3, o.rouesDetail | 0));
    const pilote = !o.cockpit && !o.casse ? e.pilote : null, sans = sansPilote(mod, ev);
    if (pilote) preparerPiloteExterieur(pilote, ev.pilote || POSTE_NEUTRE);
    poserTable(t, M, ev, sortie, o.roues, false, detailRoues, pilote ? pilote.tete : null, sans, null, o);
    if (pilote) poserPiloteExterieur(pilote, li * 2 + (o.overlay ? 1 : 0), M, ev, sortie, false, sans);
    return imbriquee(e.M3, M);
  }
  // Rétroviseurs (jeu.js, majGlaces) : de la voiture suivie, vue de dehors, la glace ne garde que ce qui passe le
  // filtre de jeu.js, près de l'essieu arrière et hors de la caisse (|z| > 0,55 dans le repère du cap) : les pièces des
  // roues arrière, et d'autres quand la voiture se retourne (saut, tonneau). Même sortie que poser suivi de ce filtre,
  // pour toute attitude, sans pousser puis retirer aussitôt le reste de la caisse ni calculer ses rotations.
  // options = { roues, casse }, comme pour poser.
  function poserRetro(mod, ev, sortie, options) {
    const o = options || SANS_OPTIONS, e = etatRendu(mod);
    const t = tableRetro(e, mod, o.casse ? EPAVE : CORPS);
    const M = actualiserPose(e.pose, ev);
    const pilote = !o.casse ? e.pilote : null, sans = sansPilote(mod, ev);
    if (pilote) preparerPiloteExterieur(pilote, ev.pilote || POSTE_NEUTRE);
    poserTable(t, M, ev, sortie, o.roues, true, o.rouesDetail === undefined ? 0 : Math.max(0, Math.min(3, o.rouesDetail | 0)), pilote ? pilote.tete : null, sans);
    if (pilote) poserPiloteExterieur(pilote, 8, M, ev, sortie, true, sans);
    return imbriquee(e.M3, M);
  }
  // Niveau de détail d'une voiture à l'écran. d2 : carré de sa distance horizontale à la caméra (m²) ; t : tangente du
  // demi-champ vertical de la caméra (jeu.js : Math.tan(clamp(cam.fov, 10, 110) * Math.PI / 360)) ; hauteur : hauteur
  // de la toile en pixels ; facteur (1 par défaut ; sous 1, allège) : rapproche le seuil du modèle complet.
  // « complet » jusqu'au seuil de jeu.js (170 m à 41,6° de champ, au prorata du champ), fois facteur : avec facteur 1,
  // la même décision au bit près. Au-delà, « moyen » tant que la voiture, longue de 4,53 m, couvre encore 30 pixels de
  // la toile (critère d'écran : il ne dépend pas de facteur), « simple » ensuite. Sans hauteur (ou 0), aucune bande
  // moyenne : la décision de jeu.js telle quelle.
  const COMPLET_TAN = 170 * Math.tan(20.8 * Math.PI / 180), LONGUEUR = 4.53, PIXELS_MOYEN = 30;
  function detailPour(d2, t, hauteur, facteur) {
    const complet = facteur > 0 ? COMPLET_TAN / t * facteur : COMPLET_TAN / t;
    if (!(d2 > complet * complet)) return 'complet';
    const moyen = LONGUEUR * hauteur / (2 * t * PIXELS_MOYEN);
    return d2 <= moyen * moyen ? 'moyen' : 'simple';
  }
  // Taille du plus grand pneu à l'écran. Les seuils gardent une erreur de corde inférieure à 0,5 px ; une marge
  // de 15 % évite les bascules répétées. L'état précédent appartient à la caméra (jamais partagé entre les vues).
  function detailRouesPour(d2, t, hauteur, precedent) {
    const rayonPixels = ROUES[2].r * hauteur / (2 * Math.max(.001, t) * Math.sqrt(Math.max(.01, d2)));
    const limites = LIMITES_ROUE_PIXELS;
    let niveau = rayonPixels > limites[1] ? 0 : rayonPixels > limites[2] ? 1 : rayonPixels > limites[3] ? 2 : 3;
    if (precedent >= 0 && precedent <= 3) {
      if (niveau > precedent && rayonPixels > limites[precedent + 1] * .85) niveau = precedent;
      if (niveau < precedent && rayonPixels < limites[precedent] * 1.15) niveau = precedent;
    }
    return niveau;
  }
  // Distance minorée à la roue la plus proche, dans les trois dimensions. Le cap, la pente, le roulis et
  // la suspension déplacent les centres ; retrancher le rayon maximal garde du détail sur le bord proche du pneu.
  // Le LOD ajoute la course au rayon avant la rotation. Garder ses centres propres, communs aux
  // caméras pour cette pose ; seule la distance à leur œil varie, y compris au seuil d'hystérésis.
  const M_DISTANCE_ROUES = new Float64Array(9), CENTRES_DISTANCE_ROUES = new Float64Array(12);
  function placerCentresLOD(centres, M, ev) {
    const p = ev.p, rebond = ev.rebond;
    for (let i = 0; i < ROUES.length; i++) {
      const w = ROUES[i], y = w.r + (rebond ? rebond[i] || 0 : 0), k = i * 3;
      centres[k] = p[0] + M[0] * w.x + M[3] * y + M[6] * w.z;
      centres[k + 1] = p[1] + M[1] * w.x + M[4] * y + M[7] * w.z;
      centres[k + 2] = p[2] + M[2] * w.x + M[5] * y + M[8] * w.z;
    }
  }
  function distanceRoues2(ev, camera, mod) {
    let centres = CENTRES_DISTANCE_ROUES;
    if (mod) {
      const pose = etatRendu(mod).pose, M = actualiserPose(pose, ev);
      centres = pose.centresLOD;
      if (pose.epoqueLOD !== pose.epoque) {
        placerCentresLOD(centres, M, ev);
        pose.epoqueLOD = pose.epoque;
      }
    } else placerCentresLOD(centres, attitudeDans(M_DISTANCE_ROUES, ev), ev);
    let distance2 = Infinity;
    for (let k = 0; k < centres.length; k += 3) {
      const x = centres[k] - camera[0], h = centres[k + 1] - camera[1], z = centres[k + 2] - camera[2];
      distance2 = Math.min(distance2, x * x + h * h + z * z);
    }
    const distance = Math.max(.1, Math.sqrt(distance2) - ROUES[2].r);
    return distance * distance;
  }

  // ---------------------------------------------------------------- cockpit
  // Centre des yeux neutres du pilote dans le repère voiture, mesuré sur le modèle HUMAIN.
  // Ce point règle uniquement la caméra : il ne déplace ni ne redimensionne les pièces de l'habitacle.
  const OEIL = [.595, .886, 0];
  const POSTE_NEUTRE = Object.freeze({ volant: 0, rapport: 0, rapportAvant: 0, passage: 1, regime: 0, kmh: 0 });
  // Échelle de construction commune des commandes. Les coordonnées de leur dessin sont converties une fois
  // en mètres, autour de l'ancrage du volant dans la cellule. Les deux vues posent ces mêmes coordonnées.
  const K = .9, VOLANT_MONDE = POSTE_126CK.volant;
  // Géométrie de construction de la jante, avant conversion commune en mètres. Le haut s'écarte du pilote ;
  // mains à neuf et trois heures, avec l'axe de prise perpendiculaire à la jante.
  // Le cadrage depuis le siège se règle dans jeu.js, jamais en déformant ces pièces.
  // La face regarde vers le pilote et légèrement vers le haut ; la colonne descend vers la crémaillère.
  const VOLANT = { centre: [.88, -.244, 0], rayon: .14, inclinaison: .12, course: 1.6, prise: Math.PI / 2 };
  const ORIGINE_HABITACLE = VOLANT_MONDE.map((v, i) => v - K * VOLANT.centre[i]);
  // La planche a son propre ancrage métrique : avancer/abaisser la direction ne doit ni la rapprocher des yeux
  // ni l'entraîner sous l'écran. Les trois vues utilisent la même conversion dans le repère de construction.
  const PLANCHE_MONDE = POSTE_126CK.planche, PENTE_PLANCHE = .22;
  const PLANCHE = PLANCHE_MONDE.map((v, i) => (v - ORIGINE_HABITACLE[i]) / K);
  const COUDE = [.50, -.68, .19];              // repli statique pour les anciennes poses sans état pilote
  const LEVIER = [.818, -.27, .262];           // pommeau du levier de vitesses, à droite du volant, au point mort
  const REGIME_LAMPE = 12000;                  // la lampe de la casquette s'allume : il est temps de monter un rapport
  // Afficheurs à sept segments : a en haut, puis b, c, d, e, f dans le sens des aiguilles d'une montre, g au milieu.
  const SEGMENTS = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', N: 'ceg', R: 'abefg', '-': 'g' };
  const AMBRE = [1, .56, .12], ETEINT = [.09, .035, .02];
  // Formes libres des commandes, dans le repère de construction (voir K), commun à toutes les vues.
  // (x : vers la droite, y : vers le haut de la planche, z : vers le pilote) ; jante et branches dans celui du volant
  // (x : vers le haut de la jante, y : vers le pilote, z : vers la droite de la jante).
  {
    const R = VOLANT.rayon, e = R / .105;
    // Poste 126 CK, vues 16/36 : trois cadrans groupés sur un support compact derrière la jante.
    // Le bord reste arrondi, sans la grande arche haute du candidat précédent.
    const bord = [[-.166, .025], [-.146, .067], [-.100, .088], [0, .096],
      [.100, .088], [.146, .067], [.166, .025]];
    forme('planche', C.carene(bord.map(([x, haut]) => ({ x, y0: -.066, y1: haut, l: .007, n: 6 })), { cotes: 24, pas: 3 }));
    forme('casquette', C.carene(bord.map(([x, haut]) => ({ x, y0: haut + .002, y1: haut + .007, l: .010, n: 3, z: .008 })), { cotes: 20, pas: 3 }));
    // Bague sertie ouverte au centre. Les deux tailles conservent la même largeur de lèvre.
    for (const [nom, diametre] of [['compte-tours', .095], ['auxiliaire', .055]]) {
      const r = diametre / 2;
      forme('lunette-' + nom, revolutionRoue([
        [.005, r + .001], [.005, r + .004], [.007, r + .005], [.015, r + .005],
        [.018, r + .003], [.018, r - .0005], [.015, r - .0015], [.013, r + .001]
      ], 32, false));
    }
    // Même périmètre à 32 côtés que la bague dans tous les LOD, y compris au niveau léger.
    const disque = C.carene([-.5,.5].map(x => ({ x, y0: -.5, y1: .5, l: .5, n: 2 })), { cotes: 32, pas: 1 });
    forme('fond-cadran', C.transformer(disque, [[0,1,0],[1,0,0],[0,0,-1]]));
    // Diffuseur d'une barrette LED, biseaux visibles dans le plan de lecture.
    const contour = [[-.5, 0], [-.36, -.5], [.36, -.5], [.5, 0], [.36, .5], [-.36, .5]];
    const avant = contour.map(([x,y]) => [x,y,.5]), arriere = contour.map(([x,y]) => [x,y,-.5]), led = [];
    const faceLed = (a,b,c,n) => led.push([a,b,c,n,n,n]);
    for (let i = 1; i < contour.length-1; i++) {
      faceLed(avant[0], avant[i], avant[i+1], [0,0,1]);
      faceLed(arriere[0], arriere[i+1], arriere[i], [0,0,-1]);
    }
    for (let i = 0; i < contour.length; i++) {
      const j = (i+1) % contour.length, dx = contour[j][0]-contour[i][0], dy = contour[j][1]-contour[i][1];
      const longueur = Math.hypot(dx,dy), n = [dy/longueur,-dx/longueur,0];
      faceLed(arriere[i],arriere[j],avant[j],n);
      faceLed(arriere[i],avant[j],avant[i],n);
    }
    forme('segment-led', led);
    const cercleVolant = Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12; return [R * Math.cos(a), 0, R * Math.sin(a)]; });
    forme('jante', C.tube(cercleVolant, .0225 * e / 2, { cotes: 10, ferme: true, pas: 2 }));
    // Garder le centre ouvert entre les doigts, même pour la voiture lointaine.
    forme('jante-simple', C.tube(cercleVolant, .0225 * e / 2, { cotes: 8, ferme: true, pas: 1 }));
    // Photo réelle fournie : branches noires pleines, légèrement effilées vers la jante.
    const branche = C.carene([{ x: .028 * e, y0: -.003, y1: .003, l: .016 * e, n: 4 },
      { x: .070 * e, y0: -.003, y1: .003, l: .014 * e, n: 4 },
      { x: R * .98, y0: -.003, y1: .003, l: .0115 * e, n: 4 }], { cotes: 12, pas: 2 });
    const autourY = a => [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)]];
    forme('branches', [].concat(...[-Math.PI / 2 - .46, Math.PI / 2 + .46, Math.PI].map(a => C.transformer(branche, autourY(a)))));
    // Coussin circulaire épais, distinct du petit moyeu métallique de la variante RenderBlade.
    // La révolution en 48 côtés évite une tête hexagonale ; face centrale sobre, sans emblème importé.
    const coussin = [[-.010, .031], [-.004, .039], [.005, .040], [.018, .0385], [.026, .030]];
    forme('moyeu-capitonne', C.transformer(C.carene(coussin.map(([x, r]) =>
      ({ x, y0: -r * e, y1: r * e, l: r * e, n: 2 })), { cotes: 48, pas: 2 }), [[0, 1, 0], [1, 0, 0], [0, 0, -1]]));
  }
  // Mains : le maillage de src/main.js (main droite, taille réelle, repère de la prise) et son miroir pour la gauche
  // Patrons de combinaison, cuits une seule fois. L'axe y va du haut du bras
  // vers son extrémité. Les plis obliques changent la normale sous l'éclairage.
  function manchePilote(nom, profil, amplitude, cycles, N = 14, H = 12) {
    const faces = [], anneaux = [];
    const rayon = C.monotone(profil);
    for (let j = 0; j <= H; j++) {
      const t = j / H, ring = [];
      for (let k = 0; k < N; k++) {
        const a = 2 * Math.PI * k / N, bord = Math.sin(Math.PI * t);
        const fronce = Math.cos(cycles * t * 2 * Math.PI + 1.6 * Math.sin(a) + .5 * Math.cos(2 * a));
        const r = .49 * rayon(t * (profil.length - 1)) * (1 - amplitude * bord * (1 + fronce));
        ring.push([r * Math.cos(a), t - .5, r * Math.sin(a) * (.92 + .04 * t)]);
      }
      anneaux.push(ring);
      if (!j) continue;
      const prev = anneaux[j - 1];
      for (let k = 0; k < N; k++) {
        const l = (k + 1) % N;
        faces.push([prev[k], ring[k], ring[l]], [prev[k], ring[l], prev[l]]);
      }
    }
    for (let k = 0; k < N; k++) {
      const l = (k + 1) % N;
      faces.push([[0, -.5, 0], anneaux[0][k], anneaux[0][l]],
        [[0, .5, 0], anneaux[H][l], anneaux[H][k]]);
    }
    return forme(nom, C.lisser(faces, 62), { lo: [-.5,-.5,-.5], hi: [.5,.5,.5] }).nom;
  }
  const MANCHE_PLI = manchePilote('manche-plis', [.86,.96,1,.92], .048, 1.2, 12, 5);

  const ETAPES_MAIN = 12;
  function patronGant(cote,phase,geste=0) {
    const f=B.main.peauCourse(cote,phase,geste),nom=f.shape.slice('bitume-'.length);
    if(!FORMES[nom]) FORMES[nom]={nom:f.shape,centre:f.centre,taille:f.taille,tri:f.tri,triangles:f.tri.length};
    return nom;
  }
  const prises = cote => Array.from({length:ETAPES_MAIN+1},(_,n)=>patronGant(cote,n/ETAPES_MAIN));
  const PRISES_MAIN=prises(1), PRISES_GAUCHE=prises(-1), GESTES_MAIN={};
  for(const [geste,id] of [['majeur',1],['poing',2],['salut',3]]) {
    const poses=cote=>Array.from({length:ETAPES_MAIN+1},(_,n)=>patronGant(cote,n/ETAPES_MAIN,id));
    GESTES_MAIN[geste]={d:poses(1),g:poses(-1)};
  }
  const FORMES_EXPRESSIONS = [...new Set([...PRISES_MAIN, ...PRISES_GAUCHE, ...Object.values(GESTES_MAIN).flatMap(g => [...g.d, ...g.g])])];
  // Appel sous le voile : les sommets sont déjà dans le buffer GPU global, mais chaque packer d'instances
  // prépare aussi ici ses groupes de formes (vue extérieure et overlay), avant le premier geste en démo.
  function preparerExpressions(sortie, p) {
    const mat = B.cockpitMatieres ? B.cockpitMatieres.tissu : TISSU;
    for (const nom of FORMES_EXPRESSIONS) for (const overlay of [false, true]) {
      const f = FORMES[nom];
      sortie.push({ shape: f.nom, p: Array.from(p), s: f.taille.map(v => v * K * ECHELLE_GANT), r: [0, 0, 0], mat, color: B.main.couleurGant, surface: 'object', overlay });
    }
    return FORMES_EXPRESSIONS.length * 2;
  }
  // Courbes de l'habitacle, écrites en place dans habitacle et majVolant (aucun appel par pose) : borner(x, a, b) vaut
  // x < a ? a : x > b ? b : x ; lisse(a, b, x) vaut u·u·(3 − 2u), u = borner((x − a) / (b − a), 0, 1). Position du
  // pommeau selon le rapport n, grille en H (impairs vers l'avant, pairs vers l'arrière ; 1-2 à gauche) : pour n > 0,
  // ((n % 2 ? 1 : −1)·0,024 ; (⌊(n − 1) / 2⌋ − 1)·0,017), sinon (0 ; 0).

  // etat = { regime (tr/min), volant (−1 à 1), rapport (0 = point mort, −1 = marche arrière), kmh (vitesse affichée),
  //          passage (0 à 1 : avancement du changement de rapport en cours, 1 ou absent : aucun), rapportAvant,
  //          derriere ([{ x, z, couleur }] : rivaux dans le repère de la voiture, du plus proche au plus loin),
  //          ciel, brume (couleurs du jour, pour les glaces des rétroviseurs) }
  function cockpit(mod, ev, sortie, etat) {
    const e = etatRendu(mod), M = actualiserPose(e.pose, ev);
    // Poste de pilotage FerroView (src/poste-pilotage.js) : remplace caisse et habitacle dans cette vue seulement.
    if (etat.poste && B.postePilotage && B.postePilotage.pour(mod)) {
      const poste = e.poste || (e.poste = B.postePilotage.creer(mod.livree, mod));
      if (poste.train && !etat.casse) {
        // La variante siège a ses propres objets, déjà liés au changement
        // de pneus du stand. Garder les indices de cette table uniquement.
        const t = tableDe(e, mod, CORPS, 2);
        if (!t.avant) {
          t.avant = [];
          for (let i = 0; i < t.n; i++) {
            if (t.roue[i] === 0 || t.roue[i] === 1 ||
                /^bitume-robe-(bras|rotules|fonds)$/.test(t.objets[i].shape)) t.avant.push(i);
          }
        }
        poserTable(t, M, ev, sortie, etat.roues, false, 0, null, false, t.avant);
      }
      B.postePilotage.poser(poste, M, ev, sortie, etat, e.pneusService && e.pneusService.type || mod.livree.pneus);
      return imbriquee(e.M3, M);
    }
    if (ev.pilote) preparerPiloteExterieur(e.pilote, ev.pilote);
    poserTable(tableDe(e, mod, etat.casse ? EPAVE : CORPS, 3), M, ev, sortie, etat.roues, false,
      etat.rouesDetail === undefined ? 0 : Math.max(0, Math.min(3, etat.rouesDetail | 0)), ev.pilote ? e.pilote.tete : null, sansPilote(mod, ev));
    const H = e.habitacle || (e.habitacle = construireHabitacle(mod));
    const articule = true;
    H.sansPilote = sansPilote(mod, ev);
    if (H.piloteReel !== articule) { H.piloteReel = articule; H.pret = false; }
    habitacle(H, M, ev, sortie, etat);
    poserPiloteExterieur(e.pilote, 10, M, ev, sortie, false, H.sansPilote);
    return imbriquee(e.M3, M);
  }

  // ---------------------------------------------------------------- habitacle de la vue cockpit
  // Repères du volant : plan incliné face au pilote (WU vers le haut de la jante, WN vers le pilote), rotation phi ;
  // repère de la planche : PU vers son haut, PN vers le pilote.
  const TAU = VOLANT.inclinaison, CV = VOLANT.centre, RV = VOLANT.rayon, E_VOLANT = RV / .105, PRISE = VOLANT.prise;
  const WN = [-Math.cos(TAU), Math.sin(TAU), 0], WU = [Math.sin(TAU), Math.cos(TAU), 0], WR = [0, 0, 1];
  const PN = [-Math.cos(PENTE_PLANCHE), Math.sin(PENTE_PLANCHE), 0], PU = [Math.sin(PENTE_PLANCHE), Math.cos(PENTE_PLANCHE), 0];
  const BRANCHES = CV.map((v, k) => v + WN[k] * -.004);
  const PIED = [LEVIER[0], LEVIER[1] - .14, LEVIER[2] + .012], ECHELLE = RV / B.main.JANTE.R, ECHELLE_GANT = RV/.1525;
  // Raccord et direction de la manche dans le patron commun, ramenés aux unités de localDans.
  const VERS_A=[.108*Math.cos(.64),-.108*Math.sin(.64),-.027].map(v=>v*ECHELLE_GANT/ECHELLE);
  const VERS_B=[.132*Math.cos(.64),-.132*Math.sin(.64),-.027].map(v=>v*ECHELLE_GANT/ECHELLE);
  const LAMPE_ALLUMEE = [1, .13, .04], LAMPE_ETEINTE = [.20, .03, .02], ALERTE = [1, .14, .05], TEMOIN_ETEINT = [.2, .03, .02];
  const CIEL = [.66, .77, .88], BRUME = [.62, .70, .76], PERSONNE = Object.freeze([]);
  // Segments allumés d'un caractère des afficheurs : bit s pour le segment LETTRES[s]
  const LETTRES = 'abcdefg';
  function masqueTexte(texte) {
    const seg = SEGMENTS[texte] || '';
    let m = 0;
    for (let s = 0; s < 7; s++) if (seg.includes(LETTRES[s])) m |= 1 << s;
    return m;
  }
  const MASQUE_CHIFFRE = Array.from({ length: 10 }, (_, d) => masqueTexte(String(d))), MASQUE_R = masqueTexte('R'), MASQUE_N = masqueTexte('N');
  // rapport affiché (R, N ou son numéro), sans chaîne neuve pour les rapports de 1 à 9
  function masqueRapport(r) {
    if (r < 0) return MASQUE_R;
    if (r > 0) return typeof r === 'number' && r <= 9 && Math.floor(r) === r ? MASQUE_CHIFFRE[r] : masqueTexte(String(r));
    return MASQUE_N;
  }

  // L'habitacle d'une voiture : les pièces de la vue cockpit dans l'ordre où elles sont posées, chacune avec son objet
  // de rendu, sa place dans le repère de la voiture (o) et son repère de rotation (rep, null : celui de la caisse).
  // Planche, cadrans, interrupteurs, boîtiers et pattes des rétroviseurs ne bougent pas : calculés ici, une fois.
  // À chaque pose ne changent que les aiguilles, la lampe et le témoin d'alerte, les segments des afficheurs (matière,
  // couleur, émission), le fond et les voitures des glaces ; volant, levier et mains seulement quand le braquage, le
  // passage ou les rapports changent (majVolant). Ce qui est gardé d'une pose à l'autre est recalculé, quand il
  // change, par les mêmes opérations dans le même ordre : l'image ne dépend pas de ce qui a été gardé.
  function construireHabitacle(mod) {
    const liv = mod.livree, c1 = liv.couleur, c2 = liv.seconde || BLANC;
    // Couleur email1 lue sur derives-avant, qui la garde (la fleche est passee a l'inox poli au lot 4) :
    // les boitiers des retroviseurs restent aux couleurs de l'équipe (mission, lot 4).
    const email = mod.corps.find(p => p.shape === FORMES['derives-avant'].nom)?.color || c1;
    const H = { rotM: trois(), epoque: 0, c2, pret: false, cle: new Float64Array(10), planche: [], lampe: null, alerte: null, aiguilles: [],
      rapport: null, diagonale: null, vitesse: [], volant: [], rJante: null, jante: null, branches: null, rCaches: null, caches: [], vis: [],
      ruban: null, moyeu: [], supportVolant: [], tige: null, pommeau: null, mains: null, glaces: [],
      piloteReel: false, sansPilote: false, articulations: new Float64Array(18), instrumentsPrets: false, instrumentsCle: new Float64Array(4) };
    const reperes = [];
    const repere = m => {   // repère fixe, partagé par les pièces de même rotation
      const f = aplatir(m);
      let r = reperes.find(x => memes(x.m, f));
      if (!r) reperes.push(r = { m: f, r: trois(), epoque: -1 });
      return r;
    };
    const libre = () => ({ m: new Float64Array(9), r: trois(), epoque: -1 });   // repère recalculé (aiguilles, volant, mains)
    const emplacement = (shape, s, mat, color, m, emissive) => {
      const rep = m === null || m === undefined ? null : Array.isArray(m) ? repere(m) : m;
      return { objet: { shape, p: trois(), s, r: rep ? rep.r : H.rotM, mat, color, overlay: true, surface: 'object', emissive }, o: new Float64Array(3), rep };
    };
    const reduite = s => { const q = trois(); q[0] = s[0] * K; q[1] = s[1] * K; q[2] = s[2] * K; return q; };
    // mettre : dessin converti dans le repère métrique commun ; dans : pièce déjà définie en mètres
    const mettre = (shape, v, s, mat, color, m, emissive) => { const e = emplacement(shape, reduite(s), mat, color, m, emissive); if (v) { e.o[0] = v[0]; e.o[1] = v[1]; e.o[2] = v[2]; versVoiture(e.o); } return e; };
    const dans = (shape, o, s, mat, color, m) => { const e = emplacement(shape, s, mat, color, m, undefined); if (o) { e.o[0] = o[0]; e.o[1] = o[1]; e.o[2] = o[2]; } return e; };
    const cadre = [WR, PU, PN], rond = [PU, PN, WR], plat = [PN.map(v => -v), PU, WR];
    const plus = (a, ...termes) => a.map((v, k) => termes.reduce((s, [d, f]) => s + d[k] * f, v));
    const cap = b => PU.map((v, k) => v * Math.cos(b) + WR[k] * Math.sin(b));           // direction dans le plan de la planche
    const sur = (a, b, d) => plus(PLANCHE, [WR, a], [PU, b], [PN, d]);                 // point de la planche : droite, haut, vers le pilote
    const trait = (centre, b, rayon, long, large, mat, color, emissive) => { const d = cap(b); return mettre('box', plus(centre, [d, rayon]), [long, .002, large], mat, color, [d, PN, croix(d, PN)], emissive); };
    const posee = (nom, origine, m, mat, color) => { const f = FORMES[nom]; return mettre(f.nom, plus(origine, [m[0], f.centre[0]], [m[1], f.centre[1]], [m[2], f.centre[2]]), f.taille, mat, color, m); };

    // Planche : tôle sombre, vis des coins, casquette noire, lampe de régime, fenêtres des afficheurs
    const L = H.planche;
    L.push(posee('planche', PLANCHE, cadre, MAT, [.025, .026, .029]));
    for (const a of [-.152, .152]) for (const b of [-.052, .008]) L.push(mettre('cylinder', sur(a, b, .0095), [.006, .004, .006], METAL_MAT, [.22, .22, .23], rond));
    L.push(posee('casquette', PLANCHE, cadre, PLASTIQUE, NOIR));
    L.push(mettre('cylinder', sur(-.148, .016, .015), [.025, .008, .025], PLASTIQUE, NOIR, rond));
    L.push(H.lampe = mettre('sphere', sur(-.148, .016, .021), [.018, .018, .018], 5, LAMPE_ETEINTE, null));
    const ligneAfficheurs = -.047, xRapport = -.125, xVitesse = .109;
    L.push(mettre('box', sur(xRapport, ligneAfficheurs, .0085), [.004, .033, .026], LAQUE, [.012, .012, .014], plat));
    L.push(mettre('box', sur(xVitesse, ligneAfficheurs, .0085), [.004, .030, .068], LAQUE, [.012, .012, .014], plat));
    // cadrans : lunette, fond, graduations, aiguille (place et repère recalculés), cache central
    const cadran = (a, b, d, fond) => {
      // Lunette sertie (disque métallique) puis fond mat : deux cylindres réels par cadran,
      // mesurables par les vérifications cockpit-mecanique et instruments-cadrans.
      L.push(mettre('cylinder', sur(a, b, .009), [d + .010, .008, d + .010], METAL_MAT, ARGENT, rond),
        mettre('cylinder', sur(a, b, .012), [d, .006, d], MAT, fond, rond));
      return sur(a, b, .016);
    };
    const aiguille = (centre, rayon, long, large, emissive) => { const e = mettre('box', null, [long, .002, large], 5, [1, .40, .08], libre(), emissive); e.centre = centre; e.rayon = rayon; H.aiguilles.push(e); L.push(e); };
    const tours = cadran(0, .050, .095, [.02, .02, .022]);
    for (let g = 0; g <= 13; g++) {
      const long = g % 2 ? .006 : .010, rouge = g >= 12;
      L.push(trait(tours, -2.36 + 4.72 * g / 13, .044 - long / 2, long, .0028, rouge ? 5 : TISSU, rouge ? [1, .1, .05] : IVOIRE, rouge ? .5 : undefined));
    }
    aiguille(plus(tours, [PN, .0045]), .014, .037, .0036, .9);
    L.push(mettre('cylinder', plus(tours, [PN, .0045]), [.016, .009, .016], METAL_MAT, ARGENT, rond));
    for (const a of [-.089, .089]) {
      const centre = cadran(a, .008, .055, [.02, .02, .022]);
      for (let g = 0; g < 5; g++) L.push(trait(centre, -1.2 + .6 * g, .0155, .005, .0022, TISSU, IVOIRE));
      aiguille(plus(centre, [PN, .0045]), .008, .017, .0026, .7);
      L.push(mettre('cylinder', plus(centre, [PN, .004]), [.008, .008, .008], METAL_MAT, ARGENT, rond));
    }
    for (const a of [-.046, -.034]) L.push(mettre('cylinder', sur(a, -.043, .011), [.010, .006, .010], METAL_MAT, ARGENT, rond), mettre('box', sur(a, -.039, .019), [.003, .011, .003], METAL_MAT, ARGENT, cadre));
    const voyant = (a, b, couleur, force) => { L.push(mettre('cylinder', sur(a, b, .012), [.0125, .005, .0125], METAL_MAT, [.32, .32, .34], rond)); const e = mettre('sphere', sur(a, b, .016), [.009, .009, .009], 5, couleur, null, force); L.push(e); return e; };
    voyant(.032, -.043, [.14, .9, .3], 1.1);                 // contact : toujours allumé
    H.alerte = voyant(.050, -.043, TEMOIN_ETEINT, undefined);
    // Afficheurs à sept segments : rapport (et sa diagonale pour R), trois chiffres de vitesse
    const barrette = (centre, x, y, dx, dy, longueur, largeur, mat, couleur, emission) => {
      const axe = WR.map((v,k) => v*dx + PU[k]*dy);
      return mettre(FORMES['segment-led'].nom, plus(centre,[WR,x],[PU,y],[PN,.0123]),
        [longueur,largeur,.004], mat,couleur,[axe,croix(PN,axe),PN],emission);
    };
    const chiffre = (centre, h) => {
      const l = h * .56, t = h * .13;
      const horizontale = y => barrette(centre,0,y,1,0,l-1.15*t,t,MAT,ETEINT);
      const verticale = (x,y) => barrette(centre,x,y,0,1,h/2-1.15*t,t,MAT,ETEINT);
      return [horizontale(h/2), verticale(l/2,h/4), verticale(l/2,-h/4), horizontale(-h/2),
        verticale(-l/2,-h/4), verticale(-l/2,h/4), horizontale(0)];
    };
    {
      const centre = sur(xRapport, ligneAfficheurs, 0), h = .025, l = h * .56, t = h * .13;
      H.rapport = chiffre(centre, h);
      // La patte du R a son propre logement, entre la traverse médiane et les LED du coin droit.
      const ax=-.55*t, ay=-.8*t, bx=l/2-t, by=-h/2+.85*t;
      const dx=bx-ax, dy=by-ay, long=Math.hypot(dx,dy);
      H.diagonale = barrette(centre,(ax+bx)/2,(ay+by)/2,dx/long,dy/long,long,.7*t,5,AMBRE,1.1);
    }
    for (let k = 0; k < 3; k++) H.vitesse.push(chiffre(sur(xVitesse + (k - 1) * .020, ligneAfficheurs, 0), .020));
    // Volant, levier et mains : places et repères posés par majVolant
    const V = H.volant;
    H.rJante = libre(); H.rCaches = [];
    V.push(H.jante = mettre(FORMES.jante.nom, null, FORMES.jante.taille, TISSU, [.045, .045, .05], H.rJante));
    V.push(H.branches = mettre(FORMES.branches.nom, null, FORMES.branches.taille, METAL_MAT, [.025, .025, .028], H.rJante));
    const coussin = FORMES['moyeu-capitonne'];
    H.moyeu.push(mettre(coussin.nom, plus(CV, [WN, coussin.centre[1]]), coussin.taille, TISSU, NOIR, H.rJante));
    // Écusson central course or/jaune + 2 boutons poussoirs (rouge boost / jaune radio) tournant avec le volant.
    const faceCoussin = coussin.centre[1] + coussin.taille[1]/2;
    H.moyeu.push(mettre('bevel', plus(CV, [WN, faceCoussin+.0015]), [.022, .005, .017], LAQUE, [.94, .74, .09], H.rJante));
    H.moyeu.push(mettre('cylinder', plus(CV, [WR, -.072], [WN, .012]), [.010, .008, .010], LAQUE, [.86, .11, .09], H.rJante));
    H.moyeu.push(mettre('cylinder', plus(CV, [WR, .072], [WN, .012]), [.010, .008, .010], LAQUE, [.94, .74, .09], H.rJante));
    V.push(...H.moyeu);
    // L'arbre suit l'axe du moyeu jusqu'à la vraie face de la planche ; le palier et les attaches sont fixes
    // et gardent leurs dimensions métriques dans les deux vues.
    const profondeurColonne = ((CV[0] - PLANCHE[0]) * PN[0] + (CV[1] - PLANCHE[1]) * PN[1]) / (WN[0] * PN[0] + WN[1] * PN[1]);
    const fondColonne = plus(CV, [WN, -profondeurColonne]), axeFixe = [WU, WN, WR];
    H.supportVolant.push(mettre('cylinder', plus(CV, [WN, -.5 * profondeurColonne]), [.029, profondeurColonne + .010, .029], METAL_MAT, ACIER, axeFixe));
    H.supportVolant.push(mettre('cylinder', plus(fondColonne, [WN, .012]), [.055, .034, .055], MAT, [.065, .065, .07], axeFixe));
    H.supportVolant.push(mettre('box', plus(fondColonne, [PN, -.004]), [.084, .028, .018], MAT, [.055, .055, .06], cadre));
    // Deux montants descendent de la planche dans la cuve. Leur place physique est partagée par les trois vues.
    for (const k of [-1, 1]) {
      const haut = sur(k * .19, -.036, -.008), bas = [1.19, fondCuve(1.19, .205) - .004, k * .205].map((v, i) => (v - ORIGINE_HABITACLE[i]) / K);
      const axe = haut.map((v, i) => v - bas[i]), centre = haut.map((v, i) => (v + bas[i]) * .5);
      H.supportVolant.push(mettre('cylinder', centre, [.026, Math.hypot(...axe) + .008, .026], MAT, [.045, .045, .05], selonAxe(axe)));
    }
    // Dans la robe courte, la planche haute et ses instruments restent propres au poste.
    // La colonne extérieure porte sur une traverse mince, avec une lèvre antireflet.
    // Deux longerons rejoignent la cloison du pédalier, au-dessus des jambes.
    // Les anciens pieds latéraux coupaient la manche au passage de la cinquième.
    if (mod.robe) {
      const centre = plus(PLANCHE_MONDE, [PU, -.046]);
      const traverse = dans('bevel', centre, [.240, .048, .016], MAT, [.045, .045, .05], cadre);
      const levre = dans('bevel', plus(centre, [PU, .023], [PN, .003]), [.230, .008, .026], PLASTIQUE, NOIR, cadre);
      H.traverseRobe = [traverse, levre];
      H.piedsRobe = [-1, 1].map(k => {
        const haut = plus(centre, [PU, -.016], [WR, k * .058]);
        const pied = [1.345, .417, k * .068];
        const axe = [haut[0] - RECUL_ROBE - pied[0], haut[1] - ABAISSE_ROBE - pied[1], haut[2] - pied[2]];
        return dans('cylinder', plus(haut, [axe, -.5]), [.020, Math.hypot(...axe) + .004, .020], METAL_MAT, SOMBRE, selonAxe(axe));
      });
    }
    const TUBE = .0225 * E_VOLANT;
    // Repère central jaune racing à 12h pour sentir l'angle du volant d'un coup d'œil.
    V.push(H.ruban = mettre('cylinder', null, [TUBE + .0016, .012, TUBE + .0016], TISSU, [.95, .76, .08], libre()));
    V.push(H.tige = mettre('cylinder', null, [.011, 0, .011], METAL_MAT, ARGENT, libre()));
    V.push(H.pommeau = mettre('sphere', null, [.040, .040, .040], METAL_MAT, [.80, .81, .83], null));
    const combi = liv.combinaison || c1.map(v => v * .7), gant = B.main.couleurGant;
    const variante = nom => {const fo=FORMES[nom];return {nom:fo.nom,c:fo.centre.map(v=>v*ECHELLE_GANT),s:reduite(fo.taille.map(v=>v*ECHELLE_GANT))};};
    H.mains = [-1, 1].map(k => {
      const cote=k>0?'d':'g', rep=libre(), liste=(k>0?PRISES_MAIN:PRISES_GAUCHE).map(variante);
      const ferme=liste[0], peau=emplacement(ferme.nom,ferme.s,TISSU,gant,rep,undefined);
      peau.ferme=ferme;peau.ouvert=liste[ETAPES_MAIN];peau.prises=liste;peau.pilote=true;
      peau.gestes=[null,...['majeur','poing','salut'].map(g=>GESTES_MAIN[g][cote].map(variante))];
      V.push(peau);
      const main={k,rep,pivot:VERS_A.map((v,i)=>v*ECHELLE*(i===2?k:1)),poignet:trois(),pieces:[peau],coude:Float64Array.of(COUDE[0],COUDE[1],k*COUDE[2])};
      return main;
    });
    // Rétroviseurs : boîtier et patte fixes, glace vive, ou fond (ciel, horizon, piste) et cinq places de voitures
    const GL = RETRO.l, GH = RETRO.h, fb = FORMES['retro-boitier'];
    for (const k of [-1, 1]) {
      const g = cadreGlace(k), { c, n: nr, w, u, m } = g;
      const vers = (dx, dy, dz) => plus(c, [nr, -dx], [u, dy], [w, dz]);
      // Support aérodynamique incliné reliant le dessous du boîtier surélevé au flanc avant de la cellule.
      const attache = vers(.035, -GH * .45, -k * .042), pied = C.pointSection(C.profil(S_GOUTTE)(c[0] - .03), .46);
      pied[2] = k * (pied[2] - .006);
      const axe = pied.map((v, i) => v - attache[i]);
      const G = { k, c, n: nr, w, u, suiveurs: [],
        boitier: dans(fb.nom, plus(c, [m[0], fb.centre[0]], [m[1], fb.centre[1]], [m[2], fb.centre[2]]), fb.taille, EMAIL_CAISSE, email, m),
        patte: dans('cylinder', attache.map((v, i) => (v + pied[i]) / 2), [.016, Math.hypot(axe[0], axe[1], axe[2]), .016], CARBONE_TISSE, CARBONE, selonAxe(axe)),
        vive: dans('box', vers(-.002, 0, 0), [.003, GH, GL], LAQUE, [.05, .055, .06], m),
        ciel: dans('box', vers(-.002, GH * .25, 0), [.003, GH * .5, GL], LAQUE, trois(), m),
        brume: dans('box', vers(-.002, -GH * .04, 0), [.003, GH * .1, GL], LAQUE, trois(), m),
        fond: dans('box', vers(-.002, -GH * .295, 0), [.003, GH * .41, GL], LAQUE, [.10, .105, .11], m) };
      G.ciel.couleur = G.ciel.objet.color; G.brume.couleur = G.brume.objet.color;
      for (let n = 0; n < 5; n++) {
        const s1 = trois(), s2 = trois(); s1[0] = .003; s2[0] = .003;
        G.suiveurs.push(dans('box', null, s1, LAQUE, c2, m), dans('box', null, s2, MAT, [.03, .03, .035], m));
      }
      H.glaces.push(G);
    }
    return B.cockpitMatieres ? B.cockpitMatieres.habitacle(H) : H;
  }

  // Pilote extérieur : copies de rendu de l'habitacle métrique commun, sans transformation propre à cette vue.
  // ev.pilote ajoute regard (rad, +droite), geste, gesteCote (-1 gauche), gestePhase et gesteIntensite.
  // Cet objet permanent est fourni par jeu.js. L'animation
  // est une fonction de cette pose : ni horloge cachée, ni avancement par caméra, ni écriture dans la simulation.
  // Sans ce champ, la même voiture reste statique pour les outils employant l'ancienne API de pose.
  const PILOTE_COU = [.486, .714, 0], PILOTE_TETE_ORIGINE = [.517, -.034, 0];
  const PILOTE_EPAULES = POSE_PILOTE.epaule;
  // Pivot dans la partie postérieure du deltoïde, avant abaissement du pilote.
  const EPAULE_ROBE = [.442, .649, PILOTE_EPAULES[2]];
  // Le thorax est construit directement dans le siège 126 CK. La tête source reste verticale pour regarder
  // la piste ; cette translation unique place le cou sous le casque et les yeux dans le vrai visage.
  // La pose statique, la pose animée, le cockpit et les LOD utilisent ces mêmes ancrages métriques.
  function originePilote(o, tete) { return tete ? o.map((v, i) => v + PILOTE_TETE_ORIGINE[i]) : o.slice(); }
  // Le levier commun est sous la jante et en avant du trajet de l'avant-bras droit : les rapports pairs
  // ne ramènent pas le pommeau sous la manche quand la main retrouve le volant abaissé.
  // La cible de la main suit ce même ancrage physique ; le gant garde sa forme et sa prise.
  // Le pommeau passe devant la planche pour que le coude ne revienne pas dans le dossier.
  const PILOTE_LEVIER = [1.03, .46, .165];
  const PILOTE_LEVIER_DECALAGE = PILOTE_LEVIER.map((v, i) => v - ORIGINE_HABITACLE[i] - K * LEVIER[i]);
  // La tige descend du pommeau au pivot près du siège et au vrai fond de cuve.
  const PILOTE_PIED_LEVIER = [PILOTE_LEVIER[0], .27, PILOTE_LEVIER[2] + .0108];
  const FOND_CONSOLE = fondCuve(PILOTE_PIED_LEVIER[0], PILOTE_PIED_LEVIER[2]) - .004;
  // Le pied est fixé à une petite console arrondie, elle-même ancrée dans le fond de la cuve. Son sommet
  // reçoit les deux derniers millimètres de la tige ; le reste du débattement est libre dans l'habitacle.
  // La coque des maquettes est plus étroite et plus ronde en bas que l'ancienne : la console s'efface contre sa paroi, 16 mm en retrait.
  const profilRobe = C.profil(S_GOUTTE_ROBE);
  const dansLaRobe = tris => C.lisser(tris.map(t => t.slice(0, 3).map(p => { const c = profilRobe(p[0]), m = (c.y0 + c.y1) / 2, h = (c.y1 - c.y0) / 2, u = Math.min(1, Math.abs(p[1] - m) / h);
    return [p[0], p[1], Math.sign(p[2]) * Math.min(Math.abs(p[2]), Math.max(0, c.l * Math.pow(1 - Math.pow(u, c.n), 1 / c.n) - .016))]; })), 50);
  forme('console-levier-pilote', dansLaRobe(C.carene([
    { x: PILOTE_PIED_LEVIER[0] - .06, y0: FOND_CONSOLE, y1: PILOTE_PIED_LEVIER[1] - .012, l: .012, n: 3, z: PILOTE_PIED_LEVIER[2] },
    { x: PILOTE_PIED_LEVIER[0] - .025, y0: FOND_CONSOLE, y1: PILOTE_PIED_LEVIER[1] + .002, l: .030, n: 4, z: PILOTE_PIED_LEVIER[2] },
    { x: PILOTE_PIED_LEVIER[0] + .025, y0: FOND_CONSOLE, y1: PILOTE_PIED_LEVIER[1] + .002, l: .030, n: 4, z: PILOTE_PIED_LEVIER[2] },
    { x: PILOTE_PIED_LEVIER[0] + .06, y0: FOND_CONSOLE, y1: PILOTE_PIED_LEVIER[1] - .012, l: .012, n: 3, z: PILOTE_PIED_LEVIER[2] }
  ], { cotes: 16, pas: 3 })));

  function construirePiloteExterieur(mod, H) {
    // Reculer la colonne courte entière, puis calculer la prise et les deux bras depuis la jante.
    H.reculVolant = mod.robe ? RECUL_ROBE : 0;
    H.epaule = mod.robe ? EPAULE_ROBE : PILOTE_EPAULES;
    for (const piece of [H.jante, H.branches, H.ruban, ...H.moyeu, ...H.caches, ...H.vis, ...H.supportVolant])
      piece.recule = mod.robe;
    const supports = mod.robe ? [...H.supportVolant.slice(0, 3), ...H.piedsRobe] : H.supportVolant;
    if (mod.robe) for (const piece of [...H.traverseRobe, ...H.piedsRobe]) piece.recule = true;
    const liv = mod.livree, combi = liv.combinaison || liv.couleur.map(v => v * .7);
    const tissuPilote = B.cockpitMatieres ? B.cockpitMatieres.tissu : TISSU;
    const R = { habitacle: H, tete: new Float64Array(9), articulations: H.articulations, variantes: [], cockpit: null, abaisse: mod.robe ? ABAISSE_ROBE : 0 };
    // Une réserve par LOD/overlay et par rétroviseur : aucune place, rotation ou taille ne passe d'une vue à l'autre.
    for (let variante = 0; variante < 11; variante++) {
      const li = variante < 8 ? variante >> 1 : (variante === 8 || variante === 10) ? CORPS : EPAVE;
      const niveau = li === SIMPLES ? 2 : li === MOYENS ? 1 : 0, overlay = variante === 10 || (variante < 8 && !!(variante & 1));
      const V = { niveau, rotM: trois(), pieces: [], epoque: 0 };
      const rotations = new Map();
      const objet = (shape, mat, color) => {
        const o = { shape, p: trois(), s: trois(), r: trois(), mat, color, surface: 'object' };
        if (overlay) o.overlay = true;
        return o;
      };
      const ajouter = (role, source, simple) => {
        if (mod.robe && SOUS_ROBE.test(role)) return;
        const o = objet(simple || source.objet.shape, source.objet.mat, source.objet.color);
        // Comme dans l'habitacle, les segments de la planche, le volant et chaque gant
        // partagent leur repère. La rotation monde reste propre à cette variante.
        let rotation = null;
        if (source.rep) {
          rotation = rotations.get(source.rep);
          if (!rotation) { rotation = { r: o.r, epoque: -1 }; rotations.set(source.rep, rotation); }
          o.r = rotation.r;
        } else o.r = V.rotM;
        // Les pièces de la colonne ont toutes le même recul fixe. Lire le
        // nombre optionnel dans la boucle de pose allouait un HeapNumber par pièce.
        V.pieces.push({ role, source, simple, objet: o, rotation, recule: !!source.recule });
      };
      ajouter('volant', H.jante, niveau === 2 ? FORMES['jante-simple'].nom : null);
      if (niveau < 2) ajouter('branches', H.branches, null);
      for (let i = 0; i < H.moyeu.length; i++) ajouter('moyeu-' + i, H.moyeu[i], null);
      if (mod.robe) {
        ajouter('planche', H.traverseRobe[0], null);
        ajouter('casquette', H.traverseRobe[1], null);
      } else for (let i = 0; i < H.planche.length; i++) {
        if (niveau > 0 && i !== 0 && i !== 5) continue;
        ajouter(i === 0 ? 'planche' : i === 5 ? 'casquette' : 'planche-' + i, H.planche[i], null);
      }
      if (niveau === 0) {
        for (let i = 0; i < H.rapport.length; i++) ajouter('rapport-' + i, H.rapport[i], null);
        ajouter('rapport-diagonale', H.diagonale, null);
        for (let k = 0; k < H.vitesse.length; k++) for (let i = 0; i < H.vitesse[k].length; i++)
          ajouter('vitesse-' + k + '-' + i, H.vitesse[k][i], null);
        for (let i = 0; i < H.caches.length; i++) ajouter('cache-volant-' + i, H.caches[i], null);
        for (let i = 0; i < H.vis.length; i++) ajouter('vis-volant-' + i, H.vis[i], null);
        ajouter('ruban-volant', H.ruban, null);
      }
      for (let i = 0; i < supports.length; i++) ajouter('support-volant-' + i, supports[i], null);
      ajouter('levier', H.tige, null); ajouter('pommeau', H.pommeau, null);
      for (let k = 0; k < H.glaces.length; k++) {
        const G = H.glaces[k];
        ajouter('retro-boitier-' + k, G.boitier, null);
        ajouter('retro-patte-' + k, G.patte, null);
        ajouter('retro-glace-' + k, G.vive, null);
      }
      {
        const f = FORMES['console-levier-pilote'], o = objet(f.nom, MAT, [.035, .035, .04]);
        o.s[0] = f.taille[0]; o.s[1] = f.taille[1]; o.s[2] = f.taille[2]; o.r = V.rotM;
        V.pieces.push({ role: 'console-levier', fixe: f.centre, objet: o });
      }
      if (niveau > 0) {
        const f = FORMES[(niveau === 1 ? 'pilote-buste-moyen' : 'pilote-buste-simple') + (mod.robe ? '-robe' : '')], o = objet(f.nom, tissuPilote, combi);
        o.s[0] = f.taille[0]; o.s[1] = f.taille[1]; o.s[2] = f.taille[2]; o.r = V.rotM;
        V.pieces.push({ role: 'buste', fixe: originePilote(f.centre, false), objet: o });
      }
      for (let h = 0; h < 2; h++) {
        const main = H.mains[h], j = h * 9;
        ajouter('gant-'+h+'-0',main.pieces[0],null);
        // Humérus puis avant-bras : segments rigides de longueur fixe posés de l'épaule au coude et du coude au poignet.
        for (const [role, de, a, nom] of [['bras-' + h, j, j + 3, 'pilote-humerus'], ['avant-bras-' + h, j + 3, j + 6, 'pilote-avant-bras']]) {
          const f = FORMES[niveau === 0 ? nom : nom + '-simple'], o = objet(f.nom, tissuPilote, combi);
          o.s[0] = f.taille[0]; o.s[1] = f.taille[1]; o.s[2] = f.taille[2];
          V.pieces.push({ role, segment: true, de, a, decalage: f.centre[1], m: new Float64Array(9), objet: o });
        }
      }
      for (const p of V.pieces) p.corporel = p.role === 'buste' || p.de !== undefined || p.joint !== undefined || !!p.source?.pilote;
      if (variante === 10) {
        // Épaules, bras supérieurs, coudes et console sont aussi visibles depuis le siège ; buffers distincts.
        V.pieces = V.pieces.filter(p => !p.source && (p.de !== undefined || p.joint !== undefined || p.role === 'console-levier'));
        R.cockpit = V;
      } else R.variantes.push(V);
    }
    return R;
  }

  function preparerPiloteExterieur(R, etat) {
    const H = R.habitacle, cle = H.cle;
    actualiserInstruments(H, etat);
    if (!H.piloteReel) { H.piloteReel = true; H.pret = false; }
    let volant = Number.isFinite(etat.volant) ? etat.volant : 0;
    volant = volant < -1 ? -1 : volant > 1 ? 1 : volant;
    // Garder la phase dans le tampon numérique : réunir ici une propriété optionnelle et un
    // nombre à virgule créait un HeapNumber par pose sous V8, même après la chauffe.
    if (Number.isFinite(etat.passageVisuel)) CLE[1] = etat.passageVisuel;
    else if (Number.isFinite(etat.passage)) CLE[1] = etat.passage;
    else CLE[1] = 1;
    let t = CLE[1];
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const nB = Number.isFinite(etat.rapport) ? Math.max(-1, Math.min(6, Math.trunc(etat.rapport))) : 0;
    const nA = Number.isFinite(etat.rapportAvant) ? Math.max(-1, Math.min(6, Math.trunc(etat.rapportAvant))) : nB;
    CLE[0] = volant * VOLANT.course; CLE[1] = t;
    CLE[2] = nA > 0 ? (nA % 2 ? 1 : -1) * .024 : 0; CLE[3] = nA > 0 ? (Math.floor((nA - 1) / 2) - 1) * .017 : 0;
    CLE[4] = nB > 0 ? (nB % 2 ? 1 : -1) * .024 : 0; CLE[5] = nB > 0 ? (Math.floor((nB - 1) / 2) - 1) * .017 : 0;
    cleExpressions(etat, true);
    let change = !H.pret;
    for (let i = 0; i < 10; i++) if (!Object.is(cle[i], CLE[i])) { cle[i] = CLE[i]; change = true; }
    if (change) { majVolant(H); H.pret = true; }

    // Même aller/retour au levier que les mains. Le regard anticipe doucement le braquage et accompagne le passage,
    // sans secouer le casque ni ajouter de mouvement aléatoire à l'arrêt. Toute la tête partage le même pivot.
    let u = t / .3, retour = (t - .65) / .35;
    u = u < 0 ? 0 : u > 1 ? 1 : u; retour = retour < 0 ? 0 : retour > 1 ? 1 : retour;
    const prise = u * u * (3 - 2 * u) * (1 - retour * retour * (3 - 2 * retour));
    const regard = Number.isFinite(etat.regard) ? Math.max(-.32, Math.min(.32, etat.regard)) : 0;
    ANG[0] = -Math.max(-.46, Math.min(.46, .22 * volant + .10 * prise + regard)); ANG[1] = -.10 * prise; ANG[2] = -.035 * volant;
    produitDans(R.tete, eulerDe(T_A, ANG, 0, 1), produitDans(T_B, eulerDe(T_C, ANG, 1, 2), eulerDe(T_D, ANG, 2, 0)));

    // Les articulations sont calculées dans majVolant, en même temps que les mains et les manches.
    // R partage directement les tableaux de l'habitacle : changer de vue ne peut pas inverser les coudes.
  }

  // Résolution du cercle d'intersection des deux os : cible z → coude, écrit A[j+3..j+5].
  // Tous les nombres passent par le Float64Array T (aucun nombre à virgule en argument ou en
  // retour : pas d'emballage par pose, mesure « préallocation active » de pilote-exterieur) ;
  // mêmes opérations dans le même ordre, les deux vues lisent le même H.articulations.
  // T : [0-2] u, [3] avance, [4] geste, [5-7] pôle, [8] cible z, [9] rayonCercle, [10] projectionZ.
  function coudeDans(A, j, T) {
    const ux = T[0], uy = T[1], uz = T[2], avance = T[3], geste = T[4];
    const z = T[8], rayonCercle = T[9], projectionZ = T[10];
    let bx = T[5], by = T[6], bz = T[7];
    if (rayonCercle > 1e-9 && projectionZ > 1e-9) {
      // Approche douce de l'extrême latéral : la dérivée reste continue au raccord et la tangence
      // est évitée. Le coude suit toujours le cercle des deux os, sans saut quand la cible sature.
      const cibleCos = (z - A[j + 2] - uz * avance) / (rayonCercle * projectionZ), moduleCos = Math.abs(cibleCos);
      const excesCos = Math.max(0, moduleCos - .85);
      const cos = moduleCos <= .85 ? cibleCos : (cibleCos < 0 ? -1 : 1) * (.85 + .10 * excesCos / (.10 + excesCos));
      const sin = Math.sqrt(Math.max(0, 1 - cos * cos)), signe = ux >= 0 ? 1 : -1;
      const cx = (-ux * uz * cos + uy * sin * signe) / projectionZ;
      const cy = (-uy * uz * cos - ux * sin * signe) / projectionZ, cz = projectionZ * cos;
      const nb = Math.sqrt(bx * bx + by * by + bz * bz);
      if (nb > 1e-9) {
        bx = (1 - geste) * cx + geste * bx / nb;
        by = (1 - geste) * cy + geste * by / nb;
        bz = (1 - geste) * cz + geste * bz / nb;
      }
    }
    let norme = Math.sqrt(bx * bx + by * by + bz * bz);
    if (norme < 1e-9) { bx = -uz; by = 0; bz = ux; norme = Math.sqrt(bx * bx + bz * bz); }
    if (norme < 1e-9) { bx = 1; by = 0; bz = 0; norme = 1; }
    const rayon = rayonCercle / norme;
    A[j + 3] = A[j] + ux * avance + bx * rayon;
    A[j + 4] = A[j + 1] + uy * avance + by * rayon;
    A[j + 5] = A[j + 2] + uz * avance + bz * rayon;
  }

  function articulationPilote(H, h) {
    const A = H.articulations, j = h * 9, cote = h === 0 ? -1 : 1;
    // Os constants de 33 et 27 cm (mission Spark 10/12 : bras humain ≈ 33/27, les 27/29 précédents
    // étaient trop courts), raccordés aux épaules du thorax assis. Le poignet est celui du gant
    // réellement posé sur la commande ; le coude est construit sur le cercle exact de l'IK à deux segments.
    const main = H.mains[h], poignet = main.poignet, haut = OS_BRAS, avant = OS_AVANT_BRAS;
    const epaule = H.epaule, court = epaule === EPAULE_ROBE;
    A[j] = epaule[0]; A[j + 1] = epaule[1]; A[j + 2] = cote * epaule[2];
    for (let k = 0; k < 3; k++) A[j + 6 + k] = poignet[k];
    const dx = A[j + 6] - A[j], dy = A[j + 7] - A[j + 1], dz = A[j + 8] - A[j + 2];
    const distance = Math.max(1e-9, Math.sqrt(dx * dx + dy * dy + dz * dz)), ux = dx / distance, uy = dy / distance, uz = dz / distance;
    const avance = (haut * haut - avant * avant + distance * distance) / (2 * distance);
    // Le pôle guide les gestes vers l'avant et le bas ; le passage au levier réduit l'écartement.
    // À la conduite, la cible latérale du coude laisse la place au thorax et à la paroi. Sa projection
    // sur le cercle épaule/poignet conserve les deux longueurs, puis se raccorde continûment au geste.
    const geste = H.cle[6] && H.cle[7] === cote ? portionGeste(H.cle[8], .44, .85) : 0;
    const passageLevier = h === 1 ? Math.max(0, Math.min(1, (PILOTE_LEVIER[0] + .09 - A[j + 6]) / .08)) * Math.max(0, Math.min(1, (PILOTE_LEVIER[1] + .18 - A[j + 7]) / .10)) : 0;
    const sansGeste = .30 * (1 - passageLevier);
    const poleGeste = court ? -.08 : -.60 + .25 * Math.max(0, Math.min(1, (.190 - Math.abs(A[j + 8])) / .030));
    const lateral = cote * (sansGeste + (poleGeste - sansGeste) * geste);
    const produit = .40 * ux - uy + lateral * uz;
    let bx = .40 - ux * produit, by = -1 - uy * produit, bz = lateral - uz * produit;
    // Sur la colonne courte, ouvrir le coude en braquant pour libérer les branches.
    // Quand le poignet passe devant le ventre, ouvrir aussi le coude bas.
    const levee = Math.max(0, Math.min(1, (A[j + 7] - (court ? .710 : .75)) / (court ? .070 : .08)));
    const bas = Math.max(0, Math.min(1, (.670 - A[j + 7]) / .125));
    // Au passage du ponton, rentrer le coude si le poignet est déjà sorti.
    // Près du centre, conserver la garde du tube de jante jusqu'à la levée.
    const centre = Math.max(0, Math.min(1, (.177 - cote * A[j + 8]) / .027));
    const hautGant = Math.max(0, Math.min(1, (A[j + 7] - .762) / .041));
    const enRetrait = Math.max(0, Math.min(1, (.690 - A[j + 6]) / .05));
    const ouvertureHaute = court ? .058 + .026 * hautGant * centre - (.066 - .030 * centre * (1 - hautGant)) * enRetrait : -.110;
    const ouvertureBasse = court ? .037 + .028 * Math.max(0, Math.min(1, (.080 - cote * A[j + 8]) / .046)) : .008;
    const z = cote * (.170 - .010 * passageLevier + ouvertureBasse * bas * bas * (3 - 2 * bas)
      + ouvertureHaute * levee * levee * (3 - 2 * levee));
    // Cercle d'intersection des deux longueurs : sa projection latérale est bornée avant
    // de choisir la solution basse, sans basculer sur un autre pôle si la cible z est hors d'atteinte.
    const rayonCercle = Math.sqrt(Math.max(0, haut * haut - avance * avance));
    const projectionZ = Math.sqrt(Math.max(0, 1 - uz * uz));
    IK[0] = ux; IK[1] = uy; IK[2] = uz; IK[3] = avance; IK[4] = geste;
    IK[5] = bx; IK[6] = by; IK[7] = bz; IK[8] = z; IK[9] = rayonCercle; IK[10] = projectionZ;
    coudeDans(A, j, IK);
    // Garde du pommeau sur le coude droit : avec les os 33/27, le coude entre dans la zone du
    // pommeau aux rapports 3-6 quand le volant est à mi-course (mesure du 10/12 : 0,050-0,053 m
    // contre 0,0565 de contact rotule 0,077 + pommeau 0,036, maillages réels). La cible z du
    // cercle est alors relevée de deux fois la pénétration sous la garde de 7 mm, sans dépasser
    // z = 0,208 : la cuve exige |z| + 0,0375 < 0,25 pour la rotule, et le coude z suit la cible
    // au millimètre près (mesure : cibles 0,1898-0,2298 → coude z identique). Les os restent
    // exacts : le coude reste sur le cercle des deux longueurs. Le relevage est proportionnel à
    // la pénétration : nul au seuil, donc continu — aucun saut quand le pommeau change de grille.
    if (h === 1) {
      const pom = H.pommeau.o, rPom = H.pommeau.objet.s[0] * .5;
      const seuil = .0385 + rPom + .007;
      const qx = A[j + 3] - pom[0], qy = A[j + 4] - pom[1], qz = A[j + 5] - pom[2];
      const d = Math.sqrt(qx * qx + qy * qy + qz * qz);
      if (d < seuil) {
        const dz = Math.min(2 * (seuil - d), Math.max(0, .208 - z));
        if (dz > 1e-12) { IK[8] = z + dz; coudeDans(A, j, IK); IK[8] = z; }
      }
    }
    const co = H.mains[h].coude;
    for (let k = 0; k < 3; k++) co[k] = (A[j + 3 + k] - ORIGINE_HABITACLE[k]) / K;
  }

  function poserPiloteExterieur(R, variante, M, ev, sortie, retro, sansPilote = false) {
    const V = variante === 10 ? R.cockpit : R.variantes[variante], A = R.articulations;
    const px = ev.p[0], py = ev.p[1], pz = ev.p[2], ca = retro ? Math.cos(ev.cap) : 0, sa = retro ? Math.sin(ev.cap) : 0;
    V.epoque = V.epoque + 1 & 0x3fffffff;
    anglesDans(V.rotM, M);
    for (let i = 0; i < V.pieces.length; i++) {
      const e = V.pieces[i], objet = e.objet, p = objet.p;
      if (sansPilote && e.corporel) continue;
      let x = 0, y = 0, z = 0;
      if (e.source) {
        const source = e.source, local = source.o;
        if (source.visible === false) continue;
        x = local[0] - (e.recule ? RECUL_ROBE : 0); y = local[1]; z = local[2];
      } else if (e.segment) {
        const a = e.de, b = e.a;
        AXE[0] = A[b] - A[a]; AXE[1] = A[b + 1] - A[a + 1]; AXE[2] = A[b + 2] - A[a + 2]; hypotDans(AXE, 3);
        const d = e.decalage / (AXE[3] || 1);
        x = A[a] + AXE[0] * d; y = A[a + 1] + AXE[1] * d; z = A[a + 2] + AXE[2] * d;
      } else if (e.de !== undefined) {
        const a = e.de, b = e.a;
        x = (A[a] + A[b]) * .5; y = (A[a + 1] + A[b + 1]) * .5; z = (A[a + 2] + A[b + 2]) * .5;
      } else if (e.joint !== undefined) {
        const j = e.joint; x = A[j]; y = A[j + 1]; z = A[j + 2];
      } else { x = e.fixe[0]; y = e.fixe[1]; z = e.fixe[2]; }
      if (e.role !== 'console-levier' && e.role !== 'levier' && e.role !== 'pommeau') y -= R.abaisse;   // le levier et sa console restent ancrés à la cuve
      const X = px + (M[0] * x + M[3] * y + M[6] * z), Y = py + (M[1] * x + M[4] * y + M[7] * z), Z = pz + (M[2] * x + M[5] * y + M[8] * z);
      if (retro) {
        const dx = X - px, dz = Z - pz, xc = dx * ca + dz * sa, zc = dz * ca - dx * sa;
        if (!(Math.abs(xc - X_ARRIERE) < .5 && Math.abs(zc) > .55)) continue;
      }
      // Même filtre en coordonnées monde ; les rotations et copies ne servent qu'aux pièces retenues.
      if (e.source) {
        const source = e.source, taille = source.objet.s;
        objet.mat = source.objet.mat; objet.color = source.objet.color; objet.emissive = source.objet.emissive;
        objet.shape = e.simple || source.objet.shape;
        objet.s[0] = taille[0]; objet.s[1] = taille[1]; objet.s[2] = taille[2];
        const rotation = e.rotation;
        if (rotation && rotation.epoque !== V.epoque) {
          anglesPiloteProduit(rotation.r, M, source.rep.m); rotation.epoque = V.epoque;
        }
      } else if (e.segment) {
        selonAxeDans(e.m, AXE); anglesPiloteProduit(objet.r, M, e.m);
      } else if (e.de !== undefined) {
        const a = e.de, b = e.a;
        AXE[0] = A[b] - A[a]; AXE[1] = A[b + 1] - A[a + 1]; AXE[2] = A[b + 2] - A[a + 2];
        hypotDans(AXE, 3); objet.s[1] = AXE[3]; selonAxeDans(e.m, AXE); anglesProduit(objet.r, M, e.m);
      }
      p[0] = X; p[1] = Y; p[2] = Z;
      sortie.push(objet);
    }
  }

  // ---- calculs de chaque pose, sans objet neuf : mêmes opérations, dans le même ordre, que euler, mul, mulM, angles et
  // selonAxe, pour les mêmes nombres au bit près.
  // Les nombres y passent d'une fonction à l'autre par des Float64Array : un nombre à virgule passé à une fonction, ou
  // rendu par elle, que le compilateur ne développe pas en ligne serait emballé dans un objet neuf à chaque appel.
  // Coordonnées de construction → mètres dans la voiture. Cette opération ne dépend jamais de la caméra.
  function versVoiture(o) { o[0] = ORIGINE_HABITACLE[0] + K * o[0]; o[1] = ORIGINE_HABITACLE[1] + K * o[1]; o[2] = ORIGINE_HABITACLE[2] + K * o[2]; }
  // forme libre posée : origine a + m0·c0 + m1·c1 + m2·c2 (m à plat, c : centre de la forme)
  function poseeDans(o, a, m, c) {
    o[0] = ((a[0] + m[0] * c[0]) + m[3] * c[1]) + m[6] * c[2]; o[1] = ((a[1] + m[1] * c[0]) + m[4] * c[1]) + m[7] * c[2]; o[2] = ((a[2] + m[2] * c[0]) + m[5] * c[1]) + m[8] * c[2];
    versVoiture(o);
  }
  // Math.hypot(v[0], v[1], v[2]) (n = 3) ou Math.hypot(v[0], v[1]) (n = 2), rangé dans v[3]. Math.hypot alloue à chaque
  // appel ; c'est ici le même calcul que celui de V8 (plus grande valeur absolue, somme de Kahan des carrés rapportés à
  // elle, racine fois elle), au bit près (verifications/voiture-permanents.test.mjs le vérifie).
  function hypotDans(v, n) {
    let max = 0, nan = false;
    for (let i = 0; i < n; i++) { const x = v[i]; if (x !== x) nan = true; else { const a = Math.abs(x); if (a > max) max = a; } }
    if (max === Infinity) { v[3] = Infinity; return; }
    if (nan) { v[3] = NaN; return; }
    if (max === 0) { v[3] = 0; return; }
    let somme = 0, reste = 0;
    for (let i = 0; i < n; i++) { const q = Math.abs(v[i]) / max, terme = q * q - reste, s = somme + terme; reste = (s - somme) - terme; somme = s; }
    v[3] = Math.sqrt(somme) * max;
  }
  const AXE = new Float64Array(4);   // axe ou vecteur à mesurer (0 à 2), sa longueur (3)
  // selonAxe([A[0], A[1], A[2]]), à plat dans m ; A[3] puis A[0 à 2] servent ensuite aux longueurs
  function selonAxeDans(m, A) {
    hypotDans(A, 3);
    const l = A[3] || 1, y0 = A[0] / l, y1 = A[1] / l, y2 = A[2] / l, droit = Math.abs(y1) < .9, h0 = droit ? 0 : 1, h1 = droit ? 1 : 0, h2 = 0;
    const x0 = y1 * h2 - y2 * h1, x1 = y2 * h0 - y0 * h2, x2 = y0 * h1 - y1 * h0;
    A[0] = x0; A[1] = x1; A[2] = x2; hypotDans(A, 3);
    const lx = A[3] || 1, X0 = x0 / lx, X1 = x1 / lx, X2 = x2 / lx;
    m[0] = X0; m[1] = X1; m[2] = X2; m[3] = y0; m[4] = y1; m[5] = y2;
    m[6] = X1 * y2 - X2 * y1; m[7] = X2 * y0 - X0 * y2; m[8] = X0 * y1 - X1 * y0;
  }
  function tournerColonnes(m, n, A) { // rotation d'angle A[0] autour de l'axe unitaire n, de chaque colonne de m
    const c = Math.cos(A[0]), s = Math.sin(A[0]);
    for (let j = 0; j < 9; j += 3) {
      const v0 = m[j], v1 = m[j + 1], v2 = m[j + 2];
      const x0 = n[1] * v2 - n[2] * v1, x1 = n[2] * v0 - n[0] * v2, x2 = n[0] * v1 - n[1] * v0, d = n[0] * v0 + n[1] * v1 + n[2] * v2;
      m[j] = v0 * c + x0 * s + n[0] * d * (1 - c); m[j + 1] = v1 * c + x1 * s + n[1] * d * (1 - c); m[j + 2] = v2 * c + x2 * s + n[2] * d * (1 - c);
    }
  }
  function localDans(o, m, G, q, k) { // point q du maillage de la main : repère de la prise m, centre G, miroir k
    const a = q[0] * ECHELLE, b = q[1] * ECHELLE, c = k * q[2] * ECHELLE;
    o[0] = ((G[0] + m[0] * a) + m[3] * b) + m[6] * c; o[1] = ((G[1] + m[1] * a) + m[4] * b) + m[7] * c; o[2] = ((G[2] + m[2] * a) + m[5] * b) + m[8] * c;
  }
  // lampe ou témoin : couleur, et émission seulement allumé (éteint, aucune émission : le champ reste indéfini)
  function allumer(o, allume, couleur, eteint, force) {
    o.color = allume ? couleur : eteint;
    if (allume) { if (o.emissive !== force) o.emissive = force; } else if (o.emissive !== undefined) o.emissive = undefined;
  }
  function afficher(segments, masque) { // les sept segments d'un chiffre, de a à g
    for (let s = 0; s < 7; s++) {
      const o = segments[s].objet, allume = (masque >> s & 1) === 1;
      o.mat = allume ? 5 : MAT; o.color = allume ? AMBRE : ETEINT;
      if (allume) { if (o.emissive !== 1.1) o.emissive = 1.1; } else if (o.emissive !== undefined) o.emissive = undefined;
    }
  }
  // point d'une glace, en place dans o : (dx vers l'avant, le boîtier est devant la glace ; dy vers le haut ; dz vers
  // sa droite) → repère de la voiture
  function versGlace(o, G) {
    const c = G.c, n = G.n, w = G.w, u = G.u, a = -o[0], dy = o[1], dz = o[2];
    o[0] = ((c[0] + n[0] * a) + u[0] * dy) + w[0] * dz; o[1] = ((c[1] + n[1] * a) + u[1] * dy) + w[1] * dz; o[2] = ((c[2] + n[2] * a) + u[2] * dy) + w[2] * dz;
  }
  function teinte(e, src, f) { // fond d'une glace : couleur du jour assombrie, dans le tableau de la pièce
    if (src.length === 3) { const c = e.couleur; c[0] = src[0] * f; c[1] = src[1] * f; c[2] = src[2] * f; e.objet.color = c; }
    else e.objet.color = src.map(v => v * f);   // couleur d'une autre longueur que trois : tableau neuf de sa longueur
  }
  // Pose d'une pièce de l'habitacle : place dans le monde (P : ev.p), rotation de son repère (une fois par pose et par repère)
  function placer(H, e, M, P, sortie) {
    if (e.visible === false) return;
    const o = e.o, p = e.objet.p, x = o[0] - (e.recule ? RECUL_ROBE : 0), y = o[1], z = o[2], rep = e.rep;
    p[0] = P[0] + (M[0] * x + M[3] * y + M[6] * z); p[1] = P[1] + (M[1] * x + M[4] * y + M[7] * z); p[2] = P[2] + (M[2] * x + M[5] * y + M[8] * z);
    if (rep !== null && rep.epoque !== H.epoque) { if (H.piloteReel) anglesPiloteProduit(rep.r, M, rep.m); else anglesProduit(rep.r, M, rep.m); rep.epoque = H.epoque; }
    sortie.push(e.objet);
  }
  function placerTout(H, liste, M, P, sortie) { for (let i = 0; i < liste.length; i++) if (!(H.sansPilote && liste[i].pilote)) placer(H, liste[i], M, P, sortie); }

  const U = new Float64Array(3), RD = new Float64Array(3), EX = new Float64Array(3), HT = new Float64Array(3), GC = new Float64Array(3), ANGLE = new Float64Array(1),
    BOUT = new Float64Array(3), ICI = new Float64Array(3), AV = new Float64Array(3), DEPART = new Float64Array(3), CLE = new Float64Array(10),
    IK = new Float64Array(11), PUS = new Float64Array(24);
  function cleExpressions(etat, reel) {
    // L'état d'expression porte déjà le retour amorti lorsqu'un rapport change. Le couper ici
    // téléportait le poignet levé de presque 30 cm ; les deux mains doivent consommer cette enveloppe.
    const geste = reel ? etat.geste : null;
    CLE[6] = geste === 'majeur' ? 1 : geste === 'poing' ? 2 : geste === 'salut' ? 3 : 0;
    CLE[7] = etat.gesteCote === -1 ? -1 : 1;
    CLE[8] = CLE[6] && Number.isFinite(etat.gesteIntensite) ? Math.max(0, Math.min(1, etat.gesteIntensite)) : 0;
    CLE[9] = CLE[6] && Number.isFinite(etat.gestePhase) ? Math.max(0, Math.min(1, etat.gestePhase)) : 0;
  }
  // L'intensité déjà lissée est le paramètre du trajet. Ces portions placent seulement ses étapes mécaniques :
  // délier les doigts, dégager la jante, lever le poignet et enfin former le geste ; retour par le même chemin.
  function portionGeste(x, a, b) { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); }
  // Le segment droit de la manche peut couper le coin de la sphère du pommeau entre deux points déjà
  // repoussés hors de la boîte du levier : chaque point intérieur doit donc aussi garder le point lui-
  // même, le segment entrant (point précédent → celui-ci) et, au dernier point, le segment sortant vers
  // le coude hors de la sphère du pommeau, chacun avec son rayon de tube + la même marge. Seuils
  // négatifs : contrôle désactivé (coude hors d'atteinte). Tous les nombres passent par le Float64Array
  // PUS (référence seule en argument, résultat dans PUS[23] et booléen : aucun emballage par pose,
  // mesure « préallocation active » de pilote-exterieur).
  // PUS : [0-2] origine du rayon, [3-5] direction, [6] plafond, [7] garde, [8-10] centre du pommeau,
  // [11] seuil du point, [12-14] point précédent (monde), [15] seuil du segment entrant,
  // [16-18] coude (monde), [19] seuil du segment sortant, [20-22] candidat courant, [23] résultat.
  function librePommeau(P) {
    const tx = P[20], ty = P[21], tz = P[22];
    const tlx = Math.max(PILOTE_LEVIER[0] - .024 * K, Math.min(PILOTE_LEVIER[0] + .024 * K, tx));
    const tlz = Math.max(PILOTE_LEVIER[2] - .017 * K, Math.min(PILOTE_LEVIER[2] + .017 * K, tz));
    if (Math.sqrt((tx - tlx) ** 2 + Math.max(0, ty - PILOTE_LEVIER[1]) ** 2 + (tz - tlz) ** 2) < P[7]) return false;
    const qx = tx - P[8], qy = ty - P[9], qz = tz - P[10];
    if (qx * qx + qy * qy + qz * qz < P[11] * P[11]) return false;
    const seuilS = P[15];
    if (seuilS >= 0) {
      const tx2 = P[12] - tx, ty2 = P[13] - ty, tz2 = P[14] - tz;
      const wx = P[8] - tx, wy = P[9] - ty, wz = P[10] - tz;
      const c1 = wx * tx2 + wy * ty2 + wz * tz2, vv = tx2 * tx2 + ty2 * ty2 + tz2 * tz2;
      let dd;
      if (c1 <= 0) dd = wx * wx + wy * wy + wz * wz;
      else if (vv <= c1) { const bx = P[8] - P[12], by = P[9] - P[13], bz = P[10] - P[14]; dd = bx * bx + by * by + bz * bz; }
      else { const s = c1 / vv, dx2 = wx - s * tx2, dy2 = wy - s * ty2, dz2 = wz - s * tz2; dd = dx2 * dx2 + dy2 * dy2 + dz2 * dz2; }
      if (dd < seuilS * seuilS) return false;
    }
    const seuilC = P[19];
    if (seuilC >= 0) {
      const vx = P[16] - tx, vy = P[17] - ty, vz = P[18] - tz;
      const wx = P[8] - tx, wy = P[9] - ty, wz = P[10] - tz;
      const c1 = wx * vx + wy * vy + wz * vz, vv = vx * vx + vy * vy + vz * vz;
      let dd;
      if (c1 <= 0) dd = wx * wx + wy * wy + wz * wz;
      else if (vv <= c1) { const bx = P[8] - P[16], by = P[9] - P[17], bz = P[10] - P[18]; dd = bx * bx + by * by + bz * bz; }
      else { const s = c1 / vv, dx2 = wx - s * vx, dy2 = wy - s * vy, dz2 = wz - s * vz; dd = dx2 * dx2 + dy2 * dy2 + dz2 * dz2; }
      if (dd < seuilC * seuilC) return false;
    }
    return true;
  }
  // Plus petit m dans [0, PUS[6]] avec le candidat (PUS[0-2] + direction·m) libre pour le levier ;
  // PUS[23] porte m (−1 si le plafond ne l'est pas) et la fonction rend vrai/faux — aucun nombre à
  // virgule rendu. La vérification finale garde la sortie de boîte en cas de non-monotonie.
  function pousseLiberee() {
    const P = PUS;
    P[20] = P[0] + P[3] * P[6]; P[21] = P[1] + P[4] * P[6]; P[22] = P[2] + P[5] * P[6];
    if (!librePommeau(P)) { P[23] = -1; return false; }
    let lo = 0, hi = P[6];
    for (let it = 0; it < 10; it++) {
      const mid = (lo + hi) * .5;
      P[20] = P[0] + P[3] * mid; P[21] = P[1] + P[4] * mid; P[22] = P[2] + P[5] * mid;
      if (librePommeau(P)) hi = mid; else lo = mid;
    }
    P[20] = P[0] + P[3] * hi; P[21] = P[1] + P[4] * hi; P[22] = P[2] + P[5] * hi;
    const ok = librePommeau(P);
    P[23] = ok ? hi : -1;
    return ok;
  }
  // Loin des commandes, le bras balaie l'angle le plus important. Allonger
  // cette partie du trajet et répartir le temps restant entre l'ouverture
  // des doigts et la prise du levier. La phase de la boîte reste inchangée.
  // Interpolation cubique monotone, vitesse commune aux deux côtés de chaque nœud.
  const TEMPS_LEVIER = [0, .037, .106, .14, .171, .19, .219, .258, .295, .329, .390, .433,
    .556, .594, .643, .667, .700, .740, .783, .827, .880, .907, .977, 1];
  const PHASE_LEVIER = [0, .10, .24, .285, .31, .32, .33, .34, .35, .36, .39, .44,
    .64, .67, .69, .70, .71, .72, .73, .74, .77, .80, .94, 1];
  const PENTES_LEVIER = PHASE_LEVIER.map((v, i, p) => {
    const pente = j => (p[j + 1] - p[j]) / (TEMPS_LEVIER[j + 1] - TEMPS_LEVIER[j]);
    if (i === 0 || i === p.length - 1) return pente(i ? i - 1 : 0);
    return 2 / (1 / pente(i - 1) + 1 / pente(i));
  });
  // Volant (braquage phi), levier (passage t, grille de départ gA et d'arrivée gB) et mains, d'après H.cle = (phi, t,
  // gAx, gAy, gBx, gBy). lisse(a, b, x) et borner(x, a, b) (voir plus haut) y sont écrits en place, mêmes opérations.
  // Volant : jante gainée, trois branches d'aluminium ajourées, flasque, cache et vis, ruban blanc en haut de la jante.
  // Mains : un seul maillage par main (src/main.js), fixe dans le repère de la jante, au-dessus des deux branches latérales,
  // comme dans vroom-unreal : doigts serrés autour du tube, pouce couché le long de la jante. La manche de la
  // combinaison sort de la manchette dans l'axe de la main, puis descend vers le coude articulé dans la cuve.
  // L'ancien cadrage isolé conserve son coude sous l'image. Pendant un changement de rapport, la main droite
  // va au pommeau, s'y pose paume vers le bas, puis revient.
  function majVolant(H) {
    const cle = H.cle, phi = cle[0], gAx = cle[2], gAy = cle[3], gBx = cle[4], gBy = cle[5];
    let t = cle[1];
    if (H.piloteReel && t > 0 && t < 1) {
      let i = 0;
      while (t > TEMPS_LEVIER[i + 1]) i++;
      const dt = TEMPS_LEVIER[i + 1] - TEMPS_LEVIER[i], u = (t - TEMPS_LEVIER[i]) / dt;
      t = PHASE_LEVIER[i] + (PHASE_LEVIER[i + 1] - PHASE_LEVIER[i]) * u * u * (3 - 2 * u)
        + dt * u * (1 - u) * ((1 - u) * PENTES_LEVIER[i] - u * PENTES_LEVIER[i + 1]);
    }
    const cp = Math.cos(phi), sp = Math.sin(phi), J = H.rJante.m;
    for (let k = 0; k < 3; k++) { U[k] = WU[k] * cp + WR[k] * sp; RD[k] = -WU[k] * sp + WR[k] * cp; }
    J[0] = U[0]; J[1] = U[1]; J[2] = U[2]; J[3] = WN[0]; J[4] = WN[1]; J[5] = WN[2];                 // jante : [u, wn, u × wn]
    J[6] = U[1] * WN[2] - U[2] * WN[1]; J[7] = U[2] * WN[0] - U[0] * WN[2]; J[8] = U[0] * WN[1] - U[1] * WN[0];
    poseeDans(H.jante.o, CV, J, FORMES.jante.centre);
    poseeDans(H.branches.o, BRANCHES, J, FORMES.branches.centre);
    if (H.moyeu.length >= 4) {
      const bg = H.moyeu[2].o, bd = H.moyeu[3].o;
      for (let k = 0; k < 3; k++) { bg[k] = CV[k] - RD[k] * .072 + WN[k] * .012; bd[k] = CV[k] + RD[k] * .072 + WN[k] * .012; }
      versVoiture(bg); versVoiture(bd);
    }
    { const o = H.ruban.o; o[0] = CV[0] + U[0] * RV; o[1] = CV[1] + U[1] * RV; o[2] = CV[2] + U[2] * RV; versVoiture(o); }
    AXE[0] = RD[0]; AXE[1] = RD[1]; AXE[2] = RD[2]; selonAxeDans(H.ruban.rep.m, AXE);
    // Levier de vitesses à droite : tige et pommeau d'aluminium, qui passe d'une position de la grille à l'autre
    let u = H.piloteReel ? (t - .46) / (.62 - .46) : (t - .25) / (.6 - .25); u = u < 0 ? 0 : u > 1 ? 1 : u;
    const ax = H.piloteReel ? PILOTE_LEVIER_DECALAGE[0] / .9 : 0;
    const ay = H.piloteReel ? PILOTE_LEVIER_DECALAGE[1] / .9 : 0;
    const az = H.piloteReel ? PILOTE_LEVIER_DECALAGE[2] / .9 : 0;
    const w = u * u * (3 - 2 * u), pX = LEVIER[0] + gAx + (gBx - gAx) * w + ax, pY = LEVIER[1] + ay, pZ = LEVIER[2] + gAy + (gBy - gAy) * w + az;
    const piedY = H.piloteReel ? LEVIER[1] + ay + (PILOTE_PIED_LEVIER[1] - PILOTE_LEVIER[1]) / .9 : PIED[1];
    const tx = pX - (PIED[0] + ax), ty = pY - piedY, tz = pZ - (PIED[2] + az);
    { const o = H.tige.o; o[0] = PIED[0] + ax + tx * .5; o[1] = piedY + ty * .5; o[2] = PIED[2] + az + tz * .5; versVoiture(o); }
    AXE[0] = tx; AXE[1] = ty; AXE[2] = tz; hypotDans(AXE, 3);
    H.tige.objet.s[1] = AXE[3] * K;
    selonAxeDans(H.tige.rep.m, AXE);
    { const o = H.pommeau.o; o[0] = pX; o[1] = pY; o[2] = pZ; versVoiture(o); }
    u = H.piloteReel ? (t - .24) / (.44 - .24) : t / .3; u = u < 0 ? 0 : u > 1 ? 1 : u;
    let u2 = H.piloteReel ? (t - .64) / (.80 - .64) : (t - .65) / (1 - .65); u2 = u2 < 0 ? 0 : u2 > 1 ? 1 : u2;
    const vl = u * u * (3 - 2 * u) * (1 - u2 * u2 * (3 - 2 * u2)), cP = Math.cos(PRISE), sP = Math.sin(PRISE);
    // Déplier les doigts avant de reculer le poignet. Au retour, rejoindre la jante
    // avant de refermer la prise. Les deux vues lisent les mêmes phases.
    let ouvrir = t / .10, fermer = (t - .94) / .06, sortir = (t - .10) / .04, rentrer = (t - .90) / .04;
    ouvrir = ouvrir < 0 ? 0 : ouvrir > 1 ? 1 : ouvrir; fermer = fermer < 0 ? 0 : fermer > 1 ? 1 : fermer;
    sortir = sortir < 0 ? 0 : sortir > 1 ? 1 : sortir; rentrer = rentrer < 0 ? 0 : rentrer > 1 ? 1 : rentrer;
    const ouverture = ouvrir * ouvrir * (3 - 2 * ouvrir) * (1 - fermer * fermer * (3 - 2 * fermer));
    const radial = sortir * sortir * (3 - 2 * sortir) * (1 - rentrer * rentrer * (3 - 2 * rentrer));
    let reculer = (t - .14) / .10, avancer = (t - .80) / .10;
    reculer = reculer < 0 ? 0 : reculer > 1 ? 1 : reculer; avancer = avancer < 0 ? 0 : avancer > 1 ? 1 : avancer;
    const retrait = reculer * reculer * (3 - 2 * reculer) * (1 - avancer * avancer * (3 - 2 * avancer));
    for (let h = 0; h < 2; h++) {
      const main = H.mains[h], k = main.k, F = main.rep.m, co = main.coude;
      // repère de la prise : x vers le pilote, y le long de la jante vers le haut, z vers le moyeu (miroir à gauche)
      for (let i = 0; i < 3; i++) { const rk = RD[i] * k; EX[i] = U[i] * cP + rk * sP; HT[i] = U[i] * sP - rk * cP; }
      let gx = CV[0] + EX[0] * RV, gy = CV[1] + EX[1] * RV, gz = CV[2] + EX[2] * RV, ecart = 0, doigtsGeste = -1;
      F[0] = WN[0]; F[1] = WN[1]; F[2] = WN[2]; F[3] = HT[0]; F[4] = HT[1]; F[5] = HT[2]; F[6] = -k * EX[0]; F[7] = -k * EX[1]; F[8] = -k * EX[2];
      if (k > 0 && (vl > 0 || H.piloteReel && ouverture > 0)) {
        // La paume rejoint réellement le pommeau (jeu de 0,9 mm), au lieu de flotter 18 mm au-dessus.
        const reculPaume = H.piloteReel ? 0 : .020, leveePaume = H.piloteReel ? .008 : .030;
        const ciX = (pX + WN[0] * reculPaume) + WU[0] * leveePaume, ciY = (pY + WN[1] * reculPaume) + WU[1] * leveePaume, ciZ = (pZ + WN[2] * reculPaume) + WU[2] * leveePaume;
        // cockpit-3 : doigts fermés, ils traversaient le tore de la jante (jusqu'à 12,5 mm) et la branche de 3 h
        // pendant le trajet ; la main s'écarte d'abord vers le dehors et vers le pilote avant de tourner, et le
        // gant passe en variante doigts ouverts dès qu'il ne touche plus le tube, puis coiffe le pommeau en demi-prise.
        let pPom1 = (t - .38) / .08, pPom2 = (t - .62) / .08;
        pPom1 = pPom1 < 0 ? 0 : pPom1 > 1 ? 1 : pPom1; pPom2 = pPom2 < 0 ? 0 : pPom2 > 1 ? 1 : pPom2;
        const prisePommeau = pPom1 * pPom1 * (3 - 2 * pPom1) * (1 - pPom2 * pPom2 * (3 - 2 * pPom2));
        ecart = H.piloteReel ? ouverture * (1 - .32 * prisePommeau) : Math.min(t, 1 - t) / .02; ecart = ecart < 0 ? 0 : ecart > 1 ? 1 : ecart;
        const mouvement = H.piloteReel ? retrait : ecart, dehors = H.piloteReel ? radial : ecart, degagement = H.piloteReel ? .022 : .016, reculPrise = H.piloteReel ? .084 : .016;
        // Le recul supplémentaire contourne aussi le pommeau par le haut :
        // garder sa hauteur initiale ferait passer la manchette sur la boule.
        gx = gx + EX[0] * degagement * dehors + WN[0] * reculPrise * mouvement;
        gy = gy + EX[1] * degagement * dehors + WN[1] * reculPrise * mouvement;
        gz = gz + EX[2] * degagement * dehors - (H.piloteReel ? .022*Math.max(0,sp)*mouvement : 0) + WN[2] * reculPrise * mouvement;
        // Point de contrôle surélevé du Bézier : la main contourne le pommeau avant de s'y poser.
        // Le cadrage isolé garde sa courbe historique ; le pilote commun porte cette courbe au poignet.
        // Quand la prise droite est sous le moyeu, contourner la jante par l'arrière au retour du levier.
        // Les doigts ouverts gardent leur longueur : dans le braquage qui place
        // la main droite en bas, leur retour contourne la jante côté pilote.
        const reculTrajet = H.piloteReel ? .125 * Math.max(0, sp) + .065 * Math.max(0, -sp) : 0;
        const hauteurTrajet = H.piloteReel ? .23 - .204 * Math.max(0, sp) + .046 * Math.max(0, -sp) : .15;
        // Courbe du poignet, puis pose du gant autour de ce poignet. La courbe de l'ancien cadrage portait
        // le point de prise : le pivot du gant emportait alors la manchette au travers du pommeau.
        const poignet = main.pivot;
        let cibleX = ciX, cibleY = ciY, cibleZ = ciZ;
        if (H.piloteReel) {
          const wx = F[0] * poignet[0] + F[3] * poignet[1] + F[6] * poignet[2], wy = F[1] * poignet[0] + F[4] * poignet[1] + F[7] * poignet[2], wz = F[2] * poignet[0] + F[5] * poignet[1] + F[8] * poignet[2];
          const c = Math.cos(Math.PI / 2 + phi), s = Math.sin(Math.PI / 2 + phi), d = WN[0] * wx + WN[1] * wy;
          gx += wx; gy += wy; gz += wz;
          cibleX += wx * c + WN[1] * wz * s + WN[0] * d * (1 - c);
          cibleY += wy * c - WN[0] * wz * s + WN[1] * d * (1 - c);
          cibleZ += wz * c + (WN[0] * wy - WN[1] * wx) * s;
        }
        // La main passe au-dessus et à l'intérieur du pommeau, puis repose sa paume dessus.
        const soX = cibleX + WU[0] * hauteurTrajet + WN[0] * reculTrajet, soY = cibleY + WU[1] * hauteurTrajet + WN[1] * reculTrajet;
        // Rentrer sous le jonc suivant l'angle de prise sans déplacer les deux extrémités du trajet.
        const soZ = cibleZ + WU[2] * hauteurTrajet + WN[2] * reculTrajet - (H.piloteReel ? .030 * cp * cp + .060 * Math.max(0, sp) - .046 * Math.max(0, -sp) : 0);
        gx = gx * (1 - vl) ** 2 + soX * 2 * vl * (1 - vl) + cibleX * vl ** 2; gy = gy * (1 - vl) ** 2 + soY * 2 * vl * (1 - vl) + cibleY * vl ** 2; gz = gz * (1 - vl) ** 2 + soZ * 2 * vl * (1 - vl) + cibleZ * vl ** 2;
        // cockpit-4 : le repère de départ porte déjà −phi ; sans le +phi, la paume restait tournée du braquage au
        // pommeau (91,5° du bas volant à fond)
        // La main se dégage avant de pivoter et retrouve l'angle de la jante avant de s'en rapprocher.
        // Le pivot attend que les doigts de longueur conservée aient dépassé
        // la jante ; au retour il s'achève avant leur rapprochement du volant.
        let a = H.piloteReel ? (t - .28) / (.44 - .28) : t / .10; a = a < 0 ? 0 : a > 1 ? 1 : a;
        let b = H.piloteReel ? (t - .64) / (.76 - .64) : (t - .86) / (1 - .86); b = b < 0 ? 0 : b > 1 ? 1 : b;
        ANGLE[0] = a * a * (3 - 2 * a) * (1 - b * b * (3 - 2 * b)) * (Math.PI / 2 + phi);
        tournerColonnes(F, WN, ANGLE);
        if (H.piloteReel) {
          gx -= F[0] * poignet[0] + F[3] * poignet[1] + F[6] * poignet[2];
          gy -= F[1] * poignet[0] + F[4] * poignet[1] + F[7] * poignet[2];
          gz -= F[2] * poignet[0] + F[5] * poignet[1] + F[8] * poignet[2];
        }
        // Le poignet s’oriente vers le coude autour de la poignée. La paume
        // reste couchée sur le pommeau tout au long de son déplacement.
        AXE[0] = 0; AXE[1] = 1; AXE[2] = 0; ANGLE[0] = -.98 * vl - (H.reculVolant ? 1.24 - .34 * Math.max(0, sp) : .55) * vl * (1 - vl);
        tournerColonnes(F,AXE,ANGLE);
      }
      if (cle[6] && k === cle[7] && cle[8] > 0) {
        const intensite = cle[8], mouvement = portionGeste(intensite, .42, 1), dehors = portionGeste(intensite, .16, .26);
        const recul = H.reculVolant ? portionGeste(intensite, .165, .34) : portionGeste(intensite, .26, .44);
        const releve = portionGeste(intensite, .36, .54);
        ecart = portionGeste(intensite, 0, .16);
        // Depuis la jante abaissée et avancée, dégager le poignet vers le haut et vers le pilote
        // avant le geste latéral ; la manche franchit le jonc avec la même portée physique des os.
        gx += EX[0] * .032 * dehors + (WN[0] * .105 + WU[0] * .045) * recul - .050 / K * releve;
        gy += EX[1] * .032 * dehors + (WN[1] * .105 + WU[1] * .045) * recul + .080 / K * releve;
        gz += EX[2] * .032 * dehors + (WN[2] * .105 + WU[2] * .045) * recul;
        const poignet = main.pivot;
        let wx = gx + F[0] * poignet[0] + F[3] * poignet[1] + F[6] * poignet[2];
        let wy = gy + F[1] * poignet[0] + F[4] * poignet[1] + F[7] * poignet[2];
        let wz = gz + F[2] * poignet[0] + F[5] * poignet[1] + F[8] * poignet[2];
        // La main haute est déjà devant la visière : son dégagement ne recule jamais la manchette dans le casque.
        const departX = H.reculVolant ? (.591 + (.059 + .028 * dehors) * Math.max(0, -k * sp)) + H.reculVolant : .780;
        wx = Math.max(wx, (departX - ORIGINE_HABITACLE[0]) / K);
        // Poignet à côté du casque, au-dessus du jonc. Une seule main quitte le volant, l'autre garde sa prise.
        // Le salut oscille légèrement, le poing se lève de 8 mm : les modulations s'annulent avec le geste.
        const onde = Math.sin(cle[9] * Math.PI * 6) * mouvement;
        const cibleX = (H.reculVolant ? .695 + H.reculVolant - ORIGINE_HABITACLE[0] : .760 - ORIGINE_HABITACLE[0]) / K;
        const cibleY = ((H.reculVolant ? .988 : .930) + (cle[6] === 2 ? .008 * onde : 0) - ORIGINE_HABITACLE[1]) / K;
        const cibleZ = (k * ((H.reculVolant ? .224 : .240) + (cle[6] === 3 ? .010 * onde : 0)) - ORIGINE_HABITACLE[2]) / K;
        const contour = 4 * mouvement * (1 - mouvement);
        if (H.reculVolant) {
          const ouvrirCoude = portionGeste(intensite, .25, .54);
          wz += (k * .121 / K - wz) * ouvrirCoude;
          wy += (1 - mouvement) * (.012 - .012 * Math.max(0, k * sp) * (1 - releve)) * recul;
        }
        // Au braquage, la main basse passe derrière celle restée sur le haut de la jante.
        // Le détour cesse avant la pose haute, pour conserver la garde devant le casque.
        const croisement = Math.max(0, k * phi / VOLANT.course) * (1 - portionGeste(mouvement, .45, .65));
        wx += (cibleX - wx) * mouvement - (H.reculVolant ? .026 : .015 + .040 * croisement) / K * contour;
        wy += (cibleY - wy) * mouvement;
        wz += (cibleZ - wz) * mouvement + (H.reculVolant ? k * .028 * contour / K : 0);
        // Annuler le braquage avant de redresser la main : matrices orthonormales et poignet fixe sous les doigts.
        ANGLE[0] = phi * mouvement; tournerColonnes(F, WN, ANGLE);
        AXE[0] = 0; AXE[1] = 0; AXE[2] = 1; ANGLE[0] = (Math.PI / 2 + TAU) * mouvement; tournerColonnes(F, AXE, ANGLE);
        AXE[0] = 1; AXE[1] = 0; AXE[2] = 0; ANGLE[0] = -k * Math.atan2(B.main.AXE[2], B.main.AXE[0]) * mouvement; tournerColonnes(F, AXE, ANGLE);
        AXE[0] = 0; AXE[1] = 1; AXE[2] = 0; ANGLE[0] = k * (.42 + (cle[6] === 3 ? .09 * onde : 0)) * mouvement; tournerColonnes(F, AXE, ANGLE);
        if (H.reculVolant && k * sp > 0) {
          ANGLE[0] = -k * .67 * (k * sp) * portionGeste(intensite, .16, .40) * (1 - portionGeste(intensite, .48, .70));
          tournerColonnes(F, AXE, ANGLE);
        }
        gx = wx - F[0] * poignet[0] - F[3] * poignet[1] - F[6] * poignet[2];
        gy = wy - F[1] * poignet[0] - F[4] * poignet[1] - F[7] * poignet[2];
        gz = wz - F[2] * poignet[0] - F[5] * poignet[1] - F[8] * poignet[2];
        if (intensite >= .48) doigtsGeste = Math.min(ETAPES_MAIN, Math.floor(portionGeste(intensite, .48, 1) * ETAPES_MAIN + 1e-8));
      }
      const peau=main.pieces[0],pose=doigtsGeste>=0 ? peau.gestes[cle[6]][doigtsGeste]
        : peau.prises[Math.min(ETAPES_MAIN,Math.round(ecart*ETAPES_MAIN))];
      // La colonne de la coque courte recule mais le levier garde son ancrage.
      // Contourner la jante par son bord droit avant de rejoindre le pommeau.
      const recul = (H.reculVolant || 0) / K, debut = .28 + .12 * cp * cp;
      const charge = k > 0 && recul ? Math.max(0, Math.min(1, (vl - debut) / (1 - debut))) : 0;
      const trajet = charge * charge * (3 - 2 * charge);
      // Retrouver la ligne du levier uniquement sur le dernier tiers du trajet.
      const contourLevier = k > 0 && H.piloteReel ? (vl * (2 - vl) - portionGeste(vl, .64, 1)) / K : 0;
      GC[0] = gx - recul * (1 - trajet) - .100 * contourLevier;
      // Avec la main haute, passer sous le saute-vent avant de descendre sur le levier.
      const descente = k > 0 && recul ? portionGeste(vl, .37, .71) * (1 - portionGeste(vl, .71, .97)) : 0;
      // À la sortie de jante, le poignet haut remonte de 20 mm au maximum (vl = 0,1).
      const lever = k > 0 && recul ? Math.max(0, -sp) * vl * (1 - vl) ** 9 : 0;
      GC[1] = gy + .51 * lever - (.065 * Math.max(0, -sp) + .022 * cp * cp) * descente;
      GC[2] = gz + (recul ? .040 : 0) * contourLevier + .046 * 4 * trajet * (1 - trajet) * (1 - .95 * cp * cp * (1 - portionGeste(trajet, .02, .38)));
      // Le jonc de la coque longue est plus près de la paume à mi-trajet.
      if (H.piloteReel && !recul && k > 0) GC[2] -= .026 * cp * cp * vl * (1 - vl) * 4;
      localDans(BOUT,F,GC,VERS_A,k);
      if (H.epaule === EPAULE_ROBE) {
        if (k > 0 && vl > 0 && !cle[6]) {
          const bord = .151 + (sp > 0 ? -.024 : .033) * sp * sp;
          const rentree = (.007 + .053 * Math.max(0, -sp) ** 2) * portionGeste(vl, .66, .78);
          const exces = K * BOUT[2] - (bord - rentree);
          if (exces > 0) {
            // Lissage aux deux extrémités. Garder les scalaires dans la boucle de pose.
            const sortie = Math.min(1, vl / .05), arrivee = Math.max(0, Math.min(1, (vl - .75) / (.985 - .75)));
            const rappel = exces * exces / (.016 + exces) / K * sortie * sortie * (3 - 2 * sortie) * (1 - arrivee * arrivee * (3 - 2 * arrivee));
            GC[2] -= rappel; BOUT[2] -= rappel;
          }
        }
        // Avant la résolution du coude, dégager la prise de la poitrine.
        // Le poignet passe plus près du corps quand la main droite quitte
        // le volant, mais doit rester à plus de 33 - 27 cm de l'épaule.
        const x = ORIGINE_HABITACLE[0] + K * BOUT[0], y = ORIGINE_HABITACLE[1] + K * BOUT[1];
        const z = k * (ORIGINE_HABITACLE[2] + K * BOUT[2]);
        const retrait = k > 0 && !cle[6] ? 1 - portionGeste(z, .110, .152) : 0;
        const ecart2 = (y - EPAULE_ROBE[1]) ** 2 + (z - EPAULE_ROBE[2]) ** 2;
        const rayon = OS_BRAS - OS_AVANT_BRAS + .014;
        const arrivee = Math.max(0, Math.min(1, vl / .30)), hauteur = Math.max(0, Math.min(1, (y - .56) / .11));
        const repli = k > 0 && !cle[6] ? .052 * Math.max(0, -sp) * arrivee * arrivee * (3 - 2 * arrivee) * hauteur * hauteur * (3 - 2 * hauteur) : 0;
        const bas = Math.max(0, Math.min(1, (.65 - y) / .11));
        const marge = cle[6] && cle[7] === k ? .021 * portionGeste(cle[8], .18, .34) : Math.max(.049 * retrait, repli);
        const plancher = .579 - marge + (k > 0 && !cle[6] ? .116 * bas * bas * (3 - 2 * bas) * radial : 0);
        // Du côté haut, limiter le recul seulement à hauteur et dans la largeur du casque.
        const visiere = .515 + .130 * Math.max(0, Math.min(1, (y - .745) / .072))
          * Math.max(0, Math.min(1, (.163 - z) / .073));
        const limite = Math.max(visiere, plancher, EPAULE_ROBE[0] + Math.sqrt(Math.max(0, rayon * rayon - ecart2)));
        if (x < limite) {
          const avance = (limite - x) / K;
          GC[0] += avance; BOUT[0] += avance;
        }
      }
      monde(peau.o,F,pose.c,GC);versVoiture(peau.o);
      peau.objet.shape=pose.nom;peau.objet.s=pose.s;
      localDans(ICI,F,GC,VERS_B,k);
      for(let j=0;j<3;j++)main.poignet[j]=BOUT[j];
      versVoiture(main.poignet);
      if (H.piloteReel) articulationPilote(H, h);
      else { co[0] = COUDE[0]; co[1] = COUDE[1]; co[2] = k * COUDE[2]; }
    }
  }

  function actualiserInstruments(H, etat) {
    const ralenti = B.conduite?.PARAMS.ralenti ?? 4000, regime = Number.isFinite(etat.regime) ? etat.regime : ralenti;
    const r = etat.rapport, kmh = Math.min(999, Math.max(0, Math.round(etat.kmh || 0))), cle = H.instrumentsCle;
    // La vue cockpit relit la même planche après la pose du pilote ; les glaces la relisent aussi.
    // Le cache ne garde que ses entrées, sans pose monde ni valeur propre à une caméra.
    if (H.instrumentsPrets && Object.is(cle[0], regime) && Object.is(cle[1], r) && Object.is(cle[2], kmh) && Object.is(cle[3], ralenti)) return;
    H.instrumentsPrets = typeof r === 'number';
    if (H.instrumentsPrets) { cle[0] = regime; cle[1] = r; cle[2] = kmh; cle[3] = ralenti; }
    // Planche : lampe de régime ; compte-tours (graduations ivoire tous les 1 000 tr/min, zone rouge dès 12 000,
    // aiguille orange) ; température d'eau à gauche, pression d'huile à droite (elle suit le régime) ; témoin vert du
    // contact, témoin rouge (ralenti ou surrégime ; voi-8 : jamais sous le ralenti de conduite.js, seuil pris dans PARAMS)
    allumer(H.lampe.objet, regime > REGIME_LAMPE && etat.rapport > 0 && etat.rapport < 6, LAMPE_ALLUMEE, LAMPE_ETEINTE, 3.2);
    allumer(H.alerte.objet, regime > 12600 || regime < ralenti + 300, ALERTE, TEMOIN_ETEINT, 1.8);
    // aiguilles : trait d'angle b depuis le centre de son cadran (compte-tours, eau, huile)
    for (let k = 0; k < 3; k++) {
      let v = regime / (k === 2 ? 11000 : 13000); v = v < 0 ? 0 : v > 1 ? 1 : v;
      const b = k === 0 ? -2.36 + 4.72 * v : k === 1 ? -1.2 + 2.4 * (.5 + .2 * v) : -1.2 + 2.4 * (.12 + .78 * v);
      const e = H.aiguilles[k], cb = Math.cos(b), sb = Math.sin(b), d0 = PU[0] * cb + WR[0] * sb, d1 = PU[1] * cb + WR[1] * sb, d2 = PU[2] * cb + WR[2] * sb;
      const c = e.centre, r = e.rayon, m = e.rep.m, o = e.o;
      o[0] = c[0] + d0 * r; o[1] = c[1] + d1 * r; o[2] = c[2] + d2 * r; versVoiture(o);
      m[0] = d0; m[1] = d1; m[2] = d2; m[3] = PN[0]; m[4] = PN[1]; m[5] = PN[2];
      m[6] = d1 * PN[2] - d2 * PN[1]; m[7] = d2 * PN[0] - d0 * PN[2]; m[8] = d0 * PN[1] - d1 * PN[0];
    }
    // Rapport à gauche, vitesse à droite, en segments ambre
    afficher(H.rapport, masqueRapport(r));
    H.diagonale.visible = r < 0;
    for (let k = 0; k < 3; k++) {
      const diviseur = k === 0 ? 100 : k === 1 ? 10 : 1, visible = k === 2 || kmh >= diviseur;
      const groupe = H.vitesse[k];
      afficher(groupe, MASQUE_CHIFFRE[Math.floor(kmh / diviseur) % 10]);
      for (let n = 0; n < groupe.length; n++) groupe[n].visible = visible;
    }
  }

  function habitacle(H, M, ev, sortie, etat) {
    const P = ev.p;
    H.epoque = H.epoque + 1 & 0x3fffffff;
    anglesDans(H.rotM, M);
    actualiserInstruments(H, etat);
    placerTout(H, H.planche, M, P, sortie);
    placerTout(H, H.rapport, M, P, sortie);
    placer(H, H.diagonale, M, P, sortie);
    for (let k = 0; k < 3; k++) placerTout(H, H.vitesse[k], M, P, sortie);
    // Volant, levier et mains : recalculés seulement quand braquage, passage ou rapports changent
    let x = etat.volant || 0; x = x < -1 ? -1 : x > 1 ? 1 : x;
    const expression = ev.pilote || etat;
    let t = 1;
    if (H.piloteReel && Number.isFinite(expression.passageVisuel)) t = +expression.passageVisuel;
    else if (etat.passage !== undefined) t = +etat.passage;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const nA = etat.rapportAvant === undefined ? etat.rapport : etat.rapportAvant, nB = etat.rapport, cle = H.cle;
    CLE[0] = x * VOLANT.course; CLE[1] = t;
    CLE[2] = nA > 0 ? (nA % 2 ? 1 : -1) * .024 : 0; CLE[3] = nA > 0 ? (Math.floor((nA - 1) / 2) - 1) * .017 : 0;   // grille(nA)
    CLE[4] = nB > 0 ? (nB % 2 ? 1 : -1) * .024 : 0; CLE[5] = nB > 0 ? (Math.floor((nB - 1) / 2) - 1) * .017 : 0;   // grille(nB)
    cleExpressions(ev.pilote || etat, H.piloteReel);
    let change = !H.pret;
    for (let i = 0; i < 10; i++) if (!Object.is(cle[i], CLE[i])) { cle[i] = CLE[i]; change = true; }
    if (change) { majVolant(H); H.pret = true; }
    placerTout(H, H.volant, M, P, sortie);
    if (H.piloteReel) placerTout(H, H.supportVolant, M, P, sortie);
    // Rétroviseurs (voir RETRO) : boîtier de la couleur de la voiture, patte vers le flanc de l'habitacle, glace. Le
    // fond de la glace montre ciel, horizon et piste, et les voitures qui suivent à leur place ; quand le jeu pose
    // dessus l'image réelle de la scène arrière (jeu.js, majGlaces), ce fond reste dessous.
    const ciel = etat.ciel || CIEL, brume = etat.brume || BRUME, suiveurs = etat.derriere || PERSONNE, GL = RETRO.l, GH = RETRO.h;
    for (let j = 0; j < 2; j++) {
      const G = H.glaces[j];
      placer(H, G.boitier, M, P, sortie); placer(H, G.patte, M, P, sortie);
      // image réelle posée par le jeu : la glace n'est plus qu'un fond sombre sous elle
      placer(H, G.vive, M, P, sortie);
      if (etat.glaceVive) continue;
      teinte(G.ciel, ciel, .75); placer(H, G.ciel, M, P, sortie);
      teinte(G.brume, brume, .6); placer(H, G.brume, M, P, sortie);
      placer(H, G.fond, M, P, sortie);
      let n = 0;
      for (let i = 0; i < suiveurs.length; i++) {
        if (n >= 5) break;
        const v = suiveurs[i], b = G.c[0] - v.x, a = v.z - G.c[2], f = (Math.atan2(a, b) - G.k * .075) / .30;
        if (b < 2 || b > 90 || Math.abs(f) > 1) continue;
        AXE[0] = a; AXE[1] = b; hypotDans(AXE, 2);
        // cockpit-1 : le suiveur le plus proche est enfoncé plus profond dans la glace (un seul lot, depthFunc LEQUAL) ;
        // cockpit-5 : hauteur et largeur bornées pour que caisse et pneus restent dans la glace
        const dist = AXE[3];
        let large = 1.9 / dist / .6 * GL; large = large < .005 ? .005 : large > GL * .55 ? GL * .55 : large;
        let haut = 1.0 / dist / .24 * GH; haut = haut < .004 ? .004 : haut > GH * .62 ? GH * .62 : haut;
        let zi = f * GL / 2; { const lo = -GL / 2 + .54 * large, hi = GL / 2 - .54 * large; zi = zi < lo ? lo : zi > hi ? hi : zi; }
        let yi = -GH * .08 - haut * .3; { const lo = -GH / 2 + .51 * haut, hi = GH / 2 - haut / 2; yi = yi < lo ? lo : yi > hi ? hi : yi; }
        const xi = -.0032 - .001 * (2 - n);
        const caisse = G.suiveurs[2 * n], pneus = G.suiveurs[2 * n + 1], sc = caisse.objet.s, sp = pneus.objet.s, oc = caisse.o, op = pneus.o;
        oc[0] = xi; oc[1] = yi; oc[2] = zi; versGlace(oc, G); sc[1] = haut; sc[2] = large; caisse.objet.color = v.couleur || H.c2;
        placer(H, caisse, M, P, sortie);
        op[0] = xi - .0006; op[1] = yi - haut * .34; op[2] = zi; versGlace(op, G); sp[1] = haut * .34; sp[2] = large * 1.08;
        placer(H, pneus, M, P, sortie);
        n++;
      }
    }
  }

  // Fantôme du meilleur tour : silhouette translucide, en onze objets permanents. objetsFantome() en rend un jeu à
  // soi : il en faut un par fantôme posé dans une même liste.
  const ROUE_AXE_PLAT = aplatir(ROUE_AXE);
  function objetsFantome() {
    const bleu = [.45, .85, 1], rotM = trois(), rot = trois(), objets = [], o = [];
    for (const nom of ['quille', 'fleche', 'pontons', 'goutte', 'moteur']) {
      objets.push({ shape: FORMES[nom].nom, p: trois(), s: FORMES[nom].taille, r: rotM, fx: true, alpha: .26, color: bleu }); o.push(Float64Array.from(FORMES[nom].centre));
    }
    for (const [c, s] of [[[2.11, .13, 0], [.38, .04, 1.62]], [[-2.05, .90, 0], [.34, .06, 1.10]]]) {
      objets.push({ shape: 'box', p: trois(), s, r: rotM, fx: true, alpha: .26, color: bleu }); o.push(Float64Array.from(c));
    }
    for (const w of ROUES) {
      const f = ROUES_FORMES[w.avant ? 'av' : 'ar'].slicks[2];
      objets.push({ shape: f.nom, p: trois(), s: f.taille, r: rot, fx: true, alpha: .22, color: bleu });
      o.push(Float64Array.of(w.x, w.r, w.z));
    }
    return { objets, o, rotM, rot };
  }
  const FANTOME = objetsFantome();
  function fantome(ev, sortie, objets) {
    const F = objets || FANTOME, M = attitudeDans(MS, ev), P = ev.p;
    anglesDans(F.rotM, M); anglesProduit(F.rot, M, ROUE_AXE_PLAT);
    for (let i = 0; i < F.objets.length; i++) { monde(F.objets[i].p, M, F.o[i], P); sortie.push(F.objets[i]); }
  }

  B.voiture = { AVANCE_ROBE, modele, glacesDe, profilImpact, pointSurNez, preparerPneusService, preparerExpressions, changerPneus, poser, poserRetro, cockpit, fantome, objetsFantome, detailPour, detailRouesPour, distanceRoues2, hypotDans, visible, attitude, angles, mul, mulM, euler, braquages, glacesCockpit, cadreGlace, RETRO, OEIL, POSTE_126CK, ORIGINE_HABITACLE, PILOTE_ASSISE, PILOTE_EPAULES, PILOTE_LEVIER, K, VOLANT, PLANCHE, PENTE_PLANCHE, COUDE, LEVIER, ROUES, EMPATTEMENT, FORMES, SEGMENTS_ROUE, ROUES_FORMES, JANTES_FORMES, ARRIERE_126CK };
})(globalThis.BITUME = globalThis.BITUME || {});
