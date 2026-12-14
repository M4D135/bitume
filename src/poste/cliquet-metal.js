(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = 2 * Math.PI, DUREE = 12;
  const borner = (x, a, b) => Math.min(b, Math.max(a, x));
  function entier(v, defaut) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    if (typeof v === 'string') {
      let h = 2166136261;
      for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return defaut;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Résonances non harmoniques : tôle, attaches et carter, sans note musicale.
  const FREQUENCES = [680, 1350, 2480, 3670, 5420, 7130];
  const POIDS = [.32, .59, .80, .53, .28, .15];
  const AMORTIS = [.010, .013, .008, .006, .0045, .003];

  B.poste['cliquet-metal'] = {
    // Force = température normalisée : à zéro, pas de dilatation active.
    // Fenêtre de 12 s, sans cadence régulière. Variante = signature du métal.
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) && o.taux >= 8000 && o.taux <= 192000 ? Math.round(o.taux) : 48000;
      const chaleur = Number.isFinite(o.force) ? borner(o.force, 0, 1) : .6;
      const gauche = new Float32Array(taux * DUREE), droite = new Float32Array(gauche.length);
      if (!chaleur) return { gauche, droite };
      const graine = entier(o.graine, 46), variante = entier(o.variante, 0);
      const horloge = alea(graine ^ 0x9e3779b9);
      const timbre = alea(variante ^ 0x85ebca6b);
      const taille = .83 + .34 * timbre();
      const brut = new Float64Array(Math.ceil(.105 * taux));
      let temps = .32 + .85 * horloge(), numero = 0;
      while (temps < DUREE - .12) {
        const r = alea(graine ^ Math.imul(++numero, 0x27d4eb2d) ^ variante);
        const duree = .032 + .031 * r(), n = Math.round(duree * taux);
        const tension = .78 + .45 * r(), modes = [];
        for (let k = 0; k < FREQUENCES.length; k++) {
          const hz = FREQUENCES[k] * taille * tension * (.91 + .18 * r());
          const poids = POIDS[k] * (.65 + .7 * r()) * (r() < .5 ? -1 : 1);
          const d = Math.exp(-1 / (taux * AMORTIS[k] * (.72 + .60 * r())));
          if (hz >= .44 * taux) continue;
          const w = TAU * hz / taux;
          modes.push({ a: 2 * d * Math.cos(w), b: -d * d, p: 0, q: poids * Math.sin(w) * d });
        }
        const attaque = Math.max(2, Math.round(taux * (.00019 + .00027 * r())));
        const impact = .22 + .56 * r(), pan = 2 * r() - 1;
        const bruit = alea(graine ^ variante ^ Math.imul(numero, 0x165667b1));
        const amortiBruit = Math.exp(-1 / (.0016 * taux));
        const filtre = 1 - Math.exp(-TAU * 2100 / taux);
        let lisse = 0, bruitEnv = 1, somme = 0;
        for (let j = 0; j < n; j++) {
          let signal = 0;
          for (const m of modes) {
            signal += m.p;
            const suivant = m.a * m.q + m.b * m.p;
            m.p = m.q; m.q = suivant;
          }
          const blanc = 2 * bruit() - 1;
          lisse += filtre * (blanc - lisse);
          signal += .48 * (blanc - lisse) * bruitEnv;
          bruitEnv *= amortiBruit;
          const x = j / (n - 1);
          const a = Math.min(1, j / attaque), f = Math.min(1, (1 - x) * 5);
          const enveloppe = a * a * (3 - 2 * a) * f * f * (3 - 2 * f);
          brut[j] = signal * enveloppe;
          somme += brut[j];
        }
        // Correction continue locale : conserve le silence entre les impacts.
        const nc = Math.round(.014 * taux);
        const correction = somme * 6 * (nc - 1) / (nc * (nc - 2));
        let pic = 0;
        for (let j = 0; j < n; j++) {
          if (j < nc) {
            const x = j / (nc - 1);
            brut[j] -= correction * x * (1 - x);
          }
          pic = Math.max(pic, Math.abs(brut[j]));
        }
        const gain = Math.pow(chaleur, .8) * impact / Math.max(pic, 1e-12);
        const g = gain * (1 - .30 * Math.max(0, pan)), d = gain * (1 - .30 * Math.max(0, -pan));
        const decalage = Math.round(taux * .00029 * pan);
        const debut = Math.round(temps * taux);
        for (let j = 0; j < n; j++) {
          gauche[debut + j + Math.max(0, -decalage)] = brut[j] * g;
          droite[debut + j + Math.max(0, decalage)] = brut[j] * d;
        }
        temps += .32 + 1.62 * Math.pow(horloge(), .65 + 1.6 * chaleur);
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
