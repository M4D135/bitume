(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const sin = Math.sin, exp = Math.exp, cos = Math.cos;
  const abs = Math.abs, max = Math.max;
  const borne = (x, a, b) => Math.min(b, Math.max(a, x));
  function entier(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 349;
  }
  function hasard(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function lisse(x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    return x * x * (3 - 2 * x);
  }
  function mode(f, amortissement, taux) {
    const r = exp(-1 / (amortissement * taux));
    const w = TAU * Math.min(f, taux * .44) / taux;
    const a = 2 * r * cos(w), b = r * r;
    const gain = Math.sqrt(2 * (1 - b)) * sin(w);
    let y1 = 0, y2 = 0;
    return x => {
      const y = x + a * y1 - b * y2;
      y2 = y1; y1 = y;
      return y * gain;
    };
  }
  B.poste['passage-rapport-a'] = {
    // V6 quatre temps : trois combustions par tour. La phase du vilebrequin
    // reste continue pendant la coupure de couple, puis la boîte impose le rapport.
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? Math.round(borne(o.taux, 8000, 192000)) : 48000;
      const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : .85;
      const n = Math.round(.6 * taux), gauche = new Float32Array(n), droite = new Float32Array(n);
      const r = hasard(entier(o.graine) ^ Math.imul(entier(o.variante), 0x9e3779b1));
      const coupure = .091 + .012 * r(), crabot = coupure + .048 + .010 * r();
      const pet = crabot + .023 + .010 * r(), reprise = pet + .040 + .012 * r();
      const f0 = 465 + 30 * r(), rapport = .73 + .09 * r();
      const m1 = mode(1170 + 100 * r(), .009, taux), m2 = mode(2320 + 140 * r(), .004, taux);
      const m3 = mode(270 + 25 * r(), .020, taux), m4 = mode(670 + 70 * r(), .012, taux);
      const bruitVite = 1 - exp(-TAU * 2200 / taux), bruitLent = 1 - exp(-TAU * 165 / taux);
      const souffle = 1 - exp(-TAU * 520 / taux);
      let p = TAU * r(), pt = 0, bas = 0, haut = 0, air = 0, decor = 0;
      let sommeG = 0, sommeD = 0, sommeFen = 0;
      const k = .6 / n;
      for (let i = 0; i < n; i++) {
        const t = i * k;
        const changement = lisse((t - coupure) / (crabot - coupure + .017));
        const charge = 1 - .96 * lisse((t - coupure) / .012) + .96 * lisse((t - reprise) / .055);
        const f = f0 * (1 - (1 - rapport) * changement + .12 * lisse((t - reprise) / .40));
        p += TAU * f / (3 * taux);
        pt += TAU * (1130 + 610 * charge + 200 * changement) / taux;
        const blanc = r() * 2 - 1;
        haut += bruitVite * (blanc - haut);
        bas += bruitLent * (blanc - bas);
        air += souffle * (blanc - air);
        decor += bruitVite * ((2 * r() - 1) - decor);
        const bp = haut - bas;
        const pulse = 3 * p + .065 * sin(p) + .12 * air;
        const moteur = (.112 * sin(p) + .205 * sin(pulse) + .102 * sin(2 * pulse + .4)
          + .043 * sin(3 * pulse + .9) + .031 * sin(2 * p + .5)) * charge
          + (.018 * sin(2 * p) + .017 * bp) * (1 - charge);
        const turbo = (.018 * sin(pt + .30 * air) + .065 * bp + .038 * air) * (.34 + .66 * charge);
        const tc = t - crabot, te = t - pet;
        const ec = tc >= 0 ? lisse(tc / .0015) * exp(-tc / .013) : 0;
        const ee = te >= 0 ? lisse(te / .002) * exp(-te / .026) : 0;
        const rebond = tc - .009;
        const er = rebond >= 0 ? .32 * lisse(rebond / .0008) * exp(-rebond / .006) : 0;
        const impulsion = (ec + er) * (blanc - bas);
        const choc = tc >= 0 ? .17 * lisse(tc / .0006) * exp(-tc / .006) * sin(TAU * 820 * tc) : 0;
        const clac = .42 * impulsion + .34 * m1(impulsion) + .22 * m2(impulsion) + choc;
        // Front de pression bref, puis résonances plus sourdes du collecteur.
        const front = te >= 0 ? lisse(te / .0007) * exp(-te / .008) : 0;
        const onde = .24 * front * sin(TAU * (170 * te + 140 * te * te));
        const explosion = .38 * ee * haut + .38 * front * (blanc - bas) + onde
          + .48 * m3(ee * blanc) + .30 * m4(ee * blanc);
        const fen = lisse(t / .009) * lisse((.6 - k - t) / .021);
        const commun = moteur + turbo + explosion;
        const g = fen * (commun + .88 * clac + .022 * decor * charge);
        const d = fen * (.97 * commun + 1.12 * clac - .018 * decor * charge);
        gauche[i] = g; droite[i] = d;
        sommeG += g; sommeD += d; sommeFen += fen;
      }
      // Retrait de la composante continue pondéré : les extrémités restent nulles.
      let crete = 0;
      for (let i = 0; i < n; i++) {
        const t = i * k, fen = lisse(t / .009) * lisse((.6 - k - t) / .021);
        gauche[i] -= fen * sommeG / sommeFen;
        droite[i] -= fen * sommeD / sommeFen;
        crete = max(crete, abs(gauche[i]), abs(droite[i]));
      }
      const gain = force * Math.min(1.45, .87 / Math.max(crete, 1e-9));
      for (let i = 0; i < n; i++) { gauche[i] *= gain; droite[i] *= gain; }
      gauche[0] = droite[0] = gauche[n - 1] = droite[n - 1] = 0;
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
