(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const { imul, sin, cos, exp, min, max, abs, floor, round } = Math;
  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let n = 2166136261;
      for (let i = 0; i < graine.length; i++) n = imul(n ^ graine.charCodeAt(i), 16777619);
      return n >>> 0;
    }
    return 46;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = imul(s ^ (s >>> 15), 1 | s);
      t ^= t + imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const borne = (x, a, b) => min(b, max(a, x));
  const nombre = (x, repli) => typeof x === 'number' && Number.isFinite(x) ? x : repli;

  B.poste['son-rotate'] = {
    // Une seconde de rotation constante. force = vitesse normalisée ; 0 = arrêt.
    // variante est une graine de timbre (nombre ou chaîne), pas un second tempo.
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = round(borne(nombre(o.taux, 48000), 8000, 192000));
      const force = borne(nombre(o.force, .5), 0, 1);
      const gauche = new Float32Array(taux), droite = new Float32Array(taux);
      const crans = force > 0 ? max(1, round(30 * force)) : 0;
      if (!crans) return { gauche, droite };
      const r = alea(graineEntiere(o.graine) ^ imul(graineEntiere(o.variante), 0x9e3779b1));
      const n = round(.008 * taux);
      const da = exp(-1 / (taux * .00165)), db = exp(-1 / (taux * .0009));
      const dc = exp(-1 / (taux * .00055)), dp = exp(-1 / (taux * .0006));
      const wa = da * da, wb = db * db, wc = dc * dc, wp = dp * dp;
      const filtre = 1 - exp(-TAU * min(5400, .28 * taux) / taux);
      const filtreCorps = 1 - exp(-TAU * 900 / taux);
      const kp = 2 * dp * cos(TAU * 510 / taux);
      const fenetre = new Float64Array(n), correctif = new Float64Array(n);
      let poids = 0;
      for (let i = 1; i < n - 1; i++) {
        const t = i / taux;
        const bord = min(1, t / .00022, (n - 1 - i) / (.0012 * taux));
        fenetre[i] = .5 - .5 * cos(Math.PI * bord);
        correctif[i] = fenetre[i] * exp(-t / .0018);
        poids += correctif[i];
      }
      for (let k = 0; k < crans; k++) {
        const debut = floor(k * taux / crans);
        const f = (1000 + 1750 * force) * (.985 + .03 * r());
        const f2 = f * 1.67, f3 = f * 2.37;
        // Atténuer les modes trop proches de Nyquist plutôt que les rabattre.
        const a2 = .34 * borne((.44 * taux - f2) / (.10 * taux), 0, 1);
        const a3 = .19 * borne((.44 * taux - f3) / (.10 * taux), 0, 1);
        const gain = (.28 + .24 * force) * (.91 + .09 * r());
        const pan = .045 * (r() - .5);
        // Résonateurs amortis récursifs : sinus calculés seulement à l'attaque.
        const ka = 2 * da * cos(TAU * f / taux), kb = 2 * db * cos(TAU * f2 / taux);
        const kc = 2 * dc * cos(TAU * f3 / taux);
        let a = da * sin(TAU * f / taux), a0 = 0;
        let b = a2 * db * sin(TAU * f2 / taux), b0 = 0;
        let c = a3 * dc * sin(TAU * f3 / taux), c0 = 0;
        let appui = .16 * dp * sin(TAU * 510 / taux), p0 = 0;
        let bruit = 0, corps = 0, sommeG = 0, sommeD = 0, amortissement = dc;
        for (let i = 1; i < n - 1; i++) {
          const e = fenetre[i];
          bruit += filtre * (2 * r() - 1 - bruit);
          corps += filtreCorps * (bruit - corps);
          const d = (bruit - corps) * .48 * amortissement;
          const g = gain * e * ((a + b + c + appui) * (1 - pan) + d);
          const h = gain * e * ((a + .94 * b + 1.04 * c + appui) * (1 + pan) + .92 * d);
          gauche[debut + i] = g; droite[debut + i] = h;
          sommeG += gauche[debut + i]; sommeD += droite[debut + i];
          let suivant = ka * a - wa * a0; a0 = a; a = suivant;
          suivant = kb * b - wb * b0; b0 = b; b = suivant;
          suivant = kc * c - wc * c0; c0 = c; c = suivant;
          suivant = kp * appui - wp * p0; p0 = appui; appui = suivant;
          amortissement *= dc;
        }
        // Correction de moyenne pondérée ; les extrémités restent nulles.
        let crete = 0;
        for (let i = 1; i < n - 1; i++) {
          gauche[debut + i] -= sommeG / poids * correctif[i];
          droite[debut + i] -= sommeD / poids * correctif[i];
          crete = max(crete, abs(gauche[debut + i]), abs(droite[debut + i]));
        }
        // Marge garantie sans écrêtage : même facteur pour les deux voies.
        if (crete > .82) {
          const facteur = .82 / crete;
          for (let i = 1; i < n - 1; i++) {
            gauche[debut + i] *= facteur; droite[debut + i] *= facteur;
          }
        }
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
