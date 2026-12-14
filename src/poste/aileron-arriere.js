/* Aileron arrière autonome. Repère voiture : x avant, y haut, z droite, mètres.
   creer({ niveau: 0 | 1 }) ; aucun enregistrement auprès du moteur au chargement.
   Référence regardée : docs/design/ferroview-20261213/references/01-accueil.png.
   Plans clairs, lèvre rouge, dérives hautes et deux mâts rapprochés. Envergure
   reconstruite ~1,35 m ; les parties masquées restent une interprétation, pas
   un relevé métrique. Essieu arrière x = -1,35 ; fixations à partir de y = 0,283.
   Les couleurs sont linéaires ; le grain appartient aux matières FERRO. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI;
  const ROUGE = [0.48, 0.012, 0.009];
  const IVOIRE = [0.72, 0.72, 0.68];
  const ALU = [0.52, 0.55, 0.59];
  const CARBONE = [0.018, 0.022, 0.026];
  const ACIER = [0.34, 0.37, 0.40];

  const sub = (a, b) => a.map((v, k) => v - b[k]);
  const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const d = Math.hypot(...a); return a.map(v => v / d); };
  const orient2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

  function face(tri, a, b, c, na, nb = na, nc = na) {
    const n = cross(sub(b, a), sub(c, a));
    if (dot(n, na.map((v, k) => v + nb[k] + nc[k])) < 0) {
      [b, c] = [c, b]; [nb, nc] = [nc, nb];
    }
    tri.push([a.slice(), b.slice(), c.slice(), na.slice(), nb.slice(), nc.slice()]);
  }
  function quad(tri, a, b, c, d, na, nb = na, nc = na, nd = na) {
    face(tri, a, b, c, na, nb, nc); face(tri, a, c, d, na, nc, nd);
  }

  // Découpage par oreilles : les profils cambrés ne sont pas tous convexes.
  function boucher(p) {
    const ids = p.map((_, i) => i), f = [];
    while (ids.length > 3) {
      let coupe = false;
      for (let j = 0; j < ids.length; j++) {
        const a = ids[(j + ids.length - 1) % ids.length], b = ids[j], c = ids[(j + 1) % ids.length];
        if (orient2(p[a], p[b], p[c]) <= 1e-14) continue;
        const occupe = ids.some(i => i !== a && i !== b && i !== c &&
          orient2(p[a], p[b], p[i]) >= -1e-14 && orient2(p[b], p[c], p[i]) >= -1e-14 && orient2(p[c], p[a], p[i]) >= -1e-14);
        if (occupe) continue;
        f.push([a, b, c]); ids.splice(j, 1); coupe = true; break;
      }
      if (!coupe) throw new Error('Contour de l’aileron non triangulable');
    }
    f.push(ids.slice()); return f;
  }

  function contour(points, rayon, pas) {
    const p = [];
    for (let i = 0; i < points.length; i++) {
      const b = points[i], a = points[(i + points.length - 1) % points.length], c = points[(i + 1) % points.length];
      const da = Math.hypot(a[0] - b[0], a[1] - b[1]), dc = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const r = Math.min(rayon, da * 0.3, dc * 0.3);
      const debut = b.map((v, k) => v + (a[k] - v) * r / da), fin = b.map((v, k) => v + (c[k] - v) * r / dc);
      for (let j = 0; j <= pas; j++) {
        const t = j / pas, u = 1 - t;
        p.push(b.map((v, k) => u * u * debut[k] + 2 * t * u * v + t * t * fin[k]));
      }
    }
    return p;
  }

  function normales(p) {
    const edges = p.map((a, i) => {
      const b = p[(i + 1) % p.length]; return unit([b[1] - a[1], a[0] - b[0], 0]);
    });
    const vertices = p.map((_, i) => unit(edges[i].map((v, k) => v + edges[(i + p.length - 1) % p.length][k])));
    return { edges, vertices };
  }

  // Extrusion fermée avec vrais biseaux. Normales séparées aux bouchons et aux
  // arêtes du bord de fuite ; continuité sur les surfaces et arrondis.
  function extruder(p, z0, z1, opt = {}) {
    const tri = [], n = normales(p), rings = [], r = opt.biseau || 0;
    const ring = (z, retrait, cote, bout) => ({
      p: p.map((v, i) => [v[0] - retrait * n.vertices[i][0], v[1] - retrait * n.vertices[i][1], z]),
      n: n.vertices.map(v => [v[0] * cote, v[1] * cote, bout])
    });
    if (r > 0) {
      const pas = opt.pas || 2;
      for (let j = 0; j <= pas; j++) {
        const a = j * PI / (2 * pas);
        rings.push(ring(z0 + r * (1 - Math.cos(a)), r * (1 - Math.sin(a)), Math.sin(a), -Math.cos(a)));
      }
      for (let j = pas; j >= 0; j--) {
        const a = j * PI / (2 * pas);
        rings.push(ring(z1 - r * (1 - Math.cos(a)), r * (1 - Math.sin(a)), Math.sin(a), Math.cos(a)));
      }
    } else {
      rings.push(ring(z0, 0, 1, 0), ring(z1, 0, 1, 0));
    }
    for (let j = 0; j < rings.length - 1; j++) {
      const a = rings[j], b = rings[j + 1];
      for (let i = 0; i < p.length; i++) {
        const k = (i + 1) % p.length;
        const vn = (rr, id) => opt.facettes || (opt.dures && opt.dures.has(id)) ?
          unit([n.edges[i][0] * Math.hypot(rr.n[id][0], rr.n[id][1]), n.edges[i][1] * Math.hypot(rr.n[id][0], rr.n[id][1]), rr.n[id][2]]) : rr.n[id];
        quad(tri, a.p[i], a.p[k], b.p[k], b.p[i], vn(a, i), vn(a, k), vn(b, k), vn(b, i));
      }
    }
    for (const [rr, s] of [[rings[0], -1], [rings[rings.length - 1], 1]]) {
      for (const f of boucher(rr.p)) face(tri, ...f.map(i => rr.p[i]), [0, 0, s]);
    }
    return tri;
  }

  function profilAile(x, y, corde, hausse, epaisseur, cambrure, pas) {
    const p = [[x, y]];
    const point = (i, cote) => {
      const t = (1 - Math.cos(PI * i / pas)) / 2;
      const h = epaisseur * 0.5 * (2.6 * Math.sqrt(t) * (1 - t) + 0.045 * t);
      return [x - corde * t, y + hausse * t - cambrure * Math.sin(PI * t) + cote * h];
    };
    for (let i = 1; i <= pas; i++) p.push(point(i, 1));
    for (let i = pas; i >= 1; i--) p.push(point(i, -1));
    return p;
  }

  function aile(x, y, corde, hausse, epaisseur, cambrure, pas, portee) {
    return extruder(profilAile(x, y, corde, hausse, epaisseur, cambrure, pas), -portee, portee, { dures: new Set([pas, pas + 1]) });
  }

  function ellipse(x, y, rx, ry, pas) {
    return Array.from({ length: pas }, (_, i) => [x + rx * Math.cos(2 * PI * i / pas), y + ry * Math.sin(2 * PI * i / pas)]);
  }

  function placer(tri, origine, axe) {
    const u = [1, 0, 0], v = axe[1] ? [0, 0, -axe[1]] : [0, axe[2], 0];
    return tri.map(t => t.map((p, i) => p.map((_, k) => p[0] * u[k] + p[1] * v[k] + p[2] * axe[k] + (i < 3 ? origine[k] : 0))));
  }

  function rondelle(pas) {
    const tri = [], ri = 0.0040, re = 0.0090, h = 0.0015;
    const p = (a, r, z) => [r * Math.cos(a), r * Math.sin(a), z];
    for (let i = 0; i < pas; i++) {
      const a = 2 * PI * i / pas, b = 2 * PI * (i + 1) / pas;
      const na = [Math.cos(a), Math.sin(a), 0], nb = [Math.cos(b), Math.sin(b), 0];
      quad(tri, p(a, re, 0), p(b, re, 0), p(b, re, h), p(a, re, h), na, nb, nb, na);
      quad(tri, p(a, ri, 0), p(b, ri, 0), p(b, ri, h), p(a, ri, h), na.map(v => -v), nb.map(v => -v), nb.map(v => -v), na.map(v => -v));
      for (const [z, s] of [[0, -1], [h, 1]]) quad(tri, p(a, ri, z), p(b, ri, z), p(b, re, z), p(a, re, z), [0, 0, s]);
    }
    return tri;
  }

  B.poste['aileron-arriere'] = {
    creer(options) {
      const niveau = options == null || options.niveau === undefined ? 0 : options.niveau;
      if (niveau !== 0 && niveau !== 1) throw new RangeError('niveau doit valoir 0 ou 1');
      const simple = niveau === 1, pieces = [];
      const piece = (nom, tri, mat, couleur) => {
        pieces.push({ nom: 'poste-aileron-arriere-' + nom, tri, mat, couleur: couleur.slice(), groupe: 'aileron-arriere' });
      };
      const arrondi = simple ? 2 : 7;
      const biseau = r => simple ? {} : { biseau: r, pas: 3 };

      piece('plan-principal', aile(-1.680, 0.905, 0.328, 0.065, 0.056, 0.014, simple ? 10 : 42, 0.659), 17, IVOIRE);
      const pasVolet = simple ? 8 : 36;
      const profilVolet = profilAile(-1.966, 0.984, 0.239, 0.123, 0.035, 0.008, pasVolet);
      const aretesVolet = { dures: new Set([pasVolet, pasVolet + 1]) };
      // Fine jonction centrale visible sur la référence : trois volumes jointifs,
      // aucune surcouche coplanaire. Elle disparaît seulement au niveau simplifié.
      const volet = simple ? extruder(profilVolet, -0.659, 0.659, aretesVolet) :
        extruder(profilVolet, -0.659, -0.002, aretesVolet).concat(extruder(profilVolet, 0.002, 0.659, aretesVolet));
      piece('volet', volet, 17, IVOIRE);
      if (!simple) piece('jonction-volet', extruder(profilVolet, -0.002, 0.002, aretesVolet), 1.125, ALU);
      piece('bord-attaque', extruder(ellipse(-1.683, 0.903, 0.015, 0.012, simple ? 10 : 36), -0.659, 0.659), 16, ROUGE);

      // Retour de tôle relevé, continu sur la largeur du volet (Gurney).
      const levre = contour([[-2.2025, 1.104], [-2.2025, 1.1175], [-2.206, 1.1175], [-2.206, 1.104]], 0.0008, simple ? 1 : 3);
      piece('bord-fuite', extruder(levre, -0.659, 0.659), 1.125, ALU);

      const derive = contour([[-1.642, 0.662], [-1.648, 1.106], [-2.218, 1.134], [-2.238, 0.674]], 0.032, arrondi);
      for (const signe of [-1, 1]) {
        const cote = signe < 0 ? 'gauche' : 'droite';
        const z = signe * 0.665;
        piece('derive-' + cote, extruder(derive, z - 0.007, z + 0.007, biseau(0.002)), 16, ROUGE);
      }

      const mat = contour([[-1.550, 0.300], [-1.830, 0.907], [-1.904, 0.924], [-1.637, 0.300]], 0.012, simple ? 2 : 4);
      const platines = [], selles = [], attaches = [];
      for (const signe of [-1, 1]) {
        const z = signe * 0.067;
        piece('mat-' + (signe < 0 ? 'gauche' : 'droit'), extruder(mat, z - 0.012, z + 0.012, biseau(0.0025)), 7.125, CARBONE);
        platines.push(...extruder([[-1.470, 0.283], [-1.470, 0.302], [-1.710, 0.302], [-1.710, 0.283]], z - 0.042, z + 0.042, simple ? { facettes: true } : { biseau: 0.0018, facettes: true }));
        selles.push(...extruder([[-1.772, 0.880], [-1.772, 0.900], [-1.944, 0.933], [-1.944, 0.912]], z - 0.024, z + 0.024, { facettes: true }));
        const patte = [[-1.966, 0.957], [-1.961, 1.006], [-2.181, 1.109], [-2.192, 1.062]];
        attaches.push(...extruder(patte, signe < 0 ? -0.658 : 0.642, signe < 0 ? -0.642 : 0.658, { facettes: true }));
      }
      piece('platines', platines, 1.125, ALU);
      piece('selles', selles, 1.125, ALU);
      piece('attaches-volet', attaches, 17, ROUGE);

      const tetes = [], rondelles = [], empreintes = [];
      const tete = extruder(ellipse(0, 0, 0.0062, 0.0062, 6), simple ? 0 : 0.0014, 0.0058, simple ? { facettes: true } : { biseau: 0.0007, facettes: true });
      const rond = simple ? [] : rondelle(12);
      const creux = simple ? [] : extruder(ellipse(0, 0, 0.0025, 0.0025, 6), 0.00580, 0.00588, { facettes: true });
      const boulon = (p, axe) => {
        tetes.push(...placer(tete, p, axe));
        if (!simple) { rondelles.push(...placer(rond, p, axe)); empreintes.push(...placer(creux, p, axe)); }
      };
      for (const signe of [-1, 1]) {
        const fixations = simple ? [[-1.78, 0.935], [-2.115, 1.055]] : [[-1.74, 0.922], [-1.90, 0.945], [-2.04, 1.020], [-2.15, 1.075]];
        for (const [x, y] of fixations) boulon([x, y, signe * 0.672], [0, 0, signe]);
        for (const [x, y] of [[-1.600, 0.354], [-1.852, 0.882]]) boulon([x, y, signe * 0.079], [0, 0, signe]);
        for (const x of [-1.50, -1.68]) boulon([x, 0.302, signe * 0.067], [0, 1, 0]);
      }
      piece('boulons', tetes, 1.25, ACIER);
      if (!simple) {
        piece('rondelles', rondelles, 1.125, ALU);
        piece('empreintes-boulons', empreintes, 7, CARBONE);
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
