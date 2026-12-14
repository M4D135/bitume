(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Nappes de poussière et de brume éclairées par les trouées de canopée.
  // Repère FERRO, mètres. Soleil = vecteur vers l'astre ; position = origine
  // haute du rayon, direction = propagation des photons, largeur = largeur totale.
  // Pas de raycast : les fenêtres du feuillage sont approximées par cinq bouquets.
  const N = 14, PERIODE_U = 68, PERIODE_V = 48, TAU = 2 * Math.PI;
  const U = [35, 38, 40, 48, 51, 53, 56, 59, 61, 64, 69, 72, 75, 79];
  const V = [-24, -23, -22, -15, -14, -12, -10, -8, -6, -5, 1, 3, 5, 8];
  const O = [.16, .19, .23, .36, .51, .65, .86, 1, .77, .62, .43, .29, .32, .20];
  const borne = (v, a, b) => Math.min(b, Math.max(a, v));
  const fini = (v, def) => Number.isFinite(v) ? v : def;
  function lisse(a, b, x) {
    const t = borne((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h = 2166136261;
      for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function bruit(g, i, canal) {
    let h = (g ^ Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(canal + 1, 0x85ebca6b)) >>> 0;
    h = Math.imul(h ^ h >>> 16, 0x7feb352d);
    h = Math.imul(h ^ h >>> 15, 0x846ca68b);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  }
  // Sélection périodique d'une trouée fixe dans le monde, et non dans l'écran.
  // Au changement de période la nappe est déjà invisible des deux côtés.
  function proche(ancre, cible, periode) {
    return ancre + periode * Math.floor((cible - ancre) / periode + .5);
  }
  function composante(v, k, nom, def) {
    return v ? fini(v[k], fini(v[nom], def)) : def;
  }

  function creer() {
    // Pool privé : seule cette fabrique alloue. Un appel de calculer écrase
    // toutes les valeurs ; copier si l'on souhaite conserver une image ancienne.
    const nappes = [];
    for (let i = 0; i < N; i++) nappes.push({
      position: [0, 0, 0], direction: [0, -1, 0], longueur: 0, largeur: 0, opacite: 0
    });
    function calculer(o) {
      const s0 = o && o.soleil;
      const s = s0 && (s0.sunDirection || s0.direction || s0);
      let sx = composante(s, 0, 'x', -.78), sy = composante(s, 1, 'y', .245), sz = composante(s, 2, 'z', -.576);
      const echelle = Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz));
      if (echelle > 0) { sx /= echelle; sy /= echelle; sz /= echelle; }
      else { sx = -1; sy = .245 / .78; sz = -.576 / .78; }
      const norme = Math.hypot(sx, sy, sz);
      sx /= norme; sy /= norme; sz /= norme;
      const h = Math.hypot(sx, sz);
      const ux = h > 1e-8 ? sx / h : -1, uz = h > 1e-8 ? sz / h : 0;
      const vx = -uz, vz = ux;
      const c0 = o && o.camera;
      const c = c0 && (c0.pos || c0.position || c0);
      const cx = borne(composante(c, 0, 'x', 0), -1e8, 1e8);
      const cz = borne(composante(c, 2, 'z', 0), -1e8, 1e8);
      const cu = cx * ux + cz * uz, cv = cx * vx + cz * vz;
      const sol = borne(fini(c0 && c0.altitudeSol, 0), -1e5, 1e5);
      const g = graineEntiere(o && o.graine);
      const t = borne(fini(o && o.temps, 0), -1e8, 1e8);
      const jour = lisse(.006, .075, sy) * (1 - lisse(.40, .78, sy));
      const cibleU = cu + 53, cibleV = cv - 8;
      for (let i = 0; i < N; i++) {
        const a = bruit(g, i, 0), b = bruit(g, i, 1), d = bruit(g, i, 2);
        const f = bruit(g, i, 3), phase = TAU * bruit(g, i, 4), poussiere = bruit(g, i, 5);
        const pu = proche(U[i] + (a - .5) * 5, cibleU, PERIODE_U);
        const pv = proche(V[i] + (b - .5) * 2.4, cibleV, PERIODE_V);
        const haut = 8.8 + 4.2 * d + 2.0 * (1 - lisse(-24, -12, V[i]));
        const n = nappes[i];
        n.position[0] = ux * pu + vx * pv;
        n.position[1] = sol + haut;
        n.position[2] = uz * pu + vz * pv;
        n.direction[0] = -sx; n.direction[1] = -sy; n.direction[2] = -sz;
        n.longueur = Math.min(27 + 32 * f, (haut - .35) / Math.max(.035, sy));
        n.largeur = .65 + 2.30 * b * b + 1.15 * O[i];
        const bordU = 1 - lisse(25, PERIODE_U * .5, Math.abs(pu - cibleU));
        const bordV = 1 - lisse(17, PERIODE_V * .5, Math.abs(pv - cibleV));
        const rythme = 1 + .10 * Math.sin(.37 * t + phase) + .045 * Math.sin(.81 * t + 2 * phase);
        const trouee = (.045 + .14 * Math.pow(poussiere, 1.35)) * O[i] * (.72 + .28 * b);
        n.opacite = borne(trouee * rythme * jour * bordU * bordV, 0, .24);
      }
      return nappes;
    }
    return { calculer };
  }
  const instance = creer();
  B.poste['rayons-soleil-d'] = { creer, calculer: instance.calculer };
})(globalThis.BITUME = globalThis.BITUME || {});
