(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = 2 * Math.PI;
  const { imul, floor, max, abs } = Math;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function bruit(i, sel) {
    let h = (i ^ sel) | 0;
    h = imul(h ^ (h >>> 16), 0x7feb352d);
    h = imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
  }
  function virage(v) {
    if (typeof v === 'number' && Number.isFinite(v)) return clamp(v, -1, 1);
    if (v === 'gauche') return -1;
    if (v === 'droite') return 1;
    return 0;
  }
  function passeBande(f, q, taux) {
    const w = TAU * f / taux, alpha = Math.sin(w) / (2 * q), a = 1 + alpha;
    return [alpha / a, -2 * Math.cos(w) / a, (1 - alpha) / a];
  }

  B.poste['son-asphalte'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? clamp(Math.round(o.taux), 8000, 192000) : 48000;
      const force = Number.isFinite(o.force) ? clamp(o.force, 0, 1) : .65;
      // Variante signée : -1 à gauche, +1 à droite, zéro en ligne droite.
      // Le pneu extérieur est légèrement plus chargé et le frottement s’élargit.
      const courbe = virage(o.variante), charge = Math.abs(courbe);
      const n = taux * 12;
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      if (force === 0) return { gauche, droite };
      const graine = graineEntiere(o.graine);
      const selM = graine ^ 0x25a9b79d, selS = graine ^ 0x1e35a7bd;
      // Force : vitesse normalisée ; le maximum de la bande de contact atteint 800 Hz.
      const frequence = 285 + 515 * force;
      const [b0, a1, a2] = passeBande(frequence, 1.75, taux);
      const ar = 1 - Math.exp(-TAU * (85 + 75 * force) / taux);
      const ah = 1 - Math.exp(-TAU * 2500 / taux);
      const ab = 1 - Math.exp(-TAU * 950 / taux);
      const ad = 1 - Math.exp(-TAU * 3400 / taux);
      const grave = .49, aigu = .11 + .16 * charge;
      const largeur = .24 + .12 * charge;
      // Une modulation lente entière et des irrégularités d’enrobé périodiques
      // à raccord de pente nulle : pas de battement tonal artificiel.
      const w1 = TAU * (3 + Math.round(5 * force)) / n;
      const c1 = Math.cos(w1), s1 = Math.sin(w1);
      const grain = new Float64Array(49);
      for (let k = 0; k < 48; k++) grain[k] = bruit(k, graine ^ 0x6a09e667);
      grain[48] = grain[0];
      const phase1 = TAU * (.5 + .5 * bruit(17, graine));
      let x1 = Math.cos(phase1), y1 = Math.sin(phase1);
      let m1 = 0, m2 = 0, t1 = 0, t2 = 0;
      let mr = 0, sr = 0, mh = 0, sh = 0, mb = 0, sb = 0, ml = 0, sl = 0;
      let sommeG = 0, sommeD = 0, carres = 0, crete = 0;
      // Précharge avec la fin exacte de la même suite de bruit : le filtre est
      // déjà en régime au raccord, sans fondu audible ni silence artificiel.
      const chauffe = Math.ceil(.15 * taux);
      for (let i = -chauffe; i < n; i++) {
        const j = i < 0 ? i + n : i;
        const m = bruit(j, selM), s = bruit(j, selS);
        const ym = b0 * m + m1, ys = b0 * s + t1;
        m1 = m2 - a1 * ym; m2 = -b0 * m - a2 * ym;
        t1 = t2 - a1 * ys; t2 = -b0 * s - a2 * ys;
        mr += ar * (m - mr); sr += ar * (s - sr);
        mh += ah * (m - mh); sh += ah * (s - sh);
        mb += ab * (mh - mb); sb += ab * (sh - sb);
        ml += ad * (ym - ml); sl += ad * (ys - sl);
        if (i < 0) continue;
        const position = i * (48 / n), k = floor(position), u = position - k;
        const texture = grain[k] + (grain[k + 1] - grain[k]) * u * u * (3 - 2 * u);
        const enveloppe = 1 + .025 * y1 + (.065 + .035 * charge) * texture;
        const milieu = (ml + grave * mr + aigu * (mh - mb)) * enveloppe;
        const cote = largeur * (sl + .23 * sr + aigu * (sh - sb));
        const g = (milieu + cote) * (1 + .12 * courbe);
        const d = (milieu - cote) * (1 - .12 * courbe);
        gauche[i] = g; droite[i] = d;
        sommeG += g; sommeD += d;
        const nx1 = c1 * x1 - s1 * y1;
        y1 = s1 * x1 + c1 * y1;
        x1 = nx1;
      }
      // Retire exactement le continu ; niveau commun aux deux voies pour ne
      // pas effacer l'appui latéral. La réserve de crête est volontaire.
      const mg = sommeG / n, md = sommeD / n;
      for (let i = 0; i < n; i++) {
        const g = gauche[i] - mg, d = droite[i] - md;
        carres += g * g + d * d;
        crete = max(crete, abs(g), abs(d));
      }
      const rms = Math.sqrt(carres / (2 * n));
      const gain = Math.min(.13 * (1 + .10 * charge) * Math.pow(force, .8) / rms, .84 * Math.pow(force, .65) / crete);
      for (let i = 0; i < n; i++) {
        gauche[i] = (gauche[i] - mg) * gain;
        droite[i] = (droite[i] - md) * gain;
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
