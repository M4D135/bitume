(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const { imul, min, max, abs } = Math;
  const borne = (x, a, b) => min(b, max(a, x));

  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = imul(s ^ (s >>> 15), 1 | s);
      t ^= t + imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
    };
  }
  // Oscillateur récursif : aucun sinus ni cosinus dans la boucle PCM.
  function oscillateur(hz, taux, phase) {
    const w = TAU * hz / taux, c = Math.cos(w), s = Math.sin(w);
    let x = Math.cos(phase), y = Math.sin(phase);
    return () => {
      const ancien = y;
      y = y * c + x * s;
      x = x * c - ancien * s;
      return ancien;
    };
  }
  function lisser(t) {
    return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  }

  B.poste['son-drag'] = {
    // force = vitesse normalisée ; 0 immobilité, 1 glissement rapide.
    // variante 0/défaut : geste complet ; 1/boucle : maintien ; 2/fin : micro-impact seul.
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? Math.round(borne(o.taux, 8000, 192000)) : 48000;
      const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : .65;
      const boucle = o.variante === 'boucle' || o.variante === 'loop' || o.variante === 1;
      const fin = o.variante === 'fin' || o.variante === 'release' || o.variante === 2;
      const nDrag = fin ? 0 : Math.round(taux * (boucle ? .5 : .6));
      const nImpact = boucle ? 0 : Math.round(taux * .05);
      const n = nDrag + nImpact;
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      const graine = graineEntiere(o.graine), phase = alea(graine ^ 0x5bc21f7d);
      const freq = boucle ? Math.round(200 * nDrag / taux) * taux / nDrag : 200;
      const grave = oscillateur(freq, taux, TAU * phase());
      const grain = oscillateur(freq * 2, taux, TAU * phase());
      const relief = oscillateur(boucle ? 3 * taux / nDrag : 6, taux, TAU * phase());
      const a = 1 - Math.exp(-TAU * 850 / taux), b = 1 - Math.exp(-TAU * 105 / taux);
      let l = 0, lent = 0, r = 0, lentR = 0;
      const seedBruit = graine ^ 0x6a09e667;
      let bruit = alea(seedBruit);
      // Une période de préchauffage garantit un état de filtre périodique.
      if (boucle) {
        for (let i = 0; i < nDrag; i++) {
          l += a * (bruit() - l); lent += b * (l - lent);
          r += a * (bruit() - r); lentR += b * (r - lentR);
        }
        bruit = alea(seedBruit);
      }
      for (let i = 0; i < nDrag; i++) {
        l += a * (bruit() - l); lent += b * (l - lent);
        r += a * (bruit() - r); lentR += b * (r - lentR);
        const enveloppe = boucle ? 1 : lisser(i / (.009 * taux)) * lisser((nDrag - 1 - i) / (.004 * taux));
        const corps = (.30 * grave() + .055 * grain()) * (.83 + .17 * relief());
        const texture = .58 * (l - lent), cote = .095 * (r - lentR);
        gauche[i] = enveloppe * (corps + texture + cote);
        droite[i] = enveloppe * (corps + texture - cote);
      }
      if (nImpact) {
        const choc = oscillateur(125, taux, 0), clic = oscillateur(680, taux, 0);
        const k1 = Math.exp(-1 / (.012 * taux)), k2 = Math.exp(-1 / (.003 * taux));
        const bruitChoc = alea(graine ^ 0xbb67ae85);
        let e1 = 1, e2 = 1, poussiere = 0;
        for (let j = 0; j < nImpact; j++) {
          const e = lisser(j / (.001 * taux)) * lisser((nImpact - 1 - j) / (.006 * taux));
          poussiere += a * (bruitChoc() - poussiere);
          const v = e * (.31 * e1 * choc() + e2 * (.075 * clic() + .18 * poussiere));
          gauche[nDrag + j] = v; droite[nDrag + j] = v;
          e1 *= k1; e2 *= k2;
        }
      }
      // Chaque segment perd son continu séparément : aucune marche DC à l'arrêt.
      function centrer(debut, longueur, periodique) {
        if (!longueur) return;
        let sg = 0, sd = 0, poids = 0;
        const bord = max(1, Math.round(.006 * taux));
        for (let j = 0; j < longueur; j++) {
          const w = periodique ? 1 : min(1, j / bord, (longueur - 1 - j) / bord);
          sg += gauche[debut + j]; sd += droite[debut + j]; poids += w;
        }
        sg /= poids; sd /= poids;
        for (let j = 0; j < longueur; j++) {
          const w = periodique ? 1 : min(1, j / bord, (longueur - 1 - j) / bord);
          gauche[debut + j] -= w * sg; droite[debut + j] -= w * sd;
        }
      }
      centrer(0, nDrag, boucle);
      centrer(nDrag, nImpact, false);
      // Une marge fixe, calculée avant le gain de vitesse, préserve sa linéarité.
      let pic = 0;
      for (let i = 0; i < n; i++) pic = max(pic, abs(gauche[i]), abs(droite[i]));
      const gain = force * (pic > .84 ? .84 / pic : 1);
      for (let i = 0; i < n; i++) { gauche[i] *= gain; droite[i] *= gain; }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
