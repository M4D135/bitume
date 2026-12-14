(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const { sin, cos, exp, PI, min, max, round, imul, abs } = Math;
  const TAU = 2 * PI;
  // Un événement de 500 ms : compression, friction intermittente, détente.
  // La graine et la variante choisissent les reprises de glissement.
  const borne = (x, a, b) => x < a ? a : x > b ? b : x;
  function entier(x, repli) {
    if (typeof x === 'number' && Number.isFinite(x)) return x >>> 0;
    if (typeof x !== 'string') return repli;
    let h = 2166136261;
    for (let i = 0; i < x.length; i++) h = imul(h ^ x.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function alea(s) {
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = imul(s ^ (s >>> 15), 1 | s);
      t ^= t + imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  B.poste['grincement-suspension'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? borne(round(o.taux), 8000, 192000) : 48000;
      const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : .65;
      const n = round(taux * .5), gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      const r = alea(entier(o.graine, 152) ^ imul(entier(o.variante, 0), 0x9e3779b1));
      const phase0 = TAU * r(), decalage = 2 * r() - 1;
      const sommet = .39 + .15 * r();
      const frein = 1 - exp(-TAU * 1350 / taux);
      const acc = min(.43 * taux / 4200, 1);
      const lissage = 1 - exp(-TAU * 65 / taux);
      const rayon = exp(-PI * 650 / taux);
      const pole = 2 * rayon * cos(TAU * 4000 * acc / taux);
      const pole2 = rayon * rayon;
      let p = phase0, q = phase0 * .57, bruitBas = 0, lent = 0, metal1 = 0, metal2 = 0;
      let position = .025 + .04 * r(), largeur = .02 + .025 * r(), gain = .5 + .5 * r();
      let sommeG = 0, sommeD = 0, poids = 0;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), t = i / taux;
        if (t > position + largeur) {
          position = t + .008 + .04 * r();
          largeur = .014 + .04 * r(); gain = .4 + .6 * r();
        }
        const w = borne((t - position) / largeur, 0, 1);
        const accroc = w > 0 && w < 1 ? gain * sin(PI * w) ** 2 : 0;
        const c = sin(PI * (u < sommet ? .5 * u / sommet : .5 + .5 * (u - sommet) / (1 - sommet)));
        const compression = c * (.65 + .35 * c);
        const env = sin(PI * u) ** 2;
        const bruit = 2 * r() - 1;
        bruitBas += frein * (bruit - bruitBas);
        lent += lissage * (bruit - lent);
        const metal = (1 - rayon) * bruit + pole * metal1 - pole2 * metal2;
        metal2 = metal1; metal1 = metal;
        const f = acc * (2680 + 340 * force + 1030 * compression + 65 * decalage + 100 * accroc + 340 * lent);
        p += TAU * f / taux;
        q += TAU * f * .72 / taux;
        // Les micro-ruptures du contact modulent le mode principal, sans clic.
        const friction = (.30 + .70 * accroc) * (1 + .14 * metal);
        const aigu = friction * sin(p + .17 * accroc * metal);
        const corps = .10 * sin(q) + .23 * accroc * metal + .055 * (bruit - bruitBas);
        const amp = env * force * .72;
        const l = amp * (aigu + corps), d = amp * (friction * sin(p + .13 + .17 * accroc * metal) + corps * .91 + .025 * metal2);
        gauche[i] = l; droite[i] = d;
        sommeG += gauche[i]; sommeD += droite[i]; poids += env;
      }
      // Retrait du continu pondéré par l’enveloppe : les bords restent nuls.
      let pic = 0;
      for (let i = 0; i < n; i++) {
        const env = sin(PI * i / (n - 1)) ** 2;
        gauche[i] -= sommeG * env / poids; droite[i] -= sommeD * env / poids;
        const pg = abs(gauche[i]), pd = abs(droite[i]);
        if (pg > pic) pic = pg;
        if (pd > pic) pic = pd;
      }
      const facteur = pic > .86 ? .86 / pic : 1;
      if (facteur < 1) for (let i = 0; i < n; i++) { gauche[i] *= facteur; droite[i] *= facteur; }
      gauche[0] = droite[0] = gauche[n - 1] = droite[n - 1] = 0;
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
