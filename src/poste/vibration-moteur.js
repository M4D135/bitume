(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = 2 * Math.PI;
  const MAX = .002; // Rayon maximal de déplacement en mètres.
  const RPM_MAX = 12000;
  const borne = (v, min, max) => Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min;
  const tour = v => Number.isFinite(v) ? v - Math.floor(v) : 0;

  // Phase vilebrequin en tours. Intégration trapézoïdale, y compris pendant
  // une accélération ; ne jamais déduire la phase du régime instantané * temps.
  function avancer(phase, regime, dt, precedent = regime) {
    const r = borne(regime, 0, 30000);
    const p = borne(precedent, 0, 30000);
    return tour(tour(phase) + tour((r + p) / 120 * borne(dt, 0, 86400)));
  }

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const limite = Number.isFinite(o.regimeMax) && o.regimeMax > 0 ? borne(o.regimeMax, 1, 30000) : RPM_MAX;
    const graine = Number.isFinite(o.graine) ? o.graine >>> 0 : 0;
    const decalage = (Math.imul(graine ^ 0x9e3779b9, 0x85ebca6b) >>> 0) / 4294967296 * TAU;

    // Écrit [x avant, y haut, z droite] dans un tampon fourni par l'appelant.
    // Phase en tours, régime en tr/min, charge normalisée ; aucun état caché.
    // Excitations 1x, 2x, 6x (allumages V12 quatre temps), 12x.
    function evaluer(phase, regime, sortie, charge = 1, cadence = Infinity) {
      const r = borne(regime, 0, 30000);
      if (r === 0) {
        sortie[0] = sortie[1] = sortie[2] = 0;
        return sortie;
      }
      const u = Math.min(1, r / limite);
      const c = borne(charge, 0, 1);
      // Montée progressive du régime, légère vibration au ralenti, charge modulante.
      const a = MAX * (.08 + .92 * Math.pow(u, .65)) * (.35 + .65 * c);
      const t = TAU * tour(phase) + decalage;
      // Filtre facultatif de restitution : fréquence de Nyquist de la cadence
      // en images/s. Sans cadence, restitue les harmoniques physiques.
      const q = Number.isFinite(cadence) && cadence > 0 ? r / 30 / cadence : 0;
      const f1 = 1 / (1 + q * q), f2 = 1 / (1 + 4 * q * q);
      const f6 = 1 / (1 + 36 * q * q), f12 = 1 / (1 + 144 * q * q);
      const s1 = f1 * Math.sin(t), c1 = f1 * Math.cos(t);
      const s2 = f2 * Math.sin(2 * t + .42), c2 = f2 * Math.cos(2 * t + .42);
      const s6 = f6 * Math.sin(6 * t - .31), c6 = f6 * Math.cos(6 * t - .31);
      const s12 = f12 * Math.sin(12 * t + .67), c12 = f12 * Math.cos(12 * t + .67);
      const x = .42 * s1 + .11 * c2 + .09 * s6 + .025 * c12;
      const y = .57 * c1 + .15 * s2 + .12 * c6 + .035 * s12;
      const z = .21 * s1 - .08 * c1 + .08 * c2 - .05 * s6 + .02 * c12;
      const gain = a * Math.min(1.2, 1 / Math.hypot(x, y, z));
      sortie[0] = gain * x;
      sortie[1] = gain * y;
      sortie[2] = gain * z;
      return sortie;
    }

    return { avancer, evaluer };
  }

  const defaut = creer();
  B.poste['vibration-moteur'] = { creer, avancer, evaluer: defaut.evaluer };
})(globalThis.BITUME = globalThis.BITUME || {});
