(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Interrupteur OFF : choc du mécanisme, butée mate, puis ressort amorti.
  const TAU = 2 * Math.PI;
  const CHOC = .025, DUREE = .085;
  const borner = (x, min, max) => Math.min(max, Math.max(min, x));
  const doux = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };

  function entier(graine, defaut) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return defaut;
  }

  function bruit(graine) {
    let x = graine || 0x6d2b79f5;
    return () => {
      x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
      return (x >>> 0) / 2147483648 - 1;
    };
  }

  // Oscillateur amorti par rotation complexe : aucune trigonométrie par échantillon.
  function mode(hz, amortissement, taux, phase) {
    const r = Math.exp(-1 / (taux * amortissement));
    const a = r * Math.cos(TAU * hz / taux), b = r * Math.sin(TAU * hz / taux);
    let u = Math.cos(phase), v = Math.sin(phase);
    return () => {
      const valeur = v;
      const nu = a * u - b * v;
      v = b * u + a * v; u = nu;
      return valeur;
    };
  }

  function canal(taux, n, graine, variante, cote) {
    const alea = bruit(graine ^ Math.imul(variante + 1, 0x85ebca6b) ^ cote);
    const nuance = (variante % 11) / 10;
    const grave = mode(330 + 30 * nuance, .0055, taux, .30);
    const ressort = mode(800, .0175, taux, .11);
    const boitier = mode(1180 + 70 * nuance, .006, taux, .24);
    const alpha = 1 - Math.exp(-TAU * 1350 / taux);
    const beta = 1 - Math.exp(-TAU * 220 / taux);
    const e = Math.exp(-1 / (.0055 * taux));
    let rapide = 0, lent = 0, enveloppe = 1;
    const sortie = new Float32Array(n);
    const dc = new Float64Array(n);
    let somme = 0, poids = 0;
    for (let i = 0; i < n; i++) {
      const t = i / taux;
      const attaque = doux(t / .00065);
      const fin = doux((n - 1 - i) / (.010 * taux));
      const contact = doux((CHOC - t) / .004);
      rapide += alpha * (alea() - rapide);
      lent += beta * (rapide - lent);
      const impact = contact * (.70 * grave() + .19 * boitier() + .83 * enveloppe * (rapide - lent));
      const signal = attaque * fin * (impact + .43 * ressort());
      sortie[i] = signal;
      const p = attaque * contact;
      dc[i] = p; poids += p; somme += sortie[i];
      enveloppe *= e;
    }
    // Retrait de la composante continue dans le choc seul, sans déformer la queue.
    const biais = somme / poids;
    for (let i = 0; i < n; i++) sortie[i] -= biais * dc[i];
    return sortie;
  }

  B.poste['son-toggle-off'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) && o.taux > 0 ? Math.round(borner(o.taux, 8000, 192000)) : 48000;
      const force = Number.isFinite(o.force) ? borner(o.force, 0, 1) : 1;
      const graine = entier(o.graine, 46), variante = entier(o.variante, 0);
      const n = Math.round(taux * DUREE);
      const gauche = canal(taux, n, graine, variante, 0x14e2b9c3);
      const droite = canal(taux, n, graine, variante, 0xa39cb5ef);
      let crete = 0;
      for (let i = 0; i < n; i++) crete = Math.max(crete, Math.abs(gauche[i]), Math.abs(droite[i]));
      const gain = crete ? .72 * force / crete : 0;
      for (let i = 0; i < n; i++) {
        gauche[i] *= gain; droite[i] *= gain;
      }
      gauche[0] = droite[0] = gauche[n - 1] = droite[n - 1] = 0;
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
