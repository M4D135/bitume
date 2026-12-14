(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const DUREE = .120;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let s = 2166136261;
      for (let i = 0; i < graine.length; i++) s = Math.imul(s ^ graine.charCodeAt(i), 16777619);
      return s >>> 0;
    }
    return 46;
  }
  function bruit(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
    };
  }
  const lisse = x => x * x * (3 - 2 * x);
  function enveloppe(u) {
    return lisse(Math.min(1, u / .18)) * lisse(Math.min(1, (1 - u) / .44));
  }

  // Passe-bande à intégrateurs trapézoïdaux : stable pendant le balayage,
  // même lorsque le taux est faible. Aucun historique entre deux appels.
  function filtre() {
    let i1 = 0, i2 = 0;
    return (x, a, b, c) => {
      const v3 = x - i2, v1 = a * i1 + b * v3, v2 = i2 + b * i1 + c * v3;
      i1 = 2 * v1 - i1;
      i2 = 2 * v2 - i2;
      return v1;
    };
  }

  B.poste['son-page'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? Math.round(clamp(o.taux, 8000, 192000)) : 48000;
      const force = Number.isFinite(o.force) ? clamp(o.force, 0, 1) : 1;
      const n = Math.round(taux * DUREE);
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      if (force === 0) return { gauche, droite };
      const inverse = o.variante === 1 || o.variante === 'retour' ? -1 : 1;
      const seed = graineEntiere(o.graine);
      const blanc = bruit(seed), lateral = bruit(seed ^ 0x85ebca6b);
      const m1 = filtre(), m2 = filtre(), s1 = filtre(), s2 = filtre();
      let sommeG = 0, sommeD = 0, sommeEnv = 0;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), f = 500 + 1500 * u;
        const g = Math.tan(Math.PI * f / taux), k = .82;
        const a = 1 / (1 + g * (g + k)), b = g * a, c = g * b;
        const m = m2(m1(blanc(), a, b, c), a, b, c);
        const s = inverse * s2(s1(lateral(), a, b, c), a, b, c);
        const env = enveloppe(u);
        const gain = env * (.80 + .80 * u * (1 - u)) * Math.sqrt(1000 / f);
        const pan = inverse * .22 * (2 * lisse(u) - 1);
        gauche[i] = gain * ((1 - pan) * m + .08 * s);
        droite[i] = gain * ((1 + pan) * m - .08 * s);
        sommeG += gauche[i]; sommeD += droite[i]; sommeEnv += env;
      }
      // Retire la moyenne avec la même enveloppe pour conserver les bords nuls.
      const dcG = sommeG / sommeEnv, dcD = sommeD / sommeEnv;
      let pic = 0;
      for (let i = 0; i < n; i++) {
        const env = enveloppe(i / (n - 1));
        gauche[i] -= dcG * env; droite[i] -= dcD * env;
        pic = Math.max(pic, Math.abs(gauche[i]), Math.abs(droite[i]));
      }
      const gain = pic > 0 ? .55 * force / pic : 0;
      for (let i = 0; i < n; i++) {
        gauche[i] *= gain; droite[i] *= gain;
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
