/* Scènes natales des stands, du pilote en piste et de la grêle : les mêmes
   modules que le Web, traduits dans la table Float32Array que le C++ dessine
   par instances. Les objets opaques deviennent des pièces au format PieceSite
   de Piste.metal ; les objets translucides ou lumineux (alpha < 1, hors grêle)
   deviennent des grains. */
(function (B) {
  'use strict';
  const cos = Math.cos, sin = Math.sin, max = Math.max, min = Math.min;
  const round = Math.round, cbrt = Math.cbrt, sqrt = Math.sqrt, fini = Number.isFinite;
  const FORMES = [
    'box', 'bevel', 'sphere', 'cylinder', 'ring', 'octa',
    'bitume-stand-combinaison', 'bitume-stand-bassin', 'bitume-stand-cuisse',
    'bitume-stand-manche', 'bitume-stand-gant', 'bitume-stand-bottine',
    'bitume-pilote-casque', 'bitume-pilote-visiere', 'bitume-pilote-bande',
    'bitume-pilote-joint', 'bitume-pilote-attaches'
  ];
  const MAX_PIECES = 1536, MAX_GRAINS = 512, LARGEUR = 20;
  const F = FORMES.length, PIECES = 64 + 2 * F, GRAINS = PIECES + MAX_PIECES * 20;
  const table = new Float32Array(GRAINS + MAX_GRAINS * 8);
  const indexForme = new Map();
  for (let i = 0; i < F; i++) indexForme.set(FORMES[i], i);
  const IDX_OCTA = indexForme.get('octa');
  const OPTIONS = Object.freeze({ extincteurs: true });
  const NOIR = Object.freeze([0, 0, 0]);
  const DT_SCENE = 1 / 60;
  const etat = {
    actif: false, eq: null, pilote: null, grele: null, decor: null, solCo: null, solYRef: NaN,
    trame: 0, pas: 0, flashNum: 0, glace: 0, glaceAge: 0, fonte: 0,
    sortieEq: [], sortiePp: [], sortieGrele: [], sorties: null, roues: [false, false, false, false],
    camBox: [0, 0, 0], camPp: [0, 0, 0], posTmp: [0, 0, 0], cibleTmp: [0, 0, 0], poseGrele: [0, 0, 0],
    rayFrom: [0, 0, 0], rayDir: [0, -1, 0], rayHit: {}, rayOpts: { mask: 0, staticOnly: true },
    ctxEq: { course: null, nuit: 0, cameraPos: null, poses: null },
    ctxPp: { course: null, poses: null, nuit: 0, cameraPos: null, sol: null },
    ctxAvGrele: { meteo: null, dt: 0, palier: 'high', x: 0, y: 0, z: 0, circuit: null, decor: null },
    ctxVueGrele: { qualite: 'high', nuit: 0, abri: false, pose: null, vue: 0 },
    abriCache: { geometrie: null, x: NaN, y: NaN, z: NaN, lecture: {} },
    inconnues: []
  };
  etat.sorties = [etat.sortieEq, etat.sortiePp];
  const comptes = new Int32Array(F);
  const curseurs = new Int32Array(F);
  const formesPieces = new Uint8Array(MAX_PIECES);
  const piecesTri = new Array(MAX_PIECES);
  const echellesTri = new Float32Array(MAX_PIECES);

  function valide(o) {
    if (!o) return false;
    const p = o.p, s = o.s, r = o.r;
    if (!p || !s || !r) return false;
    const c = o.color;
    const somme = p[0] + p[1] + p[2] + s[0] + s[1] + s[2] + r[0] + r[1] + r[2] + (c ? c[0] + c[1] + c[2] : 0);
    return somme - somme === 0;
  }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ecrirePiece(o, dest, ec) {
    const t = table, p = o.p, s = o.s, r = o.r;
    const rx = r[0], ry = r[1], rz = r[2];
    const cx = cos(rx), sx = sin(rx), cy = cos(ry), sy = sin(ry), cz = cos(rz), sz = sin(rz);
    const sx0 = s[0] * ec, sy0 = s[1] * ec, sz0 = s[2] * ec;
    // Les grêlons portent un léger emissive sur le Web, mais le shader Metal est binaire (2,9×).
    const emission = o.grele ? 0 : o.clignote ? 4 : o.emissive ? 1 : 0;
    t[dest] = p[0]; t[dest + 1] = p[1]; t[dest + 2] = p[2];
    // 4 : lumineuse et hors du jour. Les projecteurs du stand, la nuit, la délavaient.
    t[dest + 3] = emission === 1 ? 4 : 1 + emission + (o.outdoor === false ? 2 : 0);
    const ix = sx0 * sx0, iy = sy0 * sy0, iz = sz0 * sz0;
    t[dest + 4] = cz * cy * sx0;
    t[dest + 5] = sz * cy * sx0;
    t[dest + 6] = -sy * sx0;
    t[dest + 7] = 1 / (ix > 1e-14 ? ix : 1e-14);
    t[dest + 8] = (cz * sy * sx - sz * cx) * sy0;
    t[dest + 9] = (sz * sy * sx + cz * cx) * sy0;
    t[dest + 10] = cy * sx * sy0;
    t[dest + 11] = 1 / (iy > 1e-14 ? iy : 1e-14);
    t[dest + 12] = (cz * sy * cx + sz * sx) * sz0;
    t[dest + 13] = (sz * sy * cx - cz * sx) * sz0;
    t[dest + 14] = cy * cx * sz0;
    t[dest + 15] = 1 / (iz > 1e-14 ? iz : 1e-14);
    const c = o.color || NOIR;
    const cr = clamp01(c[0]), cg = clamp01(c[1]), cb = clamp01(c[2]);
    // Les pièces lumineuses passent dans film() à 2,9× : la couleur au carré évite
    // la dérive vers le rose (palette du chef d'équipe, feux du stand).
    if (emission) {
      t[dest + 16] = cr * cr; t[dest + 17] = cg * cg; t[dest + 18] = cb * cb;
    } else {
      t[dest + 16] = cr; t[dest + 17] = cg; t[dest + 18] = cb;
    }
    t[dest + 19] = round((o.mat || 0) * 8) * 0.125;
  }
  function estPoudre(o) {
    if (!o.fxSmoke || o.fxFire || o.fxSpark) return false;
    const c = o.color;
    return !!c && c[0] > 0.85 && c[1] > 0.85 && c[2] > 0.8;
  }
  function ecrireGrain(o, dest, decalX, decalY, decalZ, rayon, opacite) {
    const t = table, p = o.p, c = o.color || NOIR;
    t[dest] = p[0] + decalX; t[dest + 1] = p[1] + decalY; t[dest + 2] = p[2] + decalZ;
    t[dest + 3] = rayon > 0.005 ? rayon : 0.005;
    t[dest + 4] = clamp01(c[0]); t[dest + 5] = clamp01(c[1]); t[dest + 6] = clamp01(c[2]);
    t[dest + 7] = o.fxFire || o.fxSpark ? -opacite : opacite;
  }
  function positionVoiture(co, v, out) {
    const ph = v && v.etat && v.etat._physx;
    if (ph && fini(ph.x + ph.y + ph.z)) { out[0] = ph.x; out[1] = ph.y; out[2] = ph.z; return true; }
    const e = v && v.etat;
    if (e && fini(e.s) && co && co.c && B.circuit && B.circuit.echantillon) {
      const q0 = B.circuit.echantillon(co.c, e.s);
      if (q0 && fini(q0.x + q0.z)) {
        const cap = q0.cap || 0, d = e.d || 0;
        out[0] = q0.x - sin(cap) * d; out[1] = q0.y; out[2] = q0.z + cos(cap) * d;
        return true;
      }
    }
    return false;
  }
  // Œil : le pilote local le plus proche de la cible, dans le tampon fourni.
  function oeilPres(co, ordre, locaux, cible, out) {
    let meilleur = Infinity;
    const p = etat.posTmp;
    const n = min(locaux || 0, ordre ? ordre.length : 0);
    for (let i = 0; i < n; i++) {
      const v = co.voitures[ordre[i]];
      if (!v || !positionVoiture(co, v, p)) continue;
      const dx = cible ? p[0] - cible[0] : 0;
      const dy = cible ? p[1] - cible[1] : 0;
      const dz = cible ? p[2] - cible[2] : 0;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < meilleur) { meilleur = d; out[0] = p[0]; out[1] = p[1]; out[2] = p[2]; }
    }
    return meilleur < Infinity;
  }
  function epave(co) {
    const liste = co.voitures;
    if (!liste) return null;
    for (let i = 0; i < liste.length; i++) {
      const v = liste[i];
      if (v && v.abandon && v.causeAbandon === 'explosion' && v.etat && v.etat.epave) return v;
    }
    return null;
  }
  // Même test que sousLaVoute() dans src/jeu.js.
  function sousLaVoute(c, p) {
    if (!p || !B.couverts || !B.couverts.liste(c).length) return false;
    const geometrie = B.couverts.preparer(c), cache = etat.abriCache;
    if (cache.geometrie !== geometrie || cache.x !== p[0] || cache.y !== p[1] || cache.z !== p[2]) {
      B.couverts.position(c, p, cache.lecture);
      cache.geometrie = geometrie; cache.x = p[0]; cache.y = p[1]; cache.z = p[2];
    }
    return !!cache.lecture.abri;
  }
  // Sur certains accotements (ex. nord-atlantique), decor.sol renvoie le maillage
  // abaissé sous la nappe visuelle : le rayon PhysX SOL lit la surface réelle.
  function solScene(x, z) {
    const hDecor = etat.decor && typeof etat.decor.sol === 'function' ? etat.decor.sol(x, z) : NaN;
    const w = etat.solCo && etat.solCo.physique && etat.solCo.physique.world;
    const mask = B.physique && B.physique.GROUPES && B.physique.GROUPES.SOL;
    if (w && typeof w.raycast === 'function' && mask) {
      const yRef = fini(etat.solYRef) ? etat.solYRef : (fini(hDecor) ? hDecor : 0);
      etat.rayFrom[0] = x; etat.rayFrom[1] = yRef + 3; etat.rayFrom[2] = z;
      etat.rayOpts.mask = mask;
      etat.rayHit.hit = false;
      const hit = w.raycast(etat.rayFrom, etat.rayDir, 12, etat.rayOpts, etat.rayHit);
      if (hit && hit.hit && hit.ny > 0.5 && fini(hit.y)) return hit.y;
    }
    return hDecor;
  }
  // Glace au sol : le tapis du Web vit par cellules derrière la voiture et règle
  // l'adhérence. L'image native n'a besoin que de deux parts, communes à toute la
  // scène : table[9], sol couvert de grêlons ; table[10], eau de fonte. table[11] est
  // la force de l'averse de grêle, pour les grêlons du vertex averse. Mêmes délais
  // que src/grele.js : la glace tient vingt secondes, puis fond en eau, qui sèche.
  function glacer(meteo, dt) {
    const force = B.grele.intensite(meteo);
    if (force > 0) {
      etat.glaceAge = 0;
      const plafond = min(1, 1.15 * force);
      if (etat.glace < plafond) etat.glace = min(plafond, etat.glace + dt * force / 22);
    } else if (etat.glace > 0) {
      etat.glaceAge += dt;
      const avance = (etat.glaceAge - 20) / 20;
      if (avance > 0) {
        const fondu = min(etat.glace, dt / 60 * min(1, avance));
        etat.glace -= fondu;
        etat.fonte = min(1, etat.fonte + 1.6 * fondu);
      }
    }
    if (etat.fonte > 0) etat.fonte = etat.fonte > 1e-5 ? etat.fonte * (1 - dt / 45) : 0;
    table[9] = etat.glace; table[10] = etat.fonte; table[11] = min(1, force);
  }
  function viderGeometrie() {
    table[1] = 0; table[2] = 0; table[3] = F;
    table.fill(0, 64, PIECES);
  }
  function remplirVoitures(co, ordre) {
    const eq = etat.eq, pi = etat.pilote, roues = etat.roues, es = B.equipeStands;
    for (let i = 0; i < 12; i++) {
      const b = 16 + 4 * i, v = i < ordre.length ? co.voitures[ordre[i]] : null;
      if (!v) { table[b] = 0; table[b + 1] = 0; table[b + 2] = 0; table[b + 3] = 0; continue; }
      const st = v.etat && v.etat.stands;
      if (st && st.phase === 'service' && es) {
        table[b] = es.hauteurCric(st);
        es.rouesDeposees(st, roues, v.degats && v.degats.roues);
        let masque = 0;
        for (let k = 0; k < 4; k++) if (roues[k]) masque |= 1 << k;
        table[b + 1] = masque;
      } else {
        table[b] = 0;
        table[b + 1] = 0;
      }
      table[b + 2] = eq && eq.piloteDehors === v.id ? 1 : pi && pi.piloteDehors === v.id ? 2 : 0;
      table[b + 3] = 0;
    }
  }
  const api = {
    FORMES, MAX_PIECES, MAX_GRAINS, LARGEUR, PIECES, GRAINS, table,
    preparer, animer, liberer, inconnues: etat.inconnues, erreur: ''
  };
  function preparer(co, decor) {
    api.erreur = '';
    etat.actif = true; etat.trame = 0; etat.pas = 0; etat.flashNum = 0; etat.inconnues.length = 0;
    table.fill(0); table[3] = F;
    etat.decor = decor || null; etat.eq = null; etat.grele = null;
    etat.glace = etat.glaceAge = etat.fonte = 0;
    etat.solCo = co || null; etat.solYRef = NaN; etat.abriCache.geometrie = null;
    if (B.chaussee && B.chaussee.lierGrele) B.chaussee.lierGrele(null);
    if (etat.pilote) {
      try { B.pilotePiste && B.pilotePiste.terminer(etat.pilote); } catch (e) { api.erreur = String(e && e.stack || e); }
      etat.pilote = null;
    }
    if (B.grele && co && co.c && (etat.decor || co.sansFin)) {
      try {
        etat.grele = B.grele.creer(co.c, etat.decor || {});
        if (B.chaussee && B.chaussee.lierGrele) B.chaussee.lierGrele(etat.grele);
      } catch (e) { etat.grele = null; api.erreur = String(e && e.stack || e); }
    }
    // Un circuit sans stands reste actif : le pilote éjecté et la grêle y fonctionnent.
    if (!co || !co.c || !co.c.stands || !B.equipeStands) return;
    try { etat.eq = B.equipeStands.creer(co.c, decor, OPTIONS); }
    catch (e) { etat.eq = null; api.erreur = String(e && e.stack || e); }
  }
  function liberer() {
    if (etat.pilote) {
      try { B.pilotePiste && B.pilotePiste.terminer(etat.pilote); } catch (e) { api.erreur = String(e && e.stack || e); }
    }
    if (B.chaussee && B.chaussee.lierGrele) B.chaussee.lierGrele(null);
    etat.eq = null; etat.pilote = null; etat.grele = null; etat.decor = null;
    etat.solCo = null; etat.solYRef = NaN; etat.abriCache.geometrie = null; etat.actif = false;
    etat.sortieEq.length = 0; etat.sortiePp.length = 0; etat.sortieGrele.length = 0;
    table.fill(0);
  }
  function animer(co, ordre, locaux, poses, forcer) {
    // 120 pas/s côté physique : animer un pas sur deux seulement (60 Hz).
    // La table conserve ses valeurs entre deux animations.
    if (forcer) etat.pas = 1;
    else if ((etat.pas++ & 1) !== 0) return;
    etat.trame = etat.trame >= 1048576 ? 1 : etat.trame + 1;
    table[0] = etat.trame;
    if (!etat.actif || !co || !ordre) {
      viderGeometrie();
      table.fill(0, 16, 64);
      return;
    }
    try {
      const es = B.equipeStands, pp = B.pilotePiste, gr = B.grele;
      if (!etat.eq && co.c && co.c.stands && es) etat.eq = es.creer(co.c, etat.decor, OPTIONS);
      if (etat.eq && co.c && co.c.stands && etat.eq.stands !== co.c.stands)
        etat.eq = es.creer(co.c, etat.decor, OPTIONS);
      const t = fini(co.horloge) ? co.horloge : fini(co.temps) ? co.temps : 0;
      etat.sortieEq.length = 0; etat.sortiePp.length = 0; etat.sortieGrele.length = 0;
      // Toujours appeler equipeStands.animer quand l'équipe existe (évacuation
      // INCENDIE.loin et suivi pilote), le module filtre lui-même la distance.
      if (etat.eq && es) {
        const f = etat.eq.fBox;
        const ct = etat.cibleTmp; ct[0] = f.x; ct[1] = f.y; ct[2] = f.z;
        const ctx = etat.ctxEq;
        ctx.course = co;
        ctx.cameraPos = oeilPres(co, ordre, locaux, ct, etat.camBox) ? etat.camBox : null;
        ctx.poses = poses || null;
        es.animer(etat.eq, t, ctx, etat.sortieEq);
        const fl = etat.eq.flash;
        if (fl && !fl.fait && fini(fl.x + fl.y + fl.z + fl.rayon)) {
          etat.flashNum = etat.flashNum >= 1048576 ? 1 : etat.flashNum + 1;
          table[4] = etat.flashNum; table[5] = fl.x; table[6] = fl.y; table[7] = fl.z; table[8] = fl.rayon;
          fl.fait = true;
        }
      }
      const cible = epave(co);
      if (cible && !etat.pilote && pp) etat.pilote = pp.creer(co.c, etat.decor);
      if (etat.pilote && pp) {
        const ct = etat.cibleTmp;
        const aCible = cible && positionVoiture(co, cible, ct);
        etat.solCo = co;
        etat.solYRef = aCible ? ct[1] : NaN;
        const ctx = etat.ctxPp;
        ctx.course = co;
        ctx.cameraPos = aCible && oeilPres(co, ordre, locaux, ct, etat.camPp) ? etat.camPp : null;
        ctx.poses = poses || null;
        ctx.sol = (co.physique && co.physique.world) || (etat.decor && typeof etat.decor.sol === 'function') ? solScene : null;
        if (typeof pp.suivre === 'function') pp.suivre(etat.pilote, t, ctx);
        pp.animer(etat.pilote, t, ctx, etat.sortiePp);
      }
      // Grêle : même palier 'high', même condition de fenêtre glissante et d'abri que src/jeu.js.
      if (gr && co.c && (etat.decor || co.sansFin)) {
        if (!etat.grele) {
          etat.grele = gr.creer(co.c, etat.decor || {});
          if (B.chaussee && B.chaussee.lierGrele) B.chaussee.lierGrele(etat.grele);
        } else if (co.c !== etat.grele.preparation.circuit) {
          gr.adopter(etat.grele, co.c, etat.decor || etat.grele.preparation.decor);
          if (B.chaussee && B.chaussee.lierGrele) B.chaussee.lierGrele(etat.grele);
        }
        const p0 = ordre.length && poses ? poses[ordre[0]] : null;
        if (p0 && fini(p0.x + p0.y + p0.z)) {
          const meteo = co.meteo || (B.meteo && B.meteo.actuel);
          if (!forcer && meteo) {
            const ca = etat.ctxAvGrele;
            ca.meteo = meteo; ca.dt = DT_SCENE; ca.palier = 'high';
            ca.x = p0.x; ca.y = p0.y; ca.z = p0.z;
            ca.circuit = co.c; ca.decor = etat.decor || etat.grele.preparation.decor;
            gr.avancer(etat.grele, ca);
            glacer(meteo, DT_SCENE);
          }
          const pg = etat.poseGrele; pg[0] = p0.x; pg[1] = p0.y; pg[2] = p0.z;
          const cv = etat.ctxVueGrele;
          cv.qualite = 'high'; cv.nuit = 0; cv.pose = pg; cv.abri = sousLaVoute(co.c, pg); cv.vue = 0;
          gr.dessiner(etat.grele, t, cv, etat.sortieGrele);
        }
      }
      // État par voiture toujours renseigné, même sans géométrie émise.
      remplirVoitures(co, ordre);
      const sg = etat.sortieGrele;
      if (!etat.sortieEq.length && !etat.sortiePp.length && !sg.length) {
        viderGeometrie();
        return;
      }
      // Premier passage : personnages d'abord, puis grêlons en l'air.
      comptes.fill(0);
      let totalPieces = 0;
      const sorties = etat.sorties;
      for (let s = 0; s < 2; s++) {
        const sortie = sorties[s], len = sortie.length;
        for (let i = 0; i < len; i++) {
          const o = sortie[i];
          if (!o || (o.alpha > 0 && o.alpha < 1) || !valide(o)) continue;
          const idx = indexForme.get(o.shape);
          if (idx === undefined) { if (!etat.inconnues.includes(o.shape)) etat.inconnues.push(o.shape); continue; }
          if (totalPieces < MAX_PIECES) {
            comptes[idx]++;
            piecesTri[totalPieces] = o;
            echellesTri[totalPieces] = 1;
            formesPieces[totalPieces] = idx;
            totalPieces++;
          }
        }
      }
      if (sg.length) {
        for (let i = 0; i < sg.length; i++) {
          const o = sg[i];
          if (!o || !(o.alpha > 0.004) || !valide(o)) continue;
          // Taille multipliée par la racine cubique de l'opacité : le grêlon fond en volume.
          const ec = o.alpha < 1 ? cbrt(o.alpha) : 1;
          // Le tapis du Web (plaques translucides de 5 m) se dépose derrière une voiture
          // lancée : ici la glace au sol est dans la matière du sol, voir grelons (Piste.metal).
          if (o.grele !== 'air' || totalPieces >= MAX_PIECES) continue;
          comptes[IDX_OCTA]++;
          piecesTri[totalPieces] = o;
          echellesTri[totalPieces] = ec;
          formesPieces[totalPieces] = IDX_OCTA;
          totalPieces++;
        }
      }
      let curseur = 0;
      for (let f = 0; f < F; f++) {
        curseurs[f] = curseur;
        table[64 + 2 * f] = curseur;
        table[64 + 2 * f + 1] = comptes[f];
        curseur += comptes[f];
      }
      // Second passage linéaire : chaque pièce est écrite directement dans son lot.
      for (let k = 0; k < totalPieces; k++) {
        const f = formesPieces[k];
        ecrirePiece(piecesTri[k], PIECES + (curseurs[f]++) * LARGEUR, echellesTri[k]);
        piecesTri[k] = null;
      }
      // Grains dans l'ordre d'émission : la poudre des extincteurs est étoffée en cône translucide.
      let g = GRAINS;
      const finGrains = table.length;
      for (let s = 0; s < 2; s++) {
        const sortie = sorties[s], len = sortie.length;
        for (let i = 0; i < len; i++) {
          const o = sortie[i];
          if (!o || !(o.alpha > 0 && o.alpha < 1) || !valide(o)) continue;
          const r = o.r, os = o.s;
          const rx = r[0], ry = r[1], rz = r[2];
          const cx = cos(rx), sx = sin(rx), cy = cos(ry), sy = sin(ry), cz = cos(rz), sz = sin(rz);
          const yx = cz * sy * sx - sz * cx, yy = sz * sy * sx + cz * cx, yz = cy * sx;
          const transversal = os[0] > os[2] ? os[0] : os[2];
          if (estPoudre(o)) {
            const rad = max(0.085, transversal * 0.82);
            const op = min(0.95, o.alpha * 1.25);
            // Axe latéral orthogonal à (yx, yy, yz) pour élargir le cône de poudre.
            const ax = -yz, az = yx, al = sqrt(ax * ax + az * az) || 1;
            const lx = ax / al, lz = az / al;
            const ph = (i * 2.17 + s * 1.3);
            const s1 = sin(ph), s2 = cos(ph * 1.3);
            for (let k = 0; k < 3 && g < finGrains; k++) {
              const along = (k - 1) * max(0.08, os[1] * 0.34);
              const side = (k === 0 ? -0.55 : k === 2 ? 0.55 : 0) * max(0.07, rad * 0.72) + s1 * 0.03 * (k - 1);
              const up = (k === 1 ? 0.04 : -0.02) + s2 * 0.03 * k;
              ecrireGrain(o, g, yx * along + lx * side, yy * along + up, yz * along + lz * side, rad * (0.9 + 0.14 * k), op);
              g += 8;
            }
            continue;
          }
          const n = os[1] > 0.35 && os[1] > 1.25 * transversal ? (os[1] > 1.8 * transversal ? 3 : 2) : 1;
          const ray = transversal * 0.5;
          for (let k = 0; k < n && g < finGrains; k++) {
            const decal = (n === 1 ? 0 : n === 2 ? (k ? 0.25 : -0.25) : (k - 1) / 3) * os[1];
            ecrireGrain(o, g, yx * decal, yy * decal, yz * decal, ray, o.alpha);
            g += 8;
          }
        }
      }
      table[1] = totalPieces;
      table[2] = (g - GRAINS) / 8;
      table[3] = F;
    } catch (e) {
      api.erreur = String(e && e.stack || e);
      etat.actif = false;
      table.fill(0); table[0] = etat.trame; table[3] = F;
    }
  }
  B.sceneMetal = api;
})(globalThis.BITUME = globalThis.BITUME || {});
