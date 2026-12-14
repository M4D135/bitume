(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const DUREE = 12;
  const TAU = 2 * Math.PI;
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  function graineEntiere(x, defaut) {
    if (typeof x === 'number' && Number.isFinite(x)) return x >>> 0;
    if (typeof x === 'string') {
      let h = 2166136261;
      for (let i = 0; i < x.length; i++) h = Math.imul(h ^ x.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return defaut;
  }
  function alea(s) {
    s = (s >>> 0) || 0x6d2b79f5;
    return () => {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      return (s >>> 0) / 4294967296;
    };
  }
  function courbe(r, noeuds, taille) {
    const v = Float64Array.from({ length: noeuds }, r);
    const a = new Float32Array(taille);
    for (let i = 0; i < taille; i++) {
      const p = i * noeuds / taille, k = Math.floor(p), f = p - k;
      const u = f * f * (3 - 2 * f);
      a[i] = v[k] + (v[(k + 1) % noeuds] - v[k]) * u;
    }
    return a;
  }
  function coefficient(hz, taux) {
    return 1 - Math.exp(-TAU * Math.min(hz, taux * .44) / taux);
  }
  // Bruit de feuilles en bandes larges. Les états des filtres sont amorcés
  // avec la fin du même tampon : pas de silence ni de remise à zéro au raccord.
  function froissement(a, taux, controle, force, decalage) {
    const n = a.length, m = controle.length, pas = m / n;
    const gain = force * Math.sqrt(Math.max(1, taux / 48000));
    const c0 = coefficient(230, taux), c1 = coefficient(1450, taux);
    const c2 = coefficient(5600, taux), c3 = coefficient(10800, taux);
    let l0 = 0, l1 = 0, l2 = 0, l3 = 0;
    const depart = n - Math.min(n, Math.ceil(taux * .06));
    for (let i = depart; i < n; i++) {
      const x = a[i];
      l0 += c0 * (x - l0); l1 += c1 * (x - l1);
      l2 += c2 * (x - l2); l3 += c3 * (x - l3);
    }
    for (let i = 0; i < n; i++) {
      const x = a[i], p = i * pas + decalage, j = Math.floor(p), u = p - j;
      const k = j % m, suivant = k + 1 === m ? 0 : k + 1;
      const souffle = controle[k] + u * (controle[suivant] - controle[k]);
      l0 += c0 * (x - l0); l1 += c1 * (x - l1);
      l2 += c2 * (x - l2); l3 += c3 * (x - l3);
      a[i] = gain * souffle * (.44 * (l1 - l0) + .86 * (l2 - l1) + .55 * (l3 - l2));
    }
  }
  // Craquement sec, puis vibrations amorties de bois et petits éclats bruités.
  // Attaque et extinction continues, événement réparti circulairement si besoin.
  function craquement(g, d, taux, position, amplitude, pan, r) {
    const duree = .09 + .11 * r(), n = Math.round(duree * taux);
    const attaque = Math.max(2, Math.round(taux * (.0007 + .0007 * r())));
    const f1 = 180 + 200 * r(), f2 = 520 + 410 * r(), f3 = 1100 + 850 * r();
    const w1 = TAU * f1 / taux, w2 = TAU * f2 / taux, w3 = TAU * f3 / taux;
    const a1 = 2 * Math.cos(w1), a2 = 2 * Math.cos(w2), a3 = 2 * Math.cos(w3);
    let x1 = Math.sin(w1), y1 = 0, x2 = Math.sin(w2), y2 = 0, x3 = Math.sin(w3), y3 = 0;
    const e1 = Math.exp(-1 / (taux * .035)), e2 = Math.exp(-1 / (taux * .012));
    const e3 = Math.exp(-1 / (taux * .0045));
    let v1 = 1, v2 = 1, v3 = 1, filtre = 0, i = position;
    const cg = Math.sqrt(1 - pan), cd = Math.sqrt(pan);
    for (let j = 0; j < n; j++) {
      const bruit = 2 * r() - 1;
      filtre += .24 * (bruit - filtre);
      const env = Math.min(1, j / attaque, (n - 1 - j) / (n * .25));
      const s = amplitude * env * (.68 * v3 * bruit + .42 * v2 * filtre +
        .37 * v1 * x1 + .24 * v2 * x2 + .13 * v3 * x3);
      g[i] += cg * s; d[i] += cd * s;
      if (++i === g.length) i = 0;
      let z = a1 * x1 - y1; y1 = x1; x1 = z;
      z = a2 * x2 - y2; y2 = x2; x2 = z;
      z = a3 * x3 - y3; y3 = x3; x3 = z;
      v1 *= e1; v2 *= e2; v3 *= e3;
    }
  }
  // Déplacement de l'origine de quelques millisecondes vers une jonction
  // naturellement calme : aucun fondu, échantillon perdu ou silence ajouté.
  function raccord(g, d, taux) {
    let meilleur = Infinity, coupe = 0;
    for (let i = 1; i < Math.round(taux * .012); i++) {
      const a = g[i] - g[i - 1], b = d[i] - d[i - 1];
      const score = a * a + b * b;
      if (score < meilleur) { meilleur = score; coupe = i; }
    }
    for (const a of [g, d]) {
      const debut = a.slice(0, coupe);
      a.copyWithin(0, coupe);
      a.set(debut, a.length - coupe);
    }
  }
  B.poste['son-feuillage'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? borne(Math.round(o.taux), 8000, 192000) : 48000;
      const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : .65;
      const n = taux * DUREE, gauche = new Float32Array(n), droite = new Float32Array(n);
      if (force === 0) return { gauche, droite };
      const seed = graineEntiere(o.graine, 18) ^ Math.imul(graineEntiere(o.variante, 0), 0x9e3779b1);
      const r = alea(seed ^ 0x85ebca6b), rEnv = alea(seed ^ 0x243f6a88), rBois = alea(seed ^ 0xb7e15162);
      const m = DUREE * 200;
      const vague = courbe(rEnv, 8, m), plis = courbe(rEnv, 71, m), frissons = courbe(rEnv, 253, m);
      const controle = new Float32Array(m);
      for (let i = 0; i < m; i++) {
        const rafale = .20 + .80 * vague[i] * vague[i];
        controle[i] = (.13 + .87 * rafale) * (.37 + .63 * plis[i]) * (.60 + .40 * frissons[i]);
      }
      for (let i = 0; i < n; i++) {
        const commun = 2 * r() - 1;
        gauche[i] = .68 * commun + .73 * (2 * r() - 1);
        droite[i] = .68 * commun + .73 * (2 * r() - 1);
      }
      froissement(gauche, taux, controle, force, 0);
      froissement(droite, taux, controle, force, 7);
      // 1 à 4 événements espacés, dont la position et le timbre sont propres à la graine.
      const nombre = 1 + Math.floor(3.9 * force);
      const rotation = rBois();
      for (let k = 0; k < nombre; k++) {
        const t = (rotation + (k + .18 + .64 * rBois()) / nombre) % 1;
        craquement(gauche, droite, taux, Math.floor(t * n),
          force * (.29 + .32 * rBois()), .12 + .76 * rBois(), alea(Math.floor(rBois() * 4294967296)));
        // Quelques fibres cèdent en cascade, sans cadence régulière.
        if (force > .55 && rBois() < .38) {
          const suite = (Math.floor(t * n) + Math.round(taux * (.026 + .040 * rBois()))) % n;
          craquement(gauche, droite, taux, suite, force * (.10 + .13 * rBois()), .25 + .50 * rBois(), alea(Math.floor(rBois() * 4294967296)));
        }
      }
      // Retrait du continu et limite de crête commune, préservant la stéréo.
      let mg = 0, md = 0;
      for (let i = 0; i < n; i++) { mg += gauche[i]; md += droite[i]; }
      mg /= n; md /= n;
      let pic = 0;
      for (let i = 0; i < n; i++) {
        gauche[i] -= mg; droite[i] -= md;
        pic = Math.max(pic, Math.abs(gauche[i]), Math.abs(droite[i]));
      }
      if (pic > .86) {
        const gain = .86 / pic;
        for (let i = 0; i < n; i++) { gauche[i] *= gain; droite[i] *= gain; }
      }
      raccord(gauche, droite, taux);
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
