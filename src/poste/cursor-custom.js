(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Coordonnées en pixels CSS, y vers le bas. Le centre/hotspot reste fixe.
  // Un contour fermé de 96 points et son ruban triangulé sont communs aux états.
  const N = 96, DUREE = 180, TAU = 2 * Math.PI;
  const AMBRE = [1, .48, .105]; // RGB linéaire
  const BORDE = [2, 1.15, 1.6];
  const rond = new Float64Array(2 * N);
  for (let i = 0; i < N; i++) {
    const a = i * TAU / N;
    rond[2 * i] = 5 * Math.sin(a);
    rond[2 * i + 1] = -5 * Math.cos(a);
  }

  // Arrondi local, puis échantillonnage uniforme en longueur d'arc.
  // Ce travail n'a lieu qu'au chargement, jamais pendant une image.
  function tracer(polygone, rayon, phase) {
    const p = [], n = polygone.length;
    for (let i = 0; i < n; i++) {
      const a = polygone[(i + n - 1) % n], b = polygone[i], c = polygone[(i + 1) % n];
      const l = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const r = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const s = Math.min(rayon, .42 * l, .42 * r);
      const ax = b[0] + (a[0] - b[0]) * s / l, ay = b[1] + (a[1] - b[1]) * s / l;
      const cx = b[0] + (c[0] - b[0]) * s / r, cy = b[1] + (c[1] - b[1]) * s / r;
      for (let j = 0; j <= 5; j++) {
        const t = j / 5, u = 1 - t;
        p.push([u*u*ax + 2*u*t*b[0] + t*t*cx, u*u*ay + 2*u*t*b[1] + t*t*cy]);
      }
    }
    const l = [0];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      l.push(l[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    const out = new Float64Array(2 * N);
    let j = 0;
    for (let i = 0; i < N; i++) {
      const d = l[p.length] * i / N;
      while (j + 1 < p.length && l[j + 1] < d) j++;
      const t = (d - l[j]) / (l[j + 1] - l[j]);
      const a = p[j], b = p[(j + 1) % p.length];
      out[2*i] = a[0] + (b[0] - a[0]) * t;
      out[2*i+1] = a[1] + (b[1] - a[1]) * t;
    }
    // Réindexation cyclique : correspondance des lobes du contour entre états.
    const aligne = new Float64Array(2*N);
    for (let i = 0; i < N; i++) {
      const j = (i + phase + N) % N;
      aligne[2*i] = out[2*j]; aligne[2*i+1] = out[2*j+1];
    }
    return aligne;
  }
  const main = tracer([
    [0,-8.8],[1.15,-8.5],[1.2,-3.0],[2.8,-3.0],[2.8,-7.15],[4.5,-7.0],
    [4.55,-2.4],[6,-2.4],[6,-5.0],[7.55,-4.8],[7.6,1.3],[6.3,5.8],[3.8,8],
    [-2.7,8],[-4.7,6],[-8.1,1.4],[-8.4,-.1],[-7.4,-1.2],[-6,-.6],[-4.9,1.1],
    [-4.9,-6.25],[-3.45,-6.7],[-2.85,-5.9],[-2.85,-3.4],[-1.2,-3.4],[-1.2,-8.1]
  ], .45, 2);
  const saisie = tracer([
    [0,-6.7],[4.2,-6.7],[4.2,-5.9],[.45,-5.9],[.45,5.9],[4.2,5.9],
    [4.2,6.7],[-4.2,6.7],[-4.2,5.9],[-.45,5.9],[-.45,-5.9],[-4.2,-5.9],[-4.2,-6.7]
  ], .28, 9);

  function modePour(cliquable, texte) { return texte ? 'saisie' : cliquable ? 'main' : 'rond'; }
  function mode(m) {
    return m === 'main' || m === 1 ? 1 : m === 'saisie' || m === 'I' || m === 2 ? 2 : 0;
  }
  function progression(ms) {
    const t = Number.isFinite(ms) ? Math.min(1, Math.max(0, ms / DUREE)) : 0;
    return t * t * (3 - 2 * t);
  }
  function poids(v) { return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0; }

  // En y écran descendant, les triangles sont orientés dans le même sens.
  // Les concavités et le I plein peuvent recouvrir une partie du ruban.
  function face(v, ix, j, a, b, c) {
    const k = 2*a, l = 2*b, m = 2*c;
    const aire = (v[l]-v[k])*(v[m+1]-v[k+1]) - (v[l+1]-v[k+1])*(v[m]-v[k]);
    ix[j] = a; ix[j+1] = aire < 0 ? c : b; ix[j+2] = aire < 0 ? b : c;
  }
  // Le ruban a deux sommets par point : extérieur puis intérieur.
  // Jointures adoucies par limite de miter ; aucun tableau temporaire.
  function ruban(out) {
    const p = out.contour, v = out.sommets, h = out.epaisseur * .5;
    for (let i = 0; i < N; i++) {
      const a = 2 * ((i + N - 1) % N), b = 2*i, c = 2*((i + 1) % N);
      let ux = p[b] - p[a], uy = p[b+1] - p[a+1];
      let vx = p[c] - p[b], vy = p[c+1] - p[b+1];
      const l = Math.hypot(ux, uy), r = Math.hypot(vx, vy);
      if (l > 1e-8) { ux /= l; uy /= l; } else { ux = 1; uy = 0; }
      if (r > 1e-8) { vx /= r; vy /= r; } else { vx = ux; vy = uy; }
      let nx = uy + vy, ny = -ux - vx;
      const n = Math.hypot(nx, ny);
      if (n > 1e-8) { nx /= n; ny /= n; } else { nx = uy; ny = -ux; }
      const m = h / Math.max(.8, nx * vy - ny * vx);
      nx *= m; ny *= m;
      v[4*i] = p[b] + nx; v[4*i+1] = p[b+1] + ny;
      v[4*i+2] = p[b] - nx; v[4*i+3] = p[b+1] - ny;
    }
    const ix = out.indices;
    for (let i = 0; i < N; i++) {
      const a = 2*i, b = 2*((i+1)%N), j = 6*i;
      face(v, ix, j, a, b, a+1);
      face(v, ix, j+3, a+1, b, b+1);
    }
  }

  // API pure à tampon de sortie explicite. depart est un mode ou un profil
  // de 3 poids (capturer permet de reprendre un morphing interrompu).
  // x/y suivent la cible sans latence, seules les formes sont interpolées.
  function evaluer(out, x, y, depart, arrivee, ms) {
    let a = 0, b = 0, c = 0;
    if (depart && typeof depart === 'object' && depart.length === 3) {
      a = poids(depart[0]); b = poids(depart[1]); c = poids(depart[2]);
      const s = a + b + c;
      if (s > 0) { a /= s; b /= s; c /= s; } else { a = 1; }
    } else {
      const m = mode(depart); a = +(m === 0); b = +(m === 1); c = +(m === 2);
    }
    const t = progression(ms), u = 1 - t, m = mode(arrivee);
    a = a*u + t*(m === 0); b = b*u + t*(m === 1); c = c*u + t*(m === 2);
    out.profil[0] = a; out.profil[1] = b; out.profil[2] = c;
    out.x = Number.isFinite(x) ? x : 0; out.y = Number.isFinite(y) ? y : 0;
    out.epaisseur = a*BORDE[0] + b*BORDE[1] + c*BORDE[2];
    for (let i = 0; i < 2*N; i++) out.contour[i] = a*rond[i] + b*main[i] + c*saisie[i];
    ruban(out);
    return out;
  }
  function capturer(out) {
    out.depart[0] = out.profil[0]; out.depart[1] = out.profil[1]; out.depart[2] = out.profil[2];
    return out.depart;
  }
  function creer() {
    const out = {
      contour: new Float32Array(2*N), sommets: new Float32Array(4*N),
      indices: new Uint16Array(6*N), profil: new Float64Array(3), depart: new Float64Array([1,0,0]),
      couleur: new Float32Array(AMBRE), x: 0, y: 0, epaisseur: 2, opacite: 1
    };
    return evaluer(out, 0, 0, 'rond', 'rond', 0);
  }
  B.poste['cursor-custom'] = { creer, evaluer, capturer, modePour, progression, duree: DUREE };
})(globalThis.BITUME = globalThis.BITUME || {});
