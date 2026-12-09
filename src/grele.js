/* BITUME — grêle (lot M2, David 28/11 : « de la grele avec grelons visibles en l'air et au sol.
   fonte aussi en eau au bout d'un certain temps »). Des grêlons tombent vite, rebondissent sur la
   chaussée et le sol, forment un tapis qui s'épaissit puis fond en eau : la fonte nourrit la
   variable d'humidité « mouille » existante de meteo.js — c'est le lien physique prévu, aucune
   nouvelle physique de conduite. Le tapis au sol est posé en objets FERRO comme la neige de
   effets-saison.js, dans la passe à profondeur testée de la scène (modèle : la passe de herbe-gpu).
   L'adhérence directe sur grêlons est différée à une future version de la physique.
   Lot grele-suite (9 décembre) : la grêle suit aussi la Route sans fin — les cellules du tapis et
   les naissances vivent en coordonnées absolues comme le reste du décor de la fenêtre glissante,
   et `adopter` (ou ctx.circuit/ctx.decor) reconstruit le masque de route à chaque bascule sans
   toucher ni le tapis déposé ni le hasard. DELAI_FONTE et FONT_EAU sont réglés par sondes node
   mesurées (docs/reprise/rapports/grele-suite-2026-12-09) : les cellules expulsées de la mémoire
   (loin derrière la voiture, hors portée de dessin) restituent leur eau, comme la grêle qui fond
   quand même au soleil d'été — rien ne se perd du budget eau de l'orage.
   Hasard : mulberry32 à graine, jamais Math.random. Même graine, même grêle. */
(function (B) {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const lisse = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // Hasard à graine (mulberry32) : aucun Math.random dans les comportements de jeu.
  function mulberry32(graine) {
    let a = graine >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const CELLULE = 6;                       // cellule du tapis au sol (m)
  const PORTEE = 42;                       // rayon de naissance des grêlons autour de la voiture suivie (m)
  const DESSIN = 46;                       // portée de dessin au-delà de laquelle on fond (m)
  const GRAVITE = 9.81, CHUTE_MIN = 7, CHUTE_MAX = 13, CHUTE_BORNE = 20;   // chute rapide, terminale bornée
  // Réglés par sondes node mesurées (rapport grele-suite-2026-12-09), pas d'œil :
  // DELAI_FONTE 20 s — le résidu d'orage à l'arrêt fond en tout 124 s (demi-eau à 60 s) et la
  // fonte redevient visible sous 40 km/h (renouvellement ~35 s à 30 km/h : une fenêtre de fonte de
  // ~15 s avant expulsion, négligeable à délai 30 s) ;
  // FONT_EAU .008 — à 250 km/h en palier ultra, l'orage à grêle rend .0119 d'humidité par seconde,
  // soit 47 % de la pluie de référence .75 (.0252/s) : la grêle complète la pluie, ne la remplace.
  const DELAI_FONTE = 20;                  // le tapis tient vingt secondes sans dépôt neuf avant de fondre
  const VITESSE_FONTE = .015;              // épaisseur fondue par seconde, tapis plein confondu
  const FONT_EAU = .008;                   // épaisseur fondie ou expulsée → humidité « mouille » (sondes du 9 décembre)
  const MAX_AIR = 240, MAX_TAPIS = 520;
  // Budget de compte par palier, comme la neige de src/effets-saison.js.
  const BUDGETS = Object.freeze({
    off: Object.freeze({ air: 0, tapis: 0 }),
    low: Object.freeze({ air: 36, tapis: 90 }),
    medium: Object.freeze({ air: 80, tapis: 200 }),
    high: Object.freeze({ air: 150, tapis: 340 }),
    ultra: Object.freeze({ air: 240, tapis: 520 })
  });
  const PREPARATION = 'grele';
  // Clé d'une cellule du sol à partir de SES INDICES (cx, cz) : injective tant que |cz| < 2^22
  // (des coordonnées absolues de jusqu'à 25 millions de kilomètres) et |cx| < 2^30 — la Route sans
  // fin s'étend sans borne, l'ancienne clé décalée de 32768 entrait en collision au-delà de ±196 km.
  // Entiers exacts sous 2^53, donc stables dans les Map. Les appelants divisent déjà par CELLULE ;
  // `cle` (exportée) fait la division pour les coordonnées monde.
  const cleSol = (cx, cz) => cx * 8388608 + cz;
  const cleMonde = (x, z) => cleSol(Math.floor(x / CELLULE), Math.floor(z / CELLULE));
  // Objet FERRO du jeu, même fiche que la neige d'effets-saison.js : passe profondeur testée de la scène.
  function objet(type) {
    return { shape: 'octa', p: [0, 0, 0], s: [0, 0, 0], r: [0, 0, 0], color: [1, 1, 1],
      alpha: 0, emissive: 0, mat: 7, fx: true, overlay: false, outdoor: true, surface: 'object',
      windResponsive: false, grele: type };
  }
  // Préparation statique d'une scène : masque de route et cellules interdites (tunnels), graine.
  // Rien n'y dépend du palier, de la vue ni de l'horloge ; la préparation se partage entre vues.
  function preparer(c, decor) {
    c = c || {}; decor = decor || {};
    const interdits = new Set(), route = new Map();
    if (c.x && c.z && c.y) for (let i = 0; i < c.x.length; i++) {
      const cx = Math.floor(c.x[i] / CELLULE), cz = Math.floor(c.z[i] / CELLULE);
      const tunnel = B.circuit && (B.circuit.dansCouvert || B.circuit.dansTunnel)?.(c, i * (c.pas || 4), 18);
      const rayon = tunnel ? 2 : 1;
      for (let dz = -rayon; dz <= rayon; dz++) for (let dx = -rayon; dx <= rayon; dx++) {
        const cle = cleSol(cx + dx, cz + dz);
        if (tunnel) interdits.add(cle);
        else route.set(cle, Math.max(route.get(cle) ?? -Infinity, c.y[i] + .02));
      }
    }
    return Object.freeze({ type: PREPARATION, circuit: c, decor, graine: (c.graine || 1) >>> 0, interdits, route });
  }
  const preparationDe = (p, c, decor) => !!p && p.type === PREPARATION && p.circuit === c && p.decor === decor;
  // Route sans fin : la fenêtre glissante rebâtit le circuit à chaque bascule. Les cellules du tapis
  // et les grêlons en l'air vivent en coordonnées absolues et sont gardés tels quels ; seul le masque
  // de chaussée et les cellules interdites (voûtes) se reconstruisent depuis le nouveau circuit.
  // Rien d'autre ne change, ni l'horloge ni le hasard : même graine, même grêle, bascule ou non.
  function adopter(e, c, decor) {
    const p = preparer(c, decor || e.preparation.decor);
    e.preparation = p;
    e.interdits = p.interdits;
    e.route = p.route;
    e.decor = p.decor;
    e.graine = p.graine;
    return e;
  }
  function creer(c, decor, preparation) {
    const p = preparationDe(preparation, c, decor) ? preparation : preparer(c, decor);
    const air = new Array(MAX_AIR);
    for (let i = 0; i < MAX_AIR; i++) air[i] = { actif: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
      rebons: 0, taille: 0, phase: 0, restitution: 0, objet: objet('air') };
    return { preparation: p, interdits: p.interdits, route: p.route, decor: p.decor, graine: p.graine,
      tirage: mulberry32(p.graine), air, nAir: 0, prochain: 0, cellules: new Map(), file: [], fileDepot: 0,
      libres: [], accum: 0, temps: 0, perteEp: 0,
      stats: { air: 0, tapis: 0, cellules: 0, fonteEau: 0, perteEau: 0 } };
  }
  // Hauteur du sol sous (x, z) : chaussée du masque, sinon terrain du décor. NaN sous un toit,
  // sur l'eau ou sans décor : là, ni grêle au sol ni dépôt.
  function hauteurSol(e, x, z) {
    const cx = Math.floor(x / CELLULE), cz = Math.floor(z / CELLULE), cle = cleSol(cx, cz);
    if (e.interdits.has(cle)) return NaN;
    const r = e.route.get(cle);
    if (Number.isFinite(r)) return r;
    if (typeof e.decor.sol !== 'function') return NaN;
    const h = e.decor.sol(x, z);
    if (!Number.isFinite(h)) return NaN;
    const eau = e.decor.niveauEauA ? e.decor.niveauEauA(x, z) : e.decor.niveauEau;
    if (Number.isFinite(eau) && h <= eau + .05) return NaN;
    return h;
  }
  // Intensité de la grêle : le tirage saisonnier (m.grele) gardé par la pluie ; jamais en flocons, jamais au sec.
  function intensite(m) {
    if (!m || m.precipitationsNeige === true) return 0;
    const grele = clamp(Number(m.grele) || 0, 0, 1);
    if (grele <= 0) return 0;
    return grele * lisse(.15, .55, clamp(Number(m.pluie) || 0, 0, 1));
  }
  function evict(e) { // la cellule la plus ancienne cède la place : le tapis loin derrière la voiture est le premier fondu
    while (e.fileDepot < e.file.length) {
      const cle = e.file[e.fileDepot++];
      const cell = e.cellules.get(cle);
      if (cell) { e.cellules.delete(cle); e.perteEp += cell.epaisseur; rendre(e, cell); return; }
    }
    e.file.length = 0; e.fileDepot = 0;
  }
  // Les objets du tapis voyagent avec leurs cellules ; fondu ou expulsé, ils retournent à la réserve.
  function rendre(e, cell) {
    if (e.libres.length < MAX_TAPIS) e.libres.push(cell.objet);
  }
  function deposer(e, s, sol) {
    const cx = Math.floor(s.x / CELLULE), cz = Math.floor(s.z / CELLULE), cle = cleSol(cx, cz);
    let cell = e.cellules.get(cle);
    if (!cell) {
      if (e.cellules.size >= MAX_TAPIS) evict(e);
      if (e.fileDepot * 2 > e.file.length && e.fileDepot > 64) { e.file = e.file.slice(e.fileDepot); e.fileDepot = 0; }
      cell = { cle, x: (cx + .5) * CELLULE, z: (cz + .5) * CELLULE, y: sol, epaisseur: 0, age: 0,
        rotation: (s.phase * 61) % TAU, objet: e.libres.pop() || objet('tapis') };
      const h = hauteurSol(e, cell.x, cell.z);
      if (Number.isFinite(h)) cell.y = h;
      e.cellules.set(cle, cell); e.file.push(cle);
    }
    cell.epaisseur = Math.min(1.4, cell.epaisseur + .02 + s.taille * .5);
    cell.age = 0; // nouvelle grêle : le chrono de la fonte repart
  }
  // Avancement de la séance : grêlons dans l'air, rebonds, dépôt, puis fonte du tapis en eau qui
  // nourrit « mouille ». ctx = { meteo, dt, palier, x, y, z, circuit?, decor? } (x, y, z : la voiture
  // suivie, en coordonnées monde absolues). circuit/decor : la Route sans fin les passe à chaque
  // image ; quand la fenêtre glissante a rebâti le circuit, son masque de route se remplace sans
  // perdre le tapis ni le hasard (adopter).
  function avancer(e, ctx) {
    const st = e.stats;
    st.air = st.tapis = st.fonteEau = st.perteEau = 0;
    let dt = ctx ? Number(ctx.dt) : 0;
    if (!(dt > 0) || !Number.isFinite(dt)) return st;
    dt = Math.min(.1, dt);
    if (ctx) {
      const c = ctx.circuit, d = ctx.decor;
      if ((c && c !== e.preparation.circuit) || (d && d !== e.preparation.decor)) adopter(e, c || e.preparation.circuit, d);
    }
    e.temps += dt;
    const m = ctx.meteo, budget = BUDGETS[ctx.palier] || BUDGETS.high;
    const force = intensite(m);
    const ventX = m ? clamp(Number(m.ventX) || 0, -30, 30) * .35 : 0;
    const ventZ = m ? clamp(Number(m.ventZ) || 0, -30, 30) * .35 : 0;
    // Naissance : le stock suit la cible, renouvelé au bout d'environ 1,2 s.
    const cible = Math.round(budget.air * force);
    e.accum += dt * cible / 1.2;
    let garde = 0;
    while (e.accum >= 1 && garde++ < MAX_AIR) {
      e.accum -= 1;
      if (e.nAir >= cible) break;
      const s = e.air[e.prochain];
      e.prochain = (e.prochain + 1) % MAX_AIR;
      if (s.actif) continue;
      const angle = e.tirage() * TAU, rayon = 6 + Math.sqrt(e.tirage()) * (PORTEE - 6);
      const x = (Number(ctx.x) || 0) + Math.cos(angle) * rayon, z = (Number(ctx.z) || 0) + Math.sin(angle) * rayon;
      if (!Number.isFinite(hauteurSol(e, x, z))) continue; // sous une voûte ou au-dessus de l'eau : pas de grêle
      s.actif = true; e.nAir++;
      s.x = x; s.z = z; s.y = (Number(ctx.y) || 0) + 9 + e.tirage() * 6;
      s.vx = 0; s.vz = 0; s.vy = -(CHUTE_MIN + e.tirage() * (CHUTE_MAX - CHUTE_MIN));
      s.rebons = 0; s.taille = .018 + e.tirage() * .032;
      s.phase = e.tirage() * TAU; s.restitution = .25 + .3 * e.tirage();
    }
    if (e.accum > 4) e.accum = 4;
    // Chute, dérive au vent, rebonds sur la chaussée et le sol ; dépôt au repos ou au bout des rebonds.
    const pasVent = Math.min(1, dt * .8);
    for (const s of e.air) {
      if (!s.actif) continue;
      s.vy = Math.max(-CHUTE_BORNE, s.vy - GRAVITE * dt);
      s.vx += (ventX - s.vx) * pasVent; s.vz += (ventZ - s.vz) * pasVent;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      const sol = hauteurSol(e, s.x, s.z);
      if (!Number.isFinite(sol)) { s.actif = false; e.nAir--; continue; }
      if (s.y <= sol + s.taille) {
        if (s.vy < -2 && s.rebons < 3) {
          s.y = sol + s.taille;
          s.vy = -s.vy * s.restitution;
          // Le renvoi est propre à chaque grêle : même graine, même rebond.
          s.vx += Math.sin(s.phase * 7.3) * .9; s.vz += Math.cos(s.phase * 3.1) * .9;
          s.rebons++;
        } else {
          deposer(e, s, sol);
          s.actif = false; e.nAir--;
        }
      }
    }
    // Tapis : la fonte commence après DELAI_FONTE sans dépôt neuf ; l'eau fondue nourrit « mouille ».
    let fonte = 0;
    for (const [cle, cell] of e.cellules) {
      cell.age += dt;
      if (cell.age > DELAI_FONTE) {
        const rythme = VITESSE_FONTE * (.6 + .8 * Math.min(1, cell.epaisseur))
          * lisse(DELAI_FONTE, DELAI_FONTE + 20, cell.age);
        const fondu = Math.min(cell.epaisseur, rythme * dt);
        cell.epaisseur -= fondu;
        fonte += fondu;
        if (cell.epaisseur <= .004) { e.cellules.delete(cle); rendre(e, cell); }
      }
    }
    if (fonte > 0 && m) {
      const apport = fonte * FONT_EAU;
      m.mouille = clamp((Number(m.mouille) || 0) + apport, 0, 1);
      st.fonteEau = apport;
    }
    // Les cellules qui quittent la mémoire — loin derrière la voiture, hors de toute portée de
    // dessin — restituent leur eau : au soleil d'été cette grêle fond quand même, et le budget eau
    // de l'orage ne perd rien quand le tapis suit la voiture. Sans météo, rien à nourrir : on pardonne.
    if (e.perteEp > 0) {
      if (m) {
        const apportPerte = e.perteEp * FONT_EAU;
        m.mouille = clamp((Number(m.mouille) || 0) + apportPerte, 0, 1);
        st.perteEau = apportPerte;
      }
      e.perteEp = 0;
    }
    st.air = e.nAir; st.cellules = e.cellules.size;
    return st;
  }
  // Dessin : grêlons dans l'air et nappe du tapis, en objets FERRO du jeu, fondus à la distance.
  function dessiner(e, temps, contexte, sortie) {
    const st = e.stats, ctx = contexte || {};
    st.air = st.tapis = 0;
    const budget = BUDGETS[ctx.qualite] || BUDGETS.high;
    const pose = ctx.pose;
    if (budget === BUDGETS.off || !pose || ctx.abri) return st;
    const x = Number.isFinite(pose.x) ? pose.x : pose[0];
    const y = Number.isFinite(pose.y) ? pose.y : pose[1];
    const z = Number.isFinite(pose.z) ? pose.z : pose[2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return st;
    const t = Number.isFinite(temps) ? temps : 0, nuit = clamp(Number(ctx.nuit) || 0, 0, 1);
    let n = 0;
    for (const s of e.air) {
      if (!s.actif) continue;
      if (n >= budget.air) break;
      const dx = s.x - x, dy = s.y - y, dz = s.z - z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > DESSIN * DESSIN) continue;
      const visible = 1 - lisse(DESSIN - 16, DESSIN, Math.sqrt(d2));
      if (visible < .02) continue;
      const o = s.objet;
      o.p[0] = s.x; o.p[1] = s.y; o.p[2] = s.z;
      o.s[0] = s.taille * 2; o.s[1] = s.taille * 2; o.s[2] = s.taille * 2;
      o.r[0] = s.phase; o.r[1] = t * 4 + s.phase; o.r[2] = s.phase * .7;
      o.color[0] = .9; o.color[1] = .94; o.color[2] = 1;
      o.alpha = .85 * visible; o.emissive = .1 + nuit * .12;
      sortie.push(o); n++; st.air++;
    }
    n = 0;
    for (const cell of e.cellules.values()) {
      if (n >= budget.tapis) break;
      const dx = cell.x - x, dz = cell.z - z, d2 = dx * dx + dz * dz;
      if (d2 > DESSIN * DESSIN) continue;
      const visible = 1 - lisse(DESSIN - 12, DESSIN, Math.sqrt(d2));
      if (visible < .02) continue;
      const couverture = Math.min(1, cell.epaisseur);
      const fondu = lisse(DELAI_FONTE, DELAI_FONTE + 90, cell.age); // la glace blanche devient gris de chaussée mouillée
      const o = cell.objet;
      o.p[0] = cell.x; o.p[1] = cell.y + .015 + cell.epaisseur * .02; o.p[2] = cell.z;
      const taille = CELLULE * (.3 + .62 * couverture);
      o.s[0] = taille; o.s[1] = .03 + .05 * couverture; o.s[2] = taille;
      o.r[0] = 0; o.r[1] = cell.rotation; o.r[2] = 0;
      o.color[0] = .9 - .62 * fondu; o.color[1] = .93 - .63 * fondu; o.color[2] = .98 - .65 * fondu;
      o.alpha = Math.min(.8, cell.epaisseur * 1.1) * visible;
      o.emissive = .05 + nuit * .05;
      sortie.push(o); n++; st.tapis++;
    }
    st.cellules = e.cellules.size;
    return st;
  }
  B.grele = { preparer, creer, avancer, dessiner, adopter, intensite, mulberry32, BUDGETS,
    MAX_OBJETS: MAX_AIR + MAX_TAPIS, PORTEE, CELLULE, DELAI_FONTE, FONT_EAU, VITESSE_FONTE, cle: cleMonde };
})(globalThis.BITUME = globalThis.BITUME || {});