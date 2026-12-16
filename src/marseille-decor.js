/* BITUME — Décor côtier réel Marseille · Vieux-Port → Pharo → Viaduc du Vallon des Auffes →
   Corniche Kennedy → Notre-Dame de la Garde → Plages du Prado → Statue de David.
   Champ de hauteur 2D monovalué (13 floats/sommet FERRO 0.3.15), mer Méditerranée mat=12,
   zéro dépendance, zéro Math.random(). */
(function (B) {
  'use strict';

  const FINITIONS = B.catalogueFerro?.decor;
  const PONTON = FINITIONS?.ponton.mat ?? 26.125, GALVANISE = FINITIONS?.galvanise.mat ?? .25;
  const CALCAIRE = FINITIONS?.calcaire.mat ?? 23.25;
  const FLOATS_VERT = 13;
  const PI = Math.PI;
  const NIVEAU_MER = -0.35;
  // Axe du bassin du Vieux-Port dans le sens de course, du quai des Belges (60 ; 130) aux
  // forts (−650 ; 220), relevé sur le bâti BD TOPO des quais : direction unitaire [x, z].
  const AXE_BASSIN = (() => { const dx = -710, dz = 90, l = Math.hypot(dx, dz); return [dx / l, dz / l]; })();

  // Ponts maçonnés de la Corniche, hors viaduc du Vallon des Auffes (lot marseille-relief, 13/12/2026).
  // Emprises BD TOPO de l'IGN (constructions « Pont », docs/references/marseille-2026/sources/
  // bdtopo-ponts-20261213.json) projetées sur l'axe joué ; arches et pierre relevées dans Google Earth 3D.
  // Le relief RGE ALTI montre l'eau passer sous la chaussée : le terrain y est creusé comme sous le viaduc
  // et la maçonnerie porte la route, ses trottoirs et ses lampadaires. arches : [abscisse du centre,
  // portée] ; naissance : hauteur des retombées au-dessus de l'eau.
  const PONTS_MACONNES = Object.freeze([
    Object.freeze({ nom: 'Pont de la Fausse-Monnaie', debut: 2844.5, fin: 2892, naissance: 6.0,
      arches: Object.freeze([[2855.5, 10], [2868, 10], [2880.5, 10]]), pierre: Object.freeze([0.80, 0.76, 0.67]) }),
    Object.freeze({ nom: 'Pont à une arche de la Corniche', debut: 3115, fin: 3145.5, naissance: 4.0,
      arches: Object.freeze([[3126, 6]]), pierre: Object.freeze([0.74, 0.71, 0.64]) })
  ]);
  // Culées prolongées de 6 m dans le mur de soutènement voisin (BD TOPO, construction linéaire).
  const PONT_MARGE = 6;
  function _pontMaconne(s) {
    for (let i = 0; i < PONTS_MACONNES.length; i++) {
      const p = PONTS_MACONNES[i];
      if (s >= p.debut - PONT_MARGE && s <= p.fin + PONT_MARGE) return p;
    }
    return null;
  }

  // Relief réel (lot marseille-relief, 13/12/2026) : grille RGE ALTI de 8 m générée par
  // tools/preparer-marseille-relief.mjs, décodée une seule fois. Sans elle, relief procédural.
  if (typeof require === 'function' && !B.marseilleReliefData) {
    try { require('./marseille-relief-data.js'); } catch (_) {}
  }
  let _relief = null, _reelW = 0;
  function _reliefGrille() {
    if (_relief !== null) return _relief || null;
    const D = B.marseilleReliefData;
    if (!D || D.unite !== 0.1) { _relief = false; return null; }
    const n = D.nx * D.nz, h = new Float32Array(n);
    const bin = typeof atob === 'function' ? atob(D.donnees) : Buffer.from(D.donnees, 'base64').toString('binary');
    let p = 0, prec = 0;
    for (let k = 0; k < n; k++) {
      let zz = 0, m = 1, o;
      do { o = bin.charCodeAt(p++); zz += (o & 127) * m; m *= 128; } while (o & 128);
      prec += zz & 1 ? -(zz + 1) / 2 : zz / 2;
      h[k] = prec / 10;
    }
    _relief = { h, x0: D.x0, z0: D.z0, pas: D.pas, nx: D.nx, x1: D.x0 + (D.nx - 1) * D.pas, z1: D.z0 + (D.nz - 1) * D.pas };
    return _relief;
  }
  // Altitude réelle bilinéaire (null hors grille) ; _reelW reçoit la couverture, 1 au-delà de 48 m du bord.
  function _reel(x, z) {
    const R = _reliefGrille();
    if (!R || x <= R.x0 || z <= R.z0 || x >= R.x1 || z >= R.z1) return null;
    const fx = (x - R.x0) / R.pas, fz = (z - R.z0) / R.pas, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const h = R.h, k = j * R.nx + i;
    _reelW = _smoothstep(0, 48, Math.min(x - R.x0, R.x1 - x, z - R.z0, R.z1 - z));
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + R.nx] * (1 - u) + h[k + R.nx + 1] * u) * v;
  }

  function _clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function _lerp(a, b, t) { return a + (b - a) * t; }
  function _smoothstep(lo, hi, x) {
    const t = _clamp((x - lo) / (hi - lo), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function hache(a, b) {
    let h = (Math.imul(a | 0, 2654435761) ^ Math.imul(b | 0, 40503)) >>> 0;
    h = Math.imul((h >>> 16) ^ h, 0x45d9f3b) >>> 0;
    h = Math.imul((h >>> 16) ^ h, 0x45d9f3b) >>> 0;
    h = (h >>> 16) ^ h;
    return (h & 0x7fffffff) / 0x7fffffff;
  }

  function _noise2(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
    const a = hache(ix, iz), b = hache(ix + 1, iz);
    const c2 = hache(ix, iz + 1), d = hache(ix + 1, iz + 1);
    return a * (1 - sx) * (1 - sz) + b * sx * (1 - sz) + c2 * (1 - sx) * sz + d * sx * sz;
  }

  function _fbm(x, z, oct) {
    let v = 0, a = 1, f = 1, t = 0;
    for (let o = 0; o < oct; o++) { v += a * _noise2(x * f, z * f); t += a; a *= 0.5; f *= 2.03; }
    return v / t;
  }

  function _ridge(x, z, oct) {
    let v = 0, a = 1, f = 1, t = 0;
    for (let o = 0; o < oct; o++) { v += a * (1 - Math.abs(_noise2(x * f, z * f) * 2 - 1)); t += a; a *= 0.5; f *= 2.07; }
    return v / t;
  }

  // ============================================================ lot V1 « Marseille d'après les vrais lieux »
  // Emprises bâties relevées dans docs/references/marseille-2026/coeur.json (OpenStreetMap
  // et ses contributeurs, ODbL ; tuiles OpenFreeMap, schéma OpenMapTiles ; projet emprise),
  // même repère métrique local que le circuit (x Est, z Sud, origine 43,2962 N / 5,3734 E).
  // Chaque entrée : [x centre, z centre, largeur, profondeur, hauteur connue (0 = inconnue)].
  // Les hauteurs inconnues restent au défaut de zone (15-21 m sur le quai, 10-17 m au Panier)
  // tirées à la graine ; aucun appel réseau pendant la partie.
  const BATIMENTS_QUAI_NORD = [[-602.5,5.5,15,31.5,33],[-573,-64.5,52,47.5,33],[-554,-17,32.5,28,0],[-538.5,-37.5,19,18,0],[-529,-85,6.5,14,0],[-520,-32,19.5,26,0],[-507.5,-56,48,26,0],[-496,-36,22,25,0],[-467,17,54.5,25.5,22],[-454.5,-65,62,21.5,11],[-420,-38.5,36.5,25,0],[-399.5,19,10,7,0],[-395.5,-79,20.5,26.5,19],[-359,-54.5,14,10,0],[-338.5,-1.5,54.5,25,22],[-287,-35.5,42,64,0],[-283.5,-15,34.5,20.5,20],[-272,-16,13,18.5,23],[-219.5,-11.5,9,10,0],[-190.5,-27.5,98,28,22],[-155,-82.5,13.5,20,0],[-113,-34,16.5,10,0],[-103.5,-46.5,9.5,12,0],[-97,-47.5,8,11,0],[-91,-43.5,8.5,21.5,0],[-75.5,-45.5,11,21.5,0],[-64,-52,8.5,13.5,0],[-55.5,-74.5,9,12,22],[-47.5,-74,8.5,9.5,22],[-42.5,-44,19,14,0],[-35,-77.5,8.5,10.5,22],[-27,-36,8.5,8.5,22],[-22.5,-55,15,21.5,22],[-12,-58,11,18.5,26],[-8.5,-32,9.5,14.5,8],[5,-59,28.5,22,26],[11.5,-25,11,17,26],[28,-25,26,30.5,30],[52.5,-69,27.5,21.5,26],[64.5,-47.5,24,23.5,26],[74.5,-49,9,8,4],[79.5,-39.5,14,18.5,30],[86.5,18,8,11,22],[92,18,10.5,15,19],[99.5,-23.5,11.5,10,19],[108.5,-10.5,8.5,7.5,11]];
  const BATIMENTS_PANIER = [[-606.5,-239,7.5,7,0],[-601.5,-200.5,11.5,7,0],[-592,-117,10,20.5,0],[-583.5,-228.5,11.5,7,0],[-576,-177.5,6,12,0],[-566.5,-334.5,15,8.5,0],[-561,-219.5,11.5,7,0],[-554.5,-282,15.5,12.5,0],[-547.5,-218,12,7,0],[-541,-322.5,22.5,13.5,0],[-535.5,-177.5,8,15,0],[-528,-157.5,53.5,19,0],[-520.5,-257.5,7.5,6.5,0],[-514,-188,10.5,8,0],[-507.5,-389,10.5,10.5,0],[-502,-313,8.5,12.5,0],[-494.5,-431.5,9.5,11.5,0],[-489,-227.5,10.5,7,0],[-485.5,-236.5,10,7,0],[-479.5,-320.5,7,9.5,0],[-474.5,-223.5,14.5,10,0],[-468.5,-185,21,23.5,0],[-465.5,-156.5,7,11.5,0],[-456,-229,22,23.5,0],[-449,-468.5,18,15.5,10],[-442.5,-273.5,8,14,0],[-436,-112.5,52,44.5,22],[-429.5,-342.5,8.5,11,0],[-421,-148.5,12.5,18,0],[-415,-220.5,9,8.5,0],[-409,-339,7.5,13.5,0],[-405.5,-140.5,8,10,0],[-398.5,-337.5,7,14,0],[-393.5,-321,15.5,18.5,0],[-386.5,-148.5,6.5,8.5,0],[-380.5,-138,13,12,0],[-373.5,-429,9.5,19,15],[-369.5,-409.5,7,12,19],[-361,-382,6.5,13,15],[-357,-449.5,27.5,16,0],[-351,-225.5,12,11.5,0],[-341,-110.5,28,38.5,19],[-331.5,-370.5,11,8,0],[-312,-450.5,8.5,7.5,15],[-294,-361,18,11.5,0],[-279.5,-428,10,13.5,0],[-261.5,-464,15.5,18,15],[-243,-363,15,14,0],[-224.5,-352.5,6.5,7.5,0],[-205,-411,21,17.5,0],[-190.5,-385,24.5,15,0],[-149,-416.5,34.5,28,19],[-135.5,-278.5,9,12.5,4],[-110.5,-151.5,20,14,0],[-96.5,-327,12,8,4],[-82.5,-304,34,26.5,26]];

  function couperAccotement(c, s, type) {
    if (!c || c.id !== 'marseille') return false;
    if (type !== 'herbe' && type !== 'jupe') return false;
    if (_pontMaconne(s)) return true;
    if (!c.ponts) return false;
    for (let i = 0; i < c.ponts.length; i++) {
      const p = c.ponts[i];
      if (s > p.debut + 2 && s < p.fin - 2) return true;
    }
    return false;
  }

  // Ouvrages propres au décor de Marseille : les soutènements génériques ne s'y posent pas.
  function ouvrages(c) {
    if (!c || c.id !== 'marseille') return [];
    return PONTS_MACONNES.map(p => ({ debut: p.debut - PONT_MARGE, fin: p.fin + PONT_MARGE, nom: p.nom }));
  }

  // Index spatial des échantillons de route (CELL = 360, recherche ±3 → couvre ±1080 m sans saut)
  function _buildGrilleRoute(c) {
    const P = c.pas, n = c.n, CELL = 360;
    const map = new Map();
    for (let i = 0; i < n; i += 2) {
      const cx = Math.floor(c.x[i] / CELL), cz = Math.floor(c.z[i] / CELL);
      const key = cx + ',' + cz;
      let arr = map.get(key);
      if (!arr) { arr = []; map.set(key, arr); }
      arr.push(i);
    }
    return { map, CELL, P, n, c };
  }

  function _queryRoute(gr, x, z) {
    const { map, CELL, P, n, c } = gr;
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    let bestIdx = -1, bestD2 = 1e18;
    let sumY = 0, sumW = 0;
    for (let dx = -3; dx <= 3; dx++) {
      for (let dz = -3; dz <= 3; dz++) {
        const arr = map.get((cx + dx) + ',' + (cz + dz));
        if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const i = arr[k];
          const ddx = c.x[i] - x, ddz = c.z[i] - z;
          const d2 = ddx * ddx + ddz * ddz;
          if (d2 < bestD2) { bestD2 = d2; bestIdx = i; }
          if (d2 < 320 * 320) {
            const w = 1 / ((d2 + 160) * (d2 + 160));
            sumY += c.y[i] * w; sumW += w;
          }
        }
      }
    }
    if (bestIdx < 0) {
      for (let i = 0; i < n; i += 4) {
        const ddx = c.x[i] - x, ddz = c.z[i] - z, d2 = ddx * ddx + ddz * ddz;
        if (d2 < bestD2) { bestD2 = d2; bestIdx = i; }
      }
      if (bestIdx < 0) bestIdx = 0;
    }
    // Raffinement local autour de bestIdx
    for (let i = Math.max(0, bestIdx - 2); i <= Math.min(n - 1, bestIdx + 2); i++) {
      const ddx = c.x[i] - x, ddz = c.z[i] - z, d2 = ddx * ddx + ddz * ddz;
      if (d2 < bestD2) { bestD2 = d2; bestIdx = i; }
    }
    const i = bestIdx;
    const iNext = Math.min(n - 1, i + 1), iPrev = Math.max(0, i - 1);
    const tx = c.x[iNext] - c.x[iPrev], tz = c.z[iNext] - c.z[iPrev];
    const tl = Math.hypot(tx, tz) || 1;
    // Vecteur droit route : d > 0 = côté MER (Nord/Ouest), d < 0 = côté TERRE (Est/collines)
    const rx = -tz / tl, rz = tx / tl;
    let dSigned = (x - c.x[i]) * rx + (z - c.z[i]) * rz;
    // Avant le départ (projection négative sur le premier pas), la tangente du quai réel
    // (lot marseille-bati) pointe 11° plus au nord que le bassin : mesurée sur elle, toute la
    // cuvette de la Canebière basculait « en colline » (+10 à +25 m contre RGE ALTI). On y
    // mesure donc la distance latérale sur l'axe du bassin du Vieux-Port (quai des Belges →
    // forts, sens de course), avec un fondu sur 60 m : pas de couture le long de la normale
    // du départ. Même convention : d > 0 à droite du sens de marche.
    if (i === 0) {
      const avant = -((x - c.x[0]) * tx + (z - c.z[0]) * tz) / tl;
      if (avant > 0) {
        const dBassin = -(x - c.x[0]) * AXE_BASSIN[1] + (z - c.z[0]) * AXE_BASSIN[0];
        dSigned = _lerp(dSigned, dBassin, _smoothstep(0, 60, avant));
      }
    }
    const absD = Math.sqrt(bestD2);
    const yRoute = c.y[i];
    const ySmooth = sumW > 0 ? (sumY / sumW) : yRoute;
    return { idx: i, d: dSigned, absD, yRoute, ySmooth, s: i * P };
  }

  // Champ de hauteur 2D monovalué H(x, z) — garanti SOUS la chaussée & creusé sous le Viaduc du Vallon des Auffes
  let _dernierQ = null;
  function _H(x, z, gr, c) {
    const q = _queryRoute(gr, x, z);
    _dernierQ = q;
    const { absD, d, yRoute, ySmooth, s } = q;
    const pont = c.ponts && c.ponts[0];

    // Calanque du Vallon des Auffes sous le viaduc : creusée sous la mer (-4.2 m)
    let sousPont = 0;
    if (pont && absD < 74 && s >= pont.debut - 26 && s <= pont.fin + 26) {
      const uS = _smoothstep(pont.debut - 24, pont.debut + 8, s) * (1 - _smoothstep(pont.fin - 8, pont.fin + 24, s));
      const uD = 1 - _smoothstep(24, 74, absD);
      sousPont = uS * uD;
    }

    // Une maille du relief fait 24 m : garder aussi ses sommets extérieurs sous le plateau du box.
    if (c.stands && s >= c.stands.debut-48 && s <= c.stands.fin+48 && d > -34 && d < c.stands.dFond+36) {
      return yRoute - 1.4 - 36*Math.abs(c.pente[q.idx] || 0);
    }
    const yR = _reel(x, z), wR = yR === null ? 0 : _reelW;
    // Sous le tablier du viaduc du Vallon des Auffes et des ponts maçonnés : la vraie eau, toujours 3 m
    // sous la chaussée.
    const sousTablier = wR > 0 && absD < 30 && ((pont && s >= pont.debut - 4 && s <= pont.fin + 4) || _pontMaconne(s) !== null);

    // Bandeau de sécurité chaussée (absD <= 28 m toujours <= yRoute - 0.55 m !)
    if (absD <= 28 && !sousTablier) {
      const tB = _smoothstep(10, 28, absD);
      let hApron = yRoute - 0.58 - tB * 0.65;
      // Côté mer au Vieux-Port / plages : pente douce vers l'eau dès 15 m (relief procédural)
      if (d > 14 && s < 750 && wR < 1) {
        hApron = _lerp(hApron, -3.6, _smoothstep(14, 28, d) * (1 - wR));
      }
      // Relief réel : au-delà du trottoir, le bandeau peut descendre vers le quai, la plage ou la
      // falaise mesurés, jamais monter au-dessus de la chaussée.
      if (wR > 0 && absD > 13 && yR < hApron) hApron = _lerp(hApron, Math.max(yR, -4.4), _smoothstep(13, 28, absD) * wR);
      if (sousPont > 0 && wR < 1) hApron = _lerp(hApron, -4.4, sousPont * (1 - wR));
      return hApron;
    }
    if (wR >= 1) return _Hreel(x, z, q, yR, sousTablier, c);
    const hS = _Hsynth(x, z, c, q, sousPont);
    return wR > 0 ? _lerp(hS, _Hreel(x, z, q, yR, sousTablier, c), wR) : hS;
  }

  // Relief RGE ALTI hors bandeau. Une seule assise est aplanie : le môle du MuCEM. (Le plateau du
  // Stade Vélodrome, implanté à 1,6 km de sa vraie place par le lot V1, est retiré avec le stade.)
  function _Hreel(x, z, q, yR, sousTablier, c) {
    let h = yR;
    // Sous le tablier : l'eau de la calanque approfondie à 2,5 m dans l'axe, la roche des culées gardée.
    if (sousTablier) h = h < 0 ? Math.min(h, _lerp(-2.5, h, _smoothstep(8, 30, q.absD))) : Math.min(h, q.yRoute - 3);
    // Môle J4 sous le MuCEM : le MNT, sans le bâtiment, s'effondre vers la mer sous ses angles ;
    // la dalle réelle du môle reste à 2,4 m sous tout le cube de 72 m.
    if (x > -1052 && x < -956 && z > -107 && z < -11) {
      const wM = 1 - _smoothstep(38, 46, Math.max(Math.abs(x + 1004), Math.abs(z + 59)));
      if (wM > 0) h = _lerp(h, 2.4, wM);
    }
    return h;
  }

  // Relief procédural d'origine (hors grille RGE ALTI et fondu de bord).
  function _Hsynth(x, z, c, q, sousPont) {
    const { absD, d, yRoute, ySmooth, s } = q;
    const noise = (_fbm(x * 0.0028 + 3.1, z * 0.0028 - 1.7, 4) - 0.5) * 14;
    const calanque = _ridge(x * 0.0018 + 1.4, z * 0.0018 + 2.9, 4);

    // 1. Côté MER (d > 0) : falaises calcaires de la Corniche, plages des Catalans / Prophète / Prado, bassin du Vieux-Port
    if (d > 0) {
      // Plages sableuses douces : Catalans (1380..1680), Prophète (3450..3850), Prado (4900..6100)
      const estPlage =
        _smoothstep(1340, 1440, s) * (1 - _smoothstep(1620, 1740, s)) +
        _smoothstep(3400, 3520, s) * (1 - _smoothstep(3780, 3900, s)) +
        _smoothstep(4860, 5150, s);
      const plageT = _clamp(estPlage, 0, 1);

      // Promontoire rocheux du Pharo (s = 820..1260) : reste au-dessus de l'eau jusqu'à d = 105 m
      const wPharo = _smoothstep(780, 920, s) * (1 - _smoothstep(1180, 1320, s));
      const limiteCote = _lerp(56, 118, Math.max(plageT * 0.75, wPharo));

      const fDescente = _smoothstep(26, limiteCote, d);
      const hPlage = _lerp(yRoute - 0.9, -4.4, fDescente) + Math.sin(d * 0.05) * 0.3 * (1 - fDescente);
      const hFalaise = _lerp(yRoute - 0.9, -5.0, _smoothstep(26, 72 + wPharo * 48, d)) +
        (calanque * 7.5 - 2.0) * (1 - _smoothstep(55, 115, d)) * _smoothstep(28, 42, d);
      let hMer = _lerp(hFalaise, hPlage, plageT);

      // Bassin du Vieux-Port (s < 760) : quai net tombant dans le port
      if (s < 780) {
        const wPort = 1 - _smoothstep(680, 780, s);
        const hPort = _lerp(yRoute - 0.6, -4.0, _smoothstep(16, 36, d));
        hMer = _lerp(hMer, hPort, wPort);
      }

      // Rive nord du Vieux-Port (lot V1) : quai, rangée du quai, hôtel de ville, trois
      // buttes du Panier (Saint-Laurent, Moulins, Carmes — « Le Panier », Wikipédia),
      // La Joute. Bande terrestre en coordonnées monde (z ≤ +20), raccordée au fond marin.
      // Gardes par boîte : la mathématique heavy ne tourne que dans la bande.
      let hMerSortie = hMer;
      if (z < 70 && x > -1120 && x < 190) {
        const xBand = _smoothstep(-1120, -1040, x) * (1 - _smoothstep(90, 190, x));
        const wSud = 1 - _smoothstep(20, 70, z);
        const wNord = _smoothstep(-620, -520, z);
        const wBand = xBand * wSud * wNord;
        if (wBand > 0) {
          const wVille = _smoothstep(-60, -140, z);
          const hVille = _lerp(2.6, _lerp(5.5, 3.0, _smoothstep(-350, -560, z)), wVille);
          const gButte = (cx, cz, sg) => {
            const dd = (x - cx) * (x - cx) + (z - cz) * (z - cz);
            return Math.exp(-dd / (2 * sg * sg));
          };
          const hBut = (18 * gButte(-740, -90, 160) + 26 * gButte(-320, -170, 200) + 22 * gButte(-150, -470, 220))
            * _smoothstep(-60, -160, z);
          hMerSortie = _lerp(hMerSortie, hVille + hBut, wBand);
        }
      }

      // Quai de la Fraternité / estacade est : coin terrestre à l'est du bassin, où la
      // position réelle de l'Ombrière a été relevée (60 ; 173).
      if (x > 30 && x < 175 && z > 40 && z < 360) {
        const wEst = _smoothstep(30, 55, x) * (1 - _smoothstep(140, 175, x))
          * _smoothstep(40, 70, z) * (1 - _smoothstep(320, 360, z));
        if (wEst > 0) hMerSortie = _lerp(hMerSortie, 2.6, wEst);
      }

      // Promontoire élargi : le Palais du Pharo (relevé à s≈1096, d≈+243) tient sur le
      // plateau, côté mer de la piste.
      if (wPharo > 0) {
        const hPlat = (yRoute - 2.2) - _smoothstep(280, 420, d) * (yRoute + 3.5);
        const wPlat = wPharo * _smoothstep(16, 80, d);
        if (wPlat > 0 && hPlat > hMerSortie) hMerSortie = _lerp(hMerSortie, hPlat, wPlat);
      }

      // Éperon de La Joute : le fort Saint-Jean (relevé à -856 ; 167, avant le
      // promontoire du Pharo en abscisse) tient sur un piton terrestre au bord de la
      // passe, indépendant de wPharo. Garde absD : jamais sous la chaussée.
      if (x > -1000 && x < -700 && z > 20 && z < 320) {
        const dJoute = Math.hypot(x - (-856), z - 167);
        const wJoute = (1 - _smoothstep(60, 130, dJoute)) * _smoothstep(60, 150, absD);
        if (wJoute > 0) hMerSortie = _lerp(hMerSortie, 7.5, wJoute);
      }

      // Butte des Cinq-Avenues / cours Julien (position réelle relevée : 804 ; 297).
      // Porte + interpolation : la queue de la gaussienne ne remonte jamais le fond marin.
      if (x > 350 && x < 1260 && z > -160 && z < 760) {
        const dCJ = Math.hypot(x - 804, z - 297);
        const gCJ = 16 * Math.exp(-(dCJ * dCJ) / 88200) * _smoothstep(60, 150, absD);
        if (gCJ > 0.05 && gCJ > hMerSortie) hMerSortie = _lerp(hMerSortie, gCJ, _smoothstep(0.05, 1.0, gCJ));
      }

      if (sousPont > 0) hMerSortie = _lerp(hMerSortie, -4.6, sousPont);
      return hMerSortie;
    }

    // 2. Côté TERRE (d <= 0) : relief 100 % continu en coordonnées monde (x, z) — zéro couture de Voronoi !
    const distTerre = -d;
    const fColline = _smoothstep(28, 360, distTerre);
    // Plaine du Prado / Parc Borély (Sud-Est, z > 3150) douce ; relief calcaire marseillais ailleurs
    const wPrado = _smoothstep(3050, 3550, z);
    // Colline du Roucas-Blanc / Parc Valmer (monde [-420, 2550])
    const dRoucas = Math.hypot(x - (-420), z - 2550);
    const hRoucas = 52 * Math.exp(-(dRoucas * dRoucas) / (2 * 480 * 480));
    // Colline de Notre-Dame de la Garde (pic exact à x = -193, z = 1347, y ≈ 148 m)
    const nd = c.marseille && c.marseille.ndlg ? c.marseille.ndlg : { x: -193, z: 1347, y: 148 };
    const dND = Math.hypot(x - nd.x, z - nd.z);
    const hND = (nd.y - 16) * Math.exp(-(dND * dND) / (2 * 330 * 330));

    const hMonde = _lerp(18 + hRoucas + hND + calanque * 28 + noise, 5 + calanque * 6 + noise * 0.3, wPrado);
    let hTerre = _lerp(yRoute - 1.1, _lerp(ySmooth, hMonde, fColline), _smoothstep(28, 88, distTerre));
    if (dND < 900) {
      // Garantir la hauteur exacte du sommet NDG sans écraser la chaussée
      const mRoute = _smoothstep(34, 120, absD);
      const hSommet = 16 + hND + calanque * 8 * (1 - _smoothstep(100, 30, dND));
      hTerre = Math.max(hTerre, _lerp(hTerre, hSommet, mRoute));
    }

    // Butte des Cinq-Avenues / cours Julien (lot V1, position réelle relevée : 804 ; 297).
    // Garde par boîte : la mathématique heavy ne tourne que près du lieu, jamais sous la chaussée.
    if (x > 350 && x < 1260 && z > -160 && z < 760) {
      const dCJ2 = Math.hypot(x - 804, z - 297);
      const gCJ2 = 16 * Math.exp(-(dCJ2 * dCJ2) / 88200) * _smoothstep(60, 150, absD);
      if (gCJ2 > 0.05 && gCJ2 > hTerre) hTerre = _lerp(hTerre, gCJ2, _smoothstep(0.05, 1.0, gCJ2));
    }
    if (sousPont > 0) hTerre = _lerp(hTerre, -4.4, sousPont);
    return hTerre;
  }

  function _colorTerrain(x, z, y, ny, q, saison) {
    const { s, d } = q;
    const n1 = _fbm(x * 0.008 + 2.3, z * 0.008 - 4.1, 3);
    // La même plage de couleur relie la garrigue, le calcaire et le sable entre les sommets espacés de 24 m.
    const derive = (n1 - .5) * 12;
    // Relief réel : le côté mer de l'axe n'est plus forcément la mer (Malmousque, le Pharo). La roche
    // claire borde la vraie côte, le sable se limite aux plages et le sol des îlots bâtis est minéral.
    const reel = !!_reliefGrille();
    let roche = 0, plage = 1, urbain = 0;
    if (reel) {
      for (const [ox, oz] of [[16, 0], [-16, 0], [0, 16], [0, -16]]) { const h = _reel(x + ox, z + oz); if (h !== null && h < NIVEAU_MER) roche = 1; }
      if (!roche) for (const [ox, oz] of [[26, 0], [-26, 0], [0, 26], [0, -26]]) { const h = _reel(x + ox, z + oz); if (h !== null && h < NIVEAU_MER) roche = 0.6; }
      plage = (d > 0 && q.absD < 220 ? 1 : 0) * _clamp(
        _smoothstep(1340, 1440, s) * (1 - _smoothstep(1620, 1740, s)) +
        _smoothstep(3400, 3520, s) * (1 - _smoothstep(3780, 3900, s)) +
        _smoothstep(4860, 5150, s), 0, 1);
      roche *= (1 - plage) * (1 - _smoothstep(10, 22, y));
      if (B.marseilleBati && B.marseilleBati.occupe) urbain = B.marseilleBati.occupe(x, z, 9) ? 0.9 : B.marseilleBati.occupe(x, z, 20) ? 0.5 : 0;
    }
    const calcaire = Math.max(_smoothstep(.90, .62, ny),
      .72 * _smoothstep(48, 125, y), reel ? roche : .55 * _smoothstep(5, 28, d + derive));
    let r = .15 + n1 * .09, g = .22 + n1 * .08, b = .08 + n1 * .04;
    if (calcaire > 0) {
      const cn = _fbm(x * .011 + 9.2, z * .011 + 5.7, 3);
      // Calcaire de la côte réelle plus clair (Malmousque, Pharo, Endoume vus dans Google Earth).
      const clair = reel ? .20 * roche : 0;
      r = _lerp(r, .52 + clair + cn * .14, calcaire);
      g = _lerp(g, .49 + clair + cn * .13, calcaire);
      b = _lerp(b, .42 + clair + cn * .11, calcaire);
    }

    const parc = .65 * _smoothstep(4950, 5300, s) * _smoothstep(0, 4, y)
      * (1 - _smoothstep(10, 34, d + derive));
    r = _lerp(r, .10 + n1 * .05, parc);
    g = _lerp(g, .24 + n1 * .07, parc);
    b = _lerp(b, .07 + n1 * .03, parc);

    const sable = (1 - _smoothstep(.6, 5.2, y + (n1 - .5))) * _smoothstep(3, 21, d + derive) * plage;
    r = _lerp(r, .54 + n1 * .10, sable);
    g = _lerp(g, .46 + n1 * .08, sable);
    b = _lerp(b, .30 + n1 * .05 - (1 - _smoothstep(-1.5, 2.6, y)) * .06, sable);

    if (urbain > 0) {
      r = _lerp(r, .53 + n1 * .06, urbain);
      g = _lerp(g, .51 + n1 * .06, urbain);
      b = _lerp(b, .48 + n1 * .05, urbain);
    }
    if (saison && saison.automne) { r *= 1.06; g *= 0.96; b *= 0.90; }
    return [r, g, b];
  }

  function terrain(c, th, interroger, g, ecologie, organique) {
    if (!c || c.id !== 'marseille') return null;
    const saison = (g && typeof g === 'object' && g.saison) || null;
    const decorCinema = !!(g && typeof g === 'object' && g.decorCinema);
    const neigeVolume = decorCinema || !!(g && typeof g === 'object' && g.neigeVolume);
    const horizonMode = (g && typeof g === 'object' && g.horizon) || (decorCinema ? 'couloir' : 'complet');
    // Maille de 12 m depuis le relief réel (lot marseille-relief) : les anses de la Corniche, le
    // Vallon des Auffes et la presqu'île de Malmousque ne tiennent pas dans une maille de 24 m.
    const G = 12;
    const TILE = 192;
    const RANGE = horizonMode === 'couloir' ? 360 : 420;
    const gr = _buildGrilleRoute(c);
    const sommetGrille = (x,z) => _H(x,z,gr,c);
    const liste = [];

    const tuilesActives = new Map(), solParTuile = new Map();
    const activer = (nx, nz) => {
      const cle = nx + ',' + nz;
      if (!tuilesActives.has(cle)) tuilesActives.set(cle, [nx, nz]);
    };

    const rTuiles = Math.ceil(RANGE / TILE);
    let bxMin = Infinity, bxMax = -Infinity, bzMin = Infinity, bzMax = -Infinity;
    for (let i = 0; i < c.n; i++) {
      const cx = c.x[i], cz = c.z[i];
      if (cx < bxMin) bxMin = cx; if (cx > bxMax) bxMax = cx;
      if (cz < bzMin) bzMin = cz; if (cz > bzMax) bzMax = cz;
      if (i % 4 === 0 || i === c.n - 1) {
        const tcx = Math.floor(cx / TILE), tcz = Math.floor(cz / TILE);
        for (let dx = -rTuiles; dx <= rTuiles; dx++) {
          for (let dz = -rTuiles; dz <= rTuiles; dz++) activer(tcx + dx, tcz + dz);
        }
      }
    }
    // Couvrir continûment la colline de Notre-Dame de la Garde et le versant urbain entre Vieux-Port & Corniche
    const nd = c.marseille && c.marseille.ndlg ? c.marseille.ndlg : { x: -193, z: 1347, y: 148 };
    const tx0 = Math.floor(-1500 / TILE), tx1 = Math.floor(450 / TILE);
    const tz0 = Math.floor(350 / TILE), tz1 = Math.floor(2550 / TILE);
    if (!decorCinema) {
      for (let nx = tx0; nx <= tx1; nx++) {
        for (let nz = tz0; nz <= tz1; nz++) activer(nx, nz);
      }
    }
    const ndx = Math.floor(nd.x / TILE), ndz = Math.floor(nd.z / TILE);
    const rNd = decorCinema ? 2 : 3;
    for (let dx = -rNd; dx <= rNd; dx++) for (let dz = -rNd; dz <= rNd; dz++) activer(ndx + dx, ndz + dz);
    // Lot V1 : tuiles de la rive nord du Vieux-Port (quai, ville, buttes du Panier,
    // Joliette) et des Cinq-Avenues — activées comme le secteur NDG, même en cinéma.
    for (let nx = -6; nx <= 0; nx++) for (let nz = -4; nz <= -2; nz++) activer(nx, nz);
    for (let nx = 3; nx <= 5; nx++) for (let nz = 0; nz <= 2; nz++) activer(nx, nz);

    bxMin = Math.min(bxMin - RANGE, -2600);
    bxMax = Math.max(bxMax + RANGE, 700);
    bzMin = Math.min(bzMin - RANGE, -300);
    bzMax = Math.max(bzMax + RANGE, 4500);

    const N_SIDE = Math.round(TILE / G) + 1;
    const nVerts = N_SIDE * N_SIDE;
    const nIdx = (N_SIDE - 1) * (N_SIDE - 1) * 6;

    for (const [nx, nz] of tuilesActives.values()) {
      const tileX0 = nx * TILE, tileZ0 = nz * TILE;
      const tileX1 = tileX0 + TILE, tileZ1 = tileZ0 + TILE;
      const hArr = new Float32Array(nVerts);
      // Abscisse, écart et distance à l'axe de chaque sommet, gardés de _H pour la couleur.
      const qArr = new Array(nVerts);
      let nyMin = Infinity, nyMax = -Infinity;

      for (let k = 0; k < N_SIDE; k++) {
        for (let j = 0; j < N_SIDE; j++) {
          const wy = sommetGrille(tileX0 + j * G, tileZ0 + k * G);
          hArr[k * N_SIDE + j] = wy;
          qArr[k * N_SIDE + j] = _dernierQ;
          if (wy < nyMin) nyMin = wy;
          if (wy > nyMax) nyMax = wy;
        }
      }
      // Inutile d'émettre une tuile entièrement immergée sous la mer
      if (nyMax < NIVEAU_MER - 1.8) continue;

      const sommets = new Float32Array(nVerts * FLOATS_VERT);
      const indices = new Uint32Array(nIdx);
      const herbeTri = [];

      for (let k = 0; k < N_SIDE; k++) {
        for (let j = 0; j < N_SIDE; j++) {
          const idx = k * N_SIDE + j;
          const wx = tileX0 + j * G, wz = tileZ0 + k * G;
          const wy = hArr[idx];
          const hL = j > 0 ? hArr[idx - 1] : sommetGrille(wx - G, wz);
          const hR = j < N_SIDE - 1 ? hArr[idx + 1] : sommetGrille(wx + G, wz);
          const hD = k > 0 ? hArr[idx - N_SIDE] : sommetGrille(wx, wz - G);
          const hU = k < N_SIDE - 1 ? hArr[idx + N_SIDE] : sommetGrille(wx, wz + G);
          let dnx = hL - hR, dny = 2 * G, dnz = hD - hU;
          const nl = Math.hypot(dnx, dny, dnz) || 1;
          dnx /= nl; dny /= nl; dnz /= nl;

          const col = _colorTerrain(wx, wz, wy, dny, qArr[idx], saison);
          let omb = 0;
          if (organique && (decorCinema || neigeVolume) && wy > 0) {
            const sx = -.48, sy = .73, sz = .43, biais = 4.5 + 14 * (1 - dny);
            for (let s = 0; s < 4; s++) {
              const dist = s === 0 ? 78 : s === 1 ? 155 : s === 2 ? 260 : 390;
              const dh = _H(wx + sx * dist, wz + sz * dist, gr, c) - (wy + biais + sy * dist);
              if (dh > 0) omb = Math.max(omb, Math.min(1, dh / (.30 * dist + 15)));
            }
          }
          const off = idx * FLOATS_VERT;
          sommets[off] = wx; sommets[off + 1] = wy; sommets[off + 2] = wz;
          sommets[off + 3] = dnx; sommets[off + 4] = dny; sommets[off + 5] = dnz;
          sommets[off + 6] = 0; sommets[off + 7] = 0; sommets[off + 8] = 0;
          // organicSoil unifié FERRO ; 25.125 active la projection monde et les brins de sol
          // quand les matières procédurales sont en place (mission du 6 décembre 2026).
          // th peut être absent (appels de sonde et suites sans thème) : le repli garde 25.
          sommets[off + 9] = th && th.matieres ? 25.125 : 25;
          sommets[off + 10] = col[0] * (1 - .25 * omb);
          sommets[off + 11] = col[1] * (1 - .21 * omb);
          sommets[off + 12] = col[2] * (1 - .12 * omb);
        }
      }

      let ii = 0;
      for (let k = 0; k < N_SIDE - 1; k++) {
        for (let j = 0; j < N_SIDE - 1; j++) {
          const v00 = k * N_SIDE + j;
          const v10 = (k + 1) * N_SIDE + j;
          const v01 = k * N_SIDE + j + 1;
          const v11 = (k + 1) * N_SIDE + j + 1;
          if ((k + j) & 1) {
            indices[ii++] = v00; indices[ii++] = v11; indices[ii++] = v01;
            indices[ii++] = v00; indices[ii++] = v10; indices[ii++] = v11;
          } else {
            indices[ii++] = v00; indices[ii++] = v10; indices[ii++] = v01;
            indices[ii++] = v10; indices[ii++] = v11; indices[ii++] = v01;
          }
          if (hArr[v00] > 2.2 && sommets[v00 * FLOATS_VERT + 4] >= 0.78 && sommets[v01 * FLOATS_VERT + 4] >= 0.78) {
            herbeTri.push(ii - 6, ii - 3);
          }
        }
      }

      const nappeObj = {
        sommets,
        indices,
        centre: [(tileX0 + tileX1) * 0.5, (nyMin + nyMax) * 0.5, (tileZ0 + tileZ1) * 0.5],
        rayon: Math.hypot(TILE, nyMax - nyMin, TILE) * 0.5
      };
      Object.defineProperty(nappeObj, 'herbeTriangles', { enumerable: false, value: herbeTri });
      Object.defineProperty(nappeObj, 'surfaceType', { enumerable: false, value: 'terrain' });
      if (!solParTuile.has(nx)) solParTuile.set(nx, new Map());
      solParTuile.get(nx).set(nz, sommets);
      liste.push(nappeObj);
    }

    // Archipel du Frioul et île d'If, relief RGE ALTI (lot marseille-frioul) : hors de portée du couloir.
    if (!decorCinema && B.marseilleFrioul) for (const n of B.marseilleFrioul.nappes(NIVEAU_MER)) liste.push(n);

    // Mer Méditerranée turquoise tuilée (mat = 12 → zéro collision PhysX, reflets FERRO)
    const SEA_TILE = 512;
    const SEA_SUB = 4;
    const SEA_STEP = SEA_TILE / SEA_SUB;
    const SN = SEA_SUB + 1;
    // Jusqu'à Pomègues et Tiboulen (lot marseille-frioul)
    for (let sx = -7680; sx < 1024; sx += SEA_TILE) {
      for (let sz = -1536; sz < 5632; sz += SEA_TILE) {
        // Sauter les tuiles purement dans les terres hautes (Est de la côte et Sud du Vieux-Port)
        const cx = sx + SEA_TILE * 0.5, cz = sz + SEA_TILE * 0.5;
        const qC = _queryRoute(gr, cx, cz);
        if (qC.d < -380 && cz > 520) continue;
        if (decorCinema && qC.absD > 680) continue;

        const sommets = new Float32Array(SN * SN * FLOATS_VERT);
        const indices = new Uint32Array(SEA_SUB * SEA_SUB * 6);
        for (let k = 0; k < SN; k++) {
          for (let j = 0; j < SN; j++) {
            const wx = sx + j * SEA_STEP, wz = sz + k * SEA_STEP;
            const qW = _queryRoute(gr, wx, wz);
            // Turquoise calanques lumineux près des plages et criques, bleu azur profond au large
            const prof = _smoothstep(25, 480, Math.max(0, qW.d));
            const off = (k * SN + j) * FLOATS_VERT;
            sommets[off] = wx; sommets[off + 1] = NIVEAU_MER; sommets[off + 2] = wz;
            sommets[off + 3] = 0; sommets[off + 4] = 1; sommets[off + 5] = 0;
            sommets[off + 6] = wx / 1600; sommets[off + 7] = wz / 1600; sommets[off + 8] = 0;
            sommets[off + 9] = 12; // eau
            sommets[off + 10] = _lerp(0.012, 0.008, prof);
            sommets[off + 11] = _lerp(0.26, 0.11, prof);
            sommets[off + 12] = _lerp(0.45, 0.30, prof);
          }
        }
        let ii = 0;
        for (let k = 0; k < SEA_SUB; k++) {
          for (let j = 0; j < SEA_SUB; j++) {
            const v00 = k * SN + j, v10 = (k + 1) * SN + j, v01 = v00 + 1, v11 = v10 + 1;
            indices[ii++] = v00; indices[ii++] = v10; indices[ii++] = v01;
            indices[ii++] = v10; indices[ii++] = v11; indices[ii++] = v01;
          }
        }
        const nappeMer = {
          sommets,
          indices,
          centre: [cx, NIVEAU_MER, cz],
          rayon: Math.hypot(SEA_TILE, 4, SEA_TILE) * 0.5
        };
        Object.defineProperty(nappeMer, 'herbeTriangles', { enumerable: false, value: [] });
        Object.defineProperty(nappeMer, 'surfaceType', { enumerable: false, value: 'eau' });
        liste.push(nappeMer);
      }
    }

    function sol(x, z) { return _H(x, z, gr, c); }

    function solRendu(x, z) {
      const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE);
      const ligne = solParTuile.get(tx), sommets = ligne && ligne.get(tz);
      if (!sommets) return sol(x, z);
      const gx = (x - tx * TILE) / G, gz = (z - tz * TILE) / G;
      const i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j;
      const a = (j * N_SIDE + i) * FLOATS_VERT + 1, b = a + FLOATS_VERT, d = a + N_SIDE * FLOATS_VERT, e = d + FLOATS_VERT;
      if ((i + j) & 1) return u >= v ? sommets[a] + (sommets[b] - sommets[a]) * u + (sommets[e] - sommets[b]) * v
        : sommets[a] + (sommets[e] - sommets[d]) * u + (sommets[d] - sommets[a]) * v;
      return u + v <= 1 ? sommets[a] + (sommets[b] - sommets[a]) * u + (sommets[d] - sommets[a]) * v
        : sommets[e] + (sommets[d] - sommets[e]) * (1 - u) + (sommets[b] - sommets[e]) * (1 - v);
    }
    return {
      liste,
      sol, solRendu,
      // Grille des tuiles de 12 m (TILE = 16 × G, paire : la parité (i+j) est la même
      // partout). Ses cases impaires sont coupées par la diagonale principale et les
      // paires par l'antidiagonale, à l'inverse du terrain standard : elle sert
      // seulement au découpage des soutènements (decor.js), jamais aux collisions.
      grilleHabillage: { x0: 0, z0: 0, pas: G, alterne: true, diagonalesInversees: true },
      bornes: [bxMin, bzMin, bxMax, bzMax],
      niveauEau: NIVEAU_MER,
      paysageBaikal: null
    };
  }

  function poser(c, outils) {
    if (!c || c.id !== 'marseille') return null;
    const { terrain: terr, qualite, saison, ajouter } = outils;
    const graine = c.graine || 313;
    const isLow = qualite === 'low';
    const gr = _buildGrilleRoute(c);
    const objets = [];
    const w = (c.largeur || 12) * 0.5;
    const rocheForme = g => (B.lieux && B.lieux.rocherPour ? B.lieux.rocherPour('calanques', g >>> 0) : 'bitume-lieu-rocher-alpin');

    function add(obj, loin, x, z) {
      if (!obj) return;
      objets.push(obj);
      if (ajouter) ajouter([obj], loin ? [obj] : [], x !== undefined ? x : obj.p[0], z !== undefined ? z : obj.p[2]);
    }

    function getPos(s) {
      const idx = Math.max(0, Math.min(c.n - 1, Math.round(s / c.pas)));
      const a = c.cap[idx];
      return {
        x: c.x[idx], y: c.y[idx], z: c.z[idx], cap: a, idx,
        tx: Math.cos(a), tz: Math.sin(a),
        rx: -Math.sin(a), rz: Math.cos(a)
      };
    }

    function degage(x, z, marge) {
      const q = _queryRoute(gr, x, z);
      return q.absD >= w + (marge || 2.5) && !B.circuit.empriseStands(c,q.s,q.d,marge || 2.5);
    }

    // Le vrai bâti BD TOPO le long du tracé (lot marseille-bati) : posé par son module, il
    // remplace les façades génériques du Quai de Rive-Neuve et les villas des collines.
    const bati = B.marseilleBati ? B.marseilleBati.poser(c, { qualite, ajouter }) : null;
    if (bati) objets.push(...bati);

    function solMin5(x, z, r) {
      if (!terr) return 2;
      r = r || 4;
      return Math.min(
        terr.sol(x, z),
        terr.sol(x - r, z), terr.sol(x + r, z),
        terr.sol(x, z - r), terr.sol(x, z + r)
      );
    }

    // Palette provençale ensoleillée (albedos linéaires riches sous Reinhard)
    const FACADES = [
      [0.72, 0.61, 0.45], [0.68, 0.50, 0.34], [0.76, 0.68, 0.56],
      [0.64, 0.43, 0.31], [0.70, 0.56, 0.40], [0.66, 0.59, 0.50]
    ];
    const TOITS = [
      [0.50, 0.21, 0.13], [0.44, 0.19, 0.12], [0.54, 0.26, 0.15]
    ];
    const VOLETS = [
      [0.14, 0.34, 0.52], [0.13, 0.29, 0.18], [0.30, 0.42, 0.48]
    ];

    function immeubleProvencal(x, z, yaw, L, H, P, seed, detail) {
      const cos = Math.cos(-yaw), sin = Math.sin(-yaw);
      const demiL = L * 0.5, demiP = P * 0.5;
      const solAuCoin = (lx, lz) => terr.sol(x + cos * lx - sin * lz, z + sin * lx + cos * lz);
      const ySol = terr ? Math.min(
        solAuCoin(-demiL, -demiP), solAuCoin(-demiL, demiP),
        solAuCoin(demiL, -demiP), solAuCoin(demiL, demiP)
      ) : 2;
      const yFond = ySol - 2.6;
      const hTot = H + 2.6;
      const fCol = FACADES[Math.floor(hache(seed, 11) * FACADES.length)];
      const tCol = TOITS[Math.floor(hache(seed, 23) * TOITS.length)];
      const vCol = VOLETS[Math.floor(hache(seed, 37) * VOLETS.length)];
      const corps = { shape: 'box', p: [x, yFond + hTot * 0.5, z], s: [L, hTot, P], r: [0, yaw, 0], mat: 13.2, color: fCol };
      const toit = { shape: 'bevel', p: [x, ySol + H + 1.0, z], s: [L + 0.5, 2.1, P + 0.5], r: [0, yaw, 0], mat: 24.25, color: tCol };
      add(corps, true, x, z);
      add(toit, true, x, z);
      if (B.decor && B.decor.marquerSolide) B.decor.marquerSolide(corps, 'batiment', 2);
      if (detail && !isLow) {
        // Fenêtres et volets provençaux sur la façade face route
        const cos = Math.cos(-yaw), sin = Math.sin(-yaw);
        const nbEtages = Math.max(1, Math.min(4, Math.floor(H / 3.1)));
        const nbCols = Math.max(2, Math.min(4, Math.floor(L / 3.2)));
        for (let e = 0; e < nbEtages; e++) {
          const fy = ySol + 2.1 + e * 2.9;
          for (let col = 0; col < nbCols; col++) {
            const lx = ((col + 0.5) / nbCols - 0.5) * (L - 1.6);
            const lz = P * 0.5 + 0.08;
            const wx = x + cos * lx + sin * lz;
            const wz = z - sin * lx + cos * lz;
            add({ shape: 'box', p: [wx, fy, wz], s: [1.05, 1.45, 0.14], r: [0, yaw, 0], mat: 7, color: [0.10, 0.14, 0.18] }, false, x, z);
            add({ shape: 'box', p: [wx, fy, wz + 0.02], s: [1.55, 1.48, 0.08], r: [0, yaw, 0], mat: 16, color: vCol }, false, x, z);
          }
        }
      }
    }

    // Palettes du lot V1 « Marseille d'après les vrais lieux » : ocre et pierre claire du
    // pays pour le quai, ocre/rose/paille pour le Panier, pastels du « Delhi » aux
    // Cinq-Avenues, blanc et gris pour la Joliette moderne.
    const PALETTES_QUAI = {
      fac: [[0.72, 0.61, 0.45], [0.76, 0.68, 0.56], [0.70, 0.56, 0.40], [0.68, 0.50, 0.34], [0.74, 0.64, 0.50]],
      toit: [[0.50, 0.21, 0.13], [0.44, 0.19, 0.12], [0.54, 0.26, 0.15]],
      volets: [[0.14, 0.34, 0.52], [0.13, 0.29, 0.18], [0.30, 0.42, 0.48]]
    };
    const PALETTES_PANIER = {
      fac: [[0.76, 0.60, 0.42], [0.72, 0.50, 0.38], [0.80, 0.66, 0.50], [0.66, 0.46, 0.36], [0.78, 0.58, 0.44], [0.70, 0.62, 0.52]],
      toit: [[0.50, 0.21, 0.13], [0.46, 0.20, 0.12]],
      volets: [[0.13, 0.29, 0.18], [0.14, 0.34, 0.52]]
    };
    const PALETTES_JULIEN = {
      fac: [[0.83, 0.66, 0.60], [0.78, 0.72, 0.55], [0.66, 0.74, 0.72], [0.85, 0.76, 0.52], [0.74, 0.62, 0.66], [0.70, 0.66, 0.58]],
      toit: [[0.48, 0.22, 0.14], [0.42, 0.20, 0.13]],
      volets: []
    };
    const PALETTES_JOLIETTE = {
      fac: [[0.82, 0.83, 0.84], [0.70, 0.72, 0.74], [0.62, 0.64, 0.66], [0.86, 0.86, 0.85]],
      toit: [[0.55, 0.56, 0.57], [0.48, 0.50, 0.52]],
      volets: []
    };

    // Immeuble aux dimensions relevées (emprise OSM via coeur.json) : corps, toiture,
    // fenêtrage face sud (côté eau/piste) quand le détail le permet. Pas de solide ajouté.
    function batimentDonne(x, z, L, H, P, seed, pal, detail) {
      const ySol = terr ? Math.min(
        terr.sol(x - L * 0.5, z - P * 0.5), terr.sol(x - L * 0.5, z + P * 0.5),
        terr.sol(x + L * 0.5, z - P * 0.5), terr.sol(x + L * 0.5, z + P * 0.5)
      ) : 2;
      const yFond = ySol - 2.6, hTot = H + 2.6;
      const fCol = pal.fac[Math.floor(hache(seed, 11) * pal.fac.length)];
      const tCol = pal.toit[Math.floor(hache(seed, 23) * pal.toit.length)];
      const vCol = pal.volets.length ? pal.volets[Math.floor(hache(seed, 37) * pal.volets.length)] : null;
      const corps = { shape: 'box', p: [x, yFond + hTot * 0.5, z], s: [L, hTot, P], r: [0, 0, 0], mat: 13.2, color: fCol };
      const toit = { shape: 'bevel', p: [x, ySol + H + 1.0, z], s: [L + 0.5, 2.1, P + 0.5], r: [0, 0, 0], mat: tCol[0] > tCol[2] + 0.2 ? 24.25 : 24.375, color: tCol };
      add(corps, true, x, z);
      add(toit, true, x, z);
      if (detail && vCol && !isLow) {
        const nbE = Math.max(1, Math.min(3, Math.floor(H / 3.6)));
        const nbC = Math.max(2, Math.min(2, Math.floor(L / 5)));
        for (let e = 0; e < nbE; e++) {
          const fy = ySol + 2.2 + e * 3.2;
          for (let col = 0; col < nbC; col++) {
            const lx = ((col + 0.5) / nbC - 0.5) * (L - 2.4);
            const wx = x + lx, wz = z + P * 0.5 + 0.08;
            add({ shape: 'box', p: [wx, fy, wz], s: [1.15, 1.5, 0.14], r: [0, 0, 0], mat: 7, color: [0.10, 0.14, 0.18] }, false, x, z);
            add({ shape: 'box', p: [wx, fy, wz + 0.02], s: [1.6, 1.55, 0.08], r: [0, 0, 0], mat: 16, color: vCol }, false, x, z);
          }
        }
      }
    }

    function bateau(x, z, yaw, longueur, voilier, seed) {
      const yEau = NIVEAU_MER + 0.14;
      const cCoque = voilier ? [0.95, 0.96, 0.98] : (hache(seed, 5) > 0.5 ? [0.92, 0.94, 0.96] : [0.12, 0.36, 0.68]);
      const cBande = [[0.06, 0.42, 0.82], [0.84, 0.16, 0.14], [0.12, 0.56, 0.42], [0.94, 0.68, 0.12]][Math.floor(hache(seed, 17) * 4)];
      const larg = longueur * 0.30;
      add({ shape: 'bevel', p: [x, yEau + 0.42, z], s: [longueur, 0.95, larg], r: [0, yaw, 0], mat: 1, color: cCoque }, true, x, z);
      add({ shape: 'box', p: [x, yEau + 0.72, z], s: [longueur * 0.86, 0.18, larg + 0.06], r: [0, yaw, 0], mat: 16, color: cBande }, false, x, z);
      add({ shape: 'box', p: [x - Math.cos(yaw) * longueur * 0.08, yEau + 1.12, z + Math.sin(yaw) * longueur * 0.08], s: [longueur * 0.44, 0.68, larg * 0.72], r: [0, yaw, 0], mat: 1, color: [0.96, 0.96, 0.94] }, false, x, z);
      if (voilier) {
        const hMat = 8.5 + hache(seed, 29) * 5.5;
        // Aluminium brossé (.375) pour les mâts anodisés des voiliers amarrés.
        add({ shape: 'cylinder', p: [x, yEau + 0.9 + hMat * 0.5, z], s: [0.14, hMat, 0.14], r: [0, 0, 0], mat: .375, color: [0.86, 0.88, 0.90] }, true, x, z);
        // Bôme & voile ferlée blanche
        add({ shape: 'box', p: [x - Math.cos(yaw) * 1.4, yEau + 2.4, z + Math.sin(yaw) * 1.4], s: [3.2, 0.26, 0.24], r: [0, yaw, 0], mat: 13.2, color: [0.96, 0.95, 0.90] }, false, x, z);
      }
    }

    // 1. VIEUX-PORT (s = 0..720) — Portique bleu/blanc Marseille, Ombrière, quais, voiliers & façades Quai de Rive-Neuve
    {
      // Portique de bienvenue Vieux-Port après la grille de départ (s = 118 m, traverse EN TRAVERS s[2] = 21.4 m)
      const pArc = getPos(118);
      const latP = w + 3.4;
      const p1x = pArc.x + pArc.rx * latP, p1z = pArc.z + pArc.rz * latP;
      const p2x = pArc.x - pArc.rx * latP, p2z = pArc.z - pArc.rz * latP;
      const yTop = pArc.y + 6.4;
      const y1 = Math.min(pArc.y, terr ? terr.sol(p1x, p1z) : pArc.y) - 1.5;
      const y2 = Math.min(pArc.y, terr ? terr.sol(p2x, p2z) : pArc.y) - 1.5;
      // Béton banché (22.375) pour les deux piles du portique de départ du Vieux-Port.
      const pil1 = { shape: 'box', p: [p1x, (yTop + y1) * 0.5, p1z], s: [0.85, yTop - y1, 0.85], r: [0, -pArc.cap, 0], mat: 22.375, color: [0.92, 0.92, 0.90] };
      const pil2 = { shape: 'box', p: [p2x, (yTop + y2) * 0.5, p2z], s: [0.85, yTop - y2, 0.85], r: [0, -pArc.cap, 0], mat: 22.375, color: [0.92, 0.92, 0.90] };
      const poutre = { shape: 'box', p: [pArc.x, yTop + 0.45, pArc.z], s: [1.05, 1.0, latP * 2 + 1.4], r: [0, -pArc.cap, 0], mat: 1, color: [0.05, 0.56, 0.92] };
      const bande = { shape: 'box', p: [pArc.x - pArc.tx * 0.55, yTop + 0.45, pArc.z - pArc.tz * 0.55], s: [0.06, 0.46, latP * 2 + 0.6], r: [0, -pArc.cap, 0], mat: 16, color: [0.96, 0.98, 1.0], emissive: 0.45 };
      add(pil1, true, p1x, p1z);
      add(pil2, true, p2x, p2z);
      add(poutre, true, pArc.x, pArc.z);
      add(bande, true, pArc.x, pArc.z);
      if (B.decor && B.decor.marquerSolide) { B.decor.marquerSolide(pil1, 'pilier', 2); B.decor.marquerSolide(pil2, 'pilier', 2); }

      // Ombrière : reprise dans la section « rive nord du Vieux-Port » à sa position
      // réelle relevée (60 ; 173), avec ses cotes réelles (22 × 48 m, 6 m, huit pilotis).

      // Quai en pierre du Vieux-Port + pontons + flotte de voiliers amarrés (côté mer d > 0)
      for (let s = 20; s <= 680; s += 24) {
        const p = getPos(s);
        const qx = p.x + p.rx * 11.2, qz = p.z + p.rz * 11.2;
        if (degage(qx, qz, 2.2)) {
          add({ shape: 'box', p: [qx, 0.4, qz], s: [24.5, 3.2, 4.4], r: [0, -p.cap, 0], mat: 23.125, color: [0.82, 0.79, 0.72] }, true, qx, qz);
        }
      }
      // Pontons bois dans le bassin du Vieux-Port
      for (let s = 70; s <= 620; s += 110) {
        const p = getPos(s);
        const px = p.x + p.rx * 36, pz = p.z + p.rz * 36;
        if (degage(px, pz, 12)) {
          // Même emprise de 2,40 × 44 m, sommet à +52,5 cm sur la mer. Huit travées de 5,50 m.
          // Seule la travée côté quai mérite lames et fixations. Aucun solide ne s'ajoute à la course.
          if (globalThis.FerroObjects) {
            const ponton = [];
            for (let i = 0; i < 8; i++) {
              const d = 14 + (i + .5) * 5.5;
              const travee = FerroObjects.generate('object.pier', {
                origin: [p.x + p.rx * d, NIVEAU_MER + .525 - .62, p.z + p.rz * d],
                size: [2.4, .62, 5.5], yaw: -p.cap, seed: (graine + 8 * s + i) >>> 0,
                lod: isLow || i > 0 ? 1 : 0
              });
              for (const o of travee.meshes) {
                // Une patine plus chaude qu'en Atlantique sur le platelage marseillais.
                if (o.mat === PONTON && o.s[0] > 2) {
                  o.color[0] *= 1.09;
                  o.color[2] *= .86;
                }
                ponton.push(o);
              }
            }
            objets.push(...ponton);
            if (ajouter) ajouter(ponton, [], px, pz);
          } else {
            // Les bancs du décor d'origine chargent ce fichier sans la bibliothèque World.
            add({ shape: 'box', p: [px, NIVEAU_MER + 0.35, pz], s: [2.4, 0.35, 44], r: [0, -p.cap, 0], mat: PONTON, color: [0.46, 0.34, 0.22] }, false, px, pz);
          }
        }
      }
      // 28 voiliers et yachts du Vieux-Port (strictement dans l'eau d >= 18 m)
      const nbBateaux = isLow ? 10 : 28;
      for (let b = 0; b < nbBateaux; b++) {
        const s = 35 + (b / nbBateaux) * 640 + (hache(b, 91) - 0.5) * 14;
        const p = getPos(s);
        const dist = 20 + hache(b, 113) * 58;
        const bx = p.x + p.rx * dist, bz = p.z + p.rz * dist;
        if (!degage(bx, bz, 10)) continue;
        const long = 7.5 + hache(b, 127) * 6.0;
        const yaw = -p.cap + (b % 2 === 0 ? PI * 0.5 : -PI * 0.5) + (hache(b, 149) - 0.5) * 0.22;
        bateau(bx, bz, yaw, long, hache(b, 157) > 0.25, b * 19 + graine);
      }

      // Façades provençales du Quai de Rive-Neuve (côté TERRE d < 0), sans le bâti relevé
      if (!bati) for (let s = 20; s <= 740; s += isLow ? 34 : 21) {
        const p = getPos(s);
        const dist = 21 + hache(s, 31) * 5;
        const mx = p.x - p.rx * dist, mz = p.z - p.rz * dist;
        if (!degage(mx, mz, 9)) continue;
        const L = 14 + hache(s, 41) * 5;
        const H = 10 + hache(s, 53) * 6;
        const P = 10 + hache(s, 67) * 4;
        immeubleProvencal(mx, mz, -p.cap, L, H, P, s + graine, true);
      }
    }

    // 2. RIVE NORD DU VIEUX-PORT (lot V1 « Marseille d'après les vrais lieux ») —
    // quai de la Fraternité et du Port, rangée du quai relevée (coeur.json/OSM), hôtel
    // de ville (1653-1673, Méolans et Puget), trois buttes du Panier, clocher des
    // Accoules, Joliette moderne, La Joute, MuCEM (parallélépipède de 72 m de côté,
    // 18 m de haut, résille de béton — Rudy Ricciotti, 2013), fort Saint-Jean et tour
    // du Roi René, fort Saint-Nicolas (calcaire rose de La Couronne, Clerville,
    // 1660-1664) et palais du Pharo (Vaucher, Lefuel puis Espérandieu). Positions
    // relevées dans le même repère métrique que le circuit ; aucun solide ajouté.
    {
      // Mur de quai au bord de l'eau, du fort Saint-Jean au quai des Belges
      for (let kq = 0; kq < 6; kq++) {
        const qx = -1000 + kq * 180 + 90;
        add({ shape: 'box', p: [qx, 0.7, 40], s: [182, 3.4, 2.8], r: [0, 0, 0], mat: 23.125, color: [0.82, 0.79, 0.72] }, true, qx, 40);
      }
      // Rangée du quai nord : emprises réelles, façades ocre et tuiles, volets face eau
      const pasQuai = isLow ? 2 : 1;
      for (let i2 = 0; i2 < BATIMENTS_QUAI_NORD.length; i2 += pasQuai) {
        const b2 = BATIMENTS_QUAI_NORD[i2];
        const h2 = b2[4] > 0 ? b2[4] : 15 + hache(Math.round(b2[0]), Math.round(b2[1]) + 7) * 6;
        if (degage(b2[0], b2[1], 8)) batimentDonne(b2[0], b2[1], b2[2], h2, b2[3], i2 + 11, PALETTES_QUAI, h2 >= 12);
      }
      // Hôtel de ville : deux ailes à frontons, balcon central, pierre claire.
      // Ancré sur le terrain joué (audit marseille-fin) : l'assise passe sous tout le
      // sol de l'empreinte 56 × 22 m — convention des bâtiments du dépôt, min des
      // coins − 2,6 m (avant : face sud flottante de 4,05 m sur la pente de la butte).
      {
        const hx = -276, hz = -90;
        const hy = terr ? Math.min(
          terr.sol(hx - 28, hz - 11), terr.sol(hx - 28, hz + 11),
          terr.sol(hx + 28, hz - 11), terr.sol(hx + 28, hz + 11),
          terr.sol(hx, hz)
        ) - 2.6 : 4;
        add({ shape: 'box', p: [hx, hy + 10, hz], s: [56, 20, 22], r: [0, 0, 0], mat: 13.2, color: [0.85, 0.80, 0.70] }, true, hx, hz);
        for (const cote of [-1, 1]) {
          add({ shape: 'bevel', p: [hx + cote * 24, hy + 21.5, hz], s: [16, 3.4, 23], r: [0, 0, 0], mat: 13.2, color: [0.87, 0.82, 0.72] }, true, hx + cote * 24, hz);
        }
        // Pierre de taille (23.125) pour le balcon central et zinc (24.375) pour la toiture grise de l'Hôtel de Ville.
        add({ shape: 'box', p: [hx, hy + 13.5, hz + 11.6], s: [18, 1.2, 1.6], r: [0, 0, 0], mat: 23.125, color: [0.80, 0.75, 0.66] }, false, hx, hz);
        add({ shape: 'bevel', p: [hx, hy + 21.2, hz], s: [57, 2.4, 23], r: [0, 0, 0], mat: 24.375, color: [0.42, 0.44, 0.46] }, true, hx, hz);
      }
      // Le Panier : ruelles et trois buttes — immeubles relevés, ocre/rose/paille
      const pasPan = isLow ? 2 : 1;
      for (let i3 = 0; i3 < BATIMENTS_PANIER.length; i3 += pasPan) {
        const b3 = BATIMENTS_PANIER[i3];
        const h3 = b3[4] > 0 ? b3[4] : 10 + hache(Math.round(b3[0]), Math.round(b3[1]) + 13) * 7;
        if (degage(b3[0], b3[1], 8)) batimentDonne(b3[0], b3[1], b3[2], h3, b3[3], i3 + 29, PALETTES_PANIER, false);
      }
      // Clocher des Accoules : seul vestige de l'église du XIVe siècle détruite à la
      // Révolution. Assise ancrée comme les bâtiments (min des coins − 2,6 m, audit
      // marseille-fin : avant, arête flottante de 0,37 m sur la pente).
      {
        const cx3 = -387, cz3 = -162;
        const cy3 = terr ? Math.min(
          terr.sol(cx3 - 4.25, cz3 - 4.25), terr.sol(cx3 - 4.25, cz3 + 4.25),
          terr.sol(cx3 + 4.25, cz3 - 4.25), terr.sol(cx3 + 4.25, cz3 + 4.25),
          terr.sol(cx3, cz3)
        ) - 2.6 : 20;
        add({ shape: 'box', p: [cx3, cy3 + 9, cz3], s: [8.5, 18, 8.5], r: [0, 0, 0], mat: 23.125, color: [0.84, 0.79, 0.68] }, true, cx3, cz3);
        add({ shape: 'box', p: [cx3, cy3 + 19.2, cz3], s: [9.6, 2.6, 9.6], r: [0, 0, 0], mat: 23.125, color: [0.80, 0.74, 0.62] }, true, cx3, cz3);
        // Pierre de taille (23.125) pour la flèche maçonnée du clocher des Accoules.
        add({ shape: 'bevel', p: [cx3, cy3 + 21.4, cz3], s: [8.0, 2.2, 8.0], r: [0, PI * 0.25, 0], mat: 23.125, color: [0.55, 0.50, 0.44] }, true, cx3, cz3);
      }
      // Notre-Dame-des-Accoules (église XIXe siècle reprise sur les fondations).
      // Nef ancrée min des coins − 2,6 m (audit marseille-fin : avant, 0,54 m d'arête
      // flottante sur la pente des buttes).
      {
        const dx3 = -357, dz3 = -183;
        const dy3 = terr ? Math.min(
          terr.sol(dx3 - 10, dz3 - 6.5), terr.sol(dx3 - 10, dz3 + 6.5),
          terr.sol(dx3 + 10, dz3 - 6.5), terr.sol(dx3 + 10, dz3 + 6.5),
          terr.sol(dx3, dz3)
        ) - 2.6 : 20;
        add({ shape: 'box', p: [dx3, dy3 + 5.5, dz3], s: [20, 11, 13], r: [0, 0, 0], mat: 13.2, color: [0.86, 0.82, 0.74] }, true, dx3, dz3);
        add({ shape: 'sphere', p: [dx3 - 6, dy3 + 12.5, dz3], s: [7, 5.5, 7], r: [0, 0, 0], mat: 23, color: [0.62, 0.60, 0.56] }, true, dx3, dz3);
      }
      // La Joliette : centre d'affaires Euroméditerranée au nord du Panier. Position
      // réelle hors carte (bassin de la Joliette) : rangée compressée, documentée au
      // rapport. Assises ancrées au minimum du sol sous l'empreinte, −3 m (convention
      // de la rangée ; audit marseille-fin : la barre 4 flottait de 0,50 m sur la
      // pente de la butte des Carmes).
      const JOLIETTE = [[-420, -480, 30, 42, 18], [-300, -520, 36, 34, 16], [-160, -460, 28, 38, 15], [-20, -540, 32, 48, 17], [90, -470, 26, 30, 14], [-350, -420, 24, 26, 13]];
      for (let j = 0; j < JOLIETTE.length; j++) {
        const jx = JOLIETTE[j][0], jz = JOLIETTE[j][1], jw = JOLIETTE[j][2], jh = JOLIETTE[j][3], jp = JOLIETTE[j][4];
        // Coins, milieux des côtés et centre : le relief réel creuse parfois entre deux coins.
        const jy = terr ? Math.min(
          terr.sol(jx - jw * 0.5, jz - jp * 0.5), terr.sol(jx - jw * 0.5, jz + jp * 0.5),
          terr.sol(jx + jw * 0.5, jz - jp * 0.5), terr.sol(jx + jw * 0.5, jz + jp * 0.5),
          terr.sol(jx - jw * 0.5, jz), terr.sol(jx + jw * 0.5, jz),
          terr.sol(jx, jz - jp * 0.5), terr.sol(jx, jz + jp * 0.5),
          terr.sol(jx, jz)
        ) : 4;
        add({ shape: 'box', p: [jx, jy + jh * 0.5 - 1.5, jz], s: [jw, jh + 3, jp], r: [0, 0, 0], mat: 13.2, color: PALETTES_JOLIETTE.fac[j % PALETTES_JOLIETTE.fac.length] }, true, jx, jz);
        // Zinc (24.375) pour les toitures grises des immeubles modernes de la Joliette.
        add({ shape: 'bevel', p: [jx, jy + jh + 0.8, jz], s: [jw + 0.6, 2.0, jp + 0.6], r: [0, 0, 0], mat: 24.375, color: PALETTES_JOLIETTE.toit[j % 2] }, true, jx, jz);
        add({ shape: 'box', p: [jx, jy + jh * 0.55, jz + jp * 0.5 + 0.1], s: [jw - 2, jh * 0.5, 0.3], r: [0, 0, 0], mat: 7, color: [0.16, 0.22, 0.28] }, false, jx, jz);
      }
      // Ombrière du Vieux-Port (Norman Foster & Partners, Michel Desvigne, 2013) :
      // plafond réfléchissant de 1 000 m² (22 × 48 m) à 6 m du sol, 120 panneaux
      // d'inox microbillé et poli-miroir, huit pilotis — position réelle relevée (60 ; 173).
      {
        const ox = 60, oz = 173;
        const oy = terr ? terr.sol(ox, oz) : 2.6;
        add({ shape: 'bevel', p: [ox, oy + 6.0, oz], s: [48, 0.5, 22], r: [0, 0, 0], mat: 1, color: [0.90, 0.92, 0.95] }, true, ox, oz);
        // Chaque pilotis descend à son propre pied, enfoui 0,6 m (audit marseille-fin :
        // les trois pilotis d'ouest se plantent dans la bande de raccord du quai, pieds
        // jusqu'à 2,97 m au-dessus du sol). Le haut reste sous le plafond à 6 m — cote
        // réelle conservée ; aucun solide ajouté.
        for (let k = 0; k < 8; k++) {
          const a = k * PI * 0.25 + 0.2;
          const fx = ox + Math.cos(a) * 17, fz = oz + Math.sin(a) * 7.5;
          const pied = terr ? terr.sol(fx, fz) : oy;
          const haut = oy + 6.0, bas = pied - 0.6;
          // Aluminium brossé (.375) pour les huit pilotis métalliques élancés de l'Ombrière.
          add({ shape: 'cylinder', p: [fx, (haut + bas) * 0.5, fz], s: [0.30, haut - bas, 0.30], r: [0, 0, 0], mat: .375, color: [0.80, 0.82, 0.85] }, false, ox, oz);
        }
      }
      // MuCEM (Rudy Ricciotti + Roland Carta, 2013) : parallélépipède de 72 m de côté,
      // 18 m de haut, ceint d'une résille de béton clair ; deux rampes extérieures
      // l'enroulent du rez-de-chaussée à la terrasse. Position relevée (-1004 ; -59).
      {
        const mx = -1004, mz = -59;
        const my = terr ? terr.sol(mx, mz) : 2.6;
        add({ shape: 'box', p: [mx, my + 9, mz], s: [72, 18, 72], r: [0, 0, 0], mat: 13.2, color: [0.15, 0.18, 0.21] }, true, mx, mz);
        const cl = [0.88, 0.87, 0.83];
        for (let face = 0; face < 4; face++) {
          const horiz = face < 2;
          const signe = face % 2 === 0 ? -1 : 1;
          for (let k = 0; k <= 9; k++) {
            const t = -36 + k * 8;
            const px = horiz ? mx + t : mx + signe * 36.5;
            const pz = horiz ? mz + signe * 36.5 : mz + t;
            add({ shape: 'box', p: [px, my + 9, pz], s: [0.6, 18.4, 0.6], r: [0, 0, 0], mat: 22, color: cl }, false, mx, mz);
          }
          for (const hy of [4.5, 9.5, 14.5]) {
            const px = horiz ? mx : mx + signe * 36.5;
            const pz = horiz ? mz + signe * 36.5 : mz;
            add({ shape: 'box', p: [px, my + hy, pz], s: horiz ? [73, 0.5, 0.5] : [0.5, 0.5, 73], r: [0, 0, 0], mat: 22, color: cl }, false, mx, mz);
          }
        }
        // Rampes coulées en béton banché, comme la passerelle. Les éléments préfabriqués de la résille restent lisses.
        for (const cote of [-1, 1]) {
          for (let r = 0; r < 5; r++) {
            add({ shape: 'box', p: [mx + cote * 39, my + 2.6 + r * 3.4, mz - 28 + r * 14], s: [1.4, 0.5, 16], r: [0, 0, 0], mat: 22.375, color: cl }, false, mx, mz);
          }
        }
        // Passerelle sur la darse, du toit du MuCEM à la place d'armes du fort Saint-Jean
        // (relief RGE ALTI : rocher du fort à 18-24 m, de l'autre côté de la darse).
        // Béton banché (22.375) pour le tablier en béton de la passerelle reliant le MuCEM au fort Saint-Jean.
        add({ shape: 'box', p: [-970, 19.6, 8.5], s: [76, 0.5, 3.5], r: [0, -1.078, 0], mat: 22.375, color: [0.85, 0.85, 0.83] }, true, -970, 8.5);
      }
      // Fort Saint-Jean et tour du Roi René (Clerville ; calcaire rose de La Couronne),
      // sur son rocher au bord de la passe : plateau de 18 à 24 m relevé sur le RGE ALTI autour de
      // (-940 ; 70) (lot marseille-relief ; avant : (-856 ; 167), à la pointe du môle, sur l'eau réelle).
      {
        const fx = -940, fz = 70;
        // Assise au plus bas des coins, milieux et centre de l'enceinte (48 × 38 m, tournée de 0,3 rad).
        let fy = terr ? Infinity : 7.5;
        if (terr) for (const [lx, lz] of [[-24, -19], [-24, 19], [24, -19], [24, 19], [-24, 0], [24, 0], [0, -19], [0, 19], [0, 0]]) {
          fy = Math.min(fy, terr.sol(fx + Math.cos(0.3) * lx - Math.sin(0.3) * lz, fz + Math.sin(0.3) * lx + Math.cos(0.3) * lz));
        }
        const rose = [0.80, 0.68, 0.57];
        add({ shape: 'box', p: [fx, fy + 5, fz], s: [48, 10, 38], r: [0, 0.3, 0], mat: 23.125, color: rose }, true, fx, fz);
        for (const b of [[-24, -19], [24, -19], [-24, 19], [24, 19]]) {
          add({ shape: 'box', p: [fx + b[0], fy + 4, fz + b[1]], s: [14, 8, 14], r: [0, 0.3 + PI * 0.25, 0], mat: 23.125, color: [0.78, 0.66, 0.55] }, true, fx + b[0], fz + b[1]);
        }
        add({ shape: 'box', p: [fx + 18, fy + 11, fz - 14], s: [11, 22, 11], r: [0, 0, 0], mat: 23.125, color: [0.82, 0.70, 0.58] }, true, fx + 18, fz - 14);
        // Pierre de taille (23.125) pour le couronnement maçonné de la tour du Roi René.
        add({ shape: 'bevel', p: [fx + 18, fy + 23, fz - 14], s: [12.5, 2.4, 12.5], r: [0, 0, 0], mat: 23.125, color: [0.76, 0.64, 0.53] }, true, fx + 18, fz - 14);
      }
      // Fort Saint-Nicolas (Clerville, 1660-1664) : haut fort losange à quatre
      // bastions d'angle, bas fort et queue d'hirondelle vers la passe, chapelle —
      // position réelle relevée (-898 ; 567), côté terre de la piste à s≈800.
      {
        const nx = -898, nz = 567;
        const ny = terr ? terr.sol(nx, nz) : 20;
        const roseN = [0.80, 0.68, 0.57];
        add({ shape: 'box', p: [nx, ny + 6, nz], s: [46, 12, 46], r: [0, PI * 0.25, 0], mat: 23.125, color: roseN }, true, nx, nz);
        for (const b of [[32, 0], [-32, 0], [0, 32], [0, -32]]) {
          add({ shape: 'box', p: [nx + b[0], ny + 4.5, nz + b[1]], s: [15, 9, 15], r: [0, PI * 0.25, 0], mat: 23.125, color: [0.78, 0.66, 0.55] }, true, nx + b[0], nz + b[1]);
        }
        add({ shape: 'box', p: [nx, ny + 4, nz - 38], s: [28, 8, 18], r: [0, 0, 0], mat: 23.125, color: [0.77, 0.65, 0.54] }, true, nx, nz - 38);
        add({ shape: 'box', p: [nx, ny + 3, nz - 58], s: [4, 6, 30], r: [0, 0, 0], mat: 23.125, color: [0.75, 0.63, 0.52] }, true, nx, nz - 58);
        add({ shape: 'box', p: [nx + 20, ny + 4.5, nz + 18], s: [10, 9, 12], r: [0, 0, 0], mat: 23.125, color: [0.82, 0.72, 0.60] }, true, nx + 20, nz + 18);
        add({ shape: 'sphere', p: [nx + 20, ny + 10, nz + 18], s: [5, 4, 5], r: [0, 0, 0], mat: 23, color: [0.60, 0.56, 0.50] }, true, nx + 20, nz + 18);
      }
      // Palais du Pharo (Napoléon III ; Vaucher, Lefuel puis Espérandieu) : corps
      // central à toiture mansartée, deux ailes-abris du mistral, terrasse vers la
      // passe. Position réelle relevée (-1222 ; 226), plateau du promontoire élargi.
      // Assise ancrée min des coins − 2,6 m : toutes les pièces du palais partagent
      // py, donc le complexe entier descend sous le sol de son empreinte (audit
      // marseille-fin : avant, 0,49 m d'arête flottante là où le plateau suit yRoute).
      {
        const px = -1222, pz = 226;
        const py = terr ? Math.min(
          terr.sol(px - 22, pz - 9), terr.sol(px - 22, pz + 9),
          terr.sol(px + 22, pz - 9), terr.sol(px + 22, pz + 9),
          terr.sol(px, pz)
        ) - 2.6 : 18;
        const pierre = [0.87, 0.83, 0.74], mans = [0.30, 0.32, 0.36];
        // Ardoise (23.875) pour les toitures mansardées sombres et dalles calcaires (22.125) pour la terrasse du palais du Pharo.
        add({ shape: 'box', p: [px, py + 8, pz], s: [44, 16, 18], r: [0, 0, 0], mat: 13.2, color: pierre }, true, px, pz);
        add({ shape: 'bevel', p: [px, py + 17, pz], s: [45, 2.6, 19], r: [0, 0, 0], mat: 23.875, color: mans }, true, px, pz);
        for (const cote of [-1, 1]) {
          add({ shape: 'box', p: [px + cote * 34, py + 6.5, pz + 3], s: [24, 13, 15], r: [0, 0, 0], mat: 13.2, color: [0.85, 0.81, 0.72] }, true, px + cote * 34, pz + 3);
          add({ shape: 'bevel', p: [px + cote * 34, py + 14, pz + 3], s: [25, 2.2, 16], r: [0, 0, 0], mat: 23.875, color: mans }, true, px + cote * 34, pz + 3);
        }
        add({ shape: 'box', p: [px, py + 9.5, pz - 8], s: [14, 19, 8], r: [0, 0, 0], mat: 13.2, color: [0.89, 0.85, 0.76] }, true, px, pz - 8);
        add({ shape: 'bevel', p: [px, py + 20, pz - 8], s: [15, 2.6, 9], r: [0, 0, 0], mat: 23.875, color: mans }, true, px, pz - 8);
        add({ shape: 'box', p: [px + 32, py + 0.8, pz - 14], s: [40, 1.6, 10], r: [0, 0, 0], mat: 22.125, color: [0.84, 0.80, 0.72] }, true, px + 32, pz - 14);
      }
    }

    // 3. VIADUC DU VALLON DES AUFFES (c.ponts[0]) — Parapets pierre, arches maçonnées sous tablier, cabanons & pointus
    if (c.ponts && c.ponts[0]) {
      const p = c.ponts[0];
      const lenPont = Math.max(20, p.fin - p.debut);
      const nSeg = Math.max(4, Math.ceil(lenPont / 10));
      const segLen = lenPont / nSeg;

      // Garde-corps / parapets en pierre de taille suivant parfaitement le tablier
      for (let si = 0; si < nSeg; si++) {
        const pos = getPos(p.debut + (si + 0.5) * segLen);
        const anglesPont = B.decor && B.decor.angles
          ? B.decor.angles(...B.decor.base([pos.tx, c.pente[pos.idx] || 0, pos.tz], [0, 1, 0]))
          : [0, -pos.cap, 0];
        for (const cote of [-1, 1]) {
          const gx = pos.x + pos.rx * (w + 0.58) * cote;
          const gz = pos.z + pos.rz * (w + 0.58) * cote;
          const par = { shape: 'box', p: [gx, pos.y + 0.55, gz], s: [segLen + 0.2, 1.15, 0.42], r: anglesPont, mat: 23.125, color: [0.84, 0.80, 0.72] };
          add(par, true, gx, gz);
          if (B.decor && B.decor.marquerSolide) B.decor.marquerSolide(par, 'muret', 2);
        }
        // Corniche pierre sous le tablier (strictement sous pos.y - 0.55)
        add({ shape: 'box', p: [pos.x, pos.y - 0.95, pos.z], s: [segLen + 0.25, 0.95, c.largeur + 1.4], r: anglesPont, mat: 23.125, color: [0.80, 0.76, 0.68] }, true, pos.x, pos.z);
      }

      // 4 piles monumentales en pierre strictement SOUS le tablier (plongeant dans la crique)
      const nPiles = 4;
      for (let pp = 0; pp < nPiles; pp++) {
        const pos = getPos(p.debut + (pp + 0.5) * (lenPont / nPiles));
        const topY = pos.y - 1.1;
        const botY = -5.5;
        const hPile = topY - botY;
        const pile = { shape: 'box', p: [pos.x, (topY + botY) * 0.5, pos.z], s: [4.2, hPile, c.largeur + 1.8], r: [0, -pos.cap, 0], mat: 23.125, color: [0.78, 0.74, 0.65] };
        add(pile, true, pos.x, pos.z);
        // Chapiteaux / retombées d'arches latérales (sous le tablier)
        if (!isLow) {
          for (const sens of [-1, 1]) {
            const ax = pos.x + pos.tx * sens * 4.5, az = pos.z + pos.tz * sens * 4.5;
            // Pierre de taille (23.125) pour les retombées d'arches maçonnées du viaduc du Vallon des Auffes.
            add({ shape: 'bevel', p: [ax, topY - 2.6, az], s: [5.5, 4.4, c.largeur + 0.8], r: [0, -pos.cap, 0], mat: 23.125, color: [0.76, 0.72, 0.63] }, false, ax, az);
          }
        }
      }

      // Port de pêche du Vallon des Auffes dans la crique : pointus colorés + cabanons
      const pMid = getPos((p.debut + p.fin) * 0.5);
      for (let b = 0; b < (isLow ? 3 : 7); b++) {
        const cote = b < 4 ? 1 : -1;
        const dist = (cote > 0 ? 16 : 18) + hache(b, 401) * 26;
        const along = (hache(b, 419) - 0.5) * 44;
        const bx = pMid.x + pMid.rx * dist * cote + pMid.tx * along;
        const bz = pMid.z + pMid.rz * dist * cote + pMid.tz * along;
        // Relief réel : un pointu ne se pose que sur l'eau de la calanque, jamais sur sa roche.
        if (terr && terr.sol(bx, bz) > -0.8) continue;
        bateau(bx, bz, -pMid.cap + hache(b, 431) * PI, 5.2 + hache(b, 439) * 2.4, false, b * 31 + 700);
      }
      // Cabanons colorés blottis au ras de l'eau DANS la crique sous le viaduc (jamais sur le haut de falaise)
      const COUL_CAB = [[0.90, 0.55, 0.36], [0.94, 0.86, 0.62], [0.34, 0.68, 0.76], [0.92, 0.72, 0.68]];
      // Avec le bâti BD TOPO, les vrais cabanons du vallon remplacent ceux-ci.
      for (let k = 0; k < (bati ? 0 : isLow ? 2 : 6); k++) {
        const sCab = p.debut + 18 + (k / 5) * (lenPont - 36);
        const pos = getPos(sCab);
        const cote = (k & 1) ? 1 : -1;
        const dist = 24 + hache(k, 509) * 14;
        const cx = pos.x + pos.rx * dist * cote, cz = pos.z + pos.rz * dist * cote;
        if (!degage(cx, cz, 12)) continue;
        const cy = 0.25;
        add({ shape: 'box', p: [cx, cy + 1.8, cz], s: [5.5, 4.6, 4.8], r: [0, -pos.cap, 0], mat: 13.2, color: COUL_CAB[k % COUL_CAB.length] }, false, cx, cz);
        add({ shape: 'bevel', p: [cx, cy + 4.5, cz], s: [6.0, 1.4, 5.3], r: [0, -pos.cap, 0], mat: 24.25, color: TOITS[k % TOITS.length] }, false, cx, cz);
      }
    }

    // 3bis. PONTS MAÇONNÉS DE LA CORNICHE (PONTS_MACONNES) — arches en plein cintre tranchées tous
    // les 50 cm, piles et culées pleines, bandeaux d'archivolte, trottoirs et parapets pleins sur le
    // tablier. Un parapet est solide, comme sur le viaduc.
    {
      const posA = sv => {
        const f = sv / c.pas, i0 = Math.max(0, Math.min(c.n - 2, Math.floor(f))), u = f - i0;
        let da = c.cap[i0 + 1] - c.cap[i0];
        da -= Math.round(da / (2 * PI)) * 2 * PI;
        const a = c.cap[i0] + da * u;
        return {
          x: c.x[i0] + (c.x[i0 + 1] - c.x[i0]) * u, y: c.y[i0] + (c.y[i0 + 1] - c.y[i0]) * u,
          z: c.z[i0] + (c.z[i0 + 1] - c.z[i0]) * u, cap: a, idx: i0,
          tx: Math.cos(a), tz: Math.sin(a), rx: -Math.sin(a), rz: Math.cos(a)
        };
      };
      const larg = w + 2.8, haut = 0.475, fond = NIVEAU_MER - 3.2;
      for (let ip = 0; ip < PONTS_MACONNES.length; ip++) {
        const pm = PONTS_MACONNES[ip], pierre = pm.pierre;
        const teinte = (k, f) => { const v = 0.95 + hache(k, 811 + ip * 7) * 0.08; return [pierre[0] * v * f, pierre[1] * v * f, pierre[2] * v * f]; };
        const yNaiss = NIVEAU_MER + pm.naissance;
        // Tranches : arches au pas de 50 cm, maçonnerie pleine au plus 4 m entre elles.
        const tranches = [];
        let sCur = pm.debut - PONT_MARGE;
        for (const [sc, portee] of pm.arches) {
          const r = portee / 2;
          for (let a = sCur; a < sc - r - 1e-6; a += 4) tranches.push([a, Math.min(a + 4, sc - r), null]);
          const nT = Math.round(portee / 0.5);
          for (let k = 0; k < nT; k++) {
            const a = sc - r + k * 0.5, u = a + 0.25 - sc;
            tranches.push([a, a + 0.5, yNaiss + Math.sqrt(Math.max(0, r * r - u * u))]);
          }
          sCur = sc + r;
        }
        for (let a = sCur; a < pm.fin + PONT_MARGE - 1e-6; a += 4) tranches.push([a, Math.min(a + 4, pm.fin + PONT_MARGE), null]);
        tranches.forEach(([a, b, yBas], k) => {
          const P = posA((a + b) / 2), yHaut = P.y - haut, y0 = yBas === null ? fond : yBas;
          add({ shape: 'box', p: [P.x, (y0 + yHaut) / 2, P.z], s: [b - a + 0.03, yHaut - y0, 2 * larg], r: [0, -P.cap, 0], mat: 23.125, color: teinte(k, 1) }, true, P.x, P.z);
        });
        // Bandeaux d'archivolte en saillie sur les deux faces.
        if (!isLow && B.decor && B.decor.angles && B.decor.base) {
          for (const [sc, portee] of pm.arches) {
            const r = portee / 2 + 0.35, P = posA(sc), NSEG = 12;
            for (let k = 0; k < NSEG; k++) {
              const th = PI * (k + 0.5) / NSEG, ct = Math.cos(th), st = Math.sin(th);
              const avant = [P.tx * st, ct, P.tz * st], dessus = [-P.tx * ct, st, -P.tz * ct];
              const ang = B.decor.angles(...B.decor.base(avant, dessus));
              for (const cote of [-1, 1]) {
                const dd = cote * (larg + 0.06), along = -r * ct;
                const bx = P.x + P.rx * dd + P.tx * along, bz = P.z + P.rz * dd + P.tz * along;
                add({ shape: 'box', p: [bx, yNaiss + r * st, bz], s: [r * PI / NSEG + 0.06, 0.7, 0.24], r: ang, mat: 23.125, color: teinte(k + 50, 1.06) }, false, bx, bz);
              }
            }
          }
        }
        // Trottoirs, corniches de rive et parapets sur le tablier, par segments de 4 m.
        const sA = pm.debut - PONT_MARGE, sB = pm.fin + PONT_MARGE, nSeg = Math.ceil((sB - sA) / 4), segL = (sB - sA) / nSeg;
        for (let k = 0; k < nSeg; k++) {
          const P = posA(sA + (k + 0.5) * segL);
          const ang = B.decor && B.decor.angles ? B.decor.angles(...B.decor.base([P.tx, c.pente[P.idx] || 0, P.tz], [0, 1, 0])) : [0, -P.cap, 0];
          for (const cote of [-1, 1]) {
            const dT = cote * (w + 1.15 + (larg - w - 1.15) / 2), tx = P.x + P.rx * dT, tz = P.z + P.rz * dT;
            // Dalles calcaires (22.125) sur les trottoirs des ponts maçonnés de la Corniche.
            add({ shape: 'box', p: [tx, P.y - 0.2, tz], s: [segL + 0.05, 0.6, larg - w - 1.15], r: ang, mat: 22.125, color: [0.66, 0.65, 0.62] }, false, tx, tz);
            const dC = cote * (larg + 0.12), cx = P.x + P.rx * dC, cz = P.z + P.rz * dC;
            add({ shape: 'box', p: [cx, P.y - 0.62, cz], s: [segL + 0.05, 0.42, 0.34], r: ang, mat: 23.125, color: teinte(k + 90, 1.04) }, true, cx, cz);
            const dP = cote * (larg - 0.22), px = P.x + P.rx * dP, pz = P.z + P.rz * dP;
            const par = { shape: 'box', p: [px, P.y + 0.6, pz], s: [segL + 0.05, 1.1, 0.44], r: ang, mat: 23.125, color: teinte(k + 130, 1.08) };
            add(par, true, px, pz);
            if (B.decor && B.decor.marquerSolide) B.decor.marquerSolide(par, 'muret', 2);
            add({ shape: 'box', p: [px, P.y + 1.22, pz], s: [segL + 0.06, 0.14, 0.6], r: ang, mat: 23.125, color: teinte(k + 170, 1.12) }, false, px, pz);
          }
        }
      }
    }

    // 4. CORNICHE PRÉSIDENT JOHN FITZGERALD KENNEDY (s = 1400..4900)
    // Banc mythique blanc côté mer + lampadaires boules méditerranéens + villas provençales côté terre
    {
      const pont = c.ponts && c.ponts[0];
      // Banc / parapet blanc de la Corniche côté mer (d = +(w + 1.9), segmenté 12 m)
      for (let s = 1520; s < 4880; s += 12) {
        if (pont && s >= pont.debut - 6 && s <= pont.fin + 6) continue;
        if (_pontMaconne(s - 6) || _pontMaconne(s + 6)) continue;
        const p = getPos(s);
        const bx = p.x + p.rx * (w + 1.95), bz = p.z + p.rz * (w + 1.95);
        if (!degage(bx, bz, 1.3)) continue;
        // Béton banché (22.375) pour le banc-parapet continu en béton armé de la Corniche Kennedy.
        add({ shape: 'box', p: [bx, p.y + 0.42, bz], s: [12.1, 0.84, 0.56], r: [0, -p.cap, 0], mat: 22.375, color: [0.90, 0.89, 0.86] }, false, bx, bz);
      }

      // Lampadaires de la promenade (du Vieux-Port jusqu'au Prado) — globes chauds visibles de nuit !
      const pasLampe = isLow ? 88 : 48;
      for (let s = 60; s < c.arrivee + 80; s += pasLampe) {
        if (pont && s >= pont.debut - 4 && s <= pont.fin + 4) continue;
        const p = getPos(s);
        const lx = p.x + p.rx * (w + 2.45), lz = p.z + p.rz * (w + 2.45);
        if (!degage(lx, lz, 1.8)) continue;
        // Acier galvanisé (.25) pour le fût et la crosse métalliques des lampadaires de la promenade.
        add({ shape: 'cylinder', p: [lx, p.y + 3.1, lz], s: [0.14, 6.2, 0.14], r: [0, 0, 0], mat: GALVANISE, color: [0.16, 0.19, 0.22] }, false, lx, lz);
        const gx = lx - p.rx * 0.75, gz = lz - p.rz * 0.75;
        add({ shape: 'box', p: [lx - p.rx * 0.35, p.y + 6.1, lz - p.rz * 0.35], s: [0.10, 0.10, 0.9], r: [0, -p.cap, 0], mat: GALVANISE, color: [0.16, 0.19, 0.22] }, false, lx, lz);
        add({ shape: 'sphere', p: [gx, p.y + 6.0, gz], s: [0.46, 0.46, 0.46], r: [0, 0, 0], mat: 5, color: [1.0, 0.88, 0.62], emissive: 1.55 }, false, lx, lz);
      }

      // Villas provençales sur les collines d'Endoume / Malmousque / Roucas-Blanc (côté TERRE d < 0)
      const pasVilla = isLow ? 130 : 62;
      if (!bati) for (let s = 1480; s < 4850; s += pasVilla) {
        const p = getPos(s);
        const nb = isLow ? 1 : 2;
        for (let m = 0; m < nb; m++) {
          const dist = 24 + m * 36 + hache(s + m * 71, 613) * 24;
          const vx = p.x - p.rx * dist, vz = p.z - p.rz * dist;
          if (!degage(vx, vz, 11)) continue;
          const L = 10 + hache(s + m * 17, 631) * 7;
          const H = 6.5 + hache(s + m * 29, 641) * 5.5;
          const P = 8 + hache(s + m * 43, 653) * 4;
          immeubleProvencal(vx, vz, -p.cap + (hache(s + m, 661) - 0.5) * 0.35, L, H, P, s * 3 + m * 47 + graine, m === 0);
        }
      }

      // Rochers calcaires côtiers des calanques (côté mer & pied de falaise, zéro octaèdre symétrique)
      if (!isLow) {
        for (let r = 0; r < 68; r++) {
          const s = 900 + hache(r, 701) * 4050;
          const p = getPos(s);
          const dist = 19 + hache(r, 709) * 34;
          const rx = p.x + p.rx * dist, rz = p.z + p.rz * dist;
          if (!degage(rx, rz, 8)) continue;
          const ry = solMin5(rx, rz, 3.5);
          if (ry < NIVEAU_MER - 1.2) continue;
          const t = 2.0 + hache(r, 719) * 4.5;
          const sx = t * (0.85 + hache(r, 727) * 0.65);
          const sy = t * (0.45 + hache(r, 733) * 0.45);
          const sz = t * (0.80 + hache(r, 739) * 0.60);
          add({
            shape: rocheForme(graine ^ Math.imul(r + 7, 1597334677)),
            p: [rx, ry + sy * 0.14 - 0.45, rz],
            s: [sx, sy, sz],
            r: [(hache(r, 743) - 0.5) * 0.3, hache(r, 751) * PI * 2, (hache(r, 757) - 0.5) * 0.3],
            mat: CALCAIRE,
            color: [0.80 + hache(r, 761) * 0.08, 0.77 + hache(r, 769) * 0.08, 0.70 + hache(r, 773) * 0.07]
          }, true, rx, rz);
        }
      }
    }

    // 5. NOTRE-DAME DE LA GARDE ([-193, H, 1347]) — La Bonne Mère dominant toute la baie de Marseille !
    {
      const nd = c.marseille && c.marseille.ndlg ? c.marseille.ndlg : { x: -193, z: 1347, y: 148 };
      const yBase = terr ? terr.sol(nd.x, nd.z) : nd.y;
      const yawND = 0.42; // orientée vers la mer / le Vieux-Port
      const cos = Math.cos(yawND), sin = Math.sin(yawND);
      const pt = (lx, ly, lz) => [nd.x + cos * lx - sin * lz, yBase + ly, nd.z + sin * lx + cos * lz];

      // Bastion fortifié en pierre calcaire ancré profondément dans le sommet
      add({ shape: 'box', p: pt(0, 2.0, 0), s: [58, 22, 36], r: [0, -yawND, 0], mat: 23.125, color: [0.84, 0.80, 0.72] }, true, nd.x, nd.z);
      // Dalles calcaires (22.125) pour le parvis supérieur de Notre-Dame de la Garde.
      add({ shape: 'box', p: pt(0, 14.2, 0), s: [48, 3.2, 28], r: [0, -yawND, 0], mat: 22.125, color: [0.88, 0.85, 0.78] }, true, nd.x, nd.z);
      // Nef romano-byzantine rayée blanc calcaire & vert/gris sombre
      const yNef = 15.8;
      for (let b = 0; b < 5; b++) {
        const col = b % 2 === 0 ? [0.92, 0.90, 0.85] : [0.32, 0.37, 0.35];
        add({ shape: 'box', p: pt(3, yNef + b * 2.8 + 1.4, 0), s: [34, 2.82, 16], r: [0, -yawND, 0], mat: 23.125, color: col }, true, nd.x, nd.z);
      }
      // Coupoles byzantines sur la nef
      for (const lx of [-5, 5, 14]) {
        add({ shape: 'sphere', p: pt(lx, yNef + 14.5, 0), s: [9.5, 7.2, 9.5], r: [0, 0, 0], mat: 23, color: [0.78, 0.76, 0.72] }, true, nd.x, nd.z);
      }
      // Clocher carré de 41 m (relevé « Basilique Notre-Dame-de-la-Garde », Wikipédia) :
      // huit assises rayées pierre claire et pierre verte — la pierre « de couleur
      // verte en provenance des environs de Florence » signalée dès le XIXe.
      for (let b = 0; b < 8; b++) {
        const col = b % 2 === 0 ? [0.93, 0.91, 0.86] : [0.30, 0.35, 0.33];
        add({ shape: 'box', p: pt(-13, yNef + b * 5.125 + 2.5625, 0), s: [10.4, 5.145, 10.4], r: [0, -yawND, 0], mat: 23.125, color: col }, true, nd.x, nd.z);
      }
      // Tourelle-piédestal de 12,5 m sur le clocher (accès octogonal côté sud, fermé au public)
      // Pierre de taille (23.125) pour la tourelle-piédestal maçonnée qui porte la statue.
      add({ shape: 'cylinder', p: pt(-13, yNef + 41 + 6.25, 0), s: [7.0, 12.5, 7.0], r: [0, 0, 0], mat: 23.125, color: [0.90, 0.88, 0.82] }, true, nd.x, nd.z);
      // LA BONNE MÈRE : statue monumentale de 11,2 m en cuivre doré à la feuille
      // (Vierge à l'Enfant, bouquet à la main droite ; restauration 2025).
      const yStat = yNef + 41 + 12.5;
      const or = [1.0, 0.84, 0.20];
      add({ shape: 'cylinder', p: pt(-13, yStat + 3.9, 0), s: [2.5, 7.8, 2.2], r: [0, yawND, 0], mat: 0, color: or, emissive: 1.05 }, true, nd.x, nd.z);
      add({ shape: 'bevel', p: pt(-13, yStat + 8.1, 0), s: [2.3, 1.7, 1.7], r: [0, yawND, 0], mat: 0, color: or, emissive: 1.15 }, true, nd.x, nd.z);
      add({ shape: 'sphere', p: pt(-13, yStat + 9.9, 0), s: [1.5, 1.7, 1.5], r: [0, 0, 0], mat: 0, color: or, emissive: 1.25 }, true, nd.x, nd.z);
      add({ shape: 'sphere', p: pt(-11.5, yStat + 6.6, 0.5), s: [0.9, 1.15, 0.9], r: [0, 0, 0], mat: 0, color: or, emissive: 1.15 }, true, nd.x, nd.z);
      add({ shape: 'cylinder', p: pt(-14.5, yStat + 7.0, -0.4), s: [0.28, 2.4, 0.28], r: [0.3, yawND, 0], mat: 0, color: or, emissive: 1.1 }, false, nd.x, nd.z);
    }

    // 6. ÎLES DU FRIOUL & CHÂTEAU D'IF : relief, bâti et murs IGN à leur vraie place (src/marseille-frioul.js,
    // lot marseille-frioul). Les trois rochers du lot V1, posés 0,8 à 3 km trop près, sont retirés.
    if (!isLow && B.marseilleFrioul) B.marseilleFrioul.poser(c, { ajouter });

    // 7. PLAGES DU PRADO, PORTIQUE D'ARRIVÉE & STATUE DE DAVID (Rond-Point du David)
    {
      // Parasols & cabines colorées sur les plages du Prado (s = 5050..5680, côté mer)
      if (!isLow) {
        const COUL_P = [[0.06, 0.58, 0.94], [0.96, 0.78, 0.14], [0.92, 0.22, 0.18], [0.96, 0.96, 0.94]];
        for (let k = 0; k < 18; k++) {
          const s = 5060 + k * 34;
          const p = getPos(s);
          const dist = 24 + hache(k, 809) * 24;
          const px = p.x + p.rx * dist, pz = p.z + p.rz * dist;
          if (!degage(px, pz, 12)) continue;
          const py = terr ? terr.sol(px, pz) : 1.0;
          if (py < 0.2) continue;
          // Aluminium brossé (.375) pour les mâts des parasols des plages du Prado.
          add({ shape: 'cylinder', p: [px, py + 1.3, pz], s: [0.12, 2.6, 0.12], r: [0, 0, 0], mat: .375, color: [0.86, 0.86, 0.84] }, false, px, pz);
          add({ shape: 'bevel', p: [px, py + 2.65, pz], s: [3.2, 0.55, 3.2], r: [0, hache(k, 811) * PI, 0], mat: 16, color: COUL_P[k % COUL_P.length] }, false, px, pz);
        }
      }

      // Portique d'arrivée (s = c.arrivee, traverse EN TRAVERS s[2] = 22 m)
      const pArr = getPos(c.arrivee);
      const latA = w + 3.4;
      const a1x = pArr.x + pArr.rx * latA, a1z = pArr.z + pArr.rz * latA;
      const a2x = pArr.x - pArr.rx * latA, a2z = pArr.z - pArr.rz * latA;
      const yTopA = pArr.y + 6.5;
      // Aluminium brossé (.375) pour les deux montants métalliques du portique d'arrivée.
      add({ shape: 'box', p: [a1x, pArr.y + 3.0, a1z], s: [0.85, 7.5, 0.85], r: [0, -pArr.cap, 0], mat: .375, color: [0.22, 0.24, 0.28] }, true, a1x, a1z);
      add({ shape: 'box', p: [a2x, pArr.y + 3.0, a2z], s: [0.85, 7.5, 0.85], r: [0, -pArr.cap, 0], mat: .375, color: [0.22, 0.24, 0.28] }, true, a2x, a2z);
      add({ shape: 'box', p: [pArr.x, yTopA + 0.45, pArr.z], s: [1.05, 1.05, latA * 2 + 1.4], r: [0, -pArr.cap, 0], mat: 1, color: [0.04, 0.54, 0.90] }, true, pArr.x, pArr.z);
      // Damier d'arrivée peint sur l'asphalte
      for (let k = 0; k < 12; k++) {
        for (let rg = 0; rg < 2; rg++) {
          const d = -w + 0.4 + (k + 0.5) * (2 * w - 0.8) / 12;
          const ds = (rg - 0.5) * 1.1;
          add({
            shape: 'box',
            p: [pArr.x + pArr.rx * d + pArr.tx * ds, pArr.y + 0.015, pArr.z + pArr.rz * d + pArr.tz * ds],
            s: [1.1, 0.025, (2 * w - 0.8) / 12],
            r: [0, -pArr.cap, 0],
            mat: 14,
            color: (k + rg) % 2 ? [0.06, 0.06, 0.07] : [0.94, 0.94, 0.92]
          }, false, pArr.x, pArr.z);
        }
      }

      // ROND-POINT DU DAVID & STATUE DE DAVID (lot V1) — le vrai David : copie du
      // David de Michel-Ange en marbre de Carrare, offerte par le marbrier-sculpteur
      // Jules Cantini en 1903, placée en 1949 au rond-point où se donnent rendez-vous
      // l'avenue du Prado, la promenade Georges Pompidou et l'avenue Pierre Mendès
      // France (« Statue de David (Marseille) », Wikipédia ; 4 m). Placé juste après
      // la ligne d'arrivée côté droit/mer (d = +20 m → dégagé de la zone de décélération).
      const pDav = getPos(Math.min(c.longueur - 40, c.arrivee + 56));
      const dx = pDav.x + pDav.rx * 20.5, dz = pDav.z + pDav.rz * 20.5;
      if (degage(dx, dz, 9)) {
        // Assise au plus bas du carré qui borne l'esplanade (relief réel : le Prado est à 2 m à peine).
        let dy = solMin5(dx, dz, 8.25);
        if (terr) for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) dy = Math.min(dy, terr.sol(dx + a * 8.25, dz + b * 8.25));
        dy = Math.max(0.3, dy);
        const aD = pDav.cap - 0.35;
        const yawD = -aD;
        const marbre = [0.95, 0.94, 0.91];
        const socleC = [0.89, 0.87, 0.82];
        // Esplanade circulaire + bassin bleu méditerranéen du rond-point
        // Dalles calcaires (22.125) pour l'esplanade circulaire et pierre de taille (23.125) pour le socle du David.
        add({ shape: 'cylinder', p: [dx, dy + 0.25, dz], s: [16.5, 1.8, 16.5], r: [0, 0, 0], mat: 22.125, color: socleC }, true, dx, dz);
        add({ shape: 'cylinder', p: [dx, dy + 1.18, dz], s: [13.2, 0.24, 13.2], r: [0, 0, 0], mat: 12, color: [0.06, 0.48, 0.66] }, true, dx, dz);
        // Socle de pierre bas : la statue réelle mesure 4 m, sans piédestal monumental
        add({ shape: 'box', p: [dx, dy + 2.0, dz], s: [3.6, 1.6, 3.6], r: [0, yawD, 0], mat: 23.125, color: socleC }, true, dx, dz);
        add({ shape: 'box', p: [dx, dy + 2.95, dz], s: [4.1, 0.36, 4.1], r: [0, yawD, 0], mat: 23.125, color: socleC }, true, dx, dz);
        // David, 4 m de marbre de Carrare : jambes contrapposto, torse, épaules, bras, tête
        const yS = dy + 3.13;
        const cs = Math.cos(aD), sn = Math.sin(aD);
        const dp = (lx, ly, lz) => [dx + cs * lx - sn * lz, yS + ly, dz + sn * lx + cs * lz];
        // Jambe d'appui + jambe fléchie
        add({ shape: 'cylinder', p: dp(0, 0.95, -0.24), s: [0.40, 1.90, 0.40], r: [0.04, yawD, 0], mat: 23, color: marbre }, true, dx, dz);
        add({ shape: 'cylinder', p: dp(0.10, 0.93, 0.29), s: [0.37, 1.86, 0.37], r: [-0.08, yawD, 0.12], mat: 23, color: marbre }, true, dx, dz);
        // Bassin & torse athlétique
        add({ shape: 'bevel', p: dp(0, 2.04, 0), s: [0.60, 0.66, 0.92], r: [0, yawD, 0], mat: 23, color: marbre }, true, dx, dz);
        add({ shape: 'bevel', p: dp(0, 2.84, 0), s: [0.64, 1.08, 1.08], r: [0, yawD, 0.04], mat: 23, color: marbre }, true, dx, dz);
        // Bras droit le long du corps, bras gauche replié à l'épaule (fronde)
        add({ shape: 'cylinder', p: dp(-0.06, 2.60, -0.66), s: [0.25, 1.22, 0.25], r: [0.08, yawD, -0.05], mat: 23, color: marbre }, true, dx, dz);
        add({ shape: 'cylinder', p: dp(0.13, 2.92, 0.64), s: [0.24, 0.80, 0.24], r: [-0.45, yawD, 0.35], mat: 23, color: marbre }, true, dx, dz);
        // Cou et tête sculptée tournée vers la mer
        add({ shape: 'cylinder', p: dp(0, 3.48, 0), s: [0.29, 0.31, 0.29], r: [0, yawD, 0], mat: 23, color: marbre }, true, dx, dz);
        add({ shape: 'sphere', p: dp(0.04, 3.92, 0.04), s: [0.60, 0.70, 0.58], r: [0, yawD + 0.4, 0], mat: 23, color: marbre }, true, dx, dz);
        // 4 projecteurs monumentaux chauds illuminant le David de nuit
        for (let l = 0; l < 4; l++) {
          const ang = yawD + l * PI * 0.5 + 0.4;
          add({ shape: 'sphere', p: [dx + Math.cos(ang) * 4.4, dy + 1.5, dz + Math.sin(ang) * 4.4], s: [0.42, 0.42, 0.42], r: [0, 0, 0], mat: 5, color: [1.0, 0.92, 0.72], emissive: 1.85 }, false, dx, dz);
        }
      }
    }

    // 7bis. STADE VÉLODROME : retiré au lot marseille-relief (13/12/2026, demande de David). Le lot V1
    // l'avait posé à (450 ; 3520), à 1,6 km de sa vraie place (1823 ; 2935), hors du champ de la course,
    // avec huit immeubles inventés autour ; le bâti BD TOPO réel occupe désormais ce quartier.

    // 7ter. CINQ-AVENUES / COURS JULIEN (lot V1) — le « Delhi » marseillais : les
    // immeubles pastels des avenues qui se donnent rendez-vous sur la butte
    // (« Cours Julien », Wikipédia). Position réelle relevée (804 ; 297), hors tuiles
    // du terrain : butte dédiée dans _H et tuiles activées ; visible du départ et des
    // miroirs. Aucun solide ajouté.
    {
      const cx4 = 804, cz4 = 297;
      const cy4 = terr ? terr.sol(cx4, cz4) : 16;
      // Place ancrée 0,5 m sous le sol du centre (audit marseille-fin : avant, bord
      // d'arête à 0,10 m au-dessus du terrain de la butte) ; le haut reste affleurant.
      // Pavés de granit (21.25) pour le sol pavé de la place du Cours Julien.
      add({ shape: 'box', p: [cx4, cy4, cz4], s: [34, 1.0, 34], r: [0, 0, 0], mat: 21.25, color: [0.76, 0.72, 0.66] }, false, cx4, cz4);
      const NB4 = isLow ? 5 : 7;
      for (let k = 0; k < NB4; k++) {
        const a4 = k / NB4 * PI * 2 + 0.35;
        const bx4 = cx4 + Math.cos(a4) * (62 + hache(k, 901) * 26);
        const bz4 = cz4 + Math.sin(a4) * (62 + hache(k, 911) * 26);
        const by4 = terr ? terr.sol(bx4, bz4) : 16;
        const L4 = 22 + hache(k, 923) * 12, P4 = 14 + hache(k, 937) * 6, H4 = 14 + hache(k, 947) * 7;
        const f4 = PALETTES_JULIEN.fac[k % PALETTES_JULIEN.fac.length];
        const yaw4 = -(a4 + PI);
        add({ shape: 'box', p: [bx4, by4 + H4 * 0.5 - 1.5, bz4], s: [L4, H4 + 3, P4], r: [0, yaw4, 0], mat: 13.2, color: f4 }, true, bx4, bz4);
        add({ shape: 'bevel', p: [bx4, by4 + H4 + 0.9, bz4], s: [L4 + 0.5, 2.0, P4 + 0.5], r: [0, yaw4, 0], mat: 24.25, color: PALETTES_JULIEN.toit[k % 2] }, true, bx4, bz4);
      }
    }

    // 8. PINS PARASOLS & CYPRÈS MÉDITERRANÉENS (collines, Parc Valmer, Promenade du Prado — strictement sur terre y > 1.8 m)
    if (B.botanique && typeof B.botanique.nomForme === 'function' && ajouter) {
      const qArbre = outils.qualiteArbres || qualite || 'medium';
      const pasArbre = isLow ? 72 : 34;
      for (let s = 780; s < c.longueur - 80; s += pasArbre) {
        const p = getPos(s);
        const nb = isLow ? 2 : 5;
        for (let m = 0; m < nb; m++) {
          const h1 = hache(Math.round(s) + m * 31, graine + 17);
          const h2 = hache(Math.round(s) + m * 59, graine + 43);
          const h3 = hache(Math.round(s) + m * 83, graine + 71);
          // Principalement côté terre (-1), et côté Prado (s > 4950) des deux côtés
          const cote = (s > 4950 && m === 0) ? 1 : -1;
          const dist = 19 + h1 * 95;
          const wx = p.x + p.rx * dist * cote + (h2 - 0.5) * 22;
          const wz = p.z + p.rz * dist * cote + (h3 - 0.5) * 22;
          const qr = _queryRoute(gr, wx, wz);
          if (qr.absD < 16) continue;
          const wy = solMin5(wx, wz, 3.5);
          // Jamais dans la mer (relief réel : le Prado n'est qu'à 2 m) ni dans un bâtiment relevé.
          if (wy < (_reliefGrille() ? 0.6 : 1.8)) continue;
          if (bati && B.marseilleBati.occupe(wx, wz, 3)) continue;
          const hL = terr ? terr.sol(wx - 4, wz) : wy, hR = terr ? terr.sol(wx + 4, wz) : wy;
          const hD = terr ? terr.sol(wx, wz - 4) : wy, hU = terr ? terr.sol(wx, wz + 4) : wy;
          if (Math.hypot((hL - hR) / 8, (hD - hU) / 8) > 0.65) continue;

          const estPrado = s > 4950 && dist < 44;
          const estCypres = estPrado ? false : h3 > 0.76;
          const estPin = estPrado ? false : (!estCypres && h3 > 0.42);
          const essence = estCypres ? 'conifere' : estPin ? 'pin' : 'feuillu';
          const taille = (estCypres ? 11.0 : estPin ? 11.5 : 9.8) + h2 * 5.2;
          const rL = taille * (estCypres ? 0.36 : estPin ? 0.92 : 0.92);
          const col = estCypres
            ? [0.10 + h2 * 0.04, 0.24 + h3 * 0.05, 0.09 + h1 * 0.03]
            : estPin
              ? [0.15 + h2 * 0.06, 0.33 + h3 * 0.07, 0.12 + h1 * 0.04]
              : [0.19 + h2 * 0.06, 0.38 + h3 * 0.06, 0.13 + h1 * 0.04];
          const ecorce = essence === 'feuillu'
            ? [0.54 + h1 * 0.06, 0.51 + h2 * 0.05, 0.42 + h3 * 0.05]
            : [.34, .22, .14];
          const modeles = B.botanique.modeles(essence, qArbre, {
            p: [wx, wy + taille * .5, wz], s: [rL, taille, rL], r: [0, h1 * PI * 2, 0],
          }, {couleur:saison && B.saisons ? B.saisons.teinte(saison, essence === 'feuillu' ? 'feuillage-caduque' : 'feuillage-persistant', col, wx, wz) : col,
            nu:essence === 'feuillu' && saison?.id === 'hiver', ecorce, variante:Math.floor(h2*B.botanique.VARIANTES),
            // Catalogue FERRO 0.3.61 : écorce en plaques et feuilles du platane, écorce crevassée et aiguilles des conifères.
            matieres: essence === 'feuillu' ? { bois: 26.25, feuillage: 27.25 } : { bois: 26.375, feuillage: 27.375 }});
          modeles.proche[0].hauteurArbre = taille;
          modeles.proche[0].especeMarseille = essence === 'feuillu' ? 'platane' : estCypres ? 'cypres' : 'pin';
          (outils.ajouterArbre || ajouter)(modeles.proche, modeles.loin, wx, wz);
        }
      }
    }

    const posPort = getPos(80);
    const posViaduc = getPos(c.ponts && c.ponts[0] ? (c.ponts[0].debut + c.ponts[0].fin) * 0.5 : 2150);
    const posDav = getPos(Math.min(c.longueur - 40, c.arrivee + 56));
    const nd = c.marseille && c.marseille.ndlg ? c.marseille.ndlg : { x: -193, z: 1347, y: 148 };
    const marqueurs = [
      { nom: 'Vieux-Port de Marseille', x: posPort.x, y: posPort.y + 8, z: posPort.z, rayon: 110, hauteur: 42 },
      { nom: 'Viaduc du Vallon des Auffes', x: posViaduc.x, y: posViaduc.y + 10, z: posViaduc.z, rayon: 110, hauteur: 44 },
      { nom: 'Notre-Dame de la Garde', x: nd.x, y: (terr ? terr.sol(nd.x, nd.z) : nd.y) + 46, z: nd.z, rayon: 135, hauteur: 58 },
      { nom: 'Rond-Point du David · Statue de David', x: posDav.x + posDav.rx * 20.5, y: posDav.y + 10, z: posDav.z + posDav.rz * 20.5, rayon: 95, hauteur: 36 }
    ];
    return { objets, marqueurs };
  }

  B.marseilleDecor = { terrain, couperAccotement, ouvrages, poser, PONTS_MACONNES };
})(globalThis.BITUME = globalThis.BITUME || {});
if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.BITUME.marseilleDecor;
