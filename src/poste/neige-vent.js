(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, PAS = 12, MAX = 1500;
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  const fini = (x, d) => Number.isFinite(x) ? x : d;
  const doux = x => { x = borne(x, 0, 1); return x * x * (3 - 2 * x); };
  function graineEntiere(g) {
    if (Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 15;
    let h = 2166136261;
    for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function alea(g) {
    let s = g;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function sol(f, x, z, repli) {
    return typeof f === 'function' ? borne(fini(f(x, z), repli), -100000, 100000) : repli;
  }
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const nombre = borne(Math.floor(fini(o.nombre, 1200)), 0, MAX);
    const rayon = borne(fini(o.rayon, 22), 6, 100);
    const hauteur = borne(fini(o.hauteur, 9), 3, 25);
    const cx = borne(fini(o.x, 0), -100000, 100000), cz = borne(fini(o.z, 0), -100000, 100000);
    const cy = borne(fini(o.y, 0), -100000, 100000);
    const largeur = 2 * rayon, bas = Math.round(nombre * .7);
    const instances = new Float32Array(nombre * PAS);
    // Etat de simulation en double précision, indépendant du tampon de rendu.
    const etat = new Float64Array(nombre * 10);
    const r = alea(graineEntiere(o.graine));
    const phase0 = r() * TAU;
    let temps = 0, premier = true;
    for (let i = 0; i < nombre; i++) {
      const j = i * 10, k = i * PAS, flocon = i >= bas;
      etat[j] = (2 * r() - 1) * rayon;
      etat[j + 1] = (2 * r() - 1) * rayon;
      etat[j + 2] = flocon ? .05 + r() * (hauteur - .05) : .025 + .16 * r() ** 3;
      etat[j + 6] = r() * TAU;
      etat[j + 7] = .45 + .85 * r(); // taille et vitesse de chute
      etat[j + 8] = .68 + .28 * r(); // teinte linéaire
      etat[j + 9] = cy;
      instances[k] = cx + etat[j]; instances[k + 1] = cy + etat[j + 2]; instances[k + 2] = cz + etat[j + 1];
      instances[k + 3] = flocon ? 0 : 1; instances[k + 4] = flocon ? -1 : 0;
      instances[k + 6] = flocon ? .025 : .2; instances[k + 7] = flocon ? .012 : .025;
      instances[k + 9] = etat[j + 8]; instances[k + 10] = flocon ? 1 : 0;
      instances[k + 11] = etat[j + 6];
    }
    // vent : m/s le long de x, {vx,vz}, [vx,vz] ou fonction (x,z) -> l'un des trois.
    // solEn : altitude du terrain, incluant la géométrie des congères.
    // pas renvoie toujours le même Float32Array, sans allocation propre à la boucle.
    function pas(dt, vent, solEn) {
      const duree = borne(fini(dt, 0), 0, .25);
      if (!duree) return instances;
      const n = Math.ceil(duree * 30), h = duree / n;
      const inertie = 1 - Math.exp(-h * 5), inertieY = 1 - Math.exp(-h * 9);
      const inertieFlocon = 1 - Math.exp(-h * 1.8);
      for (let s = 0; s < n; s++) {
        temps += h;
        for (let i = 0; i < nombre; i++) {
          const j = i * 10, k = i * PAS, flocon = i >= bas;
          let x = etat[j], z = etat[j + 1], y = etat[j + 2];
          let vx = etat[j + 3], vz = etat[j + 4], vy = etat[j + 5];
          const phase = etat[j + 6], taille = etat[j + 7];
          const wx = cx + x, wz = cz + z;
          let terrain = sol(solEn, wx, wz, etat[j + 9]);
          if (premier && s === 0 && flocon) y += terrain;
          const v = typeof vent === 'function' ? vent(wx, wz) : vent;
          let u = 0, w = 0;
          if (typeof v === 'number') u = fini(v, 0);
          else if (v && typeof v === 'object') { u = fini(v.vx, fini(v[0], 0)); w = fini(v.vz, fini(v[1], 0)); }
          u = borne(u, -45, 45); w = borne(w, -45, 45);
          const vitesse = Math.hypot(u, w), ux = vitesse > .001 ? u / vitesse : 1, uz = vitesse > .001 ? w / vitesse : 0;
          const longitudinal = x * ux + z * uz, transversal = -x * uz + z * ux;
          const rafale = .76 + .24 * Math.sin(.29 * (longitudinal - vitesse * temps) + .4 * Math.sin(transversal * .3) + phase0);
          const souffle = doux((vitesse - 1.2) / 5);
          let sillage = 0, ruban = 1;
          if (flocon) {
            // Entraînement en altitude et chute gravitaire limitée par la traînée.
            const remous = .30 * Math.sin(phase + temps * 1.7 + z * .13);
            vx += (u * (.58 + .25 * rafale) - uz * remous - vx) * inertieFlocon;
            vz += (w * (.58 + .25 * rafale) + ux * remous - vz) * inertieFlocon;
            vy += (-(.65 + .72 * taille) + .18 * Math.sin(phase + temps * 2.2) - vy) * inertieFlocon;
            y += vy * h;
          } else {
            // Une crête en amont et un versant descendant identifient le côté sous le vent.
            const amont = sol(solEn, wx - ux * 1.8, wz - uz * 1.8, terrain);
            const crete = sol(solEn, wx - ux * 3.8, wz - uz * 3.8, terrain);
            sillage = doux((Math.max(amont, crete) - terrain - .08) / .55) * souffle;
            const coteA = sol(solEn, wx - uz * .8, wz + ux * .8, terrain);
            const coteB = sol(solEn, wx + uz * .8, wz - ux * .8, terrain);
            const rouleau = Math.sin(longitudinal * 1.2 + transversal * .42 - temps * 2.6 + phase0);
            const ecart = .25 * Math.sin(phase + temps * 3.1) + sillage * (1.25 * rouleau + borne((coteB - coteA) * 2, -1, 1));
            // Languettes cohérentes le long du vent, fines stries de saltation.
            ruban = doux(.38 + .62 * Math.sin(transversal * .68 + 1.05 * Math.sin((longitudinal - vitesse * temps) * .19 + phase0)));
            const debit = vitesse * rafale * (.43 + .19 * ruban) * (1 - 1.22 * sillage * (.5 + .5 * rouleau));
            vx += (ux * debit - uz * ecart * souffle - vx) * inertie;
            vz += (uz * debit + ux * ecart * souffle - vz) * inertie;
            const cible = .018 + souffle * (.055 + .12 * ruban) * taille + sillage * (.09 + .34 * (.5 + .5 * rouleau));
            const vCible = (cible - y) * 6 + souffle * .12 * Math.sin(phase + temps * 11);
            vy += (vCible - vy) * inertieY;
            y = borne(y + vy * h, .012, .9);
          }
          x += vx * h; z += vz * h;
          let recycle = false;
          if (x > rayon || x < -rayon) { x -= Math.floor((x + rayon) / largeur) * largeur; recycle = true; }
          if (z > rayon || z < -rayon) { z -= Math.floor((z + rayon) / largeur) * largeur; recycle = true; }
          const precedent = terrain;
          terrain = sol(solEn, cx + x, cz + z, terrain);
          if (Math.abs(terrain - precedent) > .35) recycle = true;
          if (flocon) {
            // Les flocons disparaissent en approchant du sol et réapparaissent au-dessus du volume.
            if (y <= terrain || y > terrain + hauteur) { y = terrain + hauteur; recycle = true; }
          }
          etat[j] = x; etat[j + 1] = z; etat[j + 2] = y;
          etat[j + 3] = vx; etat[j + 4] = vz; etat[j + 5] = vy; etat[j + 9] = terrain;
          const bord = doux((rayon - Math.abs(x)) / (rayon * .19)) * doux((rayon - Math.abs(z)) / (rayon * .19));
          const altitude = flocon ? y - terrain : y;
          const transparence = flocon ? doux(altitude / .7) * doux((hauteur - altitude) / 1.3) * (.44 + .24 * taille)
            : souffle * (.035 + .56 * ruban + .16 * sillage) * (.8 + .2 * Math.sin(phase + temps * 4));
          const module = Math.hypot(vx, vy, vz);
          const cibleAlpha = recycle ? 0 : borne(transparence * bord, 0, .85);
          // Fondu temporel pour les occultations dues aux changements brusques de relief.
          instances[k + 8] = recycle ? 0 : Math.min(bord, instances[k + 8] + (cibleAlpha - instances[k + 8]) * inertieY);
          instances[k] = cx + x; instances[k + 1] = flocon ? y : terrain + y; instances[k + 2] = cz + z;
          instances[k + 3] = module > 1e-6 ? vx / module : flocon ? 0 : ux;
          instances[k + 4] = module > 1e-6 ? vy / module : flocon ? -1 : 0;
          instances[k + 5] = module > 1e-6 ? vz / module : flocon ? 0 : uz;
          instances[k + 6] = flocon ? borne(.012 * taille + module * .013 * taille, .015, .38) : borne((.08 + module * .11 + sillage * .13) * taille, .08, 1.6);
          instances[k + 7] = flocon ? .006 + .012 * taille * taille : .012 + .024 * taille + .035 * sillage;
          instances[k + 11] = phase + .6 * Math.sin(temps * 2 + phase);
        }
      }
      premier = false;
      return instances;
    }
    return { nombre, pas, instances, stride: PAS, nombreSol: bas };
  }
  // x,y,z, direction normalisée xyz, longueur, largeur, opacité, teinte linéaire,
  // type (0 neige soufflée, 1 flocon), rotation (rad). Unités : mètres et secondes.
  B.poste['neige-vent'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
