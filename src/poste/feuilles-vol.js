(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, PAS = 11, LIMITE = 2048;
  const R = 36, FONDU = 22;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const fini = (x, d = 0) => Number.isFinite(x) ? x : d;
  const lisse = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const angle = x => x - TAU * Math.floor((x + Math.PI) / TAU);
  // Enveloppe verticale du limbe unitaire : demi-longueur .5, demi-largeur .3, pli .06.
  function gardeSol(taille, rx, ry, rz) {
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
    const cz = Math.cos(rz), sz = Math.sin(rz);
    return .004 + taille * (.5 * Math.abs(cx * sz + sx * sy * cz) + .3 * Math.abs(sx * cy) + .06 * Math.abs(cx * cz - sx * sy * sz));
  }
  function graineEntiere(g) {
    if (Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 2;
    let h = 2166136261;
    for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const nombre = clamp(Math.floor(fini(o.nombre, 768)), 0, LIMITE);
    // Instances en mètres/radians : x,y,z, rx,ry,rz (Euler XYZ),
    // longueur du limbe (échelle uniforme), RGB linéaire, opacité.
    // Une silhouette de feuille double face de longueur unitaire est attendue.
    // L'échelle inclut le fondu, même sans gestion de l'opacité par le moteur.
    const instances = new Float32Array(nombre * PAS);
    // État privé : position, vitesse, angles, phase, taille, couleur, âge, masse relative.
    const S = 16, etat = new Float64Array(nombre * S);
    let seed = graineEntiere(o.graine), t = 0, onde = 0, initialise = false;
    let ex = 0, ez = 0, wx = 0, wz = 0, evx = 0, evz = 0;
    function hasard() {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let q = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      q ^= q + Math.imul(q ^ (q >>> 7), 61 | q);
      return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
    }
    function vent(fn, x, z) {
      const v = typeof fn === 'function' ? fn(x, z) : null;
      wx = clamp(fini(v && (v.vx ?? v.x ?? v[0])), -45, 45);
      wz = clamp(fini(v && (v.vz ?? v.z ?? v[1])), -45, 45);
    }
    function sol(fn, x, z) {
      return typeof fn === 'function' ? clamp(fini(fn(x, z)), -1e6, 1e6) : 0;
    }
    function naitre(j, premier, ventEn, solEn) {
      const a = premier ? hasard() * TAU : Math.atan2(evz - wz, evx - wx) + (hasard() - .5) * 2.45;
      const r = premier ? Math.sqrt(hasard()) * R : R + 1 + hasard() * 2;
      const x = ex + r * Math.cos(a), z = ez + r * Math.sin(a);
      vent(ventEn, x, z);
      const taille = .055 + .135 * hasard() ** 1.65;
      const h = sol(solEn, x, z), vol = hasard() < .58;
      etat[j] = x; etat[j + 1] = h + .006 + taille * (vol ? .48 : .06) + (vol ? .08 + 2.2 * hasard() ** 2 : 0); etat[j + 2] = z;
      etat[j + 3] = wx * .36; etat[j + 4] = 0; etat[j + 5] = wz * .36;
      etat[j + 6] = vol ? (hasard() - .5) * 2 : 0; etat[j + 7] = hasard() * TAU; etat[j + 8] = vol ? (hasard() - .5) * 2 : 0;
      etat[j + 9] = hasard() * TAU; etat[j + 10] = taille;
      const sec = hasard(), lumiere = .65 + .45 * hasard();
      // Ocre, cuivre, brun sec : pigment linéaire, non saturé.
      etat[j + 11] = (.19 + .27 * sec) * lumiere;
      etat[j + 12] = (.052 + .19 * sec * sec) * lumiere;
      etat[j + 13] = (.018 + .027 * sec) * lumiere;
      etat[j + 14] = 0; etat[j + 15] = hasard();
    }
    function pas(dt, ventEn, solEn, oeil) {
      dt = clamp(fini(dt), 0, .25);
      const x = clamp(fini(oeil && (oeil.x ?? oeil[0]), ex), -1e6, 1e6);
      const z = clamp(fini(oeil && (oeil.z ?? (oeil.length === 2 ? oeil[1] : oeil[2])), ez), -1e6, 1e6);
      evx = initialise && dt > 0 ? clamp((x - ex) / dt, -120, 120) : 0;
      evz = initialise && dt > 0 ? clamp((z - ez) / dt, -120, 120) : 0;
      ex = x; ez = z;
      if (!initialise) {
        initialise = true;
        for (let j = 0; j < etat.length; j += S) naitre(j, true, ventEn, solEn);
      }
      // Sous-pas bornés : contact stable même après un ralentissement d'image.
      const n = Math.max(1, Math.ceil(dt * 30)), h = dt / n;
      for (let k = 0; k < n; k++) {
        t += h;
        vent(ventEn, ex, ez);
        onde = angle(onde + (.21 * wx + .13 * wz) * h);
        for (let j = 0; j < etat.length; j += S) {
          let px = etat[j], py = etat[j + 1], pz = etat[j + 2];
          let dx = px - ex, dz = pz - ez, d = Math.hypot(dx, dz);
          if (d > R + 5) {
            vent(ventEn, ex, ez);
            naitre(j, false, ventEn, solEn);
            px = etat[j]; py = etat[j + 1]; pz = etat[j + 2];
            dx = px - ex; dz = pz - ez; d = Math.hypot(dx, dz);
          }
          vent(ventEn, px, pz);
          const vitesse = Math.hypot(wx, wz), phase = etat[j + 9], taille = etat[j + 10];
          const tourbillon = Math.sin(.37 * px - .25 * pz + 1.9 * t + phase);
          // Nappe commune : la rafale se déplace avec le vent, pas avec chaque feuille.
          const rafale = Math.sin(.21 * px + .13 * pz - onde) + .25 * Math.sin(.56 * px - .34 * pz + 2.1 * t + phase);
          const battement = Math.sin(t * (6 + 4 * etat[j + 15]) + phase);
          const sol0 = sol(solEn, px, pz);
          const garde = gardeSol(taille, etat[j + 6], etat[j + 7], etat[j + 8]);
          const bas = sol0 + garde;
          const altitude = Math.max(0, py - bas), air = lisse(altitude / .18);
          // Pression dynamique et seuil individuel de décollage; portance par bouffées.
          const seuil = 3.2 + 3.2 * etat[j + 15];
          const souffle = Math.max(0, vitesse + 2.5 * rafale - seuil);
          const portance = Math.min(7, souffle * (.65 + .8 * Math.max(0, tourbillon))) * Math.exp(-altitude * .34);
          const glisse = lisse((vitesse + 1.4 * rafale - 1.2) / 3.2);
          const prise = .25 * glisse * (1 - air) + .82 * air, frottement = 1 - Math.exp(-h * (4.8 - 3.1 * air));
          // À la lisière invisible seulement, un rappel compense un vent nul.
          const rappel = d > R - 1 ? lisse((d - R + 1) / 3) * Math.max(0, 1.5 - vitesse) : 0;
          const inv = d > 0 ? 1 / d : 0, lateral = .12 * vitesse * tourbillon * air;
          const cibleX = prise * wx - lateral * wz / (vitesse + .01) - rappel * dx * inv;
          const cibleZ = prise * wz + lateral * wx / (vitesse + .01) - rappel * dz * inv;
          etat[j + 3] += (cibleX - etat[j + 3]) * frottement;
          etat[j + 5] += (cibleZ - etat[j + 5]) * frottement;
          const chute = 1.15 + 1.3 * etat[j + 15];
          const cibleY = portance - chute + .45 * air * battement;
          etat[j + 4] += (cibleY - etat[j + 4]) * (1 - Math.exp(-3.8 * h));
          px += etat[j + 3] * h; pz += etat[j + 5] * h; py += etat[j + 4] * h;
          const terrain = sol(solEn, px, pz), contact = terrain + garde;
          if (py <= contact) {
            py = contact;
            if (etat[j + 4] < 0) etat[j + 4] = 0;
          }
          if (py > contact + 7) { py = contact + 7; etat[j + 4] = Math.min(0, etat[j + 4]); }
          const flotte = lisse((py - contact) / .16), pose = 1 - Math.exp(-h * 9 * (1 - flotte));
          const omega = (.9 + vitesse * .32) * flotte;
          const frisson = (1 - flotte) * glisse * .13 * battement;
          etat[j + 6] = angle(etat[j + 6] + h * omega * (1.1 + .65 * battement) - pose * (etat[j + 6] - frisson));
          etat[j + 7] = angle(etat[j + 7] + h * (.35 * vitesse * tourbillon + omega * .37));
          etat[j + 8] = angle(etat[j + 8] + h * omega * (tourbillon - .55) - pose * (etat[j + 8] + frisson * .6));
          // Le nouveau roulis peut agrandir le contact : aucune pointe sous le sol.
          const gardeFinale = gardeSol(taille, etat[j + 6], etat[j + 7], etat[j + 8]);
          etat[j] = px; etat[j + 1] = Math.max(py, terrain + gardeFinale); etat[j + 2] = pz;
          etat[j + 14] = Math.min(1, etat[j + 14] + h);
        }
      }
      for (let j = 0, i = 0; j < etat.length; j += S, i += PAS) {
        const dx = etat[j] - ex, dz = etat[j + 2] - ez, d = Math.hypot(dx, dz);
        const alpha = (1 - lisse((d - FONDU) / (R - FONDU))) * lisse(etat[j + 14] * 2);
        instances[i] = etat[j]; instances[i + 1] = etat[j + 1]; instances[i + 2] = etat[j + 2];
        instances[i + 3] = etat[j + 6]; instances[i + 4] = etat[j + 7]; instances[i + 5] = etat[j + 8];
        instances[i + 6] = etat[j + 10] * alpha;
        instances[i + 7] = etat[j + 11]; instances[i + 8] = etat[j + 12]; instances[i + 9] = etat[j + 13]; instances[i + 10] = alpha;
      }
      return instances;
    }
    return { instances, pas, nombre, stride: PAS };
  }
  B.poste['feuilles-vol'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
