(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = 2 * Math.PI;
  const DUREE = .040;
  const RMS = .028; // Confirmation discrète, niveau RMS indépendant de force et variante.

  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let n = 2166136261;
      for (let i = 0; i < graine.length; i++) n = Math.imul(n ^ graine.charCodeAt(i), 16777619);
      return n >>> 0;
    }
    return 46;
  }

  // Réponse impulsionnelle d'un passe-bande biquadratique (gain de crête 1).
  function filtre(taux, frequence, q) {
    const w = TAU * frequence / taux;
    const alpha = Math.sin(w) / (2 * q), a = 1 + alpha;
    const b = alpha / a, c = 2 * Math.cos(w) / a, d = (alpha - 1) / a;
    let y1 = 0, y2 = 0;
    return i => {
      const y = (i === 0 ? b : i === 2 ? -b : 0) + c * y1 + d * y2;
      y2 = y1; y1 = y;
      return y;
    };
  }

  const lisse = u => u * u * (3 - 2 * u);

  function correction(t) {
    if (t >= .004) return 0;
    const u = t / .004;
    return 16 * u * u * (1 - u) * (1 - u);
  }

  B.poste['son-clic-doux'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? Math.min(192000, Math.max(8000, Math.round(o.taux))) : 48000;
      const n = Math.round(taux * DUREE);
      const graine = graineEntiere(o.graine);
      const teinte = ((Math.imul(graine ^ (graine >>> 16), 0x85ebca6b) >>> 0) / 4294967296 - .5);
      const direct = filtre(taux, 2000, 3.0);
      const corps = filtre(taux, 1840 + 80 * teinte, 14);
      const queue = filtre(taux, 2080 - 80 * teinte, 43);
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      let somme = 0, poids = 0;
      for (let i = 0; i < n; i++) {
        const t = i / taux;
        const attaque = t < .0003 ? t / .0003 : 1;
        const restant = n - 1 - i;
        const fin = restant < .006 * taux ? restant / (.006 * taux) : 1;
        const env = lisse(attaque) * lisse(fin);
        const v = env * (direct(i) + .70 * corps(i) + 1.05 * queue(i));
        gauche[i] = v;
        somme += gauche[i]; poids += correction(t);
      }
      let energie = 0;
      const dc = somme / poids;
      for (let i = 0; i < n; i++) {
        gauche[i] -= dc * correction(i / taux);
        energie += gauche[i] * gauche[i];
      }
      const gain = RMS / Math.sqrt(energie / n);
      for (let i = 0; i < n; i++) droite[i] = gauche[i] *= gain;
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
