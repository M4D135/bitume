(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, TAILLE = 2048, MASQUE = TAILLE - 1;
  const sin = Math.sin, cos = Math.cos, exp = Math.exp, floor = Math.floor, maxAbs = Math.max, abs = Math.abs;
  function entier(v, defaut) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    if (typeof v === 'string') {
      let h = 2166136261;
      for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return defaut;
  }
  function alea(graine) {
    let x = graine || 0x6d2b79f5;
    return function () {
      x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
      return (x >>> 0) / 2147483648 - 1;
    };
  }
  // Deux collecteurs, trois explosions par banc sur 720 degrés. Une impulsion
  // à montée finie et une détente exponentielle alimentent les résonances.
  // Synthèse additive limitée en fréquence avant l'interpolation de la table.
  function banc(taux, cote, r) {
    const table = new Float64Array(TAILLE), gains = [], phases = [];
    for (let j = 0; j < 3; j++) {
      gains.push(1 + .11 * r());
      phases.push((j * 2 + cote) / 6 + .0021 * r());
    }
    const retard = .00028 + .00008 * r();
    const aigu = 1460 + 120 * r(), grave = 490 + 45 * r();
    const max = Math.min(256, Math.floor(taux * .40 / (250 / 3)));
    for (let k = 1; k <= max; k++) {
      const f = k * 250 / 3, w = TAU * f;
      let re = 0, im = 0;
      for (let j = 0; j < 3; j++) {
        const a = -TAU * k * phases[j];
        re += gains[j] * cos(a); im += gains[j] * sin(a);
      }
      // Montée de pression, détente et réflexion du collecteur ; deux modes
      // de tuyau larges, pas un empilement de notes indépendantes.
      const u = w * .000095, v = w * .00048;
      const den = (1 + u*u) * (1 + v*v);
      const hr = (1 - u*v) / den, hi = -(u + v) / den;
      const pr = 1 + .36 * cos(w * retard), pi = -.36 * sin(w * retard);
      const a = hr * pr - hi * pi, b = hr * pi + hi * pr;
      const bas = (f - grave) / 280, haut = (f - aigu) / 420;
      const mode = .48 + .85 / (1 + bas*bas) + 1.15 / (1 + haut*haut);
      const c = (re*a - im*b) * mode / 3, d = (re*b + im*a) * mode / 3;
      const angle = TAU * k / TAILLE, ca = cos(angle), sa = sin(angle);
      let x = 1, y = 0;
      for (let i = 0; i < TAILLE; i++) {
        table[i] += c*x - d*y;
        const nx = x*ca - y*sa; y = x*sa + y*ca; x = nx;
      }
    }
    return table;
  }
  function lire(table, phase) {
    const p = phase * TAILLE, i = floor(p), f = p-i;
    const a = table[i & MASQUE];
    return a + f * (table[(i + 1) & MASQUE] - a);
  }
  function alpha(f, taux) { return 1 - exp(-TAU * Math.min(f, taux*.42) / taux); }
  B.poste['moteur-charge-a'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? Math.max(8000, Math.min(192000, Math.round(o.taux))) : 48000;
      const force = Number.isFinite(o.force) ? Math.max(0, Math.min(1, o.force)) : 1;
      const n = taux * 3, gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      const seed = entier(o.graine, 348), varSeed = entier(o.variante, 0);
      const r = alea((seed ^ Math.imul(varSeed, 0x9e3779b1)) >>> 0);
      const a = banc(taux, 0, r), b = banc(taux, 1, r);
      const p1 = TAU*r(), p2 = TAU*r(), p3 = TAU*r();
      const sifflet = Math.round(3 * Math.min(3620 + 160*r(), taux*.34));
      const pale = Math.round(3 * Math.min(5710 + 190*r(), taux*.44));
      for (let i = 0; i < n; i++) { gauche[i] = r(); droite[i] = r(); }
      // Préroulage circulaire : les filtres démarrent sur la fin du même bruit,
      // et non sur du silence. Aucun fondu ou trou de puissance au raccord.
      const lent = alpha(31, taux), bas = alpha(420, taux), milieu = alpha(1800, taux);
      const haut = alpha(8200, taux), entree = alpha(2700, taux);
      let l0=0, l1=0, l2=0, l3=0, l4=0, r0=0, r1=0, r2=0, r3=0, r4=0, e=0;
      let sommeG=0, sommeD=0;
      const pre = Math.min(n, Math.ceil(taux*.20));
      for (let j = -pre; j < n; j++) {
        const i = j < 0 ? n+j : j, g = gauche[i], d = droite[i];
        l0 += lent*(g-l0); r0 += lent*(d-r0);
        l1 += bas*(g-l1); r1 += bas*(d-r1);
        l2 += milieu*(g-l2); r2 += milieu*(d-r2);
        l3 += haut*(g-l3); r3 += haut*(d-r3);
        l4 += haut*(l3-l4); r4 += haut*(r3-r4);
        e += entree*((g+d)*.5-e);
        if (j < 0) continue;
        const t = TAU*i/n;
        // 250 cycles moteur et 1500 allumages en trois secondes. La faible
        // dérive de phase est périodique : aucune discontinuité de vitesse.
        const phase = 250*i/n + .070*sin(11*t+p1) + .027*sin(23*t+p2);
        const charge = 1 + .055*sin(7*t+p3) + .025*sin(29*t+p1) + .23*(l0+r0);
        const aa = lire(a,phase), bb = lire(b,phase), ad = lire(a,phase-.009), bd = lire(b,phase-.009);
        const mecanique = .092*sin(TAU*2*phase+p2) + .037*sin(TAU*4*phase+p3);
        const aspiration = .22*(e-(l1+r1)*.5) + .10*(l1+r1);
        const souffleG = .60*(l4-l2) + .22*(l2-l1);
        const souffleD = .60*(r4-r2) + .22*(r2-r1);
        const modulation = 1 + .24*sin(13*t+p3) + .10*sin(31*t+p1);
        const v = sifflet*t + 1.7*sin(17*t+p2) + .7*sin(43*t+p1);
        const turbine = .063*sin(v) + .019*sin(pale*t + 1.1*sin(19*t+p3));
        const boost = (.22+.78*force)*modulation;
        const commun = mecanique + aspiration;
        gauche[i] = charge*(.66*aa+.60*bd)+commun+boost*(.72*souffleG+.28*souffleD+turbine);
        droite[i] = charge*(.66*bb+.60*ad)+commun+boost*(.72*souffleD+.28*souffleG+.88*turbine);
        sommeG += gauche[i]; sommeD += droite[i];
      }
      const mg = sommeG/n, md = sommeD/n;
      let pic = 0;
      for (let i = 0; i < n; i++) pic = maxAbs(pic, abs(gauche[i]-mg), abs(droite[i]-md));
      // Une seule normalisation commune conserve les écarts stéréo et la
      // dynamique interne. Suppression de la moyenne avant cette mise à niveau.
      const gain = .86 * force / Math.max(pic, 1e-12);
      for (let i = 0; i < n; i++) { gauche[i] = (gauche[i]-mg)*gain; droite[i] = (droite[i]-md)*gain; }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
