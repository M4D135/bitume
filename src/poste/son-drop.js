(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const { sin, exp, min, max, abs, imul, PI } = Math;
  const TAU = 2 * PI;
  const borner = (v, bas, haut) => min(haut, max(bas, v));
  const fini = (v, defaut) => typeof v === 'number' && Number.isFinite(v) ? v : defaut;

  function graineEntiere(graine, defaut) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return defaut;
  }

  function creer(options) {
    options = options && typeof options === 'object' ? options : {};
    const taux = Math.round(borner(fini(options.taux, 48000), 8000, 192000));
    const force = borner(fini(options.force, 1), 0, 1);
    const n = Math.round(taux * .060);
    const gauche = new Float32Array(n), droite = new Float32Array(n);
    if (force === 0) return { gauche, droite };

    let etat = (graineEntiere(options.graine, 46) ^ imul(graineEntiere(options.variante, 0), 0x9e3779b9)) >>> 0;
    function bruit() {
      etat = (etat + 0x6d2b79f5) >>> 0;
      let v = imul(etat ^ (etat >>> 15), 1 | etat);
      v ^= v + imul(v ^ (v >>> 7), 61 | v);
      return ((v ^ (v >>> 14)) >>> 0) / 2147483648 - 1;
    }

    const amortissement = .0145 + .0015 * bruit();
    const phase = .20 * bruit();
    const phaseClick = .35 * bruit();
    const coefficient = 1 - exp(-TAU * 1300 / taux);
    const fin = (n - 1) / taux;
    let filtre = 0, sommeG = 0, sommeD = 0, sommeFenetre = 0;
    const pas = 1 / taux;
    for (let i = 1; i < n - 1; i++) {
      const t = i * pas;
      const attaque = sin(PI * .5 * min(1, t / .0011)) ** 2;
      const attaqueClick = sin(PI * .5 * min(1, t / .00030)) ** 2;
      const queue = sin(PI * .5 * min(1, (fin - t) / .008)) ** 2;
      const env = attaque * exp(-t / amortissement) * queue;
      const envClick = attaqueClick * exp(-t / .00165) * queue;
      const blanc = bruit();
      filtre += coefficient * (blanc - filtre);
      const grain = blanc - filtre;
      const corps = env * (.68 * sin(TAU * 150 * t + phase) + .055 * sin(TAU * 300 * t + .5));
      const contact = envClick * (.21 * sin(TAU * 2000 * t + phaseClick) + .022 * grain);
      const cote = envClick * .008 * bruit();
      gauche[i] = corps + contact + cote;
      droite[i] = corps + contact - cote;
      sommeG += gauche[i];
      sommeD += droite[i];
      sommeFenetre += env;
    }

    // Compense le résidu continu avec une fenêtre lisse, jamais un décalage
    // constant qui réintroduirait un saut aux extrémités du tampon.
    const dcG = sommeG / sommeFenetre, dcD = sommeD / sommeFenetre;
    let crete = 0;
    for (let i = 1; i < n - 1; i++) {
      const t = i * pas;
      const fenetre = sin(PI * .5 * min(1, t / .0011)) ** 2 *
        sin(PI * .5 * min(1, (fin - t) / .008)) ** 2 * exp(-t / amortissement);
      gauche[i] -= dcG * fenetre;
      droite[i] -= dcD * fenetre;
      crete = max(crete, abs(gauche[i]), abs(droite[i]));
    }
    const gain = force * min(1, .86 / crete);
    for (let i = 1; i < n - 1; i++) {
      gauche[i] *= gain;
      droite[i] *= gain;
    }
    return { gauche, droite };
  }

  B.poste['son-drop'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
