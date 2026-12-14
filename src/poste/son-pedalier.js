(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const { min, max, abs } = Math;
  const borne = (x, a, b) => max(a, min(b, x));

  function alea(graine) {
    let s = 46;
    if (typeof graine === 'number' && Number.isFinite(graine)) s = graine >>> 0;
    else if (typeof graine === 'string') {
      s = 2166136261;
      for (let i = 0; i < graine.length; i++) s = Math.imul(s ^ graine.charCodeAt(i), 16777619);
    }
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
    };
  }

  // Réponse impulsionnelle modale : une seule excitation, puis décroissance.
  // Deux pôles conjugués, sans sinus ni exponentielle dans la boucle audio.
  function mode(g, d, taux, debut, duree, hz, amort, gain, pan) {
    if (hz >= .44 * taux) return;
    const n = min(g.length - debut, Math.ceil(duree * taux));
    const w = TAU * hz / taux, r = Math.exp(-1 / (amort * taux));
    const a = 2 * r * Math.cos(w), b = r * r;
    let u = 0, v = -Math.sin(w) / r;
    const fin = max(1, Math.round(.003 * taux));
    const attaque = max(1, Math.round(.00045 * taux));
    const gainG = gain * (1 - pan), gainD = gain * (1 + pan);
    for (let i = 0; i < n; i++) {
      const x = u * (i < attaque ? i / attaque : i >= n - fin ? (n - 1 - i) / fin : 1);
      g[debut + i] += x * gainG;
      d[debut + i] += x * gainD;
      const suivant = a * u - b * v;
      v = u; u = suivant;
    }
  }

  // Friction sèche du pivot et choc de la butée : bruit filtré en bande,
  // décroissance très courte, stéréo proche et cohérente au centre.
  function grain(g, d, taux, debut, duree, amort, gain, pan, hasard, bas, haut) {
    const n = min(g.length - debut, Math.ceil(duree * taux));
    const k1 = 1 - Math.exp(-TAU * bas / taux);
    const k2 = 1 - Math.exp(-TAU * min(haut, .42 * taux) / taux);
    const decay = Math.exp(-1 / (amort * taux));
    const attaque = max(1, Math.round(.00035 * taux));
    const fin = max(1, Math.round(.002 * taux));
    let lent = 0, vite = 0, env = 1;
    const gainG = gain * (1 - pan), gainD = gain * (1 + pan);
    for (let i = 0; i < n; i++) {
      const x = hasard();
      lent += k1 * (x - lent); vite += k2 * (x - vite);
      const y = (vite - lent) * env * (i < attaque ? i / attaque : i >= n - fin ? (n - 1 - i) / fin : 1);
      g[debut + i] += y * gainG;
      d[debut + i] += y * gainD;
      env *= decay;
    }
  }

  // Annule la composante continue dans le clac initial uniquement :
  // ni pré-bruit, ni correction audible pendant l'extinction du ressort.
  function centrer(canal, debut, fin, actif) {
    let somme = 0, poids = 0;
    for (let i = debut; i < actif; i++) somme += canal[i];
    const n = fin - debut;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      poids += t * (1 - t);
    }
    const correction = somme / poids;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      canal[debut + i] -= correction * t * (1 - t);
    }
  }

  B.poste['son-pedalier'] = {
    // Variante 0 (ou normale) : enfoncement. Variante 1 (ou rapide) :
    // relâchement vif, retour du ressort à fréquence double et petite butée.
    // Force 0..1, taux 8..192 kHz, tampon fixe 160 ms, silence en fin.
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? borne(Math.round(o.taux), 8000, 192000) : 48000;
      const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : .7;
      const rapide = o.variante === 1 || o.variante === 'rapide' || o.variante === 'relache-vite';
      const g = new Float32Array(Math.round(.160 * taux));
      const d = new Float32Array(g.length);
      if (!force) return { gauche: g, droite: d };
      const hasard = alea(o.graine), e = Math.pow(force, .75);
      const accord = 1 + .035 * hasard(), pan = .06 * hasard();
      const deb = Math.round(.002 * taux);
      const impact = (i, volume) => {
        mode(g, d, taux, i, .034, 315 * accord, .0045, .27 * volume, pan);
        mode(g, d, taux, i, .028, 765 * accord, .0040, .28 * volume, pan);
        mode(g, d, taux, i, .018, 2140 * accord, .0028, .30 * volume, -pan);
        mode(g, d, taux, i, .014, 3860 * accord, .0016, .18 * volume, pan);
        grain(g, d, taux, i, .014, .0018, .62 * volume, pan, hasard, 420, 6900);
      };
      impact(deb, e * (rapide ? .82 : 1));
      // Une butée de rappel, plus faible que le choc principal.
      if (rapide) {
        const i = Math.round(.026 * taux);
        mode(g, d, taux, i, .020, 680 * accord, .0028, .13 * e, pan);
        mode(g, d, taux, i, .014, 2480 * accord, .0017, .14 * e, -pan);
        grain(g, d, taux, i, .009, .0013, .25 * e, pan, hasard, 680, 7200);
      }
      const retour = Math.round((rapide ? .011 : .019) * taux);
      const octave = rapide ? 2 : 1;
      mode(g, d, taux, retour, .058, 960 * accord * octave, .0085, .076 * e, -.09 + pan);
      mode(g, d, taux, retour, .046, 1510 * accord * octave, .0065, .037 * e, .09 + pan);
      mode(g, d, taux, retour, .035, 2260 * accord * octave, .006, .019 * e, pan);
      mode(g, d, taux, retour, .039, 1037 * accord * octave, .006, .023 * e, .03 + pan);
      // Trois contacts des spires, deux fois plus rapprochés au retour vif.
      for (let j = 0; j < 3; j++) {
        const i = retour + Math.round(j * .012 * taux / octave);
        grain(g, d, taux, i, .011, .0018, .077 * e * Math.pow(.54, j), -pan, hasard, 1050, 7800);
      }
      const actif = Math.ceil(.085 * taux) + 1;
      const finCorrection = Math.round(.022 * taux);
      centrer(g, deb, finCorrection, actif); centrer(d, deb, finCorrection, actif);
      let pic = 0;
      for (let i = 0; i < actif; i++) pic = max(pic, abs(g[i]), abs(d[i]));
      const volume = pic > .82 * e ? .82 * e / pic : 1;
      for (let i = 0; i < actif; i++) { g[i] *= volume; d[i] *= volume; }
      return { gauche: g, droite: d };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
