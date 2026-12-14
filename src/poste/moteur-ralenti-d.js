(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const sin = Math.sin, exp = Math.exp;
  const borne = (v, min, max) => Math.max(min, Math.min(max, v));
  function entier(v, defaut) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    if (typeof v !== 'string') return defaut;
    let h = 2166136261;
    for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function bruit(i, sel) {
    let h = (i + sel) | 0;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
  }

  // Réponse impulsionnelle de deux collecteurs courts, avec une chambre grave,
  // une résonance de tôle et une attaque de combustion. Pas d'oscillateur continu.
  function noyau(taux, banque, couleur) {
    const k = new Float32Array(Math.ceil(.105 * taux));
    const b = banque ? 1 : -1;
    for (let i = 0; i < k.length; i++) {
      const t = i / taux;
      const a = (1 - exp(-t * 2100)) * Math.min(1, (k.length - 1 - i) / (.012 * taux));
      k[i] = a * (
        .23 * exp(-t * 48) * sin(TAU * (45 + 3 * b) * t + .2) +
        .76 * exp(-t * 38) * sin(TAU * (72 + 4 * b + couleur * 6) * t + .14) +
        .40 * exp(-t * 64) * sin(TAU * (137 + 9 * b) * t + .78) +
        .22 * exp(-t * 100) * sin(TAU * (239 + 12 * b) * t + 1.4) +
        .16 * exp(-t * 155) * sin(TAU * (427 + 25 * b) * t + .31) +
        .075 * exp(-t * 270) * sin(TAU * (970 + 60 * b) * t) +
        .035 * exp(-t * 510) * sin(TAU * (2060 + 130 * b) * t + .6));
    }
    return k;
  }
  function postcombustion(taux) {
    const k = new Float32Array(Math.ceil(.058 * taux));
    for (let i = 0; i < k.length; i++) {
      const t = i / taux;
      const a = (1 - exp(-t * 1250)) * Math.min(1, (k.length - 1 - i) / (.010 * taux));
      k[i] = a * (.63 * exp(-t * 69) * sin(TAU * 106 * t) +
        .29 * exp(-t * 116) * sin(TAU * 288 * t + .3) +
        .17 * exp(-t * 210) * sin(TAU * 650 * t + .9));
    }
    return k;
  }

  // Addition fractionnaire et circulaire : les queues traversent le raccord.
  function deposer(k, piste, position, gain) {
    const n = piste.length, p = Math.floor(position), f = position - p;
    let j = ((p % n) + n) % n, suivant = j + 1 === n ? 0 : j + 1;
    const g0 = gain * (1 - f), g1 = gain * f;
    for (let i = 0; i < k.length; i++) {
      const v = k[i];
      piste[j] += v * g0;
      piste[suivant] += v * g1;
      j = suivant;
      if (++suivant === n) suivant = 0;
    }
  }

  B.poste['moteur-ralenti-d'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? Math.round(borne(o.taux, 8000, 192000)) : 48000;
      const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : .72;
      const sel = entier(o.graine, 46) ^ Math.imul(entier(o.variante, 0), 0x9e3779b1);
      const n = taux * 4;
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      if (force === 0) return { gauche, droite };
      const couleur = bruit(5, sel);
      const a = noyau(taux, 0, couleur), b = noyau(taux, 1, couleur);
      const banqueG = new Float32Array(n), banqueD = new Float32Array(n);
      const pet = postcombustion(taux);
      const phase = TAU * bruit(9, sel);
      const cyl = [1.08, .89, 1.05, .83, 1.04, .97];
      // 55 cycles de quatre temps (1650 tr/min), six explosions par cycle.
      // Dérive lente périodique, dispersions de six cylindres, reprises de gaz.
      for (let j = 0; j < 330; j++) {
        const u = j / 330, angle = TAU * u;
        const ecart = .0054 * sin(3 * angle + phase) + .0021 * sin(7 * angle - phase) +
          .00062 * bruit(j + 100, sel) + .00038 * sin(TAU * (j % 6) / 6);
        const p = (4 * u + ecart) * taux;
        const creux = bruit(j + 1300, sel);
        const gain = cyl[j % 6] * (1 + .14 * creux + .10 * sin(5 * angle + phase)) *
          (creux < -.84 ? .75 : 1);
        const piste = j % 2 ? banqueD : banqueG;
        deposer(j % 2 ? b : a, piste, p, gain);
        // Un peu de combustible finit de brûler dans le collecteur, pas de pétard.
        if (bruit(j + 2300, sel) > .86 || (creux < -.84 && sin(9 * angle - phase) > .15)) {
          deposer(pet, piste, p + taux * (.006 + .004 * bruit(j + 3300, sel)), .23 + .11 * force);
        }
      }

      // Souffle de gaz filtré et frottement mécanique ; les états sont amorcés
      // avec la fin de la même période, et non un silence initial.
      const c1 = 1 - exp(-TAU * 115 / taux), c2 = 1 - exp(-TAU * 820 / taux);
      const c3 = 1 - exp(-TAU * 2650 / taux);
      let lo = 0, mi = 0, hi = 0, autre = 0;
      let sommeG = 0, sommeD = 0;
      const retard = Math.round(.00048 * taux);
      const debut = -Math.ceil(.09 * taux);
      const niveau = .52 + .16 * force;
      for (let i = debut; i < n; i++) {
        const idx = i < 0 ? n + i : i;
        const blanc = bruit(idx, sel ^ 0x74ac9c33);
        const lateral = bruit(idx, sel ^ 0x2d0b3219);
        lo += c1 * (blanc - lo);
        mi += c2 * (blanc - mi);
        hi += c3 * (blanc - hi);
        autre += c2 * (lateral - autre);
        if (i < 0) continue;
        // Le bruit suit l'énergie des pulsations plutôt que la phase brute.
        const x = banqueG[i], y = banqueD[i];
        const energie = Math.min(1.5, .25 + Math.abs(x) + Math.abs(y));
        const souffle = energie * ((mi - lo) * .24 + (hi - mi) * .045);
        const fond = lo * .17 + (hi - mi) * .017;
        // Propagation croisée circulaire dans les collecteurs indépendants.
        // La composante latérale reste discrète au ralenti, moteur centré.
        const p = i - retard < 0 ? n + i - retard : i - retard;
        const spatial = .021 * (autre - bruit(p, sel ^ 0x2d0b3219) * .035);
        const g = niveau * (x * .79 + banqueD[p] * .50) + souffle + fond + spatial;
        const d = niveau * (y * .79 + banqueG[p] * .50) + souffle + fond - spatial;
        gauche[i] = g; droite[i] = d;
        sommeG += g; sommeD += d;
      }
      // Suppression de la composante continue, gain commun sans écrêtage.
      const moyG = sommeG / n, moyD = sommeD / n;
      let pic = 0;
      for (let i = 0; i < n; i++) pic = Math.max(pic, Math.abs(gauche[i] - moyG), Math.abs(droite[i] - moyD));
      const gain = (.80 * Math.sqrt(force)) / Math.max(pic, 1e-12);
      // Choisir une phase de raccord calme, sans fondu ni échantillon dupliqué.
      let raccord = 0, pente = Infinity;
      for (let i = 0; i < Math.ceil(.024 * taux); i++) {
        const j = i ? i - 1 : n - 1;
        const v = Math.max(Math.abs(gauche[i] - gauche[j]), Math.abs(droite[i] - droite[j]));
        if (v < pente) { pente = v; raccord = i; }
      }
      for (let i = 0; i < n; i++) {
        gauche[i] = (gauche[i] - moyG) * gain;
        droite[i] = (droite[i] - moyD) * gain;
      }
      if (raccord) for (const piste of [gauche, droite]) {
        const debut = piste.slice(0, raccord);
        piste.copyWithin(0, raccord);
        piste.set(debut, n - raccord);
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
