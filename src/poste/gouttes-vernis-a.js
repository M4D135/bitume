(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Patch de vernis de 1 × 1 m, x vers l'avant, z vers la droite.
  // Positions locales [-.5,.5), rayon de contact, hauteur et traîne en mètres.
  // vitesse : m/s vers +x ; inclinaison : radians, positive nez levé.
  // Angle des ellipses et des traînes depuis +x vers +z, en radians.
  // rayon=0 : emplacement dormant. allongement = rapport des demi-axes ;
  // demi-axes rayon*sqrt(allongement) et rayon/sqrt(allongement).
  const GRILLE = 38, DEMI = .5, RMAX = .0072, RMIN = .00072;
  const PAS = 1 / 120, TAU = 2 * Math.PI, CAP = Math.PI * .82 * (3 + .82 * .82) / 6;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function alea(e) {
    e.graine = (e.graine + 0x6d2b79f5) >>> 0;
    let t = Math.imul(e.graine ^ (e.graine >>> 15), 1 | e.graine);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function forme(e, i) {
    const r = Math.cbrt(e.volume[i] / CAP);
    e.rayon[i] = r;
    const v = Math.hypot(e.vx[i], e.vz[i]);
    // Empreinte légèrement ovale même à l’arrêt : hétérogénéité du vernis.
    const ovale = 1 + .14 * borne((e.adherence[i] - .65) / .9, 0, 1);
    e.allongement[i] = Math.min(3.1, ovale + v * 4.2);
    e.hauteur[i] = .82 * r;
    e.traine[i] = Math.min(.055, v * .078) * Math.min(1, r / .002);
    if (v > .002) e.angle[i] = Math.atan2(e.vz[i], e.vx[i]);
  }
  function naissance(e, i, initiale) {
    e.x[i] = Math.min(.49999997, alea(e) - DEMI);
    e.z[i] = Math.min(.49999997, alea(e) - DEMI);
    // Pluie irrégulière sur le vernis : une fraction des impacts préfère
    // les zones déjà humides, sans grille visible ni alignements.
    if (alea(e) < .24) {
      e.x[i] = borne(e.x[i] + .045 * Math.sin(e.z[i] * 33), -.499, .499);
      e.z[i] = borne(e.z[i] + .035 * Math.sin(e.x[i] * 28), -.499, .499);
    }
    const u = alea(e);
    const r = initiale ? RMIN + .0041 * u * u : RMIN + .00175 * u * u;
    e.volume[i] = CAP * r * r * r;
    e.vx[i] = e.vz[i] = 0;
    e.angle[i] = alea(e) * TAU;
    e.adherence[i] = .65 + .9 * alea(e);
    e.attente[i] = 0;
    forme(e, i);
  }
  function eteindre(e, i) {
    e.volume[i] = e.rayon[i] = e.hauteur[i] = e.traine[i] = e.vx[i] = e.vz[i] = 0;
    e.allongement[i] = 1;
    e.attente[i] = .18 + .85 * alea(e);
  }
  function cellule(v) { return borne(Math.floor((v + DEMI) * GRILLE), 0, GRILLE - 1); }
  function fusion(e, i, j) {
    const a = e.volume[i], b = e.volume[j], m = a + b;
    e.x[i] = (e.x[i] * a + e.x[j] * b) / m;
    e.z[i] = (e.z[i] * a + e.z[j] * b) / m;
    e.vx[i] = (e.vx[i] * a + e.vx[j] * b) / m;
    e.vz[i] = (e.vz[i] * a + e.vz[j] * b) / m;
    e.adherence[i] = Math.min(e.adherence[i], e.adherence[j]);
    e.volume[i] = m;
    eteindre(e, j);
    if (m > CAP * RMAX * RMAX * RMAX) eteindre(e, i); // goutte décrochée
    else forme(e, i);
  }
  function portee(e, i, dx, dz, d) {
    const a = e.allongement[i];
    if (a <= 1.0001 || d === 0) return e.rayon[i];
    const p = dx * Math.cos(e.angle[i]) + dz * Math.sin(e.angle[i]);
    const c = Math.min(1, p * p / d);
    return e.rayon[i] / Math.sqrt(c / a + (1 - c) * a);
  }
  function collisions(e) {
    e.tete.fill(-1);
    for (let i = 0; i < e.n; i++) {
      if (!e.rayon[i]) continue;
      const c = cellule(e.x[i]) + GRILLE * cellule(e.z[i]);
      e.suivant[i] = e.tete[c]; e.tete[c] = i;
    }
    // Chaque recherche absorbe au plus une voisine. La grille sera
    // reconstruite avant la prochaine recherche : pas de chaîne incohérente.
    for (let i = 0; i < e.n; i++) {
      if (!e.rayon[i]) continue;
      const cx = cellule(e.x[i]), cz = cellule(e.z[i]);
      let jProche = -1, distance = Infinity;
      for (let z = Math.max(0, cz - 1); z <= Math.min(GRILLE - 1, cz + 1); z++) {
        for (let x = Math.max(0, cx - 1); x <= Math.min(GRILLE - 1, cx + 1); x++) {
          for (let j = e.tete[x + z * GRILLE]; j !== -1; j = e.suivant[j]) {
            if (j === i || !e.rayon[j]) continue;
            const dx = e.x[j] - e.x[i], dz = e.z[j] - e.z[i];
            const d = dx * dx + dz * dz;
            const maxi = 1.761 * (e.rayon[i] + e.rayon[j]);
            if (d >= maxi * maxi || d >= distance) continue;
            const ri = portee(e, i, dx, dz, d), rj = portee(e, j, dx, dz, d);
            const contact = .95 * (ri + rj);
            if (d < contact * contact) { distance = d; jProche = j; }
          }
        }
      }
      if (jProche >= 0) fusion(e, i, jProche);
    }
  }
  function pas(e, vitesse, inclinaison) {
    const air = vitesse * Math.abs(vitesse) * .00068;
    const gravite = 9.81 * Math.sin(inclinaison);
    for (let i = 0; i < e.n; i++) {
      if (!e.rayon[i]) {
        e.attente[i] -= PAS;
        if (e.attente[i] <= 0) naissance(e, i, false);
        continue;
      }
      // Captation d'un film de pluie, proportionnelle à la surface mouillée.
      const r = e.rayon[i];
      e.volume[i] += CAP * 3 * r * r * .00013 * PAS;
      const taille = r / .002;
      const force = -gravite - air * taille;
      const seuil = 3.8 * e.adherence[i] / taille;
      const glisse = Math.max(0, Math.abs(force) - seuil);
      const cible = Math.sign(force) * Math.min(.85, glisse * .055);
      const cibleZ = cible * .09 * Math.sin(e.z[i] * 19 + e.x[i] * 7);
      e.vx[i] += (cible - e.vx[i]) * (PAS * 12);
      e.vz[i] += (cibleZ - e.vz[i]) * (PAS * 12);
      e.x[i] += e.vx[i] * PAS;
      e.z[i] += e.vz[i] * PAS;
      if (e.x[i] < -DEMI || e.x[i] >= DEMI || e.z[i] < -DEMI || e.z[i] >= DEMI ||
          e.volume[i] > CAP * RMAX * RMAX * RMAX) eteindre(e, i);
      else forme(e, i);
    }
    collisions(e);
  }
  B.poste['gouttes-vernis-a'] = {
    creer(n = 1400, graine) {
      n = Number.isFinite(n) ? borne(Math.floor(n), 0, 16384) : 1400;
      const e = { n, graine: graineEntiere(graine), reste: 0,
        x: new Float32Array(n), z: new Float32Array(n), rayon: new Float32Array(n),
        hauteur: new Float32Array(n), allongement: new Float32Array(n), angle: new Float32Array(n),
        traine: new Float32Array(n), vx: new Float32Array(n), vz: new Float32Array(n),
        volume: new Float32Array(n), adherence: new Float32Array(n), attente: new Float32Array(n),
        tete: new Int32Array(GRILLE * GRILLE), suivant: new Int32Array(n) };
      for (let i = 0; i < n; i++) naissance(e, i, true);
      collisions(e);
      return e;
    },
    avancer(etat, dt, vitesse = 0, inclinaison = 0) {
      if (!Number.isFinite(dt) || dt <= 0 || !etat.n) return etat;
      vitesse = Number.isFinite(vitesse) ? borne(vitesse, -120, 120) : 0;
      inclinaison = Number.isFinite(inclinaison) ? borne(inclinaison, -Math.PI / 2, Math.PI / 2) : 0;
      // Rattrapage plafonné à 250 ms ; résultat invariant au découpage usuel.
      etat.reste += Math.min(dt, .25);
      while (etat.reste + 1e-10 >= PAS) {
        etat.reste = Math.max(0, etat.reste - PAS);
        pas(etat, vitesse, inclinaison);
      }
      if (etat.reste < 1e-10) etat.reste = 0;
      return etat;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
