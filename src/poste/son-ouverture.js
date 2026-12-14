(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const { min, max, abs, pow, tan, sqrt, exp, sin, round, imul } = Math;
  const DUREE = .52;
  const BALAYAGE = .40;
  const borne = (x, a, b) => min(b, max(a, x));
  const fini = (x, defaut) => typeof x === 'number' && Number.isFinite(x) ? x : defaut;
  function cle(x, defaut) {
    if (typeof x === 'number' && Number.isFinite(x)) return x >>> 0;
    if (typeof x !== 'string') return defaut;
    let h = 2166136261;
    for (let i = 0; i < x.length; i++) h = imul(h ^ x.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = imul(s ^ (s >>> 15), 1 | s);
      t ^= t + imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
    };
  }
  const doux = x => { x = borne(x, 0, 1); return x * x * (3 - 2 * x); };
  B.poste['son-ouverture'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = round(borne(fini(o.taux, 48000), 8000, 192000));
      const force = borne(fini(o.force, 1), 0, 1);
      const n = round(taux * DUREE), gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      const variante = cle(o.variante, 0);
      const hasard = alea(cle(o.graine, 46) ^ imul(variante, 0x9e3779b1));
      const plafond = min(4000, .43 * taux);
      const q = 2.15 + .15 * hasard();
      const partiels = [2360, 3180, 4160].map((f, j) => ({
        pas: TAU * min(f * (1 + .012 * hasard()), .44 * taux) / taux,
        phase: TAU * hasard(), pan: (j - 1) * .34,
        gain: [.48, .30, .17][j]
      }));
      let l1 = 0, l2 = 0, r1 = 0, r2 = 0;
      let a1 = 0, a2 = 0, a3 = 0, compensation = 1;
      let sommeL = 0, sommeR = 0, poids = 0;
      for (let i = 0; i < n; i++) {
        const t = i / taux;
        // Filtre passe-bande à état variable, stable même à faible taux.
        // Coefficients recalculés toutes les 8 valeurs, balayage logarithmique.
        if (!(i & 7)) {
          const f = 200 * pow(plafond / 200, min(1, t / BALAYAGE));
          const g = tan(Math.PI * f / taux);
          a1 = 1 / (1 + g * (g + 1 / q)); a2 = g * a1; a3 = g * a2;
          compensation = sqrt(taux / (f * 8));
        }
        const largeur = .18 + .24 * doux(t / BALAYAGE);
        const commun = .92 * hasard(), xL = commun + largeur * hasard(), xR = commun + largeur * hasard();
        const dl = xL - l2, vl = a1 * l1 + a2 * dl, wl = l2 + a2 * l1 + a3 * dl;
        const dr = xR - r2, vr = a1 * r1 + a2 * dr, wr = r2 + a2 * r1 + a3 * dr;
        l1 = 2 * vl - l1; l2 = 2 * wl - l2;
        r1 = 2 * vr - r1; r2 = 2 * wr - r2;
        const enveloppe = doux(t / .045) * (.36 + .64 * doux(t / BALAYAGE)) * (1 - doux((t - .38) / .06));
        let l = vl * compensation * enveloppe, r = vr * compensation * enveloppe;
        // Résonance de verre, sans impulsion dure à la jonction du souffle.
        if (t >= .33) {
          const queue = .39 * doux((t - .33) / .07) * exp(-max(0, t - .40) / .05) * (1 - doux((t - .46) / .06));
          for (const p of partiels) {
            const v = p.gain * queue * sin(p.phase + p.pas * i);
            l += v * (1 - p.pan); r += v * (1 + p.pan);
          }
        }
        // Fenêtre de correction continue, nulle aux deux extrémités.
        const u = i / (n - 1), w = 16 * u * u * (1 - u) * (1 - u);
        if (i === 0 || i === n - 1) l = r = 0;
        gauche[i] = l; droite[i] = r;
        sommeL += gauche[i]; sommeR += droite[i]; poids += w;
      }
      const dcL = sommeL / poids, dcR = sommeR / poids;
      let crete = 0;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), w = 16 * u * u * (1 - u) * (1 - u);
        gauche[i] -= dcL * w; droite[i] -= dcR * w;
        crete = max(crete, abs(gauche[i]), abs(droite[i]));
      }
      const gain = .60 * force / max(crete, 1e-12);
      for (let i = 0; i < n; i++) { gauche[i] *= gain; droite[i] *= gain; }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
