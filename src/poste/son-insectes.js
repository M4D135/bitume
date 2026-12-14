(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, DUREE = 10, TABLE = 2048;
  const sinus = new Float32Array(TABLE + 1);
  for (let i = 0; i <= TABLE; i++) sinus[i] = Math.sin(TAU * i / TABLE);
  sinus[TABLE] = 0;
  const onde = p => {
    const x = (p - Math.floor(p)) * TABLE, i = x | 0;
    return sinus[i] + (sinus[i + 1] - sinus[i]) * (x - i);
  };
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let n = 2166136261;
      for (let i = 0; i < graine.length; i++) n = Math.imul(n ^ graine.charCodeAt(i), 16777619);
      return n >>> 0;
    }
    return 46;
  }
  function melange(x) {
    x = Math.imul(x ^ x >>> 16, 0x7feb352d);
    x = Math.imul(x ^ x >>> 15, 0x846ca68b);
    return (x ^ x >>> 16) >>> 0;
  }
  function alea(graine) {
    let s = graine;
    return () => melange(s = (s + 0x9e3779b9) >>> 0) / 4294967296;
  }
  // Bruit de tymbales : résonateur passe-bande, gain unitaire au centre.
  function resonance(f, q, taux) {
    const w = TAU * f / taux, alpha = Math.sin(w) / (2 * q), a = 1 + alpha;
    return [alpha / a, 2 * Math.cos(w) / a, -(1 - alpha) / a];
  }
  function cigales(g, d, taux, graine) {
    const n = g.length, r = alea(graine ^ 0x2fe573b1);
    for (let v = 0; v < 4; v++) {
      const cle = melange(graine ^ Math.imul(v + 1, 0x85ebca6b));
      const f = Math.min(0.34 * taux, 4100 + v * 650 + 650 * r());
      const [b, a1, a2] = resonance(f, 4.5 + 2 * r(), taux);
      const [c, c1, c2] = resonance(Math.min(.43 * taux, f * 1.38), 3.2, taux);
      const batt = Math.round((155 + 160 * r()) * DUREE);
      const phase = r(), lente = r(), phase2 = r(), trem = r();
      const cycles = 1 + (r() * 4 | 0), cycles2 = 4 + (r() * 5 | 0);
      // Enveloppe lente cyclique, interpolée : évite trois oscillateurs par échantillon.
      const mod = new Float32Array(1001);
      for (let k = 0; k < 1000; k++) {
        const t = k / 1000;
        const a = .5 + .5 * onde(cycles * t + lente + .13 * onde(3 * t + trem));
        const b2 = .5 + .5 * onde(cycles2 * t + phase2);
        mod[k] = .25 + .75 * a * (.63 + .37 * b2);
      }
      mod[1000] = mod[0];
      const pan = [-.67, .55, -.22, .82][v] + .1 * (r() - .5);
      const gain = [.46, .33, .23, .15][v];
      const gl = gain * Math.sqrt((1 - pan) / 2), gd = gain * Math.sqrt((1 + pan) / 2);
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;
      // Préroulage sur la fin du même bruit périodique, pas de fondu global.
      const chauffe = Math.min(n, Math.ceil(taux * .06));
      for (let i = -chauffe; i < n; i++) {
        const j = i < 0 ? i + n : i, t = j / n;
        const x = melange(cle ^ j) / 2147483648 - 1;
        const y = b * (x - x2) + a1 * y1 + a2 * y2;
        const z = c * (x - x2) + c1 * z1 + c2 * z2;
        x2 = x1; x1 = x; y2 = y1; y1 = y; z2 = z1; z1 = z;
        if (i < 0) continue;
        const u = t * 1000, k = u | 0;
        const e = mod[k] + (mod[k + 1] - mod[k]) * (u - k);
        const p = .5 + .5 * onde(batt * t + phase + .6 * onde(7 * t + trem));
        const clic = p * p;
        const s = e * (.10 + .90 * clic) * (y + .37 * z);
        g[i] += gl * s; d[i] += gd * s;
      }
    }
  }
  function grillons(g, d, taux, graine) {
    const n = g.length, r = alea(graine ^ 0x7c31a985);
    for (let v = 0; v < 6; v++) {
      const f = Math.min(.38 * taux, 3500 + 345 * v + 290 * r());
      const pan = [-.65, .56, .12, -.87, .87, -.08][v] + .12 * (r() - .5);
      const gain = [.22, .15, .10, .075, .05, .035][v];
      const gl = gain * Math.sqrt((1 - pan) / 2), gd = gain * Math.sqrt((1 + pan) / 2);
      const phrases = (v === 5 ? 13 : 6) + (r() * 5 | 0), decalage = r() * n;
      const pas = n / phrases;
      for (let k = 0; k < phrases; k++) {
        if (v > 1 && r() < .15) continue;
        const debut = Math.floor((decalage + k * pas + r() * pas * .56) % n);
        const syllabes = 3 + (r() * 3 | 0), intervalle = .047 + .026 * r();
        const longueur = .021 + .014 * r(), accent = .52 + .48 * r();
        for (let s = 0; s < syllabes; s++) {
          const debutS = debut + Math.round((s * intervalle + .008 * r()) * taux);
          const m = Math.max(3, Math.round(taux * longueur * (.85 + .25 * r())));
          const freq = f * (.984 + .032 * r()), phase = r(), couleur = r();
          const a = accent * (.65 + .35 * r()) * (s === 0 ? .8 : 1);
          for (let i = 0; i < m; i++) {
            const u = i / (m - 1), e = onde(u * .5), t = i / taux;
            const p = phase + freq * t + .8 * u * (1 - u);
            let y = onde(p) + .10 * onde(p * 1.013 + couleur);
            if (freq * 2 < .46 * taux) y += .13 * onde(2 * p + couleur);
            y *= a * e * e;
            const j = (debutS + i) % n;
            g[j] += gl * y; d[j] += gd * y;
          }
        }
      }
    }
  }
  // Interpolation circulaire pour les périphériques au-delà de 48 kHz.
  function reechantillonner(source, cible) {
    const rapport = source.length / cible.length;
    for (let i = 0; i < cible.length; i++) {
      const p = i * rapport, j = p | 0, u = p - j;
      cible[i] = source[j] + (source[j + 1 === source.length ? 0 : j + 1] - source[j]) * u;
    }
  }
  function finir(g, d, force) {
    let mg = 0, md = 0, pic = 0;
    for (let i = 0; i < g.length; i++) { mg += g[i]; md += d[i]; }
    mg /= g.length; md /= d.length;
    for (let i = 0; i < g.length; i++) pic = Math.max(pic, Math.abs(g[i] - mg), Math.abs(d[i] - md));
    const gain = force * Math.min(1, .84 / (pic || 1));
    for (let i = 0; i < g.length; i++) { g[i] = (g[i] - mg) * gain; d[i] = (d[i] - md) * gain; }
  }
  B.poste['son-insectes'] = {
    // Deux ambiances indépendantes de dix secondes. La valeur par défaut est la garrigue.
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) && o.taux >= 1000 && o.taux <= 192000 ? Math.round(o.taux) : 48000;
      const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : 1;
      const graine = graineEntiere(o.graine), gauche = new Float32Array(taux * DUREE), droite = new Float32Array(gauche.length);
      if (force > 0) {
        const synth = o.variante === 'grillons' || o.variante === 'grillon' || o.variante === 'soir' || o.variante === 1 ? grillons : cigales;
        if (taux > 48000) {
          const g = new Float32Array(48000 * DUREE), d = new Float32Array(g.length);
          synth(g, d, 48000, graine);
          reechantillonner(g, gauche); reechantillonner(d, droite);
        } else synth(gauche, droite, taux, graine);
        finir(gauche, droite, force);
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
