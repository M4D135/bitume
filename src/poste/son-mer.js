(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const DUREE = 16, CADENCE = 200, TAILLE = DUREE * CADENCE;
  const { imul, floor, ceil, min, max, abs, sqrt, cos, sin, exp, pow, round, PI } = Math;
  const borne = (x, a, b) => max(a, min(b, x));
  const lisse = x => x * x * (3 - 2 * x);
  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let n = 2166136261;
      for (let i = 0; i < graine.length; i++) n = imul(n ^ graine.charCodeAt(i), 16777619);
      return n >>> 0;
    }
    return 24;
  }
  // Bruit adressable : le préchauffage retrouve exactement la fin de la boucle.
  function bruit(i, sel) {
    let x = imul(i ^ sel, 0x9e3779b1);
    x = imul(x ^ (x >>> 16), 0x85ebca6b);
    x = imul(x ^ (x >>> 13), 0xc2b2ae35);
    return ((x ^ (x >>> 16)) >>> 0) / 2147483648 - 1;
  }
  function alea(graine) {
    let i = 0;
    return () => (1 + bruit(++i, graine)) * .5;
  }
  // Enveloppe asymétrique à dérivées nulles aux raccords. Tous les événements
  // sont circulaires, y compris ceux dont la queue déborde à t=16 s.
  function pulse(table, debut, attaque, chute, amplitude) {
    const a = debut * CADENCE, b = attaque * CADENCE, c = chute * CADENCE;
    for (let k = ceil(a); k < a + b + c; k++) {
      const x = k - a, e = x < b ? lisse(x / b) : lisse(1 - (x - b) / c);
      table[(k % TAILLE + TAILLE) % TAILLE] += amplitude * e;
    }
  }
  function houle(r, tempete) {
    const roule = new Float32Array(TAILLE), choc = new Float32Array(TAILLE);
    const mousse = new Float32Array(TAILLE), retrait = new Float32Array(TAILLE);
    const gravier = new Float32Array(TAILLE), grains = [];
    const centres = tempete ? [.5, 3.8, 7.9, 10.9, 14.2] : [1.2, 6.4, 12.1];
    const phase = r() * DUREE;
    for (const centre of centres) {
      const t = (centre + phase + .6 * (r() - .5)) % DUREE;
      const poids = (.68 + .46 * r()) * (tempete ? 1.24 : .78);
      const levee = (tempete ? .8 : 1.35) + .5 * r();
      const queue = (tempete ? 2.3 : 1.65) + .7 * r();
      pulse(roule, t - levee, levee, queue, poids);
      pulse(choc, t - .08, .08, .36 + .23 * r(), poids);
      // Éclats successifs contre des rochers, jamais au même intervalle.
      for (let j = 0; j < (tempete ? 5 : 3); j++) {
        const d = .10 + .58 * r();
        pulse(choc, t + d, .025 + .04 * r(), .14 + .21 * r(), poids * (.12 + .22 * r()));
      }
      pulse(mousse, t - .16, .40, queue + .4, poids);
      pulse(retrait, t + .65, .76, 1.85 + .65 * r(), poids);
      // Les galets roulent au reflux : un train irrégulier d'impacts courts,
      // plus dense juste après le retournement, puis de plus en plus espacé.
      const nombre = round((tempete ? 75 : 42) * (.8 + .4 * r()));
      for (let j = 0; j < nombre; j++) {
        const d = .95 + 2.35 * pow(r(), 1.45);
        const amp = poids * (.22 + .78 * r()) * (1 - .68 * (d - .95) / 2.35);
        pulse(gravier, t + d, .018 + .02 * r(), .035 + .075 * r(), amp);
        grains.push({ t: t + d, amp, pan: .78 * (2 * r() - 1), f: 460 + 2050 * r(), duree: .006 + .016 * r() });
      }
    }
    return { roule, choc, mousse, retrait, gravier, grains };
  }
  function percussions(grains, g, d, taux, gain) {
    const n = g.length;
    for (const p of grains) {
      const debut = floor(p.t * taux) % n, taille = ceil(p.duree * taux);
      const f = min(p.f, .27 * taux), f2 = min(f * 1.71, .42 * taux);
      const c1 = 2 * cos(2 * PI * f / taux), c2 = 2 * cos(2 * PI * f2 / taux);
      let a = 0, b = sin(2 * PI * f / taux), c = 0, e = sin(2 * PI * f2 / taux);
      const vol = p.amp * gain;
      for (let j = 0; j < taille; j++) {
        const u = j / taille, env = lisse(min(1, u * 14)) * (1 - u) ** 4;
        const x = vol * env * (.62 * a + .38 * c), k = (debut + j) % n;
        g[k] += x * (1 - p.pan); d[k] += x * (1 + p.pan);
        const aa = c1 * b - a, cc = c2 * e - c;
        a = b; b = aa; c = e; e = cc;
      }
    }
  }

  B.poste['son-mer'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isInteger(o.taux) && o.taux >= 8000 && o.taux <= 192000 ? o.taux : 48000;
      const force = typeof o.force === 'number' && Number.isFinite(o.force) ? borne(o.force, 0, 1) : .65;
      const tempete = o.variante === 'tempete' || o.variante === 'tempête';
      const graine = graineEntiere(o.graine), r = alea(graine ^ 0x42c8ee91);
      const n = taux * DUREE, gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      const h = houle(r, tempete);
      const alpha = hz => 1 - exp(-2 * PI * min(hz, .42 * taux) / taux);
      const a = alpha(95), b = alpha(650), c = alpha(1900), e = alpha(5800);
      const aa = alpha(450), bb = alpha(3800), normal = sqrt(taux / 48000);
      const sel = graine ^ 0x122ac09d, cote = graine ^ 0x4ab7f321, coteD = graine ^ 0x592f3ac7;
      let bas = 0, corps = 0, eau = 0, air = 0, sBas = 0, sAir = 0, dBas = 0, dAir = 0;
      const gain = force * (tempete ? .94 : .80) * normal;
      const fond = tempete ? .38 : .20;
      const pas = CADENCE / taux;
      // Précharge des filtres avec la fin réelle du bruit (plus de 100 constantes
      // de temps du filtre le plus lent), puis rendu des 16 secondes.
      for (let i = -ceil(.24 * taux); i < n; i++) {
        const j = i < 0 ? i + n : i, x = bruit(j, sel), y = bruit(j, cote), z = bruit(j, coteD);
        bas += a * (x - bas); corps += b * (x - corps);
        eau += c * (x - eau); air += e * (x - air);
        sBas += aa * (y - sBas); sAir += bb * (y - sAir);
        dBas += aa * (z - dBas); dAir += bb * (z - dAir);
        if (i < 0) continue;
        const u = i * pas, k = floor(u), v = u - k, k2 = k + 1 === TAILLE ? 0 : k + 1;
        const R = h.roule[k] + v * (h.roule[k2] - h.roule[k]);
        const C = h.choc[k] + v * (h.choc[k2] - h.choc[k]);
        const M = h.mousse[k] + v * (h.mousse[k2] - h.mousse[k]);
        const T = h.retrait[k] + v * (h.retrait[k2] - h.retrait[k]);
        const G = h.gravier[k] + v * (h.gravier[k2] - h.gravier[k]);
        const commun = (bas * (1.65 * R + 1.30 * C + fond) + (corps - bas) * (.38 * R + .75 * C + .18 * T + .36 * fond)
          + (eau - corps) * (.23 * R + .47 * M + .22 * T + .25 * fond) + (air - eau) * (.13 * M + .16 * T + .32 * G)) * gain;
        const largeur = .16 * fond + .17 * M + .12 * T + .31 * G, largeurBasse = .10 * R + .14 * C;
        gauche[i] = commun + ((sAir - sBas) * largeur + sBas * largeurBasse) * gain;
        droite[i] = commun + ((dAir - dBas) * largeur + dBas * largeurBasse) * gain;
      }
      percussions(h.grains, gauche, droite, taux, force * (tempete ? .19 : .16));
      // Supprime exactement la moyenne des deux pistes, puis limite la paire
      // avec un gain commun : aucune saturation ni modification de la stéréo.
      let mg = 0, md = 0, crete = 0;
      for (let i = 0; i < n; i++) { mg += gauche[i]; md += droite[i]; }
      mg /= n; md /= n;
      for (let i = 0; i < n; i++) {
        gauche[i] -= mg; droite[i] -= md;
        crete = max(crete, abs(gauche[i]), abs(droite[i]));
      }
      if (crete > .86) {
        const s = .86 / crete;
        for (let i = 0; i < n; i++) { gauche[i] *= s; droite[i] *= s; }
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
