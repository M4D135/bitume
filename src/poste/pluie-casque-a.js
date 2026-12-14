(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));

  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 351;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Bruit de pluie extérieur atténué par la mousse et la coque. Deux champs
  // (commun et latéral) et filtres amorcés par la fin du même bruit périodique.
  function fond(gauche, droite, taux, r, force, phase) {
    const n = gauche.length, a = new Float32Array(n), b = new Float32Array(n);
    for (let i = 0; i < n; i++) { a[i] = 2 * r() - 1; b[i] = 2 * r() - 1; }
    const k0 = 1 - Math.exp(-TAU * 82 / taux);
    const k1 = 1 - Math.exp(-TAU * Math.min(780, taux * .18) / taux);
    const k2 = 1 - Math.exp(-TAU * Math.min(2350, taux * .32) / taux);
    let basA = 0, douxA = 0, hautA = 0, basB = 0, douxB = 0, hautB = 0;
    const avant = Math.min(n, Math.ceil(taux * .12));
    const gain = .105 * force;
    const w = TAU / n, c = Math.cos(w), s = Math.sin(w);
    const c3 = Math.cos(3 * w), s3 = Math.sin(3 * w);
    let x1 = Math.cos(phase), y1 = Math.sin(phase);
    let x3 = Math.cos(-phase), y3 = Math.sin(-phase);
    for (let i = -avant; i < n; i++) {
      const j = i < 0 ? i + n : i;
      const x = a[j], y = b[j];
      basA += k0 * (x - basA); douxA += k1 * (x - douxA); hautA += k2 * (x - hautA);
      basB += k0 * (y - basB); douxB += k1 * (y - douxB); hautB += k2 * (y - hautB);
      if (i < 0) continue;
      const souffle = 1 + .15 * y1 + .08 * x3;
      const q1 = x1 * c - y1 * s, q3 = x3 * c3 - y3 * s3;
      y1 = x1 * s + y1 * c; x1 = q1;
      y3 = x3 * s3 + y3 * c3; x3 = q3;
      const milieu = .84 * (douxA - basA) + .085 * (hautA - douxA);
      const cote = .24 * (douxB - basB) + .07 * (hautB - douxB);
      gauche[i] = gain * souffle * (milieu + cote);
      droite[i] = gain * souffle * (milieu - cote);
    }
  }

  // L'impact sur le polycarbonate est bref et aigu ; la coque excite deux
  // résonances amorties plus basses. La taille et la zone touchée les déplacent.
  // La convolution est circulaire : une goutte traversant la couture subsiste.
  function goutte(gauche, droite, taux, debut, r, force, visiere, petite) {
    const n = gauche.length;
    const taille = Math.pow(r(), 1.8), position = (2 * r() - 1) * (visiere ? .64 : .93);
    const gain = force * (petite ? .025 + .045 * taille : .19 + .52 * taille);
    const duree = (visiere ? .014 : .026) * (.8 + .6 * taille);
    const f1 = Math.min(taux * .22, (visiere ? 1550 : 510) * (1.22 - .52 * taille) * (.84 + .32 * r()));
    const f2 = Math.min(taux * .38, (visiere ? 3850 : 1370) * (1.16 - .42 * taille) * (.81 + .38 * r()));
    const w1 = TAU * f1 / taux, w2 = TAU * f2 / taux;
    const c1 = Math.cos(w1), s1 = Math.sin(w1), c2 = Math.cos(w2), s2 = Math.sin(w2);
    let u1 = 1, v1 = 0, u2 = 1, v2 = 0;
    const d1 = Math.exp(-1 / (taux * (visiere ? .0024 : .0056) * (1 + taille)));
    const d2 = Math.exp(-1 / (taux * (visiere ? .0011 : .0026) * (1 + taille)));
    const de = Math.exp(-1 / (taux * (visiere ? .0008 : .0015) * (1 + taille)));
    const k = 1 - Math.exp(-TAU * Math.min(taux * .36, visiere ? 6700 : 2700) / taux);
    const attaque = Math.max(1, Math.round(taux * (visiere ? .00018 : .00034)));
    const longueur = Math.ceil(duree * taux);
    const l = Math.sqrt((1 - position) * .5), d = Math.sqrt((1 + position) * .5);
    const retard = Math.round(taux * .00024 * Math.abs(position));
    const il = position > 0 ? retard : 0, id = position < 0 ? retard : 0;
    let bruit = 0, precedent = 0, env = 1, index = debut;
    const invAttaque = 1 / attaque, invFin = 1 / Math.max(1, taux * .0014);
    for (let i = 0; i < longueur; i++) {
      bruit += k * (2 * r() - 1 - bruit);
      const rampe = Math.min(1, i * invAttaque, (longueur - 1 - i) * invFin);
      const sec = bruit - precedent;
      precedent = bruit;
      const signal = gain * rampe * ((visiere ? .52 * bruit + .35 * sec : .42 * bruit) * env +
        (visiere ? .36 : .53) * v1 + (visiere ? .30 : .16) * v2);
      let gl = index + il, dr = index + id;
      if (gl >= n) gl -= n;
      if (dr >= n) dr -= n;
      gauche[gl] += l * signal; droite[dr] += d * signal;
      const q1 = (u1 * c1 - v1 * s1) * d1, q2 = (u2 * c2 - v2 * s2) * d2;
      v1 = (u1 * s1 + v1 * c1) * d1; u1 = q1;
      v2 = (u2 * s2 + v2 * c2) * d2; u2 = q2;
      env *= de;
      if (++index === n) index = 0;
    }
  }

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const tauxSortie = Number.isFinite(o.taux) ? borne(Math.round(o.taux), 8000, 192000) : 48000;
    // Les impacts sont audibles sous 20 kHz : éviter de les recalculer à 192 kHz.
    const taux = Math.min(tauxSortie, 48000);
    const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : .65;
    const variante = o.variante === 1 || o.variante === 'visiere' ? 1 : o.variante === 2 || o.variante === 'coque' ? 2 : 0;
    const n = 6 * taux, gauche = new Float32Array(n), droite = new Float32Array(n);
    if (force === 0) return taux === tauxSortie ? { gauche, droite } :
      { gauche: new Float32Array(tauxSortie * 6), droite: new Float32Array(tauxSortie * 6) };
    const graine = graineEntiere(o.graine), r = alea(graine ^ 0xabc351d7);
    fond(gauche, droite, taux, alea(graine ^ 0x68296bb9), force, r() * TAU);
    const proportion = variante === 1 ? .84 : variante === 2 ? .18 : .48;
    // Processus de Poisson sur le cercle : nombre variable, aucun motif répété.
    // Les petites gouttes fournissent le crépitement diffus, les grosses restent lisibles.
    for (let famille = 0; famille < 2; famille++) {
      const debit = famille ? 35 + 55 * force : 7 + 16 * force;
      let t = -Math.log(1 - r()) / debit;
      while (t < 6) {
        const debut = Math.floor(t * taux), visiere = r() < proportion;
        goutte(gauche, droite, taux, debut, alea((r() * 4294967296) >>> 0), force, visiere, famille === 1);
        if (!famille && visiere && r() < .24) {
          goutte(gauche, droite, taux, (debut + Math.round(taux * (.002 + .008 * r()))) % n, alea((r() * 4294967296) >>> 0), force, true, true);
        }
        t += -Math.log(1 - r()) / debit;
      }
    }
    if (taux !== tauxSortie) {
      const g = new Float32Array(tauxSortie * 6), d = new Float32Array(g.length);
      // Interpolation périodique, y compris au dernier échantillon.
      for (let i = 0; i < g.length; i++) {
        const x = i * taux / tauxSortie, j = Math.floor(x), k = j + 1 === n ? 0 : j + 1, f = x - j;
        g[i] = gauche[j] + f * (gauche[k] - gauche[j]);
        d[i] = droite[j] + f * (droite[k] - droite[j]);
      }
      return centrer(g, d);
    }
    return centrer(gauche, droite);
  }
  function centrer(gauche, droite) {
    const n = gauche.length;
    // Retire la moyenne de chaque oreille ; atténuation commune seulement si
    // nécessaire pour garder la réserve dynamique sans écrêter ni déformer.
    let mg = 0, md = 0, pic = 0;
    for (let i = 0; i < n; i++) { mg += gauche[i]; md += droite[i]; }
    mg /= n; md /= n;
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
  B.poste['pluie-casque-a'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
