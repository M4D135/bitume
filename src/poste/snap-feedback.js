(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Temps en ms depuis l'accrochage, image = indice RÉEL de rendu depuis
  // l'accrochage (0, 1, 2...). Le flash blanc est une opacité d'overlay.
  // Particules : x, y (pixels relatifs au centre de la cible), rayon, opacité.
  const DUREE = 100;
  const NOMBRE = 4;
  const BORNE = 1000000;
  const dimension = v => Number.isFinite(v) ? Math.min(BORNE, Math.max(0, v)) : 0;

  function graineEntiere(graine) {
    if (Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let n = 2166136261;
      for (let i = 0; i < graine.length; i++) n = Math.imul(n ^ graine.charCodeAt(i), 16777619);
      return n >>> 0;
    }
    return 52;
  }

  function flash(image) {
    return image === 0 ? .58 : image === 1 ? .20 : 0;
  }

  function echelle(tempsMs) {
    if (!Number.isFinite(tempsMs) || tempsMs < 0 || tempsMs >= DUREE) return 1;
    const u = tempsMs / DUREE;
    // Rebond initial +5 %, retour amorti C1 à la taille nominale.
    return 1 + .05 * (1 - u) * (1 - u) * (1 + u);
  }

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    let s = graineEntiere(o.graine);
    function tirage() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    const directions = new Float32Array(NOMBRE * 4);
    for (let i = 0; i < NOMBRE; i++) {
      // Un éclat par quadrant, jamais une pluie de confettis.
      const a = (i + .5) * Math.PI / 2 + (tirage() - .5) * .28;
      const j = i * 4;
      directions[j] = Math.cos(a);
      directions[j + 1] = Math.sin(a);
      directions[j + 2] = 6 + 3 * tirage();
      directions[j + 3] = 1.15 + .45 * tirage();
    }
    return { flash: 0, echelle: 1, actif: false, nombreParticules: 0,
      particules: new Float32Array(NOMBRE * 4), directions };
  }

  // Échantillonnage sans historique ni allocation. Seul le tampon fourni
  // est écrit : appels hors ordre, rejeu et cibles concurrentes indépendants.
  // L'appelant incrémente image une fois par présentation, pas par simulation.
  // Couleur flash : RGB linéaire [1,1,1] ; éclats blanc chaud [1,.82,.52].
  function evaluer(etat, tempsMs, image, largeur, hauteur) {
    const valide = Number.isFinite(tempsMs) && tempsMs >= 0;
    etat.flash = valide ? flash(image) : 0;
    etat.echelle = echelle(tempsMs);
    const anime = valide && tempsMs < DUREE;
    etat.actif = anime || etat.flash > 0;
    const p = etat.particules, d = etat.directions;
    if (!anime) {
      etat.nombreParticules = 0;
      p.fill(0);
      return etat;
    }
    const u = tempsMs / DUREE;
    const reste = 1 - u;
    const avance = 1 - reste * reste;
    const demiL = dimension(largeur) * etat.echelle * .5;
    const demiH = dimension(hauteur) * etat.echelle * .5;
    const opacite = .62 * Math.min(1, u * 12) * reste * reste;
    etat.nombreParticules = NOMBRE;
    for (let j = 0; j < NOMBRE * 4; j += 4) {
      const dx = d[j], dy = d[j + 1];
      // Origine près de chacun des quatre coins de la cible redimensionnée.
      const distance = 1.5 + d[j + 2] * avance;
      p[j] = Math.sign(dx) * demiL + dx * distance;
      p[j + 1] = Math.sign(dy) * demiH + dy * distance;
      p[j + 2] = d[j + 3] * (.6 + .4 * reste);
      p[j + 3] = opacite;
    }
    return etat;
  }

  B.poste['snap-feedback'] = { creer, flash, echelle, evaluer };
})(globalThis.BITUME = globalThis.BITUME || {});
