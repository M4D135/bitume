(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const { sin, exp, floor, ceil, round, min, max, abs, imul } = Math;
  const borner = (x, a, b) => max(a, min(b, x));

  function graineEntiere(x, defaut) {
    if (typeof x === 'number' && Number.isFinite(x)) return x >>> 0;
    if (typeof x !== 'string') return defaut;
    let h = 2166136261;
    for (let i = 0; i < x.length; i++) h = imul(h ^ x.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function alea(s) {
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = imul(s ^ (s >>> 15), 1 | s);
      t ^= t + imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Réponse d'une chambre et de son collecteur : front de pression,
  // détente, dépression puis modes amortis. Les deux bancs ne sonnent pas
  // pareil. Front lissé et extinction C1, sans échantillon enregistré.
  function combustion(taux, banc, force) {
    const n = ceil(.0065 * taux) + 2, h = new Float32Array(n);
    const f = banc ? 1.035 : .968;
    const attaque = max(.000085, .7 / taux);
    for (let j = 0; j < n; j++) {
      const t = j / taux;
      const a = 1 - exp(-t / attaque);
      const p = a * a * exp(-t / .00048);
      const d = a * (1 - exp(-t / .0008)) * exp(-t / .00145);
      const m = a * exp(-t / .00132) * sin(TAU * 815 * f * t);
      const r = a * exp(-t / .00072) * sin(TAU * 1760 * f * t);
      const s = 2850 * f < .43 * taux ? a * exp(-t / .00039) * sin(TAU * 2850 * f * t) : 0;
      const fin = borner((.0065 - t) / .0015, 0, 1);
      h[j] = fin * fin * (3 - 2 * fin) * (.93 * p - .57 * d + .36 * m + (.12 + .10 * force) * r + .09 * s);
    }
    return h;
  }

  // Ajout d'impulsions à position fractionnaire dans un anneau : les queues
  // du collecteur traversent le raccord, au lieu de s'éteindre artificiellement.
  function injecter(signal, h, instant, gain) {
    const n = signal.length;
    instant = (instant % n + n) % n;
    let i = floor(instant);
    const g1 = (instant - i) * gain, g0 = gain - g1;
    let precedent = 0;
    for (let k = 0; k < h.length; k++) {
      const v = h[k];
      signal[i] += v * g0 + precedent * g1;
      precedent = v;
      if (++i === n) i = 0;
    }
    signal[i] += precedent * g1;
  }
  function lire(signal, i, retard) {
    let k = i - retard;
    if (k < 0) k += signal.length;
    const j = floor(k), f = k - j;
    return signal[j] + f * (signal[j + 1 === signal.length ? 0 : j + 1] - signal[j]);
  }

  // Bruit de débit : trois états à pôles réels. Préroulage sur la fin du
  // même bruit, pas sur un tirage différent, pour la continuité circulaire.
  function souffle(taux, n, tirage) {
    const bruit = new Float32Array(n), sortie = new Float32Array(n);
    for (let i = 0; i < n; i++) bruit[i] = tirage() * 2 - 1;
    const pole = f => 1 - exp(-TAU * f / taux);
    const a = pole(370), b = pole(1850), c = pole(min(4900, .35 * taux));
    let bas = 0, milieu = 0, haut = 0, lisse = 0;
    const debut = min(n, ceil(taux * .045));
    for (let i = -debut; i < n; i++) {
      const x = bruit[i < 0 ? i + n : i];
      bas += a * (x - bas);
      milieu += b * (x - milieu);
      haut += c * (x - haut);
      lisse += c * (1.1 * (milieu - bas) + .55 * (haut - milieu) - lisse);
      if (i >= 0) sortie[i] = lisse;
    }
    return sortie;
  }

  B.poste['moteur-charge-b'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const demande = Number.isFinite(o.taux) ? round(borner(o.taux, 8000, 192000)) : 48000;
      const taux = min(demande, 32000);
      const force = Number.isFinite(o.force) ? borner(o.force, 0, 1) : 1;
      if (force === 0) return { gauche: new Float32Array(3 * demande), droite: new Float32Array(3 * demande) };
      const n = 3 * taux, gauche = new Float32Array(n), droite = new Float32Array(n);
      const graine = graineEntiere(o.graine, 441) ^ imul(graineEntiere(o.variante, 0), 0x9e3779b1);
      const r = alea(graine), a = new Float32Array(n), b = new Float32Array(n);
      const hA = combustion(taux, 0, force), hB = combustion(taux, 1, force);
      const phase = r() * TAU, phase2 = r() * TAU, phase3 = r() * TAU;
      const cylindres = [.95, 1.08, .89, 1.03, .97, 1.06].map(v => v * (.96 + .08 * r()));
      const avance = [.000018, -.000032, .000013, .000025, -.000017, -.000008];
      // 250 cycles quatre-temps, six allumages par cycle : 1500 événements
      // en 3 s, soit 10 000 tr/min en moyenne. Micro-variations de phase
      // entières sur la boucle + variation indépendante de chaque combustion.
      for (let k = 0; k < 1500; k++) {
        const u = k / 1500, q = TAU * u, c = k % 6, banc = c & 1;
        const derive = .00118 * sin(3 * q + phase) + .00039 * sin(7 * q + phase2)
          + .00012 * sin(13 * q + phase3);
        const instant = (u * 3 + derive + avance[c] + .000092 * (r() - .5)) * taux;
        const gain = cylindres[c] * (.86 + .28 * r()) * (1 + .075 * sin(5 * q + phase2) + .035 * sin(19 * q + phase3));
        injecter(banc ? b : a, banc ? hB : hA, instant, gain);
      }
      const vent = souffle(taux, n, alea(graine ^ 0x81d0af73));
      const ventG = souffle(taux, n, alea(graine ^ 0x5206b3f1));
      const ventD = souffle(taux, n, alea(graine ^ 0x3eec842d));
      const fTurbo = min(3361, floor(.28 * taux));
      const fAube = min(5129, floor(.39 * taux));
      const retardG = .00033 * taux, retardD = .00024 * taux;
      const retourG = .00117 * taux, retourD = .00139 * taux;
      let sommeG = 0, sommeD = 0;
      for (let i = 0; i < n; i++) {
        const q = TAU * i / n;
        // Sifflement du compresseur : phase continue, modulation de charge,
        // fréquence ajustée sous Nyquist. Le bruit large bande reste dominant.
        const modulation = 9.5 * sin(5 * q + phase) + 2.8 * sin(11 * q + phase2);
        const turbine = .031 * sin(3 * fTurbo * q + modulation + phase3)
          + .008 * sin(3 * fAube * q + 1.6 * modulation + phase2);
        const flux = .73 + .105 * sin(7 * q + phase3) + .07 * sin(17 * q + phase);
        const pression = abs(a[i]) + abs(b[i]);
        const air = flux * (.32 + .15 * force + .12 * pression) * vent[i];
        // Fuites acoustiques inégales, réflexions proches et un bruit diffus
        // différent à chaque oreille ; centre mono conservé pour le moteur.
        const derive = .00118 * sin(3 * q + phase) + .00039 * sin(7 * q + phase2)
          + .00012 * sin(13 * q + phase3);
        const arbre = 500 * (q - TAU * derive / 3);
        const structure = .088 * sin(arbre + phase) + .047 * sin(.5 * arbre + phase2);
        const g = .95 * a[i] + .57 * b[i] + .12 * lire(b, i, retardG) + .10 * lire(a, i, retourG)
          + structure + .82 * air + (1 + .12 * sin(9 * q + phase)) * turbine + .20 * flux * ventG[i];
        const d = .91 * b[i] + .59 * a[i] + .15 * lire(a, i, retardD) + .07 * lire(b, i, retourD)
          + .92 * structure + .78 * air + (.83 - .10 * sin(9 * q + phase)) * turbine + .23 * flux * ventD[i];
        gauche[i] = g; droite[i] = d;
        sommeG += g; sommeD += d;
      }
      // Suppression exacte de la composante continue (à l'arrondi float près),
      // même gain sur les deux canaux. Limiteur global sans pompage ni fondu.
      sommeG /= n; sommeD /= n;
      let pic = 0;
      for (let i = 0; i < n; i++) {
        gauche[i] -= sommeG; droite[i] -= sommeD;
        pic = max(pic, abs(gauche[i]), abs(droite[i]));
      }
      const gain = force * min(1.48, .865 / max(pic, 1e-12));
      for (let i = 0; i < n; i++) {
        gauche[i] *= gain; droite[i] *= gain;
      }
      if (demande === taux) return { gauche, droite };
      // Interpolation linéaire circulaire : bande utile cockpit < 12 kHz.
      // Pas de nouvelle synthèse à 96/192 kHz, ni de dépassement de crête.
      const g = new Float32Array(3 * demande), d = new Float32Array(3 * demande);
      let j = 0, reste = 0, mg = 0, md = 0;
      for (let i = 0; i < g.length; i++) {
        const k = j + 1 === n ? 0 : j + 1, f = reste / demande;
        g[i] = gauche[j] + f * (gauche[k] - gauche[j]);
        d[i] = droite[j] + f * (droite[k] - droite[j]);
        mg += g[i]; md += d[i];
        reste += taux;
        if (reste >= demande) { reste -= demande; j++; }
      }
      mg /= g.length; md /= d.length;
      for (let i = 0; i < g.length; i++) { g[i] -= mg; d[i] -= md; }
      return { gauche: g, droite: d };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
