(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const DUREE = 8;
  const sin = Math.sin, exp = Math.exp, abs = Math.abs;
  const max = Math.max, min = Math.min, imul = Math.imul;
  const borne = (x, a, b) => max(a, min(b, x));
  const lisse = x => x * x * (3 - 2 * x);
  const integrale = x => x * x * x * (1 - .5 * x);

  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 149;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = imul(s ^ (s >>> 15), 1 | s);
      t ^= t + imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Filtre de turbulence circulaire : le premier tour amorce les mémoires,
  // le second utilise exactement le même bruit, y compris au raccord.
  function souffle(tableau, taux, r) {
    const haut = 1 - exp(-TAU * Math.min(3900, .35 * taux) / taux);
    const bas = 1 - exp(-TAU * 220 / taux);
    let a = 0, b = 0, c = 0;
    for (let i = 0; i < tableau.length; i++) tableau[i] = 2 * r() - 1;
    for (let tour = 0; tour < 2; tour++) {
      for (let i = 0; i < tableau.length; i++) {
        a += haut * (tableau[i] - a);
        b += haut * (a - b);
        c += bas * (b - c);
        if (tour) tableau[i] = b - c;
      }
    }
  }
  // Atténuation progressive des partiels avant Nyquist.
  function antiAlias(f, taux) {
    return 1 - lisse(borne((f / taux - .38) / .09, 0, 1));
  }
  B.poste['son-turbine'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? borne(Math.round(o.taux), 8000, 192000) : 48000;
      const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : 1;
      const n = taux * DUREE;
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      const r = alea(graineEntiere(o.graine));
      const v = alea(graineEntiere(o.variante));
      const montee = 5.35 + .65 * v();
      const descente = DUREE - montee;
      const p0 = TAU * r(), p1 = TAU * r(), p2 = TAU * r(), p3 = TAU * r();
      souffle(gauche, taux, r);
      souffle(droite, taux, r);
      let sg = 0, sd = 0;
      for (let i = 0; i < n; i++) {
        const t = i / taux;
        let s, cycles;
        if (t < montee) {
          const u = t / montee;
          s = lisse(u);
          cycles = 200 * t + 2800 * montee * integrale(u);
        } else {
          const u = (t - montee) / descente;
          s = 1 - lisse(u);
          cycles = 1600 * montee + 3000 * (t - montee) - 2800 * descente * integrale(u);
        }
        // 12 800 tours entiers sur 8 s, modulation périodique en nombre entier de cycles.
        const f = 200 + 2800 * s;
        const tour = TAU * i / n;
        const flottement = (.08 + .24 * s) * sin(25 * tour + p1) + .09 * sin(67 * tour + p2);
        const phase = TAU * (cycles + flottement) + p0;
        const amplitude = (.13 + .43 * s) * (1 + .035 * sin(19 * tour + p3) + .018 * s * sin(91 * tour + p1));
        const h2 = (.15 - .055 * s) * antiAlias(2 * f + 50, taux);
        const h3 = (.045 - .028 * s) * antiAlias(3 * f + 75, taux);
        const pan = .08 + .14 * s + .018 * sin(11 * tour + p2);
        const g = gauche[i], d = droite[i];
        const bruit = .065 + .225 * s;
        const l = amplitude * (sin(phase - pan) + h2 * sin(2 * phase + p2 - pan) + h3 * sin(3 * phase + p3)) + bruit * (.75 * g + .25 * d);
        const rr = amplitude * (sin(phase + pan) + h2 * sin(2 * phase + p2 + pan) + h3 * sin(3 * phase + p3)) + bruit * (.75 * g - .25 * d);
        gauche[i] = l;
        droite[i] = rr;
        sg += gauche[i]; sd += droite[i];
      }
      // Centrage et limite commune, pour préserver l'image stéréo.
      sg /= n; sd /= n;
      let pic = 0;
      for (let i = 0; i < n; i++) pic = max(pic, abs(gauche[i] - sg), abs(droite[i] - sd));
      const gain = force * Math.min(1, .87 / Math.max(pic, 1e-12));
      for (let i = 0; i < n; i++) {
        gauche[i] = (gauche[i] - sg) * gain;
        droite[i] = (droite[i] - sd) * gain;
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
