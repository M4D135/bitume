(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = 2 * Math.PI;
  const borner = (x, min, max) => Math.max(min, Math.min(max, x));
  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  B.poste['son-cliquette'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? Math.round(borner(o.taux, 8000, 192000)) : 48000;
      const force = Number.isFinite(o.force) ? borner(o.force, 0, 1) : .75;
      const ferme = o.variante === 1 || o.variante === 'fermeture' || o.variante === 'fermer';
      const r = alea(graineEntiere(o.graine));
      const n = Math.round(.030 * taux);
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };

      // Impact du bec sur sa gâche : quatre modes métalliques inharmoniques,
      // une micro-impulsion de contact et deux réflexions sur la tôle proche.
      const m = Math.round(.0115 * taux), choc = new Float64Array(m);
      const k = Math.round(.006 * taux);
      const fenetreDC = i => i < k ? Math.sin(Math.PI * i / k) ** 2 : 0;
      const modes = [
        [ferme ? 1530 : 1870, .42, .00165],
        [ferme ? 3280 : 3890, .38, .00135],
        [5680, .26, .00095], [8250, .16, .00055]
      ];
      const accord = (.94 + .12 * r()) * (.97 + .06 * force);
      for (const mode of modes) {
        mode[0] *= accord * (.97 + .06 * r());
        mode.push(TAU * r());
      }
      let bas = 0, somme = 0, poids = 0;
      const lissage = 1 - Math.exp(-TAU * 1300 / taux);
      for (let i = 1; i < m - 1; i++) {
        const t = i / taux;
        let v = 0;
        for (const [f, a, tau, phase] of modes) {
          if (f < .46 * taux) v += a * Math.sin(TAU * f * t + phase) * Math.exp(-t / tau);
        }
        const bruit = 2 * r() - 1;
        bas += lissage * (bruit - bas);
        v += .56 * (bruit - bas) * Math.exp(-t / .00055);
        const attaque = 1 - Math.exp(-t / .00012);
        const fin = Math.min(1, (m - 1 - i) / (.0015 * taux));
        choc[i] = v * attaque * fin * fin;
        somme += choc[i];
        poids += fenetreDC(i);
      }
      // Retire la composante continue sans toucher aux bords silencieux.
      for (let i = 1; i < k; i++) choc[i] -= somme / poids * fenetreDC(i);
      const d1 = Math.round(.0068 * taux), d2 = Math.round(.0140 * taux);
      const retard = Math.max(1, Math.round(.00009 * taux));
      const lire = i => i >= 0 && i < m ? choc[i] : 0;
      const pan = .025 * (2 * r() - 1);
      let pic = 0;
      for (let i = 0; i < n; i++) {
        const a = lire(i);
        // Réflexions plus sourdes : trajet indirect et perte des aigus.
        const b = .76 * lire(i - d1) + .24 * lire(i - d1 - retard);
        const c = .58 * lire(i - d2) + .42 * lire(i - d2 - retard);
        gauche[i] = a * (1 + pan) + b * .19 + c * .072;
        droite[i] = a * (1 - pan) + b * .15 + c * .09;
        pic = Math.max(pic, Math.abs(gauche[i]), Math.abs(droite[i]));
      }
      const gain = pic > 0 ? (ferme ? .78 : .72) * force / pic : 0;
      for (let i = 0; i < n; i++) {
        gauche[i] *= gain;
        droite[i] *= gain;
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
