(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // x,z en mètres, temps en secondes, pluie dans [0,1]. Le moteur fournit
  // sortie (Array ou Float32Array, trois composantes x,y,z), réutilisée.
  const MAILLE = .21, PERIODE = .70, TAU = 2 * Math.PI;
  function hachage(n) {
    n ^= n >>> 16;
    n = Math.imul(n, 0x7feb352d);
    n ^= n >>> 15;
    n = Math.imul(n, 0x846ca68b);
    return (n ^ (n >>> 16)) >>> 0;
  }
  function unite(n) { return hachage(n) / 4294967296; }
  function douceur(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return t * t * (3 - 2 * t);
  }
  function normale(x, z, temps, pluie, sortie) {
    let gx = 0, gz = 0;
    if (Number.isFinite(x) && Number.isFinite(z) && Number.isFinite(temps) &&
        Number.isFinite(pluie) && pluie > 0) {
      pluie = Math.min(1, pluie);
      const ix = Math.floor(x / MAILLE), iz = Math.floor(z / MAILLE);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const cx = ix + i, cz = iz + j;
        const cellule = hachage(Math.imul(cx, 0x9e3779b1) ^ Math.imul(cz, 0x85ebca77));
        const t = temps + PERIODE * unite(cellule ^ 0x52dce729);
        const e = Math.floor(t / PERIODE), age = t - e * PERIODE;
        const cle = hachage(cellule ^ Math.imul(e, 0x27d4eb2d));
        const vie = .50 + .14 * unite(cle ^ 0x2c1b3c6d);
        if (!(age > 0 && age < vie)) continue;
        const actif = douceur((pluie - .85 * unite(cle ^ 0x165667b1)) / .15);
        if (!actif) continue;
        const dx = x - (cx + unite(cle ^ 0x68bc21eb)) * MAILLE;
        const dz = z - (cz + unite(cle ^ 0x02e5be93)) * MAILLE;
        const r2 = dx * dx + dz * dz;
        if (!(r2 < MAILLE * MAILLE)) continue;
        // Légère déformation par la dérive du film, sans casser les anneaux.
        const anis = .06 * (unite(cle ^ 0x5bc45a91) - .5);
        const cis = .06 * (unite(cle ^ 0x19bca321) - .5);
        const mx = (1 + anis) * dx + cis * dz;
        const mz = (1 - anis) * dz + cis * dx;
        const rm2 = dx * mx + dz * mz;
        const rr = Math.sqrt(rm2 + .000001), r = rr - .001;
        const taille = .55 + .45 * unite(cle ^ 0x3c6ef372);
        // Creux initial de la goutte, bref et arrondi. Son bord a une pente
        // nulle ; il disparaît avant que l'anneau principal ne s'éloigne.
        if (age < .095) {
          const rayon = .008 + .065 * age, rayon2 = rayon * rayon;
          const u = rm2 / rayon2;
          if (u < 1) {
            const a = .00016 * taille * actif * douceur(age / .018) * douceur((.095 - age) / .065);
            const pente = 6 * a * (1 - u) * (1 - u) / rayon2;
            gx += pente * mx;
            gz += pente * mz;
          }
        }
        const vitesse = .185 + .065 * unite(cle ^ 0x7f4a7c15);
        const front = vitesse * age;
        const distance = r - front;
        // Le paquet s'étire derrière le front (dispersion capillaire).
        const largeur = (.017 + .020 * age / vie) * (distance < 0 ? 1.35 : .78);
        const q = distance / largeur;
        if (Math.abs(q) >= 1) continue;
        const w = 1 - q * q;
        const k = TAU / (.019 + .014 * unite(cle ^ 0x94d049bb));
        const phase = k * (r - front);
        const amp = .00030 * taille * actif *
          douceur(age / .055) * douceur((vie - age) / .20) / (1 + 3 * front);
        // Gradient exact d'une hauteur radiale à enveloppe compacte C2.
        const pente = amp * w * w * (-6 * q / largeur * Math.cos(phase) - w * k * Math.sin(phase)) / rr;
        gx += pente * mx;
        gz += pente * mz;
      }
    }
    const inv = 1 / Math.hypot(gx, 1, gz);
    sortie[0] = gx === 0 ? 0 : -gx * inv;
    sortie[1] = inv;
    sortie[2] = gz === 0 ? 0 : -gz * inv;
    return sortie;
  }
  B.poste['rides-flaque-c'] = { normale };
})(globalThis.BITUME = globalThis.BITUME || {});
