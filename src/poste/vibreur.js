/* Vibreur autonome, mètres et couleurs linéaires.
 * points : bord de chaussée, abscisse mesurée en xz, altitude interpolée.
 * cote = +1 : droite (-tz, tx), comme le repère du circuit BITUME.
 * Depuis ce bord : liseré béton [0, 0.35], peinture [0.35, 1.30].
 * options.pas, largeur et lisere : 2.2, 0.95 et 0.35 m par défaut.
 * Pas de 2.2 m, joint ouvert de 12 mm centré sur chaque changement de dent.
 * Peau à poser sur le terrain : ni dessous enterré ni surface sous les éclats.
 * Les éclats remplacent des faces : fond en retrait de 3.2 à 4.8 mm,
 * raccordé par une couronne de facettes, sans polygone plaqué par-dessus.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const JOINT = 0.012;
  const HAUTEUR = 0.055, CRETE = 0.62, EPS = 1e-9;
  const BUDGETS = [500, 40, 8];
  const PROFILS = [
    [0, 0.035, 0.10, 0.20, 0.34, 0.48, CRETE, 0.75, 0.86, 0.94, 1],
    [0, 0.15, 0.40, CRETE, 0.84, 1],
    [0, CRETE, 1]
  ];
  const lisse = t => t * t * (3 - 2 * t);
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  const melange = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  function bruit(graine, a, b, c) {
    let h = graine ^ Math.imul(a + 1, 0x9e3779b1) ^
      Math.imul(b + 1, 0x85ebca6b) ^ Math.imul(c + 1, 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function chemin(entree) {
    if (!Array.isArray(entree) || entree.length < 2) return null;
    const points = [], abscisses = [0], directions = [];
    let longueur = 0;
    for (const p of entree) {
      if (!Array.isArray(p) || p.length < 3 || !p.slice(0, 3).every(Number.isFinite)) return null;
      const q = points[points.length - 1];
      if (q) {
        const dx = p[0] - q[0], dz = p[2] - q[2], d = Math.hypot(dx, dz);
        if (d < EPS) {
          if (Math.abs(p[1] - q[1]) > EPS) return null;
          continue;
        }
        longueur += d;
        if (!Number.isFinite(longueur)) return null;
        abscisses.push(longueur);
        directions.push([dx / d, dz / d]);
      }
      points.push(p.slice(0, 3));
    }
    if (points.length < 2) return null;
    const tangentes = points.map((_, i) => {
      const a = directions[Math.max(0, i - 1)];
      const b = directions[Math.min(i, directions.length - 1)];
      const x = a[0] + b[0], z = a[1] + b[1], n = Math.hypot(x, z);
      return n > EPS ? [x / n, z / n] : null;
    });
    if (tangentes.some(t => !t)) return null;
    const courbures = directions.slice(1).map((b, i) => {
      const a = directions[i], somme = Math.hypot(a[0] + b[0], a[1] + b[1]);
      const pas = (abscisses[i + 2] - abscisses[i]) / 2;
      return 2 * (a[0] * b[1] - a[1] * b[0]) / (somme * pas);
    });
    return { longueur, courbures, repere(s) {
      let a = 0, b = abscisses.length - 1;
      while (b - a > 1) {
        const m = (a + b) >>> 1;
        if (abscisses[m] <= s) a = m; else b = m;
      }
      const t = borne((s - abscisses[a]) / (abscisses[b] - abscisses[a]), 0, 1);
      const p = melange(points[a], points[b], t);
      const tx = tangentes[a][0] * (1 - t) + tangentes[b][0] * t;
      const tz = tangentes[a][1] * (1 - t) + tangentes[b][1] * t;
      const norme = Math.hypot(tx, tz);
      return { p, dx: -tz / norme, dz: tx / norme };
    } };
  }

  function profil(t) {
    if (t <= 0 || t >= 1) return 0;
    return HAUTEUR * (t <= CRETE ? lisse(t / CRETE) :
      1 - lisse((t - CRETE) / (1 - CRETE)));
  }

  function creer(options) {
    options = options || {};
    const cotePositive = (v, defaut, mini = 0.4) => Number.isFinite(v) && v >= mini ? v : defaut;
    const PAS = cotePositive(options.pas, 2.2), LARGEUR = cotePositive(options.largeur, 0.95, 0.2), LISERE = cotePositive(options.lisere, 0.35, 0.04);
    const route = chemin(options.points);
    if (!route) return [];
    const niveau = Number.isFinite(options.niveau) ? borne(Math.round(options.niveau), 0, 2) : 0;
    const cote = options.cote === -1 ? -1 : 1;
    // Un coude plus serré que la bande intérieure replierait la peau sur elle-même.
    if (route.courbures.some(c => cote * c * (LISERE + LARGEUR) >= 0.9)) return [];
    const graine = Number.isFinite(options.graine) ? options.graine | 0 : 0;
    const plafond = Math.floor(route.longueur * BUDGETS[niveau] + EPS);
    const travers = [...(niveau === 0 ? [0, 0.055, 0.14, 0.24, 0.31].map(v => LISERE === 0.35 ? v : v * LISERE / 0.35) : [0]),
      ...PROFILS[niveau].map(t => LISERE + LARGEUR * t)];
    const debutPeinture = travers.indexOf(LISERE);
    const cout = 2 * (travers.length - 1);
    const blocs = [];
    for (let k = 0; k * PAS < route.longueur - EPS; k++) {
      const a = k * PAS + (k ? JOINT / 2 : 0);
      const fin = Math.min(route.longueur, (k + 1) * PAS);
      const b = fin - (fin < route.longueur - EPS ? JOINT / 2 : 0);
      if (b - a > EPS) blocs.push({ k, a, b, n: 1,
        voulu: Math.ceil((b - a) / [0.19, 0.75, 1.1][niveau]) +
          (niveau === 0 && b - a > 0.14 ? 4 : 0) });
    }
    // Réserver d'abord la peau entière ; seuls les détails consomment le reliquat.
    // Une bande trop courte pour six faces au niveau 2 n'est pas représentable.
    let libres = Math.floor(plafond / cout) - blocs.length;
    if (libres < 0 || !blocs.length) return [];
    let avance = true;
    while (libres > 0 && avance) {
      avance = false;
      for (const bloc of blocs) if (libres > 0 && bloc.n < bloc.voulu) {
        bloc.n++; libres--; avance = true;
      }
    }

    const pieces = [
      { nom: 'poste-vibreur-rouge', couleur: [0.36, 0.035, 0.020] },
      { nom: 'poste-vibreur-blanc', couleur: [0.56, 0.52, 0.45] },
      { nom: 'poste-vibreur-lisere', couleur: [0.27, 0.25, 0.22] },
      { nom: 'poste-vibreur-eclats', couleur: [0.27, 0.25, 0.22] }
    ].map(p => ({ nom: p.nom, tri: [], mat: 22.25, couleur: p.couleur, groupe: 'vibreur' }));
    const sommets = [], bases = [], faces = [];
    function sommet(p, h, s) {
      const v = { p, h, s, n: [0, 0, 0] };
      sommets.push(v);
      return v;
    }
    function ajouter(a, b, c, mat) {
      let ab = b.p.map((v, i) => v - a.p[i]);
      let ac = c.p.map((v, i) => v - a.p[i]);
      let n = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
      if (n[1] < 0) { const t = b; b = c; c = t; n = n.map(v => -v); }
      if (Math.hypot(...n) < 1e-15) return;
      for (const v of [a, b, c]) for (let i = 0; i < 3; i++) v.n[i] += n[i];
      faces.push({ a, b, c, n, mat });
    }

    for (const bloc of blocs) {
      const { k, a, b, n } = bloc, d = b - a;
      const arrondi = niveau === 0 && n > 6 && d > 0.14;
      const divisions = n - (arrondi ? 4 : 0);
      const positions = Array.from({ length: divisions + 1 }, (_, i) => a + d * i / divisions);
      if (arrondi) positions.push(a + 0.018, a + 0.045, b - 0.045, b - 0.018);
      positions.sort((x, y) => x - y);
      const lignes = positions.map((s, i) => {
        if (niveau === 0 && i > 0 && i + 1 < positions.length) {
          s += (bruit(graine, k, i, 17) - 0.5) * 0.28 *
            Math.min(s - positions[i - 1], positions[i + 1] - s);
        }
        const r = route.repere(s);
        return travers.map((u0, j) => {
          let u = u0;
          const pic = Math.abs(u0 - LISERE - LARGEUR * CRETE) < EPS;
          if (niveau === 0 && j > debutPeinture && j + 1 < travers.length && !pic) {
            u += (bruit(graine, k * 53 + i, j, 29) - 0.5) * 0.3 *
              Math.min(u - travers[j - 1], travers[j + 1] - u);
          }
          let h = profil((u - LISERE) / LARGEUR);
          if (u > 0 && u < LISERE) {
            h = 0.0045 * Math.min(1, u / 0.055, (LISERE - u) / 0.04) *
              (0.50 + 0.50 * bruit(graine, k * 71 + i, j, 41));
          } else if (niveau < 2 && h > 0) {
            const bord = Math.min(s - a, b - s);
            h -= 0.0035 * (1 - lisse(borne(bord / 0.045, 0, 1))) * Math.sqrt(h / HAUTEUR);
            if (niveau === 0 && !(pic && i % 3 === 0)) {
              const erosion = bruit(graine, k * 71 + i, j, 37);
              h -= 0.0024 * erosion + (bord < 0.025 && erosion > 0.62 ? 0.0025 : 0);
            }
            h = Math.max(0, h);
          }
          return sommet([r.p[0] + cote * r.dx * u, r.p[1] + h, r.p[2] + cote * r.dz * u], h, s);
        });
      });
      for (let i = 0; i < lignes.length - 1; i++) for (let j = 0; j < travers.length - 1; j++) {
        const a0 = lignes[i][j], b0 = lignes[i][j + 1];
        const c0 = lignes[i + 1][j], d0 = lignes[i + 1][j + 1];
        const paires = (i + j + k) % 2 ? [[a0, b0, c0], [b0, d0, c0]] : [[a0, b0, d0], [a0, d0, c0]];
        for (let t = 0; t < 2; t++) bases.push({ v: paires[t], mat: j < debutPeinture ? 2 : k % 2,
          cle: [k, i * 31 + j, t], rang: bruit(graine, k, i * 31 + j, t + 91) });
      }
    }

    // Une petite cavité hexagonale : 9 faces de raccord et 4 faces de béton.
    // Aucune surface cachée ne subsiste dans l'empreinte de la peinture manquante.
    const candidats = niveau === 2 ? [] : bases.filter(f => {
      const s = f.v.reduce((somme, v) => somme + v.s, 0) / 3;
      const joint = Math.min(s % PAS, PAS - s % PAS) < 0.085;
      return f.mat < 2 && f.v.every(v => v.h > 0.008) &&
        f.rang < (niveau === 0 ? (joint ? 0.33 : 0.18) : 0.09);
    });
    candidats.sort((a, b) => a.rang - b.rang);
    const uses = new Set(candidats.slice(0, Math.max(0, Math.floor((plafond - bases.length) / 12))));
    // Le plafond tient aussi dans chaque mètre, classé par abscisse du barycentre.
    const metres = Array(Math.ceil(route.longueur)).fill(0);
    const metre = v => Math.min(metres.length - 1, Math.floor((v[0].s + v[1].s + v[2].s) / 3));
    for (const f of bases) metres[metre(f.v)]++;
    for (const f of bases) {
      const [a, b, c] = f.v;
      if (!uses.has(f)) { ajouter(a, b, c, f.mat); continue; }
      const [k, i, t] = f.cle;
      const poids = [0, 1, 2].map(n => 0.25 + 0.3 * bruit(graine, k, i, n + 119));
      const sommePoids = poids.reduce((x, y) => x + y, 0);
      const centre = [0, 1, 2].map(n => (a.p[n] * poids[0] + b.p[n] * poids[1] + c.p[n] * poids[2]) / sommePoids);
      const centreS = (a.s * poids[0] + b.s * poids[1] + c.s * poids[2]) / sommePoids;
      const taille = Math.max(...[[a, b], [b, c], [c, a]].map(([x, y]) => Math.hypot(...x.p.map((v, n) => v - y.p[n]))));
      const retrait = 0.0032 + 0.0016 * bruit(graine, k, i, t + 101);
      const calibre = bruit(graine, k, i, t + 102);
      const diametre = calibre > 0.9 ? 0.09 + 0.05 * calibre : 0.02 + 0.05 * calibre;
      const echelle = Math.min(0.70, diametre / taille);
      const interieur = [a, b, c].map((v, n) => {
        const facteur = echelle * (0.75 + 0.25 * bruit(graine, k, i, n + 107));
        return { p: melange(centre, v.p, facteur), s: centreS + (v.s - centreS) * facteur };
      });
      const q = [];
      for (let n = 0; n < 3; n++) for (let m = 0; m < 2; m++) {
        const fente = (m ? 0.66 : 0.24) + 0.10 * bruit(graine, k, i, n * 2 + m + 113);
        const x = interieur[n], y = interieur[(n + 1) % 3];
        const p = melange(x.p, y.p, fente);
        p[1] -= retrait;
        q.push(sommet(p, 0, x.s + (y.s - x.s) * fente));
      }
      const exterieur = [a, b, c];
      const decoupe = [];
      for (let n = 0; n < 3; n++) {
        const x = exterieur[n], y = exterieur[(n + 1) % 3];
        const j = 2 * n, precedent = (j + 5) % 6;
        decoupe.push([x, y, q[j + 1], f.mat], [x, q[j + 1], q[j], f.mat], [x, q[j], q[precedent], f.mat]);
      }
      for (let n = 1; n < 5; n++) decoupe.push([q[0], q[n], q[n + 1], 3]);
      const variations = new Map([[metre(f.v), -1]]);
      for (const t of decoupe) { const m = metre(t); variations.set(m, (variations.get(m) || 0) + 1); }
      if ([...variations].some(([m, delta]) => metres[m] + delta > BUDGETS[niveau])) {
        ajouter(a, b, c, f.mat);
      } else {
        for (const [m, delta] of variations) metres[m] += delta;
        for (const t of decoupe) ajouter(...t);
      }
    }

    for (const v of sommets) {
      const n = Math.hypot(...v.n);
      v.n = n > 0 ? v.n.map(x => x / n) : [0, 1, 0];
    }
    for (const f of faces) {
      const unitaire = Math.hypot(...f.n);
      const normale = v => v.n.reduce((s, x, i) => s + x * f.n[i], 0) > 0 ?
        v.n : f.n.map(x => x / unitaire);
      pieces[f.mat].tri.push([f.a.p, f.b.p, f.c.p, normale(f.a), normale(f.b), normale(f.c)]);
    }
    return pieces.filter(p => p.tri.length);
  }

  B.poste['vibreur'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
