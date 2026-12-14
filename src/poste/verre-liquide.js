(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Optique locale d'une plaque à dos plan et face avant arrondie.
  // UV : u à droite, v vers le haut, z local vers l'observateur.
  // Toutes les longueurs sont en mètres ; couleurs et lumière linéaires.
  // vue et lumiere : vecteurs DU verre VERS caméra et source (face avant).
  // fond(u,v,canal) : échantillonneur scalaire du fond déjà éclairé ;
  // reflet[3] : radiance d'environnement. Aucun tableau créé par évaluation.
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  const fini = (x, d) => Number.isFinite(x) ? x : d;
  const lisse = x => { x = borne(x, 0, 1); return x * x * (3 - 2 * x); };
  const radiance = x => borne(fini(x, 0), 0, 65504);
  const TAILLE = 18;

  function fresnel(n1, n2, c1, c2) {
    const a = n1 * c1, b = n2 * c2, c = n2 * c1, d = n1 * c2;
    if (a + b <= 1e-10 || c + d <= 1e-10) return 1;
    const s = (a - b) / (a + b), p = (c - d) / (c + d);
    return borne((s * s + p * p) * .5, 0, 1);
  }

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const epaisseur = borne(fini(o.epaisseur, .008), .0002, .08);
    const ior = borne(fini(o.ior, 1.52), 1.01, 2.4);
    const largeur = borne(fini(o.largeur, .32), .004, 10);
    const hauteur = borne(fini(o.hauteur, .16), .004, 10);
    const hx = largeur * .5, hy = hauteur * .5;
    const rayon = borne(fini(o.rayon, .018), 0, Math.min(hx, hy));
    const chanfrein = borne(fini(o.chanfrein, .0025), .00005,
      Math.min(epaisseur * .7, hx * .5, hy * .5));
    const profondeur = borne(fini(o.profondeur, .025), 0, 2);
    const aa = borne(fini(o.antialias, .00035), .00001, chanfrein * .5);
    // Transmission interne mesurée sur 1 cm (Beer-Lambert), pas une alpha.
    const teinte = Object.freeze([
      borne(fini(o.teinte?.[0], .96), .001, 1),
      borne(fini(o.teinte?.[1], .985), .001, 1),
      borne(fini(o.teinte?.[2], .99), .001, 1)
    ]);
    const ar = -Math.log(teinte[0]) * 100, av = -Math.log(teinte[1]) * 100;
    const ab = -Math.log(teinte[2]) * 100;
    const bx = hx - rayon, by = hy - rayon;
    const chaud = Object.freeze([1, .42, .095]);

    function distance(x, y) {
      const qx = Math.abs(x) - bx, qy = Math.abs(y) - by;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rayon;
    }

    // Un canal spectral, deux interfaces : Snell, Fresnel et absorption.
    // La sortie du dos est réfractée elle aussi : une plaque plane ne dévie
    // pas la direction finale, mais décale le rayon avec son épaisseur.
    function rayonSpectral(n, absorption, u, v, vx, vy, vz, nx, ny, nz,
      cosI, h, k, sortie) {
      const eta = 1 / n, c = Math.sqrt(Math.max(0, 1 - eta * eta * (1 - cosI * cosI)));
      const f1 = fresnel(1, n, cosI, c), a = eta * cosI - c;
      const tx = -eta * vx + a * nx, ty = -eta * vy + a * ny;
      const tz = -eta * vz + a * nz;
      const ox = n * tx, oy = n * ty, discriminant = 1 - ox * ox - oy * oy;
      let chemin = 0;
      const j = 4 + 2 * k;
      sortie[j] = u; sortie[j + 1] = v;
      sortie[10 + k] = 1; sortie[13 + k] = 0;
      // Réflexion totale interne ou face masquée : pas de racine négative.
      if (cosI <= 0 || tz >= -1e-6 || discriminant <= 1e-8) return chemin;
      const oz = Math.sqrt(discriminant), f2 = fresnel(n, 1, -tz, oz);
      chemin = h / -tz;
      const du = h * (tx / -tz + vx / vz) + profondeur * (ox / oz + vx / vz);
      const dv = h * (ty / -tz + vy / vz) + profondeur * (oy / oz + vy / vz);
      // Limite le déplacement écran au domaine utile du fond (rayons rasants).
      sortie[j] = u + borne(du / largeur, -.5, .5);
      sortie[j + 1] = v + borne(dv / hauteur, -.5, .5);
      const transmission = (1 - f1) * (1 - f2) / Math.max(1e-8, 1 - f1 * f2);
      sortie[10 + k] = 1 - transmission;
      sortie[13 + k] = transmission * Math.exp(-absorption * chemin);
      return chemin;
    }

    // sortie : couverture, normale xyz, UV R/V/B, réflectances RGB,
    // transmissions RGB, radiance de tranche, chemin interne vert (m).
    // Tous les champs sont écrits, y compris hors de la plaque.
    function evaluer(u, v, vue, lumiere, sortie) {
      u = borne(fini(u, .5), -1e4, 1e4); v = borne(fini(v, .5), -1e4, 1e4);
      const x = (u - .5) * largeur, y = (v - .5) * hauteur;
      const qx = Math.abs(x) - bx, qy = Math.abs(y) - by;
      const mx = Math.max(qx, 0), my = Math.max(qy, 0), m = Math.hypot(mx, my);
      const d = m + Math.min(Math.max(qx, qy), 0) - rayon;
      const couverture = lisse(.5 - d / (2 * aa));
      sortie[0] = couverture;
      if (!couverture) {
        sortie[1] = sortie[2] = 0; sortie[3] = 1;
        for (let k = 0; k < 3; k++) {
          sortie[4 + 2 * k] = u; sortie[5 + 2 * k] = v;
          sortie[10 + k] = 0; sortie[13 + k] = 1;
        }
        sortie[16] = sortie[17] = 0;
        return sortie;
      }
      const gx = (x < 0 ? -1 : 1) * (m > 0 ? mx / m : qx >= qy ? 1 : 0);
      const gy = (y < 0 ? -1 : 1) * (m > 0 ? my / m : qy > qx ? 1 : 0);
      const bord = borne(1 + d / chanfrein, 0, 1);
      // Profil circulaire tangent à la face plane, limité à 69 degrés.
      const s = .94 * bord, nz = Math.sqrt(1 - s * s), nx = gx * s, ny = gy * s;
      const h = epaisseur - chanfrein * (1 - nz);
      sortie[1] = nx; sortie[2] = ny; sortie[3] = nz;
      let vx = borne(fini(vue?.[0], 0), -1e6, 1e6), vy = borne(fini(vue?.[1], 0), -1e6, 1e6);
      let vz = borne(fini(vue?.[2], 1), 0, 1e6), vn = Math.hypot(vx, vy, vz);
      if (vn < 1e-9) { vx = vy = 0; vz = 1; vn = 1; }
      vx /= vn; vy /= vn; vz = Math.max(.035, vz / vn);
      vn = Math.hypot(vx, vy, vz); vx /= vn; vy /= vn; vz /= vn;
      const cosI = borne(vx * nx + vy * ny + vz * nz, 0, 1);
      // Faible dispersion normale du verre : rouge moins réfringent que bleu.
      rayonSpectral(ior - .006, ar, u, v, vx, vy, vz, nx, ny, nz, cosI, h, 0, sortie);
      sortie[17] = rayonSpectral(ior, av, u, v, vx, vy, vz, nx, ny, nz, cosI, h, 1, sortie);
      rayonSpectral(ior + .009, ab, u, v, vx, vy, vz, nx, ny, nz, cosI, h, 2, sortie);
      let lx = borne(fini(lumiere?.[0], -.45), -1e6, 1e6), ly = borne(fini(lumiere?.[1], .65), -1e6, 1e6);
      let lz = borne(fini(lumiere?.[2], .6), -1e6, 1e6), ln = Math.hypot(lx, ly, lz);
      if (ln < 1e-9) { lx = ly = 0; lz = 1; ln = 1; }
      lx /= ln; ly /= ln; lz /= ln;
      const sx = vx + lx, sy = vy + ly, sz = vz + lz, sn = Math.hypot(sx, sy, sz);
      const spec = sn > 1e-8 ? Math.pow(borne((sx * nx + sy * ny + sz * nz) / sn, 0, 1), 32) : 0;
      const incidence = Math.max(0, nx * lx + ny * ly + nz * lz);
      const filet = Math.exp(-Math.pow((bord - .70) / .30, 2));
      sortie[16] = lisse(bord) * incidence * (2.0 * filet + 3.2 * spec + .15 * (1 - bord));
      return sortie;
    }

    // Caustique analytique sur le PLAN DU FOND. Elle suit la projection
    // de la source, avec focalisation du chanfrein (coeur + pénombre).
    // Retour = gain de radiance additionnel ; 0 hors de l'empreinte.
    // Approximation locale d'une concentration, non un lancer de photons.
    function caustique(u, v, lumiere) {
      const lx = borne(fini(lumiere?.[0], -.45), -1e6, 1e6);
      const ly = borne(fini(lumiere?.[1], .65), -1e6, 1e6);
      const lz = borne(fini(lumiere?.[2], .6), -1e6, 1e6);
      const n = Math.hypot(lx, ly, lz);
      if (n < 1e-9 || lz <= n * .12) return 0;
      const iz = Math.sqrt(Math.max(1e-8, n * n * ior * ior - lx * lx - ly * ly));
      const x = (borne(fini(u, .5), -1e4, 1e4) - .5) * largeur + lx * (epaisseur / iz + profondeur / lz);
      const y = (borne(fini(v, .5), -1e4, 1e4) - .5) * hauteur + ly * (epaisseur / iz + profondeur / lz);
      const d = distance(x, y);
      const qx = Math.abs(x) - bx, qy = Math.abs(y) - by;
      const mx = Math.max(qx, 0), my = Math.max(qy, 0), m = Math.hypot(mx, my);
      const gx = (x < 0 ? -1 : 1) * (m > 0 ? mx / m : qx >= qy ? 1 : 0);
      const gy = (y < 0 ? -1 : 1) * (m > 0 ? my / m : qy > qx ? 1 : 0);
      const face = .06 + .94 * Math.max(0, (gx * lx + gy * ly) / n);
      const foyer = Math.min(chanfrein * 2.5, chanfrein * .8 + profondeur * .09 * (ior - 1));
      const largeurCoeur = Math.max(aa, chanfrein * .36 + profondeur * .012);
      const t = (d + foyer) / largeurCoeur;
      if (Math.abs(t) > 10) return 0;
      return (lz / n) * face * borne((ior - 1) / .52, 0, 2) *
        (1.35 * Math.exp(-t * t) + .075 * Math.exp(-t * t / 9));
    }

    // Sortie RGB linéaire HDR. Le fond est échantillonné aux trois UV
    // réfractées ; le reflet et la tranche s'ajoutent avant le tone mapping.
    // optique et sortie sont fournis par l'appelant, réutilisables à volonté.
    function rendre(u, v, vue, lumiere, fond, reflet, sortie, optique) {
      u = borne(fini(u, .5), -1e4, 1e4); v = borne(fini(v, .5), -1e4, 1e4);
      evaluer(u, v, vue, lumiere, optique);
      const a = optique[0];
      for (let k = 0; k < 3; k++) {
        const base = radiance(fond(u, v, k));
        if (!a) { sortie[k] = base; continue; }
        const transmis = radiance(fond(optique[4 + 2 * k], optique[5 + 2 * k], k));
        const verre = transmis * optique[13 + k] + radiance(reflet?.[k]) * optique[10 + k] + chaud[k] * optique[16];
        sortie[k] = base + (verre - base) * a;
      }
      return sortie;
    }

    return Object.freeze({ epaisseur, ior, teinte, largeur, hauteur, rayon,
      chanfrein, profondeur, antialias: aa, evaluer, caustique, rendre });
  }

  B.poste['verre-liquide'] = Object.freeze({ creer, tailleOptique: TAILLE });
})(globalThis.BITUME = globalThis.BITUME || {});
