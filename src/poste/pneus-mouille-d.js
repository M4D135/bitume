(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Deux nappes de roulement latérales, un chemin commun par la caisse.
  // Les fréquences sont en Hz, les temps en secondes ; aucun échantillon externe.
  function entier(v, defaut) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    if (typeof v === 'string') {
      let h = 2166136261;
      for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return defaut;
  }
  function alea(graine) {
    let s = graine >>> 0 || 0x6d2b79f5;
    return function () {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      return (s >>> 0) * (1 / 4294967296);
    };
  }
  function coef(f, taux) {
    return 1 - Math.exp(-2 * Math.PI * Math.min(f, taux * .43) / taux);
  }
  const borner = (v, min, max) => Math.max(min, Math.min(max, v));

  B.poste['pneus-mouille-d'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? Math.round(borner(o.taux, 8000, 192000)) : 48000;
      const force = Number.isFinite(o.force) ? borner(o.force, 0, 1) : .8;
      const variante = entier(o.variante, 0);
      const graine = entier(o.graine, 46) ^ Math.imul(variante, 0x9e3779b1);
      const n = taux * 5, gauche = new Float32Array(n), droite = new Float32Array(n);
      if (!force) return { gauche, droite };
      const r = alea(graine ^ 0x85ebca6b), ev = alea(graine ^ 0xc2b2ae35);
      const joint = Math.round(taux * .048), amorce = Math.round(taux * .14);
      const teinte = .92 + .16 * r(), eau = .65 + .35 * force;
      const rapide = coef((3450 + 1450 * force) * teinte, taux);
      const moyen = coef(870 * teinte, taux), bas = coef(210, taux), sub = coef(48, taux);
      const lent = coef(2.4, taux), grain = coef(46, taux), cabine = coef(6100, taux);
      const plaque = coef(1.3, taux);
      const compensation = Math.sqrt(taux / 48000);
      let cH = 0, cM = 0, cB = 0, cS = 0;
      let gH = 0, gM = 0, gB = 0, dH = 0, dM = 0, dB = 0;
      let mG = 0, mD = 0, tG = 0, tD = 0, filtreG = 0, filtreD = 0, mC = 0;
      // Précharge des filtres, puis recouvrement de la queue sur le début :
      // au raccord, la phase du bruit et ses états sont ceux de la queue.
      for (let i = -amorce; i < n + joint; i++) {
        const c = 2 * r() - 1, g = 2 * r() - 1, d = 2 * r() - 1;
        cH += rapide * (c - cH); cM += moyen * (c - cM);
        cB += bas * (c - cB); cS += sub * (c - cS);
        gH += rapide * (g - gH); gM += moyen * (g - gM); gB += bas * (g - gB);
        dH += rapide * (d - dH); dM += moyen * (d - dM); dB += bas * (d - dB);
        mG += lent * (g - mG); mD += lent * (d - mD);
        tG += grain * (g - tG); tD += grain * (d - tD); mC += plaque * (c - mC);
        if (i < 0) continue;
        // L'eau expulsée par les rainures donne le chuintement large ; la
        // gomme et les irrégularités du revêtement restent sous la caisse.
        const commun = .37 * (cB - cS) + .17 * (cM - cB) + .07 * eau * (cH - cM);
        const mg = compensation * (25 * mG + 2.8 * tG), md = compensation * (25 * mD + 2.8 * tD);
        const mc = 42 * compensation * mC, nappe = 1 + .65 * mc / (1 + (mc < 0 ? -mc : mc));
        const ag = nappe + mg / (1 + (mg < 0 ? -mg : mg)), ad = nappe + md / (1 + (md < 0 ? -md : md));
        filtreG += cabine * ((gH - gM) - filtreG); filtreD += cabine * ((dH - dM) - filtreD);
        const l = compensation * (commun + ag * (.245 * eau * filtreG + .17 * (gM - gB)) + .16 * gB);
        const rr = compensation * (commun + ad * (.245 * eau * filtreD + .17 * (dM - dB)) + .16 * dB);
        if (i < n) { gauche[i] = l; droite[i] = rr; }
        else {
          const j = i - n, t = j / (joint - 1), w = t * t * (3 - 2 * t);
          gauche[j] = l * (1 - w) + gauche[j] * w;
          droite[j] = rr * (1 - w) + droite[j] * w;
        }
      }

      // Chaque impact est un souffle bref et un mode amorti du passage de
      // roue ; les petits impacts se groupent irrégulièrement en paquets.
      function impact(debut, duree, niveau, cote, gros) {
        const len = Math.max(4, Math.round(duree * taux));
        const attaque = Math.max(2, Math.round(taux * (gros ? .004 : .00085)));
        const frequence = (gros ? 350 + 310 * ev() : 920 + 1850 * ev()) * teinte;
        const angle = 2 * Math.PI * Math.min(frequence, taux * .36) / taux;
        const amorti = Math.exp(-1 / (taux * (gros ? .010 : .0022 + .002 * ev())));
        const oscillateur = 2 * Math.cos(angle) * amorti, amorti2 = amorti * amorti;
        let y0 = 0, y1 = Math.sin(angle), filtreH = 0, filtreB = 0;
        let enveloppe = 1;
        const chute = Math.exp(-4.2 / len), h = coef(gros ? 2800 : 5100, taux);
        const b = coef(gros ? 260 : 1150, taux), autre = .16 + .17 * ev();
        const gainG = cote < 0 ? 1 : autre, gainD = cote < 0 ? autre : 1;
        let k = debut;
        for (let j = 0; j < len; j++) {
          const bruit = 2 * ev() - 1;
          filtreH += h * (bruit - filtreH); filtreB += b * (bruit - filtreB);
          const mode = y1; y1 = oscillateur * y1 - amorti2 * y0; y0 = mode;
          const montee = j < attaque ? j / attaque : 1;
          const fin = 1 - j / (len - 1);
          const valeur = niveau * montee * fin * (.84 * enveloppe * (filtreH - filtreB) + .16 * mode);
          gauche[k] += gainG * valeur; droite[k] += gainD * valeur;
          enveloppe *= chute;
          if (++k === n) k = 0;
        }
      }
      // Projections fines sur les flancs ; la roue la plus proche varie avec
      // les plaques d'eau, pas avec un rythme de pluie artificiel.
      const paquets = 27 + Math.round(14 * force);
      for (let p = 0; p < paquets; p++) {
        const origine = Math.floor(ev() * n), cote = ev() < .5 ? -1 : 1;
        const nombre = 2 + Math.floor(ev() * 4);
        for (let j = 0; j < nombre; j++) {
          const debut = (origine + Math.round(taux * ev() * .095)) % n;
          impact(debut, .007 + .017 * ev(), (.07 + .40 * ev() ** 3) * eau,
            ev() < .86 ? cote : -cote, false);
        }
      }
      for (let p = 0; p < 8; p++) {
        impact(Math.floor(ev() * n), .058 + .092 * ev(), (.25 + .24 * ev()) * eau,
          ev() < .5 ? -1 : 1, true);
      }
      // Micro-raccord symétrique (0,75 ms) : élimine un éventuel grand pas
      // résiduel au point de lecture, sans silence ni creux d'enveloppe.
      const bord = Math.max(3, Math.round(taux * .00075));
      const ecartG = (gauche[n - 1] - gauche[0]) * .5;
      const ecartD = (droite[n - 1] - droite[0]) * .5;
      for (let i = 0; i < bord; i++) {
        const t = 1 - i / (bord - 1), w = t * t * (3 - 2 * t);
        gauche[i] += w * ecartG; gauche[n - 1 - i] -= w * ecartG;
        droite[i] += w * ecartD; droite[n - 1 - i] -= w * ecartD;
      }
      // DC indépendant par canal, même gain stéréo, sans compresseur audible.
      let sommeG = 0, sommeD = 0, crete = 0;
      for (let i = 0; i < n; i++) { sommeG += gauche[i]; sommeD += droite[i]; }
      sommeG /= n; sommeD /= n;
      for (let i = 0; i < n; i++) {
        const a = gauche[i] - sommeG, b = droite[i] - sommeD;
        gauche[i] = a; droite[i] = b;
        const aa = a < 0 ? -a : a, bb = b < 0 ? -b : b;
        if (aa > crete) crete = aa; if (bb > crete) crete = bb;
      }
      const gain = Math.min(1.7 * force, .84 / (crete || 1));
      for (let i = 0; i < n; i++) { gauche[i] *= gain; droite[i] *= gain; }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
