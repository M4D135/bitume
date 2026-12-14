(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Repère voiture : x vers l'avant, y vers le haut, z vers la droite.
  // Temps en secondes, charge et température normalisées (0 = froid, 1 = chaud),
  // vent local en m/s. Quatre sorties configurables ; coordonnées en mètres.
  const DUREE = 3, TAU = Math.PI * 2;
  const BOUCHES = [-1.65, .40, -.51, -1.65, .40, -.39,
    -1.65, .40, .39, -1.65, .40, .51];
  const fini = (v, d) => Number.isFinite(v) ? v : d;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const doux = x => x * x * (3 - 2 * x);

  function graineEntiere(graine) {
    if (Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }

  function melange(h) {
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return (h ^ (h >>> 16)) >>> 0;
  }
  const unite = h => melange(h) / 4294967296;

  // Allocation unique. Les tableaux de sortie restent stables. Un consommateur
  // peut instancier un quad souple par particule, en utilisant densite() pour
  // son masque (coordonnées [-1,1]). Couleurs RGB linéaires, alpha non prémultiplié.
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const parTuyau = o.niveau === 1 ? 24 : 64;
    const nombre = 4 * parTuyau;
    const tuyaux = new Float64Array(12);
    for (let i = 0; i < 12; i++) {
      tuyaux[i] = borne(fini(o.tuyaux && o.tuyaux[i], BOUCHES[i]), -100, 100);
    }
    const sortie = {
      positions: new Float32Array(3 * nombre),
      couleurs: new Float32Array(3 * nombre),
      opacites: new Float32Array(nombre),
      rayons: new Float32Array(nombre),
      rotations: new Float32Array(nombre),
      phases: new Float32Array(nombre),
      ages: new Float32Array(nombre)
    };
    const etat = { graine: graineEntiere(o.graine), parTuyau, nombre, tuyaux,
      duree: DUREE, sortie };
    return etat;
  }

  // Fonction sans état caché : calcule exclusivement dans la destination.
  // Aucune allocation à chaque image. Temps absolu depuis le démarrage.
  // Les nouveaux grains naissent à alpha nul, les anciens s'éteignent à 3 s.
  // La charge/température sont celles de la scène échantillonnée (pas d'historique).
  function actualiser(etat, temps, charge, temperature, ventX, ventZ, sortie, arret) {
    const s = sortie || etat.sortie;
    const t = borne(fini(temps, 0), 0, 1e9);
    const c = borne(fini(charge, .5), 0, 1);
    const chaud = doux(borne(fini(temperature, 1), 0, 1));
    const vx = borne(fini(ventX, 0), -15, 15), vz = borne(fini(ventZ, 0), -15, 15);
    const finEmission = fini(arret, Infinity);
    const n = etat.parTuyau, intervalle = DUREE / n;
    const p = s.positions, rgb = s.couleurs, alpha = s.opacites;
    const rayons = s.rayons, rot = s.rotations, phases = s.phases, ages = s.ages;
    for (let tube = 0; tube < 4; tube++) {
      const j = 3 * tube, origineX = etat.tuyaux[j], origineY = etat.tuyaux[j + 1], origineZ = etat.tuyaux[j + 2];
      const base = melange(etat.graine ^ Math.imul(tube + 1, 0x9e3779b1));
      const decalage = unite(base) * intervalle;
      for (let k = 0; k < n; k++) {
        const i = tube * n + k, m = i * 3;
        const cle = melange(base ^ Math.imul(k + 1, 0x85ebca6b));
        const offset = (k + .15 + .7 * unite(cle)) * intervalle + decalage;
        const cycle = Math.floor((t - offset) / DUREE);
        const a = t - offset - cycle * DUREE;
        const u = borne(a / DUREE, 0, 1);
        const h = melange(cle ^ Math.imul(cycle, 0xc2b2ae35));
        const r0 = unite(h), r1 = unite(h ^ 0x1234abcd), r2 = unite(h ^ 0x9f4f2721);
        const r3 = unite(h ^ 0x1b873593), r4 = unite(h ^ 0x51ed270b);
        const phase = TAU * r1;
        // Jet axial qui perd son impulsion, entraînement progressif de l'air,
        // paires de tourbillons contrarotatifs puis diffusion à grande échelle.
        const jet = (0.8 + 1.65 * c) * (.93 + .14 * r0) * (1 - Math.exp(-1.35 * a));
        const derive = a - (1 - Math.exp(-1.7 * a)) / 1.7;
        const amplitude = (.038 + .19 * u) * (1 - Math.exp(-2.8 * a));
        const theta = phase + (tube % 2 ? -1 : 1) * (5.2 * a - .56 * a * a);
        const lent = TAU * r3 + 1.85 * a;
        p[m] = origineX - jet - .17 * a + vx * derive + .13 * u * Math.sin(lent);
        p[m + 1] = origineY + (.17 + .24 * chaud + .10 * c) * a +
          amplitude * Math.sin(theta) + .11 * u * Math.sin(lent + 1.2);
        p[m + 2] = origineZ + vz * derive + amplitude * Math.cos(theta) +
          (tube < 2 ? -1 : 1) * .10 * u + .15 * u * (r2 - .5);
        rayons[i] = (.041 + (.28 + .07 * c) * Math.pow(u, .44)) * (.87 + .26 * r4);
        rot[i] = phase + (r2 - .5) * 2.4 * a;
        phases[i] = TAU * r4 + .67 * a;
        ages[i] = a;
        const naissance = doux(borne(a / .035, 0, 1));
        const extinction = (1 - u) * (1 - u);
        const dilution = 1 / (1 + 1.5 * u);
        // Compensation de densité au LOD, en conservant une faible opacité par grain.
        const poids = (64 / n) * (.050 + .135 * c) * (1.2 - .3 * chaud);
        alpha[i] = cycle < 0 || t - a > finEmission ? 0 : borne(poids * naissance * extinction * dilution * (.75 + .5 * r3), 0, .85);
        const nuance = .90 + .20 * r2;
        rgb[m] = borne((.83 - .50 * chaud) * nuance, 0, 1);
        rgb[m + 1] = borne((.85 - .42 * chaud) * nuance, 0, 1);
        rgb[m + 2] = borne((.86 - .30 * chaud) * nuance, 0, 1);
      }
    }
    return s;
  }

  // Masque analytique de panache : bord doux, lobes irréguliers et filaments,
  // sans texture et sans allocations ; zéro au-delà du disque unité.
  function densite(x, y, phase) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return 0;
    const r2 = x * x + y * y;
    if (r2 >= 1) return 0;
    const a = Math.atan2(y, x), p = fini(phase, 0);
    const bord = .86 + .065 * Math.sin(3 * a + p) + .045 * Math.cos(5 * a - .7 * p);
    const v = borne(1 - r2 / (bord * bord), 0, 1);
    const filaments = .83 + .11 * Math.sin(9 * x + 5 * y + p) + .06 * Math.cos(7 * y - 4 * x - p);
    return v * v * (2 - v) * filaments;
  }

  B.poste['fumee-echappement'] = { creer, actualiser, densite };
})(globalThis.BITUME = globalThis.BITUME || {});
