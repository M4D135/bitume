(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const DUREE = 30;
  const TAU = 2 * Math.PI;
  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 49;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
    };
  }
  function pgcd(a, b) {
    while (b) { const r = a % b; a = b; b = r; }
    return a;
  }
  // Bruit de contrôle circulaire : le dernier nœud rejoint le premier,
  // avec pente nulle aux nœuds. Pas de remise à zéro de filtre à la couture.
  function texture(n, r, differentiel) {
    const a = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) a[i] = r();
    if (differentiel) {
      let precedent = a[n - 1];
      for (let i = 0; i < n; i++) {
        const courant = a[i];
        a[i] = (courant - precedent) * .5;
        precedent = courant;
      }
    }
    a[n] = a[0];
    return a;
  }
  function lire(a, p) {
    const i = p | 0, t = p - i, u = t * t * (3 - 2 * t);
    return a[i] + (a[i + 1] - a[i]) * u;
  }

  B.poste['son-ambiant-ui'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? Math.min(192000, Math.max(8000, Math.round(o.taux))) : 48000;
      const force = Number.isFinite(o.force) ? Math.min(1, Math.max(0, o.force)) : 1;
      const n = taux * DUREE, gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      const r = alea(graineEntiere(o.graine) ^ Math.imul(graineEntiere(o.variante), 0x9e3779b1));
      const periode = taux / pgcd(taux, 60), porteuse = new Float64Array(periode);
      for (let i = 0; i < periode; i++) {
        const p = TAU * 60 * i / taux;
        porteuse[i] = Math.sin(p) + .018 * Math.sin(2 * p);
      }
      const respiration = texture(18, r);
      const grains = texture(7200, r, true);
      const cote = texture(4800, r, true);
      let sommeG = 0, sommeD = 0, phase = 0;
      for (let i = 0; i < n; i++) {
        const lent = lire(respiration, i * 18 / n);
        const fond = .0045 * porteuse[phase] * (1 + .045 * lent);
        const grain = .00085 * lire(grains, i * 7200 / n) * (1 + .45 * lent);
        const largeur = .00038 * lire(cote, i * 4800 / n);
        gauche[i] = force * (fond + grain + largeur);
        droite[i] = force * (fond + grain - largeur);
        sommeG += gauche[i]; sommeD += droite[i];
        if (++phase === periode) phase = 0;
      }
      // Retire exactement le biais moyen de la texture, sans fondu ni coupure.
      const dcG = sommeG / n, dcD = sommeD / n;
      for (let i = 0; i < n; i++) {
        gauche[i] -= dcG;
        droite[i] -= dcD;
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
