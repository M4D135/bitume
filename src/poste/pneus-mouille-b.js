(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Pneus pluie depuis l'habitacle : grave transmis par le châssis,
  // nappe d'eau cisaillée, embruns latéraux et impacts sur les passages de roue.
  const DUREE = 5;
  const TAU = 2 * Math.PI;
  function entier(v, defaut) {
    if (typeof v === 'number' && Number.isFinite(v)) return v >>> 0;
    if (typeof v !== 'string') return defaut;
    let h = 2166136261;
    for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function alea(graine) {
    let s = graine >>> 0 || 0xa341316c;
    return () => {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      return (s >>> 0) / 4294967296;
    };
  }
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));

  B.poste['pneus-mouille-b'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const taux = Number.isFinite(o.taux) ? borne(Math.round(o.taux), 8000, 192000) : 48000;
      const force = Number.isFinite(o.force) ? borne(o.force, 0, 1) : .82;
      const seed = entier(o.graine, 443) ^ Math.imul(entier(o.variante, 0), 0x9e3779b1);
      const n = taux * DUREE, recouvrement = Math.round(taux * .085);
      const gauche = new Float32Array(n), droite = new Float32Array(n);
      if (force === 0) return { gauche, droite };
      const finG = new Float32Array(recouvrement), finD = new Float32Array(recouvrement);
      const r = alea(seed ^ 0x517cc1b7), reg = alea(seed ^ 0x68e31da4);
      const pole = hz => 1 - Math.exp(-TAU * hz / taux);
      const a70 = pole(70), a210 = pole(210), a780 = pole(780);
      const a1050 = pole(1050), a3900 = pole(Math.min(3900, .39 * taux));
      const aCabine = pole(2200);
      let grave = 0, bas = 0, milieu = 0;
      let lBas = 0, rBas = 0, lHaut = 0, rHaut = 0;
      let cBas = 0, cHaut = 0, cabineG = 0, cabineD = 0;
      let niveau = .83, ng = .82, nd = .82;
      let fin = 0, dn = 0, dg = 0, dd = 0;
      // Préroulage du filtre : pas d'attaque artificielle. Les trois bruits
      // sont indépendants ; seule une part centrale traverse les deux voies.
      for (let i = -Math.round(taux * .12); i < n + recouvrement; i++) {
        if (i >= fin) {
          const longueur = Math.round(taux * (.075 + .24 * reg()));
          dn = (.48 + .84 * reg() - niveau) / longueur;
          dg = (.49 + .95 * reg() - ng) / longueur;
          dd = (.50 + .89 * reg() - nd) / longueur;
          fin = i + longueur;
        }
        niveau += dn; ng += dg; nd += dd;
        const c = 2 * r() - 1, l = 2 * r() - 1, d = 2 * r() - 1;
        grave += a70 * (c - grave);
        bas += a210 * (c - bas);
        milieu += a780 * (c - milieu);
        cBas += a1050 * (c - cBas); cHaut += a3900 * (c - cHaut);
        lBas += a780 * (l - lBas); lHaut += a3900 * (l - lHaut);
        rBas += a780 * (d - rBas); rHaut += a3900 * (d - rHaut);
        const chassis = .65 * (bas - .22 * grave) + .51 * (milieu - bas);
        const eau = niveau * (.30 * (cHaut - cBas));
        const g = chassis + eau + ng * .54 * (lHaut - lBas);
        const h = chassis * .96 + eau * .91 + nd * .57 * (rHaut - rBas);
        cabineG += aCabine * (g - cabineG); cabineD += aCabine * (h - cabineD);
        if (i >= 0 && i < n) { gauche[i] = cabineG; droite[i] = cabineD; }
        else if (i >= n) { finG[i - n] = cabineG; finD[i - n] = cabineD; }
      }
      // Recouvrement à énergie presque constante pour deux segments de bruit
      // décorrélés. La première valeur prolonge exactement le filtre de fin.
      for (let i = 0; i < recouvrement; i++) {
        const a = i / (recouvrement - 1) * Math.PI / 2;
        const x = Math.sin(a), y = Math.cos(a);
        gauche[i] = x * gauche[i] + y * finG[i];
        droite[i] = x * droite[i] + y * finD[i];
      }

      // Les flaques ne sont pas espacées régulièrement. Chaque impact a sa
      // propre durée, son spectre, son enveloppe et son trajet vers l'autre flanc.
      const impacts = alea(seed ^ 0x02e5be93), bruit = alea(seed ^ 0x967a889b);
      const aCorps = pole(510), aEclat = pole(Math.min(5100, .41 * taux));
      const aFuite = pole(1450);
      for (let cote = 0; cote < 2; cote++) {
        const proche = cote ? droite : gauche, loin = cote ? gauche : droite;
        let position = impacts() * .11;
        while (position < DUREE) {
          const flaque = impacts() < .19;
          const duree = flaque ? .075 + .12 * impacts() : .013 + .049 * impacts();
          const taille = Math.round(taux * duree);
          const attaque = Math.max(2, Math.round(taux * (flaque ? .004 + .009 * impacts() : .0006 + .002 * impacts())));
          const gain = (flaque ? .48 : .28) * (.48 + .95 * impacts());
          const fuite = .07 + .22 * impacts();
          const retard = Math.round(taux * (.0008 + .0016 * impacts()));
          const amorti = Math.exp(-4.3 / taille);
          let env = 1, corps = 0, eclat = 0, doux = 0;
          const poids = flaque ? .56 : 1.0;
          const graveImpact = flaque ? 1.1 : .63;
          let k = Math.round(taux * position) % n, j = (k + retard) % n;
          for (let i = 0; i < taille; i++) {
            const w = bruit() * 2 - 1;
            corps += aCorps * (w - corps);
            eclat += aEclat * (w - eclat);
            const a = i < attaque ? i / attaque : 1;
            const b = i > taille * .78 ? (taille - 1 - i) / (taille * .22) : 1;
            const v = gain * a * b * env * (poids * (eclat - corps) + graveImpact * corps);
            doux += aFuite * (v - doux);
            proche[k] += v; loin[j] += fuite * doux * b;
            env *= amorti;
            if (++k === n) k = 0;
            if (++j === n) j = 0;
          }
          // Paquets de gouttes mêlés à des intervalles plus secs.
          position += .035 + (flaque ? .22 : .09) * impacts() + .26 * impacts() * impacts();
        }
      }

      // Raccord de niveau sur 3 ms, sans silence ni échantillon de remplissage.
      // Retire également le décalage continu et laisse la marge au mixage moteur.
      const raccord = Math.max(4, Math.round(taux * .003));
      for (const canal of [gauche, droite]) {
        const delta = canal[0] - canal[n - 1];
        for (let j = 0; j < raccord; j++) {
          const t = j / (raccord - 1);
          canal[n - raccord + j] += delta * t * t * (3 - 2 * t);
        }
      }
      let mg = 0, md = 0, pic = 0;
      for (let i = 0; i < n; i++) { mg += gauche[i]; md += droite[i]; }
      mg /= n; md /= n;
      for (let i = 0; i < n; i++) {
        const g = gauche[i] - mg, d = droite[i] - md;
        if (g > pic) pic = g; else if (-g > pic) pic = -g;
        if (d > pic) pic = d; else if (-d > pic) pic = -d;
      }
      // Compense la variance des bruits filtrés lorsque le taux change.
      const volume = force * Math.min(1.38 * Math.sqrt(taux / 48000), .84 / Math.max(pic, 1e-12));
      for (let i = 0; i < n; i++) {
        gauche[i] = (gauche[i] - mg) * volume;
        droite[i] = (droite[i] - md) * volume;
      }
      return { gauche, droite };
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
