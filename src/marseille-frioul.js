/* BITUME — l'archipel du Frioul et l'île d'If à leur vraie place (lot marseille-frioul, 13 décembre 2026).
   Relief RGE ALTI® et bâti BD TOPO® de l'IGN (src/marseille-frioul-data.js) : nappes de calcaire blanc et
   de garrigue rase, Château d'If, son enceinte, forts, hôpital Caroline et Port-Frioul. Vus de la Corniche
   à 2 à 7 km : aucun détail de façade. Tout est procédural : aucune image, aucun son, aucun appel réseau.
   Aucun solide physique : les îles sont hors d'atteinte. */
(function (B) {
  'use strict';
  if (!B.marseilleFrioulData && typeof require === 'function') require('./marseille-frioul-data.js');

  const FLOATS_VERT = 13;
  const TUILE = 12;               // cellules de 16 m par nappe : 192 m de côté
  const PIERRE = [.80, .76, .66], FACADE = [.86, .82, .74], TOIT = [.64, .62, .58];

  function decoder(b64, n) {
    const h = new Float32Array(n);
    const bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
    let p = 0, prec = 0;
    for (let k = 0; k < n; k++) {
      let zz = 0, m = 1, o;
      do { o = bin.charCodeAt(p++); zz += (o & 127) * m; m *= 128; } while (o & 128);
      prec += zz & 1 ? -(zz + 1) / 2 : zz / 2;
      h[k] = prec / 10;
    }
    return h;
  }
  // Deux grilles : l'archipel à 16 m, l'île d'If à 8 m (exclue de la première).
  let grilles = null;
  function lesGrilles() {
    if (grilles !== null) return grilles || null;
    const D = B.marseilleFrioulData;
    if (!D || D.unite !== 0.1 || !D.ile) { grilles = false; return null; }
    const G = (g) => ({ x0: g.x0, z0: g.z0, pas: g.pas, nx: g.nx, nz: g.nz, h: decoder(g.donnees, g.nx * g.nz) });
    grilles = [G(D.ile), G(D)];
    return grilles;
  }
  function echantillon(g, x, z) {
    const fi = (x - g.x0) / g.pas, fj = (z - g.z0) / g.pas, i = Math.floor(fi), j = Math.floor(fj);
    if (i < 0 || j < 0 || i >= g.nx - 1 || j >= g.nz - 1) return null;
    const u = fi - i, v = fj - j, k = j * g.nx + i, h = g.h;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + g.nx] * (1 - u) + h[k + g.nx + 1] * u) * v;
  }
  // Altitude des îles (bilinéaire), null hors des grilles.
  function hauteur(x, z) {
    const gs = lesGrilles();
    if (!gs) return null;
    const a = echantillon(gs[0], x, z);
    return a !== null ? a : echantillon(gs[1], x, z);
  }

  const hache = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  function bruit(x, z) {
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    return (hache(i, j) * (1 - su) + hache(i + 1, j) * su) * (1 - sv) + (hache(i, j + 1) * (1 - su) + hache(i + 1, j + 1) * su) * sv;
  }
  const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // Calcaire urgonien presque blanc (Google Earth), garrigue rase sur les replats, rocher mouillé au ras de l'eau.
  function couleur(x, z, y, ny) {
    const n1 = bruit(x * .012, z * .012), n2 = bruit(x * .035 + 7.1, z * .035 - 3.3);
    let r = .74 + n1 * .10, g = .72 + n1 * .09, b = .66 + n1 * .08;
    const garrigue = .55 * lisse(.80, .95, ny) * lisse(3, 12, y) * lisse(.35, .75, n2);
    r += (.42 - r) * garrigue; g += (.44 - g) * garrigue; b += (.31 - b) * garrigue;
    const mouille = 1 - lisse(.4, 2.4, y);
    r += (.52 - r) * mouille * .6; g += (.50 - g) * mouille * .6; b += (.46 - b) * mouille * .6;
    return [r, g, b];
  }

  // Nappes du relief des îles : seules les cellules qui sortent de l'eau sont émises.
  function nappes(niveauMer) {
    const gs = lesGrilles();
    if (!gs) return [];
    const liste = [];
    for (const D of gs) nappesGrille(D, D.h, niveauMer, liste);
    return liste;
  }
  function nappesGrille(D, h, niveauMer, liste) {
    for (let tj = 0; tj < D.nz - 1; tj += TUILE) for (let ti = 0; ti < D.nx - 1; ti += TUILE) {
      const nx = Math.min(TUILE, D.nx - 1 - ti), nz = Math.min(TUILE, D.nz - 1 - tj);
      const cellules = [];
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const k = (tj + j) * D.nx + ti + i;
        if (Math.max(h[k], h[k + 1], h[k + D.nx], h[k + D.nx + 1]) > niveauMer + .05) cellules.push(i, j);
      }
      if (!cellules.length) continue;
      const N = nx + 1, sommets = new Float32Array(N * (nz + 1) * FLOATS_VERT);
      let yMin = Infinity, yMax = -Infinity;
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const gi = ti + i, gj = tj + j, k = gj * D.nx + gi, y = h[k];
        const hL = h[gj * D.nx + Math.max(0, gi - 1)], hR = h[gj * D.nx + Math.min(D.nx - 1, gi + 1)];
        const hD = h[Math.max(0, gj - 1) * D.nx + gi], hU = h[Math.min(D.nz - 1, gj + 1) * D.nx + gi];
        let ax = hL - hR, ay = 2 * D.pas, az = hD - hU;
        const l = Math.hypot(ax, ay, az); ax /= l; ay /= l; az /= l;
        const x = D.x0 + gi * D.pas, z = D.z0 + gj * D.pas, col = couleur(x, z, y, ay), o = (j * N + i) * FLOATS_VERT;
        sommets[o] = x; sommets[o + 1] = y; sommets[o + 2] = z;
        sommets[o + 3] = ax; sommets[o + 4] = ay; sommets[o + 5] = az;
        sommets[o + 9] = 25;
        sommets[o + 10] = col[0]; sommets[o + 11] = col[1]; sommets[o + 12] = col[2];
        if (y < yMin) yMin = y; if (y > yMax) yMax = y;
      }
      const indices = new Uint32Array(cellules.length * 3);
      for (let c = 0, q = 0; c < cellules.length; c += 2) {
        const i = cellules[c], j = cellules[c + 1], v00 = j * N + i, v01 = v00 + 1, v10 = v00 + N, v11 = v10 + 1;
        indices[q++] = v00; indices[q++] = v10; indices[q++] = v01;
        indices[q++] = v10; indices[q++] = v11; indices[q++] = v01;
      }
      const cx = D.x0 + (ti + nx / 2) * D.pas, cz = D.z0 + (tj + nz / 2) * D.pas;
      const nappe = { sommets, indices, centre: [cx, (yMin + yMax) / 2, cz], rayon: Math.hypot(nx * D.pas, yMax - yMin, nz * D.pas) / 2 };
      Object.defineProperty(nappe, 'herbeTriangles', { enumerable: false, value: [] });
      Object.defineProperty(nappe, 'surfaceType', { enumerable: false, value: 'panorama' });
      liste.push(nappe);
    }
  }

  // ---------------------------------------------------------------- bâti : prismes enregistrés au chargement
  function face(t, a, b, c) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-10) return;
    n[0] /= l; n[1] /= l; n[2] /= l;
    t.push([a, b, c, n, n, n]);
  }
  const formes = [];
  function enregistrer(nom, triangles, couleurLot, mat) {
    if (!triangles.length) return;
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const t of triangles) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) {
      if (t[i][k] < min[k]) min[k] = t[i][k];
      if (t[i][k] > max[k]) max[k] = t[i][k];
    }
    const p = min.map((v, k) => (v + max[k]) / 2), s = min.map((v, k) => Math.max(max[k] - v, 1e-6));
    const local = [], loc = v => [(v[0] - p[0]) / s[0], (v[1] - p[1]) / s[1], (v[2] - p[2]) / s[2]];
    for (const t of triangles) face(local, loc(t[0]), loc(t[1]), loc(t[2]));
    const forme = 'marseille-frioul-' + nom;
    globalThis.FRender?.forme?.(forme, local);
    formes.push({ shape: forme, p, s, mat, color: couleurLot, triangles: local.length });
  }
  function construire() {
    const D = B.marseilleFrioulData;
    if (!D) return;
    // Un lot par île et par matière : l'île d'If d'un côté, Ratonneau et Pomègues de l'autre.
    const lots = new Map();
    const lot = (cle) => { if (!lots.has(cle)) lots.set(cle, []); return lots.get(cle); };
    for (const f of D.batiments) {
      const P = [];
      for (let k = 0; k < f.p.length; k += 2) P.push([f.p[k], f.p[k + 1]]);
      const ile = P[0][0] > -4000 ? 'if' : 'frioul';
      const murs = lot(ile + (f.pierre ? '-pierre' : '-facades')), toit = lot(ile + (f.pierre ? '-pierre' : '-toits'));
      const bas = f.sol - 2, haut = f.sol + f.h;
      for (let k = 0; k < P.length; k++) {
        const a = P[k], b = P[(k + 1) % P.length];
        // anneau direct (x, z) : faces vers l'extérieur, comme src/marseille-bati.js
        face(murs, [a[0], bas, a[1]], [a[0], haut, a[1]], [b[0], haut, b[1]]);
        face(murs, [a[0], bas, a[1]], [b[0], haut, b[1]], [b[0], bas, b[1]]);
      }
      for (let k = 0; k < f.tri.length; k += 3) {
        const a = P[f.tri[k]], b = P[f.tri[k + 1]], c = P[f.tri[k + 2]];
        face(toit, [a[0], haut, a[1]], [c[0], haut, c[1]], [b[0], haut, b[1]]);
      }
    }
    // Murs : enceinte de l'île d'If, murs des forts ; parement des deux côtés, 1,6 m d'épaisseur, du pied
    // (haut de la falaise, calculé hors ligne) à la crête relevée par l'IGN.
    for (const m of D.murs) {
      const ile = m.p[0] > -4000 ? 'if' : 'frioul', t = lot(ile + '-pierre');
      for (let k = 0; k + 4 < m.p.length; k += 4) {
        const ax = m.p[k], az = m.p[k + 1], ay = m.p[k + 2], ya = m.p[k + 3];
        const bx = m.p[k + 4], bz = m.p[k + 5], by = m.p[k + 6], yb = m.p[k + 7];
        const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
        if (l < .05) continue;
        const ox = -dz / l * .8, oz = dx / l * .8;
        const q = [[ax + ox, az + oz, ya, ay], [bx + ox, bz + oz, yb, by], [bx - ox, bz - oz, yb, by], [ax - ox, az - oz, ya, ay]];
        for (let e = 0; e < 4; e++) {
          const a = q[e], b = q[(e + 1) % 4];
          face(t, [a[0], a[2], a[1]], [b[0], b[2], b[1]], [b[0], b[3], b[1]]);
          face(t, [a[0], a[2], a[1]], [b[0], b[3], b[1]], [a[0], a[3], a[1]]);
        }
        // q tourne en sens indirect : parements ci-dessus vers l'extérieur, chaperon vers le haut
        face(t, [q[0][0], ay, q[0][1]], [q[1][0], by, q[1][1]], [q[2][0], by, q[2][1]]);
        face(t, [q[0][0], ay, q[0][1]], [q[2][0], by, q[2][1]], [q[3][0], ay, q[3][1]]);
      }
    }
    for (const [cle, triangles] of lots) {
      // Béton banché (22.375) pour les dalles de toits-terrasses des ouvrages et bâtiments de l'archipel.
      const matiere = cle.endsWith('-pierre') ? 23.375 : cle.endsWith('-toits') ? 22.375 : 22.25;
      enregistrer(cle, triangles, cle.endsWith('-pierre') ? PIERRE : cle.endsWith('-toits') ? TOIT : FACADE, matiere);
    }
  }
  construire();

  function poser(c, outils) {
    if (!c || c.id !== 'marseille' || !formes.length) return [];
    const { ajouter } = outils || {};
    const objets = [];
    for (const f of formes) {
      const o = { shape: f.shape, p: f.p, s: f.s, mat: f.mat, color: f.color, architecture: 'marseille-frioul' };
      objets.push(o);
      if (ajouter) ajouter([o], [o], o.p[0], o.p[2]);
    }
    return objets;
  }

  B.marseilleFrioul = { nappes, poser, hauteur, formes };
})(globalThis.BITUME = globalThis.BITUME || {});
