// Grand vent et orage (David, 14/12/2026 : « le vent, avec arbres qui bougent beaucoup et feuilles qui volent »,
// « tempête orages éclairs », « il faut même que ça soit abusé les mouvements lors des tempêtes »).
// Le moteur couche arbres et herbes (FERRO 0.3.73) ; ce module fait voler feuilles et brindilles, et trace les éclairs.
// Pièces de src/poste : vent-champ (rafales transportées), feuilles-vol (vol et contact au sol), foudre (canal et branches).
(function (B) {
  'use strict';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const FEUILLES = Object.freeze({ off: 0, low: 150, medium: 320, high: 620, ultra: 860 }), BRINDILLES = 26;
  // Nappe de feuilles arrachées aux cimes : une boîte périodique portée par la dérive exacte du vent, comme la pluie.
  const NAPPE = Object.freeze({ off: 0, low: 160, medium: 420, high: 900, ultra: 1300 }), COTE = 66, HAUT = 12;
  const modulo = (x, n) => x - Math.floor(x / n) * n;
  const TRAITS = 260, GAINE = 60, DUREE_ECLAIR = .85;
  // Palettes linéaires par saison : teintes d'arrachage, du vert vif de l'été aux ors de l'automne.
  const PALETTES = {
    automne: [[.78, .24, .035], [.92, .48, .06], [.56, .12, .03], [.80, .58, .10], [.40, .20, .06]],
    ete: [[.16, .30, .05], [.24, .38, .07], [.10, .22, .04], [.42, .40, .09]],
    printemps: [[.26, .44, .08], [.18, .34, .06], [.86, .62, .66], [.90, .84, .80]],
    hiver: [[.30, .19, .10], [.22, .14, .08], [.38, .27, .15]]
  };
  const PART_SAISON = { automne: 1, printemps: .7, ete: .75, hiver: .3 };
  let pretes = false;
  // Feuille unitaire (longueur 1 sur X, demi-largeur .3 sur Z), pliée sur sa nervure, vue des deux faces ; brindille fourchue.
  function formes() {
    if (pretes) return true;
    const F = globalThis.FRender;
    if (!F || !F.forme) return false;
    const contour = [[-.5, 0], [-.30, .13], [-.16, .30], [-.04, .17], [.16, .29], [.24, .13], [.5, 0]];
    const tri = [], face = (a, b, c) => {
      const u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, m = n.map(v => v / l), o = m.map(v => -v);
      tri.push([a, b, c, m, m, m], [a, c, b, o, o, o]);
    };
    for (const cote of [-1, 1]) for (let i = 0; i < contour.length - 1; i++) {
      const p = contour[i], q = contour[i + 1], y = v => .06 * (v[1] / .3), axe = v => [v[0], 0, 0];
      if (p[1] > 0) face(axe(p), [p[0], y(p), p[1] * cote], axe(q));
      if (q[1] > 0) face(axe(q), [p[0], y(p), p[1] * cote], [q[0], y(q), q[1] * cote]);
    }
    F.forme('tempete-feuille', tri);
    const bois = [], barre = (a, b, e) => {
      const d = b.map((v, k) => v - a[k]), l = Math.hypot(...d), n = [-d[2] / l, 0, d[0] / l], h = [0, 1, 0];
      const tour = p => [0, 1, 2].map(i => { const t = i * 2 * Math.PI / 3; return p.map((v, k) => v + e * (Math.cos(t) * n[k] + Math.sin(t) * h[k])); });
      const A = tour(a), C = tour(b);
      for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, t = (i + .5) * 2 * Math.PI / 3, N = n.map((v, k) => Math.cos(t) * v + Math.sin(t) * h[k]);
        for (const f of [[A[i], A[j], C[j]], [A[i], C[j], C[i]], [A[i], C[j], A[j]], [A[i], C[i], C[j]]]) bois.push([...f, N, N, N]); }
    };
    barre([-.5, 0, 0], [.5, 0, .04], .018); barre([.02, 0, .02], [.34, .10, .24], .012); barre([-.18, 0, .01], [.06, -.06, -.22], .011);
    F.forme('tempete-brindille', bois);
    pretes = true; return true;
  }
  const objet = shape => ({ shape, p: [0, 0, 0], s: [0, 0, 0], r: [0, 0, 0], color: [1, 1, 1], alpha: 0, emissive: 0, mat: 7,
    fx: true, overlay: false, outdoor: true, surface: 'object', windResponsive: false });
  const trait = () => ({ shape: 'box', p: [0, 0, 0], s: [0, 0, 0], r: [0, 0, 0], color: [.80, .86, 1], alpha: 0, emissive: 9, mat: 7, fx: true, fog: 0 });

  function creer(graine, decor) {
    if (!formes()) return null;
    return { graine: (Number(graine) || 1) >>> 0, decor, sols: new Map(), champ: null, cleChamp: '', vues: [null, null], mesure: { feuilles: 0, brindilles: 0, traits: 0 } };
  }
  // Le vol ne demande le sol qu'une fois par case de 3 m : des centaines de feuilles passent sur les mêmes cases.
  function solDe(e, x, z) {
    const i = Math.floor(x / 3), j = Math.floor(z / 3), cle = i * 1000003 + j;
    let y = e.sols.get(cle);
    if (y === undefined) {
      const f = e.decor && typeof e.decor.sol === 'function' ? e.decor.sol((i + .5) * 3, (j + .5) * 3) : 0;
      y = Number.isFinite(f) ? f : 0;
      if (e.sols.size > 6000) e.sols.clear();
      e.sols.set(cle, y);
    }
    return y;
  }
  function vueDe(e, index, qualite, saison) {
    const n = Math.round((FEUILLES[qualite] ?? FEUILLES.high) * (PART_SAISON[saison] ?? .7)), cle = qualite + saison, ancienne = e.vues[index];
    if (ancienne && ancienne.cle === cle) return ancienne;
    const V = B.poste['feuilles-vol'], palette = PALETTES[saison] || PALETTES.ete, hasard = k => { const s = Math.sin((k + 1) * 127.1 + e.graine % 911) * 43758.5453; return s - Math.floor(s); };
    const v = { cle, temps: null, feuilles: V.creer({ graine: e.graine + index * 77, nombre: n }), brindilles: V.creer({ graine: e.graine + 991 + index * 77, nombre: qualite === 'low' ? 10 : BRINDILLES }), objets: [], bois: [] };
    for (let i = 0; i < n; i++) {
      const o = objet('tempete-feuille'), c = palette[Math.floor(hasard(i) * palette.length)], l = .75 + .5 * hasard(i + 5000);
      o.color = c.map(q => q * l); v.objets.push(o);
    }
    v.nappe = [];
    for (let i = 0, N = Math.round((NAPPE[qualite] ?? NAPPE.high) * (PART_SAISON[saison] ?? .7)); i < N; i++) {
      const o = objet('tempete-feuille'), c = palette[Math.floor(hasard(i + 20000) * palette.length)], l = .7 + .6 * hasard(i + 21000);
      o.color = c.map(q => q * l);
      v.nappe.push({ o, x: hasard(i + 22000) * COTE, y: hasard(i + 23000) * HAUT, z: hasard(i + 24000) * COTE, vitesse: .62 + .5 * hasard(i + 25000), chute: .5 + 1.5 * hasard(i + 26000), phase: 6.283 * hasard(i + 27000), taille: .10 + .15 * hasard(i + 28000) });
    }
    for (let i = 0; i < v.brindilles.nombre; i++) { const o = objet('tempete-brindille'), l = .8 + .5 * hasard(i + 9000); o.color = [.17 * l, .11 * l, .07 * l]; v.bois.push(o); }
    return e.vues[index] = v;
  }
  function pousser(source, objets, part, echelle, opacite, sortie) {
    const t = source.instances, n = Math.min(objets.length, Math.round(objets.length * part)); let vus = 0;
    for (let i = 0, k = 0; i < n; i++, k += source.stride) {
      const a = t[k + 10] * opacite; if (a < .02) continue;
      const o = objets[i], s = t[k + 6] * echelle;
      o.p[0] = t[k]; o.p[1] = t[k + 1] + .02; o.p[2] = t[k + 2]; o.r[0] = t[k + 3]; o.r[1] = t[k + 4]; o.r[2] = t[k + 5];
      o.s[0] = o.s[1] = o.s[2] = s; o.alpha = Math.min(1, a); sortie.push(o); vus++;
    }
    return vus;
  }
  // Chaque feuille garde sa fraction de la dérive : la nappe avance d'un seul mouvement, s'étire et tournoie.
  function nappe(e, v, temps, ctx, part, sortie) {
    const n = Math.min(v.nappe.length, Math.round(v.nappe.length * part)), [px, , pz] = ctx.pose, dx = ctx.derive[0], dz = ctx.derive[1]; let vus = 0;
    for (let i = 0; i < n; i++) {
      const f = v.nappe[i], a = temps * (1.6 + f.vitesse * 2.1) + f.phase, rond = .9 * ctx.force;
      const x = modulo(f.x + dx * f.vitesse + rond * Math.sin(a) - px + COTE / 2, COTE) - COTE / 2, z = modulo(f.z + dz * f.vitesse + rond * Math.cos(a * .83) - pz + COTE / 2, COTE) - COTE / 2;
      const d = Math.hypot(x, z); if (d > COTE / 2) continue;
      const y = modulo(f.y - f.chute * temps + .8 * ctx.force * Math.sin(a * .61), HAUT), bord = Math.min(1, (COTE / 2 - d) / 7) * Math.min(1, y / .5) * Math.min(1, (HAUT - y) / 2.5);
      if (bord < .05) continue;
      const o = f.o; o.p[0] = px + x; o.p[2] = pz + z; o.p[1] = solDe(e, px + x, pz + z) + y;
      o.r[0] = a * 2.3; o.r[1] = a * 1.1 + f.phase; o.r[2] = Math.sin(a * 1.7) * 1.3;
      o.s[0] = o.s[1] = o.s[2] = f.taille * Math.sqrt(bord) * 1.25; o.alpha = bord; sortie.push(o); vus++;
    }
    return vus;
  }
  // ctx : { force 0..1, vitesse m/s, cap rad, pose [x,y,z], derive [x,z] en m, densite 0..1, qualite, saison, abri, vue }
  function dessiner(e, temps, ctx, sortie) {
    const m = e.mesure; m.feuilles = m.brindilles = m.traits = 0;
    const force = clamp(Number(ctx.force) || 0, 0, 1);
    if (force < .04 || ctx.qualite === 'off' || !Number.isFinite(temps)) return m;
    const v = vueDe(e, ctx.vue === 1 ? 1 : 0, ctx.qualite, ctx.saison);
    const cle = ctx.vitesse + '|' + ctx.cap;
    if (cle !== e.cleChamp) { e.cleChamp = cle; e.champ = B.poste['vent-champ'].creer({ vitesse: ctx.vitesse, direction: ctx.cap, rafales: .85, graine: e.graine }); }
    const dt = v.temps === null ? 0 : clamp(temps - v.temps, 0, .1); v.temps = temps;
    const vent = (x, z) => e.champ.champ(x, z, temps), sol = (x, z) => solDe(e, x, z);
    v.feuilles.pas(dt, vent, sol, ctx.pose);
    // Les brindilles ne quittent le sol qu'au vent fort.
    const bois = clamp((force - .4) / .5, 0, 1);
    if (bois > 0) v.brindilles.pas(dt, vent, sol, ctx.pose);
    if (ctx.abri) return m;
    const densite = Number.isFinite(ctx.densite) ? clamp(ctx.densite, 0, 1) : 1;
    m.feuilles = pousser(v.feuilles, v.objets, Math.pow(force, .7) * densite, 1.45, 1, sortie);
    if (ctx.derive && force > .25) m.feuilles += nappe(e, v, temps, ctx, (force - .2) / .8 * densite, sortie);
    if (bois > 0) m.brindilles = pousser(v.brindilles, v.bois, bois, 4.2, 1, sortie);
    return m;
  }

  // Éclair (David, 14/12 : « améliore les éclairs et effets de lumière, halo autour et flash que ça génère ») : un canal blanc et
  // ses branches, une gaine lumineuse qui s'éteint plus lentement, une lueur au pied. Le moteur reçoit sa direction et son éclat
  // (FERRO 0.3.74, weather.foudre) : il allume les nuages autour, la brume, la route mouillée, les vernis et les arbres de son côté.
  // La distance vient de la météo (B.meteo.distanceEclair) : le tonnerre du même coup arrive avec le retard qui lui correspond.
  const lueur = (mat, alpha) => ({ shape: 'sphere', p: [0, 0, 0], s: [0, 0, 0], r: [0, 0, 0], color: [.50, .66, 1], alpha: 0, part: alpha, emissive: 3, mat, fx: true, fog: 0 });
  function frapper(e, temps, coup, proximite, pose, cap) {
    const h = k => { const s = Math.sin(coup * 12.9898 + k * 78.233 + e.graine % 733) * 43758.5453; return s - Math.floor(s); };
    const a = cap + (h(1) - .5) * 1.0, d = 320 + 1500 * proximite, x = pose[0] + Math.cos(a) * d, z = pose[2] + Math.sin(a) * d;
    const bas = solDe(e, x, z) - 4, haut = 90 + d * .30, sommet = [x + haut * (h(2) - .5) * .6, bas + haut, z + haut * (h(4) - .5) * .6];
    const f = B.poste.foudre.creer({ graine: Math.floor(h(3) * 1e9), depart: sommet, arrivee: [x, bas, z], forme: 'nuage-sol' });
    const objets = [], gaine = [];
    for (const s of f.segments.slice(0, TRAITS)) {
      const o = trait(), dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], dz = s.b[2] - s.a[2], l = Math.hypot(dx, dy, dz) || 1, w = d * .0040 * (.22 + .78 * s.intensite * s.intensite);
      const poser = (q, large, long) => {
        for (let k = 0; k < 3; k++) q.p[k] = (s.a[k] + s.b[k]) / 2;
        q.s[0] = q.s[1] = large; q.s[2] = long;
        // La pièce est longue sur Z ; FERRO applique le tangage (X) puis le lacet (Y).
        q.r[0] = -Math.asin(clamp(dy / l, -1, 1)); q.r[1] = Math.atan2(dx, dz);
      };
      poser(o, w, l * 1.06); o.eclat = s.intensite; objets.push(o);
      if (s.intensite > .7 && gaine.length < GAINE) { const g = lueur(7, .20), g2 = lueur(7, .09); poser(g, w * 5, l * 1.9); poser(g2, w * 14, l * 2.6); gaine.push(g, g2); }
    }
    const pied = lueur(7, .22); pied.p = [x, bas + d * .012, z]; pied.s = [d * .11, d * .05, d * .11]; gaine.push(pied);
    e.coup = { temps, foudre: f, distance: d, sommet, force: 3.1 - 1.9 * proximite, objets, gaine };
  }
  // Éclat envoyé au moteur : un grand coup, puis un seul rallumage plus faible. Deux montées par éclair et près de trois
  // secondes entre deux éclairs : loin du papillotement qui gêne les personnes photosensibles.
  const enveloppe = t => t < 0 ? 0 : Math.min(1, t / .012) * Math.exp(-t / .085) + (t > .17 ? .50 * Math.min(1, (t - .17) / .02) * Math.exp(-(t - .17) / .13) : 0);
  function dessinerEclair(e, temps, sortie) {
    const c = e.coup; if (!c) return 0;
    const t = temps - c.temps; if (t < 0 || t > DUREE_ECLAIR) { e.coup = null; return 0; }
    const eclat = Math.min(1, Math.max(enveloppe(t + .012), .62 * Math.exp(-t / .24)));
    let n = 0;
    // Gaine d'abord : le canal blanc se pose par-dessus.
    for (const g of c.gaine) { g.alpha = g.part * Math.sqrt(eclat); if (g.alpha < .01) continue; g.emissive = 1.2 + 3.2 * eclat; sortie.push(g); n++; }
    for (const o of c.objets) { o.alpha = clamp(eclat * (.30 + .90 * o.eclat), 0, 1); if (o.alpha < .02) continue; o.emissive = 6 + 12 * eclat * o.eclat; sortie.push(o); n++; }
    e.mesure.traits = n; return eclat;
  }
  // Direction depuis l'œil vers l'entrée du canal dans les nuages, et éclat ; sans éclair en cours, rend null.
  function lumiere(e, temps, pose, sortie = [0, 1, 0, 0]) {
    const c = e.coup, t = c ? temps - c.temps : -1; if (t < 0 || t > DUREE_ECLAIR) return null;
    const x = c.sommet[0] - pose[0], y = c.sommet[1] - pose[1], z = c.sommet[2] - pose[2], l = Math.hypot(x, y, z) || 1;
    sortie[0] = x / l; sortie[1] = y / l; sortie[2] = z / l; sortie[3] = c.force * enveloppe(t + .012); return sortie;
  }
  // Le moteur fige son catalogue de formes à sa création : les inscrire au chargement, comme les aurores.
  formes();
  B.tempete = { formes, creer, dessiner, frapper, dessinerEclair, lumiere, enveloppe, FEUILLES, NAPPE, BRINDILLES, DUREE_ECLAIR };
})(globalThis.BITUME = globalThis.BITUME || {});
