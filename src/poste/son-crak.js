(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Rupture locale de fibres : attaque large bande, microfissures rapprochées,
  // puis modes amortis d'une peau composite creuse. Aucun échantillon externe.
  const TAU = 2 * Math.PI;
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  function entier(x, repli) {
    if (typeof x === 'number' && Number.isFinite(x)) return x >>> 0;
    if (typeof x === 'string') {
      let h = 2166136261;
      for (let i = 0; i < x.length; i++) h = Math.imul(h ^ x.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return repli;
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

  B.poste['son-crak'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? borne(Math.round(o.taux), 8000, 192000) : 48000;
      const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : .7;
      const n = Math.round(taux * .050), total = Math.round(taux * .150);
      const gauche = new Float32Array(total), droite = new Float32Array(total);
      if (force === 0) return { gauche, droite };
      const r = alea(entier(o.graine, 46) ^ Math.imul(entier(o.variante, 0), 0x9e3779b1));
      const bruit = alea(entier(o.graine, 46) ^ Math.imul(entier(o.variante, 0), 0x85ebca6b) ^ 0x72a9e31b);
      const lateral = alea(entier(o.graine, 46) ^ Math.imul(entier(o.variante, 0), 0xc2b2ae35) ^ 0x3f31c1a7);
      const exp = Math.exp, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max;
      const largeur = .19 + .05 * r(), tonalite = 1 + .13 * r() + .07 * force;
      // Quatre éclats non périodiques ; le dernier reste nettement plus faible.
      const temps = [0, Math.round(taux * (.0028 + .0007 * r())),
        Math.round(taux * (.0062 + .0013 * r())), Math.round(taux * (.0091 + .0013 * r()))];
      const gains = [1, (.24 + .07 * r()) * (.65 + .35 * force),
        (.13 + .045 * r()) * (.50 + .50 * force), .065 + .025 * r()];
      const decay = exp(-1 / (taux * (.00075 + .00015 * force)));
      const decayA = exp(-1 / (taux * .00012));
      const aLP = 1 - exp(-TAU * Math.min(6500, taux * .40) / taux);
      const compensation = Math.sqrt(.401 * (2 - aLP) / aLP);
      const aHP = 1 - exp(-TAU * 820 / taux);
      const aCorps = 1 - exp(-TAU * Math.min(2400, taux * .27) / taux);
      // Oscillateurs amortis, inharmoniques : le stratifié ne sonne pas comme une cloche.
      const freqs = [390, 670, 1130, 1840], amplitudes = [.19, -.22, .17, -.10];
      const durees = [.0078, .0090, .0048, .0033];
      const coef = [], coef2 = [], excitation = [], ancien = [0, 0, 0, 0], courant = [];
      for (let m = 0; m < 4; m++) {
        const f = Math.min(taux * .42, freqs[m] * tonalite * (1 + .035 * r()));
        const p = exp(-1 / (taux * durees[m] * (.85 + .15 * force)));
        const w = TAU * f / taux;
        coef[m] = 2 * p * cos(w); coef2[m] = -p * p;
        courant[m] = amplitudes[m] * sin(w);
        excitation[m] = .18 * courant[m];
      }
      let pos = 0, lent = 0, vif = 0, lp = 0, hp = 0, corps = 0, lat = 0;
      let sommeG = 0, sommeD = 0, poids = 0;
      const correction = new Float32Array(n);
      const debut = Math.max(1, Math.round(taux * .00012));
      const fondu = Math.max(2, Math.round(taux * .008));
      for (let i = 0; i < n; i++) {
        let impulsion = 0;
        if (pos < temps.length && i === temps[pos]) {
          impulsion = gains[pos++]; lent += impulsion; vif += impulsion;
        }
        const enveloppe = lent - vif;
        lent *= decay; vif *= decayA;
        const blanc = bruit();
        lp += aLP * (blanc - lp); hp += aHP * (lp - hp);
        corps += aCorps * (blanc - corps);
        lat += aLP * (lateral() - lat);
        let modes = 0;
        for (let m = 0; m < 4; m++) {
          if (impulsion && i !== 0) courant[m] += impulsion * excitation[m];
          modes += courant[m];
          const suivant = coef[m] * courant[m] + coef2[m] * ancien[m];
          ancien[m] = courant[m]; courant[m] = suivant;
        }
        const snap = compensation * enveloppe * (1.62 * (lp - hp) + .21 * corps);
        const dif = largeur * compensation * enveloppe * (lat - .35 * corps) + .032 * modes;
        const uGate = i < debut ? i / debut : i >= n - 1 - fondu ? (n - 1 - i) / fondu : 1;
        const gate = uGate * uGate * (3 - 2 * uGate);
        const g = (snap + modes + dif) * gate;
        const d = (snap + modes - dif) * gate;
        gauche[i] = g; droite[i] = d;
        sommeG += gauche[i]; sommeD += droite[i];
        // Correction de moyenne douce, limitée à l'événement (silence intact).
        const u = i / (n - 1), w = 16 * u * u * (1 - u) * (1 - u);
        correction[i] = w; poids += correction[i];
      }
      let crete = 0;
      for (let i = 0; i < n; i++) {
        gauche[i] -= sommeG * correction[i] / poids;
        droite[i] -= sommeD * correction[i] / poids;
        crete = max(crete, abs(gauche[i]), abs(droite[i]));
      }
      const gain = crete > 0 ? .82 * Math.pow(force, .85) / crete : 0;
      for (let i = 0; i < n; i++) { gauche[i] *= gain; droite[i] *= gain; }
      gauche[0] = droite[0] = gauche[n - 1] = droite[n - 1] = 0;
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
