(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = 2 * Math.PI;
  const borner = (x, a, b) => Math.min(b, Math.max(a, x));
  function graineEntiere(graine, defaut) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return defaut;
  }
  function alea(graine) {
    let s = graine >>> 0 || 0x6d2b79f5;
    return () => {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      return (s >>> 0) / 4294967296;
    };
  }

  B.poste['son-drapeau'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? Math.round(borner(o.taux, 8000, 192000)) : 48000;
      const force = Number.isFinite(o.force) ? borner(o.force, 0, 1) : .6;
      const graine = graineEntiere(o.graine, 46) ^ Math.imul(graineEntiere(o.variante, 0), 0x9e3779b1);
      const n = taux * 8;
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      const tirage = alea(graine ^ 0x98f31b17);
      const pole = hz => 1 - Math.exp(-TAU * hz / taux);
      const rafales = Array.from({ length: 19 }, () => .20 + .80 * tirage() ** 1.6);
      function vent(i) {
        const x = i * rafales.length / n;
        const j = x | 0, t = x - j, u = t * t * (3 - 2 * t);
        const a = rafales[j % rafales.length], b = rafales[(j + 1) % rafales.length];
        return a + (b - a) * u;
      }

      // Froissement discret entre les battements : trois bandes larges de bruit.
      // On parcourt la même période deux fois pour amorcer les filtres à la jonction.
      const p1 = pole(90), p2 = pole(620), p3 = pole(4200), ps = pole(1600);
      let bas = 0, milieu = 0, haut = 0, cote = 0, coteHaut = 0;
      for (let tour = 0; tour < 2; tour++) {
        const bruit = alea(graine ^ 0xe7a1d65d), stereo = alea(graine ^ 0x12f00de3);
        for (let i = 0; i < n; i++) {
          const x = 2 * bruit() - 1, y = 2 * stereo() - 1;
          bas += p1 * (x - bas); milieu += p2 * (x - milieu); haut += p3 * (x - haut);
          cote += ps * (y - cote); coteHaut += p3 * (y - coteHaut);
          if (tour) {
            const v = vent(i), amplitude = .070 * (.30 + .70 * v);
            const tissu = amplitude * (1.3 * (milieu - bas) + .55 * (haut - milieu));
            const largeur = .008 * v * (coteHaut - cote);
            gauche[i] = tissu + largeur; droite[i] = tissu - largeur;
          }
        }
      }

      // Une onde de tension se propage dans le tissu, puis l'ourlet se détend.
      // Un claquement = un froissement amorti et un bref front plus aigu.
      // Les événements sont additionnés modulo la période, même à cheval sur le raccord.
      function battement(debut, duree, volume, pan, aigu) {
        const taille = Math.ceil(duree * taux), depart = Math.floor(debut * taux) % n;
        const attaque = Math.max(2, Math.round(taux * (.0025 + .004 * tirage())));
        const pBas = pole(110 + 100 * tirage()), pCorps = pole(370 + 510 * tirage());
        const pSec = pole(2100 + 2400 * tirage());
        const bruit = alea((tirage() * 4294967296) >>> 0);
        let l = 0, m = 0, h = 0, m2 = 0, h2 = 0;
        const f = 32 + 75 * tirage(), angle = TAU * f / taux;
        const cos = Math.cos(angle), sin = Math.sin(angle);
        let onde = 0, quadrature = 1;
        const decay = Math.exp(-3.8 / taille), decaySec = Math.exp(-13 / taille);
        let env = 1, sec = 1;
        let indice = depart;
        for (let k = 0; k < taille; k++) {
          const x = 2 * bruit() - 1;
          l += pBas * (x - l); m += pCorps * (x - m); h += pSec * (x - h);
          m2 += pCorps * (m - m2); h2 += pSec * (h - h2);
          const a = k < attaque ? k / attaque : 1;
          const ouverture = a * a * (3 - 2 * a);
          const reste = (taille - k - 1) / (taille * .12);
          const queue = reste < 1 ? reste : 1;
          const e = volume * ouverture * queue * queue;
          const y = e * (env * ((2.8 * (m2 - l) + 1.7 * l) * (.82 + .18 * onde)) + aigu * sec * (h2 - m2));
          gauche[indice] += y * (1 - pan); droite[indice] += y * (1 + pan);
          if (++indice === n) indice = 0;
          const w = onde * cos + quadrature * sin;
          quadrature = quadrature * cos - onde * sin; onde = w;
          env *= decay; sec *= decaySec;
        }
      }
      const nombre = 7 + Math.round(8 * force), intervalles = [];
      let total = 0;
      for (let j = 0; j < nombre; j++) {
        const d = .25 + tirage() ** 1.5 * 1.25;
        intervalles.push(d); total += d;
      }
      let position = tirage() * 8;
      for (let j = 0; j < nombre; j++) {
        const v = vent(Math.floor(position * taux) % n);
        const nombrePlis = 2 + Math.floor(tirage() * (3 + 3 * force));
        let t = position;
        const pan = (tirage() - .5) * .32;
        for (let k = 0; k < nombrePlis; k++) {
          const fort = k === nombrePlis - 1 || tirage() < .18;
          const volume = (.46 + .39 * tirage()) * (.42 + .58 * v) * (fort ? 1.50 : .65);
          battement(t, .063 + .093 * tirage(), volume, pan + (tirage() - .5) * .10, fort ? 1.85 : .85);
          t += (.036 + .080 * tirage()) * (1.15 - .35 * force);
        }
        position = (position + intervalles[j] * 8 / total) % 8;
      }

      // Une très courte correction de bord (sans trou de silence) rend même
      // les valeurs terminales identiques ; les événements restent continus.
      const longueur = Math.round(taux * .004);
      let crete = 0;
      for (const canal of [gauche, droite]) {
        const delta = (canal[n - 1] - canal[0]) * .5;
        for (let i = 0; i < longueur; i++) {
          const t = 1 - i / longueur, w = t * t * (3 - 2 * t) * delta;
          canal[i] += w; canal[n - 1 - i] -= w;
        }
        let somme = 0;
        for (let i = 0; i < n; i++) somme += canal[i];
        const dc = somme / n;
        for (let i = 0; i < n; i++) {
          canal[i] -= dc;
          const a = canal[i] < 0 ? -canal[i] : canal[i];
          if (a > crete) crete = a;
        }
      }
      // Le bruit filtré perd de l’énergie lorsque le taux augmente.
      const gain = Math.min(force ** .85 * Math.sqrt(taux / 48000), .86 / Math.max(crete, 1e-12));
      for (let i = 0; i < n; i++) { gauche[i] *= gain; droite[i] *= gain; }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
