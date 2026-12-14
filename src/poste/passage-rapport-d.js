(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const borne = (x, a, b) => Math.min(b, Math.max(a, x));
  const doux = x => { x = borne(x, 0, 1); return x * x * (3 - 2 * x); };
  // Deux tours par période : alternance mécanique et impulsions des six cylindres.
  const TAILLE = 2048, fond = new Float32Array(TAILLE + 1), feu = new Float32Array(TAILLE + 1);
  for (let i = 0; i <= TAILLE; i++) {
    const p = i * 2 * TAU / TAILLE;
    fond[i] = .15 * Math.sin(.5 * p) + .18 * Math.sin(p);
    feu[i] = .46 * Math.sin(3 * p) + .22 * Math.sin(6 * p + .24) +
      .115 * Math.sin(9 * p + .41) + .07 * Math.sin(12 * p + .57) + .04 * Math.sin(18 * p + .68) +
      .037 * Math.sin(2.5 * p) + .028 * Math.sin(3.5 * p);
  }
  fond[TAILLE] = fond[0]; feu[TAILLE] = feu[0];
  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h = 2166136261;
      for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 628;
  }
  function alea(s) {
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
    };
  }
  // Quatre temps, V6 : trois allumages par tour. La phase est celle
  // du vilebrequin, continue même lorsque le couple est coupé.
  B.poste['passage-rapport-d'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? borne(Math.round(o.taux), 8000, 192000) : 48000;
      const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : .8;
      const variante = graineEntiere(o.variante === undefined ? 0 : o.variante);
      const r = alea(graineEntiere(o.graine) ^ Math.imul(variante, 0x9e3779b1));
      const n = Math.round(.6 * taux), gauche = new Float32Array(n), droite = new Float32Array(n);
      const coupure = .108 + .008 * r(), prise = coupure + .072 + .008 * r();
      const choc = coupure + .023 + .004 * r(), pet = prise + .009 + .004 * r();
      const avant = 145 + 11 * force + 3 * r(), apres = avant * (.746 + .026 * r());
      const detune = 1 + .037 * r();
      const aGrave = 1 - Math.exp(-TAU * 220 / taux);
      const aMoyen = 1 - Math.exp(-TAU * 1150 / taux);
      const aHaut = 1 - Math.exp(-TAU * Math.min(4900, taux * .36) / taux);
      const aAir = 1 - Math.exp(-TAU * Math.min(2700, taux * .30) / taux);
      const modes = (u, decay, f) => u < 0 || u > .115 ? 0 :
        Math.exp(-u / decay) * Math.sin(TAU * Math.min(f, taux * .39) * u);
      let phase = TAILLE * (.5 + .5 * r()), turbo = Math.PI * r();
      let grave = 0, moyen = 0, haut = 0, air = 0, airD = 0, sommeG = 0, sommeD = 0, poids = 0, pic = 0;
      for (let i = 0; i < n; i++) {
        const t = i / taux, fin = (n - 1 - i) / taux;
        const bord = doux(t / .012) * doux(fin / .035);
        const baisse = doux((t - coupure) / (prise - coupure));
        const rpm = avant + (apres - avant) * baisse + 21 * Math.max(0, t - prise) + .75 * Math.sin(TAU * 29 * t);
        phase += .5 * TAILLE * rpm / taux;
        if (phase >= TAILLE) phase -= TAILLE;
        turbo += TAU * (1550 + 5.2 * rpm - 430 * baisse) / taux;
        if (turbo > TAU) turbo -= TAU;
        const coupe = doux((t - coupure) / .006), reprise = doux((t - prise) / .044);
        const couple = 1 - .96 * coupe * (1 - reprise);
        const bruit = r(), lateral = r();
        grave += aGrave * (bruit - grave);
        moyen += aMoyen * (bruit - moyen);
        haut += aHaut * (bruit - haut);
        air += aAir * (bruit - air);
        airD += aAir * (lateral - airD);
        // Le fond mécanique subsiste pendant le rupteur ; échappement riche en harmoniques.
        const j = phase | 0, frac = phase - j;
        const mecanique = fond[j] + frac * (fond[j + 1] - fond[j]);
        const allumage = feu[j] + frac * (feu[j + 1] - feu[j]);
        const moteur = (.29 + .71 * couple) * mecanique + couple * allumage * (1 + .14 * moyen);
        const souffle = (.19 * (haut - moyen) + .025 * Math.sin(turbo)) * (.35 + .65 * couple);
        const u = t - choc, v = t - pet, w = t - prise - .004;
        const frappe = (u < 0 || u > .065 ? 0 : Math.exp(-u / .008) * (haut - grave) * .85) +
          .39 * modes(u, .018, 730 * detune) + .25 * modes(u, .012, 1810 * detune) +
          .13 * modes(u, .007, 3170 * detune) + .16 * modes(w, .013, 510 * detune);
        const gaz = v < 0 || v > .18 ? 0 : doux(v / .0018) * Math.exp(-v / .029) *
          (1.65 * grave + 1.15 * moyen + .72 * (haut - moyen) + .34 * modes(v, .033, 105));
        const commun = (.27 + .34 * force) * moteur + (.12 + .25 * force) * souffle +
          (.28 + .36 * force) * frappe + (.30 + .55 * force) * gaz;
        const large = (.016 + .022 * force) * (air - airD) * (.4 + .6 * couple);
        const g = bord * (.96 * commun + large + .025 * couple * (air - grave));
        const d = bord * (commun - .68 * large + .020 * couple * (airD - grave));
        gauche[i] = g; droite[i] = d;
        sommeG += gauche[i]; sommeD += droite[i]; poids += bord;
      }
      // Retrait de la composante continue avec le même fondu, sans créer de clic.
      const dcG = sommeG / poids, dcD = sommeD / poids;
      for (let i = 0; i < n; i++) {
        const bord = doux(i / taux / .012) * doux((n - 1 - i) / taux / .035);
        gauche[i] -= dcG * bord; droite[i] -= dcD * bord;
        pic = Math.max(pic, Math.abs(gauche[i]), Math.abs(droite[i]));
      }
      const gain = Math.min(1, .86 / Math.max(pic, 1e-12));
      if (gain < 1) for (let i = 0; i < n; i++) { gauche[i] *= gain; droite[i] *= gain; }
      gauche[0] = droite[0] = gauche[n - 1] = droite[n - 1] = 0;
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
