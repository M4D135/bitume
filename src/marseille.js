/* BITUME — Circuit réel Marseille · Vieux-Port → Corniche Kennedy → Statue de David.
   Polyligne côtière réelle issue d'OpenStreetMap (projet emprise), rééchantillonnée à 4 m.
   Zéro dépendance externe, zéro Math.random(). */
(function (B) {
  'use strict';
  if (typeof require === 'function' && !B.circuit) {
    try { require('./circuit.js'); } catch (_) {}
  }

  const PAS = 4;
  const LARGEUR = 12;
  const DEMI_L = LARGEUR / 2;
  const PI = Math.PI;
  const TWO_PI = PI * 2;

  const PROVENANCE = Object.freeze({
    source: 'Données routières © OpenStreetMap contributors (ODbL) — extrait Marseille Vieux-Port → Corniche Kennedy → Statue de David (emprise)',
    origine: { lat: 43.2962, lon: 5.3734 },
    format: 'polyligne côtière métrique locale (x Est, z Sud, y Haut)',
    mesuresReelles: true
  });

  // 76 sommets métriques réels [x, z] : Quai de Rive-Neuve → Pharo → Catalans →
  // Viaduc du Vallon des Auffes → Corniche Président John Fitzgerald Kennedy →
  // Promenade Georges Pompidou (Plages du Prado) → Rond-Point du David.
  const POINTS_BRUTS = [
    // Quai de Rive-Neuve réel (lot marseille-bati, 13/12/2026) : axe OSM archivé dans
    // docs/references/marseille-2026/voirie-corridor-p05.json (rues 1016 et 1017), départ à x = −100
    // sur cet axe ; les crochets de 3 à 5 m près de la place aux Huiles sont lissés (écart ≤ 5,5 m).
    // Remplace quatre sommets inventés qui passaient 29 à 55 m au sud du quai, dans les îlots.
    [-100, 292.7], [-138, 306], [-186, 318], [-265, 344], [-379, 370], [-536, 410], [-591.3, 422.6],
    [-649.6, 433.5], [-729.7, 441.3], [-782, 442.1], [-979.6, 438.9], [-1026.6, 440],
    [-1119.8, 453.9], [-1171.1, 463.4], [-1326.6, 484.7], [-1389.7, 491.6], [-1424.9, 524.6],
    [-1411.4, 665.5], [-1464.1, 725.4], [-1506.8, 762.3], [-1650.4, 871.2], [-1694, 898.9],
    [-1720.5, 974.4], [-1744.9, 1024], [-1798.9, 1105.9], [-1840.7, 1171.4], [-1865.3, 1209.3],
    [-1918.1, 1289.4], [-1874.2, 1433], [-1832.3, 1536], [-1794.1, 1630], [-1754.5, 1676.4],
    [-1716.2, 1711.1], [-1675.2, 1731.1], [-1634.3, 1750.2], [-1603.8, 1791.4], [-1608.2, 1837.8],
    [-1626.5, 1884.2], [-1565.1, 1929.8], [-1519, 1982.3], [-1471.1, 2034.8], [-1388.4, 2080.8],
    [-1351.3, 2110.3], [-1307.8, 2150.6], [-1248.2, 2185.8], [-1161.6, 2282.5], [-1121.1, 2298.6],
    [-1085, 2329.4], [-1071, 2377.6], [-1024, 2404.9], [-979.6, 2418], [-939.1, 2432.2],
    [-860.8, 2540.7], [-871.7, 2641], [-865.1, 2723], [-862.1, 2766.4], [-841.2, 2805.4],
    [-809.4, 2844.5], [-768, 2868.8], [-678.4, 2890.9], [-631.8, 2910], [-579.6, 2944.7],
    [-544.7, 2971.6], [-407.2, 3035], [-329.3, 3031.9], [-233.9, 3066.2], [-186.9, 3098.8],
    [-137.7, 3141.3], [-94.2, 3200.8], [-71.1, 3248.5], [-48.9, 3349.2], [-38.9, 3423.4],
    [-1, 3530.6], [13.3, 3579.6], [110.1, 3887.8], [130, 3951.6]
  ];

  // Repères géographiques marseillais (même repère métrique local)
  const LANDMARKS_REF = [
    { nom: 'Vieux-Port · Quai de Rive-Neuve', categorie: 'port', x: -100, z: 292.7 },
    { nom: 'Fort Saint-Nicolas & Palais du Pharo', categorie: 'monument', x: -1100, z: 440 },
    { nom: 'Plage des Catalans', categorie: 'plage', x: -1450, z: 620 },
    { nom: 'Viaduc du Vallon des Auffes', categorie: 'pont', x: -1841, z: 1171 },
    { nom: 'Malmousque · Anse de la Fausse-Monnaie', categorie: 'anse', x: -1832, z: 1536 },
    { nom: 'Plage du Prophète', categorie: 'plage', x: -1162, z: 2283 },
    { nom: 'Parc Valmer & Roucas-Blanc', categorie: 'belvedere', x: -865, z: 2723 },
    { nom: 'Plages du Prado · Promenade Georges Pompidou', categorie: 'plage', x: -1, z: 3531 },
    { nom: 'Rond-Point du David · Statue de David', categorie: 'monument', x: 115, z: 3948 }
  ];

  // Profil altimétrique réaliste de la côte marseillaise : [s_m, y_m]
  const PROFIL_ALT = [
    [0, 1.6], [24, 1.6], [48, 1.6], [72, 1.7], [96, 1.7], [120, 1.6], [144, 1.4], [168, 1.4], [192, 1.4], [216, 1.4],
    [240, 1.4], [264, 1.5], [288, 1.5], [312, 1.6], [336, 1.6], [360, 1.6], [384, 1.6], [408, 1.6], [432, 1.6], [456, 1.7],
    [480, 1.7], [504, 1.7], [528, 2.4], [552, 3], [576, 3.2], [600, 3.6], [624, 4], [648, 4], [672, 4], [696, 4.4],
    [720, 4.8], [744, 5.7], [768, 6.6], [792, 7.4], [816, 8.2], [840, 9], [864, 9.8], [888, 10.7], [912, 11.4], [936, 12.1],
    [960, 12.6], [984, 12.9], [1008, 13.2], [1032, 13.4], [1056, 13.7], [1080, 13.9], [1104, 13.8], [1128, 13.3], [1152, 12.5], [1176, 11.3],
    [1200, 10.2], [1224, 9.2], [1248, 8.5], [1272, 8.2], [1296, 7.8], [1320, 7.6], [1344, 6.7], [1368, 6.1], [1392, 6.1], [1416, 6.1],
    [1440, 6.1], [1464, 6.1], [1488, 6.3], [1512, 7.5], [1536, 7.6], [1560, 7.9], [1584, 8], [1608, 8.2], [1632, 8.3], [1656, 8.5],
    [1680, 8.5], [1704, 8.6], [1728, 8.7], [1752, 8.7], [1776, 8.8], [1800, 8.8], [1824, 8.9], [1848, 9.2], [1872, 10], [1896, 10.9],
    [1920, 11.5], [1944, 12], [1968, 12.2], [1992, 12.2], [2016, 12.5], [2040, 12.8], [2064, 13.3], [2088, 13.6], [2112, 13.8], [2136, 14.2],
    [2160, 14.4], [2184, 14.5], [2208, 14.6], [2232, 14.6], [2256, 14.7], [2280, 14.9], [2304, 15.2], [2328, 16.7], [2352, 17.1], [2376, 17.4],
    [2400, 17.5], [2424, 17.7], [2448, 17.9], [2472, 18.2], [2496, 18.4], [2520, 18.7], [2544, 18.9], [2568, 19.1], [2592, 19.3], [2616, 19.4],
    [2640, 19.4], [2664, 19.1], [2688, 18.9], [2712, 18.5], [2736, 18.2], [2760, 17.7], [2784, 17.3], [2808, 16.7], [2832, 15.8], [2856, 14.2],
    [2880, 14.2], [2904, 14.2], [2928, 14], [2952, 13.5], [2976, 13.4], [3000, 13.4], [3024, 13.4], [3048, 13.4], [3072, 13.4], [3096, 11.3],
    [3120, 11.3], [3144, 11.3], [3168, 11.3], [3192, 11.3], [3216, 11.3], [3240, 11.5], [3264, 11.8], [3288, 12], [3312, 12], [3336, 12],
    [3360, 12], [3384, 12], [3408, 12], [3432, 12.1], [3456, 12.2], [3480, 12.1], [3504, 12], [3528, 11.6], [3552, 10.6], [3576, 10.6],
    [3600, 10.6], [3624, 10.6], [3648, 10.6], [3672, 10.4], [3696, 10.2], [3720, 10.2], [3744, 10.2], [3768, 10.2], [3792, 10.2], [3816, 10.3],
    [3840, 10.7], [3864, 10.9], [3888, 11], [3912, 11.1], [3936, 10.9], [3960, 10.6], [3984, 10.2], [4008, 10], [4032, 9.5], [4056, 9.1],
    [4080, 8.8], [4104, 8.8], [4128, 8.8], [4152, 8.8], [4176, 8.8], [4200, 9.1], [4224, 9.4], [4248, 10], [4272, 10.7], [4296, 11.5],
    [4320, 12.1], [4344, 12.4], [4368, 12.5], [4392, 12.7], [4416, 12.9], [4440, 13.2], [4464, 14.6], [4488, 13.9], [4512, 13.5], [4536, 13.5],
    [4560, 13.5], [4584, 13.3], [4608, 13.3], [4632, 13.3], [4656, 13.3], [4680, 13.3], [4704, 13.5], [4728, 13.6], [4752, 13.7], [4776, 13.9],
    [4800, 14.1], [4824, 14.1], [4848, 14.2], [4872, 13.6], [4896, 12.9], [4920, 11.9], [4944, 11], [4968, 10.1], [4992, 9.1], [5016, 8.3],
    [5040, 7.4], [5064, 6.4], [5088, 5.4], [5112, 4.7], [5136, 3.7], [5160, 2.9], [5184, 2.3], [5208, 2.2], [5232, 2.2], [5256, 2.1],
    [5280, 2.1], [5304, 2.1], [5328, 2.1], [5352, 2.1], [5376, 2.1], [5400, 2.1], [5424, 2.1], [5448, 2.1], [5472, 2.1], [5496, 2.1],
    [5520, 2.1], [5544, 2.1], [5568, 2.1], [5592, 2.1], [5616, 2.1], [5640, 2.1], [5664, 2.1], [5688, 2.1], [5712, 2.1], [5736, 2.1],
    [5760, 1.9], [5784, 1.9], [5808, 1.9], [5832, 1.9], [5856, 1.9], [5880, 2], [5904, 2.2], [5928, 2.4], [5952, 2.7], [5976, 3],
    [6000, 3.1], [6004, 3.1]
  ];

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function catmullRomCentripetal(p0, p1, p2, p3, t) {
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const t0 = 0;
    const t1 = t0 + Math.sqrt(Math.max(dist(p0, p1), 1e-6));
    const t2 = t1 + Math.sqrt(Math.max(dist(p1, p2), 1e-6));
    const t3 = t2 + Math.sqrt(Math.max(dist(p2, p3), 1e-6));
    const tt = lerp(t1, t2, t);
    const l2 = (ta, tb, pa, pb) => {
      const f = (tt - ta) / (tb - ta + 1e-12);
      return [pa[0] + (pb[0] - pa[0]) * f, pa[1] + (pb[1] - pa[1]) * f];
    };
    const A1 = l2(t0, t1, p0, p1);
    const A2 = l2(t1, t2, p1, p2);
    const A3 = l2(t2, t3, p2, p3);
    const B1 = l2(t0, t2, A1, A2);
    const B2 = l2(t1, t3, A2, A3);
    return l2(t1, t2, B1, B2);
  }

  function resampleUniform(points, pas) {
    const nRaw = points.length;
    const sRaw = new Float64Array(nRaw);
    for (let i = 1; i < nRaw; i++) {
      sRaw[i] = sRaw[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    }
    const longueurBrute = sRaw[nRaw - 1];
    const n = Math.round(longueurBrute / pas) + 1;
    const outX = new Float32Array(n);
    const outZ = new Float32Array(n);
    const outS = new Float32Array(n);

    let idx = 0;
    for (let k = 0; k < n; k++) {
      const s = Math.min(longueurBrute, k * pas);
      while (idx < nRaw - 2 && sRaw[idx + 1] < s) idx++;
      const t = (s - sRaw[idx]) / (sRaw[idx + 1] - sRaw[idx] + 1e-12);
      const i0 = Math.max(0, idx - 1);
      const i1 = idx;
      const i2 = Math.min(nRaw - 1, idx + 1);
      const i3 = Math.min(nRaw - 1, idx + 2);
      const pt = catmullRomCentripetal(points[i0], points[i1], points[i2], points[i3], clamp(t, 0, 1));
      outX[k] = pt[0];
      outZ[k] = pt[1];
      outS[k] = k * pas;
    }
    return { outX, outZ, outS, n };
  }

  // Adoucit les cassures locales (R >= 30 m partout) tout en préservant l'emprise côtière exacte.
  function lisserCourbes(rawX, rawZ, n, pas) {
    const th = new Float64Array(n);
    for (let i = 0; i < n - 1; i++) {
      let a = Math.atan2(rawZ[i + 1] - rawZ[i], rawX[i + 1] - rawX[i]);
      if (i > 0) {
        while (a - th[i - 1] > PI) a -= TWO_PI;
        while (a - th[i - 1] < -PI) a += TWO_PI;
      }
      th[i] = a;
    }
    th[n - 1] = th[n - 2];

    const MAX_DTH = pas / 30;
    const tmp = new Float64Array(n);
    for (let pass = 0; pass < 160; pass++) {
      let worst = 0;
      tmp.set(th);
      for (let i = 1; i < n - 1; i++) {
        const d1 = Math.abs(th[i] - th[i - 1]);
        const d2 = Math.abs(th[i + 1] - th[i]);
        if (d1 > worst) worst = d1;
        if (d1 > MAX_DTH || d2 > MAX_DTH || pass < 10) {
          tmp[i] = 0.25 * th[i - 1] + 0.5 * th[i] + 0.25 * th[i + 1];
        }
      }
      th.set(tmp);
      if (pass >= 10 && worst <= MAX_DTH * 1.01) break;
    }

    const rX = new Float32Array(n);
    const rZ = new Float32Array(n);
    const rS = new Float32Array(n);
    let cx = rawX[0], cz = rawZ[0];
    rX[0] = cx; rZ[0] = cz; rS[0] = 0;
    for (let i = 1; i < n; i++) {
      const a = 0.5 * (th[i - 1] + th[i]);
      cx += Math.cos(a) * pas;
      cz += Math.sin(a) * pas;
      rX[i] = cx; rZ[i] = cz; rS[i] = i * pas;
    }
    return { outX: rX, outZ: rZ, outS: rS, longueur: (n - 1) * pas };
  }

  function altitudeProfil(s) {
    if (s <= PROFIL_ALT[0][0]) return PROFIL_ALT[0][1];
    for (let i = 0; i < PROFIL_ALT.length - 1; i++) {
      const s0 = PROFIL_ALT[i][0], y0 = PROFIL_ALT[i][1];
      const s1 = PROFIL_ALT[i + 1][0], y1 = PROFIL_ALT[i + 1][1];
      if (s <= s1) {
        const u = clamp((s - s0) / Math.max(1e-6, s1 - s0), 0, 1);
        const sm = u * u * (3 - 2 * u);
        return lerp(y0, y1, sm);
      }
    }
    return PROFIL_ALT[PROFIL_ALT.length - 1][1];
  }

  function creer(graine, options) {
    graine = graine || 313;
    options = options || {};

    const brut = resampleUniform(POINTS_BRUTS, PAS);
    const { outX, outZ, outS, longueur } = lisserCourbes(brut.outX, brut.outZ, brut.n, PAS);
    const n = brut.n;

    // Élévation côtière fluide et lissée (pente douce <= 8 %)
    const y = new Float32Array(n);
    for (let i = 0; i < n; i++) y[i] = altitudeProfil(outS[i]);
    const yTmp = new Float32Array(n);
    for (let pass = 0; pass < 18; pass++) {
      yTmp[0] = y[0]; yTmp[n - 1] = y[n - 1];
      for (let i = 1; i < n - 1; i++) yTmp[i] = 0.25 * y[i - 1] + 0.5 * y[i] + 0.25 * y[i + 1];
      y.set(yTmp);
    }

    // Localiser exactement le Viaduc du Vallon des Auffes sur la polyligne lissée. Relevé RGE ALTI
    // (lot marseille-relief) : l'eau de la calanque passe sous l'axe de (−1853 ; 1187) à (−1870 ;
    // 1213), et le sol reste 3 m ou plus sous la chaussée sur 88 m, de culée à culée.
    let idxVallon = Math.round(2200 / PAS);
    let bestDVallon = Infinity;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(outX[i] - (-1861.5), outZ[i] - 1200);
      if (d < bestDVallon) { bestDVallon = d; idxVallon = i; }
    }
    const sVallon = idxVallon * PAS;
    const pontDebut = Math.max(1800, Math.round((sVallon - 44) / PAS) * PAS);
    const pontFin = pontDebut + 88;
    const ponts = [{ debut: pontDebut, fin: pontFin, nom: 'Viaduc du Vallon des Auffes', longueur: pontFin - pontDebut }];

    // Aplanir délicatement le tablier du Viaduc du Vallon des Auffes
    const yPont = y[Math.min(n - 1, Math.round((pontDebut + pontFin) * 0.5 / PAS))];
    for (let i = 0; i < n; i++) {
      const s = outS[i];
      if (s >= pontDebut - 32 && s <= pontFin + 32) {
        const dBord = s < pontDebut ? (pontDebut - s) : (s > pontFin ? s - pontFin : 0);
        const wP = dBord <= 0 ? 1 : (1 - dBord / 32) * (1 - dBord / 32) * (3 - 2 * (1 - dBord / 32));
        y[i] = lerp(y[i], yPont, wP);
      }
    }

    // Cap, courbure, pente, dévers
    const cap = new Float32Array(n);
    const courbureRaw = new Float32Array(n);
    const courbure = new Float32Array(n);
    const penteRaw = new Float32Array(n);
    const pente = new Float32Array(n);
    const devers = new Float32Array(n);

    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      cap[i] = Math.atan2(outZ[b] - outZ[a], outX[b] - outX[a]);
    }
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      let dc = cap[b] - cap[a];
      while (dc > PI) dc -= TWO_PI;
      while (dc < -PI) dc += TWO_PI;
      courbureRaw[i] = dc / ((b - a) * PAS);
    }
    for (let i = 0; i < n; i++) {
      const a2 = Math.max(0, i - 2), a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), b2 = Math.min(n - 1, i + 2);
      courbure[i] = clamp((courbureRaw[a2] + 2 * courbureRaw[a] + 3 * courbureRaw[i] + 2 * courbureRaw[b] + courbureRaw[b2]) / 9, -1 / 24, 1 / 24);
    }
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      penteRaw[i] = (y[b] - y[a]) / ((b - a) * PAS);
    }
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      pente[i] = (penteRaw[a] + penteRaw[i] + penteRaw[b]) / 3;
    }

    const arriveeS = Math.round((longueur - 240) / PAS) * PAS;
    for (let i = 0; i < n; i++) {
      const s = outS[i];
      let dv = clamp(-courbure[i] * 1.15, -0.035, 0.035);
      if (s < 140 || s > arriveeS - 40 || (s >= pontDebut - 8 && s <= pontFin + 8)) dv = 0;
      devers[i] = dv;
    }

    // Vibreurs urbains sur les virages marqués de la Corniche
    const vibreur = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const s = outS[i];
      if (s < 140 || s > arriveeS) continue;
      if (Math.abs(courbure[i]) > 0.0085) vibreur[i] = 3;
    }

    // Limites latérales urbaines côtières (glissières/parapets propres)
    const limiteG = new Float32Array(n);
    const limiteD = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const s = outS[i];
      let lg = DEMI_L + 2.4;
      let ld = DEMI_L + 2.2;
      if (s >= pontDebut && s <= pontFin) {
        lg = DEMI_L + 1.1;
        ld = DEMI_L + 1.1;
      }
      limiteG[i] = lg;
      limiteD[i] = ld;
    }

    // Projeter chaque repère sur son s exact
    const lieux = LANDMARKS_REF.map(lm => {
      let bi = 0, bd = Infinity;
      for (let i = 0; i < n; i++) {
        const d = Math.hypot(outX[i] - lm.x, outZ[i] - lm.z);
        if (d < bd) { bd = d; bi = i; }
      }
      return { nom: lm.nom, categorie: lm.categorie, s: bi * PAS, x: outX[bi], z: outZ[bi] };
    });

    const c = {
      id: 'marseille',
      nom: 'Marseille · Vieux-Port → Corniche',
      graine: graine || 313,
      theme: 'cote',
      ouvert: true,
      topologie: 'ouvert',
      depart: 0,
      arrivee: arriveeS,
      zoneDeceleration: [arriveeS, longueur],
      n, pas: PAS, longueur, largeur: LARGEUR,
      x: outX, y, z: outZ, cap, courbure, pente, devers, vibreur, limiteG, limiteD,
      ligne: new Float32Array(n), vitesse: new Float32Array(n),
      tunnel: null,
      couverts: [],
      ponts,
      bords: [],
      lieux,
      marseille: {
        ndlg: { x: -193, z: 1347, y: 148, nom: 'Notre-Dame de la Garde' },
        viaduc: ponts[0],
        provenance: PROVENANCE
      }
    };

    if (B.circuit && B.circuit.preparerParcours) {
      B.circuit.preparerParcours(c);
    }

    // Vitesses fluides Grand Prix urbain côtier
    for (let i = 0; i < n; i++) {
      c.vitesse[i] = clamp(c.vitesse[i], 18, 84);
      if (outS[i] > arriveeS) {
        const f = (outS[i] - arriveeS) / (longueur - arriveeS + 1);
        c.vitesse[i] = lerp(c.vitesse[i], 8, f);
      }
    }

    return c;
  }

  function valider(c) {
    const problems = [];
    if (!c) return ['circuit null'];
    if (c.id !== 'marseille') problems.push('c.id !== marseille');
    if (c.ouvert !== true) problems.push('c.ouvert !== true');
    if (c.depart !== 0) problems.push('c.depart !== 0');
    if (c.longueur < 5500 || c.longueur > 6500) problems.push('longueur hors plage: ' + c.longueur);
    if (c.arrivee <= 5000 || c.longueur <= c.arrivee + 180) problems.push('arrivee invalide');
    if (!c.ponts || c.ponts.length !== 1) problems.push('Viaduc du Vallon des Auffes manquant');
    if (!c.x || !c.y || !c.z || !c.cap || !c.courbure || !c.pente) problems.push('tableaux manquants');
    for (let i = 0; i < c.n; i++) {
      if (!isFinite(c.x[i]) || !isFinite(c.y[i]) || !isFinite(c.z[i])) { problems.push('non-fini i=' + i); break; }
      if (Math.abs(c.pente[i]) > 0.12) { problems.push('pente excessive i=' + i + ': ' + c.pente[i]); break; }
    }
    return problems;
  }

  B.marseille = { creer, valider, PROVENANCE };
})(globalThis.BITUME = globalThis.BITUME || {});
if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.BITUME.marseille;
