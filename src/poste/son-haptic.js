(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const DUREE = .030, FREQUENCE = 80, CRETE = .56;
  const TAU = 2 * Math.PI;

  function empreinte(valeur) {
    if (typeof valeur === 'number' && Number.isFinite(valeur)) valeur = String(valeur);
    if (typeof valeur !== 'string') return 0;
    let h = 2166136261;
    for (let i = 0; i < valeur.length; i++) h = Math.imul(h ^ valeur.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  function fondu(t) {
    // Demi-cosinus : amplitude ET pente nulles au raccord avec le silence.
    return t >= 1 ? 1 : t <= 0 ? 0 : .5 - .5 * Math.cos(Math.PI * t);
  }

  B.poste['son-haptic'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) && o.taux >= 1000 && o.taux <= 384000 ? o.taux : 48000;
      const force = Number.isFinite(o.force) ? Math.min(1, Math.max(0, o.force)) : .65;
      const n = Math.round(DUREE * taux);
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      if (force === 0) return { gauche, droite };

      // La graine et la variante nuancent seulement l'amortissement, pas le pitch.
      // 6,1 à 6,9 ms : une frappe courte, sans claquement aigu ni bruit ajouté.
      const h = (empreinte(o.graine) ^ Math.imul(empreinte(o.variante), 0x9e3779b1)) >>> 0;
      const amortissement = h === 0 ? .0065 : .0061 + .0008 * (h / 4294967295);
      const pas = TAU * FREQUENCE / taux, dernier = (n - 1) / taux;
      let s = 0, c = 0;
      for (let i = 1; i < n - 1; i++) {
        const t = i / taux;
        const e = Math.exp(-t / amortissement) * fondu(t / .0018) * fondu((dernier - t) / .004);
        gauche[i] = e * Math.sin(i * pas);
        droite[i] = e * Math.cos(i * pas);
        s += gauche[i];
        c += droite[i];
      }

      // Choix analytique de phase : intégrale discrète nulle sans filtre ni
      // décalage continu. Le premier lobe pousse positivement le transducteur.
      const norme = Math.hypot(s, c);
      const a = -c / norme, b = s / norme;
      let pic = 0;
      for (let i = 1; i < n - 1; i++) {
        gauche[i] = a * gauche[i] + b * droite[i];
        pic = Math.max(pic, Math.abs(gauche[i]));
      }
      const gain = CRETE * force / pic;
      // Mono centré, deux buffers indépendants ; aucune annulation en mono.
      for (let i = 1; i < n - 1; i++) droite[i] = gauche[i] = gauche[i] * gain;
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
