(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, T = 2048, MASQUE = T - 1;
  const { sin, cos, exp, atan, min, max, abs, floor, round, imul } = Math;
  const borne = (x, a, b) => min(b, max(a, x));
  const valide = (x, d) => typeof x === 'number' && Number.isFinite(x) ? x : d;
  function cle(x, defaut) {
    if (typeof x === 'number' && Number.isFinite(x)) return x >>> 0;
    if (typeof x !== 'string') return defaut;
    let h = 2166136261;
    for (let i = 0; i < x.length; i++) h = imul(h ^ x.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  // Bruit adressable : la fin du tampon précède réellement son début.
  function bruit(i, sel) {
    let h = (i ^ sel) >>> 0;
    h = imul(h ^ (h >>> 16), 0x7feb352d);
    h = imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
  }
  const bosse = (f, centre, largeur) => 1 / (1 + ((f - centre) / largeur) ** 2);
  function lecture(table, phase) {
    const p = phase * T, i = floor(p), a = p - i;
    return table[i & MASQUE] + a * (table[(i + 1) & MASQUE] - table[i & MASQUE]);
  }
  // Un cycle de quatre temps = deux tours, six combustions, deux collecteurs.
  // Synthèse additive des fronts de pression, avec amortissement et réflexions.
  function collecteurs(taux, sel) {
    const a = new Float64Array(T), b = new Float64Array(T);
    const phases = [], poids = [];
    for (let c = 0; c < 6; c++) {
      phases.push(c / 6 + .0022 * bruit(c, sel));
      poids.push(1 + (c & 1 ? -.06 : .06) + .13 * bruit(c, sel ^ 0x71ce37a9));
    }
    const limite = min(112, floor(.40 * taux / (250 / 3)));
    for (let h = 1; h <= limite; h++) {
      const f = h * 250 / 3;
      const forme = (.36 + .64 * bosse(f, 505, 310) + .68 * bosse(f, 1080, 420)
        + .68 * bosse(f, 1850, 650) + .35 * bosse(f, 3000, 900)) / (1 + (f / 1900) ** 2.0);
      const retard = -atan(f / 1050) - .55 * atan(f / 2200);
      const echo = TAU * f * .00043, retour = TAU * f * .00117;
      let ar = 0, ai = 0, br = 0, bi = 0;
      for (let c = 0; c < 6; c++) {
        const p = retard - TAU * h * phases[c], gain = forme * poids[c];
        const re = gain * (cos(p) + .22 * cos(p - echo) + .19 * cos(p - retour));
        const im = gain * (sin(p) + .22 * sin(p - echo) + .19 * sin(p - retour));
        if (c & 1) { br += re; bi += im; } else { ar += re; ai += im; }
      }
      // Rotation récurrente : calcul hors de la boucle d'échantillonnage.
      const pas = TAU * h / T, dc = cos(pas), ds = sin(pas);
      let u = 1, v = 0;
      for (let j = 0; j < T; j++) {
        a[j] += ar * u - ai * v; b[j] += br * u - bi * v;
        const w = u * dc - v * ds; v = v * dc + u * ds; u = w;
      }
    }
    let pic = 0;
    for (let i = 0; i < T; i++) pic = max(pic, abs(a[i]), abs(b[i]));
    for (let i = 0; i < T; i++) { a[i] /= pic; b[i] /= pic; }
    return [a, b];
  }
  B.poste['moteur-charge-d'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = round(borne(valide(o.taux, 48000), 8000, 192000));
      const force = borne(valide(o.force, 1), 0, 1);
      const sel = cle(o.graine, 627) ^ imul(cle(o.variante, 0), 0x9e3779b1);
      const n = taux * 3, gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      const [a, b] = collecteurs(taux, sel);
      const phase = bruit(9, sel) * TAU, phaseT = bruit(17, sel) * TAU;
      // Fréquences de coupure adaptées au taux, sans repliement tonal.
      const coef = f => 1 - exp(-TAU * min(f, .42 * taux) / taux);
      const k0 = coef(210), k1 = coef(1900), k2 = coef(1250), k3 = coef(6600), k4 = coef(5000);
      const turbo = round(min(.36 * taux, 3640 + 140 * bruit(11, sel)) * 3);
      const jeu = .0014 * bruit(12, sel);
      const omega = TAU * turbo / (3 * taux), alpha = sin(omega) / 5;
      const bp = alpha / (1 + alpha), r1 = 2 * cos(omega) / (1 + alpha), r2 = -(1 - alpha) / (1 + alpha);
      let s1 = 0, s2 = 0, turbine1 = 0, turbine2 = 0;
      let bas = 0, corps = 0, medium = 0, aigu = 0, airLisse = 0, cote = 0, sommeG = 0, sommeD = 0;
      // Amorçage périodique des filtres avec la queue exacte du même bruit.
      const amorce = min(n, Math.ceil(14 / k0));
      for (let j = -amorce; j < n; j++) {
        const i = j < 0 ? n + j : j;
        const w = bruit(i, sel ^ 0x42c73b51), s = bruit(i, sel ^ 0x9c5e1d77);
        bas += k0 * (w - bas); corps += k1 * (w - corps);
        medium += k2 * (s - medium); aigu += k3 * (s - aigu);
        airLisse += k3 * (aigu - medium - airLisse);
        cote += k4 * (bruit(i, sel ^ 0x3c2b93a1) - cote);
        const turbine = bp * (s - s2) + r1 * turbine1 + r2 * turbine2;
        s2 = s1; s1 = s; turbine2 = turbine1; turbine1 = turbine;
        if (j < 0) continue;
        const x = i / n, t = TAU * x;
        // 250 cycles sur trois secondes : 10 000 tr/min moyens.
        const derive = .09 * sin(4 * t + phase) + .034 * sin(11 * t - phase);
        const p = 250 * x + derive;
        const l = lecture(a, p), r = lecture(b, p - jeu);
        const pulsation = 1 + .065 * sin(7 * t + phase) + .027 * sin(19 * t);
        const grain = (corps - bas) * (.17 + .065 * (l + r));
        const air = airLisse * (.10 + .14 * force);
        const souffle = sin(TAU * turbo * x + .85 * sin(5 * t + phaseT) + .27 * sin(17 * t))
          * (.037 + .008 * sin(13 * t + phase)) * force;
        const commun = grain + air + souffle + .085 * force * turbine;
        const lateral = .037 * (cote - medium);
        let gl = pulsation * (.64 * l + .46 * r) + commun + lateral;
        let dr = pulsation * (.46 * l + .64 * r) + commun - lateral;
        // Compression douce de la pression dans le collecteur, pas de clipping.
        gl /= 1 + .21 * abs(gl); dr /= 1 + .21 * abs(dr);
        gauche[i] = gl; droite[i] = dr; sommeG += gl; sommeD += dr;
      }
      // Centrage et limitation globale (aucun écrêtage, aucune rampe au raccord).
      const dcG = sommeG / n, dcD = sommeD / n;
      let pic = 0;
      for (let i = 0; i < n; i++) {
        gauche[i] -= dcG; droite[i] -= dcD;
        pic = max(pic, abs(gauche[i]), abs(droite[i]));
      }
      const gain = force * min(1.30, .86 / max(pic, 1e-12));
      for (let i = 0; i < n; i++) { gauche[i] *= gain; droite[i] *= gain; }
      // Choix de l’origine temporelle sur un raccord calme des deux voies.
      // Rotation circulaire, aucune duplication d’échantillon ni fondu.
      let origine = 0, meilleur = abs(gauche[0] - gauche[n - 1]) + abs(droite[0] - droite[n - 1]);
      for (let i = 1; i < min(n, 1024); i++) {
        const ecart = abs(gauche[i] - gauche[i - 1]) + abs(droite[i] - droite[i - 1]);
        if (ecart < meilleur) { origine = i; meilleur = ecart; }
      }
      if (origine) {
        const debutG = gauche.slice(0, origine), debutD = droite.slice(0, origine);
        gauche.copyWithin(0, origine); droite.copyWithin(0, origine);
        gauche.set(debutG, n - origine); droite.set(debutD, n - origine);
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
