// Itinéraires bis. Chaque chemin partage les abscisses de la piste entre ses
// deux raccords : classement, chronométrage et projection restent continus.
(function (B) {
  'use strict';
  function hasard(seed, i) {
    let h = Math.imul(seed ^ Math.imul(i + 1, 1597334677), 2246822507);
    h = Math.imul(h ^ h >>> 15, 3266489909);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  }
  function chemin(seed, id, debut, longueur, cote) {
    return { id, debut, fin: debut + longueur, longueur, cote, ecart: 19 + 12 * hasard(seed, id + 17),
      ondulation: 3 + 5 * hasard(seed, id + 48), largeur: 5.6 + 1.4 * hasard(seed, id + 19) };
  }
  function axe(c, p, s) {
    const u = Math.max(0, Math.min(1, (s - p.debut) / p.longueur)), enveloppe = Math.sin(Math.PI * u) ** 2;
    return p.cote * (c.largeur / 2 - 1.7 + enveloppe * (p.ecart + p.ondulation * Math.sin(4 * Math.PI * u)));
  }
  function installer(c, origine, stations) {
    if (c.rallye) return c.rallye;
    const chemins = [], seed = c.graine || 0;
    if (origine != null) {
      // Les identités et les raccords vivent dans la route absolue, y compris aux bords de fenêtre.
      for (let k = Math.max(0, Math.floor(origine / 660) - 1); k * 660 < origine + c.longueur; k++) {
        const s = k * 660 + 145 + 75 * hasard(seed, k), l = 210 + 110 * hasard(seed, k + 1);
        if (s + l < origine || s >= origine + c.longueur) continue;
        let cote = hasard(seed, k + 4) > .5 ? 1 : -1;
        const st = stations?.find(q => s < q.finAbs + 40 && s + l > q.debutAbs - 40);
        if (st) cote = -st.cote;
        chemins.push(chemin(seed, k, s - origine, l, cote));
      }
    } else {
      const debut = c.ouvert ? c.depart : 0, fin = c.ouvert ? c.arrivee : c.longueur, tiers = (fin - debut) / 3;
      // Une épingle peut repasser devant le flanc d'une galerie plusieurs
      // centaines de mètres plus loin sur l'itinéraire principal.
      const massif = [];
      for (const t of c.couverts || (c.tunnel ? [c.tunnel] : [])) {
        for (let s = t.debut - 22; s <= t.fin + 22; s += 16) massif.push(B.circuit.point(c, s, 0));
      }
      for (let k = 0; k < 3; k++) {
        const l = Math.min(tiers * .43, 245 + 110 * hasard(seed, k));
        let meilleur, penalite = Infinity;
        for (let j = 0; j < 20; j++) {
          const s = debut + k * tiers + tiers * (.08 + .5 * j / 20);
          for (const cote of [1,-1]) {
            const candidat = chemin(seed, k, s, l, cote);
            let cout = hasard(seed + k, j + cote) * .6;
            for (let d = 0; d <= l + 10; d += 10) {
              const a = s + d, i = Math.min(c.n-1, Math.floor(a / c.pas)), courbe = c.courbure[i];
              if (massif.length) {
                const q = B.circuit.point(c, a, axe(c, candidat, a));
                if (massif.some(m => (m[0]-q[0])**2 + (m[2]-q[2])**2 < 60*60 && q[1] < m[1]+36)) cout += 100;
              }
              cout += Math.abs(c.devers[i]) + Math.max(0, courbe * cote) * 10;
              // Les roches des portails dépassent la couverture. Le bassin du
              // Vieux-Port et l’enceinte de départ accueillent des ouvrages fixes.
              if (courbe * cote > .013 || B.circuit.dansCouvert(c, a, 70) ||
                  (c.id === 'marseille' && a < 830) ||
                  (c.stands && Math.abs(B.circuit.ecart(c, 0, a)) < 300) ||
                  (c.stands && a > c.stands.debut-25 && a < c.stands.fin+25 && cote === (c.stands.cote || 1)) ||
                  c.croisement && (Math.abs(a-c.croisement.haut)<85 || Math.abs(a-c.croisement.bas)<55)) cout += 100;
            }
            if (cout < penalite) { penalite = cout; meilleur = candidat; }
          }
        }
        chemins.push(meilleur);
      }
    }
    const indices = new Int16Array(c.n);
    for (let k = 0; k < chemins.length; k++) {
      const p = chemins[k], limite = p.cote < 0 ? c.limiteG : c.limiteD;
      for (let i = Math.max(0, Math.ceil(p.debut/c.pas)); i <= Math.min(c.n-1,Math.floor(p.fin/c.pas)); i++) {
        indices[i] = k+1;
        if (limite) limite[i] = Math.max(limite[i], Math.abs(axe(c,p,i*c.pas)) + p.largeur/2 + 3.5);
      }
    }
    c.rallye = { chemins, indices };
    return c.rallye;
  }
  // Emprise réelle des rubans auxiliaires dans le plan monde. La projection sur la
  // grande route seule peut sélectionner l'autre bras d'un huit ou une épingle.
  const emprises = new WeakMap();
  function emprise(c) {
    if (!c.rallye?.chemins.length) return null;
    if (emprises.has(c.rallye)) return emprises.get(c.rallye);
    const taille = 32, cellules = new Map();
    for (const p of c.rallye.chemins) {
      const debut = Math.max(0, p.debut), fin = Math.min(c.longueur, p.fin);
      if (fin <= debut) continue;
      const point = s => B.circuit.point(c, s, axe(c, p, s));
      let a = point(debut);
      for (let s = debut; s < fin;) {
        s = Math.min(fin, s + c.pas);
        const b = point(s), dx = b[0] - a[0], dz = b[2] - a[2], largeur = p.largeur * .5;
        const segment = { x: a[0], z: a[2], dx, dz, longueur2: dx*dx + dz*dz, largeur };
        const x0 = Math.floor((Math.min(a[0], b[0]) - largeur) / taille), x1 = Math.floor((Math.max(a[0], b[0]) + largeur) / taille);
        const z0 = Math.floor((Math.min(a[2], b[2]) - largeur) / taille), z1 = Math.floor((Math.max(a[2], b[2]) + largeur) / taille);
        for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
          const cle = x + ',' + z;
          let liste = cellules.get(cle);
          if (!liste) cellules.set(cle, liste = []);
          liste.push(segment);
        }
        a = b;
      }
    }
    const touche = (x, z, rayon) => {
      const x0 = Math.floor((x - rayon) / taille), x1 = Math.floor((x + rayon) / taille);
      const z0 = Math.floor((z - rayon) / taille), z1 = Math.floor((z + rayon) / taille);
      for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
        const liste = cellules.get(ix + ',' + iz);
        if (!liste) continue;
        for (const q of liste) {
          const dx = x - q.x, dz = z - q.z;
          const t = q.longueur2 > 0 ? Math.max(0, Math.min(1, (dx*q.dx + dz*q.dz) / q.longueur2)) : 0;
          const ex = dx - t*q.dx, ez = dz - t*q.dz, limite = q.largeur + rayon;
          if (ex*ex + ez*ez <= limite*limite) return true;
        }
      }
      return false;
    };
    emprises.set(c.rallye, touche);
    return touche;
  }
  function a(c, s) {
    const r = c.rallye;
    if (!r) return null;
    const i = Math.min(c.n-1,Math.max(0,Math.round(s/c.pas))), p = r.chemins[r.indices[i]-1];
    return p && s >= p.debut && s <= p.fin ? p : null;
  }
  function surTerre(c, s, d, marge = 0) {
    const p = a(c,s);
    return !!p && Math.abs(d) >= c.largeur/2 && Math.abs(d-axe(c,p,s)) <= p.largeur/2 + marge;
  }
  function etatSol(chaussee) { return chaussee.neige > .15 ? 'neige' : chaussee.eau > .22 ? 'boue' : 'terre'; }
  function adherence(avant, chaussee) {
    const sec = avant ? .73 : .43, humide = avant ? .47 : .20, neige = avant ? .39 : .16;
    const mouille = sec + (humide-sec)*Math.min(1, chaussee.eau*1.6);
    return mouille + (neige-mouille)*chaussee.neige;
  }
  B.rallye = { installer, axe, emprise, a, surTerre, etatSol, adherence };
})(globalThis.BITUME = globalThis.BITUME || {});
