(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // x avant, z droite, t en secondes, vitesse en m/s, direction en radians
  // depuis +x vers +z. Tous les modes sont transportés avec le vent moyen.
  const TAU = 2 * Math.PI, DUREE = 600;
  // Harmonique temporelle, longueur d'onde transversale signée (m),
  // amplitudes longitudinale et latérale, forme de la rafale.
  const MODES = [
    [13, 510, .15, .035, .32], [19, -240, .13, -.045, .25],
    [29, 118, .11, .065, .18], [43, -98, .075, .060, .12],
    [71, 48, .055, -.055, 0], [113, -37, .040, .045, 0],
    [191, 23, .025, -.035, 0], [307, -17, .015, .025, 0]
  ];
  const fini = (v, defaut) => Number.isFinite(v) ? v : defaut;
  const vitesseValide = v => Math.min(Number.MAX_VALUE / 4, Math.max(0, fini(v, 0)));
  const rafalesValides = r => Math.max(0, Math.min(1, fini(r, .65)));
  function graineEntiere(graine) {
    if (Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 1;
  }
  function phase(graine, indice) {
    let h = (graine + Math.imul(indice + 1, 0x9e3779b9)) | 0;
    h = Math.imul(h ^ h >>> 16, 0x21f0aaad);
    h = Math.imul(h ^ h >>> 15, 0x735a2d97);
    return TAU * ((h ^ h >>> 15) >>> 0) / 4294967296;
  }
  // Réduction de phase par coordonnée : évite le débordement même loin
  // de l'origine, sans découper le champ en cellules à bords discontinus.
  function angle(position, k) {
    if (k === 0) return 0;
    const produit = position * k;
    return Number.isFinite(produit) ? produit % TAU : (position % (TAU / Math.abs(k))) * k;
  }

  function calcul(x, z, t, v, cx, cz, r, graine, sortie, coefficients) {
    const baseForce = v / (v + 20);
    // Sous 0,1 m/s pas de structures advectées ; transition C1 jusqu'à
    // 0,5 m/s, sans fréquence spatiale singulière lorsque v tend vers zéro.
    const calme = Math.min(1, Math.max(0, (v - .1) / .4));
    const gain = r * calme * calme * (3 - 2 * calme);
    let longitudinal = 0, lateral = 0, finLong = 0, finLat = 0;
    if (gain > 0) {
      x = fini(x, 0); z = fini(z, 0); t = fini(t, 0) % DUREE;
      const horloge = TAU * t / DUREE;
      for (let i = 0; i < MODES.length; i++) {
        const m = MODES[i], n = m[0];
        const k = TAU * n / DUREE / v, q = TAU / m[1];
        const kx = coefficients ? coefficients[3*i] : k*cx - q*cz;
        const kz = coefficients ? coefficients[3*i+1] : k*cz + q*cx;
        const p = angle(x, kx) + angle(z, kz) - n*horloge
          + (coefficients ? coefficients[3*i+2] : phase(graine, i));
        const c = Math.cos(p), s = Math.sin(p);
        // Deuxième harmonique sans composante continue : crêtes plus
        // brèves et plus marquées que les accalmies, sans seuil ni clamp.
        const u = m[2] * ((1-m[4])*c + m[4]*(2*c*c-1)), w = m[3] * s;
        if (i < 4) { longitudinal += u; lateral += w; }
        else { finLong += u; finLat += w; }
      }
    }
    // Les petites turbulences se renforcent au passage des rafales.
    // Les fréquences des deux bandes sont disjointes (y compris les
    // harmoniques doubles) : leurs produits ont eux aussi une moyenne nulle.
    const enveloppe = 1 + .85 * longitudinal;
    const variation = gain * (longitudinal + enveloppe * finLong);
    const u = v * (1 + variation), w = v * gain * (lateral + enveloppe * finLat);
    sortie.vx = u*cx - w*cz;
    sortie.vz = u*cz + w*cx;
    // Intensité longitudinale normalisée, et non norme du vecteur :
    // elle aussi conserve exactement sa moyenne sur toute fenêtre de 600 s.
    sortie.force = baseForce + baseForce*(1-baseForce)*variation;
    return sortie;
  }

  function champ(x, z, t, options, sortie) {
    const o = options && typeof options === 'object' ? options : null;
    const v = vitesseValide(o?.vitesse), d = fini(o?.direction, 0) % TAU;
    return calcul(x, z, t, v, Math.cos(d), Math.sin(d), rafalesValides(o?.rafales),
      graineEntiere(o?.graine), sortie || { vx: 0, vz: 0, force: 0 }, null);
  }

  // Pour le rendu : options capturées et coefficients préparés une seule
  // fois. Le résultat par défaut est réutilisé à chaque échantillonnage.
  // Fournir un objet de sortie distinct pour conserver plusieurs résultats.
  function creer(options) {
    const o = options && typeof options === 'object' ? options : null;
    const v = vitesseValide(o?.vitesse), d = fini(o?.direction, 0) % TAU;
    const cx = Math.cos(d), cz = Math.sin(d), r = rafalesValides(o?.rafales);
    const graine = graineEntiere(o?.graine), coefficients = new Float64Array(3*MODES.length);
    for (let i = 0; i < MODES.length; i++) {
      const m = MODES[i], k = v > .1 ? TAU*m[0]/DUREE/v : 0, q = TAU/m[1];
      coefficients[3*i] = k*cx - q*cz;
      coefficients[3*i+1] = k*cz + q*cx;
      coefficients[3*i+2] = phase(graine, i);
    }
    const tampon = { vx: 0, vz: 0, force: 0 };
    return {
      champ(x, z, t, sortie = tampon) {
        return calcul(x, z, t, v, cx, cz, r, graine, sortie, coefficients);
      }
    };
  }
  B.poste['vent-champ'] = { champ, creer };
})(globalThis.BITUME = globalThis.BITUME || {});
