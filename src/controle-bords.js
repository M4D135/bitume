(function (B) {

  // pas en mètres d’arc, hauteurs en mètres
  const seuils = { pas: 2, sousChaussee: 0.1, chute: 1.5, trouNappe: 0.05, eps: 1e-9 };

  // Tampons pré-alloués : profil ne réaloue que si memoire.n !== n
  const memoire = { n: 0, s: null, x: null, z: null, nx: null, nz: null, d: null };

  /**
   * Échantillonne le polygone fermé c (points x[], z[] sur c.n points) le long
   * de son arc ; le segment de retour du dernier point au premier est compris.
   * Remplit memoire et le retourne : tampon, réécrit à chaque appel.
   */
  function profil(c, pas) {
    if (!(pas > 0)) pas = seuils.pas;
    pas = Math.max(0.5, pas);

    const N = c.n;

    let L = 0;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      L += Math.hypot(c.x[j] - c.x[i], c.z[j] - c.z[i]);
    }

    const n = Math.max(1, Math.floor(L / pas));

    if (memoire.n !== n) {
      memoire.n = n;
      memoire.s = new Float64Array(n);
      memoire.x = new Float64Array(n);
      memoire.z = new Float64Array(n);
      memoire.nx = new Float64Array(n);
      memoire.nz = new Float64Array(n);
      memoire.d = new Float64Array(n);
    }

    const s = memoire.s;
    const px = memoire.x;
    const pz = memoire.z;
    const nx = memoire.nx;
    const nz = memoire.nz;
    const d = memoire.d;

    let seg = 0;
    let acc = 0;
    let j = (seg + 1) % N;
    let segLen = Math.hypot(c.x[j] - c.x[seg], c.z[j] - c.z[seg]);

    for (let k = 0; k < n; k++) {
      s[k] = k * pas;

      while (seg < N - 1 && s[k] >= acc + segLen) {
        acc += segLen;
        seg++;
        j = (seg + 1) % N;
        segLen = Math.hypot(c.x[j] - c.x[seg], c.z[j] - c.z[seg]);
      }

      const frac = segLen > seuils.eps ? (s[k] - acc) / segLen : 0;

      px[k] = c.x[seg] + (c.x[j] - c.x[seg]) * frac;
      pz[k] = c.z[seg] + (c.z[j] - c.z[seg]) * frac;

      const tx = segLen > seuils.eps ? (c.x[j] - c.x[seg]) / segLen : 1;
      const tz = segLen > seuils.eps ? (c.z[j] - c.z[seg]) / segLen : 0;

      nx[k] = -tz;
      nz[k] = tx;

      d[k] = ((c.largeurs ? c.largeurs[seg] : c.largeur) || 14) / 2;
    }

    return memoire;
  }

  /**
   * Audite les bords : contexte.chaussee(i, cote) et contexte.sol(i, cote)
   * sont numériques, cote valant -1 (gauche) ou 1 (droite), i étant l’index
   * d’échantillon de profil. Les indices consécutifs de même côté sont
   * fusionnés. Allocation uniquement ici, hors boucle de simulation et
   * hors rendu.
   */
  function auditer(c, contexte) {
    const p = profil(c, seuils.pas);
    const n = p.n;
    const s = p.s;
    const dessous = [];

    for (let ci = 0; ci < 2; ci++) {
      const cote = ci === 0 ? -1 : 1;
      let ouvert = false;
      let premier = 0;
      let dernier = 0;

      for (let k = 0; k < n; k++) {
        const anomalie =
          contexte.sol(k, cote) < contexte.chaussee(k, cote) - seuils.sousChaussee - seuils.eps;

        if (anomalie) {
          if (!ouvert) {
            ouvert = true;
            premier = k;
          }
          dernier = k;
        } else if (ouvert) {
          ouvert = false;
          dessous.push({ debut: s[premier], fin: s[dernier] + seuils.pas, cote });
        }
      }

      if (ouvert) dessous.push({ debut: s[premier], fin: s[dernier] + seuils.pas, cote });
    }

    dessous.sort(function (a, b) {
      return a.debut - b.debut || a.cote - b.cote || a.fin - b.fin;
    });

    return { dessous };
  }

  B.CONTROLE_BORDS = { seuils, profil, auditer };

})(globalThis.BITUME = globalThis.BITUME || {});
