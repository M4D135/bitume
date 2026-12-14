(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  function entier(v, defaut) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    if (typeof v !== 'string') return defaut;
    let h = 2166136261;
    for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function alea(s) {
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const fondu = x => x * x * (3 - 2 * x);
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const taux = Number.isFinite(o.taux) ? borne(Math.round(o.taux), 8000, 192000) : 48000;
    const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : .75;
    const seed = entier(o.graine, 46) ^ Math.imul(entier(o.variante, 0), 0x9e3779b1);
    const n = taux * 10, recouvrement = Math.round(taux * .32);
    const gauche = new Float32Array(n), droite = new Float32Array(n);
    if (force === 0) return { gauche, droite };
    const r = alea(seed), evenement = alea(seed ^ 0x849e331d), bruit = alea(seed ^ 0xf9286ac1);
    const p0 = r() * TAU, p1 = r() * TAU, p2 = r() * TAU;
    const coef = f => 1 - Math.exp(-TAU * f / taux);
    // Couronne haute : souffle grave commun, bruissement médium, feuilles
    // cassantes en stéréo. Les rafales modulent chaque lisière différemment.
    const a = coef(95), b = coef(460), c = coef(1800), d = coef(Math.min(6300, taux * .36));
    let grave = 0, moyen = 0, l1 = 0, l2 = 0, l3 = 0, r1 = 0, r2 = 0, r3 = 0;
    let vent = 0, cible = 0, vl = 0, vr = 0, cl = 0, cr = 0;
    const bloc = 32, lissage = coef(19);
    for (let i = -Math.round(taux * .14); i < n + recouvrement; i++) {
      if ((i & (bloc - 1)) === 0) {
        const t = TAU * i / n;
        cible = .54 + .23 * Math.sin(t + p0) + .13 * Math.sin(3 * t + p1) + .07 * Math.sin(7 * t + p2);
        cl = .82 + .25 * Math.sin(2 * t + p2) + .11 * Math.sin(11 * t + p0)
          + .12 * Math.sin(47 * t + 2 * Math.sin(3 * t + p1));
        cr = .82 + .25 * Math.sin(2 * t + p1 + 1.8) + .11 * Math.sin(9 * t + p2)
          + .10 * Math.sin(63 * t + 2 * Math.sin(5 * t + p0));
      }
      vent += lissage * (cible - vent); vl += lissage * (cl - vl); vr += lissage * (cr - vr);
      const x = 2 * r() - 1, l = 2 * r() - 1, rr = 2 * r() - 1;
      grave += a * (x - grave); moyen += b * (x - moyen);
      l1 += b * (l - l1); l2 += c * (l - l2); l3 += d * (l - l3);
      r1 += b * (rr - r1); r2 += c * (rr - r2); r3 += d * (rr - r3);
      const commun = (.23 * grave + .12 * (moyen - grave)) * (.42 + vent);
      const k = .25 + 1.05 * vent * vent;
      const g = commun + k * vl * (.32 * (l2 - l1) + .20 * (l3 - l2));
      const dr = commun + k * vr * (.32 * (r2 - r1) + .20 * (r3 - r2));
      if (i < 0) continue;
      if (i < n) { gauche[i] = g; droite[i] = dr; }
      else {
        // La continuation réelle de la dernière rafale raccorde le début.
        const j = i - n, f = fondu(j / (recouvrement - 1));
        gauche[j] = g * (1 - f) + gauche[j] * f;
        droite[j] = dr * (1 - f) + droite[j] * f;
      }
    }
    // Élimine aussi le saut résiduel d’un échantillon, en répartissant
    // sa correction sur 4 ms avec pente nulle aux extrémités.
    const raccord = Math.round(taux * .004);
    const dg = gauche[n - 1] - gauche[0], dd = droite[n - 1] - droite[0];
    for (let i = 0; i < raccord; i++) {
      const f = 1 - fondu(i / (raccord - 1));
      gauche[i] += dg * f; droite[i] += dd * f;
    }
    function placer(i, v, pan) {
      // Une réflexion diffuse de l'autre côté du chemin ; pas de longue réverbération.
      const g = .74 - .38 * pan, d = .74 + .38 * pan;
      gauche[i] += v * g; droite[i] += v * d;
      const j = i + Math.round(taux * .028);
      if (j < n) { gauche[j] += v * d * .12; droite[j] += v * g * .12; }
    }
    // Une seule rupture de branche, précédée de quelques fibres sous tension.
    const rupture = 4.15 + evenement() * 1.25, pan = .25 + .35 * evenement();
    for (const [decalage, gain, duree] of [[-.12,.17,.052],[-.045,.26,.034],[0,1,.21],[.022,.32,.073],[.094,.12,.08]]) {
      const debut = Math.round((rupture + decalage) * taux), m = Math.round(duree * taux);
      let bas = 0, haut = 0;
      const f0 = 155 + 65 * evenement(), f1 = 530 + 130 * evenement();
      for (let j = 0; j < m; j++) {
        const t = j / taux, x = 2 * bruit() - 1;
        bas += b * (x - bas); haut += d * (x - haut);
        const env = fondu(Math.min(1, t / .0018)) * Math.exp(-t / .029) * fondu(Math.min(1, (m - 1 - j) / (taux * .012)));
        const bois = .19 * Math.sin(TAU * f0 * t) + .10 * Math.sin(TAU * f1 * t) + .42 * (haut - bas) + .24 * bas;
        placer(debut + j, .74 * gain * env * bois, pan);
      }
    }
    // Deux oiseaux éloignés, de part et d'autre du circuit. Petits appels
    // non isochrones, glissés, harmoniques faibles et aigus amortis par les arbres.
    function chant(debut, pan, hauteur, notes, gain) {
      for (const [delai, duree, f0, f1] of notes) {
        const i0 = Math.round((debut + delai) * taux), m = Math.round(duree * taux);
        let phase = evenement() * TAU;
        for (let j = 0; j < m; j++) {
          const u = j / (m - 1), t = j / taux;
          const courbe = u + .18 * Math.sin(TAU * u);
          const f = Math.min(taux * .42, hauteur * (f0 + (f1 - f0) * courbe) + 32 * Math.sin(TAU * 23 * t));
          phase += TAU * f / taux;
          const env = Math.sin(Math.PI * u) ** 2 * (.86 + .10 * Math.sin(TAU * 29 * t) + .04 * Math.sin(TAU * 67 * t + .7));
          const harmonique = f * 2 < taux * .45 ? .09 * Math.sin(2 * phase + .6) : 0;
          placer(i0 + j, gain * env * (Math.sin(phase) + harmonique), pan);
        }
      }
    }
    chant(1.1 + evenement() * .65, -.73, .93 + .14 * evenement(), [[0,.105,2850,2100],[.15,.095,2480,3060],[.31,.16,2960,2250]], .052);
    chant(7.0 + evenement() * .65, .66, .93 + .14 * evenement(), [[0,.19,1730,2400],[.26,.14,2290,1850]], .046);
    // Suppression de la moyenne et plafond commun, sans compresseur ni écrêtage.
    let sg = 0, sd = 0, pic = 0;
    for (let i = 0; i < n; i++) { sg += gauche[i]; sd += droite[i]; }
    sg /= n; sd /= n;
    for (let i = 0; i < n; i++) pic = Math.max(pic, Math.abs(gauche[i] - sg), Math.abs(droite[i] - sd));
    const gain = force * Math.min(1, .84 / (pic || 1));
    for (let i = 0; i < n; i++) { gauche[i] = (gauche[i] - sg) * gain; droite[i] = (droite[i] - sd) * gain; }
    return { gauche, droite };
  }
  B.poste['foret-automne-a'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
