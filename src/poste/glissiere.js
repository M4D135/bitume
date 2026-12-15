/* BITUME — glissière galvanisée, géométrie originale en mètres.
   points : bord de piste ordonné ; cote=1 est la droite (-tz, 0, tx).
   Ensemble haut de 0,95 m : lames de 0,28 m, jeux de 0,03 m, garde de 0,05 m.
   Le premier poteau est à 1 m, les suivants tous les 2 m. Joints tous les 4 m,
   recouvrement de 0,14 m, huit boulons PAR lame au niveau 0.
   N0 : tôles de 3,2 mm fermées, C fermés, trois écarteurs et boulons en relief.
   N1 : tôles à deux faces sans chants, C minces, écarteurs plans, sans boulons.
   N2 : face routière à double onde, poteaux plans, bouts repliés ; dos, C,
   écarteurs et boulons omis. Les deux bouts sont compris dans les budgets.
   Une même courbe cubique et un même champ de défauts servent aux trois niveaux. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const d = Math.hypot(...a); return d > 1e-14 ? mul(a, 1 / d) : [0, 1, 0]; };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const UP = [0, 1, 0];
  const GALVANISE = B.catalogueFerro?.decor.galvanise.mat ?? .25;
  const LAMES = [0.30, 0.31, 0.31], SUPPORTS = [0.19, 0.19, 0.185], VIS = [0.36, 0.35, 0.34];

  function graine32(graine) {
    let h = 2166136261;
    const texte = String(graine);
    for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  function piece(nom, mat, couleur) {
    return { nom: 'poste-glissiere-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'glissiere' };
  }

  // Sens direct contrôlé dans le repère monde, y compris au miroir.
  function triangle(p, a, b, c, dehors, normales) {
    let n = cross(sub(b, a), sub(c, a));
    if (Math.hypot(...n) < 1e-13) return;
    let ns = normales;
    if (dot(n, dehors) < 0) {
      const tmp = b; b = c; c = tmp;
      if (ns) ns = [ns[0], ns[2], ns[1]];
      n = mul(n, -1);
    }
    const f = unit(n);
    p.tri.push([a, b, c, ...(ns || [f, f, f])]);
  }

  function quad(p, a, b, c, d, dehors, normales) {
    triangle(p, a, b, c, dehors, normales && [normales[0], normales[1], normales[2]]);
    triangle(p, a, c, d, dehors, normales && [normales[0], normales[2], normales[3]]);
  }

  // Hermite C1, paramétrée ensuite par une table d'abscisses curvilignes.
  // Les hauteurs des points sont conservées ; les poteaux restent verticaux.
  function chemin(points) {
    const ds = [0], m = [];
    for (let i = 1; i < points.length; i++) ds.push(ds[i - 1] + Math.hypot(...sub(points[i], points[i - 1])));
    const dernier = points.length - 1;
    for (let i = 0; i <= dernier; i++) {
      const a = Math.max(0, i - 1), b = Math.min(dernier, i + 1);
      m.push(mul(sub(points[b], points[a]), 1 / (ds[b] - ds[a])));
    }
    function evaluer(i, t) {
      const t2 = t * t, t3 = t2 * t, l = ds[i + 1] - ds[i];
      return points[i].map((v, k) => (2 * t3 - 3 * t2 + 1) * v +
        (t3 - 2 * t2 + t) * l * m[i][k] + (-2 * t3 + 3 * t2) * points[i + 1][k] +
        (t3 - t2) * l * m[i + 1][k]);
    }
    const table = [{ s: 0, u: 0 }];
    let precedent = points[0], longueur = 0;
    for (let i = 0; i < dernier; i++) for (let j = 1; j <= 16; j++) {
      const p = evaluer(i, j / 16);
      longueur += Math.hypot(...sub(p, precedent));
      table.push({ s: longueur, u: i + j / 16 }); precedent = p;
    }
    function position(s) {
      s = clamp(s, 0, longueur);
      let a = 0, b = table.length - 1;
      while (b - a > 1) { const mi = (a + b) >> 1; if (table[mi].s <= s) a = mi; else b = mi; }
      const t = (s - table[a].s) / (table[b].s - table[a].s);
      const u = table[a].u + (table[b].u - table[a].u) * t;
      const i = Math.min(dernier - 1, Math.floor(u));
      return evaluer(i, u - i);
    }
    return { longueur, position, repere(s, cote) {
      const a = position(s - 0.001), b = position(s + 0.001);
      const t = unit([b[0] - a[0], 0, b[2] - a[2]]);
      return { p: position(s), t, r: [-t[2] * cote, 0, t[0] * cote] };
    } };
  }

  function creer(options = {}) {
    if (!options || typeof options !== 'object') throw new TypeError('glissiere : options attendues');
    const { points = [], cote = 1, graine = 1, niveau = 0, bouts = true } = options;
    if (cote !== 1 && cote !== -1) throw new RangeError('glissiere : cote doit valoir 1 ou -1');
    if (!Number.isInteger(niveau) || niveau < 0 || niveau > 2) throw new RangeError('glissiere : niveau 0, 1 ou 2');
    if (!(typeof graine === 'string' || (typeof graine === 'number' && Number.isFinite(graine))))
      throw new TypeError('glissiere : graine finie ou texte');
    if (!Array.isArray(points)) throw new TypeError('glissiere : points attendus');
    const pts = [];
    for (const p of points) {
      if (!Array.isArray(p) || p.length !== 3 || !p.every(Number.isFinite))
        throw new TypeError('glissiere : point [x,y,z] fini attendu');
      const avant = pts[pts.length - 1];
      if (!avant || Math.hypot(...sub(p, avant)) > 1e-8) {
        if (avant && Math.hypot(p[0] - avant[0], p[2] - avant[2]) < 1e-8)
          throw new RangeError('glissiere : segment vertical sans direction de piste');
        pts.push(p.slice());
      }
    }
    if (pts.length < 2) return [];
    const route = chemin(pts), longueur = route.longueur;
    const phase = graine32(graine) / 4294967296 * Math.PI * 2;
    const pieces = [], sections = [], fin = Math.ceil((longueur - 1e-8) / 4);
    const profil = niveau === 0 ? [[0, .068], [.13, .008], [.28, 0], [.5, .064], [.72, 0], [.87, .008], [1, .068]] :
      [[0, .068], [.25, 0], [.5, .064], [.75, 0], [1, .068]];

    function defauts(s, lame) {
      return [0.0016 * Math.sin(s * .93 + phase + lame * .31) + .0005 * Math.sin(s * 2.7 + phase * 1.7),
        .0012 * Math.sin(s * 1.6 + phase + lame * .7) + .0004 * Math.sin(s * .7 + phase * 2.1)];
    }
    function surface(s, lame, fraction, profondeur, dos, module) {
      const f = route.repere(s, cote), bruit = defauts(s, lame);
      // Les bouts retournent vers le talus, sans bord de tôle ouvert en N0.
      const retour = bouts && niveau < 2 ? .065 * Math.pow(Math.max(0, 1 - Math.min(s, longueur - s) / .45), 2) : 0;
      // La nouvelle tôle passe devant l'ancienne sur 14 cm, puis revient sans marche.
      const joint = module > 0 && niveau < 2 ? -.0038 * clamp((module * 4 + .20 - s) / .20, 0, 1) : 0;
      return add(f.p, add(mul(f.r, .025 + profondeur + dos + bruit[0] + retour + joint),
        [0, .05 + lame * .31 + fraction * .28 + bruit[1], 0]));
    }
    function normale(s, lame, j, dos, module) {
      const a = Math.max(0, j - 1), b = Math.min(profil.length - 1, j + 1), f = route.repere(s, cote);
      const du = add(mul(f.r, profil[b][1] - profil[a][1]), [0, .28 * (profil[b][0] - profil[a][0]), 0]);
      const sa = Math.max(0, s - .002), sb = Math.min(longueur, s + .002);
      const ds = sub(surface(sb, lame, profil[j][0], profil[j][1], dos, module),
        surface(sa, lame, profil[j][0], profil[j][1], dos, module));
      let n = unit(cross(ds, du));
      if (dot(n, f.r) > 0) n = mul(n, -1);
      return dos ? mul(n, -1) : n;
    }

    function tole(module, lame, debut, bout) {
      const p = piece('lame-' + lame + '-' + module, GALVANISE, LAMES);
      let ss;
      if (niveau === 0) {
        // Les deux tôles partagent les mêmes sections aux deux bords du joint :
        // pas de fissure ; les stations 1/3 m portent exactement les poteaux.
        const base = module * 4;
        const candidats = [debut, module === 0 ? .45 : base, base + 1, base + 2, base + 3,
          bout === longueur ? bout - .45 : bout - .14, bout];
        ss = [...new Set(candidats.filter(s => s >= debut && s <= bout))].sort((a, b) => a - b);
      } else {
        const n = niveau === 1 ? 2 : 1;
        ss = Array.from({ length: n + 1 }, (_, i) => debut + (bout - debut) * i / n);
      }
      const n = ss.length - 1;
      sections[module] = ss;
      const grille = dos => ss.map(s => profil.map(([h, d], j) => ({
        p: surface(s, lame, h, d, dos, module), n: normale(s, lame, j, dos, module)
      })));
      const avant = grille(0), arriere = niveau < 2 ? grille(.0032) : null;
      for (const face of arriere ? [avant, arriere] : [avant]) {
        for (let i = 0; i < n; i++) for (let j = 0; j < profil.length - 1; j++) {
          const v = [face[i][j], face[i + 1][j], face[i + 1][j + 1], face[i][j + 1]];
          quad(p, ...v.map(x => x.p), mul(route.repere(ss[i], cote).r, face === avant ? -1 : 1), v.map(x => x.n));
        }
      }
      if (niveau === 0) {
        for (let i = 0; i < n; i++) for (const j of [0, profil.length - 1]) {
          quad(p, avant[i][j].p, avant[i + 1][j].p, arriere[i + 1][j].p, arriere[i][j].p,
            [0, j === 0 ? -1 : 1, 0]);
        }
        for (const i of [0, n]) for (let j = 0; j < profil.length - 1; j++) {
          quad(p, avant[i][j].p, arriere[i][j].p, arriere[i][j + 1].p, avant[i][j + 1].p,
            mul(route.repere(ss[i], cote).t, i === 0 ? -1 : 1));
        }
      }
      pieces.push(p);
    }

    function local(s, t, h, d) {
      const f = route.repere(s, cote), bruit = defauts(s, 1);
      return add(f.p, add(mul(f.t, t), add(mul(f.r, d + bruit[0]), [0, h, 0])));
    }
    function boite(p, s, t0, t1, h0, h1, d0, d1) {
      const v = [];
      for (const h of [h0, h1]) for (const d of [d0, d1]) for (const t of [t0, t1]) v.push(local(s, t, h, d));
      const centre = local(s, (t0 + t1) / 2, (h0 + h1) / 2, (d0 + d1) / 2);
      for (const ids of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) {
        const q = ids.map(i => v[i]); quad(p, ...q, sub(mul(q.reduce(add, [0, 0, 0]), .25), centre));
      }
    }
    function poteau(s, indice) {
      const p = piece('poteau-' + indice, GALVANISE, SUPPORTS), f = route.repere(s, cote);
      if (niveau === 0) {
        boite(p, s, -.055, -.049, 0, .91, .17, .29);
        boite(p, s, -.049, .055, 0, .91, .17, .176);
        boite(p, s, -.049, .055, 0, .91, .284, .29);
      } else if (niveau === 1) {
        const c = [[.055, .17], [-.055, .17], [-.055, .29], [.055, .29]];
        for (let i = 0; i < 3; i++) {
          const a = local(s, c[i][0], 0, c[i][1]), b = local(s, c[i + 1][0], 0, c[i + 1][1]);
          const q = [a, b, add(b, [0, .91, 0]), add(a, [0, .91, 0])];
          const normal = unit(cross(sub(b, a), UP));
          quad(p, ...q, normal); quad(p, ...q, mul(normal, -1));
        }
      } else {
        quad(p, local(s, -.055, 0, .19), local(s, .055, 0, .19), local(s, .055, .91, .19), local(s, -.055, .91, .19), mul(f.r, -1));
      }
      pieces.push(p);
      if (niveau === 2) return;
      const e = piece('ecarteurs-' + indice, GALVANISE, SUPPORTS);
      for (let lame = 0; lame < 3; lame++) {
        // Contact avec le maillage réellement dessiné, aussi en N1 (cordes de 2 m).
        const module = Math.min(fin - 1, Math.floor(s / 4)), ss = sections[module];
        let i = 0;
        while (i < ss.length - 2 && ss[i + 1] < s) i++;
        const t = (s - ss[i]) / (ss[i + 1] - ss[i]);
        const contact = add(mul(surface(ss[i], lame, .5, .064, .0032, module), 1 - t),
          mul(surface(ss[i + 1], lame, .5, .064, .0032, module), t));
        const relatif = sub(contact, f.p), h = relatif[1], decalage = dot(relatif, f.t);
        const d = dot(relatif, f.r) - defauts(s, 1)[0] + .0002;
        const dos = Math.max(.176, d + .015);
        if (niveau === 0) boite(e, s, decalage - .042, decalage + .042, h - .027, h + .027, d, dos);
        else quad(e, local(s, decalage - .042, h, d), local(s, decalage + .042, h, d),
          local(s, decalage + .042, h, dos), local(s, decalage - .042, h, dos), UP);
      }
      pieces.push(e);
    }

    function boulons(module, lame) {
      const p = piece('boulons-' + lame + '-' + module, 1.125, VIS);
      for (const col of [-.105, -.035]) for (const h of [.14, .36, .64, .86]) {
        const s = module * 4 + col;
        let i = 0;
        while (profil[i + 1][0] < h) i++;
        const t = (h - profil[i][0]) / (profil[i + 1][0] - profil[i][0]);
        const d = profil[i][1] * (1 - t) + profil[i + 1][1] * t;
        const axe = unit(add(mul(normale(s, lame, i, 0, module), 1 - t), mul(normale(s, lame, i + 1, 0, module), t)));
        const centre = add(surface(s, lame, h, d, 0, module), mul(axe, .0005));
        const f = route.repere(s, cote), u = unit(sub(f.t, mul(axe, dot(f.t, axe)))), v = unit(cross(axe, u));
        const anneau = [], ns = [];
        for (let k = 0; k < 6; k++) {
          const a = k * Math.PI / 3, radial = add(mul(u, Math.cos(a)), mul(v, Math.sin(a)));
          anneau.push(add(centre, mul(radial, .011))); ns.push(unit(add(axe, mul(radial, .55))));
        }
        const tete = add(centre, mul(axe, .0055));
        for (let k = 0; k < 6; k++) triangle(p, anneau[k], anneau[(k + 1) % 6], tete, axe, [ns[k], ns[(k + 1) % 6], axe]);
        // Le dessous, plaqué contre la lame, ne coûte aucun triangle invisible.
      }
      pieces.push(p);
    }

    // Petits retours de tôle des deux bouts, conservés jusque dans la silhouette N2.
    function terminaisons() {
      const p = piece('terminaisons', GALVANISE, LAMES);
      for (const s of [0, longueur]) for (let lame = 0; lame < 3; lame++) {
        const f = route.repere(s, cote), a = surface(s, lame, 0, 0, 0, 0), b = surface(s, lame, 1, 0, 0, 0);
        const q = [a, b, add(b, mul(f.r, niveau === 1 ? .0712 : .068)), add(a, mul(f.r, niveau === 1 ? .0712 : .068))];
        const n = mul(f.t, s === 0 ? -1 : 1);
        quad(p, ...q, n);
        if (niveau === 1) quad(p, ...q, mul(n, -1));
      }
      pieces.push(p);
    }

    for (let module = 0; module < fin; module++) {
      const debut = Math.max(0, module * 4 - (niveau < 2 ? .14 : 0)), bout = Math.min(longueur, (module + 1) * 4);
      for (let lame = 0; lame < 3; lame++) {
        tole(module, lame, debut, bout);
        if (module > 0 && niveau === 0) boulons(module, lame);
      }
    }
    for (let s = Math.min(1, longueur / 2), i = 0; s < longueur - 1e-8; s += 2, i++) poteau(s, i);
    if (niveau > 0) terminaisons();
    return pieces;
  }

  B.poste['glissiere'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
