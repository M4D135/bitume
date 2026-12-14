(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const { imul, floor, abs, max, min, sqrt } = Math;
  const TAU = 2 * Math.PI;

  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function melanger(x) {
    x = imul(x ^ (x >>> 16), 0x7feb352d);
    x = imul(x ^ (x >>> 15), 0x846ca68b);
    return (x ^ (x >>> 16)) >>> 0;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x9e3779b9) >>> 0;
      return melanger(s) / 4294967296;
    };
  }
  const lisse = t => t * t * (3 - 2 * t);

  B.poste['son-herbe-seche'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? Math.min(192000, Math.max(8000, Math.round(o.taux))) : 48000;
      // Force : vitesse normalisée ; aucune dépendance au régime moteur.
      const force = Number.isFinite(o.force) ? Math.min(1, Math.max(0, o.force)) : 1;
      const graine = melanger(graineEntiere(o.graine) ^ imul(graineEntiere(o.variante), 0x85ebca6b));
      const N = 8 * taux;
      const gauche = new Float32Array(N), droite = new Float32Array(N);
      if (force === 0) return { gauche, droite };

      // Densité irrégulière des touffes, périodique sur exactement huit secondes.
      const r = alea(graine ^ 0x347912a7), K = 53;
      const touffes = new Float32Array(K + 1);
      for (let j = 0; j < K; j++) touffes[j] = .42 + .58 * r();
      touffes[K] = touffes[0];
      const enveloppe = i => {
        const p = i * K / N, j = floor(p), t = lisse(p - j);
        return touffes[j] + (touffes[j + 1] - touffes[j]) * t;
      };

      // Frottement : trois bandes larges, aucun oscillateur tonal continu.
      // La préchauffe lit le bruit indexé en fin de cycle ; même état de filtre
      // à la jonction (à la précision flottante), sans silence ni fondu.
      const coeff = f => 1 - Math.exp(-TAU * Math.min(f, taux * .43) / taux);
      const a = coeff(165), b = coeff(1050), c = coeff(4100), d = coeff(8500);
      let l0 = 0, l1 = 0, l2 = 0, l3 = 0, d0 = 0, d1 = 0, d2 = 0, d3 = 0;
      const sel = graine ^ 0x20dd49a5;
      const chaud = Math.ceil(taux * .06);
      for (let i = -chaud; i < N; i++) {
        const k = i < 0 ? N + i : i;
        const commun = melanger(k ^ sel) / 2147483648 - 1;
        const nl = .72 * commun + .48 * (melanger(k ^ sel ^ 0x199adb21) / 2147483648 - 1);
        const nd = .72 * commun + .48 * (melanger(k ^ sel ^ 0x73be2931) / 2147483648 - 1);
        l0 += a * (nl - l0); l1 += b * (nl - l1); l2 += c * (nl - l2); l3 += d * (nl - l3);
        d0 += a * (nd - d0); d1 += b * (nd - d1); d2 += c * (nd - d2); d3 += d * (nd - d3);
        if (i < 0) continue;
        const e = enveloppe(i);
        gauche[i] = e * (.13 * (l1 - l0) + .28 * (l2 - l1) + .095 * (l3 - l2));
        droite[i] = e * (.13 * (d1 - d0) + .28 * (d2 - d1) + .095 * (d3 - d2));
      }

      // Micro-fractures de feuilles et de tiges : trains de grains apériodiques.
      // Le bruit filtré évoque la fibre sèche ; une brève résonance amortie
      // et une attaque arrondie distinguent le craquement du gravier.
      const rr = alea(graine ^ 0x91a34371);
      const total = 930;
      for (let j = 0; j < total; j++) {
        const debut = Math.floor(rr() * N);
        if (rr() > .36 + .64 * enveloppe(debut)) continue;
        const tige = rr() < .31;
        const duree = Math.max(5, Math.round(taux * (tige ? .003 + .011 * rr() : .0012 + .0045 * rr())));
        const amp = (tige ? .36 : .22) * (.22 + .78 * rr() ** 2) * enveloppe(debut);
        const pan = .12 + .76 * rr(), gl = Math.sqrt(1 - pan), gd = Math.sqrt(pan);
        const freq = Math.min(taux * .34, (tige ? 800 : 2600) + rr() * (tige ? 1700 : 3600));
        const w = TAU * freq / taux, cos = Math.cos(w), sin = Math.sin(w);
        let u = 0, v = 1, bas = 0, haut = 0, indice = debut;
        const ba = coeff(tige ? 650 : 1800), ha = coeff(tige ? 5500 : 9300);
        const attaque = Math.max(2, Math.round(duree * .12));
        for (let k = 0; k < duree; k++) {
          const bruit = 2 * rr() - 1;
          bas += ba * (bruit - bas); haut += ha * (bruit - haut);
          const t = k / (duree - 1), e = (k < attaque ? lisse(k / attaque) : 1) * (1 - t) * (1 - t);
          const grain = amp * e * (.85 * (haut - bas) + (tige ? .62 : .22) * u);
          gauche[indice] += gl * grain;
          droite[indice] += gd * grain;
          const next = u * cos + v * sin;
          v = v * cos - u * sin; u = next;
          if (++indice === N) indice = 0;
        }
      }

      // Suppression de la moyenne et plafond commun avant la force : le rapport
      // des amplitudes est exactement celui des vitesses (à l'arrondi Float32).
      let sl = 0, sd = 0;
      for (let i = 0; i < N; i++) { sl += gauche[i]; sd += droite[i]; }
      sl /= N; sd /= N;
      let pic = 0, energie = 0;
      for (let i = 0; i < N; i++) {
        gauche[i] -= sl; droite[i] -= sd;
        pic = max(pic, abs(gauche[i]), abs(droite[i]));
        energie += gauche[i] * gauche[i] + droite[i] * droite[i];
      }
      const rms = sqrt(energie / (2 * N));
      const gain = force * min(.12 / (rms || 1), .82 / (pic || 1));
      // Choisir le point de coupe dans les 100 premières ms : aucune retouche
      // du signal ni atténuation locale. La paire adjacente la plus proche
      // sur les deux canaux devient la jonction physique de la boucle.
      let coupe = 0, meilleur = max(abs(gauche[0] - gauche[N - 1]), abs(droite[0] - droite[N - 1]));
      for (let i = 1; i < floor(taux * .10); i++) {
        const ecart = max(abs(gauche[i] - gauche[i - 1]), abs(droite[i] - droite[i - 1]));
        if (ecart < meilleur) { meilleur = ecart; coupe = i; }
      }
      if (coupe) for (const canal of [gauche, droite]) {
        const debut = canal.slice(0, coupe);
        canal.copyWithin(0, coupe);
        canal.set(debut, N - coupe);
      }
      for (let i = 0; i < N; i++) { gauche[i] *= gain; droite[i] *= gain; }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
