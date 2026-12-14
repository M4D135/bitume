(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const DUREE = 6, TAU = 2 * Math.PI;
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  function graineEntiere(x, defaut) {
    if (typeof x === 'number' && Number.isFinite(x)) return x >>> 0;
    if (typeof x !== 'string') return defaut;
    let h = 2166136261;
    for (let i = 0; i < x.length; i++) h = Math.imul(h ^ x.charCodeAt(i), 16777619);
    return h >>> 0;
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
  const coefficient = (f, fs) => 1 - Math.exp(-TAU * f / fs);

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const fs = Number.isFinite(o.taux) ? borne(Math.round(o.taux), 8000, 192000) : 48000;
    const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : .68;
    const g = graineEntiere(o.graine, 444), v = graineEntiere(o.variante, 0);
    const r = alea(g ^ Math.imul(v + 1, 0x9e3779b1));
    const fond = alea(g ^ Math.imul(v + 1, 0x85ebca6b) ^ 0xc2b2ae35);
    const N = DUREE * fs, gauche = new Float32Array(N), droite = new Float32Array(N);
    if (force === 0) return { gauche, droite };

    // Bruit de pluie distant : transmission amortie par la coque et la mousse.
    // Le filtre est amorcé avec la fin du même bruit, et non par du silence.
    const commun = new Float32Array(N), lateral = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      commun[i] = 2 * fond() - 1;
      lateral[i] = 2 * fond() - 1;
    }
    const a = coefficient(170, fs), b = coefficient(1450, fs), c = coefficient(3300, fs), dFiltre = coefficient(2300, fs);
    let bas = 0, milieu = 0, haut = 0, coteBas = 0, coteHaut = 0, amortiCommun = 0, amortiCote = 0;
    // Enveloppe cyclique interpolée, sans marche ni extinction au raccord.
    const houles = Array.from({ length: 13 }, () => .77 + .46 * r());
    const amplitude = (.058 + .11 * force) * Math.sqrt(force * fs / 48000);
    for (let k = -Math.ceil(.09 * fs); k < N; k++) {
      const i = k < 0 ? N + k : k, x = commun[i], y = lateral[i];
      bas += a * (x - bas); milieu += b * (x - milieu); haut += c * (x - haut);
      coteBas += b * (y - coteBas); coteHaut += c * (y - coteHaut);
      amortiCommun += dFiltre * (.82 * (milieu - bas) + .18 * (haut - milieu) - amortiCommun);
      amortiCote += dFiltre * (.14 * coteBas + .14 * (coteHaut - coteBas) - amortiCote);
      if (k < 0) continue;
      const u = k * houles.length / N, j = u | 0, t = u - j, s = t * t * (3 - 2 * t);
      const gain = amplitude * (houles[j] + s * (houles[(j + 1) % houles.length] - houles[j]));
      const m = gain * amortiCommun;
      const st = gain * amortiCote;
      gauche[i] = m + st; droite[i] = m - .83 * st;
    }

    // Impact à position aléatoire : impulsion amortie, modes de coque ou de
    // polycarbonate, projection granuleuse. Les retards interauraux et tous
    // les échantillons des queues traversent le raccord modulo N.
    function goutte(debut, taille, visiere, pan, micro) {
      const p = .5 + .5 * pan, gl = Math.sqrt(1 - p), gr = Math.sqrt(p);
      const delai = Math.round(Math.abs(pan) * .00029 * fs);
      let il = debut + (pan > 0 ? delai : 0), ir = debut + (pan < 0 ? delai : 0);
      if (il >= N) il -= N; if (ir >= N) ir -= N;
      const d = micro ? .006 + .007 * r() : .019 + .014 * r();
      const n = Math.round(d * fs), attaque = Math.max(2, Math.round((micro ? .00011 + .00014 * r() : .00016 + .00042 * r()) * fs));
      const amorti = Math.exp(-1 / (fs * d * .16));
      const eclat = Math.exp(-1 / (fs * (visiere ? .0012 : .0025)));
      const f1 = (visiere ? 1450 + 1450 * r() : 360 + 610 * r()) * (1.13 - .24 * taille);
      const f2 = (visiere ? 2900 + 1800 * r() : 1000 + 1150 * r()) * (1.12 - .19 * taille);
      const w1 = TAU * Math.min(f1, .41 * fs) / fs, w2 = TAU * Math.min(f2, .44 * fs) / fs;
      const q1 = Math.exp(-1 / (fs * (visiere ? .0015 + .0013 * r() : .0034 + .0021 * r()))), q2 = Math.exp(-1 / (fs * .0014));
      const A = 2 * q1 * Math.cos(w1), C = 2 * q2 * Math.cos(w2), Q = q1 * q1, R = q2 * q2;
      let s1 = Math.sin(w1), z1 = 0, s2 = Math.sin(w2), z2 = 0;
      let env = 1, brillant = 1, precedent = 0, sourd = 0, grave = 0;
      const gain = (micro ? .037 : .43) * taille * Math.sqrt(force);
      const poids1 = (visiere ? .33 : .56) + .17 * r(), poids2 = .10 + .18 * r();
      const grain = alea((r() * 4294967296) >>> 0);
      const polarite = r() < .5 ? -1 : 1;
      for (let k = 0; k < n; k++) {
        const x = 2 * grain() - 1;
        sourd += c * (x - sourd);
        grave += b * (sourd - grave);
        const bruit = sourd - precedent; precedent = sourd;
        const entree = Math.min(1, k / attaque);
        const sortie = Math.min(1, (n - 1 - k) / Math.max(2, n * .15));
        const y = polarite * gain * entree * sortie * (poids1 * s1 + poids2 * s2 + (visiere ? .82 : .39) * brillant * bruit + (visiere ? .54 : .24) * env * (sourd - grave) + .09 * env * grave);
        gauche[il] += y * gl; droite[ir] += y * gr;
        if (++il === N) il = 0; if (++ir === N) ir = 0;
        const t1 = A * s1 - Q * z1, t2 = C * s2 - R * z2;
        z1 = s1; s1 = t1; z2 = s2; s2 = t2;
        env *= amorti; brillant *= eclat;
      }
    }
    // Processus de Poisson avec intensité irrégulière. Les petites gouttes
    // indépendantes et les rares satellites évitent un roulement mécanique.
    for (let t = -Math.log(1 - r()) / (15 + 31 * force); t < DUREE; ) {
      const taille = .19 + .81 * Math.pow(r(), 1.7), visiere = r() < .57;
      const pan = borne((r() - r()) * 1.15 + (visiere ? -.06 : .12), -.94, .94);
      const i = Math.floor(t * fs);
      goutte(i, taille, visiere, pan, false);
      if (taille > .60 && r() < .63) {
        goutte((i + Math.round((.002 + .013 * r()) * fs)) % N, .3 + .6 * r(), visiere, borne(pan + .18 * (r() - .5), -.94, .94), true);
      }
      const j = Math.floor(t * houles.length / DUREE) % houles.length;
      t += -Math.log(1 - r()) / ((15 + 31 * force) * houles[j]);
    }
    for (let t = -Math.log(1 - r()) / (28 + 80 * force); t < DUREE; t += -Math.log(1 - r()) / (28 + 80 * force)) {
      goutte(Math.floor(t * fs), .26 + .74 * r(), r() < .55, (r() - r()) * .92, true);
    }

    // Suppression du continu sur la période complète ; aucun fondu artificiel.
    let ml = 0, mr = 0, pic = 0;
    for (let i = 0; i < N; i++) { ml += gauche[i]; mr += droite[i]; }
    ml /= N; mr /= N;
    for (let i = 0; i < N; i++) {
      gauche[i] -= ml; droite[i] -= mr;
      pic = Math.max(pic, Math.abs(gauche[i]), Math.abs(droite[i]));
    }
    if (pic > .86) {
      const gain = .86 / pic;
      for (let i = 0; i < N; i++) { gauche[i] *= gain; droite[i] *= gain; }
    }
    return { gauche, droite };
  }
  B.poste['pluie-casque-b'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
