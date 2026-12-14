(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, DUREE = 10, TAILLE = 2048;
  const { sin, floor, min, max, round, ceil, exp, sqrt, pow, abs, imul } = Math;
  const borner = (x, a, b) => min(b, max(a, x));
  function graineEntiere(x) {
    if (typeof x === 'number' && Number.isFinite(x)) return x >>> 0;
    if (typeof x !== 'string') return 46;
    let h = 2166136261;
    for (let i = 0; i < x.length; i++) h = imul(h ^ x.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function melanger(x) {
    x = imul(x ^ (x >>> 16), 0x7feb352d);
    x = imul(x ^ (x >>> 15), 0x846ca68b);
    return (x ^ (x >>> 16)) >>> 0;
  }
  const bruit = (i, g) => melanger(i ^ g) / 2147483648 - 1;
  const lisse = u => u * u * (3 - 2 * u);
  const integrale = u => u * u * u * (1 - .5 * u);
  // Deux tours de vilebrequin par cycle : douze combustions, six par banc.
  // Les collecteurs ont des phases et amplitudes légèrement dissymétriques.
  function tables(g, limite) {
    const a = new Float32Array(TAILLE), b = new Float32Array(TAILLE);
    const c = new Float32Array(TAILLE), d = new Float32Array(TAILLE);
    const harmoniques = [];
    for (let h = 1; h <= min(120, limite); h++) {
      const bord = borner((limite - h) / 4, 0, 1);
      const banc = h % 6 === 0;
      const commun = h % 12 === 0;
      const phase = bruit(h, g) * .17 - .24 * sqrt(h / 6);
      const corps = bord * (commun ? .52 / pow(h / 12, 1.65) : banc ? .25 / (h / 6) : h === 3 ? .085 : h <= 2 ? .05 / h : .009 / sqrt(h));
      const aigu = bord * (commun ? .45 / pow(h / 12, .92) : banc ? .14 / pow(h / 6, .9) : .014 / sqrt(h));
      harmoniques.push([h, phase, corps, aigu, 1 + .055 * bruit(h, g ^ 0xabc123)]);
    }
    for (let i = 0; i < TAILLE; i++) {
      const p = i * TAU / TAILLE;
      let x = 0, y = 0, z = 0, w = 0;
      for (const [h, phase, corps, aigu, asym] of harmoniques) {
        const l = sin(h * p + phase);
        const r = sin(h * (p + TAU / 12) + phase + .085 * sqrt(h / 12)) * asym;
        x += corps * l; y += corps * r;
        z += aigu * l; w += aigu * r;
      }
      a[i] = .83 * x + .17 * y; b[i] = .83 * y + .17 * x;
      c[i] = .79 * z + .21 * w; d[i] = .79 * w + .21 * z;
    }
    return [a, b, c, d];
  }
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const taux = Number.isFinite(o.taux) ? round(borner(o.taux, 8000, 192000)) : 48000;
    const force = Number.isFinite(o.force) ? borner(o.force, 0, 1) : 1;
    const g = melanger(graineEntiere(o.graine) ^ melanger(graineEntiere(o.variante)));
    const n = taux * DUREE, gauche = new Float32Array(n), droite = new Float32Array(n);
    if (!force) return { gauche, droite };
    // Le nombre total de cycles est entier : aucun fondu ni interruption du moteur.
    const ralenti = 8.5, aire = 4.375;
    const cible = 65 + 2.5 * bruit(9, g);
    const total = round(DUREE * ralenti + aire * (cible - ralenti));
    const delta = (total - DUREE * ralenti) / aire;
    const [a, b, c, d] = tables(g, floor(.43 * taux / (ralenti + delta + 1)));
    const phase0 = .5 * (1 + bruit(11, g));
    const k1 = 1 - exp(-TAU * 450 / taux), k2 = 1 - exp(-TAU * 3600 / taux);
    let bas = 0, haut = 0, autre = 0;
    // Initialisation circulaire du bruit filtré (80 ms, bien au-delà des constantes RC).
    for (let i = -ceil(.08 * taux); i < 0; i++) {
      const x = bruit(n + i, g), y = bruit(n + i, g ^ 0x13198a2e);
      bas += k1 * (x - bas); haut += k2 * (x - haut); autre += k2 * (y - autre);
    }
    for (let i = 0; i < n; i++) {
      const t = i / taux;
      let regime = 0, somme = 0, charge = 0;
      if (t >= 9.25) somme = aire;
      else if (t >= 5.25) {
        const u = (t - 5.25) / 4;
        regime = 1 - lisse(u); somme = 2.375 + 4 * (u - integrale(u));
        charge = .18 * (1 - lisse(u));
      } else if (t >= 5) {
        regime = 1; somme = 2.125 + t - 5; charge = 1 - .82 * lisse((t - 5) / .25);
      } else if (t >= .75) {
        const u = (t - .75) / 4.25;
        regime = lisse(u); somme = 4.25 * integrale(u); charge = lisse(min(1, u * 3));
      }
      const p = phase0 + ralenti * t + delta * somme + .003 * sin(TAU * .7 * t) + .0018 * sin(TAU * 7.3 * t);
      const pos = (p - floor(p)) * TAILLE;
      const j = pos | 0, k = (j + 1) & (TAILLE - 1), f = pos - j;
      const x = a[j] + (a[k] - a[j]) * f, y = b[j] + (b[k] - b[j]) * f;
      const z = c[j] + (c[k] - c[j]) * f, w = d[j] + (d[k] - d[j]) * f;
      // Réflexions courtes des deux collecteurs : délai quasi constant en secondes.
      const retard = p - .0032 * (ralenti + delta * regime);
      const rp = (retard - floor(retard)) * TAILLE;
      const ri = rp | 0, rj = (ri + 1) & (TAILLE - 1), rf = rp - ri;
      const echoG = b[ri] + (b[rj] - b[ri]) * rf;
      const echoD = a[ri] + (a[rj] - a[ri]) * rf;
      const blanc = bruit(i, g), blanc2 = bruit(i, g ^ 0x13198a2e);
      bas += k1 * (blanc - bas); haut += k2 * (blanc - haut); autre += k2 * (blanc2 - autre);
      const brillant = .16 + .66 * charge + .12 * regime;
      const volume = .30 + .46 * charge + .22 * regime;
      const souffle = .035 + .085 * regime + .04 * charge;
      const commun = .055 * bas + souffle * (haut - bas);
      gauche[i] = volume * (.88 * (x + (z - x) * brillant) + .12 * echoG) + commun + .025 * haut;
      droite[i] = volume * (.88 * (y + (w - y) * brillant) + .12 * echoD) + .85 * commun + .025 * autre;
    }
    // Combustions résiduelles à la coupure de charge : attaques courtes,
    // résonance des collecteurs et composante granuleuse. Rien au raccord.
    let t = 5.27;
    for (let e = 0; e < 16; e++) {
      t += .115 + .22 * (.5 + .5 * bruit(e + 31, g));
      if (t > 8.85) break;
      const depart = round(t * taux), longueur = round((.038 + .042 * (.5 + .5 * bruit(e + 90, g))) * taux);
      const amplitude = (.24 + .16 * (.5 + .5 * bruit(e + 80, g))) * (1 - .58 * (t - 5.27) / 3.6);
      const pan = .25 * bruit(e + 71, g), freq = 105 + 85 * (.5 + .5 * bruit(e + 63, g));
      let filtre = 0, grave = 0;
      for (let j = 0; j < longueur; j++) {
        const s = j / taux, u = j / longueur;
        const impulsion = bruit(j, g ^ melanger(e + 200));
        filtre += k2 * (impulsion - filtre); grave += k1 * (impulsion - grave);
        const env = lisse(min(1, s / .0012)) * exp(-6 * u) * lisse(min(1, (1 - u) * 8));
        const v = amplitude * env * (.52 * sin(TAU * freq * s) + .21 * sin(TAU * freq * 2.73 * s) + 1.25 * (filtre - grave));
        gauche[depart + j] += v * (1 + pan); droite[depart + j] += v * (1 - pan);
      }
    }
    let mg = 0, md = 0;
    for (let i = 0; i < n; i++) { mg += gauche[i]; md += droite[i]; }
    mg /= n; md /= n;
    let pic = 0;
    for (let i = 0; i < n; i++) pic = max(pic, abs(gauche[i] - mg), abs(droite[i] - md));
    const gain = force * min(1, .84 / (pic || 1));
    for (let i = 0; i < n; i++) { gauche[i] = (gauche[i] - mg) * gain; droite[i] = (droite[i] - md) * gain; }
    return { gauche, droite };
  }
  B.poste['souffle-atmo'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
