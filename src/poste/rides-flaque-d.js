(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // x,z en mètres ; temps en secondes ; pluie dans [0,1]. Le tampon xyz
  // appartient à l'appelant. Aucun état, aucune allocation dans normale().
  const MAILLE = .22, PERIODE = .46;
  const INVERSE32 = 1 / 4294967296;

  function melanger(h) {
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return (h ^ (h >>> 16)) >>> 0;
  }

  function doux(v) {
    return v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
  }

  function normale(x, z, temps, pluie, sortie) {
    let gx = 0, gz = 0;
    if (Number.isFinite(x) && Number.isFinite(z) && Number.isFinite(temps) &&
        Number.isFinite(pluie) && pluie > 0 && Math.abs(x) < 1e9 &&
        Math.abs(z) < 1e9 && Math.abs(temps) < 1e9) {
      const p = Math.min(1, pluie);
      const ix = Math.floor(x / MAILLE), iz = Math.floor(z / MAILLE);
      const it = Math.floor(temps / PERIODE);
      // Une naissance décalée dans chaque cellule espace-temps. La portée
      // maximale reste inférieure à MAILLE et la vie à PERIODE : 3x3x2 suffit.
      for (let j = iz - 1; j <= iz + 1; j++) {
        for (let i = ix - 1; i <= ix + 1; i++) {
          const lieu = Math.imul(i, 0x9e3779b1) ^ Math.imul(j, 0x85ebca77);
          for (let k = it - 1; k <= it; k++) {
            const h = melanger(lieu ^ Math.imul(k, 0xc2b2ae3d) ^ 0x14ac623);
            const age = temps - (k + (h >>> 20) / 4096) * PERIODE;
            if (age <= 0 || age >= .43) continue;
            const v = melanger(h ^ 0x68bc21eb);
            const vie = .34 + .09 * ((v >>> 24) / 255);
            if (age >= vie) continue;
            const actif = doux((p - .80 * (v & 255) / 255) * 5);
            if (actif === 0) continue;
            const dx = x - (i + ((h & 1023) + .5) / 1024) * MAILLE;
            const dz = z - (j + (((h >>> 10) & 1023) + .5) / 1024) * MAILLE;
            // Le fond d'enrobé irrégulier déforme très légèrement la ride.
            const e = .96 + .08 * ((v >>> 8) & 255) / 255;
            const cis = .075 * (((v >>> 19) & 31) / 31 - .5);
            const dxr = dx + cis * dz;
            const ee = e * e;
            const u = age / vie;
            const front = .012 + (.25 + .10 * ((v >>> 16) & 255) / 255) * age;
            const largeur = .017 + .018 * u + .003 * ((v >>> 5) & 7) / 7;
            const limite = front + largeur;
            if (Math.abs(dxr) >= limite || Math.abs(dz) * e >= limite) continue;
            // Rayon régularisé au centre ; dérivée analytique d'une hauteur
            // à support compact (enveloppe cubique, naissance/mort douces).
            const r = Math.sqrt(dxr * dxr + ee * dz * dz + .000009);
            const q = (r - front) / largeur;
            if (q <= -1 || q >= 1) continue;
            const b = 1 - q * q;
            const freq = 170 + 95 * ((v >>> 11) & 63) / 63;
            const onde = freq * (r - front) + .65 * (((v >>> 2) & 31) / 31 - .5);
            const amp = (.00024 + .00025 * v * INVERSE32) * actif *
              (.65 + .35 * p) * (1 - .30 * u) * doux(age / (.045 + .035 * ((v >>> 22) & 3) / 3)) * doux((vie - age) / .25);
            const sinus = Math.sin(onde);
            const pente = amp * b * b * (freq * b * Math.cos(onde) -
              6 * q / largeur * sinus);
            // Très légère variation de propagation au-dessus du granulat.
            // La dérivée du facteur local est incluse : pas de fausse normale.
            const az = 27 + ((v >>> 3) & 15);
            const bz = (v & 256) ? 41 : -41;
            const phase = az * dx + bz * dz + (v >>> 26) * .17;
            const grain = .92 + .08 * Math.cos(phase);
            const dg = -.08 * Math.sin(phase) * amp * b * b * b * sinus;
            gx += grain * pente * dxr / r + dg * az;
            gz += grain * pente * (cis * dxr + ee * dz) / r + dg * bz;
          }
        }
      }
    }
    // Normale de la hauteur y(x,z), toujours orientée vers le ciel.
    const inv = 1 / Math.sqrt(1 + gx * gx + gz * gz);
    sortie[0] = -gx * inv || 0;
    sortie[1] = inv;
    sortie[2] = -gz * inv || 0;
    return sortie;
  }

  B.poste['rides-flaque-d'] = { normale };
})(globalThis.BITUME = globalThis.BITUME || {});
