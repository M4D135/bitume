(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, { sin, min, max } = Math;
  const lisse = x => x * x * (3 - 2 * x);
  function code(v, repli) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    if (typeof v !== 'string') return repli;
    let h = 2166136261;
    for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  // Signal ponctuel : bips à t=0,1,2,3,4 s ; départ à t=5 s.
  // taux : 8–192 kHz (48 kHz par défaut), force : gain [0,1].
  // La graine et la variante colorent le timbre, sans modifier les repères.
  B.poste['son-countdown-go'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) && o.taux >= 8000 && o.taux <= 192000 ? Math.round(o.taux) : 48000;
      const force = Number.isFinite(o.force) ? min(1, max(0, o.force)) : 1;
      const gauche = new Float32Array(taux * 7), droite = new Float32Array(taux * 7);
      if (!force) return { gauche, droite };
      let etat = (code(o.graine, 46) ^ Math.imul(code(o.variante, 0), 0x9e3779b1)) >>> 0;
      function tirage() {
        etat = (etat + 0x6d2b79f5) >>> 0;
        let t = Math.imul(etat ^ (etat >>> 15), 1 | etat);
        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      }
      const pan = .06 * (tirage() - .5), timbre = .05 + .04 * tirage();
      const phaseBip = TAU * tirage();
      const fMax = min(4000, taux * .48);
      for (let k = 0; k < 6; k++) {
        const go = k === 5, n = Math.round(taux * (go ? 2 : .12)), debut = k * taux;
        const attaque = taux * (go ? .012 : .006), relache = taux * (go ? .045 : .016);
        const phase = go ? TAU * tirage() : phaseBip;
        const enveloppe = i => lisse(min(1, i / attaque, (n - 1 - i) / relache));
        let sommeG = 0, sommeD = 0, poids = 0;
        for (let i = 0; i < n; i++) {
          const t = i / taux, u = i / (n - 1);
          const f = go ? 1000 + (fMax - 1000) * t / 2 : 1000;
          const p = TAU * t * (1000 + (go ? (fMax - 1000) * t / 4 : 0));
          const env = enveloppe(i);
          const amp = force * env * (go ? .57 + .25 * lisse(u) : .34 + .045 * k);
          // Le partiel s’efface avant les aigus stridents et avant Nyquist.
          const h = timbre * lisse(max(0, min(1, (3300 - f) / 1400, (taux * .47 - 2 * f) / (taux * .06))));
          const fond = (1 - h) * sin(p), part = h * sin(2 * p + phase);
          // Départ bien centré ; le balayage se recentre progressivement.
          const balance = go ? pan * (1 - u) : pan;
          gauche[debut + i] = amp * (1 - balance) * (fond + part);
          droite[debut + i] = amp * (1 + balance) * (fond + h * sin(2 * p + phase + .18));
          sommeG += gauche[debut + i]; sommeD += droite[debut + i]; poids += env;
        }
        // Annulation du continu, événement par événement, sans relever les silences.
        const dcG = sommeG / poids, dcD = sommeD / poids;
        for (let i = 0; i < n; i++) {
          const env = enveloppe(i);
          gauche[debut + i] -= dcG * env;
          droite[debut + i] -= dcD * env;
        }
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
