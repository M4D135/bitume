(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = 2 * Math.PI;
  const sin = Math.sin, exp = Math.exp, round = Math.round, min = Math.min;
  const borner = (x, a, b) => Math.min(b, Math.max(a, x));
  const doux = x => x * x * (3 - 2 * x);

  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }

  // Deux porteuses sinusoidales, quinte juste 3:2. Recouvrement doux,
  // attaque et extinction sans saut ; grain par modulation d'amplitude seule.
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const taux = Number.isFinite(o.taux) ? borner(round(o.taux), 8000, 192000) : 48000;
    const force = Number.isFinite(o.force) ? borner(o.force, 0, 1) : .8;
    const variante = Number.isFinite(o.variante) ? ((Math.trunc(o.variante) % 3) + 3) % 3 : 0;
    const fondamentale = [392, 440, 349.228][variante];
    const n = round(taux * .25);
    const gauche = new Float32Array(n), droite = new Float32Array(n);
    if (!force) return { gauche, droite };
    let etat = graineEntiere(o.graine);
    const phase = () => {
      etat = (Math.imul(etat, 1664525) + 1013904223) >>> 0;
      return TAU * etat / 4294967296;
    };
    const p0 = phase(), p1 = phase();
    const pas0 = TAU * fondamentale / taux, pas1 = pas0 * 1.5;
    const grain0 = TAU * 23 / taux, grain1 = TAU * 31 / taux;
    const debut = round(.075 * taux), fin0 = round(.163 * taux);
    const attaque = round(.009 * taux), relache = round(.036 * taux);
    const attaque1 = round(.013 * taux), relache1 = round(.060 * taux);
    let sommeG = 0, sommeD = 0, poids = 0;
    for (let i = 1; i < n - 1; i++) {
      let a = 0, b = 0;
      if (i < fin0) {
        const e = doux(min(1, i / attaque, (fin0 - i) / relache));
        a = .38 * e * exp(-i / (taux * .115)) * sin(pas0 * i) * (1 + .012 * sin(grain0 * i + p0));
      }
      if (i > debut) {
        const j = i - debut;
        const e = doux(min(1, j / attaque1, (n - 1 - i) / relache1));
        b = .40 * e * exp(-j / (taux * .135)) * sin(pas1 * j) * (1 + .012 * sin(grain1 * j + p1));
      }
      const g = gauche[i] = force * (a + .96 * b);
      const d = droite[i] = force * (.96 * a + b);
      sommeG += g; sommeD += d;
      const x = i / (n - 1), w = x * (1 - x);
      poids += w * w;
    }
    // Annulation de la composante continue sans toucher aux extremites nulles.
    const cg = sommeG / poids, cd = sommeD / poids;
    for (let i = 1; i < n - 1; i++) {
      const x = i / (n - 1), w = x * (1 - x), k = w * w;
      gauche[i] -= cg * k; droite[i] -= cd * k;
    }
    return { gauche, droite };
  }

  B.poste['son-valide'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
