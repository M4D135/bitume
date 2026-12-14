(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  const nombre = (x, defaut) => Number.isFinite(x) ? x : defaut;
  function alea(graine) {
    let s = 46;
    if (Number.isFinite(graine)) s = graine >>> 0;
    else if (typeof graine === 'string') {
      s = 2166136261;
      for (let i = 0; i < graine.length; i++) s = Math.imul(s ^ graine.charCodeAt(i), 16777619);
    }
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Détentes successives de tôles et de brides chaudes. Les six intervalles
  // comprennent celui qui franchit la jointure de boucle. Une température
  // relative monte pendant la séquence ; force règle aussi l'énergie libérée.
  // variante : 'froid'/1, 'chaud'/2, sinon chauffe (dont 'boucle').
  B.poste['son-detente'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Math.round(borne(nombre(o.taux, 48000), 8000, 192000));
      const force = borne(nombre(o.force, .65), 0, 1);
      const froid = o.variante === 'froid' || o.variante === 1;
      const chaud = o.variante === 'chaud' || o.variante === 2;
      const base = froid ? 0 : chaud ? .48 : .12;
      const hausse = froid ? .56 : chaud ? .50 : .78;
      const r = alea(o.graine);
      const intervalles = [], temperatures = [];
      let total = 0;
      for (let k = 0; k < 6; k++) {
        const chaleur = borne(base + hausse * k / 5 + .12 * force, 0, 1);
        temperatures.push(chaleur);
        const n = Math.round(taux * borne(4.87 - 2.64 * chaleur + .10 * (r() - .5), 2.10, 4.95));
        intervalles.push(n);
        total += n;
      }
      const gauche = new Float32Array(total), droite = new Float32Array(total);
      if (!force) return { gauche, droite };
      const taille = Math.round(.094 * taux) + 1;
      const mono = new Float64Array(taille), fenetre = new Float64Array(taille);
      let poids = 0;
      const correction = Math.round(.045 * taux);
      for (let i = 1; i < correction; i++) {
        const w = Math.sin(Math.PI * i / correction) ** 2;
        fenetre[i] = w;
        poids += w;
      }
      let debut = Math.floor(intervalles[5] / 2);
      for (let k = 0; k < 6; k++) {
        const chaleur = temperatures[k];
        const fondamentale = (310 + 72 * r()) * (1 - .08 * chaleur);
        const freqs = [fondamentale, fondamentale * (2.31 + .12 * r()), fondamentale * (4.11 + .23 * r()), fondamentale * (7.38 + .4 * r())];
        const gains = [.66, .43, .26, .15];
        const durees = [.0125, .0095, .0058, .0032];
        const retard = .0024 + .0019 * r();
        const pan = .27 * (2 * r() - 1);
        const g = 1 - pan, d = 1 + pan;
        const niveau = .76 * force * (.63 + .23 * r() + .14 * chaleur);
        // Un tirage acoustique indépendant du taux conserve la couleur de
        // chaque impact lorsque le moteur change de fréquence d'échantillonnage.
        const bruitAlea = alea((r() * 4294967296) >>> 0);
        const rapide = 1 - Math.exp(-TAU * 3000 / taux);
        const lent = 1 - Math.exp(-TAU * 550 / taux);
        let filtre = 0, fond = 0;
        for (let i = 0; i < taille; i++) {
          const t = i / taux;
          let corps = 0;
          for (let m = 0; m < freqs.length; m++) {
            if (freqs[m] >= .45 * taux) continue;
            const f = freqs[m], tau = durees[m];
            corps += gains[m] * Math.sin(TAU * f * t) * Math.exp(-t / tau);
            const u = t - retard;
            if (u > 0) corps += .12 * gains[m] * Math.sin(TAU * f * u) * Math.exp(-u / tau);
          }
          const bruit = 2 * bruitAlea() - 1;
          filtre += rapide * (bruit - filtre);
          fond += lent * (filtre - fond);
          const choc = .40 * Math.sqrt(taux / 48000) * (filtre - fond) * Math.exp(-t / .0016);
          const attaque = Math.min(1, t / .00026);
          const fin = borne((taille - 1 - i) / (.009 * taux), 0, 1);
          mono[i] = (corps + choc) * attaque * fin * fin;
        }
        // Réflexion de proximité faible et différente entre les deux oreilles.
        const dl = Math.max(1, Math.round(taux * (.0011 + .0002 * r())));
        const dr = Math.max(1, Math.round(taux * (.0016 + .0002 * r())));
        let sg = 0, sd = 0;
        for (let i = 0; i < taille; i++) {
          const fin = borne((taille - 1 - i) / (.009 * taux), 0, 1);
          const a = (mono[i] + (i >= dl ? .10 * mono[i - dl] : 0)) * g * fin;
          const b = (mono[i] + (i >= dr ? .13 * mono[i - dr] : 0)) * d * fin;
          gauche[debut + i] = a;
          droite[debut + i] = b;
          sg += gauche[debut + i];
          sd += droite[debut + i];
        }
        // Retirer la composante continue sur le seul tic (silence intact).
        let crete = 0;
        for (let i = 0; i < taille; i++) {
          const j = debut + i, w = fenetre[i] / poids;
          gauche[j] -= sg * w;
          droite[j] -= sd * w;
          crete = Math.max(crete, Math.abs(gauche[j]), Math.abs(droite[j]));
        }
        // Gain commun, jamais de limiteur dur ni de déséquilibre stéréo.
        const gain = niveau / Math.max(1, crete);
        for (let i = 0; i < taille; i++) {
          const j = debut + i;
          gauche[j] *= gain;
          droite[j] *= gain;
        }
        debut += intervalles[k];
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
