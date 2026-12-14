(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // x, z en mètres, temps en secondes, pluie dans [0,1]. Le résultat est
  // une normale monde (y vers le haut), écrite dans le tampon de l'appelant.
  // Champ eulérien sans état : ni texture, ni liste de particules, ni allocation.
  const MAILLE = .30, PAS = .82, EPS = .006;
  const U32 = 1 / 4294967296;
  function melange(v) {
    v = Math.imul(v ^ (v >>> 16), 0x7feb352d);
    v = Math.imul(v ^ (v >>> 15), 0x846ca68b);
    return (v ^ (v >>> 16)) >>> 0;
  }
  function lisse(x) {
    x = Math.max(0, Math.min(1, x));
    return x * x * (3 - 2 * x);
  }

  function normale(x, z, temps, pluie, sortie) {
    if (!sortie) throw new TypeError('Tampon de normale requis');
    let gx = 0, gz = 0;
    if (Number.isFinite(x) && Number.isFinite(z) && Number.isFinite(temps) &&
        Number.isFinite(pluie) && pluie > 0 && Math.abs(x) < 1e9 &&
        Math.abs(z) < 1e9 && Math.abs(temps) < 1e9) {
      const p = Math.min(1, pluie), force = Math.sqrt(p);
      const ix = Math.floor(x / MAILLE), iz = Math.floor(z / MAILLE);
      const it = Math.floor(temps / PAS);
      // Gouttes principales et fines par cellule et tranche, lieu et instant hachés.
      // Le support maximal reste inférieur à MAILLE ; vie < PAS. Les
      // Deux familles (36 candidats au plus) couvrent les bords sans couture.
      for (let j = iz - 1; j <= iz + 1; j++) {
        for (let i = ix - 1; i <= ix + 1; i++) {
          const base = Math.imul(i, 0x9e3779b1) ^ Math.imul(j, 0x85ebca77);
          for (let k = it - 1; k <= it; k++) for (let fine = 0; fine <= 1; fine++) {
            const h = melange(base ^ Math.imul(k, 0xc2b2ae3d) ^ (fine ? 0x7f4a7c15 : 0x437ab921));
            const age = temps - (k + melange(h ^ 0x6a09e667) * U32) * PAS;
            const vie = (fine ? .25 : .54) + (fine ? .25 : .27) * melange(h ^ 0xbb67ae85) * U32;
            if (age <= 0 || age >= vie) continue;
            const seuil = (fine ? .35 : 0) + (fine ? .65 : 1) * melange(h ^ 0x3c6ef372) * U32;
            const gain = force * lisse((p - seuil + .13) / .26);
            if (gain === 0) continue;
            const dx = x - (i + melange(h ^ 0xa54ff53a) * U32) * MAILLE;
            const dz = z - (j + melange(h ^ 0x510e527f) * U32) * MAILLE;
            if (dx * dx + dz * dz >= MAILLE * MAILLE) continue;
            const v = .115 + .105 * melange(h ^ 0x9b05688c) * U32;
            const largeur = (fine ? .013 : .020) + (fine ? .013 : .024) * melange(h ^ 0x1f83d9ab) * U32;
            const front = .006 + v * age;
            // Déformation anisotrope légère, variable par impact ; la faible
            // dissymétrie impaire évoque le film peu profond sur l'enrobé.
            const e = .94 + .12 * melange(h ^ 0x5be0cd19) * U32;
            const c = .10 * (melange(h ^ 0x243f6a88) * U32 - .5);
            const b = .13 * (melange(h ^ 0x13198a2e) * U32 - .5);
            const qx = e * dx + c * dz, qz = dz / e + b * dx;
            const rac = Math.sqrt(qx * qx + qz * qz + EPS * EPS);
            const skew = .20 * (melange(h ^ 0xa4093822) * U32 - .5);
            const den = rac + .03, r0 = rac - EPS;
            const facteur = 1 + skew * qx / den;
            const r = r0 * facteur;
            const u = (r - front) / largeur;
            if (u <= -1 || u >= 1) continue;
            // Paquet capillaire compact, dérivée analytique de la hauteur.
            // Enveloppe cubique : pente et courbure nulles aux limites.
            const w = 1 - u * u;
            const frequence = 4.8 + 4.0 * melange(h ^ 0x452821e6) * U32;
            const phase = frequence * u + .9 * u * u + 2.4 * seuil;
            const a = (fine ? .000065 : .00015) + (fine ? .00010 : .00020) * melange(h ^ 0x082efa98) * U32;
            const amorti = lisse(age / (fine ? .045 : .075)) * lisse((vie - age) / (fine ? .12 : .20)) *
              (1 - .58 * age / vie);
            const hauteur = a * gain * amorti;
            const dh = hauteur / largeur * w * w *
              ((frequence + 1.8 * u) * w * Math.cos(phase) - 6 * u * Math.sin(phase));
            // Chaîne de dérivation de r, régulière même au centre de la goutte.
            const commun = facteur - r0 * skew * qx / (den * den);
            const rx = commun * qx / rac + r0 * skew / den;
            const rz = commun * qz / rac;
            // Le front ne réfléchit pas uniformément : une portion s'éteint
            // plus vite, sans découper artificiellement les anneaux.
            const ax = .94 * (melange(h ^ 0x299f31d0) * U32 - .5);
            const az = .74 * (melange(h ^ 0x082efa99) * U32 - .5);
            const biais = ax * qx + az * qz;
            const modulation = 1 + biais / den;
            const profil = hauteur * w * w * w * Math.sin(phase);
            const mx = ax / den - biais * qx / (rac * den * den);
            const mz = az / den - biais * qz / (rac * den * den);
            const px = dh * modulation * rx + profil * mx;
            const pz = dh * modulation * rz + profil * mz;
            gx += px * e + pz * b;
            gz += px * c + pz / e;
          }
        }
      }
    }
    // Compression douce de la pente cumulée : pas de facettes ni de scintillement
    // agressif lors d'un croisement de fronts ; inclinaison maximale ~6,3°.
    const limite = .11;
    const s = 1 / Math.sqrt(1 + (gx * gx + gz * gz) / (limite * limite));
    gx *= s; gz *= s;
    const inv = 1 / Math.sqrt(1 + gx * gx + gz * gz);
    sortie[0] = gx === 0 ? 0 : -gx * inv;
    sortie[1] = inv;
    sortie[2] = gz === 0 ? 0 : -gz * inv;
    return sortie;
  }

  B.poste['rides-flaque-b'] = { normale };
})(globalThis.BITUME = globalThis.BITUME || {});
