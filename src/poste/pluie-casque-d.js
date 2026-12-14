(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const borner = (x, a, b) => Math.max(a, Math.min(b, x));

  function entier(v, defaut) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    if (typeof v !== 'string') return defaut;
    let h = 2166136261;
    for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function alea(s) {
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  B.poste['pluie-casque-d'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? Math.round(borner(o.taux, 8000, 192000)) : 48000;
      const force = Number.isFinite(o.force) ? borner(o.force, 0, 1) : .7;
      const graine = entier(o.graine, 630) ^ Math.imul(entier(o.variante, 0), 0x9e3779b1);
      const n = taux * 6;
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      const pole = f => 1 - Math.exp(-TAU * f / taux);
      const a = pole(260), b = pole(1300), c = pole(92), d = pole(900);
      const fond = .17 * Math.sqrt(force);
      let bas = 0, haut = 0, infra = 0, l = 0, r = 0;
      // Fond diffus amorti par le casque. Un tour chauffe les filtres IIR ;
      // le même bruit rejoué les laisse dans leur état périodique stable.
      for (let tour = 0; tour < 2; tour++) {
        const u = alea(graine ^ 0x68bc21eb);
        for (let i = 0; i < n; i++) {
          const x = 2 * u() - 1;
          haut += b * (x - haut);
          bas += a * (haut - bas);
          infra += c * (bas - infra);
          l += d * (2 * u() - 1 - l);
          r += d * (2 * u() - 1 - r);
          if (tour) {
            const commun = .78 * (bas - infra) + .21 * haut;
            gauche[i] = fond * (commun + .26 * l);
            droite[i] = fond * (commun + .26 * r);
          }
        }
      }
      const u = alea(graine ^ 0xa53c91d7);
      // Chaque goutte : choc à bande large, deux modes amortis et une éclaboussure.
      // Coque sourde / polycarbonate de la visière plus sec, mais jamais de cloche.
      function impact(debut, visiere, taille, cote, gain) {
        const f1 = (visiere ? 1250 + 850 * u() : 380 + 540 * u()) / (.84 + .32 * taille);
        const f2 = (visiere ? 2550 + 1850 * u() : 950 + 700 * u()) / (.9 + .2 * taille);
        const angle1 = TAU * Math.min(f1, taux * .35) / taux;
        const angle2 = TAU * Math.min(f2, taux * .41) / taux;
        const duree = (visiere ? .0025 : .0048) * (.8 + .6 * taille);
        const amort1 = Math.exp(-1 / (taux * duree));
        const amort2 = Math.exp(-1 / (taux * duree * .53));
        const k1 = 2 * amort1 * Math.cos(angle1), k2 = 2 * amort2 * Math.cos(angle2);
        const p1 = amort1 * amort1, p2 = amort2 * amort2;
        let y1 = Math.sin(angle1), z1 = 0, y2 = Math.sin(angle2), z2 = 0;
        const filtre = pole(visiere ? Math.min(5700, taux * .39) : 1800);
        const lent = pole(visiere ? 850 : 330);
        const chute = Math.exp(-1 / (taux * (visiere ? .0017 : .0029) * (1 + taille)));
        const attaque = 1 / Math.max(2, taux * .00022);
        const bruitAlea = alea(Math.floor(u() * 4294967296));
        let bruit = 0, grave = 0, env = 1;
        const pan = borner(cote, -.84, .84);
        const g = gain * Math.sqrt((1 - pan) * .5), d = gain * Math.sqrt((1 + pan) * .5);
        const retard = Math.round(taux * .00027 * Math.abs(pan));
        let ig = (debut + (pan > 0 ? retard : 0)) % n;
        let id = (debut + (pan < 0 ? retard : 0)) % n;
        const longueur = Math.ceil(taux * duree * 9);
        for (let j = 0; j < longueur; j++) {
          bruit += filtre * (2 * bruitAlea() - 1 - bruit);
          grave += lent * (bruit - grave);
          const h = Math.min(1, (j + 1) * attaque);
          // Fin lissée de la résonance, y compris si elle traverse le raccord.
          const fin = Math.min(1, (longueur - j) / (taux * .002));
          const x = h * fin * (.64 * (bruit - grave) * env + .28 * y1 + .13 * y2);
          gauche[ig] += g * x;
          droite[id] += d * x;
          if (++ig === n) ig = 0;
          if (++id === n) id = 0;
          const a1 = k1 * y1 - p1 * z1, a2 = k2 * y2 - p2 * z2;
          z1 = y1; y1 = a1; z2 = y2; y2 = a2;
          env *= chute;
        }
      }
      // Arrivées irrégulières : quelques petites rafales et rares gouttes lourdes.
      // Les événements sont placés sur un cercle de six secondes.
      const rythme = 10 + 48 * force;
      const decalage = Math.floor(u() * n);
      let instant = 0;
      while (instant < 6) {
        const t = TAU * instant / 6;
        const densite = 1 + .24 * Math.sin(t + 1.7) + .16 * Math.sin(3 * t + .8);
        instant += -Math.log(Math.max(1e-9, 1 - u())) / (rythme * densite);
        if (instant >= 6) break;
        const taille = Math.pow(u(), 1.7);
        const visiere = u() < .47;
        const cote = (2 * u() - 1) * (visiere ? .51 : .83);
        const gain = Math.sqrt(force) * (.045 + .70 * taille) * (.75 + .25 * u());
        const debut = (Math.floor(instant * taux) + decalage) % n;
        impact(debut, visiere, taille, cote, gain);
        if (taille > .66 && u() < .48) {
          // Éclaboussure secondaire asymétrique d'une goutte sur une surface mouillée.
          impact((debut + Math.round(taux * (.004 + .011 * u()))) % n,
            visiere, taille * .4, borner(cote + .18 * (u() - .5), -.84, .84), gain * .26);
        }
      }
      // Suppression de la composante continue, puis réserve de crête commune.
      let mg = 0, md = 0;
      for (let i = 0; i < n; i++) { mg += gauche[i]; md += droite[i]; }
      mg /= n; md /= n;
      let pic = 0;
      for (let i = 0; i < n; i++) {
        gauche[i] -= mg; droite[i] -= md;
        pic = Math.max(pic, Math.abs(gauche[i]), Math.abs(droite[i]));
      }
      if (pic > .84) {
        const gain = .84 / pic;
        for (let i = 0; i < n; i++) { gauche[i] *= gain; droite[i] *= gain; }
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
