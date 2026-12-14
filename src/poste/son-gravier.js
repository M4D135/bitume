(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, imul = Math.imul;
  const borne = (v, defaut) => Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : defaut;
  function graineEntiere(graine) {
    if (Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 159;
  }
  function bruit(x) {
    x = imul(x ^ x >>> 16, 0x7feb352d);
    x = imul(x ^ x >>> 15, 0x846ca68b);
    return ((x ^ x >>> 16) >>> 0) / 2147483648 - 1;
  }
  function alea(graine) {
    let x = graine || 0x6d2b79f5;
    return () => {
      x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
      return (x >>> 0) / 4294967296;
    };
  }
  const filtre = (hz, taux) => 1 - Math.exp(-TAU * hz / taux);

  // Cherche une coupe calme dans un signal déjà circulaire. Le micro-raccord
  // n'ajoute ni silence ni répétition audible, même lors d'un impact proche.
  function raccord(g, d, taux) {
    const n = g.length, limite = Math.round(taux * .045);
    let coupe = 1, meilleur = Infinity;
    for (let i = 2; i < limite; i++) {
      const a = g[i] - g[i - 1], b = d[i] - d[i - 1];
      const c = g[i + 1] - g[i] - (g[i - 1] - g[i - 2]);
      const e = d[i + 1] - d[i] - (d[i - 1] - d[i - 2]);
      const score = a*a + b*b + .18*(c*c + e*e);
      if (score < meilleur) { meilleur = score; coupe = i; }
    }
    const largeur = Math.max(2, Math.round(taux * .003));
    for (const canal of [g, d]) {
      canal.subarray(0, coupe).reverse(); canal.subarray(coupe).reverse(); canal.reverse();
      const milieu = (canal[0] + canal[n - 1]) * .5;
      const a = milieu - canal[0], b = milieu - canal[n - 1];
      for (let j = 0; j < largeur; j++) {
        const t = 1 - j / largeur, k = t*t*(3 - 2*t);
        canal[j] += a*k; canal[n - 1 - j] += b*k;
      }
      canal[0] = canal[n - 1] = milieu;
    }
  }

  B.poste['son-gravier'] = {
    // taux : Hz (8 à 192 kHz), force : intensité, variante : vitesse normalisée.
    // Le même tirage de vitesse conserve une famille de grains, sans échantillon.
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? Math.round(Math.max(8000, Math.min(192000, o.taux))) : 48000;
      const force = borne(o.force, 1), vitesse = borne(o.variante, .5);
      const n = taux * 6, gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      const graine = graineEntiere(o.graine), r = alea(graine ^ 0x593a7fb1);
      // Lit de roulement : deux bandes de bruit corrélées, sans tonalité moteur.
      // Les filtres sont amorcés par la fin du cycle, et non par du silence.
      const bas = filtre(180 + 200*vitesse, taux);
      const haut = filtre(Math.min(taux*.38, 2500 + 4200*vitesse), taux);
      const lent = filtre(13, taux), grondement = .19 + .10*vitesse;
      // Compense la densité spectrale du bruit discret lorsque le taux change.
      const bruitGain = Math.sqrt(taux/48000);
      let a = 0, b = 0, c = 0, e = 0, m = 0, h1 = 0, h2 = 0;
      const chauffe = Math.min(n, Math.ceil(taux*.2));
      for (let i = -chauffe; i < n; i++) {
        const k = (i < 0 ? i + n : i) + graine | 0;
        const u = bruit(k), v = bruit(k ^ 0x324d6fa9);
        a += bas*(u-a); b += haut*(u-b);
        c += bas*(v-c); e += haut*(v-e);
        h1 += haut*(b-h1); h2 += haut*(e-h2);
        m += lent*(u-m);
        if (i < 0) continue;
        const enveloppe = 1 + 8*m*bruitGain;
        const l = grondement*a + (.090 + .085*vitesse)*(h1-a);
        const z = grondement*c + (.090 + .085*vitesse)*(h2-c);
        gauche[i] = bruitGain*enveloppe*(l + .36*z);
        droite[i] = bruitGain*enveloppe*(z + .36*l);
      }
      // Projections : beaucoup de petits éclats minéraux, quelques chocs secs
      // sur les passages de roue et la tôle, avec deux résonances très amorties.
      // Les événements se prolongent modulo n à travers le raccord.
      function impact(debut, gros, indice) {
        const duree = gros ? .008 + .013*r() : .002 + .009*r();
        const compte = Math.max(4, Math.round(taux*duree));
        const attaque = Math.max(1, Math.round(taux*(.00013 + .00038*r())));
        const dec = Math.exp(-5.4/compte);
        const frequence = Math.min(taux*.41, (gros ? 320 + 1320*r() : 1400 + 4900*r())*(.78+.38*vitesse));
        const w = TAU*frequence/taux, w2 = TAU*Math.min(taux*.44, frequence*(gros ? 2.1+1.4*r() : 1.37+.53*r()))/taux;
        const amort = Math.exp(-8.1/compte), coef = 2*amort*Math.cos(w), coef2 = 2*amort*Math.cos(w2), carre = amort*amort;
        let s0 = 0, s1 = Math.sin(w), t0 = 0, t1 = Math.sin(w2), env = 1, lp = 0, prev = 0;
        const f = filtre(Math.min(taux*.4, 2800 + 4200*r()), taux);
        const volume = (gros ? .14 + .26*r() : .030 + .115*r())*(.66+.48*vitesse);
        const cote = (r()-.5)*1.6, gl = (1-.65*cote)*volume, dr = (1+.65*cote)*volume;
        const retard = Math.round(Math.abs(cote)*taux*.00032);
        const cle = (graine ^ imul(indice+1, 0x9e3779b1)) | 0;
        const inverseQueue = 1/Math.max(1, compte*.12), bruitImpact = bruitGain*(gros ? .95 : 1.24);
        for (let j = 0; j < compte; j++) {
          const blanc = bruit(cle+j); lp += f*(blanc-lp);
          const ac = lp - .43*prev; prev = lp;
          const attaqueGain = j < attaque ? j/attaque : 1;
          const reste = (compte-1-j)*inverseQueue, queue = reste < 1 ? reste : 1;
          const signal = attaqueGain*queue*(env*ac*bruitImpact + (gros ? .66 : .31)*(s1+.32*t1));
          const i = debut+j; const k = i >= n ? i-n : i;
          const it = k+retard; const q = it >= n ? it-n : it;
          gauche[cote > 0 ? q : k] += signal*gl;
          droite[cote > 0 ? k : q] += signal*dr;
          const s = coef*s1-carre*s0, t = coef2*t1-carre*t0;
          s0=s1; s1=s; t0=t1; t1=t; env*=dec;
        }
      }
      const grains = Math.round(6*(95+235*vitesse));
      const chocs = Math.round(6*(7+24*vitesse));
      // Instants indépendants et grappes courtes : aucune cadence régulière.
      for (let j = 0; j < grains; j++) {
        const debut = Math.floor(n*r());
        impact(debut, false, j);
        if (r() < .20+.16*vitesse) impact((debut+Math.round(taux*(.001+.006*r())))%n, false, grains+chocs+j);
      }
      for (let j = 0; j < chocs; j++) impact(Math.floor(n*r()), true, grains+j);
      raccord(gauche, droite, taux);
      // Retrait exact de la moyenne avant le gain commun, sans écrasement stéréo.
      let sg=0, sd=0, pic=0;
      for (let i=0;i<n;i++) { sg+=gauche[i]; sd+=droite[i]; }
      sg/=n; sd/=n;
      for (let i=0;i<n;i++) {
        const g=gauche[i]-sg, d=droite[i]-sd;
        const ag=g<0?-g:g, ad=d<0?-d:d;
        if (ag>pic) pic=ag; if (ad>pic) pic=ad;
      }
      const gain=force*(pic>.85?.85/pic:1);
      for (let i=0;i<n;i++) { gauche[i]=(gauche[i]-sg)*gain; droite[i]=(droite[i]-sd)*gain; }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
