(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // x,z en mètres monde, t en secondes, direction en radians de +x vers +z.
  // Vent et pluie normalisés [0,1]. Hauteur en m, pente sans unité.
  const TAU = 2 * Math.PI, CELL = .44, PORTEE = .36;
  const K = [32, 54, 83, 137], ANGLE = [0, .38, -.53, -.21];
  const CU = ANGLE.map(Math.cos), CV = ANGLE.map(Math.sin);
  const AMP = [.00088, .00049, .00026, .00016], PHASE = [0, 1.7, 4.1, 2.8];
  const clamp = v => Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
  const fini = v => Number.isFinite(v) ? v : 0;
  function hash(x, z, n) {
    let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(z, 0x85ebca77) ^ Math.imul(n, 0xc2b2ae3d);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return (h ^ (h >>> 16)) >>> 0;
  }
  // Un seul parcours pour h et son gradient. mode 0/1/2 = scalaire,
  // mode 3 = sortie réutilisable ; aucune allocation dans le calcul.
  function calcul(x, z, t, o, mode, sortie) {
    let h = 0, dx = 0, dz = 0;
    if (Number.isFinite(x) && Number.isFinite(z) && Number.isFinite(t) &&
        Math.abs(x) < 1e12 && Math.abs(z) < 1e12 && Math.abs(t) < 1e12) {
      const vent = clamp(o && o.vent), pluie = clamp(o && o.pluie);
      const grad = mode !== 0;
      if (vent > 0) {
        const a = fini(o.direction) % TAU, ux = Math.cos(a), uz = Math.sin(a);
        const u = ux * x + uz * z, v = -uz * x + ux * z;
        // Deux fronts obliques advectés ; modulation lente, sans tuilage.
        const p = 2.4 * (u - (.45 + .85 * vent) * t) + .71 * v;
        const q = 1.17 * (u - (.32 + .65 * vent) * t) - 1.48 * v + 1.9;
        const g = .64 + .24 * Math.sin(p) + .12 * Math.sin(q);
        let s = 0, su = 0, sv = 0;
        for (let i = 0; i < K.length; i++) {
          const cu = CU[i], cv = CV[i], k = K[i];
          const phase = k * (cu * u + cv * v - (.19 + .18 * vent + .025 * i) * t) + PHASE[i];
          s += AMP[i] * Math.sin(phase);
          if (grad) {
            const d = AMP[i] * k * Math.cos(phase);
            su += d * cu; sv += d * cv;
          }
        }
        const force = vent * (.30 + .70 * vent);
        h += force * g * s;
        if (grad) {
          const gp = .24 * Math.cos(p), gq = .12 * Math.cos(q);
          const du = force * (g * su + s * (2.4 * gp + 1.17 * gq));
          const dv = force * (g * sv + s * (.71 * gp - 1.48 * gq));
          dx += ux * du - uz * dv; dz += uz * du + ux * dv;
        }
      }
      if (pluie > 0) {
        const ix = Math.floor(x / CELL), iz = Math.floor(z / CELL);
        // Les centres sont confinés au milieu de leur cellule. La portée
        // est inférieure à CELL : neuf cellules suffisent partout.
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
          const cx = ix + i, cz = iz + j, id = hash(cx, cz, 0);
          const seuil = (id >>> 24) / 255 * .78;
          if (pluie <= seuil) continue;
          const force = (pluie - seuil) / (1 - seuil);
          const cycle = t / (1.13 + .43 * ((id >>> 8) & 255) / 255) + (id & 255) / 256;
          const n = Math.floor(cycle), age = cycle - n;
          const tirage = hash(cx, cz, n ^ 0x6a09e667);
          const ex = x - (cx + .5 + .44 * ((tirage & 65535) / 65535 - .5)) * CELL;
          const ez = z - (cz + .5 + .44 * ((tirage >>> 16) / 65535 - .5)) * CELL;
          const r2 = ex * ex + ez * ez;
          if (r2 >= PORTEE * PORTEE) continue;
          // Rayon régularisé au centre : dérivée exacte, pas de singularité.
          const rho = Math.sqrt(r2 + .000009), r = rho - .003;
          const w = .046 + .014 * ((id >>> 16) & 255) / 255;
          const rayon = (.19 + .085 * ((id >>> 16) & 255) / 255) * age;
          const a = (r - rayon) / w;
          if (Math.abs(a) >= 1) continue;
          const b = 1 - a * a, e = age * (1 - age);
          // Enveloppes C1 aux limites spatiales et au changement de goutte.
          const amp = .00078 * force * 16 * e * e * (1 - .70 * age);
          const theta = 2.1 * Math.PI * a, c = Math.cos(theta);
          h += amp * b * b * c;
          if (grad) {
            const d = amp * (-4 * a * b * c - 2.1 * Math.PI * b * b * Math.sin(theta)) / (w * rho);
            dx += d * ex; dz += d * ez;
          }
        }
      }
    }
    if (mode === 0) return h;
    if (mode === 1) return dx;
    if (mode === 2) return dz;
    sortie.hauteur = h; sortie.dx = dx; sortie.dz = dz;
    return sortie;
  }
  function hauteur(x, z, t, options) { return calcul(x, z, t, options, 0); }
  function penteX(x, z, t, options) { return calcul(x, z, t, options, 1); }
  function penteZ(x, z, t, options) { return calcul(x, z, t, options, 2); }
  // Appel direct : passer un objet sortie pour éviter toute allocation.
  // Sans sortie, le résultat indépendant est pratique pour les outils hors boucle.
  function pente(x, z, t, options, sortie) {
    return calcul(x, z, t, options, 3, sortie || { hauteur: 0, dx: 0, dz: 0 });
  }
  B.poste['flaque-vent'] = {
    hauteur, pente, penteX, penteZ, evaluer: pente,
    creer(options) {
      const defaut = { vent: clamp(options && options.vent), pluie: clamp(options && options.pluie), direction: fini(options && options.direction) };
      const sortie = { hauteur: 0, dx: 0, dz: 0 };
      // Une instance par consommateur. Les options peuvent être remplacées
      // à chaque échantillon ; la sortie reste identique (lire avant l'appel suivant).
      const evaluer = (x, z, t, o = defaut, s = sortie) => calcul(x, z, t, o, 3, s);
      return { hauteur: (x, z, t, o = defaut) => hauteur(x, z, t, o),
        pente: evaluer, evaluer,
        penteX: (x, z, t, o = defaut) => penteX(x, z, t, o),
        penteZ: (x, z, t, o = defaut) => penteZ(x, z, t, o) };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
