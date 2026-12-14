(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = Math.PI * 2, imul = Math.imul;
  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 21;
  }
  function melanger(n) {
    n = imul(n ^ (n >>> 16), 0x7feb352d);
    n = imul(n ^ (n >>> 15), 0x846ca68b);
    return (n ^ (n >>> 16)) >>> 0;
  }
  function alea(graine) {
    let s = melanger(graine) || 1;
    return () => {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      return (s >>> 0) / 4294967296;
    };
  }
  const bruit = (i, sel) => melanger(i ^ sel) / 2147483648 - 1;
  const coeff = (hz, taux) => 1 - Math.exp(-TAU * Math.min(hz, taux * .44) / taux);

  // Rafales de densité cycliques, sans battement métronomique ni rupture au raccord.
  function rafales(r) {
    const n = 23, a = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) a[i] = .67 + .68 * r();
    a[n] = a[0];
    return a;
  }
  function enveloppe(a, phase) {
    const x = phase * (a.length - 1), i = x | 0, t = x - i;
    return a[i] + (a[i + 1] - a[i]) * t * t * (3 - 2 * t);
  }

  function lit(g, d, taux, sel, a, carrosserie) {
    const n = g.length, amorce = Math.ceil(.12 * taux);
    const bas = coeff(carrosserie ? 115 : 170, taux);
    const milieu = coeff(carrosserie ? 680 : 1500, taux);
    const aigu = coeff(carrosserie ? 4200 : 6200, taux);
    const selC = melanger(sel ^ 0x65bc192d), selS = melanger(sel ^ 0xb798a659);
    let cb = 0, cm = 0, ch = 0, sb = 0, sm = 0, sh = 0;
    for (let i = -amorce; i < n; i++) {
      const j = i < 0 ? i + n : i;
      const c = bruit(j, selC), s = bruit(j, selS);
      cb += bas * (c - cb); cm += milieu * (c - cm); ch += aigu * (c - ch);
      sb += bas * (s - sb); sm += milieu * (s - sm); sh += aigu * (s - sh);
      if (i < 0) continue;
      const e = enveloppe(a, i / n);
      // Route : souffle granulaire brillant et grave diffus de la lame d'eau.
      // Carrosserie : couche plus sourde, sous les impacts isolés du panneau.
      const centre = carrosserie ? .13 * (cm - cb) + .055 * (ch - cm) + .11 * cb
        : .49 * (cm - cb) + .20 * (ch - cm) + .32 * cb;
      const cote = carrosserie ? .065 * (sm - sb) + .048 * (sh - sm)
        : .23 * (sm - sb) + .18 * (sh - sm) + .08 * sb;
      g[i] = e * (centre + cote); d[i] = e * (centre - cote);
    }
  }

  // Impacts de pluie : attaque de l'eau, bruit amorti et modes de flexion brefs.
  // Chaque événement peut déborder au début de la boucle, sans être tronqué.
  function impacts(g, d, taux, r, a, force, famille) {
    const n = g.length, panneau = famille === 2, feuille = famille === 1;
    const densite = panneau ? 34 + 103 * force : feuille ? 28 + 112 * force : 48 + 150 * force;
    const nombre = Math.round(10 * densite);
    for (let k = 0; k < nombre; k++) {
      const debut = Math.floor(r() * n), taille = r() * r(), pan = (r() - .5) * (panneau ? 1.65 : 1.9);
      const distance = .25 + .75 * r();
      const decay = panneau ? .0045 + .017 * taille : feuille ? .0018 + .006 * taille : .0025 + .010 * taille;
      const duree = Math.ceil(decay * 7 * taux);
      const attaque = panneau ? .00024 + .00048 * taille : .00018 + .00035 * taille;
      const lent = Math.exp(-1 / (decay * taux)), rapide = lent * Math.exp(-1 / (attaque * taux));
      const fc = panneau ? 1800 + 3000 * (1 - taille) : feuille ? 4300 + 4200 * (1 - taille) : 2300 + 3500 * (1 - taille);
      const filtre = coeff(fc, taux), haut = coeff(feuille ? 1800 : panneau ? 560 : 800, taux);
      const f1 = Math.min(taux * .36, panneau ? 270 + 690 * (1 - taille) + 110 * r() : feuille ? 1200 + 1400 * r() : 420 + 1100 * (1 - taille));
      const f2 = Math.min(taux * .43, f1 * (panneau ? 2.01 + .72 * r() : 1.38 + .55 * r()));
      const b1 = 2 * Math.cos(TAU * f1 / taux), b2 = 2 * Math.cos(TAU * f2 / taux);
      let u1 = Math.sin(TAU * f1 / taux), v1 = 0, u2 = Math.sin(TAU * f2 / taux), v2 = 0;
      let el = 1, er = 1, lp = 0, hp = 0, j = debut;
      const volume = (panneau ? .32 : feuille ? .19 : .21) * (.28 + .72 * taille) * distance * enveloppe(a, debut / n);
      const gl = volume * Math.sqrt((1 - pan) * .5), dr = volume * Math.sqrt((1 + pan) * .5);
      let s = (r() * 4294967296) | 0; if (!s) s = 1;
      for (let i = 0; i < duree; i++) {
        s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
        const x = (s >>> 0) / 2147483648 - 1;
        lp += filtre * (x - lp); hp += haut * (lp - hp);
        const noise = lp - hp;
        const onde = panneau ? .52 * u1 + .21 * u2 : feuille ? .07 * u1 : .15 * u1 + .05 * u2;
        // Le bruit d'éclaboussure domine dehors ; la tôle garde un double mode amorti.
        const y = (el - er) * (noise * (panneau ? 1.1 : 2.0) + onde);
        g[j] += gl * y; d[j] += dr * y;
        el *= lent; er *= rapide;
        const t1 = b1 * u1 - v1, t2 = b2 * u2 - v2;
        v1 = u1; u1 = t1; v2 = u2; u2 = t2;
        if (++j === n) j = 0;
      }
    }
  }

  function finir(g, d, force, carrosserie) {
    const n = g.length;
    let sg = 0, sd = 0, puissance = 0, pic = 0;
    for (let i = 0; i < n; i++) { sg += g[i]; sd += d[i]; }
    sg /= n; sd /= n;
    for (let i = 0; i < n; i++) {
      const l = g[i] - sg, r = d[i] - sd;
      puissance += l * l + r * r;
      pic = Math.max(pic, Math.abs(l), Math.abs(r));
    }
    const cible = carrosserie ? .095 : .145;
    const gain = force * Math.min(cible / Math.sqrt(puissance / (2 * n)), .86 / pic);
    for (let i = 0; i < n; i++) { g[i] = (g[i] - sg) * gain; d[i] = (d[i] - sd) * gain; }
    // Le signal est déjà circulaire. Choisir une coupe de faible dérivée dans
    // les premières millisecondes supprime le risque de saut au lecteur audio.
    let coupe = 0, meilleur = Infinity;
    for (let i = 0; i < Math.min(n - 1, 2048); i++) {
      const j = i ? i - 1 : n - 1;
      const avant = j ? j - 1 : n - 1;
      const dg = g[i] - g[j], dd = d[i] - d[j];
      const score = Math.abs(dg) + Math.abs(dd) + .15 * (
        Math.abs(dg - (g[j] - g[avant])) + Math.abs(dd - (d[j] - d[avant])) +
        Math.abs(g[i + 1] - g[i] - dg) + Math.abs(d[i + 1] - d[i] - dd));
      if (score < meilleur) { meilleur = score; coupe = i; }
    }
    if (coupe) for (const canal of [g, d]) {
      const debut = canal.slice(0, coupe);
      canal.copyWithin(0, coupe); canal.set(debut, n - coupe);
    }
  }

  B.poste['son-pluie-forte'] = {
    // Variante 0 / 'route' : pluie sur chaussée et feuillage (défaut).
    // Variante 1 / 'carrosserie' : pluie sur la voiture. Deux boucles de 10 s.
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isInteger(o.taux) && o.taux >= 8000 && o.taux <= 192000 ? o.taux : 48000;
      const force = typeof o.force === 'number' && Number.isFinite(o.force) ? Math.max(0, Math.min(1, o.force)) : 1;
      const carrosserie = o.variante === 1 || o.variante === '1' || o.variante === 'carrosserie' || o.variante === 'voiture' || o.variante === 'habitacle';
      const n = taux * 10, gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      const sel = melanger(graineEntiere(o.graine) ^ (carrosserie ? 0x83a96cf1 : 0x16b47f29));
      const a = rafales(alea(sel ^ 0x561e923b));
      lit(gauche, droite, taux, sel, a, carrosserie);
      if (carrosserie) impacts(gauche, droite, taux, alea(sel ^ 0xd3543c21), a, force, 2);
      else {
        impacts(gauche, droite, taux, alea(sel ^ 0x4ca49a37), a, force, 0);
        impacts(gauche, droite, taux, alea(sel ^ 0x0cc385d9), a, force, 1);
      }
      finir(gauche, droite, force, carrosserie);
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
