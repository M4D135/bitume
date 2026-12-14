(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // x,z en mètres, temps en secondes, pluie dans [0,1]. Le relief de la
  // pellicule est implicite : la dérivée analytique de chaque paquet d'ondes
  // donne une normale monde, Y vers le haut, sans texture ni état temporel.
  const MAILLE = .16;
  const TAU = 2 * Math.PI;
  const LIMITE = .12;
  const INV32 = 1 / 4294967296;

  function hache(n) {
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    return ((n ^ (n >>> 16)) >>> 0) * INV32;
  }

  function douceur(t) {
    return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  }

  function plane(sortie) {
    sortie[0] = 0;
    sortie[1] = 1;
    sortie[2] = 0;
    return sortie;
  }

  function normale(x, z, temps, pluie, sortie) {
    // La mémoire appartient à l'appelant, y compris pour le cas sans pluie.
    if (!sortie) return sortie;
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(temps) ||
        !Number.isFinite(pluie) || pluie <= 0 || Math.abs(x) > 1e12 ||
        Math.abs(z) > 1e12 || Math.abs(temps) > 1e12) return plane(sortie);
    pluie = Math.min(1, pluie);
    const gx = x / MAILLE, gz = z / MAILLE;
    const ix = Math.floor(gx), iz = Math.floor(gz);
    const fx = gx - ix, fz = gz - iz;
    let sx = 0, sz = 0;

    // Une goutte à la fois par cellule, avec une horloge et une position
    // indépendantes. Le support radial maximal reste inférieur à MAILLE :
    // les neuf cellules suffisent, même sur une frontière de la grille.
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const cellule = Math.imul(ix + i, 0x9e3779b1) ^ Math.imul(iz + j, 0x85ebca77);
        const periode = .57 + .18 * hache(cellule ^ 0x4e6f4a91);
        const horloge = temps / periode + hache(cellule ^ 0x2d814073);
        const cycle = Math.floor(horloge);
        const age = (horloge - cycle) * periode;
        if (age >= .55) continue;
        const impact = cellule ^ Math.imul(cycle, 0xc2b2ae3d) ^ 0x7162ac53;
        const vie = .40 + .15 * hache(impact ^ 0x2173b9df);
        if (age >= vie) continue;
        // Activation progressive des impacts, sans saut si la pluie varie.
        const seuil = hache(impact ^ 0x46d1a283);
        const densite = douceur((pluie - .72 * seuil) / .28);
        if (densite === 0) continue;
        const dx = (fx - i - (.05 + .90 * hache(impact ^ 0x5c31d74b))) * MAILLE;
        const dz = (fz - j - (.05 + .90 * hache(impact ^ 0x1b9538c7))) * MAILLE;
        const vitesse = .18 + .04 * hache(impact ^ 0x7f4e3a65);
        const largeur = .016 + .012 * hache(impact ^ 0x3461e2b9) + .009 * age / vie;
        const rayon = vitesse * age;
        const d2 = dx * dx + dz * dz;
        const bord = rayon + largeur;
        if (d2 >= bord * bord) continue;
        // Un noyau arrondi rend la normale continue au centre de l'impact.
        const r = Math.sqrt(d2 + .004 * .004);
        const q = r - rayon;
        const u = q / largeur;
        if (Math.abs(u) >= 1) continue;
        const k = TAU / (.022 + .011 * hache(impact ^ 0x638d1597));
        const amp = (.00012 + .00024 * hache(impact ^ 0x53a1ce29)) *
          douceur(age / .055) * douceur((vie - age) / .12) *
          (1 - .48 * age / vie) * densite * (.45 + .55 * pluie);
        // h(r) = amp * (1-u²)^3 * cos(phase). La pente s'annule aussi au
        // bord du paquet ; pas de couture ni de saut d'une image à l'autre.
        const v = 1 - u * u;
        // Dispersion capillaire : rides plus serrées vers le front du paquet.
        const phase = k * q * (1 + .13 * u);
        const derivee = amp * v * v * (-6 * u / largeur * Math.cos(phase) -
          k * (1 + .26 * u) * v * Math.sin(phase)) / r;
        sx += derivee * dx;
        sz += derivee * dz;
      }
    }

    // Les superpositions conservent une pente faible et une réflexion
    // dominante. Limiteur isotrope, lisse, sans écrêtage de composante.
    const pente2 = sx * sx + sz * sz;
    if (pente2 === 0) return plane(sortie);
    const facteur = 1 / Math.sqrt(1 + pente2 / (LIMITE * LIMITE));
    sx *= facteur;
    sz *= facteur;
    const inv = 1 / Math.sqrt(1 + sx * sx + sz * sz);
    sortie[0] = -sx * inv;
    sortie[1] = inv;
    sortie[2] = -sz * inv;
    return sortie;
  }

  B.poste['rides-flaque-a'] = { normale };
})(globalThis.BITUME = globalThis.BITUME || {});
