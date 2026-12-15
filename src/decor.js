/* BITUME — décor calculé depuis le circuit : chaussée, accotements, terrain, eau, arbres, tribunes, glissières.
   Aucune image ni modèle : des nappes de triangles (matière et couleur par sommet) et des primitives du moteur FERRO. */
if (typeof module !== 'undefined' && module.exports && !globalThis.BITUME?.ovaleForgesDecor) require('./ovale-forges-decor.js');
if (typeof module !== 'undefined' && module.exports && !globalThis.BITUME?.lagon) require('./lagon.js');
if (typeof module !== 'undefined' && module.exports && !globalThis.BITUME?.chaussee) require('./chaussee.js');
if (typeof module !== 'undefined' && module.exports && !globalThis.BITUME?.virages) require('./virages.js');
if (typeof module !== 'undefined' && module.exports && !globalThis.BITUME?.baikal) require('./baikal.js');
if (typeof module !== 'undefined' && module.exports && !globalThis.BITUME?.batiments) require('./batiments.js');
if (typeof module !== 'undefined' && module.exports && !globalThis.BITUME?.cimesDecor) require('./route-des-cimes-decor.js');
if (typeof module !== 'undefined' && module.exports && !globalThis.BITUME?.marseilleDecor) { try { require('./marseille-decor.js'); } catch (_) {} }
if (typeof module !== 'undefined' && module.exports && !globalThis.BITUME?.equipeStands) { try { require('./equipe-stands.js'); } catch (_) {} }
if (typeof module !== 'undefined' && module.exports && !globalThis.BITUME?.lieux) require('./lieux.js');
(function (B) {
  'use strict';

  // ---------------------------------------------------------------- outils
  function alea(graine) {
    let a = graine >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hache(x, z, g) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(g | 0, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function bruit(x, z, g) {
    const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hache(xi, zi, g), b = hache(xi + 1, zi, g), c = hache(xi, zi + 1, g), d = hache(xi + 1, zi + 1, g);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, z, g, octaves = 4) {
    let somme = 0, amp = .5, freq = 1;
    for (let o = 0; o < octaves; o++) { somme += amp * bruit(x * freq, z * freq, g + o * 31); amp *= .5; freq *= 2.03; }
    // Après la dernière octave, 2 * amp vaut exactement 0.5 ** octaves.
    return somme / (1 - 2 * amp);
  }
  const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const melange = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const varier = (c, r, ampleur) => c.map(v => Math.max(0, v * (1 + (r() - .5) * ampleur)));

  // Orientation d'une primitive : axes locaux x (avant), y (haut), z (droite) donnés dans le monde,
  // convertis en angles pour la rotation Rz·Ry·Rx du moteur.
  function angles(ax, ay, az) {
    const b = -Math.asin(Math.max(-1, Math.min(1, ax[2])));
    return [Math.atan2(ay[2], az[2]), b, Math.atan2(ax[1], ax[0])];
  }
  function base(avant, haut, longueur) {
    const la = (longueur ?? Math.hypot(avant[0], avant[1], avant[2])) || 1, x = avant.map(v => v / la);
    const p = haut[0] * x[0] + haut[1] * x[1] + haut[2] * x[2];
    let y = [haut[0] - p * x[0], haut[1] - p * x[1], haut[2] - p * x[2]];
    const ly = Math.hypot(y[0], y[1], y[2]) || 1; y = y.map(v => v / ly);
    const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    return [x, y, z];
  }
  // Primitive alignée sur un cap horizontal a (le x local suit la tangente (cos a, sin a)).
  const capRot = a => [0, -a, 0];

  // La géométrie physique lit les mêmes primitives que l'image. Ces informations de construction ne changent
  // ni les lots, ni les oracles visuels historiques ; aucune limite abstraite n'est transformée en mur.
  function marquerSolide(objet, genre, groupe = 2, surface = null, maillage = null, boite = null) {
    const solide = { genre, groupe, surface };
    if (maillage) solide.maillage = maillage;
    if (boite) solide.boite = boite;
    Object.defineProperty(objet, 'solidePhysX', { value: Object.freeze(solide) });
    return objet;
  }

  // ---------------------------------------------------------------- thèmes
  // C1 : hauteur au-dessus de l'horizon, azimut de la caméra FERRO (0° vers -z, 90° vers +x).
  // Calculé une fois par thème : soleil et lune restent dans le champ de conduite, sans suivre la caméra.
  function directionSoleil(hauteur, azimut) {
    const h = hauteur * Math.PI / 180, a = azimut * Math.PI / 180;
    return [Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h)];
  }
  const THEMES = {
    ovale: B.ovaleForgesDecor?.theme,
    foret: {
      atmosphere: { skyTop: [.15, .35, .62], skyBottom: [.66, .77, .85], fog: [.62, .70, .75], sunDirection: directionSoleil(20, 120), sunColor: [1.32, 1.13, .90], ambient: [.30, .35, .38], fogDensity: .0011, wind: .55, biome: 'foret' },
      herbe: [.19, .33, .10], herbeClaire: [.26, .40, .13], terre: [.25, .30, .12], relief: 26, echelle: 430, essence: 'feuillu', densite: .62, marge: 760
    },
    cote: {
      atmosphere: { skyTop: [.11, .39, .72], skyBottom: [.74, .84, .91], fog: [.70, .79, .86], sunDirection: directionSoleil(20, 130), sunColor: [1.40, 1.20, .94], ambient: [.34, .38, .41], fogDensity: .0009, wind: .85, biome: 'cote' },
      herbe: [.34, .40, .17], herbeClaire: [.42, .47, .21], terre: [.40, .40, .22], sable: [.80, .72, .52], relief: 14, echelle: 380, essence: 'pin', densite: .38, marge: 820, eau: -4
    },
    montagne: {
      atmosphere: { skyTop: [.09, .29, .62], skyBottom: [.62, .74, .87], fog: [.67, .75, .83], sunDirection: directionSoleil(18, 55), sunColor: [1.30, 1.19, 1.02], ambient: [.32, .37, .43], fogDensity: .00075, wind: .7, biome: 'montagne' },
      herbe: [.21, .33, .14], herbeClaire: [.29, .40, .17], terre: [.28, .31, .17], roche: [.47, .46, .43], neige: [.94, .96, .99], relief: 44, echelle: 520, essence: 'conifere', densite: .5, marge: 1050, montagnes: true
    },
    islande: {
      atmosphere: { skyTop: [.12, .25, .43], skyBottom: [.66, .73, .77], fog: [.54, .62, .67], sunDirection: directionSoleil(19, 232), sunColor: [1.12, 1.17, 1.22], ambient: [.31, .36, .41], fogDensity: .00062, wind: 1.05, biome: 'islande' },
      herbe: [.19, .26, .105], herbeClaire: [.31, .39, .16], terre: [.095, .105, .115], roche: [.14, .15, .165],
      relief: 42, echelle: 300, essence: null, densite: 0, marge: 1050, volcanique: true
    },
    desert: {
      atmosphere: { skyTop: [.12, .33, .60], skyBottom: [.88, .76, .56], fog: [.74, .58, .39], sunDirection: directionSoleil(20, 61), sunColor: [1.43, 1.16, .82], ambient: [.40, .34, .29], fogDensity: .00055, wind: .8, biome: 'desert' },
      herbe: [.63, .39, .18], herbeClaire: [.78, .56, .29], terre: [.56, .29, .13], roche: [.43, .19, .09], sable: [.80, .61, .36],
      relief: 34, echelle: 390, essence: null, densite: 0, marge: 1050, aride: true
    },
    asie: {
      atmosphere: { skyTop: [.10, .31, .43], skyBottom: [.69, .81, .77], fog: [.51, .66, .63], sunDirection: directionSoleil(19, 205), sunColor: [1.20, 1.24, 1.06], ambient: [.30, .39, .36], fogDensity: .00056, wind: .45, biome: 'asie' },
      herbe: [.13, .35, .24], herbeClaire: [.30, .48, .30], terre: [.24, .31, .22], roche: [.52, .57, .53],
      relief: 24, echelle: 370, essence: 'feuillu', densite: .28, marge: 1120, karstique: true
    },
    // Baïkal : rive rocheuse, promontoire, forêt boréale mixte et hameaux. Le relief de la piste 13A est conservé.
    baikal: {
      atmosphere: { skyTop: [.12, .31, .54], skyBottom: [.70, .80, .85], fog: [.60, .70, .76], sunDirection: directionSoleil(20, 300), sunColor: [1.22, 1.18, 1.08], ambient: [.31, .37, .41], fogDensity: .0007, wind: .65, biome: 'baikal' },
      herbe: [.20, .32, .17], herbeClaire: [.34, .42, .23], terre: [.30, .32, .25], roche: [.45, .46, .44],
      sable: [.42, .45, .43], relief: 30, echelle: 470, essence: 'conifere', densite: .48, marge: 1050, eau: -8, baikal: true
    },
    pacifique: {
      atmosphere: { skyTop: [.12, .32, .54], skyBottom: [.73, .82, .85], fog: [.59, .70, .73], sunDirection: directionSoleil(20, 55), sunColor: [1.36, 1.19, .93], ambient: [.31, .37, .40], fogDensity: .00048, wind: .95, biome: 'pacifique' },
      // Vertical pour la forêt côtière (mission du 6 décembre 2026) : g > r × 1,08 et g > b × 1,25
      // franchement, pour que le sol organicSoil (25.125) ouvre ses brins accordés au tapis GPU.
      herbe: [.30, .40, .16], herbeClaire: [.44, .56, .20], terre: [.37, .29, .20], roche: [.40, .36, .31], sable: [.23, .27, .27],
      relief: 31, echelle: 410, essence: 'conifere', densite: .35, marge: 1120, eau: -58, pacifique: true
    }
  };
  const PUBLICITES = [[.86, .12, .08], [.98, .78, .10], [.10, .28, .70], [.06, .52, .30], [.95, .95, .92], [.08, .08, .09], [.92, .40, .06], [.40, .14, .55]];
  // Anti-cartoon (mode organique, mission du 6 décembre 2026) : les couleurs des panneaux et des spectateurs
  // vieillissent vers des pigments d'affiche délavés par le soleil (45 % vers la luminance). L'oracle historique
  // et les témoins gélés gardent leurs couleurs saturées : la fanaison ne vaut qu'en jeu.
  function pubFanee(b, organique) {
    if (!organique) return b;
    const lum = (b[0] + b[1] + b[2]) / 3;
    return [b[0] + (lum - b[0]) * .20, b[1] + (lum - b[1]) * .20, b[2] + (lum - b[2]) * .20];
  }
  // Recettes FERRO du pilote Val-Brûlé, dont la roche est aussi utilisée par M1 en montagne. Les marquages
  // de piste gardent leur matière historique et les glissières leur métal galvanisé ; 24 est une tôle peinte.
  // Matières du catalogue FERRO posées sur le décor (David, 14/12/2026 : « tous les matériaux qu'on a créés, faut tout
  // utiliser ») : béton banché, tôle peinte écaillée, roche calcaire, pierre de taille, brique, planches. Sans le catalogue
  // (WebGL 2), chaque variante retombe sur sa famille : béton, pierre, peinture, bois.
  // Les matières pilotes restent les familles calculées (béton 22, pierre 23, peinture 24) : des contrôles les ciblent.
  // Les variantes du catalogue se posent objet par objet.
  const FINITIONS = B.catalogueFerro?.decor;
  const CALCAIRE = FINITIONS?.calcaire.mat ?? 23.25, PLANCHES = FINITIONS?.planches.mat ?? 10.125;
  const GALVANISE = FINITIONS?.galvanise.mat ?? .25, BROSSE = FINITIONS?.brosse.mat ?? 1.125;
  const MATIERES_PILOTES = Object.freeze({ asphalte: 21, beton: 22, roche: 23, metalPeint: 24 });
  // M1 : les ouvrages rocheux de montagne ont des identités explicites. Les fossés, rochers libres et
  // parements en béton ne sont pas sélectionnés par leur seule matière historique.
  const PIERRES_MONTAGNE = new Set(['roche-tunnel', 'portail-tunnel', 'arche-cimes', 'tympan-cimes', 'rive-pont-cimes']);

  // ---------------------------------------------------------------- géométrie du circuit
  function cadre(c, i) {
    i = c.ouvert ? Math.max(0, Math.min(c.n - 1, i)) : ((i % c.n) + c.n) % c.n;
    const a = c.cap[i];
    return { i, s: i * c.pas, x: c.x[i], y: c.y[i], z: c.z[i], a, t: [Math.cos(a), 0, Math.sin(a)], r: [-Math.sin(a), 0, Math.cos(a)], devers: c.devers[i], k: c.courbure[i] };
  }
  // Les portails explicites peuvent tomber entre deux points : préserver leur abscisse exacte.
  function cadreOuvrage(c, i) {
    if (Number.isInteger(i)) return cadre(c, i);
    const e = B.circuit.echantillon(c, i * c.pas), a = e.cap;
    const idx = c.ouvert ? Math.max(0, Math.min(c.n - 1, Math.floor(i))) : ((Math.floor(i) % c.n) + c.n) % c.n;
    return { i: idx, s: i * c.pas, x: e.x, y: e.y, z: e.z, a, t: [Math.cos(a), 0, Math.sin(a)], r: [-Math.sin(a), 0, Math.cos(a)], devers: e.devers, k: e.courbure };
  }
  // Hauteur de la chaussée au décalage d (dévers compris) ; au-delà du bord, la pente du dévers s'arrête.
  // Le plan produit par pointPlan a pour pente transversale dy/dd : la hauteur emploie tan pour que
  // l'inclinaison réellement dessinée et collisionnée vaille exactement devers (sin donnerait atan(sin)).
  function hauteurRoute(f, d, w) {
    const dd = Math.max(-w, Math.min(w, d));
    return f.y - dd * Math.tan(f.devers);
  }
  // Chaussée vrillée (David, 28/11 : « dans certains circuits surtout le ring […] des routes bosselées, irregulieres »).
  // Entre deux rangées dont le dévers tourne, le quad d'enrobé n'est pas plan : ses deux triangles s'écartent de la
  // surface réglée de largeur·|Δtan(dévers)|/4 en son centre, un pli diagonal que les roues PhysX sentent (10,6 cm
  // dans les rampes à 40° des Alizés). L'enrobé se découpe donc en bandes assez étroites pour que ce pli reste sous
  // 1 cm partout ; là où il y est déjà (dévers doux), une seule bande, comme avant.
  const PLI_ENROBE = .01;
  function bandesEnrobe(c, largeur) {
    const n = c.n, fin = c.ouvert ? n - 1 : n;
    let pire = 0;
    for (let i = 0; i < fin; i++) pire = Math.max(pire, Math.abs(Math.tan(c.devers[(i + 1) % n]) - Math.tan(c.devers[i])));
    return Math.max(1, Math.min(16, Math.ceil(largeur * pire / 4 / PLI_ENROBE - 1e-9)));
  }
  function pointPlan(f, d, y) { return [f.x + f.r[0] * d, y, f.z + f.r[2] * d]; }

  // Limites latérales : glissières à 20 m, rapprochées à l'intérieur des virages serrés pour que le repère du circuit
  // reste valable (1 − κ·d > 0,3) et que les accotements ne se replient pas sur eux-mêmes.
  function limites(c) {
    if (c.limiteG && c.limiteD) return { G: c.limiteG, D: c.limiteD };
    const n = c.n, G = new Float32Array(n), D = new Float32Array(n), fenetre = Math.round(36 / c.pas);
    for (let i = 0; i < n; i++) {
      let g = c.limite, d = c.limite;
      for (let j = -fenetre; j <= fenetre; j++) {
        const k = c.courbure[((i + j) % n + n) % n];
        if (k > 1e-6) d = Math.min(d, .62 / k - 2);       // virage à droite : l'intérieur est à droite
        else if (k < -1e-6) g = Math.min(g, .62 / -k - 2);
      }
      if (c.ouvert) {
        const k = c.courbure[i] || 0;
        const capMax = Math.abs(k) > 0.005 ? 0.68 / Math.abs(k) : 1e4;
        if (k > 0) d = Math.min(d, capMax); else if (k < 0) g = Math.min(g, capMax);
        G[i] = Math.max(c.largeur / 2 + 1.8, Math.min(g, c.largeur / 2 + 4.5));
        D[i] = Math.max(c.largeur / 2 + 1.8, Math.min(d, c.largeur / 2 + 4.5));
      } else {
        G[i] = Math.max(c.largeur / 2 + 3.2, g); D[i] = Math.max(c.largeur / 2 + 3.2, d);
      }
    }
    return { G, D };
  }

  // Index spatial des échantillons de l'axe (cases de 40 m).
  function indexAxe(c) {
    const T = 40;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < c.n; i++) {
      const x = Math.floor(c.x[i] / T), z = Math.floor(c.z[i] / T);
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const nz = z1 - z0 + 1, nombreCases = (x1 - x0 + 1) * nz;
    // Les échantillons d'une même ligne de cases sont contigus, dans l'ordre case puis indice.
    // Les préfixes permettent de traverser directement une plage de cases, sans visiter les vides.
    const debuts = new Uint32Array(nombreCases + 1), indices = new Uint32Array(c.n);
    for (let i = 0; i < c.n; i++) {
      const k = (Math.floor(c.x[i] / T) - x0) * nz + Math.floor(c.z[i] / T) - z0;
      debuts[k + 1]++;
    }
    for (let k = 1; k <= nombreCases; k++) debuts[k] += debuts[k - 1];
    const curseurs = debuts.slice(0, nombreCases);
    for (let i = 0; i < c.n; i++) {
      const k = (Math.floor(c.x[i] / T) - x0) * nz + Math.floor(c.z[i] / T) - z0;
      indices[curseurs[k]++] = i;
    }
    // Plus proche échantillon et hauteur pondérée (inverse de la distance à la puissance 8 : continue, et exacte sur l'axe).
    // sansHauteur=true évite le calcul 1/(d²+1)^4 dans les 50 000 tests de placement d'arbres/rochers qui n'utilisent que i et d.
    function interroger(x, z, rayon, sansHauteur = false) {
      const cx = Math.floor(x / T), cz = Math.floor(z / T), r = Math.ceil(rayon / T);
      const amin = Math.max(cx - r, x0), amax = Math.min(cx + r, x1);
      const bmin = Math.max(cz - r, z0), bmax = Math.min(cz + r, z1);
      if (amin > amax || bmin > bmax) return { i: -1, d: Infinity, y: 0 };
      let meilleur = -1, d2min = Infinity, somme = 0, poids = 0;
      const cxArr = c.x, czArr = c.z, cyArr = c.y;
      // Les cases hors des bornes sont vides. Garder exactement l’ordre a/b/i
      // conserve la somme pondérée et les départages, donc la géométrie produite.
      if (sansHauteur) {
        for (let a = amin; a <= amax; a++) {
          const ligne = (a - x0) * nz, fin = debuts[ligne + bmax - z0 + 1];
          for (let k = debuts[ligne + bmin - z0]; k < fin; k++) {
            const i = indices[k], dx = cxArr[i] - x, dz = czArr[i] - z, d2 = dx * dx + dz * dz;
            if (d2 < d2min) { d2min = d2; meilleur = i; }
          }
        }
        return { i: meilleur, d: Math.sqrt(d2min), y: 0 };
      }
      for (let a = amin; a <= amax; a++) {
        const ligne = (a - x0) * nz, fin = debuts[ligne + bmax - z0 + 1];
        for (let k = debuts[ligne + bmin - z0]; k < fin; k++) {
          const i = indices[k];
          const dx = cxArr[i] - x, dz = czArr[i] - z, d2 = dx * dx + dz * dz;
          if (d2 < d2min) { d2min = d2; meilleur = i; }
          const q = d2 + 1, q2 = q * q, w = 1 / (q2 * q2);
          somme += w * cyArr[i]; poids += w;
        }
      }
      return { i: meilleur, d: Math.sqrt(d2min), y: poids > 0 ? somme / poids : 0 };
    }
    // Pour un placement qui rejette de toute façon les points hors d'un rayon.
    // Les préfixes bornent chaque ligne du quadrillage au disque, puis au meilleur
    // point déjà trouvé. Les cases et les égalités gardent l'ordre d'interroger.
    interroger.dansRayon = (x, z, rayon, resultat) => {
      const bord = rayon + 1e-7, cx=Math.floor(x/T), cz=Math.floor(z/T), cases=Math.ceil(rayon/T);
      const debutX=Math.max(x0,cx-cases,Math.floor((x-bord)/T)), finX=Math.min(x1,cx+cases,Math.floor((x+bord)/T));
      let meilleur = -1, distance2 = bord*bord;
      for (let a=debutX; a<=finX; a++) {
        const ligne=(a-x0)*nz;
        if (debuts[ligne] === debuts[ligne+nz]) continue;
        const ecartX=Math.max(0, a*T-x, x-(a+1)*T), reste=distance2-ecartX*ecartX;
        if (reste<0) continue;
        const marge=Math.sqrt(reste)+1e-7;
        const debutZ=Math.max(z0,cz-cases,Math.floor((z-marge)/T)), finZ=Math.min(z1,cz+cases,Math.floor((z+marge)/T));
        if (debutZ>finZ) continue;
        const fin=debuts[ligne+finZ-z0+1];
        for (let k=debuts[ligne+debutZ-z0]; k<fin; k++) {
          const i=indices[k], dx=c.x[i]-x, dz=c.z[i]-z, d2=dx*dx+dz*dz;
          if (d2<distance2) { meilleur=i; distance2=d2; }
        }
      }
      const distance=Math.sqrt(distance2);
      resultat.i = distance<=rayon ? meilleur : -1;
      resultat.d = resultat.i<0 ? Infinity : distance;
      return resultat;
    };
    return interroger;
  }

  // ---------------------------------------------------------------- nappes
  function nappe(nombreSommets) {
    return { s: new Float32Array(nombreSommets * 13), ns: 0, i: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  }
  function sommet(n, p, no, mat, col) {
    // Les sommets ne sont relus qu'une fois la nappe finie : leur stockage Float32 est déjà celui
    // de la sortie. Les bornes gardent les Number d'origine, sans arrondi intermédiaire.
    if (n.ns + 13 > n.s.length) { const x = new Float32Array(Math.max(n.s.length * 2, n.ns + 13)); x.set(n.s); n.s = x; }
    const k = n.ns, s = n.s; n.ns += 13;
    s[k] = p[0]; s[k + 1] = p[1]; s[k + 2] = p[2];
    s[k + 3] = no[0]; s[k + 4] = no[1]; s[k + 5] = no[2];
    // Les trois composantes non utilisées, initialisées à zéro, ne sont jamais réécrites.
    s[k + 9] = mat; s[k + 10] = col[0]; s[k + 11] = col[1]; s[k + 12] = col[2];
    for (let k = 0; k < 3; k++) { if (p[k] < n.min[k]) n.min[k] = p[k]; if (p[k] > n.max[k]) n.max[k] = p[k]; }
    return k / 13;
  }
  function finir(n) {
    if (n.ns > n.s.length) throw new RangeError('Capacité de la nappe dépassée');
    const centre = n.min.map((v, k) => (v + n.max[k]) / 2);
    const rayon = Math.hypot(n.max[0] - n.min[0], n.max[1] - n.min[1], n.max[2] - n.min[2]) / 2;
    const sommets = n.ns === n.s.length ? n.s : n.s.slice(0, n.ns);
    return { sommets, indices: new Uint32Array(n.i), centre, rayon };
  }

  const NUANCE_SOL_NU = [1.10, .86, .96];
  const FLEURS_LOINTAINES = { feuillu: [.66, .55, .29], pin: [.73, .64, .35], conifere: [.53, .44, .61] };
  function couleurPrairie(th, couleur, habitat) {
    if (th.aride) return couleur;   // sable et grès : aucune prairie ni fleur lointaine
    if (th.volcanique) return melange(couleur, th.herbeClaire, lisse(.22, .85, habitat.herbe) * .82);
    if (th.karstique) return melange(couleur, th.herbeClaire, lisse(.30, .90, habitat.herbe) * .18);
    // Clairières blondes et sol sombre des bosquets : l'herbe lointaine reste une couleur de la grille.
    if (th.pacifique) return melange(melange(th.terre, th.herbeClaire, .66), [.20, .28, .16], lisse(.05, .70, habitat.boisement) * .88);
    // `couvert` (palettes photo des pays frais) : entre les prairies, l'herbe rase couvre encore la terre.
    const ras = th.couvert || 0, pousse = ras + (1 - ras) * lisse(.02, .85, habitat.herbe), fleurs = habitat.fleurs * .14;
    const fleur = FLEURS_LOINTAINES[th.essence] || FLEURS_LOINTAINES.feuillu, resultat = new Array(3);
    // Les nappes portent l'illusion à distance : ces mêmes poches restent lisibles quand les brins
    // deviennent trop petits. Seules les couleurs changent, sans couche ou géométrie supplémentaire.
    for (let k = 0; k < 3; k++) {
      const nu = th.terre[k] * NUANCE_SOL_NU[k], riche = th.herbe[k] * .75 + th.herbeClaire[k] * .25;
      const sol = nu + (riche - nu) * pousse;
      resultat[k] = couleur[k] * .15 + (sol + (fleur[k] - sol) * fleurs) * .85;
    }
    return resultat;
  }

  // Lot G (photoréalisme, mode organique) : albedos linéaires naturels plus profonds et contrastés
  // (sous Reinhard x/(x+0.76), des teintes trop claires blanchissaient en kaki/beige) et atmosphères
  // ensoleillées à vrai rapport soleil/ombre (~7:1 au lieu de ~3,5:1). L'oracle historique reste intact.
  const PALETTES_PHOTO = Object.freeze({
    foret: {
      herbe: [.082, .185, .046], herbeClaire: [.142, .255, .072], terre: [.112, .118, .050],
      atmosphere: { skyTop: [.08, .25, .56], skyBottom: [.52, .67, .80], fog: [.50, .61, .70], sunColor: [1.62, 1.38, 1.06], ambient: [.19, .23, .27], fogDensity: .00088 }
    },
    cote: {
      herbe: [.135, .215, .072], herbeClaire: [.205, .275, .102], terre: [.235, .19, .115], sable: [.55, .47, .32],
      atmosphere: { skyTop: [.06, .27, .64], skyBottom: [.56, .72, .86], fog: [.54, .67, .79], sunColor: [1.72, 1.46, 1.12], ambient: [.21, .25, .30], fogDensity: .00072 }
    },
    montagne: {
      herbe: [.092, .195, .058], herbeClaire: [.162, .265, .085], terre: [.155, .13, .085], roche: [.21, .215, .228], neige: [.84, .88, .94],
      atmosphere: { skyTop: [.05, .20, .54], skyBottom: [.48, .64, .82], fog: [.52, .63, .75], sunColor: [1.62, 1.46, 1.24], ambient: [.19, .24, .30], fogDensity: .00062 }
    },
    baikal: {
      couvert: .72, herbe: [.095, .185, .080], herbeClaire: [.165, .255, .115], terre: [.165, .16, .12], roche: [.22, .23, .245], sable: [.26, .28, .27],
      atmosphere: { skyTop: [.06, .21, .48], skyBottom: [.54, .68, .78], fog: [.48, .60, .69], sunColor: [1.54, 1.46, 1.30], ambient: [.19, .24, .29], fogDensity: .00058 }
    },
    pacifique: {
      herbe: [.125, .195, .078], herbeClaire: [.215, .265, .115], terre: [.175, .125, .075], roche: [.22, .205, .19], sable: [.15, .18, .18],
      atmosphere: { skyTop: [.07, .23, .48], skyBottom: [.56, .70, .78], fog: [.49, .61, .67], sunColor: [1.64, 1.42, 1.09], ambient: [.19, .24, .28], fogDensity: .00042 }
    },
    asie: {
      herbe: [.068, .205, .125], herbeClaire: [.155, .295, .165], terre: [.135, .165, .115], roche: [.28, .31, .29],
      atmosphere: { skyTop: [.06, .22, .38], skyBottom: [.54, .69, .68], fog: [.44, .58, .57], sunColor: [1.50, 1.50, 1.24], ambient: [.19, .26, .25], fogDensity: .00048 }
    },
    islande: {
      herbe: [.105, .165, .058], herbeClaire: [.175, .24, .092], terre: [.065, .072, .080], roche: [.105, .112, .125],
      atmosphere: { skyTop: [.07, .17, .36], skyBottom: [.50, .60, .67], fog: [.44, .52, .59], sunColor: [1.44, 1.46, 1.48], ambient: [.20, .24, .29], fogDensity: .00052 }
    },
    desert: {
      herbe: [.42, .24, .10], herbeClaire: [.56, .37, .17], terre: [.38, .18, .08], roche: [.30, .13, .06], sable: [.58, .42, .23],
      atmosphere: { skyTop: [.045, .205, .60], skyBottom: [.66, .68, .66], fog: [.60, .54, .44], sunColor: [1.72, 1.38, .96], ambient: [.24, .21, .18], fogDensity: .00046 }
    },
    sierra: {
      herbe: [.34, .22, .095], herbeClaire: [.48, .33, .15], terre: [.36, .17, .085], roche: [.32, .14, .075], sable: [.54, .39, .22],
      atmosphere: { skyTop: [.045, .205, .58], skyBottom: [.64, .67, .66], fog: [.58, .53, .45], sunColor: [1.70, 1.38, .98], ambient: [.23, .20, .18], fogDensity: .00046 }
    },
    fjord: {
      couvert: .72, herbe: [.09, .18, .065], herbeClaire: [.155, .245, .095], terre: [.14, .135, .105], roche: [.19, .205, .225],
      atmosphere: { skyTop: [.06, .20, .46], skyBottom: [.52, .66, .76], fog: [.47, .58, .67], sunColor: [1.52, 1.44, 1.28], ambient: [.19, .24, .29], fogDensity: .00052 }
    },
    corail: {
      herbe: [.085, .22, .085], herbeClaire: [.16, .29, .115], terre: [.21, .175, .105], sable: [.60, .54, .38],
      atmosphere: { skyTop: [.05, .28, .64], skyBottom: [.56, .74, .85], fog: [.52, .68, .78], sunColor: [1.70, 1.48, 1.15], ambient: [.21, .26, .30], fogDensity: .00055 }
    },
    ovale: {
      herbe: [.072, .248, .054], herbeClaire: [.142, .345, .086], terre: [.155, .132, .072], sable: [.73, .67, .49], roche: [.24, .245, .235],
      atmosphere: { skyTop: [.055, .27, .66], skyBottom: [.58, .75, .87], fog: [.54, .69, .80], sunColor: [1.74, 1.47, 1.12], ambient: [.22, .26, .31], fogDensity: .00058 }
    }
  });
  function appliquerPalettePhoto(th, nomTheme) {
    const p = PALETTES_PHOTO[nomTheme] || PALETTES_PHOTO[th?.atmosphere?.biome];
    if (!p || !th) return th;
    const out = Object.assign({}, th);
    for (const k of ['herbe', 'herbeClaire', 'terre', 'roche', 'sable', 'neige', 'couvert']) if (p[k]) out[k] = p[k];
    if (p.atmosphere && th.atmosphere) out.atmosphere = Object.assign({}, th.atmosphere, p.atmosphere);
    return out;
  }

  function* nappesRouteEtapes(c, th, lim, ecologie, saison, reperes, pont, organique, neigeVolume, cadence) {
    const w = c.largeur / 2, n = c.n, LIGNES = 60, liste = [];
    const largeurBord = 1.2, hautVibreur = .05, basBord = -.015;
    const eclairage = B.chaussee?.creerNormalesRuban?.(c, largeurBord, hautVibreur - basBord);
    const normaleG = [0, 1, 0], normaleD = [0, 1, 0];
    const matAsphalte = th.asphalte===MATIERES_PILOTES.asphalte ? 21.125 : th.asphalte;
    const habitat = {};
    const meteoRoute = B.chaussee ? B.chaussee.preparer({}, saison) : null, surfaceRoute = {};
    const neigeRoute = [.84, .87, .90];
    const origine = c.sansFinFenetre?.sOrigine || 0;
    const asphalte = i => {
      const distance = origine + i*c.pas;
      const v = organique
        ? .064 + .020 * fbm(distance / 78, 3.7, c.graine + 5, 3) + .008 * fbm(distance / 19, 11.3, c.graine + 29, 2)
        : .165 + .035 * fbm(distance / 90, 3.7, c.graine + 5, 2);
      const col = organique ? [v * .95, v * .98, v * 1.04] : [v, v, v * 1.04];
      // Même couverture initiale que la conduite, lue par portion pour garder le tunnel sec.
      // Couleurs des sommets seulement : géométrie, matériaux, marquages et tirages restent identiques.
      if (meteoRoute && meteoRoute.neigeSol > 0) {
        const neige = B.chaussee.lire(c, i * c.pas, meteoRoute, surfaceRoute).neige * (neigeVolume && organique ? .22 : 1);
        if (neige > 0) for (let k = 0; k < 3; k++) col[k] += (neigeRoute[k] - col[k]) * neige;
      }
      return col;
    };
    // Anti-cartoon (mission du 6 décembre 2026, mode organique) : peintures désaturées vers de vrais pigments
    // routiers — blanc zinc et rouge oxyde au lieu du rouge d'affiche. L'oracle historique garde ses aplats.
    const blanc = organique ? [.70, .69, .63] : [.86, .86, .83], rouge = organique ? [.47, .062, .038] : [.74, .09, .07], blancBordure = organique ? [.70, .65, .56] : [.90, .90, .87];
    const rougeVirage = organique ? [.60, .045, .04] : [.82, .025, .02], blancVirage = organique ? [.82, .82, .76] : [.98, .99, .96];
    const enrobe = bandesEnrobe(c, 2 * w - .6);
    const bandes = [
      ['jupe', -1], ['herbe', -1], ['bord', -1], ['ligne', -1], ...Array.from({ length: enrobe }, (_, q) => ['asphalte', 0, q]),
      ['ligne', 1], ['bord', 1], ['herbe', 1], ['jupe', 1]
    ];
    const neige3D = !!(neigeVolume && organique && saison && saison.neige);
    if (neige3D) bandes.push(['congere-pied', -1], ['congere-talus', -1], ['congere-crete', -1], ['congere-pied', 1], ['congere-talus', 1], ['congere-crete', 1]);
    const coteStands = c.stands?.cote < 0 ? -1 : 1, intervalleStands = {};
    if (c.stands) bandes.push(['voie-stands', coteStands]);
    if (c.stands?.detachee) bandes.push(['terre-plein-stands', coteStands]);
    if (pont) bandes.push(['intrados', 0]);
    const betonPont = [.38,.41,.42], basY = [0,-1,0];
    const hautY = [0, 1, 0];
    const secteurs=B.saisons?.secteurs?.(c);
    const secondaire=!c.sansFinFenetre && secteurs?.plages.find(p=>p.theme!==c.theme);
    const profilRoute = c.sansFinFenetre && c.tronconsThemes?.map((p,i) => {
      function palette(k) {
        const nom = B.routeSansFin.pointsSegment(Math.max(0,k), c.graine).profil.theme;
        const base = THEMES[nom] || B.destinations?.THEMES?.[nom] || THEMES.foret;
        return organique ? appliquerPalettePhoto(base, nom) : base;
      }
      const k = c.sansFinFenetre.k0 + i;
      return {debut:p.debut, fin:p.fin, gauche:palette(k-1), centre:palette(k), droite:palette(k+1)};
    });
    let zone = 0, paletteRoute = th, voisineRoute;

    const paletteB=secondaire && (organique ? appliquerPalettePhoto(THEMES[secondaire.theme] || B.destinations?.THEMES[secondaire.theme], secondaire.theme) : (THEMES[secondaire.theme] || B.destinations?.THEMES[secondaire.theme]));
    const frontieres=paletteB ? secteurs.plages.filter((p,i,l)=>l[(i+l.length-1)%l.length].theme!==p.theme).map(p=>p.debut) : [];
    function partPaysage(f) {
      if (profilRoute?.length) {
        while (zone+1 < profilRoute.length && f.s >= profilRoute[zone].fin) zone++;
        const p = profilRoute[zone], avant = f.s-p.debut, apres = p.fin-f.s;
        paletteRoute = p.centre; voisineRoute = avant < apres ? p.gauche : p.droite;
        return .5*(1-lisse(0,165,Math.min(avant,apres)));
      }
      if (!paletteB) return 0;
      let distance=Infinity;
      for (const borne of frontieres) { const ds=Math.abs(f.s-borne); distance=Math.min(distance,ds,c.longueur-ds); }
      return lisse(-95,95,(secteurs.plages[secteurs.indices[f.i]].theme===secondaire.theme?1:-1)*distance);
    }
    function teinteBord(x,z,part) {
      const t=fbm((.82*x+.57*z)/91,(.82*z-.57*x)/91,c.graine+391,2);
      const fin=organique ? fbm(x/17,z/17,c.graine+733,2) : .5;
      // Seconde échelle organique (mission du 6 décembre 2026) : les taches d'humidité et les clairières
      // se lisent à 25 m comme à 250 m ; hors mode organique, repli constant, couleurs d'oracle intactes.
      const fin2=organique ? fbm(x/61+.31,z/61-.17,c.graine+734,2) : .5;
      const e=ecologie?.echantillonner(x,z,habitat);
      return part===0 ? teinter(paletteRoute,t,fin,e,fin2) : part===1 ? teinter(paletteB,t,fin,e,fin2) : melange(teinter(paletteRoute,t,fin,e,fin2),teinter(voisineRoute || paletteB,t,fin,e,fin2),part);
    }
    function teinter(p,t,fin,e,fin2) {
        let col=p.aride?melange(p.terre,p.sable,t):p.volcanique?melange(p.terre,p.herbe,lisse(.34,.78,t)):melange(p.herbe,p.herbeClaire,.19+.56*t);
        if (e) col=couleurPrairie(p,col,e);
        if (organique) {
          const nu = (.82 + .22 * fin) * (.92 + .16 * (fin2 === undefined ? .5 : fin2));
          col = [col[0] * nu, col[1] * nu, col[2] * nu];
          // Poches humides : l'herbe riche fonce et verdit, comme sur le vrai terrain.
          if (e && e.herbe > .55) col = [col[0] * .94, col[1] * 1.03, col[2] * .92];
        }
        return col;
      }
    function pigmentRoute(couleur, d, type, ageG, ageD, raccord, ligne) {
      const exposition = lisse(.38, 1, Math.abs(d) / w) * (d < 0 ? ageG : ageD);
      const gomme = type === 'asphalte' && ligne !== undefined ? .26 * Math.exp(-((((enrobe === 1 ? 0 : d) - ligne) / 1.7) ** 2)) : 0;
      const ton = type === 'ligne' ? .94 - .21 * exposition : 1.10 - .27 * raccord + .115 * exposition;
      return [couleur[0] * (1 - gomme) * ton * (1 + .033 * exposition), couleur[1] * (1 - gomme) * ton,
        couleur[2] * (1 - gomme * 1.04) * ton * (1 - .044 * exposition)];
    }
    const reliefBords = [{}, {}];
    const premA = new Int32Array(bandes.length), premB = new Int32Array(bandes.length);
    const limiteBoucle = c.ouvert ? n - 1 : n;
    // Un lot possède ses propres tampons. Le chargement progressif peut rendre la main
    // entre deux lots sans publier une chaussée partiellement construite.
    let limiteTemps = cadence ? performance.now() + cadence.budget : 0;
    for (let debut = 0; debut < limiteBoucle; debut += LIGNES) {
      construireLot(debut);
      if (cadence && performance.now() >= limiteTemps) {
        yield 'route-lots';
        limiteTemps = performance.now() + cadence.budget;
      }
    }
    return liste;

    function construireLot(debut) {
      const fin = Math.min(limiteBoucle, debut + LIGNES);
      // Chaque changement de peinture peut répéter les deux sommets qui terminent la bordure.
      const nap = nappe((fin - debut + 1) * (bandes.length + 2) * 2), herbeTriangles = [], surfacesPhysX = [];
      const tremplin = c.croisement && { talus: [], fronts: [] };
      const rivesSoutenement = [];
      premA.fill(-1);
      function emettreRangee(i) {
        const f = cadre(c, i), sinDevers = Math.sin(f.devers), tanDevers = Math.tan(f.devers);
        const no = [sinDevers * f.r[0], Math.cos(f.devers), sinDevers * f.r[2]];
        eclairage?.preparerRangee(f);
        const limG = lim.G[f.i], limD = lim.D[f.i];
        const voie = c.stands && B.circuit.bandeStands(c, f.s, intervalleStands);
        const procheStand = voie ? (coteStands < 0 ? -voie.max : voie.min) : w;
        const bordStand = voie ? (coteStands < 0 ? -voie.min : voie.max) : w;
        const distante = c.stands?.detachee && f.s >= c.stands.debut && f.s <= c.stands.fin;
        const surPont = pont && Math.abs(B.circuit.ecart(c,pont.f.s,f.s)) <= pont.demi;
        const segmentPont = pont && Math.abs(B.circuit.ecart(c,pont.f.s,f.s - c.pas/2)) <= pont.demi;
        const part=partPaysage(f), couleurEnrobe=asphalte(f.i), distance = origine + f.s;
        // Reprises successives du tapis et délavage de rive. Calculés par rangée
        // à la construction, ces pigments partagent les faces physiques existantes.
        const usine = organique ? bruit(distance/197, 6.2, c.graine+1021) : .5;
        const raccordEnrobe = organique ? lisse(.46,.53,usine) : 0;
        const ageG = organique ? bruit(distance/37, 11, c.graine+1031) : 0;
        const ageD = organique ? bruit(distance/45, 17, c.graine+1031) : 0;
        let dernierBord = NaN, derniereCouleur, pigmentEnrobe;
        const vib = c.vibreur[f.i], tranche = Math.floor(distance / (organique ? 2 : 4)) % 2;
        for (let b = 0; b < bandes.length; b++) {
          const type = bandes[b][0], cote = bandes[b][1];
          let d0, d1, y0, y1, mat = 8, col = null, colPied = null, colBordExt = null, n0 = no, n1 = no;
          if (type === 'voie-stands') {
            if (f.s < c.stands.debut-c.pas || f.s > c.stands.fin+c.pas) { premA[b] = -1; continue; }
            d0 = voie.min; d1 = voie.max; y0 = y1 = hauteurRoute(f,coteStands*w,w); n0 = n1 = hautY;
            mat = matAsphalte; col = couleurEnrobe;
          } else if (type === 'terre-plein-stands') {
            if (!distante) { premA[b] = -1; continue; }
            const debutTerre = Math.min(w + largeurBord, procheStand), yBord = hauteurRoute(f,cote*w,w);
            const releve = (vib & (cote < 0 ? 1 : 2)) ? hautVibreur : basBord;
            const hauteurBord = yBord + releve * Math.min(1, (procheStand-debutTerre) / largeurBord);
            d0 = cote < 0 ? -procheStand : debutTerre; d1 = cote < 0 ? -debutTerre : procheStand;
            y0 = cote < 0 ? yBord : hauteurBord; y1 = cote < 0 ? hauteurBord : yBord;
            n0 = n1 = hautY;
          } else if (type === 'intrados') {
            if (!surPont) { premA[b] = -1; continue; }
            d0 = -(limG + 3.3); d1 = limD + 3.3;
            y0 = hauteurRoute(f,-w,w) - .02*(-d0-w-1.2) - 1.15;
            y1 = hauteurRoute(f,w,w) - .02*(d1-w-1.2) - 1.15;
            mat = MATIERES_PILOTES.beton; col = betonPont; n0 = n1 = basY;
          } else if (type === 'asphalte') {
            // bande q sur `enrobe` : les bords partagés sont calculés par la même expression, sans fente ni recouvrement
            const q = bandes[b][2], de = 2 * w - .6;
            d0 = q === 0 ? -w + .3 : -w + .3 + de * q / enrobe; d1 = q === enrobe - 1 ? w - .3 : -w + .3 + de * (q + 1) / enrobe;
            y0 = (f.y - Math.max(-w,Math.min(w,d0)) * tanDevers); y1 = (f.y - Math.max(-w,Math.min(w,d1)) * tanDevers); mat = matAsphalte; col = couleurEnrobe;
          }
          else {
            const bord = cote < 0 ? -1 : 1, limite = cote < 0 ? limG : limD, yBord = (f.y - bord * w * tanDevers);
            const ext = limite + (surPont ? 3.3 : 4);
            // Dévers fort (> 7°, anneau des Alizés) : côté extérieur haut, prolonger doucement la pente
            // sur la bordure et le dégagement (plafonné sous 1,5 m) pour supprimer l'arête vive de 40°.
            const fortExt = bord > 0 && Math.abs(f.devers) > .12 && (-bord * tanDevers) > 0;
            const penteExt = fortExt ? -bord * tanDevers : 0;
            const dBordBank = fortExt ? Math.min(.85, largeurBord * penteExt * .75) : 0;
            const dHerbeBank = fortExt ? Math.min(.55, .35 * penteExt * Math.min(2.2, Math.max(0, ext - w - 1.2))) : 0;
            const surStandNeige = cote === coteStands && c.stands && f.s >= c.stands.debut - 14 && f.s <= c.stands.fin + 14;
            const relief = reliefBords[cote < 0 ? 0 : 1];
            const enneige = neige3D && !surPont && !surStandNeige && !(B.circuit.dansCouvert && B.circuit.dansCouvert(c, f.s, 8));
            // Les bandes adjacentes d'une même rive partagent les mêmes congères.
            // Le terrain sec ne consomme aucun bruit ici.
            if (relief.rangee !== i) {
              relief.rangee = i;
              relief.fin = enneige ? bruit(distance / 4.2, cote * 9.1, c.graine + 947) : 0;
              if (enneige) {
                const lent = fbm(distance / 16, cote * 4.3, c.graine + 911, 3);
                const rafale = bruit(distance / 9.5, cote * 6.7, c.graine + 983);
                relief.congere = .46 + .32 * lent + .15 * relief.fin + .11 * Math.max(0, rafale - .35);
                relief.manteau = .50 + .18 * fbm(distance / 24, cote * 2.1, c.graine + 971, 2);
                relief.pied = .28 * lent + .18 * relief.fin - .18;
                relief.pente = (fbm((distance + 2.2) / 9.5, cote * 4.3, c.graine + 911, 3) - fbm((distance - 2.2) / 9.5, cote * 4.3, c.graine + 911, 3)) * .62;
              }
            }
            const ondFine = relief.fin, hCongere = enneige ? relief.congere : 0, hManteau = enneige ? relief.manteau : 0;
            const sinuositePied = enneige ? relief.pied : 0, penteLong = enneige ? relief.pente : 0;
            if (type === 'congere-pied') {
              if (!enneige) { premA[b] = -1; continue; }
              d0 = bord * (w + .10 + Math.max(0, sinuositePied * .25));
              d1 = bord * Math.max(w + .38, w + largeurBord * .44 + sinuositePied * .55);
              y0 = yBord + .006 + dBordBank; y1 = yBord + .13 + .05 * ondFine + dBordBank;
              n0 = [-bord * .32 * f.r[0], .94, -bord * .32 * f.r[2]];
              n1 = [-bord * .58 * f.r[0] - penteLong * .5 * f.t[0], .80, -bord * .58 * f.r[2] - penteLong * .5 * f.t[2]];
              mat = 25; colPied = [.55, .61, .69]; colBordExt = [.68, .76, .87];
              if (cote < 0) { const tmp = colPied; colPied = colBordExt; colBordExt = tmp; }
            } else if (type === 'congere-talus') {
              if (!enneige) { premA[b] = -1; continue; }
              d0 = bord * Math.max(w + .38, w + largeurBord * .44 + sinuositePied * .55);
              d1 = bord * Math.min(ext, w + largeurBord + 1.08 + sinuositePied * .78);
              y0 = yBord + .13 + .05 * ondFine + dBordBank; y1 = yBord + hCongere + dBordBank;
              const nx0 = -bord * .78 * f.r[0] - penteLong * f.t[0], nz0 = -bord * .78 * f.r[2] - penteLong * f.t[2], nl0 = Math.hypot(nx0, .58, nz0) || 1;
              const nx1 = -bord * .36 * f.r[0] - penteLong * f.t[0], nz1 = -bord * .36 * f.r[2] - penteLong * f.t[2], nl1 = Math.hypot(nx1, .91, nz1) || 1;
              n0 = [nx0 / nl0, .58 / nl0, nz0 / nl0]; n1 = [nx1 / nl1, .91 / nl1, nz1 / nl1];
              mat = 25; colPied = [.68, .76, .87]; colBordExt = [.96, .98, 1.0];
              if (cote < 0) { const tmp = colPied; colPied = colBordExt; colBordExt = tmp; }
            } else if (type === 'congere-crete') {
              if (!enneige) { premA[b] = -1; continue; }
              d0 = bord * Math.min(ext, w + largeurBord + 1.08 + sinuositePied * .78);
              d1 = bord * Math.min(ext, w + largeurBord + 3.8);
              y0 = yBord + hCongere + dBordBank; y1 = yBord + hManteau + dBordBank;
              n0 = [-penteLong * f.t[0] * .55, .975, -penteLong * f.t[2] * .55];
              n1 = [bord * .24 * f.r[0], .97, bord * .24 * f.r[2]];
              mat = 25; colPied = [.96, .98, 1.0]; colBordExt = [.89, .94, .99];
              if (cote < 0) { const tmp = colPied; colPied = colBordExt; colBordExt = tmp; }
            } else if (type === 'ligne') { d0 = bord * (w - .3); d1 = bord * w; y0 = (f.y - Math.max(-w,Math.min(w,d0)) * tanDevers); y1 = yBord; mat = 14.25; col = blanc; }
            else if (type === 'bord') {
              d0 = bord * w; d1 = bord * (w + largeurBord); y0 = yBord;
              const avec = cote < 0 ? (vib & 1) : (vib & 2);
              y1 = yBord + (avec ? hautVibreur : basBord) + dBordBank;
              if (avec) {
                mat = 14.25; col = reperes && reperes.vibreurs[f.i] ? (tranche ? rougeVirage : blancVirage) : (tranche ? rouge : blancBordure);
                // Patine organique : poussière de gomme et salissure qui montent le long des tranches,
                // jamais sur l'oracle historique.
                if (organique) { const salissure = .86 + .26 * bruit(distance / 11, 23, c.graine + 1049); col = [col[0] * salissure, col[1] * salissure * .985, col[2] * salissure * .94]; }
              } else if (surPont) { mat = MATIERES_PILOTES.beton; col = betonPont; } else if (enneige) { mat = 25; col = [.62, .68, .76]; } else { mat = 8; }
            } else if (type === 'herbe') {
              d0 = bord * (enneige ? Math.min(ext, w + largeurBord + 3.8) : w + 1.2); d1 = bord * ext;
              y0 = yBord - .015 + dBordBank + hManteau;
              y1 = (fortExt ? yBord - .015 + dBordBank + dHerbeBank : yBord - .015 + dBordBank - .02 * (ext - w - 1.2)) + hManteau;
              n0 = n1 = fortExt ? no : hautY;
              if (enneige) { mat = 25; col = [.90, .94, .99]; }
            } else {
              d0 = bord * ext; d1 = bord * (ext + 4);
              y0 = (fortExt ? yBord - .015 + dBordBank + dHerbeBank : yBord - .02 * (ext - w - 1.2)) + hManteau;
              y1 = y0 - 2.6; n0 = n1 = hautY;
              if (enneige) { mat = 25; col = [.86, .91, .97]; }
            }
            if (surPont && (type === 'herbe' || type === 'jupe')) {
              mat = MATIERES_PILOTES.beton; col = betonPont;
              if (type === 'jupe') { d1 = d0; y1 = y0 - 1.15; n0 = n1 = [bord*f.r[0],0,bord*f.r[2]]; }
            }
            // Le ruban latéral remplace l'accotement sous ses roues, sans dalle superposée.
            if (cote === coteStands && distante) {
              // Marges appariées à la même rangée de la bretelle : bordure, terre-plein,
              // voie asphaltée puis accotement extérieur se touchent sans dalle superposée.
              const finTalus = yBord - .02 * (ext - bordStand);
              if (type === 'bord') {
                d1 = cote * Math.min(w + largeurBord, procheStand);
                y1 = yBord + (y1-yBord) * Math.max(0, Math.min(1, (procheStand-w-largeurBord) / largeurBord));
              } else if (type === 'herbe') {
                d0 = cote * bordStand; y0 = yBord; y1 = finTalus;
              } else if (type === 'jupe') {
                y0 = finTalus; y1 = y0 - 2.6;
              }
            } else if (cote === coteStands && !c.stands?.detachee && bordStand > w && (type === 'bord' || type === 'herbe')) {
              d0 = cote*Math.max(cote*d0, bordStand);
              if (cote*d0 === bordStand) y0 = yBord;
              if (cote*d1 <= bordStand) { d1 = cote*bordStand; y1 = yBord; }
            }
            if (cote < 0) { const t = d0; d0 = d1; d1 = t; const u = y0; y0 = y1; y1 = u; }
          }
          if (eclairage && d1 - d0 > 1e-5 && (type === 'asphalte' || type === 'ligne' || type === 'bord' || type === 'voie-stands')) {
            const penteTransverse = (y1 - y0) / (d1 - d0);
            eclairage.normale(d0, penteTransverse, type === 'bord', normaleG);
            eclairage.normale(d1, penteTransverse, type === 'bord', normaleD);
            n0 = normaleG; n1 = normaleD;
          }
          const p0 = pointPlan(f, d0, y0), p1 = pointPlan(f, d1, y1);
          let col0 = colPied || col || (d0 === dernierBord ? derniereCouleur : teinteBord(p0[0],p0[2],part));
          let col1 = colBordExt || col;
          if (!col1) {
            col1 = teinteBord(p1[0],p1[2],part);
            dernierBord = d1; derniereCouleur = col1;
          }
          if (organique && (type === 'asphalte' || type === 'ligne')) {
            // Une réfection récente a moins de granulats mis à nu. La peinture
            // s’use différemment sur les deux rives et garde son contraste de nuit.
            const ligne = c.ligne?.[f.i];
            // Les bandes d’enrobé consécutives partagent le pigment du sommet commun, gomme comprise.
            col0 = type === 'asphalte' && bandes[b][2] > 0 ? pigmentEnrobe : pigmentRoute(col0, d0, type, ageG, ageD, raccordEnrobe, ligne);
            col1 = pigmentRoute(col1, d1, type, ageG, ageD, raccordEnrobe, ligne);
            if (type === 'asphalte') pigmentEnrobe = col1;
          }
          // Lot G : transition gravier/terre douce en rive d'enrobé (bord sans vibreur)
          if (organique && type === 'bord' && !col) {
            const gravier = [th.terre[0] * .95 + .04, th.terre[1] * .92 + .035, th.terre[2] * .88 + .025];
            if (cote > 0) col0 = melange(col0, gravier, .45); else col1 = melange(col1, gravier, .45);
          }
          const ia = sommet(nap, p0, n0, mat, col0), ib = sommet(nap, p1, n1, mat, col1);
          if (tremplin && Math.abs(f.s-c.croisement.haut) < 75) {
            // Les lèvres sont les rangées réelles qui bordent l'ouverture : les
            // arrondir comme le découpage ci-dessous évite un joint de deux mètres.
            const depart = Math.floor(c.croisement.envol/c.pas+.5), arrivee = Math.floor(c.croisement.reception/c.pas+.5);
            if (type === 'jupe') tremplin.talus.push({ exterieur: cote < 0 ? ia : ib, interieur: cote < 0 ? ib : ia, cote, r: f.r });
            if (f.i === depart || f.i === arrivee) tremplin.fronts.push({ a: ia, b: ib, sens: f.i === depart ? 1 : -1, t: f.t });
          }
          let pa = premA[b];
          if (pa >= 0 && !(c.croisement && Math.abs(f.s - c.pas/2 - c.croisement.haut) < 10)
            && !(B.cimesDecor && B.cimesDecor.couperAccotement(c, f.s - c.pas / 2, type))
            && !(B.marseilleDecor && B.marseilleDecor.couperAccotement(c, f.s - c.pas / 2, type))) {
            let pb = premB[b];
            // La rangée est partagée entre sections, mais une bordure peinte s'arrête au joint.
            // Reprendre les deux mêmes positions avec les attributs de la section suivante évite
            // que le rouge se diffuse dans le blanc ou l'herbe, quel que soit le sommet provoquant.
            if (type==='bord' && (nap.s[pa*13+9]!==mat || col && nap.s[pa*13+10]!==Math.fround(col[0]))) {
              const reprendre=v=>{
                const k = v * 13, s = nap.s;
                const p = [s[k], s[k+1], s[k+2]], n = [s[k+3], s[k+4], s[k+5]];
                return sommet(nap,p,n,mat,col || teinteBord(p[0],p[2],part));
              };
              pa=reprendre(pa); pb=reprendre(pb);
            }
            if (!segmentPont && !neige3D && (type === 'herbe' || type === 'jupe' || type === 'terre-plein-stands')) herbeTriangles.push(nap.i.length, nap.i.length + 3);
            if (type === 'intrados') nap.i.push(pa,ib,pb,pa,ia,ib);
            else nap.i.push(pa, pb, ib, pa, ib, ia);
            // Garder l'arête réellement émise, après tous les raccords du ruban.
            // L'habillage des pieds flottants sera construit quand le terrain sera connu.
            if (type === 'jupe')
              rivesSoutenement.push({ a: cote < 0 ? pa : pb, b: cote < 0 ? ia : ib, debut: f.s-c.pas, fin: f.s, cote });
            const surface = type === 'voie-stands' || type === 'asphalte' || type === 'ligne' ? 1 : type === 'bord' && (vib & (cote < 0 ? 1 : 2)) ? 2 : segmentPont ? 1 : 3;
            surfacesPhysX.push(surface, surface);
          }
          premA[b] = ia; premB[b] = ib;
        }
      }
      for (let i = debut; i <= fin; i++) emettreRangee(i);
      const fini = finir(nap);
      Object.defineProperties(fini, { herbeTriangles: { value: herbeTriangles }, surfaceType: { value: 'accotement' }, surfacesPhysX: { value: new Uint8Array(surfacesPhysX) } });
      if (tremplin && (tremplin.talus.length || tremplin.fronts.length)) Object.defineProperty(fini, 'raccordsTremplin', { value: tremplin });
      if (rivesSoutenement.length) Object.defineProperty(fini, 'rivesSoutenement', { value: rivesSoutenement, configurable: true, writable: true });
      liste.push(fini);
    }
  }

  // Partout où le pied d'une jupe de 2,6 m flotte au-dessus du terrain rendu (versant
  // continu plus bas que la chaussée, talus entaillé, remblai court), refermer le
  // dessous par de la pierre, en conservant les sommets du ruban, le relief, les
  // obstacles et toutes les surfaces PhysX. Ponts, couverts, sauts et autres branches
  // ne sont jamais habillés.
  function soutenementsLacets(c, nappes, terrain, interroger) {
    if (!terrain.solRendu || c.partition === 'ovale-des-forges') return [];
    const grille = terrain.maillageSol || terrain.grilleHabillage;
    if (!grille) return [];
    const liste = [], pierre = [.38, .36, .32];
    // Les ouvrages propres à un décor (ponts maçonnés de Marseille) portent déjà leurs faces de pierre.
    const ouvrages = [...(c.couverts || []), ...(c.ponts || []), ...(c.sauts || []),
      ...(B.marseilleDecor && B.marseilleDecor.ouvrages ? B.marseilleDecor.ouvrages(c) : [])];
    const melanger = (a,b,t) => a.map((v,k) => v+(b[k]-v)*t);
    // Une face de terrain est plane. Couper la rive à chaque ligne et diagonale
    // de sa grille raccorde exactement le pied, même au pli d'une maille.
    function decouper(a,b) {
      const u0=(a[0]-grille.x0)/grille.pas, v0=(a[2]-grille.z0)/grille.pas;
      const du=(b[0]-a[0])/grille.pas, dv=(b[2]-a[2])/grille.pas, ts=[0,1];
      for (const [origine,pente] of [[u0,du],[v0,dv]]) if (Math.abs(pente)>1e-9) {
        const fin=origine+pente;
        for(let k=Math.floor(Math.min(origine,fin))+1;k<Math.max(origine,fin);k++) ts.push((k-origine)/pente);
      }
      ts.sort((a,b)=>a-b);
      const lignes=ts.slice();
      for(let k=1;k<lignes.length;k++) {
        const t0=lignes[k-1],t1=lignes[k],t=(t0+t1)/2;
        const i=Math.floor(u0+du*t),j=Math.floor(v0+dv*t);
        let signe=grille.alterne && ((i+j)&1) ? 1 : -1;
        // Marseille coupe ses cases impaires sur l'autre diagonale : le drapeau
        // du terrain inverse l'affect de chaque case.
        if (grille.diagonalesInversees) signe=-signe;
        const pente=du+signe*dv, origine=u0+signe*v0, cible=signe===1 ? i+j+1 : i-j;
        if(Math.abs(pente)<1e-9) continue;
        const coupe=(cible-origine)/pente;
        if(coupe>t0+1e-8 && coupe<t1-1e-8) ts.push(coupe);
      }
      return ts.sort((a,b)=>a-b).filter((t,k,tableau)=>!k || t-tableau[k-1]>1e-8);
    }
    for (const source of nappes) {
      if (!source.rivesSoutenement) continue;
      const rives = source.rivesSoutenement;
      // Les rives ne servent qu'à construire la pierre : libérées tout de suite.
      delete source.rivesSoutenement;
      const nap=nappe(), plages=[], sommets=source.sommets;
      const derniersIndices = [-1, -1], derniersSols = [0, 0];
      for (const rive of rives) {
        if (ouvrages.length && ouvrages.some(o => rive.fin>o.debut-c.pas && rive.debut<o.fin+c.pas)) continue;
        const ia = 13 * rive.a, ib = 13 * rive.b, cote = rive.cote < 0 ? 0 : 1;
        const ax = sommets[ia], az = sommets[ia + 2], bx = sommets[ib], bz = sommets[ib + 2];
        // Deux segments successifs d’une même rive partagent leur sommet et donc leur sonde de terrain.
        const sondeA = derniersIndices[cote] === rive.a ? derniersSols[cote] : terrain.solRendu(ax, az);
        const sondeB = terrain.solRendu(bx, bz);
        derniersIndices[cote] = rive.b;
        derniersSols[cote] = sondeB;
        if (Number.isFinite(sondeA) && Number.isFinite(sondeB) && sommets[ia + 1] - sondeA < .30 && sommets[ib + 1] - sondeB < .30) continue;
        const dx = bx - ax, dz = bz - az, longueur = Math.hypot(dx, dz);
        if (longueur < 1e-6) continue;
        const a = [ax, sommets[ia + 1], az], b = [bx, sommets[ib + 1], bz];
        // Une autre branche ne doit jamais être traversée par un habillage.
        // La marge inclut la bordure et un pas de l'axe échantillonné.
        if ([a,melanger(a,b,.5),b].some(p=>interroger(p[0],p[2],60,true).d < c.largeur/2+3.2)) continue;
        const normale=[-rive.cote*dz/longueur,0,rive.cote*dx/longueur], ts=decouper(a,b);
        for(let k=1;k<ts.length;k++) {
          const hautA=melanger(a,b,ts[k-1]),hautB=melanger(a,b,ts[k]);
          const solA=terrain.solRendu(hautA[0],hautA[2]),solB=terrain.solRendu(hautB[0],hautB[2]);
          if(!Number.isFinite(solA) || !Number.isFinite(solB) || (hautA[1]<=solA && hautB[1]<=solB)) continue;
          const basA=[hautA[0],Math.min(hautA[1],solA-.06),hautA[2]];
          const basB=[hautB[0],Math.min(hautB[1],solB-.06),hautB[2]];
          const ids=[hautA,hautB,basB,basA].map(p=>sommet(nap,p,normale,9,pierre));
          const triangle=(a,b,c)=>rive.cote<0 ? nap.i.push(ids[a],ids[b],ids[c]) : nap.i.push(ids[a],ids[c],ids[b]);
          if(hautB[1]-basB[1]>1e-6) triangle(0,1,2);
          if(hautA[1]-basA[1]>1e-6) triangle(0,2,3);
          plages.push({ debut:rive.debut+(rive.fin-rive.debut)*ts[k-1], fin:rive.debut+(rive.fin-rive.debut)*ts[k], cote:rive.cote });
        }
      }
      if(!nap.i.length) continue;
      const fini=finir(nap);
      Object.defineProperties(fini, {
        surfaceType:{value:'soutenement'}, cellulesHerbier:{value:new Uint32Array(0)}, plagesSoutenement:{value:plages}
      });
      fini.vertexTint='smooth'; liste.push(fini);
    }
    return liste;
  }

  // Le ruban routier est ouvert au milieu du huit. Ses deux lèvres sont des
  // remblais fermés jusqu'au terrain, pas des feuilles flottantes vues de dessous.
  // On réemploie leurs sommets : profil de roulement et longueur du saut inchangés.
  function raccorderTremplin(c, nappes, sol) {
    if (!c.croisement) return;
    const fronts = [nappe(), nappe()], couleur = [.35,.34,.30];
    for (const n of nappes) {
      const raccords = n.raccordsTremplin;
      if (!raccords) continue;
      const v = n.sommets;
      for (const t of raccords.talus) {
        const a = 13*t.interieur, b = 13*t.exterieur;
        v[b+1] = Math.min(v[a+1], sol(v[b],v[b+2])-.06);
        const d = Math.hypot(v[b]-v[a],v[b+2]-v[a+2]), pente = (v[a+1]-v[b+1])/Math.max(.01,d), l = Math.hypot(pente,1);
        for (const k of [a,b]) { v[k+3] = t.cote*t.r[0]*pente/l; v[k+4] = 1/l; v[k+5] = t.cote*t.r[2]*pente/l; }
      }
      // Le culling utilise ces bornes déjà calculées avant le terrassement.
      const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
      for (let k=0;k<v.length;k+=13) for (let j=0;j<3;j++) { min[j]=Math.min(min[j],v[k+j]); max[j]=Math.max(max[j],v[k+j]); }
      n.centre=min.map((a,j)=>(a+max[j])/2); n.rayon=Math.hypot(...min.map((a,j)=>max[j]-a))/2;
      for (const f of raccords.fronts) {
        const a=13*f.a,b=13*f.b;
        const pa=[v[a],v[a+1],v[a+2]], pb=[v[b],v[b+1],v[b+2]];
        if (Math.hypot(pa[0]-pb[0],pa[2]-pb[2]) < 1e-5) continue;
        const basA=[pa[0],Math.min(pa[1],sol(pa[0],pa[2])-.08),pa[2]], basB=[pb[0],Math.min(pb[1],sol(pb[0],pb[2])-.08),pb[2]];
        const nap=fronts[f.sens>0?0:1], no=[f.sens*f.t[0],0,f.sens*f.t[2]];
        const ids=[pa,pb,basB,basA].map(p=>sommet(nap,p,no,MATIERES_PILOTES.beton,couleur));
        if (f.sens>0) nap.i.push(ids[0],ids[1],ids[2],ids[0],ids[2],ids[3]);
        else nap.i.push(ids[0],ids[2],ids[1],ids[0],ids[3],ids[2]);
      }
    }
    for (const nap of fronts) if (nap.i.length) {
      const fini=finir(nap);
      Object.defineProperty(fini,'surfaceType',{value:'tremplin'});
      nappes.push(fini);
    }
  }

  // Reprendre le pigment du vrai triangle au pied, après les saisons : un
  // versant rocheux, du sable ou de la neige ne doivent pas recevoir un ourlet
  // vert. Seules les cellules contenant une rive sont indexées ; aucune copie
  // de tout le terrain ni recherche de tous ses triangles pour chaque sommet.
  // Terrain : grille autour du circuit, raccordée à la chaussée par une pondération continue des hauteurs de l'axe.
  // Un triangle de terre conservé au bord d'une maille de 18 ou 24 m peut passer
  // au-dessus du bas de l'anneau relevé ou d'une bretelle du paddock. Borner
  // les quatre sommets des mailles couvertes par les vrais triangles roulables
  // garantit la garde sur toute leur surface, quel que soit le choix de diagonale.
  function visiterGardeTerrain(nappes, x0, z0, pas, rectangle) {
    for (const nap of nappes) {
      const sommets = nap.sommets, indices = nap.indices;
      for (let k = 0; k < indices.length; k += 3) {
        const surface = nap.surfacesPhysX[k / 3];
        if (!(surface === 1 || surface === 2)) continue;
        const a = 13 * indices[k], b = 13 * indices[k+1], c = 13 * indices[k+2];
        const ax = sommets[a], az = sommets[a+2], bx = sommets[b], bz = sommets[b+2], cx = sommets[c], cz = sommets[c+2];
        if ((bx-ax)*(cz-az) === (bz-az)*(cx-ax)) continue;
        const ay=sommets[a+1];
        const hauteur=Math.min(ay,sommets[b+1],sommets[c+1])-.35;
        const i0 = Math.floor((Math.min(ax,bx,cx)-x0)/pas), i1 = 1 + Math.floor((Math.max(ax,bx,cx)-x0)/pas);
        const j0 = Math.floor((Math.min(az,bz,cz)-z0)/pas), j1 = 1 + Math.floor((Math.max(az,bz,cz)-z0)/pas);
        rectangle(i0,i1,j0,j1,() => hauteur);
      }
    }
  }
  // Déblai/remblai : la garde par triangle fixe le dégagement exact sous chaque roue.
  function degagerTerreOvale(c,interroger,nappes, H, x0, z0, nx, nz, pas) {
    visiterGardeTerrain(nappes,x0,z0,pas,(i0,i1,j0,j1,h) => {
      for (let j=Math.max(0,j0); j<=Math.min(nz-1,j1); j++) {
        for (let i=Math.max(0,i0); i<=Math.min(nx-1,i1); i++) {
          const index=j*nx+i;
          H[index]=Math.min(H[index],h(i,j));
        }
      }
    });
  }
  function sondeBaie(maillage, sol) {
    const baies = maillage?.baies;
    if (!baies) return;
    return (x, z) => {
      const colonne = (x - maillage.x0) / maillage.pas;
      const i = Math.floor(colonne), j = 2 * i;
      if (i < 0 || i + 1 >= maillage.nx) return;
      const niveau = baies[j + 1];
      if (!Number.isFinite(niveau) || !Number.isFinite(baies[j + 3])) return;
      const rive = baies[j] + (baies[j + 2] - baies[j]) * (colonne - i);
      if (z >= rive - 35 && z <= rive + 2000 && sol(x, z) < niveau) return niveau;
    };
  }
  // La route progresse en x. Deux fenêtres qui se recouvrent retrouvent les
  // mêmes vallées et les mêmes palettes à partir des bornes absolues du tronçon.
  function colonnesSansFin(c, x0, nx, pas, organique) {
    const R = B.routeSansFin, f = c.sansFinFenetre;
    const troncons = [], amplitudes = { 'plage':18, 'plaine':38, 'petite-montagne':115, 'grande-montagne':240 };
    for (let k = Math.max(0, f.k0 - 2); k <= f.k1 + 1; k++) {
      const debut = R.etatBord(k, c.graine), fin = R.etatBord(k + 1, c.graine);
      const profil = R.pointsSegment(k, c.graine).profil;
      const theme = THEMES[profil.theme] || B.destinations?.THEMES?.[profil.theme] || THEMES.foret;
      troncons.push({ debut, fin, profil, palette: organique ? appliquerPalettePhoto(theme, profil.theme) : theme });
    }
    const colonnes = [];
    function colonne(x) {
      let index=0;
      while (index + 1 < troncons.length && x >= troncons[index].fin.x) index++;
      const a = troncons[index], u = Math.max(0, Math.min(1, (x-a.debut.x)/(a.fin.x-a.debut.x)));
      const gauche = x-a.debut.x < a.fin.x-x;
      const voisin = troncons[index + (gauche ? -1 : 1)] || a;
      const distance = gauche ? x-a.debut.x : a.fin.x-x;
      const part = .5 * (1-lisse(0, 165, distance));
      const altitude = a.debut.y + (a.fin.y-a.debut.y)*u;
      const milieuZ = a.debut.z + (a.fin.z-a.debut.z)*u;
      const relief = amplitudes[a.profil.biome]*(1-part) + amplitudes[voisin.profil.biome]*part;
      const plage = a.profil.biome === 'plage' ? 1-part : 0;
      const littoral = plage + (voisin.profil.biome === 'plage' ? part : 0);
      const mer = a.profil.biome === 'plage' ? a : voisin;
      const niveau = Math.min(mer.debut.y, mer.fin.y)-9;
      const rive = milieuZ + 180 + 68*Math.sin(x/237) + 72*bruit(x/111, 3, c.graine) + 520*(1-littoral);
      return { altitude, milieuZ, relief, littoral, niveau, rive, palette:a.palette, voisine:voisin.palette, part };
    }
    for(let i=0;i<nx;i++) colonnes.push(colonne(x0+i*pas));
    colonnes.a=colonne;
    return colonnes;
  }
  function* nappesTerrainEtapes(c, th, interroger, g, ecologie = null, organique = false, saison = null, cachePanorama = null, pont = null, chausseesOvale = null, corridor = false, cacheRelief = null, decorCinema = false, neigeVolume = false, horizonMode = null, cadence = null) {
    const estSansFin = !!c.sansFinFenetre;
    if (estSansFin) {
      // Les caractéristiques propres aux circuits fixes (mer globale, massif centré
      // sur ses bornes) ne décrivent pas une fenêtre mobile.
      th = Object.assign({}, THEMES.foret, { atmosphere: th.atmosphere });
    }
    const modeHorizon = horizonMode || (decorCinema ? 'couloir' : 'complet');
    const etendu = modeHorizon === 'etendu';
    if (B.marseilleDecor) {
      const coteMarseille = B.marseilleDecor.terrain(c, th, interroger, (decorCinema || neigeVolume || horizonMode) ? { saison, decorCinema, neigeVolume, horizon: modeHorizon } : g, ecologie, organique);
      if (coteMarseille) return coteMarseille;
    }
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < c.n; i++) { x0 = Math.min(x0, c.x[i]); x1 = Math.max(x1, c.x[i]); z0 = Math.min(z0, c.z[i]); z1 = Math.max(z1, c.z[i]); }
    const marge = decorCinema ? Math.min(th.marge, etendu ? 1020 : 740) : estSansFin ? Math.min(th.marge, 420) : th.marge, pasT = estSansFin ? (organique ? 24 : 28) : (organique ? 18 : 24);
    const naturelX0=x0-th.marge,naturelX1=x1+th.marge,naturelZ0=z0-th.marge,naturelZ1=z1+th.marge;
    x0 -= marge; z0 -= marge; x1 += marge; z1 += marge;
    if (estSansFin) {
      // Caler grille, diagonales et niveaux de détail des tuiles sur le monde.
      const tuile = 14 * pasT;
      x0 = Math.floor(x0 / tuile) * tuile; z0 = Math.floor(z0 / tuile) * tuile;
    }
    const nx = Math.ceil((x1 - x0) / pasT) + 1, nz = Math.ceil((z1 - z0) / pasT) + 1;
    const H = new Float32Array(nx * nz), D = new Float32Array(nx * nz);
    const colonnes = estSansFin ? colonnesSansFin(c, x0, nx, pasT, organique) : null;
    // Le circuit d'une fenêtre est rééchantillonné selon sa longueur. Pour les
    // hauteurs roulées, sonder les points sources absolus évite un déplacement
    // millimétrique à chaque ajout/retrait d'un tronçon.
    let axeNaturel=interroger;
    const secteurs = !estSansFin && B.saisons?.secteurs?.(c);
    const secondaire = secteurs && secteurs.plages.find(p => p.theme !== c.theme);
    const paletteB = secondaire && (organique ? appliquerPalettePhoto(THEMES[secondaire.theme] || B.destinations?.THEMES[secondaire.theme], secondaire.theme) : (THEMES[secondaire.theme] || B.destinations?.THEMES[secondaire.theme]));
    const poidsAxe = paletteB ? new Uint8Array(c.n) : null, poidsSol = paletteB ? new Uint8Array(nx*nz) : null;
    const poidsPigments = paletteB ? new Uint8Array(nx*nz) : null;
    const centres = paletteB ? [[0,0,0],[0,0,0]] : null;
    if (paletteB) {
      const bornes = secteurs.plages.filter((p,i,liste) => liste[(i+liste.length-1)%liste.length].theme !== p.theme).map(p => p.debut);
      for (let i=0; i<c.n; i++) {
        const s=i*c.pas, cote=secteurs.plages[secteurs.indices[i]].theme === secondaire.theme ? 1 : 0;
        let distance=Infinity;
        for (const borne of bornes) { const ds=Math.abs(s-borne); distance=Math.min(distance,ds,c.longueur-ds); }
        poidsAxe[i]=Math.round(255*lisse(-95,95,cote ? distance : -distance));
        centres[cote][0]+=c.x[i]; centres[cote][1]+=c.z[i]; centres[cote][2]++;
      }
      for (const centre of centres) { centre[0]/=Math.max(1,centre[2]); centre[1]/=Math.max(1,centre[2]); }
    }
    const centreX = (x0 + x1) / 2, centreZ = (z0 + z1) / 2;
    // Brume-de-Jade : sept sommets inégaux, répartis en deux massifs et un éperon isolé.
    // Ce sont des hauteurs de la grille existante, jamais des objets ajoutés ni un travail par image.
    const creerPics = (x0,x1,z0,z1) => th.karstique ? [
      [x0 + 390, z1 - 420, 155, 220, 285], [x0 + 670, z1 - 620, 130, 180, 190],
      [x0 + 920, z1 - 350, 190, 150, 240], [x1 - 370, z0 + 460, 175, 225, 255],
      [x1 - 610, z0 + 710, 125, 160, 175], [x1 - 900, z0 + 400, 155, 130, 215],
      [x1 - 450, z1 - 650, 185, 140, 160]
    ] : null;
    const pics=creerPics(x0,x1,z0,z1), picsNaturels=creerPics(naturelX0,naturelX1,naturelZ0,naturelZ1);
    const littoral = th.alizes ? B.ovaleForgesDecor.littoral(c,th.eau) : null;
    const paysageBaikal = th.baikal ? B.baikal.planifier(c, th.eau) : null;
    const merAngle = hache(g, 7, 3) * Math.PI * 2, mer = [Math.cos(merAngle), Math.sin(merAngle)];
    let merDebut = -Infinity;
    if (th.eau !== undefined) {
      merDebut = -Infinity;
      for (let i = 0; i < c.n; i++) merDebut = Math.max(merDebut, (c.x[i] - centreX) * mer[0] + (c.z[i] - centreZ) * mer[1]);
      merDebut += th.pacifique ? 70 : 90;
    }
    // Champ continu au-delà du rayon local de indexAxe (mode organique ou Route-des-Cimes) :
    // supprime le mur vertical de 300 m à d = 230 m causé par le saut brutal q.i < 0 → d = 1e4 / yT = 0.
    const champContinu = (!estSansFin && organique) || c.id === 'route-des-cimes';
    let loinX = null, loinY = null, loinZ = null, loinN = 0, yFond = 0;
    const pasLoin = Math.max(1, Math.round(18 / c.pas));
    if (champContinu) {
      loinN = Math.ceil(c.n / pasLoin);
      loinX = new Float32Array(loinN); loinY = new Float32Array(loinN); loinZ = new Float32Array(loinN);
      let yMinC = Infinity;
      for (let i = 0, k = 0; i < c.n; i += pasLoin, k++) {
        loinX[k] = c.x[i]; loinY[k] = c.y[i]; loinZ[k] = c.z[i];
        if (c.y[i] < yMinC) yMinC = c.y[i];
      }
      yFond = Number.isFinite(yMinC) ? yMinC : 0;
    }
    const hauteur = (x, z, cellule, naturel=false) => {
      const reliefOrganique=naturel || organique;
      const xTerrain0=naturel?naturelX0:x0,xTerrain1=naturel?naturelX1:x1;
      const zTerrain0=naturel?naturelZ0:z0,zTerrain1=naturel?naturelZ1:z1;
      if (colonnes) {
        const col = naturel ? colonnes.a(x) : colonnes[cellule % nx], q = (naturel ? axeNaturel : interroger)(x, z, 120);
        // Loin de l'axe seule la géographie absolue intervient. L'ancien
        // échantillonnage de toute la fenêtre déplaçait les crêtes au raccord.
        const d = Math.min(q.d, 180), proche = 1-lisse(42, 115, d);
        const reference = col.altitude + (q.y-col.altitude)*proche;
        const cote = Math.abs(z-col.milieuZ);
        const crete = 1-Math.abs(2*fbm(x/310, z/245, g+73, 3)-1);
        const colline = (fbm(x/385, z/320, g, 4)-.43)*42 + col.relief*crete*crete*lisse(45, 470, cote);
        let h = reference - .9*(1-lisse(26, 34, d)) + colline*lisse(27, 150, d);
        if (col.littoral > 0) h += (col.niveau-7-h)*lisse(col.rive-35,col.rive+55,z)*lisse(55,110,d)*lisse(0,.48,col.littoral);
        if (!naturel && neigeVolume && organique && saison?.neige) h += .5*lisse(14,28,d);
        return { h:naturel && col.littoral>0 ? Math.max(h,col.niveau+.4) : h, d:q.d };
      }
      const rayonQ = th.karstique ? 380 : 230;
      const q = interroger(x, z, rayonQ);
      let indiceAxe = q.i, d = q.i < 0 ? 1e4 : q.d, yT = q.i < 0 ? 0 : q.y;
      if ((champContinu || naturel) && (q.i < 0 || d > rayonQ - 65)) {
        let d2min = Infinity, sY = 0, sW = 0;
        for (let k = 0; k < loinN; k++) {
          const dx = loinX[k] - x, dz = loinZ[k] - z, d2 = dx * dx + dz * dz;
          if (d2 < d2min) {
            d2min = d2;
            if (poidsSol && q.i < 0) indiceAxe = k * pasLoin;
          }
          const w = 1 / (d2 + 2500);
          sY += w * loinY[k]; sW += w;
        }
        const dLoin = Math.sqrt(d2min);
        const yLoin = sW > 0 ? sY / sW : yFond;
        const tBlend = q.i < 0 ? 1 : lisse(rayonQ - 65, rayonQ - 5, d);
        d = q.i < 0 ? dLoin : (d + (dLoin - d) * tBlend);
        yT = q.i < 0 ? yLoin : (yT + (yLoin - yT) * tBlend);
        // Relâcher doucement l'altitude de référence loin du tracé vers le fond de vallée
        yT += (yFond - yT) * lisse(260, 1050, d) * .65;
      }
      let h = yT - .9 * (1 - lisse(26, 34, d));
      const nat = (fbm(x / th.echelle, z / th.echelle, g, 5) - .45) * th.relief * 2;
      // Des paliers doux de 7 m forment les terrasses ; le raccord est nul près de toute chaussée.
      const niveau = nat / 7, palier = th.karstique ? 7 * (Math.floor(niveau) + lisse(.72, 1, niveau - Math.floor(niveau))) : nat;
      h += palier * lisse(30, 260, d);
      if (!naturel && neigeVolume && organique && saison?.neige && d > 14 && (th.eau === undefined || h > th.eau + 1.5)) {
        h += (.46 + .22 * fbm(x / 19, z / 19, g + 977, 2)) * lisse(14, 28, d);
      }
      if (!naturel && decorCinema && d > 150 && (th.eau === undefined || h > th.eau + 2.5)) {
        h += (14 + 18 * fbm(x / 160, z / 160, g + 97, 2)) * lisse(150, 380, d);
      }
      if (pics) {
        let sommets = 0;
        for (const [px, pz, rx, rz, haut] of (naturel ? picsNaturels : pics)) {
          const dx = x - px, dz = z - pz, u = (dx + 18 * Math.sin(dz / 95)) / rx, v = (dz + 25 * Math.sin(dx / 140)) / rz;
          sommets += haut * Math.exp(-1.7 * Math.pow(u * u + v * v, 1.25));
        }
        const fond = Math.abs(z - centreZ + 130 - (x - centreX) * .31 - 95 * Math.sin((x - centreX) / 360));
        h += sommets * lisse(120, 360, d) - 18 * (1 - lisse(30, 125, fond)) * lisse(70, 220, d);
      }
      if (th.montagnes) {
        const crete = 1 - Math.abs(fbm(x / 900, z / 900, g + 9, 4) * 2 - 1);
        if (reliefOrganique) {
          // Lot G : crêtes alpines ciselées et contreforts rocheux (zéro effet près de la route d < 120 m)
          const r1 = Math.pow(1 - Math.abs(bruit(x / 210, z / 210, g + 43) * 2 - 1), 1.65);
          const r2 = Math.pow(1 - Math.abs(bruit(x / 88 + 3.1, z / 88 - 2.4, g + 89) * 2 - 1), 1.85);
          const r3 = 1 - Math.abs(bruit(x / 38 - 1.7, z / 38 + 4.2, g + 151) * 2 - 1);
          const eperons = (r1 * 88 + r2 * 42 + r3 * 14) * lisse(110, 380, d);
          h += (95 + 255 * crete * crete) * lisse(310, 960, d) + eperons;
        } else {
          h += (120 + 260 * crete) * lisse(380, 1050, d);
        }
      }
      if (th.volcanique) {
        // Deux caldeiras asymétriques dans la grille existante : aucune géométrie animée, aucun relief sur la piste.
        const u = Math.hypot((x - xTerrain0 - 330) / 440, (z - zTerrain1 + 300) / 360);
        const v = Math.hypot((x - xTerrain1 + 400) / 570, (z - zTerrain0 - 350) / 420);
        const cones = 270 * (Math.exp(-u * u * .8) - .64 * Math.exp(-u * u * 7))
          + 190 * (Math.exp(-v * v * .75) - .56 * Math.exp(-v * v * 6));
        h += cones * lisse(150, 420, d);
      }
      if (th.aride) {
        // Trois tables de grès décentrées et un oued sec, dans la grille déjà rendue.
        // Les formes s'effacent avant les abords de piste : aucun mur sous la chaussée.
        const table = (cx, cz, rx, rz, angle, haut) => {
          const dx = x - cx, dz = z - cz, ca = Math.cos(angle), sa = Math.sin(angle);
          const rayon = Math.hypot((dx * ca + dz * sa) / rx, (-dx * sa + dz * ca) / rz);
          return haut * (1 - lisse(.58, 1.08, rayon));
        };
        const plateaux = table(xTerrain0 + 440, zTerrain1 - 490, 560, 370, .38, 210)
          + table(xTerrain1 - 430, zTerrain0 + 520, 450, 610, -.63, 165)
          + table(xTerrain1 - 800, zTerrain1 - 360, 310, 420, .92, 112);
        const lit = Math.abs(z - centreZ - 170 - (x - centreX) * .24 - 85 * Math.sin((x - centreX) / 420));
        const ravine = 42 * (1 - lisse(28, 130, lit));
        h += plateaux * lisse(135, 350, d) - ravine * lisse(65, 180, d);
      }
      if (paysageBaikal) h = B.baikal.relief(paysageBaikal, x, z, d, h);
      else if (littoral) h = littoral.relief(x,z,h);
      else if (th.eau !== undefined) {
        const p = (x - centreX) * mer[0] + (z - centreZ) * mer[1];
        if (th.pacifique) {
          // Trois caps inégaux et des anses ouvertes : une côte haute, distincte de la plage de Port-Sable.
          // Le raccord au relief est nul à moins de 50 m de tout axe, y compris de l'autre côté d'une épingle.
          const t = -(x - centreX) * mer[1] + (z - centreZ) * mer[0];
          const cap = 190 * Math.exp(-Math.pow((t + 540) / 210, 2)) + 110 * Math.exp(-Math.pow((t - 310) / 135, 2))
            + 245 * Math.exp(-Math.pow((t - 850) / 290, 2));
          const rivage = merDebut - 85 + cap + 48 * Math.sin(t / 137 + .8) + 24 * Math.sin(t / 61);
          const crete = 38 * Math.exp(-Math.pow((p - merDebut + 270) / 230, 2)) * (.35 + .65 * fbm(t / 390, 4.7, g + 233, 3));
          h += crete * lisse(120, 340, d);
          const falaise = lisse(rivage - 42, rivage + 38, p) * lisse(50, 135, d);
          h += (th.eau - 18 - h) * falaise;
        } else h -= 34 * lisse(merDebut - 40, merDebut + 220, p) * lisse(60, 140, d);
      }
      if (B.cimesDecor) h = B.cimesDecor.relief(c, x, z, q, h);
      if (poidsSol && !naturel) {
        const da=Math.hypot(x-centres[0][0],z-centres[0][1]), db=Math.hypot(x-centres[1][0],z-centres[1][1]);
        const paysage=lisse(-280,280,da-db)*255, rive=indiceAxe>=0?poidsAxe[indiceAxe]:paysage;
        poidsPigments[cellule]=Math.round(rive+(paysage-rive)*lisse(22,195,d));
        // Le contour de l'eau et les habitats dépendent du poids historique, distinct du pigment.
        poidsSol[cellule]=indiceAxe>=0 ? poidsAxe[indiceAxe] : Math.round(255*lisse(-180,180,da-db));
      }
      if (pont) h = B.destinations.reliefPontFjord(c, pont, x, z, q, h);
      return { h, d };
    };
    function calculerRangee(j) {
      for (let i = 0; i < nx; i++) {
        const r = hauteur(x0 + i * pasT, z0 + j * pasT, j*nx+i); H[j * nx + i] = r.h; D[j * nx + i] = r.d;
      }
    }
    function* calculerGrille() {
      let limiteTemps = cadence ? performance.now() + cadence.budget : 0;
      for (let j = 0; j < nz; j++) {
        calculerRangee(j);
        if (cadence && performance.now() >= limiteTemps) {
          yield 'terrain-altitudes';
          limiteTemps = performance.now() + cadence.budget;
        }
      }
    }
    if (cacheRelief) yield* B.cacheRelief.grilleEtapes(cacheRelief,nx,nz,x0,z0,pasT,[H,D,poidsSol,poidsPigments],calculerGrille);
    else yield* calculerGrille();
    if (chausseesOvale) degagerTerreOvale(c,interroger,chausseesOvale, H, x0, z0, nx, nz, pasT);
    const lagon = secondaire?.theme === 'corail' && poidsSol
      ? B.lagon.construire(c, secteurs, interroger, { x0,z0,nx,nz,pas:pasT,H,D,poidsSol,alterne:organique }, { nappe,sommet,finir }) : null;
    const liste = [], TUILE = 14, habitat = {};
    // Les masques de plantation utilisent les seuils historiques, indépendamment du pigment affiché.
    // Les deux anciens bruits d'altitude ne sont utiles que près des seuils de roche ou de neige.
    function classeHabitat(th,h,d,ny,x,z) {
      let mat=th.volcanique && ny<.78 ? 9 : 8;
      if (th.montagnes) {
        let tache=.5, tacheFine=.5;
        if ((h>=95 && h<=164 && organique) || (h>232 && h<322)) {
          let wx=x, wz=z;
          if (organique) {
            const dx=(fbm(x/190,z/190,g+613,3)-.5)*92;
            const dz=(fbm(x/190+9.3,z/190-4.7,g+617,3)-.5)*92;
            wx=x+dx+(fbm((x+dx)/62,(z+dz)/62,g+641,2)-.5)*26;
            wz=z+dz+(fbm((x+dx)/62-5.1,(z+dz)/62+7.4,g+647,2)-.5)*26;
            if (h<=164) tacheFine=fbm(wx/56,wz/56,g+631,3)*.65+fbm(wx/23+4.1,wz/23-2.7,g+653,2)*.35;
          }
          if (h>232) tache=fbm(wx/(organique?145:140),wz/(organique?145:140),g+3,3);
        }
        if (organique) {
          if (Math.max(1-lisse(.70,.88,ny),lisse(95,148+(tacheFine-.5)*32,h))>.55) mat=9;
          if (lisse(232+44*tache,278+44*tache,h)*lisse(.52,.72,ny)>.65) mat=3;
        } else {
          if (ny<.8 || h>120) mat=9;
          if (h>250+40*tache && ny>.6) mat=3;
        }
      }
      if (th.aride) mat=ny<.82?9:8;
      if (th.karstique && (organique ? 1-lisse(.66,.84,ny)>.55 : ny<.74)) mat=9;
      if (th.pacifique && (organique ? Math.max(1-lisse(.74,.90,ny),1-lisse(th.eau+2,th.eau+8,h))>.55 : ny<.84 || h<th.eau+5)) mat=9;
      if (paysageBaikal) {
        const rive=B.baikal.riveRocheuse(paysageBaikal,x,z);
        if (organique ? Math.max(lisse(.08,.28,rive)*lisse(42,68,d),1-lisse(.72,.88,ny))>.55 : (rive>.15 && d>55) || ny<.80) mat=9;
      }
      return mat;
    }
    const couleur = (h, d, ny, x, z, th) => {
      // Champs métriques indépendants des tuiles. Le palier simple utilise les mêmes transitions
      // avec moins d'octaves. L'identifiant de sol reste disponible pour la découpe des plantes.
      const wx=x+64*(bruit(x/234,z/234,g+613)-.5), wz=z+57*(bruit(x/203+4.3,z/203,g+617)-.5);
      const domaine=fbm(wx/164,wz/164,g+3,organique?3:2);
      const detail=bruit((.83*wx+.55*wz)/77,(-.55*wx+.83*wz)/77,g+631);
      const chaud=.72*domaine+.28*detail, rugosite=.08*(detail-.5);
      let col=melange(th.herbe,th.terre,.63*lisse(.33,.85,domaine)), roche=0, neige=0, sable=0;
      if (th.aride) {
        const strate=.5+.5*Math.sin(h*.16+bruit(wx/245,wz/245,g+63)*3.2);
        col=melange(melange(th.roche,th.terre,.23+.56*strate),th.sable,lisse(.51,.94,ny+rugosite)*(.42+.46*chaud));
        roche=1-lisse(.69,.91,ny+rugosite);
      } else {
        col=melange(col,th.herbeClaire,.10+.17*detail);
        if (th.volcanique) {
          roche=1-lisse(.67,.87,ny+rugosite);
          col=melange(melange(th.terre,th.roche,.32+.43*chaud),th.herbe,.69*lisse(.36,.79,chaud)*(1-roche));
        }
        if (th.montagnes) {
          if (organique) {
            // Lot G : géologie alpine stratifiée — les arêtes raides et éperons percent le manteau neigeux
            // au lieu de former des dômes lisses uniformément blancs.
            const strate = .5 + .5 * Math.sin(h * .24 + fbm(wx / 88, wz / 88, g + 91, 3) * 7.2);
            const micro = fbm(wx / 28, wz / 28, g + 173, 3);
            const arete = 1 - Math.abs(bruit(wx / 115, wz / 115, g + 311) * 2 - 1);
            roche = Math.max(1 - lisse(.62, .91, ny + rugosite), lisse(72, 148 + (detail - .5) * 38, h));
            neige = lisse(225 + 52 * domaine, 325 + 48 * domaine, h) * lisse(.74, .91, ny + (detail - .5) * .14) * (1 - .62 * lisse(.62, .88, arete));
            const teinteRoche = th.roche.map((v, idx) => v * (.52 + .52 * strate * (.65 + .7 * micro)) * (idx === 2 ? 1.06 : 1));
            if (roche > 0) {
              col = melange(col, teinteRoche, roche);
              roche = 0; // déjà appliquée avec strates
            }
          } else {
            roche=Math.max(1-lisse(.65,.91,ny+rugosite),lisse(83,165+(detail-.5)*35,h));
            neige=lisse(220+50*domaine,295+50*domaine,h)*lisse(.47,.79,ny);
          }
        }
        if (th.karstique) {
          roche=1-lisse(.60,.88,ny+rugosite);
          col=melange(th.herbe,th.herbeClaire,.18+.56*chaud);
        }
        if (th.pacifique) {
          roche=Math.max(1-lisse(.67,.92,ny+rugosite),1-lisse(th.eau+2,th.eau+10,h));
          col=melange(th.herbe,th.herbeClaire,.25+.54*chaud);
        }
        if (paysageBaikal) {
          const rive=B.baikal.riveRocheuse(paysageBaikal,x,z);
          roche=Math.max(roche,lisse(.07,.32,rive)*lisse(40,74,d),1-lisse(.66,.91,ny+rugosite));
        }
        if (littoral) sable=lisse(-38,-8+(detail-.5)*8,littoral.distance(x,z));
        else if (th.eau!==undefined && !th.pacifique) sable=1-lisse(th.eau+.6,th.eau+5+(detail-.5)*2,h);
        if (ecologie) {
          const prairie=couleurPrairie(th,col,ecologie.echantillonner(x,z,habitat));
          col=melange(col,prairie,lisse(.57,.84,ny)*(1-roche)*(1-sable)*(organique ? 1-neige : 1));
        }
        if (organique) {
          const grainSol = .82 + .36 * fbm(wx / 26, wz / 26, g + 809, 2);
          col = col.map(v => v * grainSol);
        }
        if (roche>0) {
          const modR = organique ? (.64 + .44 * chaud) * (.82 + .32 * Math.sin(h * .25 + detail * 4)) : (.83 + .24 * chaud);
          col=melange(col,th.roche.map(v=>v*modR),roche);
        }
        if (sable>0) col=melange(col,th.sable,sable);
        if (neige>0) {
          const colNeige = organique ? [th.neige[0] * (.86 + .14 * ny), th.neige[1] * (.90 + .10 * ny), th.neige[2] * (.95 + .05 * ny)] : th.neige;
          col=melange(col,colNeige,neige);
        }
      }
      const saisonSol=saison?.neige ? lisse(.33,.69,ny)*(1-sable) : (1-roche)*(1-neige)*(1-sable)*lisse(.56,.82,ny);
      return [col,saisonSol];
    };
    // Les indices sont locaux à une tuile régulière ; zéro signale un sommet encore absent.
    const sunDir = ((saison ? B.saisons.atmosphere(saison, th.atmosphere) : th.atmosphere)?.sunDirection) || [.42, .68, .34];
    const sunNorm = Math.hypot(sunDir[0], sunDir[1], sunDir[2]) || 1;
    const sunX = sunDir[0] / sunNorm, sunY = Math.max(.18, sunDir[1] / sunNorm), sunZ = sunDir[2] / sunNorm;
    const hauteurGrille = (wx, wz) => {
      const gi = (wx - x0) / pasT, gj = (wz - z0) / pasT;
      const i0 = Math.floor(gi), j0 = Math.floor(gj);
      if (i0 < 0 || j0 < 0 || i0 + 1 >= nx || j0 + 1 >= nz) return -1e5;
      const u = gi - i0, v = gj - j0, row = j0 * nx + i0;
      return (1 - v) * ((1 - u) * H[row] + u * H[row + 1]) + v * ((1 - u) * H[row + nx] + u * H[row + nx + 1]);
    };
    const ombreRayonSoleil = organique && (decorCinema || neigeVolume || horizonMode) ? (wx, wy, wz, ny) => {
      const biais = 4.5 + 14 * (1 - ny);
      let occ = 0;
      for (let s = 0; s < 4; s++) {
        const dist = s === 0 ? 78 : s === 1 ? 160 : s === 2 ? 275 : 420;
        const dh = hauteurGrille(wx + sunX * dist, wz + sunZ * dist) - (wy + biais + sunY * dist);
        if (dh > 0) occ = Math.max(occ, Math.min(1, dh / (.30 * dist + 16)));
      }
      return occ;
    } : null;
    const rayonProcheCinema = etendu ? 410 : 290, rayonJupeCinema = etendu ? 980 : 720;
    const coteTuile = TUILE + 1, indicesTuile = new Uint16Array(coteTuile * coteTuile);
    function emettreTuile(ti, tj) {
      const finI = Math.min(nx - 1, ti + TUILE), finJ = Math.min(nz - 1, tj + TUILE);
      // Une tuile entièrement hors des abords n'alimente aucun semis. Garder son
      // relief comme horizon, sans envoyer sa géométrie dans la découpe de l'herbier.
      let horizon = corridor, jupeCinema = false;
      if (decorCinema) {
        let dansProche = false, dansJupe = false;
        for (let j = tj; !dansProche && j <= finJ; j++) for (let i = ti; i <= finI; i++) {
          const dist = D[j * nx + i];
          if (dist <= rayonProcheCinema || (lagon && lagon.contientCellule(i, j))) { dansProche = true; break; }
          if (dist <= rayonJupeCinema) dansJupe = true;
        }
        if (!dansProche && !dansJupe) return;
        if (!dansProche) { horizon = true; jupeCinema = true; }
      }
      if (!jupeCinema) for(let j=tj;horizon && j<=finJ;j++) for(let i=ti;i<=finI;i++) {
        if(D[j*nx+i]<420 || (lagon && lagon.contientCellule(i,j))) { horizon=false; break; }
      }
      const nap = nappe((finI - ti + 1) * (finJ - tj + 1)), idMat = organique ? new Map() : null, coefficientsSaison=saison ? [] : null;
      indicesTuile.fill(0);
      const prendre = (i, j) => {
        const local = (j - tj) * coteTuile + i - ti, deja = indicesTuile[local];
        if (deja) return deja - 1;
        const cle = j * nx + i;
        const x = x0 + i * pasT, z = z0 + j * pasT, h = H[cle];
        const hx = H[j * nx + Math.min(nx - 1, i + 1)] - H[j * nx + Math.max(0, i - 1)];
        const hz = H[Math.min(nz - 1, j + 1) * nx + i] - H[Math.max(0, j - 1) * nx + i];
        const no = [-hx / (2 * pasT), 1, -hz / (2 * pasT)], l = Math.hypot(no[0], no[1], no[2]); no[0] /= l; no[1] /= l; no[2] /= l;
        const colSF = colonnes && colonnes[i];
        const thLocal = colSF ? colSF.palette : (poidsSol && poidsSol[cle] >= 128 ? paletteB : th);
        const mat=classeHabitat(thLocal,h,D[cle],no[1],x,z);
        const part = colSF ? colSF.part : poidsPigments ? poidsPigments[cle] / 255 : 0;
        let [col, coefficient] = couleur(h, D[cle], no[1], x, z, colSF ? thLocal : (part === 1 ? paletteB : th));
        if (part > 0 && part < 1) {
          const [autreCol, autreCoefficient] = couleur(h, D[cle], no[1], x, z, colSF ? colSF.voisine : paletteB);
          col = melange(col, autreCol, part);
          coefficient += (autreCoefficient-coefficient)*part;
        }
        if (lagon) {
          const sable=lagon.sable(i,j);
          if (sable>0) { col=melange(col,paletteB.sable,sable); coefficient*=1-sable; }
        }
        if (ombreRayonSoleil) {
          const omb = ombreRayonSoleil(x, h, z, no[1]);
          if (omb > .01) col = [col[0] * (1 - .26 * omb), col[1] * (1 - .22 * omb), col[2] * (1 - .13 * omb)];
        }
        const k = sommet(nap, [x, h, z], no, mat, col);
        if (coefficientsSaison) coefficientsSaison[k]=Math.round(255*coefficient);
        indicesTuile[local] = k + 1; return k;
      };
      // En mode organique : un même triangle n'interpole jamais deux indices de matière (évite que
      // 23=roche ↔ 25=sol passe par 24=métal peint au milieu des triangles sur les pentes).
      const avecMat = (v, m) => {
        const off = v * 13;
        if (nap.s[off + 9] === m) return v;
        const cle = v * 32 + m;
        let k = idMat.get(cle);
        if (k === undefined) {
          k = sommet(nap, [nap.s[off], nap.s[off + 1], nap.s[off + 2]],
            [nap.s[off + 3], nap.s[off + 4], nap.s[off + 5]], m,
            [nap.s[off + 10], nap.s[off + 11], nap.s[off + 12]]);
          if (coefficientsSaison) coefficientsSaison[k]=coefficientsSaison[v];
          idMat.set(cle, k);
        }
        return k;
      };
      const emettre = (v0, v1, v2) => {
        if (!organique) { nap.i.push(v0, v1, v2); return; }
        const m0 = nap.s[v0 * 13 + 9], m1 = nap.s[v1 * 13 + 9], m2 = nap.s[v2 * 13 + 9];
        if (m0 === m1 && m1 === m2) { nap.i.push(v0, v1, v2); return; }
        const m = m0 === m1 || m0 === m2 ? m0 : m1 === m2 ? m1 : m0;
        nap.i.push(avecMat(v0, m), avecMat(v1, m), avecMat(v2, m));
      };
      // Réduire les plaques lointaines peu accidentées. Chaque bord reste découpé
      // comme son voisin fin : aucune jupe ni fissure aux changements de résolution.
      const reduites = horizon ? new Uint8Array(TUILE*TUILE) : null;
      const tolHorizon = jupeCinema ? 26 : 3;
      if(horizon) for(let j=tj;j+4<=finJ;j+=4) for(let i=ti;i+4<=finI;i+=4){
        const k=j*nx+i, y=H[k], gx=(H[k+4]-y)/4, gz=(H[k+4*nx]-y)/4;
        let plane=true;
        for(let b=0;b<=4&&plane;b++) for(let a=0;a<=4;a++){
          if(Math.abs(H[k+b*nx+a]-(y+a*gx+b*gz))>tolHorizon){plane=false;break;}
        }
        if(!plane) continue;
        const m=prendre(i+2,j+2);
        for(let a=0;a<4;a++){
          emettre(m,prendre(i+a+1,j),prendre(i+a,j));
          emettre(m,prendre(i,j+a),prendre(i,j+a+1));
          emettre(m,prendre(i+a,j+4),prendre(i+a+1,j+4));
          emettre(m,prendre(i+4,j+a+1),prendre(i+4,j+a));
          reduites.fill(1,(j-tj+a)*TUILE+i-ti,(j-tj+a)*TUILE+i-ti+4);
        }
      }
      for (let j = tj; j < finJ; j++) for (let i = ti; i < finI; i++) {
        if(reduites?.[(j-tj)*TUILE+i-ti]) continue;
        // Une case entièrement sous la chaussée ou ses accotements reste invisible : on la saute.
        if (D[j * nx + i] < 18 && D[j * nx + i + 1] < 18 && D[(j + 1) * nx + i] < 18 && D[(j + 1) * nx + i + 1] < 18) {
          if (!pont) continue;
          // Le fond du ravin reste visible sous le tablier, y compris derrière les piles.
          const dx = x0 + (i+.5)*pasT - pont.f.x, dz = z0 + (j+.5)*pasT - pont.f.z;
          if (Math.abs(dx*pont.tx+dz*pont.tz) > pont.demi+pasT || Math.abs(dz*pont.tx-dx*pont.tz) > 85) continue;
        }
        const a = prendre(i, j), b = prendre(i + 1, j), cc = prendre(i + 1, j + 1), d = prendre(i, j + 1);
        if (organique && ((i + j) & 1)) { emettre(a, d, b); emettre(b, d, cc); }
        else { emettre(a, cc, b); emettre(a, d, cc); }
      }
      if (nap.i.length) {
        const fini = finir(nap), herbeTriangles = [];
        if (!horizon) {
          const aptes = new Uint8Array(fini.sommets.length / 13);
          for (let i = 0, off = 0; i < aptes.length; i++, off += 13) {
            if (fini.sommets[off + 9] !== 8 || fini.sommets[off + 4] < .7
              || (th.eau !== undefined && fini.sommets[off + 1] < th.eau + 2.2)) continue;
            if (littoral && littoral.distance(fini.sommets[off], fini.sommets[off + 2]) > -26) continue;
            if (lagon && Number.isFinite(lagon.niveauEauA(fini.sommets[off], fini.sommets[off + 2]))) continue;
            aptes[i] = 1;
          }
          for (let k = 0; k < fini.indices.length; k += 3)
            if (aptes[fini.indices[k]] && aptes[fini.indices[k + 1]] && aptes[fini.indices[k + 2]]) herbeTriangles.push(k);
        }
        Object.defineProperties(fini, { herbeTriangles: { value: herbeTriangles }, surfaceType: { value: jupeCinema ? 'panorama' : 'terrain' } });
        if(horizon) Object.defineProperty(fini,'horizon',{value:true});
        if (coefficientsSaison) Object.defineProperty(fini,'coefficientsSaison',{value:Uint8Array.from(coefficientsSaison),configurable:true});
        liste.push(fini);
      }
    }
    let limiteTuiles = cadence ? performance.now() + cadence.budget : 0;
    for (let tj = 0; tj < nz - 1; tj += TUILE) for (let ti = 0; ti < nx - 1; ti += TUILE) {
      emettreTuile(ti, tj);
      if (cadence && performance.now() >= limiteTuiles) {
        yield 'terrain-tuiles';
        limiteTuiles = performance.now() + cadence.budget;
      }
    }
    if (lagon) liste.push(lagon.eau);
    let eau = null;
    const maillageSol = { x0, z0, nx, nz, pas:pasT, alterne:organique, H };

    if (colonnes) {
      // Une nappe horizontale par baie, au-delà du rivage. Ses deux extrémités
      // rentrent dans le relief au passage à la plaine.
      const mer = nappe(), col = [.034,.15,.215];
      maillageSol.baies = new Float64Array(nx*2);
      for (let i=0; i<nx; i++) {
        maillageSol.baies[2*i] = colonnes[i].rive;
        maillageSol.baies[2*i+1] = colonnes[i].littoral ? colonnes[i].niveau : NaN;
      }
      for (let i=0; i+1<nx; i++) {
        const a = colonnes[i], b = colonnes[i+1];
        if (!a.littoral || !b.littoral) continue;
        const quad = [];
        for (const [j,berge] of [[i,a],[i+1,b]]) {
          const x = x0+j*pasT;
          for (const z of [berge.rive-35, berge.rive+2000]) quad.push(sommet(mer, [x,berge.niveau,z], [0,1,0], 12, col));
        }
        mer.i.push(quad[0],quad[1],quad[2],quad[2],quad[1],quad[3]);
      }
      if (mer.i.length) eau = finir(mer);
    } else if (littoral) eau=littoral.eau(nappe,sommet,finir);
    else if (th.eau !== undefined) {
      const nap = nappe(4), y = th.eau;
      const col = organique
        ? (th.baikal ? [.025, .13, .21] : th.pacifique ? [.032, .125, .18] : [.028, .155, .26])
        : (th.baikal ? [.055, .23, .32] : th.pacifique ? [.075, .235, .29] : [.10, .30, .40]);
      const e = 2600, coins = paysageBaikal ? B.baikal.coinsEau(paysageBaikal)
        : [[centreX - e, centreZ - e], [centreX + e, centreZ - e], [centreX + e, centreZ + e], [centreX - e, centreZ + e]];
      const k = coins.map(([x, z]) => sommet(nap, [x, y, z], [0, 1, 0], 12, col));
      nap.i.push(k[0], k[2], k[1], k[0], k[3], k[2]);
      eau = finir(nap);
      if (paysageBaikal) Object.defineProperty(eau, 'surfaceType', { value: 'eau' });
    }
    const sol = (x, z, rendu=false) => {
      const fi = (x - x0) / pasT, fj = (z - z0) / pasT, i = Math.max(0, Math.min(nx - 2, Math.floor(fi))), j = Math.max(0, Math.min(nz - 2, Math.floor(fj)));
      const u = Math.max(0, Math.min(1, fi - i)), v = Math.max(0, Math.min(1, fj - j));
      const h00 = H[j * nx + i], h10 = H[j * nx + i + 1], h01 = H[(j + 1) * nx + i], h11 = H[(j + 1) * nx + i + 1];
      const dxPont = pont && x-pont.f.x, dzPont = pont && z-pont.f.z;
      const dansGorge = pont && Math.abs(dxPont*pont.tx+dzPont*pont.tz) <= pont.demi+pasT &&
        Math.abs(dzPont*pont.tx-dxPont*pont.tz) <= 145+pasT;
      if (rendu || estSansFin || littoral || dansGorge || lagon?.contientCellule(i,j)) {
        if (organique && ((i+j)&1)) return u+v<=1 ? h00+(h10-h00)*u+(h01-h00)*v
          : h11+(h01-h11)*(1-u)+(h10-h11)*(1-v);
        return u>=v ? h00+(h10-h00)*u+(h11-h10)*v : h00+(h11-h01)*u+(h01-h00)*v;
      }
      return h00 * (1 - u) * (1 - v) + h10 * u * (1 - v) + h01 * (1 - u) * v + h11 * u * v;
    };
    // Réutiliser la grille de hauteur pour le sol, les arbres et les lots de végétation.
    const partSecondaire = poidsPigments && ((x,z) => {
      const fi=(x-x0)/pasT, fj=(z-z0)/pasT;
      const i=Math.max(0,Math.min(nx-2,Math.floor(fi))), j=Math.max(0,Math.min(nz-2,Math.floor(fj))), k=j*nx+i;
      const u=Math.max(0,Math.min(1,fi-i)), v=Math.max(0,Math.min(1,fj-j));
      return ((poidsPigments[k]*(1-u)+poidsPigments[k+1]*u)*(1-v)+(poidsPigments[k+nx]*(1-u)+poidsPigments[k+nx+1]*u)*v)/255;
    });
    return { liste: eau ? liste.concat([eau]) : liste, sol, solRendu:(x,z) => sol(x,z,true), lagon, niveauEauA: sondeBaie(maillageSol,sol) || littoral?.niveauEauA || lagon?.niveauEauA, partSecondaire, saisonSecondaire: secondaire && saison && secondaire.profils[saison.id], maillageSol, bornes: [x0, z0, x1, z1], niveauEau: th.eau, paysageBaikal };
  }

  // Surface réellement disponible pour les plantes et la petite faune. Les polygones sont découpés
  // une fois à la préparation : aucune recherche de sol, collision ou racine par image.
  // Lot 28A : l'herbier resserré de prototypes/calcul/herbier/herbier-serre.js. Même algorithme, mêmes opérations
  // dans le même ordre que l'herbier historique (identique au bit : verifications/herbier-identite.test.mjs), mais
  // polygones dans une arène Float64Array, aucune fermeture ni tableau jeté dans les boucles, grilles à clés
  // numériques au lieu de chaînes. Le noyau de découpe a son jumeau en C (prototypes/calcul/herbier/herbier.c).
  const HERBIER = (() => {
    const EPS = 1e-7, MAILLE = 32;

    // ---------------------------------------------------------------- grille à clés numériques (ordre conservé)
    function cleCase(x, z) { return (x + 1048576) * 2097152 + (z + 1048576); }
    function grille(n, BX) {
      const g = new Map();
      for (let k = 0; k < n; k++) {
        const x0 = Math.floor(BX[4 * k] / MAILLE), x1 = Math.floor(BX[4 * k + 1] / MAILLE), z0 = Math.floor(BX[4 * k + 2] / MAILLE), z1 = Math.floor(BX[4 * k + 3] / MAILLE);
        for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const cle = cleCase(x, z), ids = g.get(cle); if (ids) ids.push(k); else g.set(cle, [k]); }
      }
      return g;
    }
    // candidats d'une boîte, dans l'ordre de l'original (x puis z, ids dans l'ordre d'insertion, sans doublon)
    function candidats(g, marques, tour, bx0, bx1, bz0, bz1, sortie, n0) {
      let n = n0;
      for (let x = Math.floor(bx0 / MAILLE); x <= Math.floor(bx1 / MAILLE); x++) for (let z = Math.floor(bz0 / MAILLE); z <= Math.floor(bz1 / MAILLE); z++) {
        const ids = g.get(cleCase(x, z)); if (!ids) continue;
        for (let q = 0; q < ids.length; q++) { const id = ids[q]; if (marques[id] !== tour) { marques[id] = tour; sortie[n++] = id; } }
      }
      return n;
    }

    // ---------------------------------------------------------------- préparation (JS, partagée par les deux noyaux)
    // Les calculs qui passent par Math.hypot, Math.sin, Math.cos et B.circuit restent ici, en JavaScript : le noyau
    // n'emploie que + − × ÷ et des comparaisons, exactes partout (IEEE 754), en JS comme en WebAssembly.
    // Lot 28C : la préparation est coupée en deux, lecture des nappes et des masques (lire), puis candidats du noyau
    // (relier) ; mêmes opérations dans le même ordre.
    function lire(c, nappes, lots, lim, enceinte, niveauEau) {
      let total = 0; for (const nap of nappes) if (!nap.horizon) total += nap.cellulesHerbier?.length ?? nap.indices.length / 3;
      const P = new Float64Array(9 * total), PL = new Float64Array(3 * total), LEN = new Float64Array(total), BX = new Float64Array(4 * total), VEG = new Uint8Array(total);
      const sources = []; // objets de sortie (plan, normale, couleur, type) des seules surfaces végétalisables
      let n = 0; const brutes = [];
      for (const nap of nappes) {
        if (nap.horizon || nap.cellulesHerbier?.length === 0) continue;
        const herbe = new Set(nap.herbeTriangles || []), S = nap.sommets, I = nap.indices;
        const locales = nap.cellulesHerbier, nombre = locales?.length ?? I.length / 3;
        for (let t = 0; t < nombre; t++) {
          const offset = locales ? locales[t] : t * 3;
          const i0 = I[offset] * 13, i1 = I[offset + 1] * 13, i2 = I[offset + 2] * 13;
          let ax = S[i0], ay = S[i0 + 1], az = S[i0 + 2], bx = S[i1], by = S[i1 + 1], bz = S[i1 + 2], dx_ = S[i2], dy_ = S[i2 + 1], dz_ = S[i2 + 2];
          // orienter : aire2 de l'original, même ordre d'opérations
          let s = 0; s = s + ax * bz - bx * az; s = s + bx * dz_ - dx_ * bz; s = s + dx_ * az - ax * dz_;
          if (s < 0) { let t = ax; ax = dx_; dx_ = t; t = ay; ay = dy_; dy_ = t; t = az; az = dz_; dz_ = t; }
          // plan
          const ux = bx - ax, uz = bz - az, vx = dx_ - ax, vz = dz_ - az, det = ux * vz - uz * vx;
          if (Math.abs(det) < .00001) continue;
          const uy = by - ay, vy = dy_ - ay, pdx = (uy * vz - vy * uz) / det, pdz = (ux * vy - vx * uy) / det;
          const len = Math.hypot(pdx, 1, pdz), h = ay - pdx * ax - pdz * az, ny = 1 / len;
          const vegetalisable = herbe.has(offset) && ny >= .62;
          const k = n++;
          P[9 * k] = ax; P[9 * k + 1] = ay; P[9 * k + 2] = az; P[9 * k + 3] = bx; P[9 * k + 4] = by; P[9 * k + 5] = bz; P[9 * k + 6] = dx_; P[9 * k + 7] = dy_; P[9 * k + 8] = dz_;
          PL[3 * k] = pdx; PL[3 * k + 1] = pdz; PL[3 * k + 2] = h; LEN[k] = len;
          BX[4 * k] = Math.min(ax, bx, dx_); BX[4 * k + 1] = Math.max(ax, bx, dx_); BX[4 * k + 2] = Math.min(az, bz, dz_); BX[4 * k + 3] = Math.max(az, bz, dz_);
          if (vegetalisable) {
            VEG[k] = 1; brutes.push(k);
            const color = [0, 0, 0];
            for (let q = 0; q < 3; q++) { let sc = 0; sc = sc + S[i0 + 10 + q] / 3; sc = sc + S[i1 + 10 + q] / 3; sc = sc + S[i2 + 10 + q] / 3; color[q] = sc; }
            sources[k] = { plan: { dx: pdx, dz: pdz, h, normal: [-pdx / len, 1 / len, -pdz / len], len }, color, type: nap.surfaceType };
          }
        }
      }
      // masques (route et empreintes), comme l'original ; orientés, en (x, z)
      const MX = [], MO = [0], MBXl = [];
      const masquer = pts => {
        let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s = s + a[0] * b[2] - b[0] * a[2]; }
        if (s < 0) pts = pts.slice().reverse();
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (const p of pts) { MX.push(p[0], p[2]); if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[2] < z0) z0 = p[2]; if (p[2] > z1) z1 = p[2]; }
        MO.push(MX.length / 2); MBXl.push(x0, x1, z0, z1);
      };
      const w = c.largeur / 2;
      // La dernière rangée d'une fenêtre ouverte ne rejoint pas le départ :
      // ce faux masque retirait des hectares de prairie à chaque extension.
      const nbBandes = c.sansFinFenetre ? c.n - 1 : c.n;
      for (let i = 0; i < nbBandes; i++) {
        const j = (i + 1) % c.n, s = c.sansFinFenetre ? c.sansFinFenetre.sOrigine + i*c.pas : B.circuit.ecart(c, 0, i * c.pas);
        const tunnel = B.circuit.dansCouvert && B.circuit.dansCouvert(c, i * c.pas, 25);
        const paddock = s > enceinte.debut - 20 && s < enceinte.fin + 20;
        const gauche = tunnel ? Math.max(lim.G[i], lim.G[j]) + 32 : w + 1.24;
        const empriseStand = c.stands ? Math.max(B.circuit.bordStands(c,i*c.pas),B.circuit.bordStands(c,j*c.pas)) : w;
        const droite = tunnel ? Math.max(lim.D[i], lim.D[j]) + 32 : Math.max(paddock ? w + 28 : w + 1.24, empriseStand+.25);
        const p = (k, d) => [c.x[k] - Math.sin(c.cap[k]) * d, 0, c.z[k] + Math.cos(c.cap[k]) * d];
        masquer([p(i, -gauche), p(i, droite), p(j, droite), p(j, -gauche)]);
        if (c.stands?.cote<0 && i*c.pas<c.stands.fin && (i+1)*c.pas>c.stands.debut) {
          const a=B.circuit.bandeStands(c,i*c.pas), b=B.circuit.bandeStands(c,(i+1)*c.pas);
          masquer([p(i,a.min-.25),p(i,a.max+.25),p(j,b.max+.25),p(j,b.min-.25)]);
        }
      }
      for (const lot of lots) for (const o of lot.objets) {
        const m = Math.floor((o.mat || 0) + .01);
        if (o.trianglesMasque) {
          for (const triangle of o.trianglesMasque) masquer(triangle);
          continue;
        }
        if (!o.masqueHerbier && !(o.collision && o.collision !== 'poutre') && m !== 9 && m !== 23 && m !== 13) continue;
        const a = -(o.r ? o.r[1] : 0), co = Math.cos(a), si = Math.sin(a);
        const hx = o.s[0] / 2 + .10, hz = o.s[2] / 2 + .10;
        const points = [];
        if (o.masqueHerbier === 'cylinder' || o.shape === 'cylinder' || o.shape === 'sphere' || o.shape === 'octa') {
          for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4; points.push([o.p[0] + Math.cos(t) * hx * 1.08, 0, o.p[2] + Math.sin(t) * hz * 1.08]); }
        } else for (const [x, z] of [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]]) points.push([o.p[0] + co * x - si * z, 0, o.p[2] + si * x + co * z]);
        masquer(points);
      }
      const nM = MO.length - 1, M = new Float64Array(MX), MOff = new Int32Array(MO), MBX = new Float64Array(MBXl);
      return { n, P, PL, LEN, BX, VEG, brutes: new Int32Array(brutes), sources, nM, M, MOff, MBX, eau: Number.isFinite(niveauEau) ? niveauEau : NaN };
    }
    // candidats de chaque surface végétalisable (format CSR), filtrés par recouvrement de boîtes ; seul le noyau s'en sert
    // La liaison se joue aussi par plages de sources (repli sans ouvrier de la Route sans fin, une plage par image) :
    // mêmes grilles, mêmes opérations dans le même ordre ; relier enchaîne les trois temps d'un trait.
    function relierDebut(D) {
      const { n, BX, brutes, nM, MBX } = D;
      const gM = grille(nM, MBX), gC = grille(n, BX);
      const marquesM = new Uint32Array(nM), marquesC = new Uint32Array(n);
      const nb = brutes.length, CMO = new Int32Array(nb + 1), CCO = new Int32Array(nb + 1);
      return { D, gM, gC, marquesM, marquesC, nb, CMO, CCO, CM: new Int32Array(1 << 16), CC: new Int32Array(1 << 16), nm: 0, nc: 0,
        tmp: new Int32Array(Math.max(nM, n)), q: 0 };
    }
    function relierPlage(L, fin) {
      const { D, gM, gC, marquesM, marquesC, CMO, CCO, tmp } = L, { BX, brutes, MBX } = D, nb = Math.min(L.nb, fin);
      let { CM, CC, nm, nc } = L, q = L.q;
      for (; q < nb; q++) {
        const k = brutes[q], bx0 = BX[4 * k], bx1 = BX[4 * k + 1], bz0 = BX[4 * k + 2], bz1 = BX[4 * k + 3];
        let t = candidats(gM, marquesM, q + 1, bx0, bx1, bz0, bz1, tmp, 0);
        if (nm + t > CM.length) { const x = new Int32Array(Math.max(CM.length * 2, nm + t)); x.set(CM); CM = x; }
        for (let u = 0; u < t; u++) { const id = tmp[u];
          if (bx0 < MBX[4 * id + 1] - EPS && bx1 > MBX[4 * id] + EPS && bz0 < MBX[4 * id + 3] - EPS && bz1 > MBX[4 * id + 2] + EPS) CM[nm++] = id; }
        CMO[q + 1] = nm;
        t = candidats(gC, marquesC, q + 1, bx0, bx1, bz0, bz1, tmp, 0);
        if (nc + t > CC.length) { const x = new Int32Array(Math.max(CC.length * 2, nc + t)); x.set(CC); CC = x; }
        for (let u = 0; u < t; u++) { const id = tmp[u]; if (id === k) continue;
          if (bx0 < BX[4 * id + 1] - EPS && bx1 > BX[4 * id] + EPS && bz0 < BX[4 * id + 3] - EPS && bz1 > BX[4 * id + 2] + EPS) CC[nc++] = id; }
        CCO[q + 1] = nc;
      }
      L.CM = CM; L.CC = CC; L.nm = nm; L.nc = nc; L.q = q;
      return q >= L.nb;
    }
    function relierFin(L) {
      const D = L.D;
      D.CM = L.CM.subarray(0, L.nm); D.CMO = L.CMO; D.CC = L.CC.subarray(0, L.nc); D.CCO = L.CCO;
      return D;
    }
    function relier(D) {
      const L = relierDebut(D);
      relierPlage(L, L.nb);
      return relierFin(L);
    }
    // Empreinte de la géométrie lue (lot 28C) : tout ce que lisent le noyau et la finition, sauf les couleurs, que la
    // saison change. Positions (P), surfaces végétalisables (brutes), masques (M, MOff) et eau déterminent PL, LEN, BX,
    // MBX et les candidats ; les types viennent des nappes. Deux voies de 32 bits, plus les deux effectifs.
    function empreinte(D) {
      let a = 0x811c9dc5 | 0, b = 0x2545f491 | 0;
      const types = new Map(), eau = new Float64Array([D.eau]);
      for (const T of [D.P, D.brutes, D.M, D.MOff, eau]) {
        const U = new Int32Array(T.buffer, T.byteOffset, T.byteLength >> 2);
        for (let i = 0; i < U.length; i++) { const v = U[i]; a = Math.imul(a ^ v, 0x01000193); b = Math.imul(b ^ v, 0x5bd1e995); b ^= b >>> 15; }
        a = Math.imul(a ^ U.length, 0x01000193); b = Math.imul(b ^ U.length, 0x5bd1e995); b ^= b >>> 13;
      }
      for (let q = 0; q < D.brutes.length; q++) {
        const type = String(D.sources[D.brutes[q]].type); let v = types.get(type);
        if (v === undefined) { v = 0x9e3779b9 | 0; for (let i = 0; i < type.length; i++) v = Math.imul(v ^ type.charCodeAt(i), 0x01000193); types.set(type, v); }
        a = Math.imul(a ^ v, 0x01000193); b = Math.imul(b ^ v, 0x5bd1e995); b ^= b >>> 15;
      }
      return (a >>> 0).toString(16) + ':' + (b >>> 0).toString(16) + ':' + D.n + ':' + D.nM;
    }

    // ---------------------------------------------------------------- noyau JavaScript (transcription directe en C : herbier.c)
    // Arène : polygones de sommets (x, y, z) consécutifs. Deux listes de morceaux (début, nombre) en alternance.
    // plage (facultative, repli sans ouvrier) : { q, fin } et les tampons de la plage d'avant. Le noyau reprend à la
    // source q, s'arrête avant fin, écrit à la suite de la même sortie et range ses tampons : des plages enchaînées
    // écrivent exactement ce qu'écrit un passage d'un trait (chaque source repart de zéro, la sortie ne fait que s'allonger).
    function noyauJS(D, plage = null) {
      let A = plage?.A || new Float64Array(1 << 20); let haut = 0;
      const assurer = m => { if (haut + m > A.length) { const x = new Float64Array(Math.max(A.length * 2, haut + m)); x.set(A); A = x; } };
      let L1 = plage?.L1 || new Int32Array(4096), L2 = plage?.L2 || new Int32Array(4096);
      let OUT = plage?.OUT || new Float64Array(1 << 18), no = plage?.no || 0;
      const DST = new Float64Array(256);
      // découpe du polygone (src, n) par d(v) = sg × (k0 + k1·x + k2·z + k3·(x − ex)·… ) : trois formes, comme l'original
      // mode 0 : eau, d = y − e − 0.08 ; mode 1 : arête, d = (bx − ax)(vz − az) − (bz − az)(vx − ax) ; mode 2 : dessus, d = dh + dx·x + dz·z − off
      function dist(mode, x, y, z, a0, a1, a2, a3) {
        if (mode === 0) return y - a0 - .08;
        if (mode === 1) return (a2 - a0) * (z - a1) - (a3 - a1) * (x - a0);
        return a0 + a1 * x + a2 * z - a3;
      }
      function couper(src, n, positif, mode, a0, a1, a2, a3) { // écrit à haut, rend le nombre de sommets
        if (n < 3) return 0;
        assurer(6 * n + 6);
        const dst = haut; let m = 0;
        const la = src + 3 * (n - 1); let ax = A[la], ay = A[la + 1], az = A[la + 2];
        let da = dist(mode, ax, ay, az, a0, a1, a2, a3) * (positif ? 1 : -1);
        for (let q = 0; q < n; q++) {
          const lb = src + 3 * q, bx = A[lb], by = A[lb + 1], bz = A[lb + 2];
          const db = dist(mode, bx, by, bz, a0, a1, a2, a3) * (positif ? 1 : -1), dA = da >= -EPS, dB = db >= -EPS;
          if (dA !== dB) { const t = da / (da - db); const o = dst + 3 * m++; A[o] = ax + (bx - ax) * t; A[o + 1] = ay + (by - ay) * t; A[o + 2] = az + (bz - az) * t; }
          if (dB) { const o = dst + 3 * m++; A[o] = bx; A[o + 1] = by; A[o + 2] = bz; }
          ax = bx; ay = by; az = bz; da = db;
        }
        haut = dst + 3 * m;
        return m;
      }
      function aire2(src, n) { let s = 0; for (let q = 0; q < n; q++) { const a = src + 3 * q, b = src + 3 * ((q + 1) % n); s = s + A[a] * A[b + 2] - A[b] * A[a + 2]; } return s; }
      function aire2M(M, o, n) { let s = 0; for (let q = 0; q < n; q++) { const a = 2 * (o + q), b = 2 * (o + (q + 1) % n); s = s + M[a] * M[b + 1] - M[b] * M[a + 1]; } return s; }
      // retirer : ajoute à la liste L (paires début, nombre) les morceaux de (src, n) hors du masque (MM, mo, mn) en (x, z)
      let nL2 = 0;
      function pousser(debut, n) { if (2 * nL2 + 2 > L2.length) { const x = new Int32Array(L2.length * 2); x.set(L2); L2 = x; } L2[2 * nL2] = debut; L2[2 * nL2 + 1] = n; nL2++; }
      function retirer(src, n, MM, mo, mn) {
        let inter = src, ni = n;
        for (let i = 0; i < mn && ni >= 3; i++) {
          const a = 2 * (mo + i), b = 2 * (mo + (i + 1) % mn);
          const nouveau = couper(inter, ni, true, 1, MM[a], MM[a + 1], MM[b], MM[b + 1]); inter = haut - 3 * nouveau; ni = nouveau;
        }
        if (ni < 3 || Math.abs(aire2(inter, ni)) < .002) { pousser(src, n); return; }
        if (Math.abs(aire2(inter, ni)) >= Math.abs(aire2(src, n)) - .002) return;
        let dedans = src, nd = n;
        for (let i = 0; i < mn && nd >= 3; i++) {
          const a = 2 * (mo + i), b = 2 * (mo + (i + 1) % mn);
          const nm = couper(dedans, nd, false, 1, MM[a], MM[a + 1], MM[b], MM[b + 1]), debutM = haut - 3 * nm;
          if (nm >= 3 && Math.abs(aire2(debutM, nm)) > .002) pousser(debutM, nm);
          const nn = couper(dedans, nd, true, 1, MM[a], MM[a + 1], MM[b], MM[b + 1]); dedans = haut - 3 * nn; nd = nn;
        }
      }
      const { P, PL, LEN, VEG, brutes, M, MOff, CM, CMO, CC, CCO, eau } = D;
      const MASQUE = new Float64Array(64); // masque issu d'une autre couche, en (x, z)
      const q0 = plage ? plage.q : 0, q1 = plage ? Math.min(plage.fin, brutes.length) : brutes.length;
      for (let q = q0; q < q1; q++) {
        const s = brutes[q]; haut = 0;
        assurer(9); for (let u = 0; u < 9; u++) A[u] = P[9 * s + u]; haut = 9;
        let nL1 = 0;
        if (eau === eau) { const m = couper(0, 3, true, 0, eau, 0, 0, 0); if (m >= 3) { L1[0] = haut - 3 * m; L1[1] = m; nL1 = 1; } }
        else { L1[0] = 0; L1[1] = 3; nL1 = 1; }
        for (let u = CMO[q]; u < CMO[q + 1] && nL1; u++) {
          const k = CM[u], mo = MOff[k], mn = MOff[k + 1] - mo;
          nL2 = 0; for (let v = 0; v < nL1; v++) retirer(L1[2 * v], L1[2 * v + 1], M, mo, mn);
          const t = L1; L1 = L2; L2 = t; nL1 = nL2;
        }
        const sdx = PL[3 * s], sdz = PL[3 * s + 1], sh = PL[3 * s + 2];
        for (let u = CCO[q]; u < CCO[q + 1] && nL1; u++) {
          const k = CC[u];
          const dh = PL[3 * k + 2] - sh, dx = PL[3 * k] - sdx, dz = PL[3 * k + 1] - sdz;
          if (VEG[k] && Math.abs(dx) + Math.abs(dz) < 1e-8 && Math.abs(dh) < .0005 && k > s) continue;
          assurer(9); const src = haut; for (let w = 0; w < 9; w++) A[src + w] = P[9 * k + w]; haut += 9;
          const mm = couper(src, 3, true, 2, dh, dx, dz, VEG[k] ? .0005 : -.0005), debut = haut - 3 * mm;
          if (mm < 3) continue;
          for (let w = 0; w < mm; w++) { MASQUE[2 * w] = A[debut + 3 * w]; MASQUE[2 * w + 1] = A[debut + 3 * w + 2]; }
          if (!(Math.abs(aire2M(MASQUE, 0, mm)) > .002)) continue;
          nL2 = 0; for (let v = 0; v < nL1; v++) retirer(L1[2 * v], L1[2 * v + 1], MASQUE, 0, mm);
          const t = L1; L1 = L2; L2 = t; nL1 = nL2;
        }
        const len = LEN[s];
        for (let v = 0; v < nL1; v++) {
          const p = L1[2 * v], n = L1[2 * v + 1];
          for (let k = 1; k < n - 1; k++) {
            const a = p, b = p + 3 * k, d = p + 3 * (k + 1);
            let s2 = 0; s2 = s2 + A[a] * A[b + 2] - A[b] * A[a + 2]; s2 = s2 + A[b] * A[d + 2] - A[d] * A[b + 2]; s2 = s2 + A[d] * A[a + 2] - A[a] * A[d + 2];
            const aire = Math.abs(s2) / 2 * len;
            if (aire < .02) continue;
            if (no + 11 > OUT.length) { const x = new Float64Array(OUT.length * 2); x.set(OUT); OUT = x; }
            OUT[no++] = s; for (const o of [a, b, d]) { OUT[no++] = A[o]; OUT[no++] = A[o + 1]; OUT[no++] = A[o + 2]; } OUT[no++] = aire;
          }
        }
      }
      if (plage) { plage.A = A; plage.L1 = L1; plage.L2 = L2; plage.OUT = OUT; plage.no = no; plage.q = q1; }
      return OUT.subarray(0, no);
    }

    // ---------------------------------------------------------------- objets de sortie, comme l'original
    function finir(D, OUT) {
      const triangles = []; let aireAccotements = 0, aireTerrain = 0, aireBrute = 0;
      for (let q = 0; q < D.brutes.length; q++) {
        const s = D.brutes[q], P = D.P;
        let a = 0; a = a + P[9 * s] * P[9 * s + 5] - P[9 * s + 3] * P[9 * s + 2]; a = a + P[9 * s + 3] * P[9 * s + 8] - P[9 * s + 6] * P[9 * s + 5]; a = a + P[9 * s + 6] * P[9 * s + 2] - P[9 * s] * P[9 * s + 8];
        aireBrute += Math.abs(a) / 2 * D.LEN[s];
      }
      for (let o = 0; o < OUT.length; o += 11) {
        const src = D.sources[OUT[o]];
        const points = [[OUT[o + 1], OUT[o + 2], OUT[o + 3]], [OUT[o + 4], OUT[o + 5], OUT[o + 6]], [OUT[o + 7], OUT[o + 8], OUT[o + 9]]], aire = OUT[o + 10];
        const boite = { x0: Math.min(points[0][0], points[1][0], points[2][0]), x1: Math.max(points[0][0], points[1][0], points[2][0]), z0: Math.min(points[0][2], points[1][2], points[2][2]), z1: Math.max(points[0][2], points[1][2], points[2][2]) };
        triangles.push({ points, normal: src.plan.normal, color: src.color, type: src.type, aire, plan: src.plan, boite });
        if (src.type === 'accotement') aireAccotements += aire; else aireTerrain += aire;
      }
      // index et requête de surface à clés numériques (l'original concatène deux chaînes par case et par requête)
      const nT = triangles.length, BXT = new Float64Array(4 * nT);
      for (let k = 0; k < nT; k++) { const b = triangles[k].boite; BXT[4 * k] = b.x0; BXT[4 * k + 1] = b.x1; BXT[4 * k + 2] = b.z0; BXT[4 * k + 3] = b.z1; }
      const g = grille(nT, BXT);
      function surface(x, z, sortie = {}) {
        let meilleur = null, hauteur = -Infinity;
        const ids = g.get(cleCase(Math.floor(x / MAILLE), Math.floor(z / MAILLE)));
        if (ids) for (let q = 0; q < ids.length; q++) {
          const t = triangles[ids[q]], a = t.points[0], b = t.points[1], c = t.points[2];
          const abx = b[0] - a[0], abz = b[2] - a[2], acx = c[0] - a[0], acz = c[2] - a[2], det = abx * acz - abz * acx;
          const u = ((x - a[0]) * acz - (z - a[2]) * acx) / det, v = (abx * (z - a[2]) - abz * (x - a[0])) / det;
          if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue;
          const y = t.plan.h + t.plan.dx * x + t.plan.dz * z;
          if (y > hauteur) { hauteur = y; meilleur = t; }
        }
        if (!meilleur) return null;
        sortie.y = hauteur; sortie.normal = meilleur.normal; sortie.color = meilleur.color; sortie.type = meilleur.type;
        // La prairie GPU peut écarter les brins autour du pied tant que toutes leurs
        // racines restent dans ce triangle déjà découpé (bitume, stands, obstacles).
        if (sortie.rayonPied !== undefined) {
          let rayon = .2;
          for (let j = 0; j < 3; j++) {
            const a = meilleur.points[j], b = meilleur.points[(j+1)%3], dx=b[0]-a[0], dz=b[2]-a[2];
            rayon = Math.min(rayon, Math.abs(dx*(z-a[2])-dz*(x-a[0])) / Math.max(.0001, Math.sqrt(dx*dx+dz*dz)));
          }
          sortie.rayonPied = rayon;
        }
        return sortie;
      }
      return { triangles, surface, aireBrute, aire: aireAccotements + aireTerrain, aireAccotements, aireTerrain, trianglesSources: D.brutes.length, masques: D.nM };
    }
    return { lire, relier, relierDebut, relierPlage, relierFin, empreinte, noyau: noyauJS, finir };
  })();
  // Comptes de l'herbier (lot 28C, lus par verifications/herbier-saisons.test.mjs) : découpes calculées, découpes reprises.
  const COMPTES_HERBIER = { decoupes: 0, reprises: 0, wasm: 0 };
  // ancien : l'herbier gardé pour la même clé, d'une autre saison. Sa découpe est reprise si la géométrie lue a la même
  // empreinte ; seules les couleurs, relues dans les nappes de cette saison, changent alors.
  // L'herbier s'ouvre d'un trait (creerHerbier) ou par étapes, sous un budget par image (repli sans ouvrier de la
  // Route sans fin, cadence = { budget } en millisecondes) : la découpe passe alors par le noyau JS, par plages de
  // sources, identique au bit au noyau WebAssembly (opérations exactes, même ordre). Même herbier dans les deux cas.
  function* creerHerbierEtapes(c, nappes, lots, lim, enceinte, niveauEau, ancien, wasm, cadence) {
    const D = HERBIER.lire(c, nappes, lots, lim, enceinte, niveauEau);
    if (cadence) yield 'herbier-lecture';
    const empreinte = HERBIER.empreinte(D);
    const reprise = !!ancien && ancien.empreinte === empreinte;
    let decoupe;
    if (reprise) {
      // La découpe ne dépend que de la géométrie : elle se relit dans les triangles de l'ancien herbier (les mêmes
      // nombres) et l'indice de leur surface source, seul gardé à part (4 octets par triangle au lieu de 88).
      // (Les longues boucles passent par des fonctions ordinaires : V8 les fait tourner moins vite dans un générateur.)
      decoupe = (() => {
        const T = ancien.triangles, S = ancien.sourcesTriangles, sortie = new Float64Array(11 * T.length);
        for (let k = 0, o = 0; k < T.length; k++) {
          const p = T[k].points; sortie[o++] = S[k];
          for (let j = 0; j < 3; j++) { sortie[o++] = p[j][0]; sortie[o++] = p[j][1]; sortie[o++] = p[j][2]; }
          sortie[o++] = T[k].aire;
        }
        return sortie;
      })();
    } else if (cadence) {
      // plages calibrées sur le budget : la taille suivante vise le budget au rythme mesuré sur la précédente
      const horloge = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
      const prochain = (pas, ms) => Math.max(256, Math.min(2 * pas, 65536, Math.round(pas * cadence.budget / Math.max(.05, ms))));
      yield 'herbier-empreinte';
      const L = HERBIER.relierDebut(D);
      yield 'herbier-grilles';
      for (let pas = 2048, fini = false; !fini;) {
        const t0 = horloge();
        fini = HERBIER.relierPlage(L, L.q + pas);
        pas = prochain(pas, horloge() - t0);
        yield 'herbier-liaison';
      }
      HERBIER.relierFin(L);
      // Le coût d'une source suit ses candidats (masques et recouvrements) : une plage se dimensionne sur leur cumul,
      // au rythme mesuré sur les plages d'avant, et le noyau y reprend ses tampons.
      const nb = D.brutes.length, CMO = D.CMO, CCO = D.CCO, cout = q => q + CMO[q] + CCO[q], plage = { q: 0, fin: 0 };
      for (let parMs = 0; plage.q < nb;) {
        const depart = cout(plage.q), cible = depart + (parMs ? cadence.budget * parMs : 512);
        let bas = plage.q + 1, haut = nb;
        while (bas < haut) { const m = (bas + haut + 1) >> 1; if (cout(m) <= cible) bas = m; else haut = m - 1; }
        plage.fin = bas;
        const t0 = horloge();
        HERBIER.noyau(D, plage);
        const ms = horloge() - t0, fait = cout(plage.q) - depart;
        if (ms > .25) parMs = parMs ? (parMs + fait / ms) / 2 : fait / ms;
        yield 'herbier-decoupe';
      }
      decoupe = plage.OUT ? plage.OUT.subarray(0, plage.no) : new Float64Array(0);
    } else {
      HERBIER.relier(D);
      decoupe = wasm && B.herbierWasm?.decouper(D);
      if (decoupe) COMPTES_HERBIER.wasm++;
      else decoupe = HERBIER.noyau(D);
    }
    COMPTES_HERBIER[reprise ? 'reprises' : 'decoupes']++;
    if (cadence) yield 'herbier-decoupe';
    const herbier = HERBIER.finir(D, decoupe), sourcesTriangles = (n => {
      const sortie = new Int32Array(n);
      for (let k = 0; k < n; k++) sortie[k] = decoupe[11 * k];
      return sortie;
    })(herbier.triangles.length);
    Object.defineProperties(herbier, { empreinte: { value: empreinte }, sourcesTriangles: { value: sourcesTriangles } });
    return herbier;
  }
  function creerHerbier(c, nappes, lots, lim, enceinte, niveauEau, ancien, wasm) {
    const etapes = creerHerbierEtapes(c, nappes, lots, lim, enceinte, niveauEau, ancien, wasm, null);
    for (;;) { const r = etapes.next(); if (r.done) return r.value; }
  }

  // ---------------------------------------------------------------- objets
  // Palier du décor. Sans palier demandé, on tient le profil historique : les contrôles d'identité du décor,
  // l'outil de comparaison avant/après et les tests Node appellent construire sans le nommer.
  function normaliserQualite(q) {
    return q === 'medium' || q === 'high' ? q : 'low';
  }
  const ESSENCE_BOTANIQUE = essence => (essence === 'pin' || essence === 'conifere') ? essence : 'feuillu';
  const couronneArbre = o => o.shape === 'foliage' || o.collision !== 'tronc' && o.shape.startsWith('arbre-');

  // Géométrie partagée par arbre : un bois, deux groupes de limbes. Les solides et le hasard
  // de placement restent identiques ; l'écorce ne prend jamais la couleur ni le vent des feuilles.
  function habiller(liste, loin, essence, qualite, h, penche, v, nu = false) {
    if (!B.botanique) return;
    const e = ESSENCE_BOTANIQUE(essence), precedent = nu && liste.find(o => o.boisArbre);
    for (let k = liste.length - 1; k >= 0; k--) if (couronneArbre(liste[k])) liste.splice(k, 1);
    for (let k = loin.length - 1; k >= 0; k--) if (couronneArbre(loin[k])) loin.splice(k, 1);
    const pied = liste.find(o => o.collision === 'tronc');
    if (!pied) return;
    pied.mat = B.botanique.matiere('ecorce', e);
    const x = pied.p[0], y = pied.p[1] - pied.s[1] * .5, z = pied.p[2];
    const variante = precedent ? Number(precedent.shape.match(/-v(\d+)/)?.[1] || 0)
      : Math.abs((Math.round(x * 9) ^ Math.imul(Math.round(z * 9), 31)) % B.botanique.VARIANTES);
    const modeles = B.botanique.modeles(e, qualite, precedent || {
      p: [x, y + h * .5, z], s: [h, h, h], r: [penche, 0, penche * .7],
    }, {nu, variante, couleur:v, ecorce:pied.color});
    liste.push(...modeles.proche); loin.push(...modeles.loin);
  }

  function arbre(liste, loin, x, y, z, essence, r, qualite) {
    const tronc = [.30, .21, .13], vert = essence === 'conifere' ? [.10, .24, .11] : essence === 'pin' ? [.20, .32, .12] : [.17, .31, .09];
    const v = varier(vert, r, .35), h = (essence === 'pin' ? 9 : essence === 'conifere' ? 11 : 7) * (.75 + r() * .55);
    const penche = (r() - .5) * .12;
    liste.push({ shape: 'cylinder', collision: 'tronc', p: [x, y + h * .42, z], s: [h * .045, h * .84, h * .045], r: [penche, 0, penche * .7], mat: 10, color: tronc, detail: 1 });
    if (B.botanique && qualite) {
      // Même suite de tirages que les anciennes couronnes. Les rochers, les
      // obstacles et le prochain arbre gardent ainsi exactement leurs poses.
      const tirages = essence === 'pin' ? 2 : essence === 'conifere' ? 3 : 5;
      for (let k=0; k<tirages; k++) r();
      habiller(liste, loin, essence, qualite, h, penche, v);
      return;
    }
    if (essence === 'pin') {
      liste.push({ shape: 'foliage', p: [x + penche * h * .4, y + h * .92, z], s: [h * .78, h * .26, h * .78], r: [0, r() * 6, 0], mat: 11, color: v });
      liste.push({ shape: 'foliage', p: [x + penche * h * .4 + 1, y + h * .82, z - .8], s: [h * .5, h * .2, h * .5], r: [0, r() * 6, 0], mat: 11, color: v.map(q => q * .9) });
      loin.push({ shape: 'foliage', p: [x, y + h * .9, z], s: [h * .8, h * .3, h * .8], mat: 11, color: v });
    } else if (essence === 'conifere') {
      for (let k = 0; k < 3; k++) liste.push({ shape: 'foliage', p: [x, y + h * (.38 + k * .22), z], s: [h * (.42 - k * .1), h * .34, h * (.42 - k * .1)], r: [0, r() * 6, 0], mat: 11, color: v.map(q => q * (1 - k * .06)) });
      loin.push({ shape: 'foliage', p: [x, y + h * .56, z], s: [h * .4, h * .8, h * .4], mat: 11, color: v });
    } else {
      const couronne = h * (.62 + r() * .2);
      liste.push({ shape: 'foliage', p: [x, y + h * .86, z], s: [couronne, couronne * .82, couronne], r: [0, r() * 6, 0], mat: 11, color: v });
      liste.push({ shape: 'foliage', p: [x + (r() - .5) * 2, y + h * .66, z + (r() - .5) * 2], s: [couronne * .7, couronne * .6, couronne * .7], r: [0, r() * 6, 0], mat: 11, color: v.map(q => q * .88) });
      loin.push({ shape: 'foliage', p: [x, y + h * .8, z], s: [couronne * 1.05, couronne * .9, couronne * 1.05], mat: 11, color: v });
    }
  }

  // ---------------------------------------------------------------- décor de saison (lots S2/S3/S4 et fanions d'été)
  // Additif et borné : jamais sans saison explicite, jamais dans les collisions, PhysX ni l'herbier.
  // Chaque pièce a son propre hasard à graine et ne consomme jamais celui du décor ; les paliers
  // bornent les comptes. Les fanions fêtent la ligne droite (été), les bonhommes et les sapins
  // illuminés ornent la neige hivernale hors du Sud.
  const FANIONS = Object.freeze([[.85, .16, .12], [.95, .78, .16], [.16, .42, .78], [.18, .62, .30], [.92, .92, .88], [.90, .45, .12]]);
  const AMPOLLES = Object.freeze([[1, .72, .30], [1, .35, .22], [.45, .75, 1], [1, .90, .45], [.55, 1, .55]]);
  const NEIGE_DECOR = [.95, .97, 1], BOIS_DECOR = [.26, .17, .09];
  // Sol posable : ni eau ni pente rude ; quatre sondes autour du point suffisent à refuser les talus.
  function solPlan(terrain, x, z) {
    const y = terrain.sol(x, z);
    if (!Number.isFinite(y)) return NaN;
    const eau = terrain.niveauEauA && Number.isFinite(terrain.niveauEauA(x, z)) ? terrain.niveauEauA(x, z) : terrain.niveauEau;
    if (Number.isFinite(eau) && y < eau + 1) return NaN;
    for (const [dx, dz] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) {
      const h = terrain.sol(x + dx, z + dz);
      if (!Number.isFinite(h) || Math.abs(h - y) > 1.1) return NaN;
    }
    return y;
  }
  function lotsSaison(c, options, terrain, interroger, w, saison, qualite, obstacles, amenagement) {
    if (typeof options.saison !== 'string' || !saison) return [];
    const id = saison.id;
    if (id !== 'ete' && !(id === 'hiver' && saison.neige)) return [];
    const r = alea((Math.imul(c.graine, 7919) + (id === 'ete' ? 4271 : 9161)) >>> 0);
    const niveau = qualite === 'low' ? 0 : qualite === 'medium' ? 1 : 2;
    const objets = [], loin = [];
    const sousToit = s => (B.circuit.dansCouvert && B.circuit.dansCouvert(c, s, 20)) || (B.circuit.dansTunnel && B.circuit.dansTunnel(c, s, 20));
    const occupe = (x, z, rayon, y0, y1) => {
      for (const o of obstacles) {
        if (o.ymax < y0 || o.ymin > y1) continue;
        const dx = x - (o.type === 'prism' ? o.p[0] : o.x), dz = z - (o.type === 'prism' ? o.p[2] : o.z);
        if (o.type === 'circle') { if (dx * dx + dz * dz < (o.r + rayon) ** 2) return true; continue; }
        if (o.type === 'prism') { if (Math.abs(dx) < o.s[0] / 2 + rayon && Math.abs(dz) < o.s[2] / 2 + rayon) return true; continue; }
        const ca = Math.cos(o.angle || 0), sa = Math.sin(o.angle || 0);
        const lx = dx * ca + dz * sa, lz = -dx * sa + dz * ca;
        if (Math.abs(lx) < o.hx + rayon && Math.abs(lz) < o.hz + rayon) return true;
      }
      return false;
    };
    if (id === 'ete') {
      // Guirlandes de fanions de fête d'été (David, 28/11) : perches, câble en caténaire et pans triangulaires,
      // le long de la ligne droite bordée de tribunes, jamais sur la chaussée ni dans les stands.
      const enceinte = amenagement && amenagement.enceinte;
      const nombre = [3, 4, 5][niveau];
      if (enceinte && enceinte.fin - enceinte.debut > 40) {
        const portee = enceinte.fin - enceinte.debut - 28;
        for (let k = 0; k < nombre; k++) {
          const s = enceinte.debut + 14 + (k + .5 + (r() - .5) * .6) * portee / nombre;
          const pref = r() < .5 ? -1 : 1;
          let pose = null;
          // La ligne droite est prise entre tribunes et buildings des stands : on cherche la première
          // bande libre, des deux côtés, de près à loin (jamais sur la chaussée ni dans les emprises).
          for (let essai = 0; essai < 14 && !pose; essai++) {
            const cote = essai % 2 ? -pref : pref, d = w + 10 + Math.floor(essai / 2) * 6 + r() * 3;
            const long = 11 + r() * 5;
            const f0 = cadre(c, Math.round((s - long / 2) / c.pas)), f1 = cadre(c, Math.round((s + long / 2) / c.pas));
            const p0 = pointPlan(f0, cote * d, 0), p1 = pointPlan(f1, cote * d, 0);
            const q0 = interroger(p0[0], p0[2], 120, true), q1 = interroger(p1[0], p1[2], 120, true);
            if (q0.i < 0 || q0.d < w + 9 || q1.i < 0 || q1.d < w + 9) continue;
            if (c.stands && B.circuit.empriseStands && B.circuit.empriseStands(c, s, cote * d, 4)) continue;
            if (sousToit(s)) continue;
            const y0 = solPlan(terrain, p0[0], p0[2]), y1 = solPlan(terrain, p1[0], p1[2]);
            if (!Number.isFinite(y0) || !Number.isFinite(y1)) continue;
            if (occupe(p0[0], p0[2], .8, y0, y0 + 5) || occupe(p1[0], p1[2], .8, y1, y1 + 5)) continue;
            let libre = true;
            for (let j = 1; j <= 4 && libre; j++) {
              const t = j / 5, px = p0[0] + (p1[0] - p0[0]) * t, pz = p0[2] + (p1[2] - p0[2]) * t;
              if (occupe(px, pz, 1.4, Math.min(y0, y1) + 2.8, Math.max(y0, y1) + 5)) libre = false;
            }
            if (!libre) continue;
            pose = { p0, p1, y0, y1 };
          }
          if (!pose) continue;
          const haut0 = pose.y0 + 4.5, haut1 = pose.y1 + 4.5, sag = .5 + r() * .3;
          const point = t => {
            const u = t / 8;
            return [pose.p0[0] + (pose.p1[0] - pose.p0[0]) * u,
              haut0 + (haut1 - haut0) * u - sag * 4 * u * (1 - u),
              pose.p0[2] + (pose.p1[2] - pose.p0[2]) * u];
          };
          // Aluminium brossé (.375) pour les mâts métalliques des fanions d'été.
          for (const [p, y] of [[pose.p0, pose.y0], [pose.p1, pose.y1]])
            objets.push({ shape: 'cylinder', p: [p[0], y + 2.25, p[2]], s: [.1, 4.5, .1], mat: .375, color: [.55, .56, .57] });
          for (let j = 0; j < 8; j++) {
            const a = point(j), b = point(j + 1);
            const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
            objets.push({ shape: 'cylinder', p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
              s: [.022, l + .01, .022], r: [Math.acos(Math.max(-1, Math.min(1, dy / l))), Math.atan2(dx, dz), 0], mat: 0, color: [.32, .33, .35] });
          }
          for (let j = 1; j < 8; j++) {
            const a = point(j - 1), b = point(j + 1), m = point(j);
            const ax = [b[0] - a[0], 0, b[2] - a[2]], la = Math.hypot(...ax) || 1;
            ax[0] /= la; ax[2] /= la;
            objets.push({ shape: 'wedge', p: [m[0], m[1] - .16, m[2]], s: [.34, .32, .02],
              r: angles(ax, [0, -1, 0], [ax[2], 0, -ax[0]]), mat: 16, color: FANIONS[Math.floor(r() * FANIONS.length) % FANIONS.length] });
          }
        }
      }
    }
    if (id === 'hiver') {
      // Décor enneigé enrichi : bonhommes de neige et sapins de Noël à guirlandes qui brillent la nuit.
      const place = (lointain, etendue, rayon) => {
        for (let essai = 0; essai < 48; essai++) {
          const s = r() * c.longueur, cote = r() < .5 ? -1 : 1;
          const d = cote * (lointain + r() * etendue);
          const f = cadre(c, Math.round(s / c.pas)), p = pointPlan(f, d, 0);
          const q = interroger(p[0], p[2], 120, true);
          if (q.i < 0 || q.d < lointain + .5) continue;
          if (c.stands && B.circuit.empriseStands && B.circuit.empriseStands(c, s, d, 5)) continue;
          if (sousToit(s)) continue;
          const y = solPlan(terrain, p[0], p[2]);
          if (!Number.isFinite(y)) continue;
          if (occupe(p[0], p[2], rayon, y, y + 2.6)) continue;
          return { x: p[0], y, z: p[2], fx: c.x[q.i] - p[0], fz: c.z[q.i] - p[2] };
        }
        return null;
      };
      for (let k = 0; k < [3, 5, 7][niveau]; k++) {
        const m = place(7, 34, 1.1);
        if (!m) continue;
        const l = Math.hypot(m.fx, m.fz) || 1, fx = m.fx / l, fz = m.fz / l, { x, y, z } = m;
        const ob = [], lo = [];
        ob.push({ shape: 'sphere', p: [x, y + .40, z], s: [.92, .86, .92], mat: 3, color: NEIGE_DECOR });
        ob.push({ shape: 'sphere', p: [x, y + .98, z], s: [.62, .60, .62], mat: 3, color: NEIGE_DECOR });
        ob.push({ shape: 'sphere', p: [x, y + 1.42, z], s: [.42, .42, .42], mat: 3, color: NEIGE_DECOR });
        ob.push({ shape: 'cylinder', p: [x + fx * .22, y + 1.44, z + fz * .22], s: [.05, .20, .05],
          r: [Math.PI / 2, Math.atan2(fx, fz), 0], mat: 16, color: [1, .42, .05] });
        for (const sg of [-1, 1]) {
          const lx = fz * sg, lz = -fx * sg;
          const a = [x + lx * .24, y + 1.02, z + lz * .24], b = [x + lx * .66 + fx * .12, y + 1.5, z + lz * .66 + fz * .12];
          const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], lg = Math.hypot(dx, dy, dz);
          ob.push({ shape: 'cylinder', p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], s: [.035, lg, .035],
            r: [Math.acos(Math.max(-1, Math.min(1, dy / lg))), Math.atan2(dx, dz), 0], mat: PLANCHES, color: BOIS_DECOR });
        }
        ob.push({ shape: 'cylinder', p: [x, y + 1.20, z], s: [.40, .09, .40], mat: 16, color: [.70, .10, .08] });
        ob.push({ shape: 'cylinder', p: [x, y + 1.60, z], s: [.44, .035, .44], mat: 7, color: [.08, .08, .09] });
        ob.push({ shape: 'cylinder', p: [x, y + 1.70, z], s: [.28, .20, .28], mat: 7, color: [.08, .08, .09] });
        for (const [by, bx] of [[.92, .26], [1.10, .24]])
          ob.push({ shape: 'sphere', p: [x + fx * bx, y + by, z + fz * bx], s: [.07, .07, .07], mat: 7, color: [.09, .09, .10] });
        lo.push(ob[0], ob[2]);
        objets.push(...ob); loin.push(...lo);
      }
      for (let k = 0; k < [3, 4, 6][niveau]; k++) {
        const m = place(9, 40, 1.4);
        if (!m) continue;
        const { x, y, z } = m, h = 2.8 + r() * 1.8;
        const ob = [], lo = [];
        ob.push({ shape: 'cylinder', p: [x, y + h * .16, z], s: [h * .055, h * .32, h * .055], mat: PLANCHES, color: [.30, .21, .13] });
        const vert = [.10, .24, .11].map(v => v * (.88 + r() * .24));
        for (const [diam, haut, hauteur] of [[.50, .36, .36], [.38, .32, .58], [.26, .30, .78]])
          ob.push({ shape: 'foliage', p: [x, y + h * hauteur, z], s: [h * diam, h * haut, h * diam], r: [0, r() * 6, 0], mat: 11, color: vert });
        lo.push({ shape: 'foliage', p: [x, y + h * .52, z], s: [h * .46, h * .72, h * .46], mat: 11, color: vert });
        for (const [hauteur, diam] of [[.44, .44], [.66, .32]]) {
          const ry = y + h * hauteur, rayon = h * diam * .49;
          ob.push({ shape: 'ring', p: [x, ry, z], s: [h * diam, .05, h * diam], mat: 11, color: [.05, .13, .04] });
          for (let j = 0; j < 6; j++) {
            const a = j * Math.PI / 3 + r() * .5;
            ob.push({ shape: 'octa', p: [x + Math.cos(a) * rayon, ry + .04, z + Math.sin(a) * rayon], s: [.09, .09, .09],
              mat: 5, emissive: 1.5, color: AMPOLLES[(j + k) % AMPOLLES.length] });
          }
        }
        ob.push({ shape: 'octa', p: [x, y + h * .97, z], s: [.14, .20, .14], mat: 5, emissive: 2.2, color: [1, .85, .35] });
        lo.push(ob[ob.length - 1]);
        objets.push(...ob); loin.push(...lo);
      }
    }
    if (!objets.length) return [];
    const centre = [0, 0, 0];
    for (const o of objets) for (let k = 0; k < 3; k++) centre[k] += o.p[k] / objets.length;
    let rayon = 0;
    for (const o of objets) rayon = Math.max(rayon, Math.hypot(o.p[0] - centre[0], o.p[1] - centre[1], o.p[2] - centre[2]) + Math.hypot(...o.s) / 2 + .3);
    return [{ objets, loin, centre, rayon, portee: Infinity, bascule: 520, lodReferenceFov: 60, lodReferenceHeight: 1080, saisonDecor: true, saison: id }];
  }

  // Une marche de 64 m est longue dans le sens de la piste, et mesure seulement
  // 1,15 m dans l'autre. Comparer l'empreinte orientée de la tribune entière
  // aux tronçons réels de la voie de service, y compris si un autre virage la longe.
  function bandesStandsTribunes(c) {
    const S=c.stands;
    if (!S) return [];
    const coupures = new Set([S.debut,S.fin]);
    for (let s=Math.ceil(S.debut/c.pas)*c.pas;s<S.fin;s+=c.pas) coupures.add(s);
    for (const s of [S.mur0,S.mur1,S.garage0-18,S.garage0-4,S.garage0,S.garage1,S.garage1+4,S.garage1+18])
      if (s>S.debut && s<S.fin) coupures.add(s);
    const stations = [...coupures].sort((a,b)=>a-b).map(s=>({ s, f:cadreOuvrage(c,s/c.pas) }));
    const point=(f,d)=>[f.x+f.r[0]*d,f.z+f.r[2]*d];
    const bandes=[];
    for (let i=1;i<stations.length;i++) {
      const a=stations[i-1], b=stations[i], milieu=(a.s+b.s)/2;
      const garage=milieu>=S.garage0-4 && milieu<=S.garage1+4;
      const cote=S.cote<0?-1:1;
      const voie=s=>B.circuit.bandeStands(c,s);
      const proche=s=>cote<0 ? voie(s).max+.2 : c.largeur/2-.2;
      const bord=s=>garage ? S.dBox+cote*11 : cote*B.circuit.bordStands(c,s,cote);
      bandes.push([point(a.f,proche(a.s)),point(b.f,proche(b.s)),point(b.f,bord(b.s)),point(a.f,bord(a.s))]);
    }
    return bandes;
  }
  function tribuneDisponible(c,t,bandes) {
    const demiL=t.longueur/2+1, demiP=t.marches*t.profondeur/2+1.2;
    if (c.ouvert && (t.s<demiL || t.s+demiL>c.longueur)) return false;
    const co=Math.cos(t.a), si=Math.sin(t.a), d=t.recul+t.cote*t.marches*t.profondeur/2;
    const cx=t.x-si*d, cz=t.z+co*d;
    for (const bande of bandes) {
      const p=bande.map(([x,z])=>[(x-cx)*co+(z-cz)*si,-(x-cx)*si+(z-cz)*co]);
      if (p.every(v=>v[0]>demiL) || p.every(v=>v[0]<-demiL) ||
          p.every(v=>v[1]>demiP) || p.every(v=>v[1]<-demiP)) continue;
      let separe=false;
      for (let i=0;i<4;i++) {
        const a=p[i], b=p[(i+1)%4], nx=b[1]-a[1], nz=a[0]-b[0];
        const limite=demiL*Math.abs(nx)+demiP*Math.abs(nz);
        if (p.every(v=>v[0]*nx+v[1]*nz>limite) || p.every(v=>v[0]*nx+v[1]*nz < -limite)) { separe=true; break; }
      }
      if (!separe) return false;
    }
    return true;
  }
  function decrireTribune(f,w,s) {
    return { s, x:f.x, z:f.z, y:hauteurRoute(f,-w,w)-.2, a:f.a, cote:-1, recul:-(w+9),
      longueur:64, marches:8, profondeur:1.15, haut:.5 };
  }
  function planGradins(c) {
    if (c.partition==='ovale-des-forges' && B.ovaleForgesDecor) return B.ovaleForgesDecor.planGradins(c);
    const droite=c.ligneDroite || { debut:-200, fin:200 };
    const avant=Math.max(-300,B.circuit.ecart(c,0,droite.debut)+40), apres=Math.min(260,B.circuit.ecart(c,0,droite.fin)-60);
    const enceinte = { debut:c.ouvert ? Math.max(0,avant-10) : avant-10, fin:c.ouvert ? Math.min(c.longueur,apres+50) : apres+50 };
    const candidats=[], gradins={ tribunes:[], stands:[], enceinte };
    if (c.id!=='marseille') {
      const bandes=bandesStandsTribunes(c);
      const premier=avant+30;
      const premierSurRoute=premier+Math.max(0,Math.ceil(-premier/72))*72;
      const decalage=c.ouvert ? Math.max(0,33-premierSurRoute) : 0;
      for (let position=premier;position<apres-30;position+=72) {
        // Sur une étape, plusieurs abscisses négatives seraient toutes rabattues sur le point zéro.
        // Garder les 72 m d'intervalle et placer le premier toit entièrement sur la ligne droite.
        const s=position>=0 ? position+decalage : position;
        const f=cadreOuvrage(c,s/c.pas), t=decrireTribune(f,c.largeur/2,s);
        const profondeur=t.marches*t.profondeur+2.4;
        const disponible=tribuneDisponible(c,t,bandes);
        candidats.push({ f, t, disponible });
        if (disponible) gradins.tribunes.push(t);
      }
      for (let s=avant+40;s<apres-20;s+=60) {
        if (c.stands && s+46>=c.stands.debut-4 && s-46<=c.stands.fin+4) continue;
        gradins.stands.push({ s, cote:1, longueur:60 });
      }
    }
    return { candidats, gradins };
  }
  function tribune(liste, loin, f, site, r, avecPublic, organique, matPublic) {
    // Gradins face à la piste, côté gauche (cote −1) ou droit (+1), alignés sur la ligne droite.
    const { recul, cote, longueur, marches, profondeur, haut, y:y0 } = site, rot = capRot(f.a);
    const vers = (d, h, l = 0) => [f.x + f.r[0] * d + f.t[0] * l, y0 + h, f.z + f.r[2] * d + f.t[2] * l];
    for (let m = 0; m < marches; m++) {
      const d = recul + cote * (m * profondeur + profondeur / 2);
      const socle=site.socle || 0;
      const marche = { shape: 'box', collision: 'gradin', p: vers(d, ((m + 1) * haut-socle) / 2), s: [longueur, (m + 1) * haut+socle, profondeur], r: rot, mat: 22.375, color: [.62, .62, .6] };
      liste.push(marche);
      if (site.toitAlizes) { loin.push(marche); continue; }
      // spectateurs : une rangée de silhouettes colorées par marche, avec des trous. Avec le public (public.js), ce
      // sont de vrais corps dessinés à part : les mêmes nombres sont tirés, pour que la suite du décor ne change pas,
      // mais les boîtes ne sont pas posées.
      for (let k = -longueur / 2 + .6; k < longueur / 2 - .4; k += .62) {
        if (r() < .22) continue;
        const silhouette = { shape: 'box', p: vers(d + cote * .1, (m + 1) * haut + .34, k), s: [.42, .68, .36], r: rot, mat: matPublic, color: pubFanee(PUBLICITES[Math.floor(r() * PUBLICITES.length)], organique).map(v => v * (.6 + r() * .4)) };
        if (!avecPublic) liste.push(silhouette);
      }
      // au loin, la marche et sa foule en un bloc ; avec le public, la marche seule (les silhouettes restent des corps)
      loin.push(avecPublic ? marche
        : { shape: 'box', p: vers(d, (m + 1) * haut / 2 + .3, 0), s: [longueur, (m + 1) * haut + .6, profondeur], r: rot, mat: 18, color: [.42, .36, .34] });
    }
    const fond = recul + cote * (marches * profondeur + .3);
    const hToit=site.toitAlizes ? marches*haut+2.55 : 7.4;
    const hDossier=site.toitAlizes ? marches*haut+.38 : 7.2;
    const dossier={ shape: 'box', collision: 'gradin', p: vers(fond, hDossier/2), s: [longueur, hDossier, .4], r: rot, mat: 21.875, color: [.52, .30, .22] };
    if (site.couvertAlizes===false) { liste.push(dossier); loin.push(dossier); return; }
    const toit={ shape: 'box', collision: 'toit', p: vers(recul + cote * marches * profondeur * .5, hToit), s: [longueur + 2, .3, marches * profondeur + 2.4], r: rot, mat: 24.125, color: site.toitAlizes || [.80, .82, .84] };
    liste.push(dossier,toit); loin.push(dossier,toit);
    for (let k = -longueur / 2; k <= longueur / 2; k += 12) {
      const pilier={ shape: 'cylinder', collision: 'pilier', p: vers(recul - cote * .3, hToit/2, k), s: [.22, hToit, .22], mat: GALVANISE, color: [.7, .72, .74] };
      liste.push(pilier);
      if (k===-longueur/2 || k+12>longueur/2) loin.push(pilier);
    }
    // bandeau coloré sous le toit
    const teinte = pubFanee(PUBLICITES[Math.floor(r() * 4)], organique);
    liste.push({ shape: 'box', p: vers(recul - cote * .9, hToit-.5, 0), s: [longueur + 2, .9, .12], r: rot, mat: 16, color: teinte });
  }

  function batimentStands(liste, loin, f, w, cote, longueur, matieres) {
    const rot = capRot(f.a), y0 = hauteurRoute(f, cote * w, w) - .2, recul = cote * (w + 13);
    const vers = (d, h, l = 0) => [f.x + f.r[0] * d + f.t[0] * l, y0 + h, f.z + f.r[2] * d + f.t[2] * l];
    liste.push({ shape: 'box', collision: 'batiment', p: vers(recul + cote * 6, 4), s: [longueur, 8, 12], r: rot, mat: 13.2, color: [.86, .84, .78] });
    loin.push({ shape: 'box', p: vers(recul + cote * 6, 4), s: [longueur, 8, 12], r: rot, mat: 13.2, color: [.86, .84, .78] });
    liste.push({ shape: 'box', collision: 'toit', p: vers(recul + cote * 6, 8.25), s: [longueur + 1, .5, 13], r: rot, mat: matieres ? matieres.metalPeint : 0, color: [.30, .32, .34] });
    for (let k = -longueur / 2 + 3; k < longueur / 2 - 2; k += 6) liste.push({ shape: 'box', p: vers(recul - cote * .02, 1.6, k), s: [4.4, 3.2, .12], r: rot, mat: 7, color: [.08, .09, .1] });
    // muret des stands
    // Béton banché (22.375) pour le muret de séparation des stands.
    liste.push({ shape: 'box', collision: 'muret', p: vers(cote * (w + 6.2), .55), s: [longueur + 30, 1.1, .5], r: rot, mat: 22.375, color: [.82, .82, .8] });
    liste.push({ shape: 'box', collision: 'muret', p: vers(cote * (w + 6.2), 1.2), s: [longueur + 30, .2, .54], r: rot, mat: 16, color: [.86, .12, .08] });
  }

  // ---------------------------------------------------------------- lots d'arbres (Moyenne et Fine)
  // Un lot historique tient 150 m de piste et tous les arbres à moins de 330 m : sa sphère atteint 280 m de rayon à
  // Val-Brûlé et 320 m à Haut-Col, et la version détaillée y vaut pour tous ses arbres jusqu'à 520 m au-delà de sa
  // surface, à 800 m de l'œil et plus. Les
  // arbres prennent donc des cases de 60 m (une case plus petite bascule plus juste mais ajoute des appels de
  // dessin), et chaque case bascule sur la taille projetée de ses arbres, mesurée pour un champ vertical de 60° sur
  // 1 080 pixels (le moteur l'adapte au champ et à la hauteur réels, rétroviseurs compris) : à BASCULE_ARBRES mètres
  // de sa sphère, un feuillu moyen (7 m) fait au plus 82 pixels de haut et le plus grand pin (11,7 m) 137. Aucun
  // arbre ne bascule plus grand que PIXELS_BASCULE : une case dont un arbre dépasse 12,8 m (grands conifères,
  // géants de Cap-Séquoia jusqu'à 47 m) recule sa bascule d'autant, jusqu'à près de 300 m. À cette taille la forme
  // lointaine garde pied, couronne et amas de la proche ; seuls les rameaux s'allègent. Aucune portée : rien ne se
  // coupe à distance, la version lointaine reste dessinée jusqu'au plan lointain.
  // Arbres isolés : une case de 60 m sur deux ne porte qu'un ou deux arbres, et un lot coûte un appel de dessin par
  // forme et par passe quel que soit son nombre d'arbres. Une case de moins de ARBRES_EPARS arbres rejoint donc la
  // case éparse de CASE_EPARSE mètres (quatre cases) qui la contient : peu d'arbres, qui basculent plus tôt du côté
  // proche de la sphère et plus tard de l'autre, jamais plus près.
  const CASE_ARBRES = 60, BASCULE_ARBRES = 80, PIXELS_BASCULE = 150, ARBRES_EPARS = 3, CASE_EPARSE = 2 * CASE_ARBRES;
  const reculGeant = hauteur => hauteur * 1080 / (2 * Math.tan(Math.PI / 6) * PIXELS_BASCULE);
  const basculeCase = (hauteur, base = BASCULE_ARBRES) => Math.max(base, reculGeant(hauteur));
  // FERRO consulte une même sphère pour ses frustums, ses ombres et ses deux LOD.
  // Les formes libres peuvent être excentrées ; consulter une fois leurs sommets
  // locaux (les trois premières entrées de chaque triangle, avant les normales).
  function mesureLotsMobilier() {
    const unite = [.5,.5,.5], formes = new Map(), rayons = [];
    const libres = globalThis.FRender?.shared?.shapes;
    function demiForme(nom) {
      let demi = formes.get(nom);
      if (demi) return demi;
      const triangles = libres?.get(nom) || B.lieux?.FORMES?.[nom];
      demi = unite;
      if (triangles?.length) {
        demi = [0,0,0];
        for (const t of triangles) for (let i=0; i<3; i++)
          for (let k=0; k<3; k++) demi[k]=Math.max(demi[k],Math.abs(t[i][k]));
      }
      formes.set(nom,demi);
      return demi;
    }
    return function borner(lot) {
      const proche = lot.objets, loin = lot.loin, n = proche.length + (loin === proche ? 0 : loin.length);
      let x0=Infinity, y0=Infinity, z0=Infinity, x1=-Infinity, y1=-Infinity, z1=-Infinity;
      for (let i=0; i<n; i++) {
        const o = i < proche.length ? proche[i] : loin[i-proche.length];
        const p = o.p, s = o.s || [1,1,1], h = demiForme(o.shape);
        const cisaillement = o.groundCover ? Math.abs(o.groundShear || 0) : 0;
        const sx=Math.abs(s[0])*h[0]+cisaillement*h[2], sy=s[1]*h[1], sz=s[2]*h[2];
        // Bornes du vent de FERRO en couleur et en ombre. BITUME crée ses
        // deux moteurs avec sea:false : les surfaces d'eau restent à leur cote.
        const vent = o.windResponsive ? 2.3*Math.min(2,Math.abs(s[1])) :
          o.mat>10.5 && o.mat<11.5 ? .14*(h[1]+.5) : o.mat>26.5 && o.mat<27.5 ? .80 : 0;
        const r = Math.sqrt(sx*sx+sy*sy+sz*sz)+vent;
        rayons[i]=r;
        x0=Math.min(x0,p[0]-r); x1=Math.max(x1,p[0]+r);
        y0=Math.min(y0,p[1]-r); y1=Math.max(y1,p[1]+r);
        z0=Math.min(z0,p[2]-r); z1=Math.max(z1,p[2]+r);
      }
      const x=(x0+x1)/2, y=(y0+y1)/2, z=(z0+z1)/2;
      let rayon=0;
      for (let i=0; i<n; i++) {
        const p = (i < proche.length ? proche[i] : loin[i-proche.length]).p;
        const dx=p[0]-x, dy=p[1]-y, dz=p[2]-z;
        rayon=Math.max(rayon,Math.sqrt(dx*dx+dy*dy+dz*dz)+rayons[i]);
      }
      lot.centre=[x,y,z];
      // L'envoi des poses/échelles passe des doubles JS aux flottants du GPU.
      lot.rayon=rayon*1.00001+.003+.000002*(1+Math.abs(x)+Math.abs(y)+Math.abs(z));
      return lot;
    };
  }
  function sansObjetsArbres(objets, arbres) {
    let i=0;
    while (i<objets.length && !arbres.has(objets[i])) i++;
    if (i===objets.length) return objets;
    const gardes=objets.slice(0,i);
    for (i++; i<objets.length; i++) if (!arbres.has(objets[i])) gardes.push(objets[i]);
    return gardes;
  }
  function etendreRayon(rayon, p, s, mx, my, mz) {
    const dx = p[0]-mx, dy = p[1]-my, dz = p[2]-mz, sx = s[0], sy = s[1], sz = s[2];
    // La somme des demi-axes majore la seconde norme. Garder les hypot d'origine aux limites d'arrondi.
    const interieur = rayon - .5*(Math.abs(sx)+Math.abs(sy)+Math.abs(sz)) - 1e-12*Math.max(1,rayon);
    if (interieur > 0 && dx*dx+dy*dy+dz*dz < interieur*interieur) return rayon;
    return Math.max(rayon, Math.hypot(dx,dy,dz) + Math.hypot(sx,sy,sz)/2);
  }
  function lotsImage(lots, cases, objetsArbres, borner) {
    const sortie = [];
    for (const l of lots) {
      const objets = sansObjetsArbres(l.objets,objetsArbres), loin = sansObjetsArbres(l.loin,objetsArbres);
      if (objets===l.objets && loin===l.loin) sortie.push(l);
      else if (objets.length || (borner && loin.length)) {
        // La forêt a désormais ses propres cases. Sa distance initiale au rail
        // ne doit plus grossir la sphère du mobilier restant, jusque dans les glaces.
        const mobilier = Object.assign({}, l, { objets, loin });
        sortie.push(borner ? borner(mobilier) : mobilier);
      }
    }
    // Cases denses telles quelles, cases éparses regroupées, dans l'ordre où leur premier arbre est apparu.
    const groupes = [], eparses = new Map();
    for (const [cle, c] of cases) {
      let troncs=0;
      for (const o of c.objets) if ((o.collision==='tronc' || o.hauteurArbre>0) && ++troncs>=ARBRES_EPARS) break;
      if (troncs>=ARBRES_EPARS) { groupes.push(c); continue; }
      const [i, j] = cle.split(',').map(Number), grande = Math.floor(i / 2) + ',' + Math.floor(j / 2);
      let e = eparses.get(grande);
      if (!e) { eparses.set(grande, e = { objets: [], loin: [] }); groupes.push(e); }
      e.objets.push(...c.objets); e.loin.push(...c.loin);
    }
    for (const c of groupes) {
      // Centre de la boîte des positions (et non leur moyenne) : la sphère la plus juste décide de la bascule.
      let xmin=Infinity, ymin=Infinity, zmin=Infinity, xmax=-Infinity, ymax=-Infinity, zmax=-Infinity, hauteur=0;
      for (const o of c.objets) {
        const p=o.p;
        xmin=Math.min(xmin,p[0]); ymin=Math.min(ymin,p[1]); zmin=Math.min(zmin,p[2]);
        xmax=Math.max(xmax,p[0]); ymax=Math.max(ymax,p[1]); zmax=Math.max(zmax,p[2]);
        // Le tronc porte 84 % de la hauteur de son arbre, géants compris.
        if (o.collision==='tronc') hauteur=Math.max(hauteur,o.s[1]/.84);
        else if (o.hauteurArbre>hauteur) hauteur=o.hauteurArbre;
      }
      const mx=(xmin+xmax)/2, my=(ymin+ymax)/2, mz=(zmin+zmax)/2;
      let rayon=0;
      for (let modele=0; modele<2; modele++) for (const o of (modele ? c.loin : c.objets))
        rayon = etendreRayon(rayon,o.p,o.s,mx,my,mz);
      sortie.push({ objets: c.objets, loin: c.loin, centre: [mx, my, mz], rayon, portee: Infinity, bascule: basculeCase(hauteur),
        lodReferenceFov: 60, lodReferenceHeight: 1080, arbres: true, lodBlend: true, hauteurArbres: hauteur,
        // FERRO 0.3.71 : chaque arbre de la case est mesuré seul. La bascule de case part du bord de sa sphère ; celle d'un
        // arbre part de lui-même, d'où le recul d'une demi-case.
        observe: { seuils: [basculeCase(hauteur) + CASE_ARBRES / 2] } });
    }
    return sortie;
  }
  // Distance de bascule des lots d'arbres (mètres à 60° et 1 080 pixels, BASCULE_ARBRES par défaut), à poser sur
  // decor.lots ou sur la copie du moteur des rétroviseurs ; le moteur relit lot.bascule à chaque image. La case d'un
  // géant garde son recul (PIXELS_BASCULE). Rend le nombre de lots réglés.
  function basculeArbres(lots, metres) {
    if (!Array.isArray(lots) || !Number.isFinite(metres) || metres <= 0) return 0;
    let n = 0;
    for (const l of lots) if (l && l.arbres === true) {
      l.bascule = basculeCase(l.hauteurArbres || 0, metres); n++;
    }
    return n;
  }
  // Lots pour un second moteur (rétroviseurs) : copies sans tampons, comme celles que jeu.js donne à la glace. Avec
  // { arbresLointains: true }, chaque lot d'arbres ne garde que sa version lointaine, à toute distance.
  function lotsSecondMoteur(decor, options = {}) {
    const lots=[];
    for(const l of decor?.lots || []) {
      if(options.glaces && l.vegetation)continue;
      if(options.glaces && l.foret && B.forets?.lotMiroir) {
        lots.push(B.forets.lotMiroir(l));continue;
      }
      const copie={...l,tampon:null,tamponLoin:null,paquet:null,paquetLoin:null};
      if(options.arbresLointains && (l.arbres || l.foret) && (l.loin?.length || l.detailLointain)) {
        copie.objets=l.loin;
        if(l.preparerLoin)copie.preparerDetail=()=>({objets:l.preparerLoin(),loin:[]});
        // Un seul tampon par contexte suffit à toute distance dans la petite image du miroir.
        if(options.glaces){copie.loin=[];copie.detailLointain=false;delete copie.preparerLoin;}
      }
      lots.push(copie);
    }
    return lots;
  }

  // Repères de conduite : plan visuel indépendant des anciens maxima qui placent les murs de pneus.
  // Ni tirage aléatoire ni écriture dans le circuit ; seules les couleurs des vibreurs/lisses changent.
  const distanceRepere = (c, a, b) => ((b - a) % c.longueur + c.longueur) % c.longueur;
  function zoneSansRepere(c, s, marge = 12) {
    const ld = c.ligneDroite || { debut: -200, fin: 200 }, x = B.circuit.ecart(c, 0, s);
    const avant = Math.max(-300, B.circuit.ecart(c, 0, ld.debut) + 40) - 10;
    const apres = Math.min(260, B.circuit.ecart(c, 0, ld.fin) - 60) + 50;
    if (x >= avant - marge && x <= apres + marge) return true;
    for (const t of (c.couverts || (c.tunnel ? [c.tunnel] : []))) {
      if (distanceRepere(c, t.debut - marge, s) <= distanceRepere(c, t.debut, t.fin) + 2 * marge) return true;
    }
    for (const p of (c.ponts || [])) {
      if (distanceRepere(c, p.debut - 20, s) <= distanceRepere(c, p.debut, p.fin) + 40) return true;
    }
    return false;
  }
  const plansReperes = new WeakMap();
  function preparerReperes(c) {
    const connu = plansReperes.get(c);
    if (connu) return connu;
    const virages = B.virages.planifier(c).filter(v => v.difficulte >= 2);
    const vibreurs = new Uint8Array(c.n), glissieres = new Int8Array(c.n);
    const priorite = new Float64Array(c.n).fill(Infinity);
    const periode = c.ouvert ? c.n - 1 : c.n;
    // Un virage n'affecte que son approche (120 m), sa courbe et sa sortie (24 m).
    // Visiter ces fenêtres évite de comparer chaque point des 32 km de Larche à tous les virages.
    for (const v of virages) {
      const debut = Math.floor((v.debut - 120) / c.pas) - 1;
      const fin = Math.ceil((v.debut + v.longueur + 24) / c.pas) + 1;
      for (let j = debut; j <= fin; j++) {
        const i = ((j % periode) + periode) % periode, s = i * c.pas;
        const courbe = distanceRepere(c, v.debut, s) <= v.longueur;
        const avant = distanceRepere(c, s, v.debut), apres = distanceRepere(c, v.fin, s);
        const d = courbe ? -1 : avant <= 120 ? avant : apres <= 24 ? apres + 120 : Infinity;
        if (d >= priorite[i]) continue;
        priorite[i] = d;
        glissieres[i] = -v.sens;
        vibreurs[i] = courbe ? v.difficulte : 0;
      }
    }
    // Une spéciale conserve deux échantillons distincts aux extrémités, avec leurs
    // propres exclusions de grille, de pont et de tunnel.
    if (c.ouvert) { vibreurs[periode] = vibreurs[0]; glissieres[periode] = glissieres[0]; }
    for (let i = 0; i < c.n; i++) {
      if (glissieres[i] && zoneSansRepere(c, i * c.pas)) { vibreurs[i] = 0; glissieres[i] = 0; }
    }
    const plan = { virages, vibreurs, glissieres };
    plansReperes.set(c, plan);
    return plan;
  }

  const CHIFFRES_REPERES = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
  const SEGMENTS_REPERES = {
    a: [0, .58, .52, .12], b: [.26, .29, .12, .48], c: [.26, -.29, .12, .48], d: [0, -.58, .52, .12],
    e: [-.26, -.29, .12, .48], f: [-.26, .29, .12, .48], g: [0, 0, .52, .12]
  };
  function poserReperes(c, plan, lim, interroger, ajouter) {
    const w = c.largeur / 2;
    function panneau(v, s, metres) {
      const f = cadre(c, Math.round(s / c.pas)), ext = -v.sens, largeur = 3.2, L = (ext < 0 ? lim.G : lim.D)[f.i];
      if (zoneSansRepere(c, f.s)) return;
      // Dans un enchaînement, les chevrons du virage en cours restent le seul ordre de direction.
      if (metres && plan.virages.some(q => q !== v && distanceRepere(c, q.debut, f.s) <= q.longueur)) return;
      const d = ext * (L + largeur / 2 + 1.4), y = hauteurRoute(f, ext * w, w) - .02 * (Math.abs(d) - w - 1.2);
      const p = pointPlan(f, d, y), rot = capRot(f.a);
      // Toute l'emprise reste derrière les limites, y compris quand un autre bras de piste revient à proximité.
      for (const lateral of [-largeur / 2, 0, largeur / 2]) {
        const x = p[0] + f.r[0] * lateral, z = p[2] + f.r[2] * lateral, q = interroger(x, z, 80);
        if (q.i < 0) return;
        const fq = cadre(c, q.i), dq = (x - fq.x) * fq.r[0] + (z - fq.z) * fq.r[2];
        if (Math.abs(dq) < (dq < 0 ? lim.G : lim.D)[q.i] + .6) return;
      }
      const repere = { type: metres ? 'freinage' : 'chevrons', virage: v.id, s: f.s, sens: v.sens, metres: metres || 0 };
      const objets = [], blanc = [.98, .99, .96], face = (lateral, hauteur, avant = .1) =>
        [p[0] + f.r[0] * lateral - f.t[0] * avant, y + hauteur, p[2] + f.r[2] * lateral - f.t[2] * avant];
      const boite = (partie, position, taille, couleur, rotation = rot) => objets.push({
        shape: 'box', p: position, s: taille, r: rotation, mat: 16, color: couleur, repereVirage: repere, symboleVirage: partie
      });
      for (const cote of [-1, 1]) boite('poteau', face(cote * 1.05, 1.3, 0), [.1, 2.6, .1], [.38, .42, .45]);
      boite('panneau', face(0, 2.7, 0), [.14, 1.9, largeur], blanc);
      if (metres) {
        boite('bande', face(0, 3.48), [.03, .12, 2.96], [.82, .025, .02]);
        const chiffres = String(metres);
        for (let i = 0; i < chiffres.length; i++) for (const segment of CHIFFRES_REPERES[Number(chiffres[i])]) {
          const [dx, dy, sx, sy] = SEGMENTS_REPERES[segment];
          boite('chiffre', face((i - (chiffres.length - 1) / 2) * .84 + dx, 2.68 + dy), [.03, sy, sx], [.025, .035, .045]);
        }
      } else {
        boite('fond', face(0, 2.7), [.03, 1.55, 2.96], [.025, .10, .25]);
        for (const centre of [-.7, .7]) for (const cote of [-1, 1]) {
          const a = face(centre - v.sens * .45, 2.7 + cote * .5, .14), b = face(centre + v.sens * .45, 2.7, .14);
          const axe = b.map((x, i) => x - a[i]), rotation = angles(...base(axe, f.t.map(x => -x)));
          boite('chevron', a.map((x, i) => (x + b[i]) / 2), [Math.hypot(...axe), .035, .19], blanc, rotation);
        }
      }
      for (const o of objets) if (o.symboleVirage === 'poteau' || o.symboleVirage === 'panneau') marquerSolide(o, 'repere-virage');
      // La distance et la qualité ne retirent jamais les chiffres ou les flèches.
      ajouter(objets, objets.slice(), p[0], p[2]);
    }
    for (const v of plan.virages) {
      for (const metres of (v.difficulte === 3 ? [200, 150, 100, 50] : [150, 100, 50])) panneau(v, v.debut - metres, metres);
      // Les bandeaux de course prennent en charge la direction sur toute la courbe.
      if (B.signalisationCourse) continue;
      const nombre = Math.max(2, Math.min(5, Math.ceil(v.longueur / 38))), marge = Math.min(14, v.longueur * .15);
      for (let j = 0; j < nombre; j++) panneau(v, v.debut + marge + (v.longueur - 2 * marge) * j / (nombre - 1), 0);
    }
  }

  // Annonce des sauts voulus (circuit.poserSauts, David 28/11) : de chaque côté de la piste, à 150 m puis à 60 m de la
  // crête, un panneau jaune de danger portant une bosse noire en chevron et la ligne de la route. Même emprise et mêmes
  // contrôles que les repères de freinage : rien ne déborde des limites, même quand un autre bras de piste passe près.
  function poserSignauxSauts(c, lim, interroger, ajouter) {
    const w = c.largeur / 2, largeur = 2.6, jaune = [.97, .74, .04], noir = [.03, .03, .035], gris = [.38, .42, .45];
    for (const saut of c.sauts || []) for (const avant of [150, 60]) for (const cote of [-1, 1]) {
      const f = cadre(c, Math.round((saut.sommet - avant) / c.pas)), L = (cote < 0 ? lim.G : lim.D)[f.i];
      if (zoneSansRepere(c, f.s)) continue;
      const d = cote * (L + largeur / 2 + 1.4), y = hauteurRoute(f, cote * w, w) - .02 * (Math.abs(d) - w - 1.2);
      const p = pointPlan(f, d, y), rot = capRot(f.a);
      let libre = true;
      for (const lateral of [-largeur / 2, 0, largeur / 2]) {
        const x = p[0] + f.r[0] * lateral, z = p[2] + f.r[2] * lateral, q = interroger(x, z, 80);
        if (q.i < 0) { libre = false; break; }
        const fq = cadre(c, q.i), dq = (x - fq.x) * fq.r[0] + (z - fq.z) * fq.r[2];
        if (Math.abs(dq) < (dq < 0 ? lim.G : lim.D)[q.i] + .6) { libre = false; break; }
      }
      if (!libre) continue;
      const repere = { type: 'saut', s: f.s, sommet: saut.sommet, metres: avant, cote }, objets = [];
      const face = (lateral, hauteur, devant = .1) => [p[0] + f.r[0] * lateral - f.t[0] * devant, y + hauteur, p[2] + f.r[2] * lateral - f.t[2] * devant];
      const boite = (partie, position, taille, couleur, rotation = rot) => objets.push({
        shape: 'box', p: position, s: taille, r: rotation, mat: 16, color: couleur, repereSaut: repere, symboleSaut: partie
      });
      for (const pied of [-1, 1]) boite('poteau', face(pied * .85, 1.3, 0), [.1, 2.6, .1], gris);
      boite('panneau', face(0, 2.75, 0), [.14, 1.7, largeur], jaune);
      // la bosse : deux barres inclinées qui se rejoignent en haut, et la ligne de la route dessous
      for (const sens of [-1, 1]) {
        const a = face(sens * .78, 2.42, .14), b = face(0, 3.18, .14);
        const axe = b.map((x, i) => x - a[i]), rotation = angles(...base(axe, f.t.map(x => -x)));
        boite('bosse', a.map((x, i) => (x + b[i]) / 2), [Math.hypot(...axe), .035, .2], noir, rotation);
      }
      boite('route', face(0, 2.12, .14), [.03, .12, 2.0], noir);
      for (const o of objets) if (o.symboleSaut === 'poteau' || o.symboleSaut === 'panneau') marquerSolide(o, 'repere-saut');
      ajouter(objets, objets.slice(), p[0], p[2]);
    }
  }

  // Les secteurs ne contiennent que des indices. La géométrie du premier plan,
  // des deux joueurs et des plans éloignés de la démo peut arriver dans tout ordre.
  function creerFluxDecor(lots) {
    const taille = 320, portee = 800, seuil = 64;
    const colonnes = new Map(), grands = [], candidats = [], dernieresVues = [];
    const distances = new Float64Array(lots.length), visites = new Uint32Array(lots.length);
    let passage = 0, curseur = 0;
    for (let i = 0; i < lots.length; i++) {
      if (lots[i].foret) continue; // Le BVH de chaque vue ouvre la forêt dans son propre champ.
      const {centre, rayon} = lots[i];
      if (!centre || !Number.isFinite(rayon) || rayon > taille * 2) { grands.push(i); continue; }
      const x0 = Math.floor((centre[0] - rayon) / taille), x1 = Math.floor((centre[0] + rayon) / taille);
      const z0 = Math.floor((centre[2] - rayon) / taille), z1 = Math.floor((centre[2] + rayon) / taille);
      for (let x = x0; x <= x1; x++) {
        let colonne = colonnes.get(x);
        if (!colonne) colonnes.set(x, colonne = new Map());
        for (let z = z0; z <= z1; z++) {
          let caseFlux = colonne.get(z);
          if (!caseFlux) colonne.set(z, caseFlux = { indices: [], passage: 0 });
          caseFlux.indices.push(i);
        }
      }
    }
    function retenir(i, vues) {
      if (visites[i] === passage) return;
      visites[i] = passage;
      const lot = lots[i], p = lot.centre;
      if (!p) return;
      const limite = Math.min(portee, (lot.portee || Infinity) + seuil * 2,
        lot.detailProcheSeul ? lot.bascule + seuil * 2 : Infinity);
      // L'œil, sa cible et le pilote partagent souvent la même case. Retenir la sphère
      // la plus proche dans l'union des vues, y compris si J2 filme un autre village.
      const rayon = lot.rayon, cote = limite + rayon;
      let minimum2 = Infinity, mx = 0, my = 0, mz = 0;
      for (let k = 0; k < vues.length; k++) {
        const v = vues[k], dx = p[0]-v[0], dy = p[1]-v[1], dz = p[2]-v[2];
        if (Math.abs(dx) > cote || Math.abs(dy) > cote || Math.abs(dz) > cote) continue;
        const d2 = dx*dx + dy*dy + dz*dz;
        if (d2 < minimum2) { minimum2 = d2; mx = dx; my = dy; mz = dz; }
      }
      if (minimum2 === Infinity) return;
      const d = Math.max(0, Math.hypot(mx,my,mz) - rayon);
      if (d > limite) return;
      distances[i] = d; candidats.push(i);
    }
    function recadrer(vues) {
      if (++passage > 0xffffffff) {
        passage = 1; visites.fill(0);
        for (const colonne of colonnes.values()) for (const cellule of colonne.values()) cellule.passage = 0;
      }
      curseur = 0; candidats.length = 0;
      for (let v = 0; v < vues.length; v++) {
        const p = vues[v], ancre = dernieresVues[v] || (dernieresVues[v] = [0,0,0]);
        ancre[0] = p[0]; ancre[1] = p[1]; ancre[2] = p[2];
        const z0 = Math.floor((p[2]-portee)/taille), z1 = Math.floor((p[2]+portee)/taille);
        for (let x = Math.floor((p[0]-portee)/taille); x <= Math.floor((p[0]+portee)/taille); x++) {
          const colonne = colonnes.get(x);
          if (!colonne) continue;
          for (let z = z0; z <= z1; z++) {
            const cellule = colonne.get(z);
            if (!cellule || cellule.passage === passage) continue;
            cellule.passage = passage;
            for (const i of cellule.indices) retenir(i,vues);
          }
        }
      }
      for (const i of grands) retenir(i,vues);
      dernieresVues.length = vues.length;
      candidats.sort((a,b) => distances[a]-distances[b] || a-b);
    }
    return {
      reinitialiser() { dernieresVues.length = candidats.length = curseur = 0; },
      approcher(vues, dt, preparer) {
        let bouge = vues.length !== dernieresVues.length;
        for (let i = 0; !bouge && i < vues.length; i++) {
          const p = vues[i], q = dernieresVues[i];
          bouge = (p[0]-q[0])**2 + (p[1]-q[1])**2 + (p[2]-q[2])**2 >= seuil**2;
        }
        if (bouge) recadrer(vues);
        if (curseur >= candidats.length) return;
        // Plafond souple entre deux lots : un lot visible manquant est toujours servi
        // au dessin, y compris après un changement instantané de caméra.
        const fin = performance.now() + (dt > 1/55 ? .32 : 1.15);
        let charges = 0;
        do {
          const i = candidats[curseur++];
          const lot = lots[i], loinSeul = distances[i] > (lot.bascule || 240) + seuil * 2;
          if (preparer ? preparer(i, loinSeul) : lot.preparerDetail?.()) charges++;
        } while (curseur < candidats.length && charges < 3 && performance.now() < fin);
      }
    };
  }

  // Les indices locaux des plantations sont ceux de leur tronçon d'origine. Une
  // extension ou la libération de l'arrière ne décale ni leurs tirages ni leurs budgets.
  function paysagesSansFin(c, organique, saison) {
    if (!c.sansFinFenetre || !c.tronconsThemes?.length) return null;
    return c.tronconsThemes.map((troncon, j) => {
      const k = c.sansFinFenetre.k0 + j, debut = Math.round(troncon.debut / c.pas), fin = Math.round(troncon.fin / c.pas);
      const theme = troncon.theme, graine = (c.graine ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0;
      const local = { theme, graine, n: fin - debut + 1, pas: c.pas, longueur: troncon.fin - troncon.debut, ouvert: true, largeur: c.largeur };
      for (const champ of ['x','y','z','cap','courbure','devers','limiteG','limiteD']) local[champ] = c[champ].subarray(debut, fin + 1);
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < local.n; i++) {
        x0 = Math.min(x0, local.x[i]); x1 = Math.max(x1, local.x[i]);
        z0 = Math.min(z0, local.z[i]); z1 = Math.max(z1, local.z[i]);
      }
      if (c.stands && c.stands.fin >= troncon.debut && c.stands.debut <= troncon.fin) {
        local.stands = { ...c.stands };
        for (const champ of ['debut','fin','garage0','garage1','sBox','mur0','mur1']) local.stands[champ] -= troncon.debut;
      }
      local.sauts = (c.sauts || []).filter(s => s.sommet >= troncon.debut && s.sommet < troncon.fin)
        .map(s => ({ debut: s.debut - troncon.debut, fin: s.fin - troncon.debut }));
      const base = THEMES[theme] || B.destinations?.THEMES?.[theme] || THEMES.foret;
      const th = organique ? appliquerPalettePhoto(base, theme) : base;
      return { c: local, th, g: graine, r: alea(graine), debut, bornes: [x0-300,z0-300,x1+300,z1+300],
        ecologie: B.ecologie?.creer(c.graine, theme), saison: saison && B.saisons.profil(saison.id, theme) };
    });
  }

  const HERBIERS = new WeakMap();
  function secteursDesLieux(c) {
    const paysages = c.sansFinFenetre ? c.tronconsThemes : B.saisons?.secteurs?.(c)?.plages;
    const portionsLieux = paysages?.map(p => ({ theme: p.theme, debut: p.debut, fin: p.fin }));
    if (!c.ouvert && portionsLieux?.length > 1 && portionsLieux[0].theme === portionsLieux.at(-1).theme) {
      // La première boucle peut traverser la ligne de départ.
      portionsLieux[0].debut = portionsLieux.pop().debut - c.longueur;
    }
    if (!portionsLieux) return null;
    const secteurs = [];
    for (const p of portionsLieux) {
      const premier = Math.ceil(p.debut / c.pas), n = Math.ceil(p.fin / c.pas) - premier;
      if (n <= 0) continue;
      const modulo = (v, periode) => ((v % periode) + periode) % periode;
      const origine = c.tronconsThemes.find(t => t.theme === p.theme);
      const secteur = { theme: p.theme, graine: origine?.graine ?? c.graine, n,
        indice: (fraction, delta) => modulo(premier + modulo(Math.floor(fraction * n) + delta, n), c.n),
        position: (fraction, delta) => modulo(p.debut + modulo(fraction * (p.fin-p.debut) + delta, p.fin-p.debut), c.longueur) };
      secteurs.push(secteur);
    }
    return secteurs;
  }

  // Le décor se bâtit en étapes : le jeu et l'ouvrier de la Route sans fin les enchaînent d'un trait (construire),
  // le repli sans ouvrier en joue une par image (construireEtapes). Même décor au bit près.
  function construire(c, options = {}) {
    const etapes = construireEtapes(c, options);
    for (;;) { const r = etapes.next(); if (r.done) return r.value; }
  }
  // cadence (facultative) : { budget } en millisecondes ; le repli sans ouvrier de la Route sans fin la passe pour que
  // l'herbier et la prairie se bâtissent aussi par tranches sous ce budget. Sans elle, mêmes étapes, aucune tranche.
  function* construireEtapes(c, options = {}, cadence = null) {
    const ovale=c.partition==='ovale-des-forges' && B.ovaleForgesDecor;
    if (c.stands && c.stands.dBox === undefined) B.circuit.preparerStands(c);
    const baseTheme = THEMES[c.theme] || (B.destinations && B.destinations.THEMES && B.destinations.THEMES[c.theme]) || THEMES.foret;
    const qualite = normaliserQualite(options.qualite);
    // Le réglage de végétation choisit les maillages indépendamment du palier
    // de construction qui fixe le placement et les cylindres de collision.
    const palierArbres = ['low','medium','high','ultra'].includes(options.vegetationQualite)
      ? options.vegetationQualite : options.qualite;
    const qualiteArbres = palierArbres === 'ultra' ? 'high' : normaliserQualite(palierArbres);
    const organique = options.organique === true && !!B.lieux;
    const thBrut = organique ? appliquerPalettePhoto(baseTheme, c.theme) : Object.assign({}, baseTheme);
    // Route sans fin : son soleil fixe reste prioritaire, relief et carte d'ombre compris ; les autres circuits
    // gardent celui de leur thème. Aucun thème partagé n'est modifié.
    const soleil = Array.isArray(c.soleil) ? c.soleil : null;
    const th = soleil && thBrut.atmosphere
      ? Object.assign({}, thBrut, { atmosphere: Object.assign({}, thBrut.atmosphere, { sunDirection: soleil.slice(0, 3) }) })
      : Object.assign({}, thBrut);   // copie : la saison y pose son soleil sans toucher au thème partagé
    const g = (c.graine * 7919 + 13) >>> 0, r = alea(g);
    const pierresProcedurales = c.theme === 'montagne' && qualite === 'high'
      && options.matieres !== false && options.pierresProcedurales === true;
    const themeReference = c.sansFinFenetre && B.routeSansFin ? B.routeSansFin.pointsSegment(0, c.graine).profil.theme : c.theme;
    const ecologie = B.ecologie ? B.ecologie.creer(c.graine, themeReference) : null;
    const saison = B.saisons ? B.saisons.profil(options.saison, themeReference) : null;
    // Le soleil suit la saison et l'heure (src/soleil.js) ; la direction du thème n'est plus que le repère de l'automne à 15 h.
    const courseSoleil = saison && B.soleil && th.atmosphere && Array.isArray(th.atmosphere.sunDirection)
      ? B.soleil.course(B.soleil.lieu(c, themeReference, th.atmosphere.sunDirection), saison.id) : null;
    if (courseSoleil) th.atmosphere = Object.assign({}, th.atmosphere, { sunDirection: courseSoleil.jour.slice() });
    if ((c.theme === 'foret' || organique) && options.matieres !== false) th.matieres = MATIERES_PILOTES;
    // Les deux enrobés conservent le pigment du circuit et le film d'eau ; le palier léger omet le relief fin.
    th.asphalte = qualite!=='low' && options.matieres!==false ? MATIERES_PILOTES.asphalte : 14.125;
    // l'eau ne noie jamais la piste : le niveau descend sous le point le plus bas de l'axe (le virage de
    // Port-Sable plongeait à −5,8 sous le niveau −4 du thème cote, David 14/11)
    if (th.eau !== undefined) {
      let yMin = Infinity;
      for (let i = 0; i < c.n; i++) yMin = Math.min(yMin, c.y[i]);
      th.eau = Math.min(th.eau, yMin - 2.5);
    }
    const w = c.largeur / 2, lim = limites(c), interroger = indexAxe(c);
    const portionsLieux = secteursDesLieux(c), secteurFjord = portionsLieux?.find(p => p.theme === 'fjord');
    const pontFjord = (!portionsLieux || secteurFjord) && B.destinations?.planPontFjord?.(c, secteurFjord);
    // bords de route (lot 22F) : plan tiré avec la graine propre de bords.js, jamais avec le hasard du décor
    const paysages = paysagesSansFin(c, organique, saison);
    const planBords = B.bords && !paysages ? B.bords.planifier(c) : null;
    const origineSF = c.sansFinFenetre?.sOrigine || 0;
    const indiceOrigine = Math.round(origineSF / c.pas);
    // Le repli false sert à relire l'oracle visuel historique, sans changer les empreintes de référence.
    const reperes = options.reperesVirages !== false && B.virages ? preparerReperes(c) : null;
    let tunnelLampes = null;   // positions des lampes du tunnel : le jeu en fait des lumières près de la caméra
    const decorCinema = options.decorCinema === true;
    const neigeVolume = decorCinema || options.neigeVolume === true;
    const horizonMode = options.horizon || null;
    const nappes = yield* nappesRouteEtapes(c, th, lim, qualite === 'low' ? null : ecologie, saison, reperes, pontFjord, organique, neigeVolume, cadence);
    yield 'route';
    const terrain = yield* nappesTerrainEtapes(c, th, interroger, g, qualite === 'low' ? null : ecologie, options.organique === true, saison, options.cachePanorama, pontFjord,
      c.partition === 'ovale-des-forges' || c.croisement ? nappes : null, options.decorProgressif === true, options.cacheRelief, decorCinema, neigeVolume, horizonMode, cadence);
    raccorderTremplin(c, nappes, terrain.solRendu || terrain.sol);
    yield 'terrain';
    const maisonsBaikal = terrain.paysageBaikal ? B.baikal.habitations(c, terrain, interroger, terrain.paysageBaikal) : null;
    // Hasard architectural séparé ; le repli sert seulement à relire l'oracle historique du décor.
    const architecture = options.batiments !== false && B.batiments ? { maisons: [], stands: [] } : null;
    if (saison) {
      const habitat = {}, couleur = [0, 0, 0], teinte = [0, 0, 0], autreTeinte = [0, 0, 0];
      let limitePigments = cadence ? performance.now() + cadence.budget : 0;
      for (const n of nappes.concat(terrain.liste)) {
        if (cadence && performance.now() >= limitePigments) {
          yield 'saison-pigments';
          limitePigments = performance.now() + cadence.budget;
        }
        if (n.surfaceType === 'panorama') continue;
        if (n.surfaceType!=='accotement' && n.surfaceType!=='terrain') continue;
        // Le voile saisonnier ne touche que l'herbe véritable (mêmes triangles que la plantation
        // des brins). Les rivages, parois et marquages gardent leur teinte de référence, quelle
        // que soit la saison : aucune dérive de couleur hors des surfaces végétalisables.
        const masqueHerbe = n.surfaceType==='terrain' ? new Uint8Array(n.sommets.length/13) : null;
        if (masqueHerbe) for (const t of n.herbeTriangles || []) for (let j=0; j<3; j++) masqueHerbe[n.indices[t+j]] = 1;
        for (let v=0; v<n.sommets.length/13; v++) {
          const j=v*13;
          const neigePlateau = saison.neige && th.aride && n.surfaceType === 'terrain' && n.sommets[j+4] > .65;
          const neigeRocher = neigePlateau || (saison.neige && th.montagnes && n.surfaceType === 'terrain' && n.sommets[j+4] > .45);
          const partSaison=n.coefficientsSaison ? (masqueHerbe[v] || neigeRocher ? n.coefficientsSaison[v]/255 : 0)
            : n.surfaceType==='accotement' ? Number(n.sommets[j+9]===8)
            : masqueHerbe[v] || neigePlateau ? lisse(.47,.82,n.sommets[j+4])*(n.surfaceType==='terrain' && th.eau!==undefined ? lisse(th.eau+.7,th.eau+4,n.sommets[j+1]) : 1) : 0;
          if (!partSaison) continue;
          const k = v * 13, x = n.sommets[k], z = n.sommets[k + 2];
          if (ecologie) ecologie.echantillonner(x, z, habitat);
          for (let a = 0; a < 3; a++) couleur[a] = n.sommets[k + 10 + a];
          const part = terrain.partSecondaire ? terrain.partSecondaire(x,z) : 0;
          B.saisons.teinte(part === 1 ? terrain.saisonSecondaire : saison, 'sol', couleur, x, z, ecologie ? habitat : null, teinte);
          if (part > 0 && part < 1) {
            B.saisons.teinte(terrain.saisonSecondaire, 'sol', couleur, x, z, ecologie ? habitat : null, autreTeinte);
            for (let a=0; a<3; a++) teinte[a] += (autreTeinte[a]-teinte[a])*part;
          }
          for (let a = 0; a < 3; a++) n.sommets[k + 10 + a] = couleur[a]+(teinte[a]-couleur[a])*partSaison;
        }
        if (n.coefficientsSaison) delete n.coefficientsSaison;
      }
    }
    terrain.raccorderPigments?.();
    yield 'saison';
    // Réserver aussi les emprises de décor qui débordent par-dessus l’aire de service.
    const Sstand=c.stands, emprisesVerifiees=new Set();
    let xMinStand=Infinity,xMaxStand=-Infinity,zMinStand=Infinity,zMaxStand=-Infinity;
    if (Sstand) for(let s=Sstand.debut;s<=Sstand.fin+c.pas;s+=c.pas) {
      const f=cadre(c,Math.round(s/c.pas)), marge=Math.abs(Sstand.dBox)+15;
      xMinStand=Math.min(xMinStand,f.x-marge); xMaxStand=Math.max(xMaxStand,f.x+marge);
      zMinStand=Math.min(zMinStand,f.z-marge); zMaxStand=Math.max(zMaxStand,f.z+marge);
    }
    function dansReserve(x,z,rayon) {
      if (!Sstand || x+rayon<xMinStand || x-rayon>xMaxStand || z+rayon<zMinStand || z-rayon>zMaxStand) return false;
      const i=interroger(x,z,Math.abs(Sstand.dFond)+rayon+40,true).i;
      if(i<0) return false;
      const dx=x-c.x[i],dz=z-c.z[i], co=Math.cos(c.cap[i]),si=Math.sin(c.cap[i]);
      return B.circuit.empriseStands(c,i*c.pas+dx*co+dz*si,-dx*si+dz*co,rayon);
    }
    const groupes = new Map();   // lots par portion de 150 m, plus lots lointains
    const TRONCON = 150;
    const lotDe = (x, z, i) => {
      const cle = i >= 0 ? 'p' + Math.floor(i * c.pas / TRONCON) : 'l' + Math.floor(x / 420) + ',' + Math.floor(z / 420);
      let l = groupes.get(cle); if (!l) groupes.set(cle, l = { objets: [], loin: [], lointain: i < 0 }); return l;
    };
    const mobilesPhysX = [];
    const ajouter = (objets, loin, x, z, procheConnu) => {
      const q = procheConnu && procheConnu.d < 120 ? procheConnu : interroger(x, z, 300, true), proche = q.i >= 0 && q.d < 330, l = lotDe(x, z, proche ? q.i : -1);
      for (const o of objets) {
        if (o.mobilePhysX) mobilesPhysX.push(o); else l.objets.push(o);
      }
      for (const o of loin) if (!o.mobilePhysX) l.loin.push(o);
    };

    // Glissières à double lisse sur poteaux, posées à la limite de chaque côté. Acier galvanisé du catalogue FERRO
    // (.25 : fleurs de zinc, coulures, rouille blanche) ; sans le catalogue, métal nu de la famille 0.
    const railsVirages=[], sensVirage=new Int8Array(c.n);
    for (const v of B.virages?.planifier(c) || []) {
      if (v.difficulte < 2) continue;
      const debut=Math.round(v.debut/c.pas), fin=Math.ceil((v.debut+v.longueur)/c.pas-1e-8);
      for (let j=debut;j<fin;j++) sensVirage[j%c.n]=v.sens;
    }
    const PAS_G = c.ouvert ? 2 : 4, sousTunnel = i => B.circuit.dansTunnel && B.circuit.dansTunnel(c, i * c.pas, 6);
    const finG = c.ouvert ? c.n - PAS_G : c.n;
    let zoneBord = 0;
    for (let i = (PAS_G - indiceOrigine % PAS_G) % PAS_G; i < finG; i += PAS_G) {
      while (paysages && zoneBord + 1 < paysages.length && i >= paysages[zoneBord + 1].debut) zoneBord++;
      if (sousTunnel(i)) continue;
      if (c.croisement && (Math.abs((i + PAS_G/2)*c.pas-c.croisement.haut)<35 || Math.abs((i + PAS_G/2)*c.pas-c.croisement.bas)<35)) continue;
      // Un virage annoncé inclut ses raccords et parfois une portion droite entre deux sommets.
      // Le rail porte des LED seulement si sa courbure moyenne atteint celle d’un virage serré.
      const sens = sensVirage[(i + PAS_G / 2) % c.n];
      let cumulCourbure = 0;
      if (sens) for (let j = 0; j < PAS_G; j++) cumulCourbure += c.courbure[(i + j) % c.n];
      const coteLed = sens && sens * cumulCourbure >= PAS_G / B.virages.RAYON_SERRE ? -sens : 0;
      const f0 = cadre(c, i), f1 = cadre(c, i + PAS_G);
      for (const cote of [-1, 1]) {
        const L0 = (cote < 0 ? lim.G : lim.D)[f0.i], L1 = (cote < 0 ? lim.G : lim.D)[f1.i];
        const yAcc = (f, L) => {
          const yb = hauteurRoute(f, cote * w, w);
          if (!(cote > 0 && Math.abs(f.devers) > .12 && (-cote * Math.tan(f.devers)) > 0)) return yb - .02 * (L - w - 1.2);
          const pe = -cote * Math.tan(f.devers);
          const db = Math.min(.85, 1.2 * pe * .75);
          return yb - .015 + db + Math.min(.55, .35 * pe * Math.min(2.2, Math.max(0, L - w - 1.2)));
        };
        const y0 = yAcc(f0, L0), y1 = yAcc(f1, L1);
        const p0 = pointPlan(f0, cote * L0, y0), p1 = pointPlan(f1, cote * L1, y1);
        const dir = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], long = Math.hypot(...dir);
        const [ax, ay, az] = base(dir, [0, 1, 0], long), rot = angles(ax, ay, az);
        const milieu = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2];
        if (ovale && cote>0) {
          const modules=ovale.mur(milieu,long,rot,ay,az,f0.s);
          if (cote===coteLed) railsVirages.push({rail:modules[0],haut:ay,s:f0.s,cote,longueur:long});
          ajouter(modules,modules,milieu[0],milieu[2]);
          continue;
        }
        if (ovale && Sstand && f0.s<Sstand.fin+c.pas*PAS_G && f0.s+c.pas*PAS_G>Sstand.debut-c.pas*PAS_G) continue;
        // Patine du galvanisé (mode organique, mission du 6 décembre 2026) : le zinc fonce et la rouille
        // passe en traînes selon le tronçon ; l'oracle historique garde son métal clair.
        const patine = organique ? .80 + .30 * bruit(f0.s / 29, 31, c.graine + 1061) : 1;
        const objets = [
          { shape: 'box', p: [milieu[0], milieu[1] + .62, milieu[2]], s: [long + .25, .34, .07], r: rot, mat: GALVANISE, color: [.74 * patine, .76 * patine * .99, .78 * patine * .95], detail: 1 },
          { shape: 'box', p: [p0[0], p0[1] + .4, p0[2]], s: [.09, .8, .09], r: rot, mat: GALVANISE, color: [.5 * patine, .52 * patine * .97, .54 * patine * .92], detail: 2 }
        ];
        const troisLames = organique && B.bordPiste, boiteDe = o => troisLames ? { p: o.p, s: o.s } : null;
        marquerSolide(objets[0], 'glissiere', 2, null, null, boiteDe(objets[0])); marquerSolide(objets[1], 'poteau-glissiere', 2, null, null, boiteDe(objets[1]));
        if (reperes && reperes.glissieres[f0.i] === cote) {
          const vif = Math.floor(f0.s / 16) % 2;
          objets[0].color = organique ? (vif ? [.60, .045, .04] : [.82, .82, .76]) : (vif ? [.82, .025, .02] : [.98, .99, .96]);
          objets[0].repereVirage = { type: 'glissiere', s: f0.s, cote };
        }
        const loin = [objets[0]];
        if (troisLames) {
          // Glissière à trois lames des maquettes : seul le dessin change, la collision garde les deux boîtes.
          const pied = milieu.map((v, k) => v - ay[k] * .04);
          for (const [j, role] of [[0, 'lames'], [1, 'poteaux']]) {
            const o = objets[j], proche = B.bordPiste.poser(role, cote, 1, pied, ax, ay, az, long, rot), eloigne = B.bordPiste.poser(role, cote, 2, pied, ax, ay, az, long, rot);
            // Le damier de virage reste lisible, mais son blanc presque pur brûlait au soleil du soir.
            o.color = o.color.map(v => v * (o.repereVirage ? (o.color[1] > .5 ? .50 : .85) : j ? .10 : .085));
            if (!o.repereVirage) o.mat = BROSSE;   // acier brossé : il accroche le soleil bas au lieu de lire comme du béton
            if (j === 0 && eloigne) loin[0] = Object.assign({}, o, eloigne);
            if (proche) Object.assign(o, proche);
          }
        }
        // panneaux publicitaires sur les lignes droites (sauf front de mer marseillais)
        const panneau = paysages ? alea(g ^ Math.imul(indiceOrigine+i, 18433) ^ cote) : r;
        if (c.id !== 'marseille' && Math.abs(f0.k) < 1 / 500 && ((indiceOrigine+i) / PAS_G) % 9 === 4 && panneau() < .7) {
          // Tôle peinte patinée (mission du 6 décembre 2026) : matière 24 ; le blanc pur des affiches
          // devient un ivoire délavé en mode organique. L'oracle historique garde la matière 16.
          const pubTeinte = () => { const b = PUBLICITES[Math.floor(panneau() * PUBLICITES.length)]; return organique && b[0] > .9 && b[1] > .9 && b[2] > .85 ? [.78, .77, .71] : b; };
          // Sous le soleil du soir, une tôle claire brûlait en rose pâle : même valeur que la glissière voisine.
          const tole = v => organique ? v.map(x => x * .42) : v, coul = tole(pubFanee(pubTeinte(), organique)), coul2 = tole(pubFanee(pubTeinte(), organique));
          const pp = [milieu[0] - az[0] * cote * .18, milieu[1] + 1.25, milieu[2] - az[2] * cote * .18];
          // Tôle peinte écaillée (24.125) pour les panneaux publicitaires de bord de piste en mode organique.
          objets.push({ shape: 'box', p: pp, s: [long * .9, .9, .06], r: rot, mat: organique ? 24.125 : 16, color: coul });
          marquerSolide(objets[objets.length - 1], 'publicite');
          objets.push({ shape: 'box', p: [pp[0] - az[0] * cote * .04, pp[1] + .12, pp[2] - az[2] * cote * .04], s: [long * .55, .26, .03], r: rot, mat: organique ? 24.125 : 16, color: coul2 });
          loin.push(objets[objets.length - 2]);
        }
        // lot 22F : le parapet d'un vide, le muret ou les balises d'un fossé remplacent la glissière ; le hasard du décor
        // est déjà tiré et le lot est créé au même moment, l'ordre des lots ne change pas
        const zone = paysages?.[zoneBord];
        if (B.bords && B.bords.sansGlissiere(zone ? zone.c : c, zone ? i - zone.debut : i, cote)) { objets.splice(0, 2); loin.splice(0, 1); }
        else if (cote === coteLed) railsVirages.push({rail:objets[0],haut:ay,s:f0.s,cote,longueur:long});
        ajouter(objets, loin, milieu[0], milieu[2]);
      }
    }

    if (c.stands) {
      const S=c.stands, beton=[.77,.76,.70], dessus=[.90,.89,.83];
      const position=(s,d,h)=>{
        const f=cadreOuvrage(c,s/c.pas); return pointPlan(f,d,hauteurRoute(f,d,w)+h);
      };
      function section(s0,s1,d0,d1,largeur,haut,niveau,couleur,collision) {
        const a=position(s0,d0,niveau),b=position(s1,d1,niveau),dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
        const [ax,ay,az]=base([dx,dy,dz],[0,1,0]);
        const o={shape:'box',p:[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],
          s:[Math.hypot(dx,dy,dz)+.015,haut,largeur],r:angles(ax,ay,az),mat:collision?MATIERES_PILOTES.beton:14.25,color:couleur};
        if(collision) {
          o.collision='muret';
          o.empriseStand={angle:Math.atan2(dz,dx),ymin:Math.min(a[1],b[1])-haut/2,ymax:Math.max(a[1],b[1])+haut/2};
        }
        emprisesVerifiees.add(o);
        ajouter([o],[o],o.p[0],o.p[2]);
      }
      for(let s=S.mur0;s<S.mur1;s+=4) section(s,Math.min(s+4,S.mur1),S.dMur,S.dMur,.42,1.02,.51,beton,true);
      // Ligne de rive sur les deux raccords, sans quilles ni obstacle dans la zone carrossable.
      for(let s=S.debut;s<S.fin;s+=4) {
        const t=Math.min(s+4,S.fin);
        const cote=S.cote<0?-1:1;
        section(s,t,cote*(B.circuit.bordStands(c,s,cote)-.14),cote*(B.circuit.bordStands(c,t,cote)-.14),.18,.012,.014,dessus,false);
      }
    }

    yield 'glissieres';
    // Tunnel de Haut-Col (circuit.js, c.tunnel) : murs de béton aux limites, voûte, lampes, deux portails dans la roche
    // et la montagne autour (flancs posés au sol contre les murs, crête sur la voûte, rien ne dépasse à l'intérieur).
    // L'intérieur est éclairé « dedans » (outdoor: false : ni soleil ni ciel, seulement les lampes) ; la chaussée y est
    // doublée d'un revêtement intérieur, car la nappe de la route reste éclairée par le ciel. Pas de pluie dedans (jeu.js).
    for (const T of (B.couverts ? B.couverts.liste(c) : c.tunnel ? [c.tunnel] : [])) {
      if (T.type === 'galerie') {
        const galerie = B.couverts.construireGalerie(c, T);
        for (const lot of galerie.lots) ajouter(lot.objets, lot.loin, lot.x, lot.z);
        if (!tunnelLampes) tunnelLampes = [];
        tunnelLampes.push(...galerie.lampes);
        continue;
      }
      const PAS_T = 3, iD = T.debut / c.pas, iF = (T.debut + (B.couverts ? B.couverts.longueur(c, T) : T.fin - T.debut)) / c.pas, M = T.mur, H = T.hauteur;
      const BETON = [.50, .50, .48], VOUTE = [.22, .22, .23], SOL = [.20, .20, .205], LIGNE = [.82, .82, .78];
      const ROCHE = [.43, .41, .38], ROCHE2 = [.36, .35, .33], ROCHE3 = [.48, .46, .42];
      if (!tunnelLampes) tunnelLampes = [];
      for (let i = iD; i < iF; i += PAS_T) {
        const suivant = Math.min(i + PAS_T, iF), f0 = cadreOuvrage(c, i), f1 = cadreOuvrage(c, suivant), y0 = hauteurRoute(f0, 0, w), y1 = hauteurRoute(f1, 0, w);
        const objets = [], loin = [];
        const a0 = pointPlan(f0, 0, y0), a1 = pointPlan(f1, 0, y1), axe = [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]], longueurAxe = Math.hypot(...axe);
        // Deux boîtes de longueur centrale laissent une fente du côté extérieur d'une courbe.
        // Prolonger seulement les joints intérieurs, selon l'angle des vraies cordes voisines ;
        // les portails et le tunnel droit historique gardent exactement leurs extrémités.
        const raccord = (dx, dz) => {
          const angle = Math.abs(Math.atan2(dx * axe[2] - dz * axe[0], dx * axe[0] + dz * axe[2]));
          return angle < 1e-7 ? 0 : Math.tan(Math.min(angle / 2, .45));
        };
        const avant = i > iD ? cadreOuvrage(c, Math.max(iD, i - PAS_T)) : null;
        const apres = suivant < iF ? cadreOuvrage(c, Math.min(iF, suivant + PAS_T)) : null;
        const joint0 = avant ? raccord(f0.x - avant.x, f0.z - avant.z) : 0;
        const joint1 = apres ? raccord(apres.x - f1.x, apres.z - f1.z) : 0;
        const ajout0 = (M + .7) * joint0, ajout1 = (M + .7) * joint1;
        const long = longueurAxe + .05 + ajout0 + ajout1, translation = (ajout1 - ajout0) / (2 * longueurAxe);
        const no = [Math.sin(f0.devers) * f0.r[0], Math.cos(f0.devers), Math.sin(f0.devers) * f0.r[2]], rotSol = angles(...base(axe, no));
        const milieu = (d, h) => { const p = pointPlan(f0, d, (y0 + y1) / 2 + h), q = pointPlan(f1, d, 0); return [(p[0] + q[0]) / 2 + axe[0] * translation, p[1] + axe[1] * translation, (p[2] + q[2]) / 2 + axe[2] * translation]; };
        // Affiner les tunnels explicites aux portails et dès que la courbe, le dévers ou la pente varient :
        // évite toute marche rigide entre deux dalles de 6 m (bug collision/envolée dans le Tunnel du Rocher).
        const deversVarie = Math.abs(f1.devers - f0.devers) > .0015 || Math.abs(Math.atan2(Math.sin(f1.a - f0.a), Math.cos(f1.a - f0.a))) > .004 || Math.abs((y1 - y0) / Math.max(1e-6, longueurAxe) - (c.pente?.[f0.i] || 0)) > .002;
        if (T.type === 'tunnel' && ((iF - suivant) * c.pas < 18 || (i - iD) * c.pas < 18 || deversVarie)) {
          const rehausse = j => { const u = Math.max(0, Math.min(1, Math.min(j - iD, iF - j) * c.pas / 6)); return .002 + .038 * u * u * (3 - 2 * u); };
          const presPortail = (iF - suivant) * c.pas < 14 || (i - iD) * c.pas < 14;
          const pasSol = (presPortail ? .5 : 1.0) / c.pas;
          const nombre = Math.max(1, Math.ceil((suivant - i) / pasSol));
          for (let partie = 0; partie < nombre; partie++) {
            const j0 = i + (suivant - i) * partie / nombre, j1 = i + (suivant - i) * (partie + 1) / nombre;
            const q0 = cadreOuvrage(c, j0), q1 = cadreOuvrage(c, j1), h0 = rehausse(j0), h1 = rehausse(j1);
            const qy0 = hauteurRoute(q0, 0, w), qy1 = hauteurRoute(q1, 0, w);
            const direction = [q1.x - q0.x, qy1 + h1 - qy0 - h0, q1.z - q0.z], longueur = Math.hypot(...direction);
            const horizontale = Math.hypot(direction[0], direction[2]), devers = (q0.devers + q1.devers) / 2;
            const normale = [-Math.sin(devers) * direction[2] / horizontale, Math.cos(devers), Math.sin(devers) * direction[0] / horizontale];
            const axes = base(direction, normale), rotation = angles(...axes);
            // La section commune au joint suit le cap de la route. Sur chaque dalle, projeter
            // le bord de cette section sur son axe réel (corde 3D), des deux côtés séparément.
            // Le cap interpolé peut tourner même quand la corde suit un seul segment du tracé.
            const debord = q => M * Math.abs(q.r[0] * axes[0][0] - Math.sin(q.devers) * axes[0][1] + q.r[2] * axes[0][2]);
            const extension0 = j0 > iD ? debord(q0) : 0, extension1 = j1 < iF ? debord(q1) : 0;
            const taille = longueur + .02 + extension0 + extension1;
            const antiZ = (partie & 1) ? .0008 : 0, decalage = (extension1 - extension0) / 2;
            const dessus = [(q0.x + q1.x) / 2, (qy0 + qy1 + h0 + h1) / 2 + antiZ, (q0.z + q1.z) / 2];
            const centreDalle = dessus.map((v, k) => v + decalage * axes[0][k]);
            const position = centreDalle.map((v, k) => v - .05 * axes[1][k]);
            const sol = marquerSolide({ shape: 'box', p: position, s: [taille, .1, 2 * M], r: rotation, mat: organique ? 21 : 7, color: SOL, outdoor: false, surface: 'object' }, 'sol-tunnel', 1, 'piste');
            objets.push(sol); loin.push(sol);
            for (const cote of [-1, 1]) {
              const p = dessus.map((v, k) => v + cote * (w - .15) * axes[2][k] + .006 * axes[1][k]);
              objets.push({ shape: 'box', p, s: [longueur + .04, .02, .26], r: rotation, mat: 7, color: LIGNE, outdoor: false, surface: 'object' });
            }
          }
        } else {
          // Revêtement intérieur et lignes de rive. Les ouvrages explicites raccordent leur
          // surépaisseur de 4 cm sur six mètres : sur une descente, sa tranche verticale arrêtait
          // le châssis avant l'entrée. Le tunnel historique sans type garde sa géométrie qualifiée.
          let positionSol = milieu(0, -.01), rotationSol = rotSol, longSol = long, centreDessus = null, axesSol = null;
          if (T.type === 'tunnel') {
            const rehausse = j => { const u = Math.max(0, Math.min(1, Math.min(j - iD, iF - j) * c.pas / 6)); return .002 + .038 * u * u * (3 - 2 * u); };
            const h0 = rehausse(i), h1 = rehausse(suivant), axeSol = [axe[0], axe[1] + h1 - h0, axe[2]], normeSol = Math.hypot(...axeSol);
            axesSol = base(axeSol, no); rotationSol = angles(...axesSol);
            const decalageSol = (ajout1 - ajout0) / (2 * normeSol);
            centreDessus = [(a0[0] + a1[0]) / 2, (y0 + y1 + h0 + h1) / 2, (a0[2] + a1[2]) / 2].map((v, k) => v + axeSol[k] * decalageSol);
            positionSol = centreDessus.map((v, k) => v - .05 * axesSol[1][k]);
            longSol = normeSol + .05 + ajout0 + ajout1;
          }
          const sol = marquerSolide({ shape: 'box', p: positionSol, s: [longSol, .1, 2 * M], r: rotationSol, mat: organique ? 21 : 7, color: SOL, outdoor: false, surface: 'object' }, 'sol-tunnel', 1, 'piste');
          objets.push(sol); loin.push(sol);
          for (const cote of [-1, 1]) {
            const p = centreDessus ? centreDessus.map((v, k) => v + cote * (w - .15) * axesSol[2][k] + .005 * axesSol[1][k]) : milieu(cote * (w - .15), .045);
            objets.push({ shape: 'box', p, s: [longSol, .02, .26], r: rotationSol, mat: 7, color: LIGNE, outdoor: false, surface: 'object' });
          }
        }
        for (const cote of [-1, 1]) {
          const p0 = pointPlan(f0, cote * (M + .3), y0), p1 = pointPlan(f1, cote * (M + .3), y1);
          const dir = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], rot = angles(...base(dir, [0, 1, 0]));
          const courbe = joint0 > 0 || joint1 > 0, longueurMur = courbe ? Math.hypot(...dir) : longueurAxe;
          const longMur = courbe ? longueurMur + .05 + .3 * (joint0 + joint1) : long;
          const translationMur = courbe ? .3 * (joint1 - joint0) / (2 * longueurMur) : 0;
          const m = [(p0[0] + p1[0]) / 2 + dir[0] * translationMur, (p0[1] + p1[1]) / 2 + dir[1] * translationMur, (p0[2] + p1[2]) / 2 + dir[2] * translationMur];
          const mur = marquerSolide({ shape: 'box', p: [m[0], m[1] + H / 2 - .2, m[2]], s: [longMur, H + .4, .6], r: rot, mat: 3, color: BETON, outdoor: false }, 'mur-tunnel');
          objets.push(mur); loin.push(mur);
          // bande réfléchissante, et une lampe tous les 12 m de chaque côté, en quinconce
          objets.push({ shape: 'box', p: [m[0] - f0.r[0] * cote * .32, m[1] + .9, m[2] - f0.r[2] * cote * .32], s: [longMur, .14, .02], r: rot, mat: 16, color: [.85, .72, .2], outdoor: false });
          if ((Math.round((i - iD) / PAS_T) + (cote > 0 ? 0 : 2)) % 4 === 0) {
            const lampe = { shape: 'box', p: [m[0] - f0.r[0] * cote * .34, m[1] + H - .6, m[2] - f0.r[2] * cote * .34], s: [1.1, .16, .08], r: rot, mat: 5, color: [1, .86, .58], emissive: 2.4, outdoor: false };
            objets.push(lampe); loin.push(lampe);
            tunnelLampes.push([m[0] - f0.r[0] * cote * 1.2, m[1] + H - .9, m[2] - f0.r[2] * cote * 1.2]);
          }
        }
        const c0 = pointPlan(f0, 0, y0 + H + .35), c1 = pointPlan(f1, 0, y1 + H + .35), dir = [c1[0] - c0[0], c1[1] - c0[1], c1[2] - c0[2]];
        const voute = marquerSolide({ shape: 'box', p: [(c0[0] + c1[0]) / 2 + axe[0] * translation, (c0[1] + c1[1]) / 2 + axe[1] * translation, (c0[2] + c1[2]) / 2 + axe[2] * translation], s: [long, .7, 2 * M + 1.4], r: angles(...base(dir, [0, 1, 0])), mat: 3, color: VOUTE, outdoor: false }, 'voute-tunnel');
        objets.push(voute); loin.push(voute);
        ajouter(objets, loin, f0.x, f0.z);
      }
      // La colline au-dessus du tunnel, en roche à strates (matière 9) : tous les 10 m, une crête posée sur la voûte et, de
      // chaque côté, quatre colonnes de blocs biseautés posées au sol, plus hautes au milieu du tunnel (15 m aux portails,
      // 29 m au milieu) et qui descendent vers l'extérieur. La colonne contre les murs reste alignée sur la piste : rien
      // ne dépasse à l'intérieur. Au-delà des portails, la pente continue sur 20 m, hors des limites de la piste.
      const ROCHES = [ROCHE, ROCHE2, ROCHE3], nT = iF - iD;
      for (let i = iD - 10; i <= iF + 10; i += 5) {
        const t = (i - iD) / nT, interieur = i >= iD + 4 && i <= iF - 4, horsTunnel = i < iD || i > iF;
        const P = 1 - Math.pow(Math.min(1, Math.abs(2 * t - 1)), 4), Hc = 15 + 14 * P, recul = horsTunnel ? Math.min(i < iD ? iD - i : i - iF, 10) / 10 : 0;
        const f = cadreOuvrage(c, i), y = hauteurRoute(f, 0, w), objets = [], h = k => hache(i, k, g + 101);
        if (i >= iD + 3 && i <= iF - 3) {
          const haut = Hc - .5 + 3 * h(1) - (H + .7);
          const formeCrete = organique ? B.lieux.rocherPour(c.theme, (g ^ Math.imul(i | 0, 73856093)) >>> 0) : 'bevel';
          objets.push({ shape: formeCrete, p: pointPlan(f, (h(2) - .5) * 4, y + H + .7 + haut / 2), s: [12 + 4 * h(3), haut, 2 * M + 8], r: angles(...base(f.t, [0, 1, 0])), mat: organique ? 23 : 9, color: ROCHES[((Math.floor(i) % 3) + 3) % 3] });
          // un piton par-dessus, de travers, pour casser la ligne de crête. Son emprise peut
          // déborder la crête : la base se pose sur le relief local, jamais sous la voûte.
          if (h(4) > .45) {
            const formePiton = organique ? B.lieux.rocherPour(c.theme, (g ^ Math.imul(i | 0, 19349663)) >>> 0) : 'octa';
            const pPiton = pointPlan(f, (h(5) - .5) * 16, 0);
            const solPiton = terrain.sol(pPiton[0], pPiton[2]);
            const hautPiton = 5 + 6 * h(8), largePiton = 9 + 6 * h(7), profondPiton = 8 + 6 * h(9);
            const rPiton = [h(11) * .5, h(12) * 6.3, h(13) * .5];
            // l'inclinaison fait plonger les coins : sur la voûte, on rehausse de la chute pour ne rien mordre dans le tunnel
            const chute = largePiton / 2 * Math.abs(Math.sin(rPiton[2])) + profondPiton / 2 * Math.abs(Math.sin(rPiton[0])) + .3;
            const basePiton = Math.max((Number.isFinite(solPiton) ? solPiton : -Infinity) - 1.2, y + H + .7 + chute);
            objets.push({ shape: formePiton, p: [pPiton[0], basePiton + hautPiton / 2, pPiton[2]], s: [largePiton, hautPiton, profondPiton], r: rPiton, mat: organique ? 23 : 9, color: ROCHES[((Math.floor(i + 1) % 3) + 3) % 3] });
          }
        }
        for (const cote of [-1, 1]) {
          let lat = M + (organique ? 2.4 : .6);
          const limite = (cote < 0 ? lim.G : lim.D)[f.i];
          for (let k = 0; k < 4; k++) {
            const large = 9 + 6 * h(10 + 2 * k + (cote > 0)), centre = lat + large / 2;
            lat += large * .8;
            // hors du tunnel, seulement loin de la piste (marge de rotation comprise) ; contre les murs, seulement dedans
            if (k === 0 ? !interieur : !interieur && centre - large / 2 - 3 < limite + 2) continue;
            const haut = Math.max(3, (Hc * (1 - Math.pow(centre / 54, 2)) + 4 * (h(20 + k) - .5)) * (1 - .5 * recul));
            const lacet = k ? (h(30 + k) - .5) * .7 : 0, penche = k ? (h(40 + k) - .5) * .3 : 0;
            const av = [Math.cos(f.a + lacet), 0, Math.sin(f.a + lacet)], dessus = [f.r[0] * penche * cote, 1, f.r[2] * penche * cote];
            const pointu = k >= 2 && h(60 + k) > .5;   // dehors, des blocs pointus pour une silhouette de rocher
            const formeFlanc = organique ? B.lieux.rocherPour(c.theme, (g ^ Math.imul((i | 0) * 13 + k * 7 + (cote > 0 ? 1 : 0), 83492791)) >>> 0) : (pointu ? 'octa' : 'bevel');
            // « posées au sol » : la base suit le terrain sous l'emprise, sauf la colonne alignée
            // sur la piste contre les murs (k = 0 dedans), qui reste calée à la chaussée.
            const pSol = pointPlan(f, cote * centre, 0);
            const solFlanc = k || !interieur ? terrain.sol(pSol[0], pSol[2]) : -Infinity;
            const baseFlanc = (Number.isFinite(solFlanc) ? solFlanc : y) - 2;
            objets.push({ shape: formeFlanc, p: pointPlan(f, cote * centre, baseFlanc + (haut + 2) / 2 + (pointu ? haut * .2 : 0)), s: [11 + 5 * h(50 + k), (haut + 2) * (pointu ? 1.5 : 1), large * (pointu ? 1.3 : 1)], r: angles(...base(av, dessus)), mat: organique ? 23 : 9, color: ROCHES[((Math.floor(i + k + (cote > 0)) % 3) + 3) % 3] });
          }
        }
        if (objets.length) {
          for (const o of objets) marquerSolide(o, 'roche-tunnel');
          ajouter(objets, objets.slice(), f.x, f.z);
        }
      }
      // portails : façade de roche percée à la taille de la voûte, à chaque bout, encadrée de béton (piédroits et linteau)
      for (const [i, sens] of [[iD, -1], [iF, 1]]) {
        const f = cadreOuvrage(c, i), y = hauteurRoute(f, 0, w), rot = capRot(f.a), objets = [];
        const devant = (d, h) => { const p = pointPlan(f, d, y + h); return [p[0] + f.t[0] * sens * 1.75, p[1], p[2] + f.t[2] * sens * 1.75]; };
        for (const cote of [-1, 1]) {
          objets.push({ shape: organique ? B.lieux.rocherPour(c.theme, (g ^ (sens > 0 ? 17 : 31) ^ (cote > 0 ? 5 : 11)) >>> 0) : 'bevel', p: pointPlan(f, cote * (M + 7.6), y + 7.5), s: [organique ? 7.5 : 3, 15.5, 14], r: rot, mat: organique ? 23 : 9, color: ROCHE });
          objets.push({ shape: 'box', p: devant(cote * (M + .4), H / 2 - .05), s: [.5, H + .1, .8], r: rot, mat: 3, color: BETON });
        }
        objets.push({ shape: organique ? B.lieux.rocherPour(c.theme, (g ^ (sens > 0 ? 53 : 71)) >>> 0) : 'bevel', p: pointPlan(f, 0, y + H + 4.5), s: [organique ? 7.5 : 3, 7, 2 * M + 28], r: rot, mat: organique ? 23 : 9, color: ROCHE2 });
        objets.push({ shape: 'box', p: devant(0, H + .8), s: [.5, 1.6, 2 * M + 2.4], r: rot, mat: 3, color: BETON });
        for (const o of objets) marquerSolide(o, 'portail-tunnel');
        ajouter(objets, objets.slice(), f.x, f.z);
      }
    }

    yield 'tunnel';
    // Repères de freinage (3, 2, 1 barres) et murs de pneus avant les virages serrés.
    const virages = [];
    for (let i = 0; i < c.n; i++) {
      const k = Math.abs(c.courbure[i]);
      if (k > 1 / 95 && k >= Math.abs(c.courbure[(i + 1) % c.n]) && k >= Math.abs(c.courbure[(i - 1 + c.n) % c.n])) {
        if (!virages.length || i - virages[virages.length - 1].i > 60) virages.push({ i, sens: Math.sign(c.courbure[i]) });
      }
    }
    for (const v of virages) {
      const ext = -v.sens; // l'extérieur du virage
      let entree = v.i; while (Math.abs(c.courbure[((entree - 1) % c.n + c.n) % c.n]) > 1 / 400 && v.i - entree < 60) entree--;
      const nouveauRepere = reperes && reperes.virages.some(q => distanceRepere(c, q.debut, v.i * c.pas) <= q.longueur);
      for (const [metres, barres] of (nouveauRepere ? [] : [[150, 3], [100, 2], [50, 1]])) {
        const f = cadre(c, Math.round((entree * c.pas - metres) / c.pas)), yb = hauteurRoute(f, ext * w, w);
        const p = pointPlan(f, ext * (w + 3.2), yb), rot = capRot(f.a);
        // Tôle peinte patinée (mission du 6 décembre 2026) : matière 24 et ivoire délavé au lieu du
        // blanc aveuglant, en mode organique ; l'oracle historique garde la matière 16 et son blanc pur.
        // Tôle peinte écaillée (24.125) en mode organique et pied en aluminium brossé (.375) pour les repères de freinage.
        const objets = [{ shape: 'box', p: [p[0], p[1] + 1.3, p[2]], s: [.08, 1.5, 1.2], r: rot, mat: organique ? 24.125 : 16, color: organique ? [.78, .77, .72] : [.93, .93, .9] },
          { shape: 'cylinder', p: [p[0], p[1] + .3, p[2]], s: [.08, .6, .08], mat: .375, color: [.5, .5, .5] }];
        marquerSolide(objets[0], 'repere-freinage'); marquerSolide(objets[1], 'repere-freinage');
        for (let b = 0; b < barres; b++) objets.push({ shape: 'box', p: [p[0] - f.t[0] * .05, p[1] + .85 + b * .38, p[2] - f.t[2] * .05], s: [.03, .18, 1.0], r: rot, mat: 16, color: [.07, .07, .08] });
        ajouter(objets, [objets[0]], p[0], p[2]);
      }
      if (ovale) continue;
      // murs de pneus à l'extérieur, devant la glissière (sur route de col ouverte, jamais dans la zone de roulement)
      for (let j = -8; j <= 14; j += 2) {
        const f = cadre(c, v.i + j), limExt = (ext < 0 ? lim.G : lim.D)[f.i], L = limExt - .8;
        if (c.ouvert && L < w + 2.4) continue;
        const yb = hauteurRoute(f, ext * w, w) - .02 * (L - w);
        const objets = [];
        for (let e = 0; e < 3; e++) {
          const p = pointPlan(f, ext * (L - .1), yb + .14 + e * .27);
          objets.push({ shape: 'cylinder', collision: 'pneus', p, s: [.74, .26, .74], mat: 7, color: [.05, .05, .055], detail: 2 });
          objets.push({ shape: 'cylinder', collision: 'pneus', p: [p[0] + f.t[0] * .8, p[1], p[2] + f.t[2] * .8], s: [.74, .26, .74], mat: 7, color: e === 2 ? [.9, .9, .88] : [.05, .05, .055], detail: 2 });
        }
        ajouter(objets, [], objets[0].p[0], objets[0].p[2]);
      }
    }

    // Postes de commissaires, en alternance de côté.
    const poste = k => 220 + k * 460 + (hache(k, 11, g) - .5) * 80 - origineSF;
    const premierPoste = Math.max(0, Math.floor((origineSF - 260) / 460));
    for (let k = premierPoste, s = paysages ? poste(k) : 220; s < c.longueur - 150; k++, s = paysages ? poste(k) : s + 380 + r() * 160) {
      if (s < 0) continue;
      const cote = k % 2 ? 1 : -1;
      let f, p;
      // Au croisement, le bord de la branche haute peut tomber sur l'axe de la
      // route basse. Chercher un poste voisin dégagé avant de l'ancrer au sol.
      for (const deplacement of [0,-40,40,-80,80]) {
        const candidat = s+deplacement;
        if (c.ouvert && (candidat<0 || candidat>c.longueur)) continue;
        const cadrePoste=cadre(c,Math.round(candidat/c.pas)), L=(cote<0?lim.G:lim.D)[cadrePoste.i];
        // Le socle reste aussi au-delà de la jupe de quatre mètres du ruban.
        const position=pointPlan(cadrePoste,cote*(L+5.4),0), q=interroger(position[0],position[2],w+4,true);
        if (q.d<w+2.2 || dansReserve(position[0],position[2],2.1)) continue;
        f=cadrePoste; p=position; break;
      }
      if (!p) continue;
      const rot=capRot(f.a), solPoste=terrain.solRendu || terrain.sol;
      let bas=Infinity, haut=-Infinity;
      for (const dx of [-1.2,0,1.2]) for (const dz of [-1.1,0,1.1]) {
        const h=solPoste(p[0]+f.t[0]*dx+f.r[0]*dz,p[2]+f.t[2]*dx+f.r[2]*dz);
        bas=Math.min(bas,h); haut=Math.max(haut,h);
      }
      p[1]=haut+.035;
      const fondation={shape:'box',collision:'fondation-commissaires',p:[p[0],(bas-.12+p[1])/2,p[2]],s:[2.4,p[1]-bas+.12,2.2],r:rot,mat:MATIERES_PILOTES.beton,color:[.39,.38,.34],fondationCommissaires:true};
      ajouter([fondation,{ shape: 'box', collision: 'cabane', p: [p[0], p[1] + 1.1, p[2]], s: [2.2, 2.2, 2], r: rot, mat: 13.6, color: [.92, .9, .84] },
        { shape: 'box', collision: 'toit', p: [p[0], p[1] + 2.3, p[2]], s: [2.6, .2, 2.4], r: rot, mat: 16, color: [.9, .42, .06] },
        // Aluminium brossé (.375) pour le mât de drapeau des postes de commissaires.
        { shape: 'cylinder', collision: 'pilier', p: [p[0] + 1.3, p[1] + 2.2, p[2]], s: [.05, 4.4, .05], mat: .375, color: [.6, .6, .6] },
        { shape: 'box', p: [p[0] + 1.3, p[1] + 4.0, p[2] + .45], s: [.02, .55, .8], r: rot, mat: 16, color: [.95, .78, .08] }], [], p[0], p[2]);
      if (architecture) architecture.maisons.push({ x: p[0], sol: p[1], z: p[2], a: f.a + (cote < 0 ? Math.PI : 0), l: 2.2, w: 2, h: 2.2, cabane: true, graine: c.graine });
    }

    // Ligne droite principale : grille, ligne d'arrivée, portique des feux, tribunes et bâtiment des stands.
    const f0 = cadre(c, 0), rot0 = capRot(f0.a);
    const objetsDepart = [], loinDepart = [];
    for (let k = 0; k < 12; k++) for (let rg = 0; rg < 2; rg++) {
      const d = -w + .3 + (k + .5) * (2 * w - .6) / 12, s = (rg - .5) * 1.1;
      const p = [f0.x + f0.r[0] * d + f0.t[0] * s, hauteurRoute(f0, d, w) + .012, f0.z + f0.r[2] * d + f0.t[2] * s];
      objetsDepart.push({ shape: 'box', p, s: [1.1, .024, (2 * w - .6) / 12], r: rot0, mat: MATIERES_PILOTES.asphalte, color: (k + rg) % 2 ? [.07, .07, .075] : [.9, .9, .88] });
    }
    for (let k = 0; k < 12; k++) {
      const i = B.circuit.abscisseGrille(c, k) / c.pas;
      const f = c.partition === 'ovale-des-forges' ? cadreOuvrage(c, i) : cadre(c, Math.round(i));
      const d = k % 2 ? 2.4 : -2.4, rot = capRot(f.a);
      const p = [f.x + f.r[0] * d, hauteurRoute(f, d, w) + .012, f.z + f.r[2] * d];
      objetsDepart.push({ shape: 'box', p: [p[0] + f.t[0] * 2.4, p[1], p[2] + f.t[2] * 2.4], s: [.22, .024, 2.2], r: rot, mat: MATIERES_PILOTES.asphalte, color: [.88, .88, .85] });
      objetsDepart.push({ shape: 'box', p: [p[0] + f.t[0] * 1.6, p[1], p[2] + f.t[2] * 1.6 + 0], s: [1.6, .024, .16], r: rot, mat: MATIERES_PILOTES.asphalte, color: [.88, .88, .85] });
    }
    // portique des feux, au-dessus de la ligne
    const yP = hauteurRoute(f0, 0, w), portique = { feux: [], cap: f0.a };
    // Aluminium brossé (.375) pour les montants et la traverse du portique des feux de départ.
    for (const cote of [-1, 1]) {
      const p = pointPlan(f0, cote * (w + 1.6), yP);
      objetsDepart.push({ shape: 'box', collision: 'pilier', p: [p[0], p[1] + 3.6, p[2]], s: [.5, 7.2, .5], r: rot0, mat: .375, color: [.22, .24, .26] });
      loinDepart.push(objetsDepart[objetsDepart.length - 1]);
    }
    const poutre = { shape: 'box', collision: 'poutre', p: [f0.x, yP + 7.4, f0.z], s: [.7, .9, 2 * w + 3.8], r: rot0, mat: .375, color: [.18, .2, .22] };
    objetsDepart.push(poutre); loinDepart.push(poutre);
    objetsDepart.push({ shape: 'box', p: [f0.x - f0.t[0] * .36, yP + 7.4, f0.z - f0.t[2] * .36], s: [.04, .5, 2 * w + 3.6], r: rot0, mat: 16, color: [.92, .92, .9] });
    for (let k = 0; k < 5; k++) {
      const d = (k - 2) * 1.25, p = [f0.x + f0.r[0] * d - f0.t[0] * .42, yP + 6.95, f0.z + f0.r[2] * d - f0.t[2] * .42];
      objetsDepart.push({ shape: 'box', p: [p[0] + f0.t[0] * .05, p[1], p[2] + f0.t[2] * .05], s: [.12, .78, .78], r: rot0, mat: 7, color: [.03, .03, .035] });
      portique.feux.push([p[0] - f0.t[0] * .03, p[1], p[2] - f0.t[2] * .03]);
    }
    if (!origineSF) {
      for (const o of objetsDepart) lotDe(0, 0, 0).objets.push(o);
      for (const o of loinDepart) lotDe(0, 0, 0).loin.push(o);
    } else portique.feux.length = 0;
    // Route sans fin : portiques 3D visibles aux checkpoints (style Hang-On / OutRun),
    // avec piliers ancrés au terrain réel, bandeau LED ambre/or et bande peinte sur la chaussée.
    if (c.checkpointsSansFin?.length) {
      for (const cp of c.checkpointsSansFin) {
        if (!(cp.s > 8 && cp.s < c.longueur - 8)) continue;
        const fc = cadre(c, Math.round(cp.s / c.pas)), rotC = capRot(fc.a), yC = hauteurRoute(fc, 0, w);
        const lotCp = lotDe(fc.x, fc.z, fc.i), ob = [], ln = [];
        const pieds = [];
        for (const cote of [-1, 1]) {
          const distance = w + 1.8, p = pointPlan(fc, cote * distance, yC);
          pieds.push(cote * distance);
          const ySol = terrain ? Math.min(yC, terrain.sol(p[0], p[2])) - .4 : yC - .4;
          const haut = (yC + 6.8) - ySol;
          // Aluminium brossé (.375) pour les piliers et la poutre des portiques de contrôle de la Route sans fin.
          const pil = { shape: 'box', collision: 'pilier', p: [p[0], ySol + haut / 2, p[2]], s: [.55, haut, .55], r: rotC, mat: .375, color: [.16, .19, .23] };
          const bague = { shape: 'box', p: [p[0], yC + 2.6, p[2]], s: [.66, .42, .66], r: rotC, mat: 16, color: [.98, .72, .12] };
          ob.push(pil, bague); ln.push(pil, bague);
        }
        const portee = pieds[1] - pieds[0], centre = pointPlan(fc, (pieds[0] + pieds[1]) / 2, yC + 6.9);
        const poutreCp = { shape: 'box', collision: 'poutre', p: centre, s: [.78, 1.05, portee + .7], r: rotC, mat: .375, color: [.11, .14, .18] };
        const ledAv = { shape: 'box', p: [centre[0] - fc.t[0] * .42, centre[1], centre[2] - fc.t[2] * .42], s: [.06, .62, portee + .2], r: rotC, mat: 16, color: [.98, .74, .14] };
        const ledAr = { shape: 'box', p: [centre[0] + fc.t[0] * .42, centre[1], centre[2] + fc.t[2] * .42], s: [.06, .62, portee + .2], r: rotC, mat: 16, color: [.24, .92, .56] };
        ob.push(poutreCp, ledAv, ledAr); ln.push(poutreCp, ledAv);
        for (let k = 0; k < 10; k++) {
          const d = -w + .4 + (k + .5) * (2 * w - .8) / 10;
          const p = [fc.x + fc.r[0] * d, hauteurRoute(fc, d, w) + .016, fc.z + fc.r[2] * d];
          ob.push({ shape: 'box', p, s: [.85, .024, (2 * w - .8) / 10], r: rotC, mat: MATIERES_PILOTES.asphalte, color: k % 2 ? [.96, .74, .14] : [.10, .12, .15] });
        }
        lotCp.objets.push(...ob); lotCp.loin.push(...ln);
      }
    }
    // tribunes à gauche, stands à droite, le long de la ligne droite (absentes loin du départ en Route sans fin)
    const estMarseille = c.id === 'marseille';
    const { candidats, gradins: amenagement } = planGradins(c);
    if (ovale) ovale.asseoir(amenagement,terrain);
    // public.js : la description des gradins, pour y asseoir de vrais spectateurs (options.public)
    const gradins = options.public && !(c.sansFinFenetre?.k0 > 0) ? amenagement : null;
    if (!estMarseille && !(c.sansFinFenetre?.k0 > 0)) {
      for (const { f, t, disponible } of candidats) {
        const objets = [], loin = [];
        // Le tirage des silhouettes reste identique pour les éléments suivants du décor.
        // Laine tricotée des silhouettes en altitude et au Baïkal, indépendante de la saison. La foule animée gère ses bonnets à part.
        const matPublic = th.matieres && (c.theme === 'montagne' || c.theme === 'baikal') ? 18.375 : 18;
        tribune(objets, loin, f, t, r, !!gradins, organique, matPublic);
        if (!disponible) continue;
        if (Sstand) {
          for (const o of objets) emprisesVerifiees.add(o);
          for (const o of loin) emprisesVerifiees.add(o);
        }
        const l = lotDe(f.x, f.z, f.i); l.objets.push(...objets); l.loin.push(...loin);
      }
      for (const { s } of amenagement.stands) {
        const f = cadre(c, Math.round(s / c.pas)), objets = [], loin = [];
        if (architecture) {
          const site = { x: f.x, z: f.z, sol: hauteurRoute(f, w, w) - .2, a: f.a, demiRoute: w, longueur: 60, graine: c.graine, s };
          const batiment = B.batiments.stands(site, { detail: qualite !== 'low', patine: organique });
          objets.push(...batiment.objets); loin.push(...batiment.loin); architecture.stands.push(site);
        } else batimentStands(objets, loin, f, w, 1, 60, th.matieres);
        const l = lotDe(f.x, f.z, f.i); l.objets.push(...objets); l.loin.push(...loin);
      }

      // Passerelle au-dessus de la piste, sur une portion presque droite au milieu du tour.
      for (let essai = 0; !ovale && essai < 200; essai++) {
        const i = Math.floor((.45 + essai * .002) * (paysages ? paysages[0].c.n : c.n));
        if (Math.abs(c.courbure[i]) > 1 / 600) continue;
        const f = cadre(c, i), L = Math.min(lim.G[i], lim.D[i]) + 1, y = hauteurRoute(f, 0, w), rot = capRot(f.a), objets = [];
        // Béton banché (22.375) pour les piles et le tablier de la passerelle béton au-dessus de la piste.
        for (const cote of [-1, 1]) { const p = pointPlan(f, cote * L, y); objets.push({ shape: 'box', collision: 'pilier', p: [p[0], y + 3.4, p[2]], s: [1.4, 6.8, 1.4], r: rot, mat: 22.375, color: [.7, .7, .68] }); }
        objets.push({ shape: 'box', collision: 'poutre', p: [f.x, y + 7.2, f.z], s: [2.6, 1.0, 2 * L + 1.4], r: rot, mat: 22.375, color: [.74, .74, .72] });
        const coul = pubFanee(PUBLICITES[Math.floor(r() * PUBLICITES.length)], organique);
        for (const sens of [-1, 1]) objets.push({ shape: 'box', p: [f.x + f.t[0] * sens * 1.32, y + 7.2, f.z + f.t[2] * sens * 1.32], s: [.05, .8, 2 * L], r: rot, mat: 16, color: coul });
        const l = lotDe(f.x, f.z, i); l.objets.push(...objets); l.loin.push(...objets);
        break;
      }
    }

    yield 'amenagements';
    // Les candidats historiques restent bornés et gardent leur hasard propre. Le champ de boisement
    // laisse des trouées, indépendamment du côté de route ; un arbre absent n'a pas de solide résiduel.
    const positionsArbres = [], sourcesFeuilles = [];
    const saisonA = (x, z) => terrain.saisonSecondaire && terrain.partSecondaire?.(x, z) >= .5 ? terrain.saisonSecondaire : saison;
    const habitatArbre = {};
    // Moyenne et Fine : chaque arbre retenu est aussi rangé dans sa case d'arbres, qui deviendra son lot d'image
    // (voir lotsImage). Les lots historiques le gardent : solides et masques d'herbe n'en dépendent pas.
    const casesArbres = qualite === 'low' && qualiteArbres === 'low' ? null : new Map(), objetsArbres = new Set();
    function rangerArbre(objets, loin, x, z) {
      const cle = Math.floor(x / CASE_ARBRES) + ',' + Math.floor(z / CASE_ARBRES);
      let l = casesArbres.get(cle); if (!l) casesArbres.set(cle, l = { objets: [], loin: [] });
      for (const o of objets) { l.objets.push(o); objetsArbres.add(o); }
      for (const o of loin) { l.loin.push(o); objetsArbres.add(o); }
      // La version lointaine se montre dès 80 m de la sphère de la case sur une toile de 1 080 pixels (plus près sur
      // une toile plus basse), où le tronc d'écorce fait encore quelques pixels de large : elle le garde, allégé
      // (même pose, même matière, même couleur, aucune collision).
      // Cap-Séquoia met déjà son tronc géant dans la version lointaine ; un arbre en blobs n'a pas d'écorce.
      const tronc = objets.find(o => o.collision === 'tronc');
      if (B.botanique && B.botanique.TRONC_LOINTAIN && tronc && !objets.some(o => o.boisArbre) && Math.floor(tronc.mat) === 26 && !loin.includes(tronc))
        l.loin.push({ shape: B.botanique.TRONC_LOINTAIN, p: tronc.p.slice(), s: tronc.s.slice(), r: tronc.r.slice(), mat: tronc.mat, color: tronc.color.slice() });
    }
    function saisonArbre(objets, loin, x, z, essence = th.essence, solSource = null, paysage = null, habitatLu = false) {
      const saisonArbreLocale = paysage ? paysage.saison : saisonA(x, z);
      let pied, h, sol;
      if (saisonArbreLocale) {
        pied = objets.find(o => o.collision === 'tronc'); h = pied.s[1] / .84; sol = pied.p[1] - h * .42 + .2;
      }
      const milieu = paysage ? paysage.ecologie : ecologie;
      if (milieu && !habitatLu) milieu.echantillonner(x, z, habitatArbre);
      // Forêt basse mêlée aux conifères : choix spatial stable, indépendant de la saison et du hasard
      // historique. Le tronc solide conserve exactement sa position et ses dimensions. Au-dessus de
      // la bande basse, seuls les conifères historiques restent ; aucun arbre n'est ajouté au col.
      if (saisonArbreLocale && (paysage?.th || th).montagnes && B.botanique && sol < 120
        && hache(Math.round(x * 8), Math.round(z * 8), g + 541) < .48 * (1 - lisse(70, 120, sol))) {
        essence = 'feuillu';
        const vert = [.17, .31, .09].map(v => v * (.90 + .20 * hache(Math.round(x), Math.round(z), g + 547)));
        habiller(objets, loin, essence, qualiteArbres, h, pied.r[0], vert);
      }
      const nu = !!(saisonArbreLocale && saisonArbreLocale.id === 'hiver' && !(terrain.saisonSecondaire && saisonArbreLocale.theme === 'cote') && essence === 'feuillu' && B.botanique);
      // La chute des feuilles conserve le même squelette et la même pose, y compris dans les allées.
      if (nu) {
        const fourche = objets.findIndex(o => o.shape === B.botanique.RAMURE_ALLEE);
        if (fourche >= 0) objets.splice(fourche, 1);
        const detailNu = objets.some(o => o.collision !== 'tronc' && o.shape !== B.botanique.COURONNE_ALLEE && o.shape.startsWith('arbre-')) ? qualiteArbres : 'low';
        habiller(objets, loin, essence, detailNu, h, pied.r[0], pied.color, true);
      }
      if (!saisonArbreLocale && !th.baikal) {
        function marquer(o) {
          if (o.collision === 'tronc' || couronneArbre(o)) {
            Object.defineProperty(o, 'essenceArbre', {value:essence});
            Object.defineProperty(o, 'partieArbre', {value:o.collision === 'tronc' ? 'tronc' : o.boisArbre ? 'bois' : 'feuillage'});
          }
        }
        for (const o of objets) marquer(o);
        for (const o of loin) if (!o.partieArbre) marquer(o);
        return;
      }
      const parties = new Set(objets.concat(loin));
      if (saisonArbreLocale) {
        for (const o of parties) if (!nu && couronneArbre(o) && !o.boisArbre && o.color) {
          o.color = B.saisons.teinte(saisonArbreLocale, essence === 'feuillu' ? 'feuillage-caduque' : 'feuillage-persistant', o.color, o.p[0], o.p[2], ecologie ? habitatArbre : null);
        }
        if (saisonArbreLocale.feuilles && essence === 'feuillu') {
          sourcesFeuilles.push({ x, y: sol + h * .78, z, rayon: h * .36, sol: solSource ?? sol });
        }
      }
      for (const o of parties) if (o.collision === 'tronc' || couronneArbre(o)) {
        Object.defineProperty(o, 'essenceArbre', { value: essence });
        Object.defineProperty(o, 'partieArbre', { value: o.collision === 'tronc' ? 'tronc' : nu ? 'branches' : o.boisArbre ? 'bois' : 'feuillage' });
      }
      if (th.baikal) for (const o of parties) if (o.essenceArbre) {
        Object.defineProperty(o, 'essenceBaikal', { value: essence });
        if ((o.collision === 'tronc' || o.boisArbre) && essence === 'feuillu') o.color = [.70, .72, .65];
      }
    }
    function retenirArbre(objets, loin, x, z, essence = th.essence, paysage = null, procheConnu = null) {
      if (dansReserve(x,z,5)) return;
      if (pontFjord) {
        const dx = x-pontFjord.f.x, dz = z-pontFjord.f.z;
        if (Math.abs(dx*pontFjord.tx+dz*pontFjord.tz) < pontFjord.demi+10 &&
            Math.abs(dz*pontFjord.tx-dx*pontFjord.tz) < c.limite+14) return;
      }
      if (terrain.niveauEauA && Number.isFinite(terrain.niveauEauA(x,z))) return;
      if (maisonsBaikal && maisonsBaikal.some(m => Math.hypot(m.x - x, m.z - z) < 18)) return;
      const milieu = paysage ? paysage.ecologie : ecologie;
      const richesse = milieu ? milieu.echantillonner(x, z, habitatArbre).boisement : 1;
      if (!(paysage?.th || th).pacifique && (richesse < .08 || hache(Math.round(x * 8), Math.round(z * 8), g + 337) > richesse)) return;
      saisonArbre(objets, loin, x, z, essence, null, paysage, true);
      ajouter(objets, loin, x, z, procheConnu); positionsArbres.push([x, z]);
      if (casesArbres) rangerArbre(objets, loin, x, z);
    }
    const distanceDepart = i => c.sansFinFenetre ? c.sansFinFenetre.sOrigine + i*c.pas : Math.abs(B.circuit.ecart(c, 0, i*c.pas));
    if (paysages) {
      for (const p of paysages) yield* peupler(p.c, p.th, p.g, p.r, p.ecologie, p.bornes, p);
    } else yield* peupler(c, th, g, r, ecologie, terrain.bornes, null);

    function* peupler(c, th, g, r, ecologie, bornes, paysage) {
      const arbresAvant = positionsArbres.length;
      let nombre = 0;
      const denseArbres = organique && qualite !== 'low' && options.arbres === undefined;
      const baseMaxArbres = ovale || estMarseille || th.volcanique || th.aride || th.pacifique ? 0
        : options.arbres === undefined ? (th.karstique ? (denseArbres ? 460 : 160) : (denseArbres ? 4400 : 2600)) : options.arbres;
      const plafondArbres = decorCinema && options.arbres === undefined ? Math.min(baseMaxArbres, th.karstique ? 260 : 1400) : baseMaxArbres;
      const MAX = paysage ? Math.min(plafondArbres, denseArbres ? 550 : 320) : plafondArbres;
      // Le budget réduit du nouveau biome est distribué sur tout le tour, sans remplir seulement le départ.
      const pasArbres = th.karstique ? Math.max(denseArbres ? 4 : 7, Math.ceil(c.n / (denseArbres ? 180 : 72))) : (denseArbres ? 4 : 7);
      const minDistArbre = denseArbres ? 19 : 30;
      const rayonDepartArbre = denseArbres ? 180 : 320, distDepartArbre = denseArbres ? 44 : 90;
      let limiteArbres = cadence ? performance.now() + cadence.budget : 0;
      for (let i = 0; i < c.n && nombre < MAX; i += pasArbres) {   // historique : un plan par 14 m de piste (8 m en mode dense)
        if (cadence && performance.now() >= limiteArbres) {
          yield 'arbres-bords';
          limiteArbres = performance.now() + cadence.budget;
        }
        const f = cadre(c, i);
        for (const cote of [-1, 1]) {
          for (let essai = 0; essai < 3; essai++) {        // si la place est prise (eau, roche, tribunes), on tente une autre distance
            const t = hache(i * 3 + essai, cote + 5, g + 57), d = (denseArbres ? (decorCinema ? 20 : 21) : 40) + t * (decorCinema ? 82 : (denseArbres ? 135 : 150));
            const glisse = (hache(i, cote + essai + 7, g + 71) - .5) * 12;
            const p = pointPlan(f, cote * d, 0), jx = p[0] + f.t[0] * glisse, jz = p[2] + f.t[2] * glisse;
            const q = interroger(jx, jz, 120, true);
            const dist = q.i < 0 ? 999 : q.d;
            if (dist < minDistArbre || (q.i >= 0 && dist < 48 && sousTunnel(q.i))) continue;
            if (q.i >= 0 && distanceDepart(q.i) < rayonDepartArbre && dist < distDepartArbre) continue;
            const y = terrain.sol(jx, jz);
            if (th.eau !== undefined && y < th.eau + 2.5) continue;
            if (th.montagnes && y > (denseArbres ? 310 : 160)) continue;
            const objets = [], loin = [];
            const essence = th.baikal ? B.baikal.essence(terrain.paysageBaikal, jx, jz) : th.essence;
            arbre(objets, loin, jx, y - .2, jz, essence, r, qualiteArbres);
            retenirArbre(objets, loin, jx, jz, essence, paysage, q); nombre++;
            break;
          }
        }
      }
      const [bx0, bz0, bx1, bz1] = bornes, PAS_A = denseArbres ? 9 : 11;
      for (let z = bz0 + 40; z < bz1 - 40 && nombre < MAX; z += PAS_A) {
        if (cadence && performance.now() >= limiteArbres) {
          yield 'arbres-terrain';
          limiteArbres = performance.now() + cadence.budget;
        }
        for (let x = bx0 + 40; x < bx1 - 40 && nombre < MAX; x += PAS_A) {
          const jx = x + (hache(x, z, g) - .5) * PAS_A * .9, jz = z + (hache(z, x, g + 1) - .5) * PAS_A * .9;
          const q = interroger(jx, jz, 120, true);
          const dist = q.i < 0 ? 999 : q.d;
          if (dist < minDistArbre || dist > 460 || (q.i >= 0 && dist < 48 && sousTunnel(q.i))) continue;
          const tache = fbm(jx / 210, jz / 210, g + 21, 3);
          const seuil = 1 - (denseArbres ? Math.min(.88, th.densite + .18) : th.densite) + lisse(minDistArbre, 60, dist) * -.08 + lisse(200, 460, dist) * .12;
          if (tache < seuil) continue;
          const y = terrain.sol(jx, jz);
          if (th.eau !== undefined && y < th.eau + 2.5) continue;
          if (th.montagnes && y > (denseArbres ? 310 : 160)) continue;
          if (q.i >= 0 && distanceDepart(q.i) < rayonDepartArbre && dist < distDepartArbre) continue; // abords des tribunes et des stands
          const objets = [], loin = [];
          const essence = th.baikal ? B.baikal.essence(terrain.paysageBaikal, jx, jz) : th.essence;
          arbre(objets, loin, jx, y - .2, jz, essence, r, qualiteArbres);
          retenirArbre(objets, loin, jx, jz, essence, paysage, q); nombre++;
        }
      }

      if (th.pacifique) {
        // Bosquets irréguliers de grands conifères, séparés par de vraies clairières. Un hasard dédié
        // garde les barrières et les autres décors indépendants de ce budget ; aucune recherche par image.
        const foretR = alea(g ^ 0x5d83e7a1);
        const plafond = options.arbres === undefined ? (denseArbres ? 920 : 320) : Math.max(0, Math.min(320, Math.floor(options.arbres)));
        const nbBosquets = denseArbres ? 220 : 100;
        for (let bosquet = 0; bosquet < nbBosquets && positionsArbres.length - arbresAvant < plafond; bosquet++) {
          const f = cadre(c, Math.floor(foretR() * c.n)), cote = foretR() < .5 ? -1 : 1;
          const centre = pointPlan(f, cote * ((denseArbres ? 30 : 80) + foretR() * 320), 0);
          const cx = centre[0] + (foretR() - .5) * 85, cz = centre[2] + (foretR() - .5) * 85;
          if (ecologie && ecologie.echantillonner(cx, cz, habitatArbre).boisement < (denseArbres ? .10 : .19)) continue;
          const orientation = foretR() * Math.PI, rx = 23 + foretR() * 38, rz = 18 + foretR() * 28;
          const sujets = (denseArbres ? 12 : 9) + Math.floor(foretR() * 14);
          for (let j = 0; j < sujets && positionsArbres.length - arbresAvant < plafond; j++) {
            const a = foretR() * Math.PI * 2, rayon = Math.sqrt(foretR());
            const u = Math.cos(a) * rx * rayon, v = Math.sin(a) * rz * rayon;
            const x = cx + u * Math.cos(orientation) - v * Math.sin(orientation), z = cz + u * Math.sin(orientation) + v * Math.cos(orientation);
            const q = interroger(x, z, 160);
            if (q.i >= 0 && (q.d < (denseArbres ? 22 : 42) || (distanceDepart(q.i) < (denseArbres ? 190 : 330) && q.d < (denseArbres ? 46 : 108)))) continue;
            const y = terrain.sol(x, z);
            if (y < th.eau + 20 || Math.max(Math.abs(terrain.sol(x + 8, z) - terrain.sol(x - 8, z)),
              Math.abs(terrain.sol(x, z + 8) - terrain.sol(x, z - 8))) > 9) continue;
            if (positionsArbres.some(p => Math.hypot(p[0] - x, p[1] - z) < 7)) continue;
            const objets = [], loin = [], pied = y - .35;
            arbre(objets, loin, x, pied, z, 'conifere', foretR, qualiteArbres);
            // Le tronc géant reste visible au loin : la couronne ne doit jamais flotter après la bascule de détail.
            const tronc = objets.find(o => o.collision === 'tronc');
            if (tronc) loin.push(tronc);
            const taille = 2.8 + foretR() * .5;
            // La silhouette et le tronc solide grandissent ensemble ; les LOD gardent la même emprise.
            for (const o of new Set(objets.concat(loin))) {
              o.p = [x + (o.p[0] - x) * taille, pied + (o.p[1] - pied) * taille, z + (o.p[2] - z) * taille];
              o.s = o.s.map(v => v * taille);
              if (o.collision === 'tronc') { o.s[0] *= 1.3; o.s[2] *= 1.3; o.color = [.34, .17, .085]; }
              else if (o.boisArbre) o.color = [.34, .17, .085];
              else if (o.color) o.color = [o.color[0] * .80, o.color[1] * .90, o.color[2] * 1.20];
            }
            retenirArbre(objets, loin, x, z, th.essence, paysage);
          }
        }
        // Écueils et rochers côtiers irréguliers, enfouis sous toute leur emprise. Les falaises principales
        // sont déjà dans les nappes ; ces quelques solides conservent leur silhouette au loin.
        const rocheR = alea(g ^ 0x2fd76c89);
        for (let k = 0; k < 90; k++) {
          const f = cadre(c, Math.floor(rocheR() * c.n)), p = pointPlan(f, (rocheR() < .5 ? -1 : 1) * (95 + rocheR() * 390), 0);
          const x = p[0], z = p[2], y = terrain.sol(x, z);
          if (y < th.eau - 9 || y > th.eau + 40) continue;
          const largeur = 4 + rocheR() * 8, profondeur = 3 + rocheR() * 8, h = 4 + rocheR() * 10, a = rocheR() * Math.PI;
          const q = interroger(x, z, 200), rayon = Math.hypot(largeur, profondeur) / 2;
          if (q.i >= 0 && (q.d < w + 30 + rayon || (distanceDepart(q.i) < 330 && q.d < 108))) continue;
          let bas = y - .7;
          for (const dx of [-largeur / 2, largeur / 2]) for (const dz of [-profondeur / 2, profondeur / 2]) {
            bas = Math.min(bas, terrain.sol(x + dx * Math.cos(a) + dz * Math.sin(a), z - dx * Math.sin(a) + dz * Math.cos(a)) - .4);
          }
          if (bas + h < th.eau + .6) continue;
          const formePac = organique ? B.lieux.rocherPour('pacifique', (g ^ Math.imul(k + 1, 997)) >>> 0) : 'bevel';
          const objets = [{ shape: formePac, collision: 'roche', p: [x, bas + h * .5, z], s: [largeur, h, profondeur], r: [0, a, 0], mat: 9, color: varier(th.roche, rocheR, .35) }];
          ajouter(objets, objets, x, z);
        }
      }

      yield 'arbres';
      // Repères lointains selon le thème : phare et cabanons sur la côte, chalets en montagne, fermes en forêt.
      const villages = ovale || estMarseille || th.volcanique || th.aride || th.karstique || th.pacifique ? 0 : paysage ? 1 : th.eau !== undefined ? 3 : 4;
      for (let v = 0; v < villages; v++) {
        for (let essai = 0; essai < 40; essai++) {
          const x = bx0 + 200 + r() * (bx1 - bx0 - 400), z = bz0 + 200 + r() * (bz1 - bz0 - 400), q = interroger(x, z, 300);
          if (q.i >= 0 && q.d < 140) continue;
          const y = terrain.sol(x, z);
          if (th.eau !== undefined && y < th.eau + 3) continue;
          if (th.montagnes && y > 140) continue;
          const objets = [], a = r() * Math.PI;
          for (let m = 0; m < 6 + Math.floor(r() * 6); m++) {
            const mx = x + (r() - .5) * 70, mz = z + (r() - .5) * 70, my = terrain.sol(mx, mz), lx = 7 + r() * 6, lz = 6 + r() * 4, h = 4 + r() * 3;
            const enduit = th.montagnes ? [.55, .42, .30] : [.88, .84, .76];
            const matMur = 13.1 + r() * .3;
            if (organique) {
              // Ancrage réel sur pente (zéro chalet flottant sur les contreforts alpins).
              const c0 = terrain.sol(mx - lx * .5, mz - lz * .5), c1 = terrain.sol(mx + lx * .5, mz - lz * .5);
              const c2 = terrain.sol(mx - lx * .5, mz + lz * .5), c3 = terrain.sol(mx + lx * .5, mz + lz * .5);
              const yBas = Math.min(my, c0, c1, c2, c3), yHaut = Math.max(my, c0, c1, c2, c3);
              if (yHaut - yBas > 3.6) continue;
              const hSocle = Math.max(1.2, (my - yBas) + 1.1);
              objets.push({ shape: 'box', p: [mx, my - hSocle * .5, mz], s: [lx + .3, hSocle, lz + .3], r: [0, a, 0], mat: 23.125, color: [.34, .33, .31] });
            }
            objets.push({ shape: 'box', p: [mx, my + h / 2 - .3, mz], s: [lx, h, lz], r: [0, a, 0], mat: matMur, color: enduit });
            // deux pans de toit inclinés de 0,5 rad autour de l'axe long de la maison (rotation Ry(a)·Rx(±0,5))
            const ez = [Math.sin(a), 0, Math.cos(a)];
            // Ardoise (23.875) sur les toitures sombres de montagne et tuiles plates (23.75) sur les maisons de village ailleurs.
            for (const sens of [-1, 1]) objets.push({ shape: 'box', p: [mx + ez[0] * sens * lz * .25, my + h - .3 + lz * .14, mz + ez[2] * sens * lz * .25], s: [lx + .6, .22, lz * .6], r: [sens * .5, a, 0], mat: th.montagnes ? 23.875 : 23.75, color: th.montagnes ? [.30, .20, .14] : [.62, .26, .14] });
            if (architecture) architecture.maisons.push({ x: mx, z: mz, sol: my - .3, a: -a, l: lx, w: lz, h, enduit, theme: c.theme, graine: c.graine });
          }
          if (th.eau !== undefined && v === 0) {
            objets.push({ shape: 'cylinder', p: [x, y + 11, z], s: [3, 22, 3], mat: 16, color: [.94, .94, .9] });
            for (let b = 0; b < 3; b++) objets.push({ shape: 'cylinder', p: [x, y + 4 + b * 7, z], s: [3.08, 2.2, 3.08], mat: 16, color: [.8, .1, .08] });
            objets.push({ shape: 'cylinder', p: [x, y + 23, z], s: [2.2, 2, 2.2], mat: 5, color: [1, .8, .4], emissive: .5 });
          }
          for (const o of objets) marquerSolide(o, 'batiment-lointain');
          const l = lotDe(x, z, -1); l.objets.push(...objets); l.loin.push(...objets);
          break;
        }
      }
      // Rochers en montagne : en mode organique, ancrage sur le coin le plus bas pour zéro bloc flottant sur pente.
      if (th.montagnes) for (let k = 0; k < 160; k++) {
        // Une fenêtre peut gagner des arbres ou des maisons sur son autre extrémité.
        // Chaque roche garde donc sa propre graine absolue sur la Route sans fin.
        const tirerRoche=paysage?alea(g ^ Math.imul(k+1, 0x134ac5b)):r;
        const x = bx0 + tirerRoche() * (bx1 - bx0), z = bz0 + tirerRoche() * (bz1 - bz0), q = interroger(x, z, 200);
        if (q.i >= 0 && q.d < 34) continue;
        const y = terrain.sol(x, z), t = 2 + tirerRoche() * 7;
        const fM = tirerRoche() < .5 ? 'octa' : 'sphere';
        const shapeM = organique ? B.lieux.rocherPour('montagne', (g ^ Math.imul(k + 1, 1319)) >>> 0) : fM;
        const sx = t * (1 + tirerRoche()), sz = t * (1 + tirerRoche());
        const rx = tirerRoche(), ry = tirerRoche() * 6, rz = tirerRoche();
        if (organique) {
          const yBas = Math.min(y, terrain.sol(x - sx * .45, z - sz * .45), terrain.sol(x + sx * .45, z - sz * .45),
            terrain.sol(x - sx * .45, z + sz * .45), terrain.sol(x + sx * .45, z + sz * .45));
          const teinteR = varier(th.roche, tirerRoche, .35);
          ajouter([{ shape: shapeM, p: [x, yBas + t * .22, z], s: [sx, t * 1.15, sz], r: [rx * .25, ry, rz * .25], mat: CALCAIRE, color: teinteR }], [], x, z);
        } else {
          ajouter([{ shape: shapeM, p: [x, y + t * .2, z], s: [sx, t, sz], r: [rx, ry, rz], mat: 9, color: th.roche }], [], x, z);
        }
      }
      // Basalte en poches irrégulières : silhouettes conservées au loin, une seule construction par circuit.
      if (th.volcanique) {
        const rocheR = alea(g ^ 0x6a41b391);
        for (let k = 0; k < 120; k++) {
          const f = cadre(c, Math.floor(rocheR() * c.n)), cote = rocheR() < .5 ? -1 : 1;
          const p = pointPlan(f, cote * (46 + rocheR() * 210), 0), objets = [], nombre = 2 + Math.floor(rocheR() * 4);
          for (let j = 0; j < nombre; j++) {
            const x = p[0] + (rocheR() - .5) * 22, z = p[2] + (rocheR() - .5) * 22;
            const q = interroger(x, z, 160), largeur = 1.6 + rocheR() * 4.2, hauteur = 2 + rocheR() * 7;
            // Vérifier aussi l'autre côté d'une épingle et les stands, pas seulement le décalage du candidat.
            if (q.i >= 0 && (q.d < 35 + largeur || (distanceDepart(q.i) < 330 && q.d < 100))) continue;
            const y = terrain.sol(x, z), a = rocheR() * Math.PI, couleur = varier(th.roche, rocheR, .5), mousse = .38 + rocheR() * .4;
            if (organique) {
              const formeV = B.lieux.rocherPour('islande', (g ^ Math.imul(k * 7 + j + 1, 2654435761)) >>> 0);
              const lOrg = largeur * 1.35, hOrg = hauteur * .82;
              objets.push({ shape: formeV, collision: 'roche', p: [x, y + hOrg * .38, z], s: [lOrg, hOrg, lOrg * .86], r: [0, a, 0], mat: CALCAIRE, color: couleur });
              objets.push({ shape: 'bitume-lieu-rocher-volcan', p: [x, y + hOrg * .68, z], s: [lOrg * .82, hOrg * .32, lOrg * .72], r: [0, a + .4, 0], mat: saison && saison.neige ? 3 : 25,
                color: saison && saison.neige ? [.90, .93, .96] : melange(couleur, th.herbe, mousse) });
            } else {
              objets.push({ shape: 'box', collision: 'roche', p: [x, y + hauteur * .44, z], s: [largeur, hauteur, largeur * .78], r: [0, a, 0], mat: 9, color: couleur });
              // Un sommet bas, moussu ou enneigé, laisse les flancs de basalte noirs même en hiver.
              objets.push({ shape: 'box', p: [x, y + hauteur * .94 + .035, z], s: [largeur, .07, largeur * .78], r: [0, a, 0], mat: saison && saison.neige ? 3 : 8,
                color: saison && saison.neige ? [.90, .93, .96] : melange(couleur, th.herbe, mousse) });
            }
          }
          if (objets.length) ajouter(objets, objets, p[0], p[2]);
        }
      }
      // Grès érodé en poches : en mode organique, buttes et rochers asymétriques texturés (zéro pyramide symétrique).
      if (th.aride) {
        const rocheR = alea(g ^ 0xa5139d6b);
        for (let k = 0; k < 64; k++) {
          const f = cadre(c, Math.floor(rocheR() * c.n)), cote = rocheR() < .5 ? -1 : 1;
          const p = pointPlan(f, cote * (58 + rocheR() * 240), 0), objets = [], nombre = 1 + Math.floor(rocheR() * 3);
          for (let j = 0; j < nombre; j++) {
            const x = p[0] + (rocheR() - .5) * 36, z = p[2] + (rocheR() - .5) * 36;
            const q = interroger(x, z, 200), largeur = 5 + rocheR() * 10, profondeur = largeur * (.55 + rocheR() * .30);
            const rayon = Math.hypot(largeur, profondeur) / 2;
            if (q.i >= 0 && (q.d < w + 28 + rayon || (distanceDepart(q.i) < 330 && q.d < 105))) continue;
            const a = rocheR() * Math.PI, niveaux = 2 + Math.floor(rocheR() * 2), h = 2.2 + rocheR() * 2.8;
            // Enfouir le socle sous le point le plus bas de son emprise évite un bloc suspendu sur les pentes.
            let bas = terrain.sol(x, z) - .5;
            for (const dx of [-largeur / 2, largeur / 2]) for (const dz of [-profondeur / 2, profondeur / 2]) {
              bas = Math.min(bas, terrain.sol(x + dx * Math.cos(a) + dz * Math.sin(a), z - dx * Math.sin(a) + dz * Math.cos(a)) - .25);
            }
            if (organique) {
              const gr = (g ^ Math.imul(k * 11 + j + 1, 1597334677)) >>> 0;
              const estButte = (k % 3 === 0) && j === 0;
              const couleur = melange(th.roche, estButte ? th.sable : th.terre, .42 + rocheR() * .25);
              const hOrg = estButte ? largeur * .72 : h * niveaux * .78;
              const formeD = B.lieux.rocherPour(estButte ? 'montagne' : 'desert', gr);
              const tiltX = (rocheR() - .5) * .16, tiltZ = (rocheR() - .5) * .16;
              objets.push({ shape: formeD, collision: 'roche', p: [x, bas + hOrg * .46, z], s: [largeur * (estButte ? 1.45 : 1.15), hOrg, profondeur * (estButte ? 1.35 : 1.15)], r: [tiltX, a, tiltZ], mat: estButte && FINITIONS ? FINITIONS.argile.mat : CALCAIRE, color: couleur });
            } else {
              for (let etage = 0; etage < niveaux; etage++) {
                const taille = 1 - etage * .16, couleur = melange(th.roche, etage % 2 ? th.sable : th.terre, .38 + rocheR() * .25);
                objets.push({ shape: 'box', collision: 'roche', p: [x, bas + h * (etage + .5), z], s: [largeur * taille, h, profondeur * taille], r: [0, a, 0], mat: 9, color: couleur });
              }
              const sommet = 1 - (niveaux - 1) * .16;
              objets.push({ shape: 'box', p: [x, bas + h * niveaux + .035, z], s: [largeur * sommet, .07, profondeur * sommet], r: [0, a, 0], mat: saison && saison.neige ? 3 : 9,
                color: saison && saison.neige ? [.90, .93, .96] : th.sable });
            }
          }
          if (objets.length) ajouter(objets, objets, p[0], p[2]);
        }
      }

      // Petits éperons calcaires entre les bosquets, distincts des grandes pointes déjà sculptées dans le terrain.
      if (th.karstique) {
        const rocheR = alea(g ^ 0x37a9bd25);
        for (let k = 0; k < 54; k++) {
          const f = cadre(c, Math.floor(rocheR() * c.n)), cote = rocheR() < .5 ? -1 : 1;
          const p = pointPlan(f, cote * (65 + rocheR() * 230), 0), objets = [], nombre = 1 + Math.floor(rocheR() * 3);
          for (let j = 0; j < nombre; j++) {
            const x = p[0] + (rocheR() - .5) * 38, z = p[2] + (rocheR() - .5) * 38;
            const q = interroger(x, z, 200), largeur = 3 + rocheR() * 5, profondeur = largeur * (.7 + rocheR() * .35), h = 7 + rocheR() * 15;
            const rayon = Math.hypot(largeur, profondeur) / 2;
            if (q.i >= 0 && (q.d < w + 29 + rayon || (distanceDepart(q.i) < 330 && q.d < 105))) continue;
            const a = rocheR() * Math.PI, couleur = varier(th.roche, rocheR, .28);
            let bas = terrain.sol(x, z) - .6;
            for (const dx of [-largeur / 2, largeur / 2]) for (const dz of [-profondeur / 2, profondeur / 2]) {
              bas = Math.min(bas, terrain.sol(x + dx * Math.cos(a) + dz * Math.sin(a), z - dx * Math.sin(a) + dz * Math.cos(a)) - .6);
            }
            // Pieds enfouis sous toute leur emprise ; la boîte de collision englobe aussi le sommet végétalisé.
            const formeK = organique ? 'bitume-lieu-rocher-calcaire' : 'bevel';
            const formeCap = organique ? 'bitume-lieu-galet-b' : 'bevel';
            objets.push({ shape: formeK, collision: 'roche', p: [x, bas + h * .5, z], s: [largeur * (organique ? 1.25 : 1), h, profondeur * (organique ? 1.25 : 1)], r: [0, a, 0], mat: 9, color: couleur });
            objets.push({ shape: formeCap, p: [x + largeur * .05, bas + h * .87, z], s: [largeur * .72, h * .24, profondeur * .69], r: [0, a, 0], mat: saison && saison.neige ? 3 : 8,
              color: saison && saison.neige ? [.90, .93, .96] : th.herbe });
          }
          if (objets.length) ajouter(objets, objets, p[0], p[2]);
        }
      }

    }

    // Le hameau boréal reste dans les deux niveaux de détail ; fondations calculées sur les quatre coins.
    if (maisonsBaikal) for (const m of maisonsBaikal) {
      const objets = B.baikal.objetsMaison(m, saison && saison.neige);
      ajouter(objets, objets.slice(), m.x, m.z);
      if (architecture) architecture.maisons.push({ ...m, h: 3.2, baikal: true, theme: c.theme, graine: c.graine });
    }

    if (architecture) {
      // Les détails ont leurs petits lots et leur propre bascule ; ils ne retardent pas le LOD d'une forêt.
      for (let i = 0; i < architecture.maisons.length; i++) {
        const batiment = B.batiments.maison(architecture.maisons[i], { detail: qualite !== 'low', neige: !!(saison && saison.neige), patine: organique });
        groupes.set('architecture' + i, { objets: batiment.objets, loin: batiment.loin, bascule: 180 });
      }
      const voie = c.stands?.dBox === undefined ? B.batiments.voieService(c) : {objets:[]};
      if (voie.objets.length) groupes.set('architecture-voie', { objets: voie.objets, loin: voie.loin, bascule: 260 });
    }

    yield 'rochers';
    // Bords de route (lot 22F) : posés après tout le reste, dans des lots à eux (clé préfixée « b ») ajoutés à la fin :
    // les lots et les solides historiques gardent leur contenu, leur ordre et leurs identifiants.
    const poserBords = (circuit, plan, limites, paysage) => B.bords.poser(circuit, plan, { limites, qualite, qualiteArbres, organique,
      saisonArbre: (objets, loin, x, z, essence) => saisonArbre(objets, loin, x, z, essence, terrain.sol(x, z), paysage),
      ajouter: (objets, loin, x, z) => {
      const q = interroger(x, z, 300), proche = q.i >= 0 && q.d < 330;
      const cle = 'b' + (proche ? 'p' + Math.floor(q.i * c.pas / TRONCON) : 'l' + Math.floor(x / 420) + ',' + Math.floor(z / 420));
      let l = groupes.get(cle); if (!l) groupes.set(cle, l = { objets: [], loin: [], lointain: !proche });
      for (const o of objets) l.objets.push(o);
      for (const o of loin) l.loin.push(o);
    } });

    if (planBords) poserBords(c, planBords, lim, null);
    if (paysages && B.bords) for (const p of paysages) {
      poserBords(p.c, B.bords.planifier(p.c), { G: p.c.limiteG, D: p.c.limiteD }, p);
    }

    // Les repères de freinage ne créent aucun solide. Leurs lots propres sont ajoutés après tous les lots physiques ; les
    // panneaux de saut y vont aussi, leurs poteaux et leur panneau sont solides (« repere-saut »).
    const ajouterRepere = (objets, loin, x, z) => {
      const q = interroger(x, z, 80), cle = 'v' + Math.floor(q.i * c.pas / TRONCON);
      let l = groupes.get(cle); if (!l) groupes.set(cle, l = { objets: [], loin: [], lointain: false });
      l.objets.push(...objets); l.loin.push(...loin);
    };
    if (reperes) poserReperes(c, reperes, lim, interroger, ajouterRepere);
    if (c.sauts && c.sauts.length) poserSignauxSauts(c, lim, interroger, ajouterRepere);

    function ajouterArbreLocal(objets, loin, x, z) {
      ajouter(objets, loin, x, z);
      if (casesArbres) rangerArbre(objets, loin, x, z);
    }
    const lieuxCimes = B.cimesDecor && B.cimesDecor.poser(c, { terrain, limites: lim, qualite, saison, ajouter, decorCinema, pierresProcedurales });
    const lieuxMarseille = B.marseilleDecor && B.marseilleDecor.poser(c, { terrain, limites: lim, qualite, qualiteArbres, saison, ajouter, ajouterArbre: ajouterArbreLocal, decorCinema });
    terrain.nappesRoute = nappes;
    const outilsLieux = { terrain, limites: lim, interroger, qualite, saison, ajouter, th, pontFjord };
    // Les repères prennent leur abscisse dans leur paysage d'origine. Le contrôle
    // physique consulte toujours le circuit entier, y compris le bras d'en face.
    function poserParPaysage(module) {
      if (!module) return null;
      if (!portionsLieux) return module.poser(c, outilsLieux);
      const marqueurs = [];
      for (const secteur of portionsLieux) {
        const local = saison ? B.saisons.profil(saison.id, secteur.theme) : null;
        const lieux = module.poser(c, { ...outilsLieux, secteur, saison: local });
        if (lieux?.marqueurs) marqueurs.push(...lieux.marqueurs);
      }
      return { marqueurs };
    }
    const lieuxDest = poserParPaysage(B.destinations);
    if ((organique || architecture) && c.stands && B.equipeStands?.construireDecors) {
      B.equipeStands.construireDecors(c, terrain, (objets,loin,x,z)=>{
        for (const o of objets) emprisesVerifiees.add(o);
        for (const o of loin) emprisesVerifiees.add(o);
        ajouter(objets,loin,x,z);
      });
    }
    let lieuxEmblematiques = ovale ? ovale.poser(c,terrain,lim,interroger,ajouter,amenagement) : organique && !estMarseille ? poserParPaysage(B.lieux) : null;
    if (lieuxMarseille && lieuxMarseille.marqueurs && lieuxMarseille.marqueurs.length) {
      lieuxEmblematiques = Object.assign({}, lieuxEmblematiques || {}, { marqueurs: lieuxMarseille.marqueurs });
    } else if (lieuxDest && lieuxDest.marqueurs && lieuxDest.marqueurs.length) {
      lieuxEmblematiques = Object.assign({}, lieuxEmblematiques || {}, { marqueurs: portionsLieux ? [...(lieuxEmblematiques?.marqueurs || []), ...lieuxDest.marqueurs] : lieuxDest.marqueurs });
    }

    if (Sstand) {
      // Avec trois dimensions de 64 m au plus, rayon et couronne restent sous la garde de 64 m.
      const xmin=xMinStand-64, xmax=xMaxStand+64, zmin=zMinStand-64, zmax=zMaxStand+64;
      const refuses = new Set();
      function libre(o) {
        if (!o.p || !o.s) return true;
        if ((o.p[0]<xmin || o.p[0]>xmax || o.p[2]<zmin || o.p[2]>zmax) &&
            Math.abs(o.s[0])<=64 && Math.abs(o.s[2])<=64 && o.s[1]<=64) return true;
        if (emprisesVerifiees.has(o)) return true;
        let rayon=Math.hypot(o.s[0],o.s[2])*.5+.2;
        // Si la couronne d'un grand arbre mord sur les stands, retirer aussi son tronc (zéro poteau nu).
        if (organique && (o.collision === 'tronc' || o.partieArbre === 'tronc')) rayon = Math.max(rayon, o.s[1] * .55);
        if (refuses.has(o)) return false;
        if (dansReserve(o.p[0],o.p[2],rayon)) {refuses.add(o); return false;}
        emprisesVerifiees.add(o); return true;
      }
      function degager(liste) {
        let i=0;
        while (i<liste.length && libre(liste[i])) i++;
        if (i===liste.length) return;
        let n=i;
        for (++i; i<liste.length; i++) if (libre(liste[i])) liste[n++]=liste[i];
        liste.length=n;
      }
      for (const l of groupes.values()) { degager(l.objets); degager(l.loin); }
      if (casesArbres) for (const [cle,l] of casesArbres) {
        degager(l.objets); degager(l.loin);
        if (!l.objets.length) casesArbres.delete(cle);
      }
    }
    yield 'lieux';
    // Finition des lots : sphère englobante et portée.
    const lots = [];
    const bornerMobilier = organique ? mesureLotsMobilier() : null;
    for (const l of groupes.values()) {
      if (!l.objets.length && !(bornerMobilier && l.loin.length)) continue;
      // Ces objets gardent exactement leur géométrie, leurs solides et leur répartition. La recette de surface
      // change seulement dans le biome pilote, dans les versions proches et lointaines du même lot.
      if (th.matieres || pierresProcedurales) for (const objets of [l.objets, l.loin]) for (const o of objets) {
        // Écorce annelée du stipe des Alizés, de près comme de loin. Le cylindre réservé à la faune reste intact.
        if (ovale && th.matieres && o.mat === 26 && (o.shape === 'alizes-stipe' || o.shape === 'alizes-stipe-loin')) o.mat = 25.875;
        // Les piédroits et le linteau des portails gardent le béton lisse, même avec les matières du biome.
        else if (o.mat === 3 && th.matieres && o.solidePhysX?.genre !== 'portail-tunnel') o.mat = th.matieres.beton;
        else if (o.mat === 9) {
          const genre = o.solidePhysX?.genre;
          const ouvrage = PIERRES_MONTAGNE.has(genre) || genre === 'refuge-cimes' && o.partie === 'socle-refuge';
          const sculpte = (genre === 'roche-tunnel' || genre === 'portail-tunnel') && o.shape.startsWith('bitume-lieu-');
          // Les ouvrages maçonnés suivent le choix Pierres. Les rochers naturels suivent le biome.
          if (ouvrage ? pierresProcedurales || sculpte && th.matieres : th.matieres) o.mat = MATIERES_PILOTES.roche;
        }
      }
      // Aucune portée propre : un lot se dessine jusqu'au plan lointain de la caméra, la brume fait la limite (un massif
      // qui surgit à 1 900 m se voit). La bascule vers la version allégée se fait là où un tronc tient en un pixel.
      const basculeDefaut = qualite === 'low' && options.organique === true
        ? (l.lointain ? 480 : 280) : (l.lointain ? 900 : 520);
      const lot = { objets: l.objets, loin: l.loin, centre: null, rayon: 0, portee: Infinity, bascule: l.bascule || basculeDefaut };
      if (bornerMobilier) bornerMobilier(lot);
      else {
        // Contrat de construction du décor historique, relu par les anciennes recettes.
        let mx = 0, my = 0, mz = 0;
        for (const o of l.objets) { mx += o.p[0]; my += o.p[1]; mz += o.p[2]; }
        mx /= l.objets.length; my /= l.objets.length; mz /= l.objets.length;
        lot.centre = [mx,my,mz];
        for (const o of l.objets) {
          const s = o.s || [1, 1, 1];
          lot.rayon = etendreRayon(lot.rayon,o.p,s,mx,my,mz);
        }
      }
      lots.push(lot);
    }
    // Collision et image partagent les mêmes primitives ; aucune consommation du hasard supplémentaire.
    // Les troncs gardent le prisme à 16 côtés et la rotation du cylindre WebGL, indépendants de la qualité.
    const obstacles = [];
    for (const lot of lots) for (const o of lot.objets) if (o.collision) {
      if(o.collision==='tronc'){obstacles.push({type:'prism',p:o.p.slice(),s:o.s.slice(),r:o.r.slice(),sides:16,genre:'tronc'});continue;}
      const commun = { x: o.p[0], z: o.p[2], ymin: o.p[1]-o.s[1]/2, ymax: o.p[1]+o.s[1]/2, genre: o.collision };
      if (o.empriseStand) Object.assign(commun,{ymin:o.empriseStand.ymin,ymax:o.empriseStand.ymax});
      if (o.shape === 'cylinder') obstacles.push(Object.assign(commun, { type: 'circle', r: o.s[0]/2 }));
      else obstacles.push(Object.assign(commun, { type: 'box', angle: o.empriseStand?.angle ?? -(o.r ? o.r[1] : 0), hx: o.s[0]/2, hz: o.s[2]/2 }));
    }
    const arbresDetailles = new Set();
    const piedArbre = o => o.p[0] + ',' + o.p[2];
    for (const l of lots) for (const o of l.objets) if (o.boisArbre) arbresDetailles.add(piedArbre(o));
    // Le cylindre historique reste dans les lots physiques / masques d'herbe. Seul le bois effilé
    // est envoyé au rendu : pas de souche cylindrique dépassant dans la couronne ajourée.
    const visible = o => !(o.collision === 'tronc' || o.shape === B.botanique?.TRONC_LOINTAIN) || !arbresDetailles.has(piedArbre(o));
    const lotsDessin = (casesArbres ? lotsImage(lots, casesArbres, objetsArbres, bornerMobilier) : lots).map(l => {
      const objets = l.objets.filter(visible), loin = (l.loin || []).filter(visible);
      return objets.length === l.objets.length && loin.length === (l.loin || []).length ? l : {...l, objets, loin};
    });
    const ciel = c.sansFinFenetre ? Object.assign({}, (THEMES[themeReference] || B.destinations?.THEMES?.[themeReference] || th).atmosphere, { sunDirection: courseSoleil ? courseSoleil.jour.slice() : soleil }) : th.atmosphere;
    const atmosphereBase = Object.assign({ outdoorZones: [{ x: 0, z: 0, w: 1e7, d: 1e7 }] }, ciel, estMarseille ? { fogDensity: .00046 } : null);
    const atmosphere = saison ? B.saisons.atmosphere(saison, atmosphereBase) : atmosphereBase;
    // enceinte : portion de la ligne droite bordée de tribunes et de stands (abscisses comptées depuis la ligne) ; une
    // caméra de bord de piste s'y place devant eux, pas derrière la glissière où elle serait dans les gradins.
    const decor = { courseSoleil, mobilesPhysX, nappes: nappes.concat(terrain.liste), lots: lotsDessin, railsVirages, atmosphere, portique, obstacles, sol: terrain.sol, niveauEau: terrain.niveauEau, lagon: terrain.lagon, niveauEauA: terrain.niveauEauA, limites: lim, theme: th,
      arbres: positionsArbres,
      enceinte: amenagement.enceinte };
    Object.defineProperty(decor, 'saisonA', { value: saisonA });
    Object.defineProperty(decor, 'maillageSol', { value: terrain.maillageSol });
    if (architecture) Object.defineProperty(decor, 'architecture', { value: architecture });
    if (lieuxCimes) decor.cimes = lieuxCimes;
    if (terrain.paysageBaikal) Object.defineProperty(decor, 'baikal', { value: Object.freeze({
      plan: terrain.paysageBaikal, maisons: maisonsBaikal,
      lieux: Object.freeze([{ nom: 'Cap des Pins', t: terrain.paysageBaikal.cap }, { nom: 'Anse Claire', t: terrain.paysageBaikal.baie }, { nom: 'Éperon du Nord', t: 880 }].map(l => {
        const p = B.baikal.monde(terrain.paysageBaikal, B.baikal.rivage(terrain.paysageBaikal, l.t) - 90, l.t);
        return Object.freeze({ nom: l.nom, x: p[0], y: terrain.sol(p[0], p[1]), z: p[1] });
      }))
    }) });
    let herbier = null;
    function* ouvrirHerbierEtapes(cadenceHerbier) {
      if (herbier) return herbier;
      let cache = HERBIERS.get(c); if (!cache) HERBIERS.set(c, cache = new Map());
      const cle = (qualite === 'low' ? 'low' : 'naturel') + ':' + (options.arbres === undefined ? 2600 : options.arbres) + (ecologie ? ':ecologie' : '') + (options.decorProgressif ? ':corridor' : '') + (decorCinema ? ':cinema' : '') + (horizonMode ? ':' + horizonMode : '');
      const entree = cache.get(cle), couleurSaison = saison ? saison.id : 'historique';
      if (entree && entree.saison === couleurSaison) herbier = entree.herbier;
      if (!herbier) {
        // Lot 28C : une autre saison ne change que les couleurs du sol ; l'herbier gardé prête sa découpe quand la
        // géométrie lue est la même (creerHerbier compare les empreintes), sinon tout se refait.
        herbier = cadenceHerbier
          ? yield* creerHerbierEtapes(c, decor.nappes, lots, lim, decor.enceinte, c.sansFinFenetre ? undefined : terrain.niveauEau, entree && entree.herbier, options.herbierWasm !== false, cadenceHerbier)
          : creerHerbier(c, decor.nappes, lots, lim, decor.enceinte, c.sansFinFenetre ? undefined : terrain.niveauEau, entree && entree.herbier, options.herbierWasm !== false);
        // Garder une seule palette par clé évite d'accumuler quatre grands caches de sol par circuit.
        cache.set(cle, { saison: couleurSaison, herbier });
      }
      return herbier;
    }
    const ouvrirHerbier = () => {
      if (herbier) return herbier;
      const etapes = ouvrirHerbierEtapes(null);
      for (;;) { const r = etapes.next(); if (r.done) return r.value; }
    };
    Object.defineProperties(decor, {
      // lots lus par l'herbier, avant le regroupement des arbres en cases de l'image (lotsImage) : la référence
      // historique de verifications/herbier-identite.test.mjs doit relire exactement les mêmes, dans le même ordre
      lotsHerbier: { value: lots },
      ecologie: { value: ecologie },
      saison: { value: saison },
      sourcesFeuilles: { value: sourcesFeuilles },
      herbier: { get: ouvrirHerbier },
      tonteHerbe: { value: c.theme === 'foret' && saison && saison.id === 'automne' ? .40 : 1 },
      surfaceHerbe: { value: (x, z, sortie) => terrain.niveauEauA && Number.isFinite(terrain.niveauEauA(x,z)) ? null : ouvrirHerbier().surface(x, z, sortie) },
    });
    if (tunnelLampes) decor.tunnelLampes = tunnelLampes;
    yield 'finition';
    // Végétation basse : générateur et lots indépendants. Le décor historique et ses solides restent identiques ;
    // vegetation:false permet une comparaison avant/après avec exactement les mêmes obstacles. Le module choisit
    // lui-même les biomes qu'il sait habiller et retourne des lots vides pour les autres. La densité nommée
    // La végétation supplémentaire utilise ce palier pour ses plantations et ses niveaux de détail.
    const vegetationQualite = ['off', 'low', 'medium', 'high', 'ultra'].includes(options.vegetationQualite)
      ? options.vegetationQualite : qualite;
    // Les bosquets sont réservés au décor enrichi du jeu. Rassembler uniquement
    // les emprises du mobilier, avant que les lots d'herbe ne soient ajoutés.
    // La lisière de la route (maquettes FerroView) remplace les bosquets d'origine : derrière elle ils ne se voyaient plus
    // et coûtaient 2,8 ms par image.
    const lisiere = B.lisiereRoute && organique && options.vegetation === true && vegetationQualite !== 'off'
      ? B.lisiereRoute.construire(c, terrain, lots, interroger, lim, saison, vegetationQualite) : [];
    const bosquets = !(lisiere.length && c.theme === 'foret') && organique && options.vegetation === true && B.bosquets && vegetationQualite !== 'off'
      ? B.bosquets.construire(c, terrain, lots, interroger, ecologie, saison, vegetationQualite, { progressif: options.decorProgressif === true, decorCinema, horizon: horizonMode }) : [];
    for (const lot of lisiere) bosquets.push(lot);
    yield 'bosquets';
    if (B.forets && organique && options.vegetation === true && vegetationQualite !== 'off') {
      const forets = yield* B.forets.construireEtapes(c,terrain,lots,interroger,saison,{vegetationQualite,matieres:!!th.matieres},cadence);
      for (const lot of forets) bosquets.push(lot);
    }
    if (B.vegetation && options.vegetation !== false && vegetationQualite !== 'off') {
      // Les biomes sans implantation sortent avant de demander la découpe des prairies.
      const prairie = vegetationQualite !== 'low' && !(!organique && (th.volcanique || th.aride || th.karstique || th.pacifique)) && !(organique && th.aride);
      const optionsPlantes = { limites: lim, interroger, qualite: vegetationQualite, organique, saison,
        get surfaces() { return prairie ? ouvrirHerbier() : null; },
        // même herbier, au même moment de la plantation, mais ouvert par étapes (sous la cadence s'il y en a une)
        *surfacesEtapes() { return prairie ? yield* ouvrirHerbierEtapes(cadence) : null; },
        cadence,
        ecologie };
      let v;
      if (paysages && B.vegetation.construireEtapes) {
        let prairies;
        function* partagerPrairies() {
          if (prairies) return;
          prairies = paysages.map(() => ({ triangles: [], aire: 0 }));
          const herbier = yield* ouvrirHerbierEtapes(cadence);
          // L'axe de la Route sans fin avance toujours en x. Chaque triangle
          // appartient à un seul tronçon, même quand il borde deux fenêtres.
          const voisin = {};
          let compte = 0, limite = cadence ? performance.now() + cadence.budget : 0;
          for (const t of herbier.triangles) {
            if (cadence && !(++compte % 512) && performance.now() >= limite) {
              yield 'prairie'; limite = performance.now() + cadence.budget;
            }
            const x = (t.points[0][0] + t.points[1][0] + t.points[2][0]) / 3;
            const z = (t.points[0][2] + t.points[1][2] + t.points[2][2]) / 3;
            // La végétation organique ne plante que dans les 100 m autour de la route.
            // Les tuiles distantes ajoutées en avant ne changent pas son échantillonnage.
            if (organique && t.type !== 'accotement' && interroger.dansRayon(x,z,100,voisin).i < 0) continue;
            if (terrain.niveauEauA && Number.isFinite(terrain.niveauEauA(x,z))) continue;
            let k = 0;
            while (k + 1 < paysages.length && x >= paysages[k + 1].c.x[0]) k++;
            prairies[k].triangles.push(t);
            prairies[k].aire += t.aire;
          }
        }
        v = { lots: [], qualite: vegetationQualite };
        for (let k = 0; k < paysages.length; k++) {
          const p = paysages[k], local = p.c;
          const plantes = yield* B.vegetation.construireEtapes(local, {
            limites: { G: local.limiteG, D: local.limiteD }, qualite: vegetationQualite,
            organique, saison: p.saison, ecologie: p.ecologie, cadence, densiteTroncon: local.longueur / 4500,
            interroger(x,z,rayon) { const q = interroger(x,z,rayon); q.i -= p.debut; return q; },
            *surfacesEtapes() { yield* partagerPrairies(); return prairies[k]; }
          });
          for (const lot of plantes.lots) v.lots.push(lot);
          for (const cle in plantes) if (typeof plantes[cle] === 'number') v[cle] = (v[cle] || 0) + plantes[cle];
        }
      } else v = B.vegetation.construireEtapes ? yield* B.vegetation.construireEtapes(c, optionsPlantes) : B.vegetation.construire(c, optionsPlantes);
      yield 'plantes';
      if (saison) {
        const habitat = {};
        for (const lot of v.lots) {
          const saisonLot = terrain.saisonSecondaire && terrain.partSecondaire && terrain.partSecondaire(lot.centre[0],lot.centre[2]) >= .5 ? terrain.saisonSecondaire : saison;
          for (let i=0; i<lot.objets.length; i++) {
            const o = lot.objets[i]; if (!o.color || o.shape === 'humus-val') continue;
            if (ecologie) ecologie.echantillonner(o.p[0], o.p[2], habitat);
            const famille = o.shape === 'fleurs-val' ? 'fleurs' : 'herbe';
            const couleur = B.saisons.teinte(saisonLot, famille, o.color, o.p[0], o.p[2], ecologie ? habitat : null);
            o.color = couleur;
            if (lot.loin[i]) lot.loin[i].color = couleur;
          }
        }
      }
      // Les masques d'herbe ouverts plus tard relisent `lots`, qui reçoit donc les massifs ; les lots d'image les
      // reçoivent aussi, à la fin.
      lots.push(...v.lots);
      if (lotsDessin !== lots) lotsDessin.push(...v.lots);
      decor.vegetation = { herbes: v.herbes, fougeres: v.fougeres, fleurs: v.fleurs, taillis: v.taillis,
        lots: v.lots.length, qualite: v.qualite,
        brins: v.brins, tuiles: v.tuiles, brinsTapis: v.brinsTapis, objetsHerbe: v.objetsHerbe,
        brinsAccotements: v.brinsAccotements, brinsTerrain: v.brinsTerrain,
        aireAccotements: v.aireAccotements, aireTerrain: v.aireTerrain,
        aireNue: v.aireNue, aireRiche: v.aireRiche, brinsRiches: v.brinsRiches };
      if(organique){
        const semis=B.vegetation.divisionsSemis ** 2;
        decor.vegetation.population={brins:v.brins*(1+semis), fougeres:v.fougeres*(1+semis),
          taillis:v.taillis*(1+semis), fleurs:v.fleurs*(1+semis)};
      }
    }
    yield 'vegetation';
    // Les solides PhysX et l'herbier conservent leurs listes ; aucune instance de
    // bosquet n'entre dans les collisions, ni dans les masques de la prairie.
    if (bosquets.length) decor.lots = decor.lots.concat(bosquets);
    // Décor de saison : lot additif jamais en collision ni dans l'herbier ; vide sans saison explicite,
    // donc les oracles historiques et les budgets de construction ne le voient pas.
    const saLots = lotsSaison(c, options, terrain, interroger, w, saison, qualite, obstacles, amenagement);
    if (saLots.length) decor.lots = decor.lots.concat(saLots);
    yield 'saisons-decor';
    if (Number.isFinite(options.echelleBascule) && options.echelleBascule > 0 && options.echelleBascule !== 1) {
      for (const lot of decor.lots) if (Number.isFinite(lot.bascule) && lot.bascule > 0) lot.bascule = Math.round(lot.bascule * options.echelleBascule);
    }
    if (options.decorProgressif) Object.defineProperty(decor, 'fluxDecor', { value: creerFluxDecor(decor.lots) });
    // Le palier est une métadée de suivi, pas une donnée d'image : il reste non énumérable pour que les
    // empreintes historiques du décor (verifications/decor-identite.test.mjs) ne bougent pas d'un cran.
    Object.defineProperty(decor, 'qualite', { value: qualite, enumerable: false });
    // Les gradins pour public.js : non énumérables eux aussi, hors des empreintes du décor.
    if (gradins) Object.defineProperty(decor, 'gradins', { value: gradins, enumerable: false });
    if (lieuxEmblematiques) Object.defineProperty(decor, 'lieux', { value: lieuxEmblematiques, enumerable: false });
    // L'indice des cellules végétalisables est déjà acquis par l'herbier. En mode organique +
    // solsProceduraux, les triangles de roche (9/23, déjà séparés par avecMat/emettre) gardent
    // la recette roche stratifiée + lichen (23), et les sols/neiges reçoivent organicSoil (25.125).
    for (const n of decor.nappes) {
      if (n.surfaceType!=='accotement' && n.surfaceType!=='terrain' && n.surfaceType!=='panorama') continue;
      n.vertexTint='smooth';
      if (options.solsProceduraux!==true) continue;
      const veg=options.vegetation===true, matSol=veg ? 25.125 : 25;
      for(let k=9;k<n.sommets.length;k+=13) {
        const m=n.sommets[k];
        if (n.surfaceType==='terrain' && (m===9 || m===23)) {
          n.sommets[k] = 23;
        } else if (m===8 || m===8.125 || m===25.125 || !veg && n.surfaceType!=='accotement' && (m===3 || m===9 || m===23 || m===25)) {
          n.sommets[k]=matSol;
        }
      }
    }
    // À la fin : les indices des nappes physiques restent les mêmes, y compris
    // dans les mondes préparés en Worker. Aucun semis sur ces faces verticales.
    decor.nappes.push(...soutenementsLacets(c,nappes,terrain,interroger));
    return decor;
  }

  B.decor = { construire, construireEtapes, sondeBaie, THEMES, angles, base, limites, hauteurRoute, cadre, planGradins, marquerSolide, CASE_ARBRES, BASCULE_ARBRES, PIXELS_BASCULE,
    ARBRES_EPARS, CASE_EPARSE, basculeArbres, lotsSecondMoteur, creerFluxDecor, comptesHerbier: COMPTES_HERBIER };
})(globalThis.BITUME = globalThis.BITUME || {});
