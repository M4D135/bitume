(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = 2 * Math.PI;
  const borner = (x, a, b) => Math.max(a, Math.min(b, x));
  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 19;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
    };
  }
  // Trois silhouettes : coup unique, déchirure double, cascade ramifiée.
  const FORMES = [
    { coups: [0, .019, .064], poids: [1, .53, .25], bosses: [.28, .83, 1.65, 2.67, 3.92, 5.18, 6.05] },
    { coups: [0, .039, .135, .173], poids: [1, .37, .82, .29], bosses: [.42, 1.18, 1.94, 3.10, 4.25, 5.42, 6.18] },
    { coups: [0, .014, .048, .096, .201], poids: [1, .62, .42, .51, .38], bosses: [.22, .61, 1.42, 2.42, 3.55, 4.72, 5.90] }
  ];
  const lisse = x => x * x * (3 - 2 * x);

  B.poste['son-tonnerre-proche'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? borner(Math.round(o.taux), 8000, 192000) : 48000;
      const force = Number.isFinite(o.force) ? borner(o.force, 0, 1) : 1;
      const variante = Number.isInteger(o.variante) ? ((o.variante % 3) + 3) % 3 : 0;
      const n = taux * 7, gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      const f = FORMES[variante], g = graineEntiere(o.graine);
      const r = alea(g ^ Math.imul(variante + 1, 0x9e3779b1));
      const rc = alea(g ^ Math.imul(variante + 1, 0x85ebca6b));
      const rs = alea(g ^ Math.imul(variante + 1, 0xc2b2ae35));
      const exp = Math.exp, dt = 1 / taux;
      const coeff = hz => 1 - exp(-TAU * hz * dt);
      // Onde de choc bipolaire et crépitements de canaux très brefs.
      const choc = new Float32Array(Math.ceil(.31 * taux));
      const aBas = coeff(420), aHaut = coeff(Math.min(6300, taux * .37));
      const aCorps = coeff(115);
      let b = 0, h = 0, corps = 0;
      for (let j = 0; j < f.coups.length; j++) {
        const debut = Math.round((f.coups[j] + (j ? .004 * r() : 0)) * taux);
        const duree = Math.ceil(.084 * taux), p = f.poids[j] * (1 + .09 * r());
        const q = .00055 + .00021 * (1 + r());
        for (let k = 0; k < duree && debut + k < choc.length; k++) {
          const t = k * dt, bruit = rc();
          b += aBas * (bruit - b); h += aHaut * (bruit - h); corps += aCorps * (bruit - corps);
          const u = t / q;
          const onde = 3.2 * u * exp(-u) - .52 * (t / .0038) * exp(-t / .0038);
          const attaque = lisse(Math.min(1, t / .00065));
          const dechirure = (h - b) * 1.25 * exp(-t / .009) + corps * .75 * exp(-t / .025);
          choc[debut + k] += p * (onde + attaque * dechirure);
        }
      }
      // Réflexions irrégulières et légèrement panoramisées, jamais répétées en boucle.
      const echos = [0, .029, .071, .128, .226, .368, .563].map((t, i) => {
        const d = Math.round((t + (i ? r() * .008 : 0)) * taux);
        const gain = [1, .29, .23, .15, .12, .077, .042][i];
        const pan = i ? .32 * r() : .08 * r();
        return { d, g: gain * (1 - pan), dte: gain * (1 + pan), fin: d + choc.length, a: i ? coeff(3100 / (1 + i * .8)) : 1 };
      });
      for (const e of echos) {
        let v = 0;
        for (let i = e.d; i < e.fin; i++) {
          v += e.a * (choc[i - e.d] - v);
          gauche[i] += v * e.g; droite[i] += v * e.dte;
        }
      }
      // Roulement turbulent : les réflexions lointaines perdent progressivement
      // leurs aigus ; les bosses se recouvrent, sans oscillateur tonal périodique.
      const aGrave = coeff(53), aSous = coeff(24);
      const compensation = Math.sqrt(taux / 48000);
      const aMedium0 = coeff(380), aMedium1 = coeff(73), aAir = coeff(Math.min(1800, taux * .25));
      const bosses = f.bosses.map((t, i) => ({
        t: t + .12 * r(), largeur: .23 + .105 * i + .10 * (1 + r()),
        gain: (1 - .073 * i) * (.8 + .35 * r())
      }));
      // Enveloppe tabulée à 1 ms, interpolation continue à la fréquence audio.
      const enveloppe = new Float32Array(7001);
      for (let i = 0; i < enveloppe.length; i++) {
        const t = i * .001;
        let v = .13;
        for (const p of bosses) {
          const x = (t - p.t) / p.largeur;
          v += p.gain * exp(-x * x * 1.6);
        }
        enveloppe[i] = v * lisse(Math.min(1, t / .045)) * exp(-t / 3.05) * lisse(Math.min(1, (7 - t) / .48));
      }
      let grave = 0, grave2 = 0, sous = 0, medium = 0, medium2 = 0, air = 0, cote = 0, cote2 = 0;
      let sommeG = 0, sommeD = 0, poids = 0;
      for (let i = 0; i < n; i++) {
        const t = i * dt, u = i / (n - 1), e = t * 1000, j = e | 0;
        const env = enveloppe[j] + (enveloppe[j + 1] - enveloppe[j]) * (e - j);
        const bruit = r(), lateral = rs();
        grave += aGrave * (bruit - grave); grave2 += aGrave * (grave - grave2);
        sous += aSous * (grave2 - sous);
        const aM = aMedium0 + (aMedium1 - aMedium0) * u;
        medium += aM * (bruit - medium); medium2 += aM * (medium - medium2);
        air += aAir * (bruit - air);
        cote += aM * (lateral - cote); cote2 += aGrave * (cote - cote2);
        const bas = (grave2 - sous) * 13 + sous * 5;
        const haut = (medium2 - grave2) * (4.8 - 3.2 * u) + (air - medium) * 1.3 * (1 - u) ** 3;
        const stereo = (cote2 * 4 + (cote - cote2) * 1.8 * (1 - u)) * (.34 + .22 * u);
        const roll = env * .59 * compensation;
        gauche[i] += roll * (bas + haut + stereo);
        droite[i] += roll * (bas + haut - stereo);
        // Pondération nulle aux extrémités, pour retirer la DC sans saut.
        const w = 16 * u * u * (1 - u) * (1 - u);
        poids += w; sommeG += gauche[i]; sommeD += droite[i];
      }
      const dcG = sommeG / poids, dcD = sommeD / poids;
      let pic = 0;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), w = 16 * u * u * (1 - u) * (1 - u);
        gauche[i] -= dcG * w; droite[i] -= dcD * w;
        pic = Math.max(pic, Math.abs(gauche[i]), Math.abs(droite[i]));
      }
      const gain = .86 * force / Math.max(1e-12, pic);
      for (let i = 0; i < n; i++) { gauche[i] *= gain; droite[i] *= gain; }
      gauche[0] = droite[0] = gauche[n - 1] = droite[n - 1] = 0;
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
