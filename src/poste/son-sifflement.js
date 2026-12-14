(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, DUREE = 14, BLOCS = 280, TABLE = 8192;
  const borne = (x, a, b) => Math.min(b, Math.max(a, x));
  const lisse = x => x * x * (3 - 2 * x);

  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 22;
  }
  function alea(graine) {
    let s = graine || 0x9e3779b9;
    return () => {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      return (s >>> 0) / 4294967296;
    };
  }
  // Bruit de commande cyclique, interpolé sans angle aux jonctions.
  function champ(r, n) {
    const a = Array.from({ length: n }, r);
    return t => {
      const p = t * n, i = Math.floor(p), f = lisse(p - i);
      return a[i % n] + (a[(i + 1) % n] - a[i % n]) * f;
    };
  }
  const familles = [
    // fréquence, excursion, seuil de chant, gain, position, second harmonique
    [175, 135, .23, .095, -.41, .12], // mât creux, souffle grave
    [330, 350, .38, .135, .37, .07], // câble tendu, note éolienne
    [760, 640, .51, .082, -.14, .05], // grillage, sifflement ténu
    [1120, 670, .68, .035, .56, .035] // arêtes, rafale forte
  ];
  B.poste['son-sifflement'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? borne(Math.round(o.taux), 8000, 192000) : 48000;
      const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : .65;
      const graine = graineEntiere(o.graine), r = alea(graine ^ 0x73982c91);
      // Variante facultative : accentue une famille sans supprimer le décor sonore.
      const dominante = ['mat', 'cable', 'grillage'].indexOf(o.variante);
      const n = taux * DUREE, gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      const sinus = new Float64Array(TABLE + 1);
      for (let i = 0; i < TABLE; i++) sinus[i] = Math.sin(i * TAU / TABLE);
      sinus[TABLE] = sinus[0];
      const grande = champ(r, 7), petite = champ(r, 23), remous = champ(r, 61);
      const vent = new Float64Array(BLOCS + 1), bornes = new Int32Array(BLOCS + 1);
      for (let b = 0; b < BLOCS; b++) {
        const t = b / BLOCS;
        vent[b] = borne(-.17 + 1.14 * grande(t) + .34 * petite(t) + .11 * remous(t), 0, 1);
        bornes[b] = Math.floor(b * n / BLOCS);
      }
      vent[BLOCS] = vent[0]; bornes[BLOCS] = n;
      // Souffle large bande : bruit périodique, filtres préchauffés par la fin
      // de la boucle, composante commune et turbulence indépendante aux oreilles.
      const bruit = new Float32Array(n), autre = new Float32Array(n);
      for (let i = 0; i < n; i++) { bruit[i] = r() * 2 - 1; autre[i] = r() * 2 - 1; }
      const a = 1 - Math.exp(-TAU * 58 / taux), c = 1 - Math.exp(-TAU * 410 / taux);
      const d = 1 - Math.exp(-TAU * Math.min(2900, taux * .36) / taux);
      let bas = 0, milieu = 0, haut = 0, diff = 0, diffBas = 0;
      const chauffe = Math.min(n, Math.ceil(taux * .18));
      const niveauBruit = Math.sqrt(taux / 48000);
      for (let i = n - chauffe; i < n; i++) {
        const x = bruit[i], y = autre[i];
        bas += a * (x - bas); milieu += c * (x - milieu); haut += d * (x - haut);
        diff += d * (y - diff); diffBas += c * (y - diffBas);
      }
      for (let b = 0; b < BLOCS; b++) {
        const debut = bornes[b], fin = bornes[b + 1], inv = 1 / (fin - debut);
        let v = vent[b], dv = (vent[b + 1] - v) * inv;
        for (let i = debut; i < fin; i++, v += dv) {
          const x = bruit[i], y = autre[i];
          bas += a * (x - bas); milieu += c * (x - milieu); haut += d * (x - haut);
          diff += d * (y - diff); diffBas += c * (y - diffBas);
          const gain = niveauBruit * force * (.08 + .42 * v * v);
          const commun = gain * (.72 * (milieu - bas) + .29 * (haut - milieu));
          const ecart = gain * .29 * (diff - diffBas);
          gauche[i] = commun + ecart; droite[i] = commun - ecart;
        }
      }
      // Oscillateurs éoliens : glissement de hauteur avec la pression, entrée
      // progressive en résonance, battements et bruit autour de chaque note.
      for (let j = 0; j < familles.length; j++) {
        const [base, excursion, seuil, gain, pan, harmonique] = familles[j];
        const rz = alea(graine ^ Math.imul(j + 1, 0x85ebca6b));
        const local = champ(rz, 17), tremble = champ(rz, 103), derive = champ(rz, 9);
        const f = new Float64Array(BLOCS + 1), amp = new Float64Array(BLOCS + 1), p = new Float64Array(BLOCS + 1);
        const detune = .92 + .16 * rz();
        const accent = dominante < 0 ? 1 : dominante === j ? 1.35 : .72;
        for (let b = 0; b < BLOCS; b++) {
          const t = b / BLOCS, v = force * (.25 + .75 * vent[b]);
          const pression = borne(v + .30 * (local(t) - .5), 0, 1);
          f[b] = detune * (base + excursion * (pression + .045 * (derive(t) - .5)));
          const ouverture = lisse(borne((pression - seuil * .80) / .24, 0, 1));
          amp[b] = gain * accent * force * ouverture * (.4 + .6 * vent[b]) * (.23 + .77 * tremble(t));
          p[b] = borne(pan + .24 * (derive(t) - .5) + .13 * (local(t) - .5), -.82, .82);
        }
        f[BLOCS] = f[0]; amp[BLOCS] = amp[0]; p[BLOCS] = p[0];
        // Intégrale de fréquence sur exactement 14 s : nombre entier de tours.
        let cycles = 0;
        for (let b = 0; b < BLOCS; b++) cycles += (f[b] + f[b + 1]) * .5 * (bornes[b + 1] - bornes[b]) / taux;
        const correction = (Math.round(cycles) - cycles) / DUREE;
        let phase = rz() * TABLE, y1 = 0, y2 = 0;
        // Résonateur de bruit étroit, fréquence et largeur variables.
        const rayon = Math.exp(-TAU * (12 + 6 * j) / taux), r2 = rayon * rayon;
        const excitation = (1 - rayon) * .85 * niveauBruit;
        const ech = TABLE / taux;
        // Préroulage en fin de cycle pour que le filtre rejoigne le même état.
        for (let b = BLOCS - 12; b < BLOCS; b++) {
          const debut = bornes[b], fin = bornes[b + 1], inv = 1 / (fin - debut);
          const k0 = 2 * rayon * Math.cos(TAU * (f[b] + correction) / taux);
          const k1 = 2 * rayon * Math.cos(TAU * (f[b + 1] + correction) / taux);
          let k = k0, dk = (k1 - k0) * inv;
          for (let i = debut; i < fin; i++, k += dk) {
            const y = excitation * bruit[i] + k * y1 - r2 * y2;
            y2 = y1; y1 = y;
          }
        }
        for (let b = 0; b < BLOCS; b++) {
          const debut = bornes[b], fin = bornes[b + 1], inv = 1 / (fin - debut);
          const df = (f[b + 1] - f[b]) * inv, da = (amp[b + 1] - amp[b]) * inv, dp = (p[b + 1] - p[b]) * inv;
          let frequence = f[b] + correction + .5 * df, amplitude = amp[b], panCourant = p[b];
          const k0 = 2 * rayon * Math.cos(TAU * (f[b] + correction) / taux);
          const k1 = 2 * rayon * Math.cos(TAU * (f[b + 1] + correction) / taux);
          let k = k0, dk = (k1 - k0) * inv;
          for (let i = debut; i < fin; i++, frequence += df, amplitude += da, panCourant += dp, k += dk) {
            const ip = phase | 0, frac = phase - ip;
            const fondamentale = sinus[ip] + frac * (sinus[ip + 1] - sinus[ip]);
            const ph2 = (phase * 2 + TABLE * .17) % TABLE, ih = ph2 | 0;
            const h = sinus[ih] + (ph2 - ih) * (sinus[ih + 1] - sinus[ih]);
            const y = excitation * bruit[i] + k * y1 - r2 * y2;
            y2 = y1; y1 = y;
            const note = amplitude * (fondamentale * (.62 + .055 * bruit[i]) + harmonique * h + .60 * (y1 - y2) * taux / (TAU * frequence));
            gauche[i] += note * (.73 - .32 * panCourant);
            droite[i] += note * (.73 + .32 * panCourant);
            phase += frequence * ech;
            if (phase >= TABLE) phase -= TABLE;
          }
        }
      }
      // Choisir une couture naturelle : tourner les deux canaux ensemble vers
      // une transition déjà présente, de faible pente. Aucun fondu ni silence.
      let coupe = 1, cout = Infinity;
      for (let i = 1; i < Math.ceil(taux * .12); i++) {
        const dg = gauche[i] - gauche[i - 1], dd = droite[i] - droite[i - 1];
        const c = dg * dg + dd * dd;
        if (c < cout) { cout = c; coupe = i; }
      }
      for (const canal of [gauche, droite]) {
        const prefixe = canal.slice(0, coupe);
        canal.copyWithin(0, coupe);
        canal.set(prefixe, n - coupe);
      }
      // Suppression exacte de la moyenne et sécurité de crête commune, sans
      // normaliser les vents faibles : la force reste une vraie dynamique.
      let mg = 0, md = 0;
      for (let i = 0; i < n; i++) { mg += gauche[i]; md += droite[i]; }
      mg /= n; md /= n;
      let pic = 0;
      const abs = Math.abs;
      for (let i = 0; i < n; i++) {
        gauche[i] -= mg; droite[i] -= md;
        const x = abs(gauche[i]), y = abs(droite[i]);
        if (x > pic) pic = x; if (y > pic) pic = y;
      }
      if (pic > .86) {
        const g = .86 / pic;
        for (let i = 0; i < n; i++) { gauche[i] *= g; droite[i] *= g; }
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
