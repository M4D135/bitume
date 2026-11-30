/* BITUME — arbres procéduraux de Val-Brûlé : feuillu à houppier ramifié, pin sinueux à plateaux, conifère conique à verticilles.
   Géométrie originale générée une fois puis instanciée ; aucune image, aucun son, aucun réseau, aucune dépendance.
   Le vent n'est pas traité ici : le moteur déforme déjà les sommets de matière 27 (botanicalFoliage), pied immobile. */
(function (B) {
  'use strict';

  const PI2 = Math.PI * 2;
  const ESSENCES = Object.freeze(['feuillu', 'pin', 'conifere']);
  const QUALITES = Object.freeze(['low', 'medium', 'high']);
  const MATIERES = Object.freeze({ ecorce: 26, feuillage: 27 });

  // Un palier ajoute des segments le long des courbes et des organes, jamais l'inverse. La silhouette lointaine a
  // ses propres résolutions (SILHOUETTE, plus bas) : aucune forme ne lit segments.loin, gardé pour que la table
  // exportée garde sa forme.
  const BUDGETS = Object.freeze({
    low: Object.freeze({
      segments: Object.freeze({ proche: 3, loin: 2 }),
      feuillu: Object.freeze({ branches: 4, charpentières: 1, amas: 6 }),
      pin: Object.freeze({ étages: 3, branches: 3, amas: 10 }),
      conifere: Object.freeze({ verticilles: 4, branches: 4, amas: 5 }),
    }),
    medium: Object.freeze({
      segments: Object.freeze({ proche: 5, loin: 3 }),
      feuillu: Object.freeze({ branches: 5, charpentières: 2, amas: 9 }),
      pin: Object.freeze({ étages: 4, branches: 4, amas: 17 }),
      conifere: Object.freeze({ verticilles: 6, branches: 5, amas: 9 }),
    }),
    high: Object.freeze({
      segments: Object.freeze({ proche: 7, loin: 4 }),
      feuillu: Object.freeze({ branches: 6, charpentières: 3, amas: 12 }),
      pin: Object.freeze({ étages: 5, branches: 5, amas: 26 }),
      conifere: Object.freeze({ verticilles: 8, branches: 6, amas: 14 }),
    }),
  });

  // Silhouette lointaine. Le décor la montre quand un arbre fait au plus 150 pixels de haut sur 1 080, à 80 m au
  // plus près (bascule par taille projetée, decor.js) : elle garde donc tout ce qui se lit à cette taille. Mêmes pieds,
  // mêmes cimes, mêmes pointes et mêmes amas que la forme proche, tirés du même plan. Un amas est un volume fermé :
  // seules ses faces tournées vers l'extérieur se voient, les autres sont retirées. Un fût garde ses six faces (même
  // anneau de pied que la forme proche) mais perd ses segments intermédiaires, sauf la sinuosité du pin. Une branche
  // devient un prisme droit, avec les quatre faces de la forme proche : à trois, une face tournée vers le soleil
  // s'allumait en blanc au départ des branches de conifère à la bascule. Une charpentière de feuillu cachée dans
  // l'amas de son bout n'est pas dessinée ; l'amas reste à sa place. Les plateaux du pin gardent les huit rayons de
  // la forme proche : à six, leur bord changeait à la bascule. Captures dans le rapport fluidite-2026-11-18/arbres.
  const SILHOUETTE = Object.freeze({
    fut: Object.freeze({ feuillu: 2, pin: 4, conifere: 2 }),
    facesBranche: 4,
    rayonsPlateau: 8,
  });

  function hasard(graine) {
    let n = graine >>> 0;
    return () => {
      n = (n + 0x6D2B79F5) >>> 0;
      let x = Math.imul(n ^ (n >>> 15), n | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  const unite = p => { const l = Math.hypot(...p) || 1; return p.map(v => v / l); };
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const moins = (a, b) => a.map((v, i) => v - b[i]);
  function triangle(sortie, a, b, c, deuxFaces = false) {
    const n = croix(moins(b, a), moins(c, a)), aire = Math.hypot(...n);
    if (aire < 1e-10) return;
    const no = n.map(v => v / aire);
    sortie.push([a, b, c, no, no, no]);
    if (deuxFaces) { const inverse = no.map(v => -v); sortie.push([a, c, b, inverse, inverse, inverse]); }
  }
  const direction = (azim, inclinaison) => [
    Math.cos(inclinaison) * Math.cos(azim), Math.sin(inclinaison), Math.cos(inclinaison) * Math.sin(azim)];

  // Prisme le long d'une courbe P(t). La tangente est prise par différence finie à pas fixe : les anneaux de
  // pied et de tête sont donc calculés par les mêmes formules en proche et en loin, quel que soit le segmentage.
  // La pointe ferme le bois par sa face extérieure. Un second triangle orienté vers l'intérieur
  // disparaît derrière cette enveloppe fermée, y compris sur la carte d'ombre.
  const COIFFES = Object.freeze({ pied: true, tete: 1 });
  function tronc(sortie, P, N, rBas, rHaut, F, coiffes = COIFFES, lisse = coiffes === COIFFES) {
    const tangente = t => unite(moins(P(Math.min(1, t + 1e-3)), P(Math.max(0, t - 1e-3))));
    const disque = t => {
      const c = P(t), a = tangente(t);
      const cote = unite(croix(a, Math.abs(a[1]) < .9 ? [0, 1, 0] : [1, 0, 0]));
      const face = croix(a, cote), r = rBas + (rHaut - rBas) * t;
      const anneau = Array.from({ length: F }, (_, j) => {
        const angle = j * PI2 / F;
        return c.map((v, k) => v + r * (cote[k] * Math.cos(angle) + face[k] * Math.sin(angle)));
      });
      return { c, a, anneau };
    };
    const disques = Array.from({ length: N + 1 }, (_, i) => disque(i / N));
    const debut = sortie.length;
    for (let i = 0; i < N; i++) {
      const A = disques[i], C = disques[i + 1];
      for (let j = 0; j < F; j++) {
        const k = (j + 1) % F;
        triangle(sortie, A.anneau[j], C.anneau[k], C.anneau[j]);
        triangle(sortie, A.anneau[j], A.anneau[k], C.anneau[k]);
      }
    }
    // Arrondi longitudinal du fût. Les coiffes gardent leur arête et les prismes lointains leur éclairage plat.
    if (lisse) lisserSurface(sortie, debut);
    const pied = disques[0], tete = disques[N];
    const pointe = tete.c.map((v, k) => v + tete.a[k] * rHaut * .9);
    for (let j = 0; j < F; j++) {
      const k = (j + 1) % F;
      if (coiffes.pied) triangle(sortie, pied.c, pied.anneau[k], pied.anneau[j]);
      // L'anneau tourne dans le sens direct autour de la tangente : (pointe, j, k) regarde vers l'extérieur.
      if (coiffes.tete) triangle(sortie, pointe, tete.anneau[j], tete.anneau[k]);
    }
    return P(1);
  }
  const courbe = (depart, dir, long, chute) => t => [depart[0] + dir[0] * long * t,
    depart[1] + dir[1] * long * t - chute * t * t, depart[2] + dir[2] * long * t];
  function branche(sortie, depart, dir, long, chute, N, rBas, rHaut, F, coiffes, lisse) {
    return tronc(sortie, courbe(depart, dir, long, chute), N, rBas, rHaut, F, coiffes, lisse);
  }
  // Une normale partagée par sommet sur les surfaces arrondies. Sur un pli fermé, la normale
  // reste dans l'hémisphère visible de sa face, pour conserver le relief des bouquets.
  function lisserSurface(triangles, debut) {
    const normales = new Map();
    for (let j = debut; j < triangles.length; j++) {
      const f = triangles[j], n = f[3];
      for (let k = 0; k < 3; k++) {
        let s = normales.get(f[k]);
        if (!s) { s = [0, 0, 0]; normales.set(f[k], s); }
        for (let a = 0; a < 3; a++) s[a] += n[a];
      }
    }
    for (const [p, s] of normales) normales.set(p, unite(s));
    for (let j = debut; j < triangles.length; j++) {
      const f = triangles[j], n = f[3];
      for (let k = 0; k < 3; k++) {
        const lisse = normales.get(f[k]);
        const cos = lisse[0]*n[0] + lisse[1]*n[1] + lisse[2]*n[2];
        if (cos >= .62) f[3+k] = lisse;
        else {
          const poids = Math.max(.18, .60 * Math.sqrt(Math.max(0, 1 - cos*cos)) - cos);
          f[3+k] = unite(lisse.map((v, a) => v + poids*n[a]));
        }
      }
    }
  }
  // Touffe de feuillage organique bombée et irrégulière (remplace le double cône cartoon).
  // haut et bas sont strictement identiques en proche et en loin (même cime, même emprise, loin < proche).
  function amas(sortie, c, r, F, exterieur = false) {
    const haut = [c[0], c[1] + r * .88, c[2]];
    const bas = [c[0], c[1] - r * .30, c[2]];
    const onde = a => .82 + .12 * Math.sin(3 * a + c[0] * 17.3) + .06 * Math.cos(5 * a + c[2] * 13.7);
    if (exterieur) {
      const anneau = Array.from({ length: F }, (_, j) => {
        const a = j * PI2 / F, rr = r * .88 * onde(a);
        return [c[0] + rr * Math.cos(a), c[1] + r * .10, c[2] + rr * Math.sin(a)];
      });
      for (let j = 0; j < F; j++) {
        const k = (j + 1) % F;
        triangle(sortie, haut, anneau[k], anneau[j]);
        triangle(sortie, bas, anneau[j], anneau[k]);
      }
      return;
    }
    const seg = Math.max(F, 8);
    const debut = sortie.length;
    const anneauBas = Array.from({ length: seg }, (_, j) => {
      const a = j * PI2 / seg, rr = r * onde(a);
      return [c[0] + rr * Math.cos(a), c[1] - r * .14 + r * .04 * Math.sin(2 * a + c[2] * 9), c[2] + rr * Math.sin(a)];
    });
    const anneauHaut = Array.from({ length: seg }, (_, j) => {
      const a = (j + .35) * PI2 / seg, rr = r * .66 * onde(a);
      return [c[0] + rr * Math.cos(a), c[1] + r * .48 + r * .04 * Math.cos(3 * a + c[0] * 11), c[2] + rr * Math.sin(a)];
    });
    for (let j = 0; j < seg; j++) {
      const k = (j + 1) % seg;
      triangle(sortie, anneauBas[j], anneauHaut[j], anneauHaut[k]);
      triangle(sortie, anneauBas[j], anneauHaut[k], anneauBas[k]);
      triangle(sortie, haut, anneauHaut[k], anneauHaut[j]);
      triangle(sortie, bas, anneauBas[j], anneauBas[k]);
    }
    lisserSurface(sortie, debut);
  }
  // Couronne de pin parasol volumétrique organique (épaisseur douce, contour ondulé, pas un disque plat).
  function plateau(sortie, c, r, F, giration, exterieur = false) {
    const haut = [c[0], c[1] + r * .28, c[2]];
    const bas = [c[0], c[1] - r * .10, c[2]];
    const onde = a => .88 + .14 * Math.sin(3 * a + c[0] * 7.1) + .07 * Math.cos(5 * a + c[2] * 11.3);
    if (exterieur) {
      const anneau = Array.from({ length: F }, (_, j) => {
        const a = giration + j * PI2 / F, rr = r * .88 * onde(a);
        return [c[0] + rr * Math.cos(a), c[1] + r * .05, c[2] + rr * Math.sin(a)];
      });
      for (let j = 0; j < F; j++) {
        const k = (j + 1) % F;
        triangle(sortie, haut, anneau[k], anneau[j]);
        triangle(sortie, bas, anneau[j], anneau[k]);
      }
      return;
    }
    const debut = sortie.length;
    const anneauBas = Array.from({ length: F }, (_, j) => {
      const a = giration + j * PI2 / F, rr = r * onde(a);
      return [c[0] + rr * Math.cos(a), c[1] - r * .05 + (j % 2 ? .03 : -.03) * r, c[2] + rr * Math.sin(a)];
    });
    const anneauHaut = Array.from({ length: F }, (_, j) => {
      const a = giration + (j + .3) * PI2 / F, rr = r * .72 * onde(a);
      return [c[0] + rr * Math.cos(a), c[1] + r * .17 + (j % 2 ? .02 : -.02) * r, c[2] + rr * Math.sin(a)];
    });
    for (let j = 0; j < F; j++) {
      const k = (j + 1) % F;
      triangle(sortie, anneauBas[j], anneauHaut[j], anneauHaut[k]);
      triangle(sortie, anneauBas[j], anneauHaut[k], anneauBas[k]);
      triangle(sortie, haut, anneauHaut[k], anneauHaut[j]);
      triangle(sortie, bas, anneauBas[j], anneauBas[k]);
    }
    lisserSurface(sortie, debut);
  }

  // Le plan tire tout le hasard avant toute géométrie : proche et loin partagent pieds, extrémités et dimensions,
  // seul le nombre de segments le long des courbes change. Chaque essence a son générateur à graine fixe.
  const PLANS = new Map();
  function plan(essence, qualite) {
    const cle = essence + '|' + qualite;
    if (PLANS.has(cle)) return PLANS.get(cle);
    const b = BUDGETS[qualite][essence], p = {};
    if (essence === 'feuillu') {
      const r = hasard(0xB01A);
      p.hauteur = .55 + r() * .12;
      p.pente = [(r() - .5) * .16, (r() - .5) * .16];
      p.branches = Array.from({ length: b.branches }, (_, i) => ({
        azim: i * PI2 / b.branches + (r() - .5) * .6,
        attache: .5 + r() * .42,
        inclinaison: .55 + r() * .5,
        long: .24 + r() * .12,
        chute: .04 + r() * .05,
      }));
      p.charpentières = p.branches.map(() => Array.from({ length: b.charpentières }, () => ({
        position: .55 + r() * .4,
        gisement: (r() - .5) * 2.4,
        inclinaison: .3 + r() * .6,
        long: .12 + r() * .07,
        chute: .03 + r() * .04,
      })));
      p.amas = Array.from({ length: b.amas }, () => ({
        r: .13 + r() * .07, d: [(r() - .5) * .06, (r() - .5) * .06, (r() - .5) * .06] }));
    } else if (essence === 'pin') {
      const r = hasard(0xA11E);
      p.hauteur = .95 + r() * .2;
      p.sinuosite = [.08 + r() * .05, .08 + r() * .05, r() * PI2, r() * PI2];
      p.etages = Array.from({ length: b.étages }, (_, e) => ({
        t: .3 + .62 * (b.étages > 1 ? e / (b.étages - 1) : .5),
        azim: e * 2.399963229728653 + (r() - .5) * .5,
        branches: Array.from({ length: b.branches }, (_, i) => ({
          azim: i * PI2 / b.branches + (r() - .5) * .35,
          inclinaison: .1 + r() * .22,
          long: .2 + r() * .1,
          chute: .03 + r() * .03,
          plateau: { r: .12 + r() * .06, giration: r() * PI2 },
        })),
      }));
      p.sommet = { r: .09 + r() * .05, giration: r() * PI2 };
    } else {
      const r = hasard(0xC005);
      p.hauteur = 1.05 + r() * .15;
      p.pente = [(r() - .5) * .06, (r() - .5) * .06];
      p.verticilles = Array.from({ length: b.verticilles }, (_, v) => {
        const t = .12 + .72 * (b.verticilles > 1 ? v / (b.verticilles - 1) : .5);
        return {
          t,
          azim: v * 2.399963229728653 + (r() - .5) * .4,
          branches: Array.from({ length: b.branches }, (_, i) => ({
            azim: i * PI2 / b.branches + (r() - .5) * .3,
            inclinaison: -.25 - r() * .1,
            long: (.3 - .22 * t) * (.85 + r() * .25),
            chute: .01 + r() * .01,
          })),
        };
      });
      p.amas = Array.from({ length: b.amas }, () => ({ r: .085 + r() * .045 }));
    }
    PLANS.set(cle, p);
    return p;
  }

  function feuillu(tri, p, N, nu = false) {
    const P = t => [p.pente[0] * t * t, p.hauteur * t, p.pente[1] * t * t];
    tronc(tri, P, N, .055, .03, 6);
    const pointes = [P(1)];
    p.branches.forEach((br, i) => {
      const depart = P(br.attache);
      const bout = branche(tri, depart, direction(br.azim, br.inclinaison), br.long, br.chute, N, .028, .012, 4);
      pointes.push(bout);
      for (const c of p.charpentières[i]) {
        const depart2 = depart.map((v, k) => v + (bout[k] - v) * c.position);
        pointes.push(branche(tri, depart2, direction(br.azim + c.gisement, c.inclinaison), c.long, c.chute, N, .014, .006, 4));
      }
    });
    if (nu) return;
    let k = 0;
    const poser = c => { const a = p.amas[k++]; amas(tri, [c[0] + a.d[0], c[1] + a.d[1], c[2] + a.d[2]], a.r, 6); };
    poser(pointes[0]);
    for (let i = 1; i <= p.branches.length && k < p.amas.length; i++) poser(pointes[i]);
    for (let i = p.branches.length + 1; k < p.amas.length; i++) poser(pointes[i % pointes.length]);
  }
  function pin(tri, p, N) {
    const [sx, sz, pa, pb] = p.sinuosite;
    const P = t => [sx * Math.sin(4.5 * t + pa) * t, p.hauteur * t, sz * Math.sin(3.7 * t + pb) * t];
    tronc(tri, P, N, .06, .025, 6);
    for (const e of p.etages) {
      const depart = P(e.t);
      for (const br of e.branches) {
        const bout = branche(tri, depart, direction(e.azim + br.azim, br.inclinaison), br.long, br.chute, N, .02, .008, 4);
        plateau(tri, bout, br.plateau.r, 8, br.plateau.giration);
      }
    }
    plateau(tri, P(1), p.sommet.r, 8, p.sommet.giration);
  }
  function conifere(tri, p, N) {
    const P = t => [p.pente[0] * t * t, p.hauteur * t, p.pente[1] * t * t];
    tronc(tri, P, N, .05, .012, 6);
    const pointes = [];
    for (const v of p.verticilles) {
      const depart = P(v.t);
      for (const br of v.branches) {
        const bout = branche(tri, depart, direction(v.azim + br.azim, br.inclinaison), br.long, br.chute, N, .016, .005, 4);
        pointes.push(bout);
        const rBough = (.11 - .065 * v.t) * (.85 + .3 * Math.sin(v.azim + br.azim));
        plateau(tri, bout, rBough, 7, v.azim + br.azim, false);
      }
    }
    const n = pointes.length;
    for (let k = 0; k < p.amas.length; k++) {
      const c = pointes[Math.floor(k * n / p.amas.length)], a = p.amas[k];
      amas(tri, [c[0], c[1] + a.r * .4, c[2]], a.r, 6);
    }
  }

  // Silhouettes lointaines : mêmes courbes P, mêmes points d'attache et mêmes pointes que les générateurs proches
  // ci-dessus (les pointes sont P(1), indépendantes du segmentage), avec le budget SILHOUETTE.
  const SANS_COIFFE = Object.freeze({ pied: false, tete: 0 }), POINTE = Object.freeze({ pied: false, tete: 1 });
  // Indices des pointes qui reçoivent un amas, dans l'ordre de pose de feuillu() : le k-ième amas du plan va à la
  // pointe indicesAmas[k]. Les autres pointes sont des rameaux nus.
  function indicesAmas(p, n) {
    const indices = [0];
    for (let i = 1; i <= p.branches.length && indices.length < p.amas.length; i++) indices.push(i);
    for (let i = p.branches.length + 1; indices.length < p.amas.length; i++) indices.push(i % n);
    return indices;
  }
  function feuilluLoin(tri, p, nu = false, leger = false) {
    const P = t => [p.pente[0] * t * t, p.hauteur * t, p.pente[1] * t * t], F = leger ? 3 : SILHOUETTE.facesBranche;
    // La tête du fût est dans le premier amas, son pied sous terre : aucune coiffe.
    tronc(tri, P, leger ? 1 : SILHOUETTE.fut.feuillu, .055, .03, 6, SANS_COIFFE);
    const pointes = [P(1)], charpentières = new Map();
    p.branches.forEach((br, i) => {
      const depart = P(br.attache);
      const bout = branche(tri, depart, direction(br.azim, br.inclinaison), br.long, br.chute, 1, .028, .012, F, SANS_COIFFE);
      pointes.push(bout);
      for (const c of p.charpentières[i]) {
        const depart2 = depart.map((v, k) => v + (bout[k] - v) * c.position), dir = direction(br.azim + c.gisement, c.inclinaison);
        charpentières.set(pointes.length, [depart2, dir, c.long, c.chute]);
        pointes.push(courbe(depart2, dir, c.long, c.chute)(1));
      }
    });
    // Une charpentière coiffée d'un amas disparaît dedans ; une charpentière nue dessine le bord du houppier
    // (jusqu'à 12 % de la largeur de l'arbre en Moyenne) : elle reste, en prisme droit.
    const portees = indicesAmas(p, pointes.length), coiffees = new Set(portees);
    for (const [i, c] of charpentières) if (nu || !coiffees.has(i)) branche(tri, c[0], c[1], c[2], c[3], 1, .014, .006, F, nu ? POINTE : SANS_COIFFE);
    if (nu) return;
    portees.forEach((i, k) => {
      const c = pointes[i], a = p.amas[k];
      amas(tri, [c[0] + a.d[0], c[1] + a.d[1], c[2] + a.d[2]], a.r, 6, true);
    });
  }
  function pinLoin(tri, p) {
    const [sx, sz, pa, pb] = p.sinuosite, F = SILHOUETTE.facesBranche, R = SILHOUETTE.rayonsPlateau;
    const P = t => [sx * Math.sin(4.5 * t + pa) * t, p.hauteur * t, sz * Math.sin(3.7 * t + pb) * t];
    // La pointe du fût dépasse du plateau sommital : c'est la cime de l'arbre, elle reste.
    tronc(tri, P, SILHOUETTE.fut.pin, .06, .025, 6, POINTE);
    for (const e of p.etages) {
      const depart = P(e.t);
      for (const br of e.branches) {
        const bout = branche(tri, depart, direction(e.azim + br.azim, br.inclinaison), br.long, br.chute, 1, .02, .008, F, SANS_COIFFE);
        plateau(tri, bout, br.plateau.r, R, br.plateau.giration, true);
      }
    }
    plateau(tri, P(1), p.sommet.r, R, p.sommet.giration, true);
  }
  function coniferLoin(tri, p) {
    const P = t => [p.pente[0] * t * t, p.hauteur * t, p.pente[1] * t * t], F = SILHOUETTE.facesBranche;
    tronc(tri, P, SILHOUETTE.fut.conifere, .05, .012, 6, POINTE);
    const pointes = [];
    for (const v of p.verticilles) {
      const depart = P(v.t);
      for (const br of v.branches) {
        const bout = branche(tri, depart, direction(v.azim + br.azim, br.inclinaison), br.long, br.chute, 1, .016, .005, F, SANS_COIFFE);
        pointes.push(bout);
        const rBough = (.11 - .065 * v.t) * (.85 + .3 * Math.sin(v.azim + br.azim));
        plateau(tri, bout, rBough, 6, v.azim + br.azim, true);
      }
    }
    const n = pointes.length;
    for (let k = 0; k < p.amas.length; k++) {
      const c = pointes[Math.floor(k * n / p.amas.length)], a = p.amas[k];
      amas(tri, [c[0], c[1] + a.r * .4, c[2]], a.r, 6, true);
    }
  }

  // Échelle uniforme et centrage sur la boîte englobante de la forme proche, appliqués tels quels à la silhouette :
  // pied au sol et cime tombent aux mêmes coordonnées normalisées. La boîte ne dépend que de la forme proche : ses
  // coordonnées ne bougent pas quand la silhouette change (botanique.test.mjs compare leurs empreintes). La
  // silhouette tient dans cette boîte (vérifié aussi) : elle reste dans le cube unité.
  function normaliser(proche, loin, reference = proche) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const tri of reference) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], tri[i][k]); max[k] = Math.max(max[k], tri[i][k]);
    }
    const taille = Math.max(...max.map((v, i) => v - min[i])), centre = max.map((v, i) => (v + min[i]) / 2);
    const convertir = liste => liste.map(t => t.map((p, i) => i < 3 ? p.map((v, k) => (v - centre[k]) / taille) : unite(p)));
    return { proche: convertir(proche), loin: convertir(loin) };
  }

  const CACHE = new Map();
  function generer(essence, qualite) {
    const p = plan(essence, qualite), N = BUDGETS[qualite].segments.proche;
    const proche = [], loin = [];
    if (essence === 'feuillu') { feuillu(proche, p, N); feuilluLoin(loin, p); }
    else if (essence === 'pin') { pin(proche, p, N); pinLoin(loin, p); }
    else { conifere(proche, p, N); coniferLoin(loin, p); }
    return normaliser(proche, loin);
  }
  function forme(essence, loin, qualite) {
    if (!ESSENCES.includes(essence)) throw new Error('essence inconnue : ' + essence);
    if (!QUALITES.includes(qualite)) throw new Error('qualité inconnue : ' + qualite);
    const cle = essence + '|' + (loin ? 'loin' : 'proche') + '|' + qualite;
    if (!CACHE.has(cle)) {
      const paire = generer(essence, qualite);
      CACHE.set(essence + '|proche|' + qualite, paire.proche);
      CACHE.set(essence + '|loin|' + qualite, paire.loin);
    }
    return CACHE.get(cle);
  }
  function nomForme(essence, loin, qualite) {
    return 'arbre-' + essence + '-' + (loin ? 'loin' : 'proche') + '-' + qualite;
  }
  // En hiver le bois du même feuillu reste à sa place : on retire ses amas de feuilles, sans
  // renormaliser le rameau restant ni déplacer le tronc solide. Un seul objet par arbre et par LOD.
  const NUS = new Map();
  function formeNue(loin, qualite) {
    if (!QUALITES.includes(qualite)) throw new Error('qualité inconnue : ' + qualite);
    if (!NUS.has(qualite)) {
      const p = plan('feuillu', qualite), N = BUDGETS[qualite].segments.proche;
      const reference = [], proche = [], lointain = [];
      feuillu(reference, p, N);
      // Légère : tous les rameaux sont présents, en prismes triangulaires. 72 triangles,
      // comme l'ancienne unique couronne lointaine ; aucun objet JS par branche.
      if (qualite === 'low') feuilluLoin(proche, p, true, true);
      else feuillu(proche, p, N, true);
      feuilluLoin(lointain, p, true, qualite === 'low');
      NUS.set(qualite, normaliser(proche, lointain, reference));
    }
    return NUS.get(qualite)[loin ? 'loin' : 'proche'];
  }
  const nomFormeNue = (loin, qualite) => 'arbre-feuillu-nu-' + (loin ? 'loin' : 'proche') + '-' + qualite;
  // Tronc d'écorce de la version lointaine. Le tronc proche est le cylindre du moteur (16 côtés, 64 triangles) ;
  // à la distance de bascule il ne fait que quelques pixels de large. Même cylindre unité (diamètre 1, hauteur 1,
  // centré) réduit à six faces sans fonds, normales lisses comme le cylindre : le fond est sous terre, le haut dans
  // la couronne. Posé avec la position, la taille, la rotation, la matière et la couleur du tronc proche.
  const TRONC_LOINTAIN = 'arbre-tronc-loin';
  let troncLointain = null;
  function formeTroncLointain() {
    if (troncLointain) return troncLointain;
    const F = 6, sortie = [];
    const normale = j => { const a = j * PI2 / F; return [Math.cos(a), 0, Math.sin(a)]; };
    const point = (j, y) => { const n = normale(j); return [n[0] * .5, y, n[2] * .5]; };
    for (let j = 0; j < F; j++) {
      const k = (j + 1) % F, bj = point(j, -.5), bk = point(k, -.5), hj = point(j, .5), hk = point(k, .5);
      // (bas j, haut j, haut k) et (bas j, haut k, bas k) tournent dans le sens direct vu de l'extérieur.
      sortie.push([bj, hj, hk, normale(j), normale(j), normale(k)], [bj, hk, bk, normale(j), normale(k), normale(k)]);
    }
    return (troncLointain = sortie);
  }
  function organes(essence, qualite) {
    const b = BUDGETS[qualite][essence];
    if (essence === 'feuillu') return Object.freeze({
      pieds: 1, branches: b.branches, charpentières: b.branches * b.charpentières,
      amas: b.amas, pointes: 1 + b.branches * (1 + b.charpentières) });
    if (essence === 'pin') return Object.freeze({
      pieds: 1, étages: b.étages, branches: b.étages * b.branches, amas: b.amas, pointes: b.étages * b.branches + 1 });
    return Object.freeze({
      pieds: 1, verticilles: b.verticilles, branches: b.verticilles * b.branches, amas: b.amas,
      pointes: b.verticilles * b.branches + 1 });
  }
  // Houppier seul pour les alignements dont le tronc possède déjà son solide.
  // Les bouquets et leurs extrémités partagent un maillage instancié.
  const COURONNE_ALLEE = 'arbre-couronne-allee';
  let couronneAllee;
  function formeCouronneAllee() {
    if (couronneAllee) return couronneAllee;
    const triangles = [];
    const tirer = hasard(0x706c6174);
    // Les charpentières portent plusieurs groupes de feuilles, avec du ciel entre les extrémités.
    // Un seul maillage partagé. Les petites gerbes cassent le contour même à contre-jour.
    for (let branche = 0; branche < 10; branche++) {
      const angle = branche * 2.39996, niveau = branche / 9;
      const portee = .38 * Math.sqrt(1 - niveau * niveau);
      const x = portee * Math.cos(angle), z = portee * Math.sin(angle), y = -.27 + .50 * niveau;
      for (let j = 0; j < 4; j++) {
        const a = angle + j * 1.58 + tirer() * .45;
        const d = j ? .108 + tirer() * .062 : 0;
        const c = [x + d * Math.cos(a), y + .085 * tirer(), z + d * Math.sin(a)];
        const r = .155 + .055 * tirer();
        // Un petit cœur fermé occulte les attaches. Les deux étages de gerbes formées
        // de deux pans laissent passer le ciel entre les feuilles, aussi bien vus du dessous.
        const coeur = .55 * r;
        amas(triangles, c, coeur, 4, true);
        for (let k = 0; k < 12; k++) {
          const haut = k >= 6, az = a + k * 2.39996 + .31 * tirer();
          const ca = Math.cos(az), sa = Math.sin(az);
          const radial = (.04 + .05 * tirer()) * r;
          const pied = [c[0] + ca * radial, c[1] + (haut ? .26 : .03) * r, c[2] + sa * radial];
          const long = r * (haut ? .64 + .28 * tirer() : .75 + .26 * tirer());
          const largeur = long * (.31 + .16 * tirer()), roulis = (tirer() - .5) * largeur;
          const denivele = (haut ? .15 + .27 * tirer() : -.13 - .20 * tirer()) * r;
          const mx = pied[0] + .55 * long * ca, mz = pied[2] + .55 * long * sa;
          const my = pied[1] + .60 * denivele + largeur * .32;
          const gauche = [mx - largeur * sa, my + roulis, mz + largeur * ca];
          const droite = [mx + largeur * sa, my - roulis, mz - largeur * ca];
          const pointe = [pied[0] + long * ca, pied[1] + denivele, pied[2] + long * sa];
          const debut = triangles.length;
          triangle(triangles, pied, gauche, pointe, true);
          triangle(triangles, pied, pointe, droite, true);
          // De part et d'autre de la nervure, le limbe se courbe sans cassure lumineuse.
          const g = triangles[debut], enversG = triangles[debut+1];
          const d = triangles[debut+2], enversD = triangles[debut+3];
          const nervure = unite(g[3].map((v, i) => v + d[3][i])), envers = nervure.map(v => -v);
          g[3] = g[5] = d[3] = d[4] = nervure;
          enversG[3] = enversG[4] = enversD[3] = enversD[5] = envers;
        }
      }
    }
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const tri of triangles) for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], tri[j][i]); max[i] = Math.max(max[i], tri[j][i]);
    }
    const taille = max.map((v, i) => v - min[i]);
    couronneAllee = triangles.map(t => t.map((p, j) => j < 3
      ? p.map((v, i) => (v - min[i]) / taille[i] - .5)
      : unite(p.map((v, i) => v * taille[i]))));
    return couronneAllee;
  }
  const RAMURE_ALLEE = 'ramure-allee';
  let ramureAllee;
  function formeRamureAllee() {
    if (ramureAllee) return ramureAllee;
    const triangles = [];
    for (let k = 0; k < 9; k++) {
      const a = k * 2.39996, y = -.44 + .049*k;
      const axe = t => [.36*t*Math.cos(a+.18*t), y+.42*t+.10*t*t, .36*t*Math.sin(a+.18*t)];
      tronc(triangles, axe, 3, .027, .009, 6, SANS_COIFFE, true);
      for (const signe of [-1, 1]) {
        const origine = axe(.64), b = a + signe*.63;
        branche(triangles, origine, direction(b,.55), .18, -.025, 2, .014, .004, 5, SANS_COIFFE, true);
      }
    }
    return (ramureAllee = triangles);
  }
  function installer(rendu) {
    if (!rendu || typeof rendu.forme !== 'function') return false;
    for (const essence of ESSENCES) for (const loin of [false, true]) for (const qualite of QUALITES)
      rendu.forme(nomForme(essence, loin, qualite), forme(essence, loin, qualite));
    for (const loin of [false, true]) for (const qualite of QUALITES)
      rendu.forme(nomFormeNue(loin, qualite), formeNue(loin, qualite));
    rendu.forme(RAMURE_ALLEE, formeRamureAllee());
    rendu.forme(COURONNE_ALLEE, formeCouronneAllee());
    rendu.forme(TRONC_LOINTAIN, formeTroncLointain());
    return true;
  }
  const matiere = partie => MATIERES[partie];

  B.botanique = { ESSENCES, QUALITES, BUDGETS, SILHOUETTE, MATIERES, TRONC_LOINTAIN, COURONNE_ALLEE, RAMURE_ALLEE, forme, nomForme, formeNue, nomFormeNue, formeTroncLointain,
    organes, installer, matiere };
  installer(typeof window !== 'undefined' ? window.FRender : globalThis.FRender);
})(globalThis.BITUME = globalThis.BITUME || {});
