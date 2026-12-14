(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lisse = x => x * x * (3 - 2 * x);
  function entier(v, defaut) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    if (typeof v === 'string') {
      let h = 2166136261;
      for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return defaut;
  }
  function melange(h) {
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  // Deux oscillateurs additifs, sans échantillon ni bruit. Les partiels aigus
  // s'éteignent plus vite que le fondamental, comme un filtre analogique doux.
  function voix(tampon, taux, debut, duree, frequence, gain, brillant) {
    const n = Math.round(duree * taux), d = Math.round(debut * taux);
    const attaque = Math.round(.009 * taux), relache = Math.round(.035 * taux);
    const angle = TAU * frequence / taux, ca = Math.cos(angle), sa = Math.sin(angle);
    const decr = Math.exp(-1 / (.092 * taux)), filtre = Math.exp(-1 / (.034 * taux));
    let s = 0, c = 1, corps = 1, aigu = 1;
    for (let i = 0; i < n && i + d < tampon.length; i++) {
      const a = i < attaque ? lisse(i / attaque) : 1;
      const r = n - 1 - i < relache ? lisse((n - 1 - i) / relache) : 1;
      tampon[i + d] += gain * a * r * corps * (s + brillant * aigu * (2 * s * c) + .075 * aigu * (3 * s - 4 * s * s * s));
      const suivant = s * ca + c * sa;
      c = c * ca - s * sa;
      s = suivant;
      corps *= decr;
      aigu *= filtre;
    }
  }
  // Réflexions précoces irrégulières et croisées : petit hall, sans boucle.
  const ECHOS_G = [[.019,.11],[.037,.078],[.052,-.064],[.073,.056],[.091,-.044],[.115,.035],[.139,-.022]];
  const ECHOS_D = [[.023,.105],[.031,-.078],[.059,.066],[.068,.053],[.099,.043],[.109,-.035],[.131,.024]];
  function hall(sec, sortie, taux, echos, gain) {
    const n = sortie.length, fin = Math.round(.040 * taux);
    for (const [t, a] of echos) {
      const d = Math.round(t * taux);
      for (let i = d; i < n; i++) sortie[i] += sec[i - d] * a;
    }
    const alpha = 1 - Math.exp(-TAU * 1800 / taux);
    let mouille = 0;
    for (let i = 0; i < n; i++) {
      mouille += alpha * (sortie[i] - mouille);
      const x = sec[i] * gain + mouille;
      sortie[i] = x * (n - 1 - i < fin ? lisse((n - 1 - i) / fin) : 1);
    }
  }
  // Retrait exact de la moyenne avant quantification, sans marche aux bords.
  function centrer(g, d, force) {
    const n = g.length;
    let sg = 0, sd = 0, sw = 0, pic = 0;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), w = 16 * t * t * (1 - t) * (1 - t);
      sg += g[i]; sd += d[i]; sw += w;
    }
    const mg = sg / sw, md = sd / sw;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), w = 16 * t * t * (1 - t) * (1 - t);
      const x = g[i] -= mg * w, y = d[i] -= md * w;
      if (x > pic) pic = x; else if (-x > pic) pic = -x;
      if (y > pic) pic = y; else if (-y > pic) pic = -y;
    }
    const volume = force * Math.min(1, .82 / Math.max(pic, .001));
    const gauche = new Float32Array(n), droite = new Float32Array(n);
    for (let i = 0; i < n; i++) { gauche[i] = g[i] * volume; droite[i] = d[i] * volume; }
    return { gauche, droite };
  }
  B.poste['son-modal-open'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? Math.round(clamp(o.taux, 8000, 192000)) : 48000;
      const force = Number.isFinite(o.force) ? clamp(o.force, 0, 1) : 1;
      const graine = entier(o.graine, 46), variante = entier(o.variante, 0);
      const n = Math.round(taux * .300);
      if (!force) return { gauche: new Float32Array(n), droite: new Float32Array(n) };
      const sec = new Float64Array(n), g = new Float64Array(n), d = new Float64Array(n);
      // Do5 puis La4, soit une tierce mineure descendante (rapport 2^(3/12)).
      const ton = 440 * Math.pow(2, ((variante % 3) * 2 + (melange(graine) - .5) * .04) / 12);
      const brillant = .23 + .035 * melange(graine ^ 0x9e3779b9);
      voix(sec, taux, 0, .142, ton * Math.pow(2, 3 / 12), .34, brillant);
      voix(sec, taux, .065, .160, ton, .39, brillant * .86);
      hall(sec, g, taux, ECHOS_G, .96);
      hall(sec, d, taux, ECHOS_D, .96);
      return centrer(g, d, force);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
