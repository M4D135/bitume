(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Réfraction de l'air chaud, sans émission ni opacité ajoutée.
  // Repère local au capot : x avant, y haut, z droite, origine sur le moteur.
  // Temps en secondes, température en °C, régime en tr/min. Déplacement de
  // l'échantillon de fond en mètres équivalents dans le plan de la caméra.
  const HAUTEUR = .30, RAYON = .16, MAX = .006, TAU = Math.PI * 2;
  const borne = x => Math.max(0, Math.min(1, x));
  function lisse(x) { x = borne(x); return x * x * (3 - 2 * x); }
  function intensite(temperature, regime) {
    if (!Number.isFinite(temperature) || !Number.isFinite(regime)) return 0;
    return lisse((temperature - 40) / 55) * (.16 + .84 * lisse((regime - 600) / 5400));
  }
  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    let s = graineEntiere(o.graine);
    function phase() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) * TAU / 4294967296;
    }
    const a = phase(), b = phase(), c = phase(), d = phase(), e = phase();
    // Calcul stateless : le moteur fournit une paire préallouée (tableau ou
    // Float32Array de longueur >= 2). Aucun état temporel ni allocation ici.
    function evaluer(x, y, z, temps, temperature, regime, sortie) {
      sortie[0] = 0; sortie[1] = 0;
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) ||
          !Number.isFinite(temps) || y <= 0 || y >= HAUTEUR ||
          Math.abs(x) >= RAYON || Math.abs(z) >= RAYON) return sortie;
      const chaleur = intensite(temperature, regime);
      if (chaleur === 0) return sortie;
      const h = y / HAUTEUR;
      const t = (temps % 60) * TAU / 60;
      const rayon = .080 + .055 * h;
      const cx = .012 * h * Math.sin(9 * t - 8 * h + a);
      const cz = .008 * h * Math.sin(8 * t - 9 * h + b);
      const dx = x - cx, dz = z - cz;
      const r2 = (dx * dx + dz * dz) / (rayon * rayon);
      if (r2 >= 1) return sortie;
      const enveloppe = lisse(h / .12) * (1 - lisse((h - .24) / .76)) * (1 - lisse(r2));
      const u = x / .075, v = z / .075;
      const q = 18 * h - 113 * t + 2.5 * u + 1.7 * v + a + .6 * Math.sin(7 * h - 31 * t + v + e);
      const p = 31 * h - 173 * t - 4.1 * u + 2.3 * v + b;
      const w = 49 * h - 251 * t + 6.7 * u - 3.2 * v + c;
      const amplitude = MAX * chaleur * enveloppe;
      sortie[0] = amplitude * (.44 * Math.sin(q) + .24 * Math.sin(p) + .17 * Math.sin(w));
      sortie[1] = amplitude * (.26 * Math.sin(q + d) + .15 * Math.sin(p + e) + .10 * Math.sin(w + d));
      return sortie;
    }
    return Object.freeze({ evaluer, intensite, hauteur: HAUTEUR, rayon: RAYON, amplitudeMax: MAX });
  }
  B.poste['calode-moteur'] = Object.freeze({ creer, intensite });
})(globalThis.BITUME = globalThis.BITUME || {});
