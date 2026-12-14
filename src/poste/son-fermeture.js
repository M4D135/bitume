(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const { PI, max, min, round, imul, log, exp, tan, sqrt, sin, abs } = Math;
  const fini = Number.isFinite;
  const TAU = 2 * PI;
  const DUREE = .350;
  const clamp = (x, a, b) => max(a, min(b, x));
  const doux = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

  function graineEntiere(graine) {
    if (typeof graine === 'number' && fini(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let n = 2166136261;
      for (let i = 0; i < graine.length; i++) n = imul(n ^ graine.charCodeAt(i), 16777619);
      return n >>> 0;
    }
    return 46;
  }

  function alea(graine) {
    let s = graine >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = imul(s ^ (s >>> 15), 1 | s);
      t ^= t + imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
    };
  }

  // Deux filtres passe-bande SVF (intégrateurs trapézoïdaux) partagent
  // le balayage ; le canal latéral apporte de l'air sans annulation en mono.
  B.poste['son-fermeture'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = fini(o.taux) ? clamp(round(o.taux), 8000, 192000) : 48000;
      const force = fini(o.force) ? clamp(o.force, 0, 1) : 1;
      const n = round(taux * DUREE);
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      if (force === 0) return { gauche, droite };
      const graine = graineEntiere(o.graine);
      const variante = typeof o.variante === 'string' || fini(o.variante) ? graineEntiere(o.variante) : 0;
      const bruit = alea(graine ^ imul(variante, 0x9e3779b1));
      const largeur = .16;
      const k = .58 + .08 * (variante % 5) / 4;
      const haut = min(4000, .42 * taux);
      const pente = log(200 / haut);
      let m1 = 0, m2 = 0, s1 = 0, s2 = 0, phase = 0;
      let totalG = 0, totalD = 0, sommePoids = 0, precedent = 0;
      for (let i = 0; i < n; i++) {
        const t = i / taux, reste = (n - 1 - i) / taux;
        const f = haut * exp(pente * min(1, t / .300));
        const g = tan(PI * f / taux);
        const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
        const excitation = bruit();
        const v3m = excitation - m2, v1m = a1 * m1 + a2 * v3m, v2m = m2 + a2 * m1 + a3 * v3m;
        const v3s = bruit() - s2, v1s = a1 * s1 + a2 * v3s, v2s = s2 + a2 * s1 + a3 * v3s;
        m1 = 2 * v1m - m1; m2 = 2 * v2m - m2;
        s1 = 2 * v1s - s1; s2 = 2 * v2s - s2;
        phase += TAU * f / taux;
        if (phase >= TAU) phase -= TAU;
        const env = doux(t / .012) * (1 - .42 * doux(t / .300)) * doux((.330 - t) / .060);
        const compensation = min(2.1, sqrt(1000 / f));
        const milieu = env * (.52 * compensation * k * v1m + .090 * sin(phase));
        const cote = env * largeur * compensation * k * v1s;
        // Fermeture amortie : impulsion mécanique douce, jamais un échantillon sec.
        const u = t - .315;
        const clic = u > 0 ? doux(u / .0012) * doux(reste / .009) * (
          exp(-u / .0055) * (.080 * sin(TAU * 760 * u) + .028 * sin(TAU * 1430 * u)) +
          .025 * exp(-u / .0022) * (excitation - precedent)) : 0;
        precedent = excitation;
        const x = i / (n - 1), poids = 16 * x * x * (1 - x) * (1 - x);
        gauche[i] = milieu + cote + clic;
        droite[i] = milieu - cote + clic;
        totalG += gauche[i]; totalD += droite[i]; sommePoids += poids;
      }
      // Retrait du continu pondéré : conserve les extrémités exactement nulles.
      const dcG = totalG / sommePoids, dcD = totalD / sommePoids;
      let pic = 0;
      for (let i = 0; i < n; i++) {
        const x = i / (n - 1), poids = 16 * x * x * (1 - x) * (1 - x);
        gauche[i] -= dcG * poids; droite[i] -= dcD * poids;
        pic = max(pic, abs(gauche[i]), abs(droite[i]));
      }
      const gain = force * min(1, .78 / max(pic, 1e-12));
      for (let i = 0; i < n; i++) { gauche[i] *= gain; droite[i] *= gain; }
      gauche[0] = droite[0] = gauche[n - 1] = droite[n - 1] = 0;
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
