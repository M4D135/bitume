/* BITUME — glissière galvanisée, géométrie originale en mètres.
   points : bord de piste ordonné ; cote=1 est la droite (-tz, 0, tx).
   Ensemble haut de 0,95 m : lames de 0,28 m, jeux de 0,03 m, garde de 0,05 m.
   Le premier poteau est à 1 m, les suivants tous les 2 m. Joints tous les 4 m,
   recouvrement de 0,14 m, huit boulons PAR lame au niveau 0.
   Trois ondes au total : une crête arrondie par lisse, face à la chaussée.
   N0 : tôles de 3,2 mm fermées, poteaux en I, rondelles et têtes hexagonales.
   N1 : tôles à deux faces sans chants, I minces, écarteurs plans, sans boulons.
   N2 : face routière à trois ondes, poteaux plans, bouts repliés ; dos, I,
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
  const LAMES = [0.30, 0.29, 0.27], SUPPORTS = [0.13, 0.11, 0.09], VIS = LAMES;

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
    const { points = [], cote = 1, graine = 1, niveau = 0 } = options;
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
    // Même crête, mêmes quarts et mêmes bords à tous les niveaux ; les stations
    // supplémentaires N0 arrondissent le pli sans multiplier les ondes.
    const profil = niveau === 0 ? [[0, .068], [.035, .068], [.11, .056], [.25, .024], [.38, .004], [.5, 0],
      [.62, .004], [.75, .024], [.89, .056], [.965, .068], [1, .068]] :
      niveau === 1 ? [[0, .068], [.11, .056], [.25, .024], [.38, .004], [.5, 0],
        [.62, .004], [.75, .024], [.89, .056], [1, .068]] :
      [[0, .068], [.25, .024], [.5, 0], [.75, .024], [1, .068]];

    function defauts(s, lame) {
      return [0.0016 * Math.sin(s * .93 + phase + lame * .31) + .0005 * Math.sin(s * 2.7 + phase * 1.7),
        .0012 * Math.sin(s * 1.6 + phase + lame * .7) + .0004 * Math.sin(s * .7 + phase * 2.1)];
    }
    function surface(s, lame, fraction, profondeur, dos, module) {
      const f = route.repere(s, cote), bruit = defauts(s, lame);
      // Petites bosses locales, communes aux niveaux : aucune marche aux joints.
      // Le pli et les bords restent intacts ; la profondeur varie de moins de 2 mm.
      const bosse = (.0009 * Math.sin(s * 2.3 + phase + lame) +
        .0005 * Math.sin(s * 6.1 + phase * .7 + lame * 3)) * Math.pow(Math.sin(Math.PI * fraction), 2);
      // Les bouts retournent vers le talus, sans bord de tôle ouvert en N0.
      const retour = niveau < 2 ? .065 * Math.pow(Math.max(0, 1 - Math.min(s, longueur - s) / .45), 2) : 0;
      // La nouvelle tôle passe devant l'ancienne sur 14 cm, puis revient sans marche.
      const joint = module > 0 && niveau < 2 ? -.0038 * clamp((module * 4 + .20 - s) / .20, 0, 1) : 0;
      return add(f.p, add(mul(f.r, .025 + profondeur + dos + bruit[0] + bosse + retour + joint),
        [0, .05 + lame * .31 + fraction * .28 + bruit[1], 0]));
    }
    function normale(s, lame, j, dos, module) {
      const a = Math.max(0, j - 1), b = Math.min(profil.length - 1, j + 1), f = route.repere(s, cote);
      const du = sub(surface(s, lame, profil[b][0], profil[b][1], dos, module),
        surface(s, lame, profil[a][0], profil[a][1], dos, module));
      const sa = Math.max(0, s - .002), sb = Math.min(longueur, s + .002);
      const ds = sub(surface(sb, lame, profil[j][0], profil[j][1], dos, module),
        surface(sa, lame, profil[j][0], profil[j][1], dos, module));
      let n = unit(cross(ds, du));
      if (dot(n, f.r) > 0) n = mul(n, -1);
      return dos ? mul(n, -1) : n;
    }

    function tole(module, lame, debut, bout) {
      const p = piece('lame-' + lame + '-' + module, .25, LAMES);
      const sale = piece('patine-' + lame + '-' + module, .25, SUPPORTS);
      let ss;
      if (niveau === 0) {
        // Les deux tôles partagent les mêmes sections aux deux bords du joint :
        // pas de fissure ; les stations 1/3 m portent exactement les poteaux.
        const base = module * 4;
        const candidats = [debut, module === 0 ? .45 : base, base + 1, base + 1.5, base + 2, base + 2.5, base + 3,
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
          // La patine appartient à la peau : pas de calque superposé ni de z-fighting.
          const acier = face === arriere || profil[j + 1][0] <= .25 ? sale : p;
          quad(acier, ...v.map(x => x.p), mul(route.repere(ss[i], cote).r, face === avant ? -1 : 1), v.map(x => x.n));
        }
      }
      if (niveau === 0) {
        for (let i = 0; i < n; i++) for (const j of [0, profil.length - 1]) {
          quad(j === 0 ? sale : p, avant[i][j].p, avant[i + 1][j].p, arriere[i + 1][j].p, arriere[i][j].p,
            [0, j === 0 ? -1 : 1, 0]);
        }
        for (const i of [0, n]) for (let j = 0; j < profil.length - 1; j++) {
          quad(profil[j + 1][0] <= .25 ? sale : p, avant[i][j].p, arriere[i][j].p, arriere[i][j + 1].p, avant[i][j + 1].p,
            mul(route.repere(ss[i], cote).t, i === 0 ? -1 : 1));
        }
      }
      pieces.push(p, sale);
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
      const p = piece('poteau-' + indice, .25, SUPPORTS), f = route.repere(s, cote);
      if (niveau === 0) {
        boite(p, s, -.003, .003, 0, .91, .176, .284);
        boite(p, s, -.055, .055, 0, .91, .17, .176);
        boite(p, s, -.055, .055, 0, .91, .284, .29);
      } else if (niveau === 1) {
        const plans = [[[-.055, .17], [.055, .17]], [[0, .17], [0, .29]], [[-.055, .29], [.055, .29]]];
        for (const [a0, b0] of plans) {
          const a = local(s, a0[0], 0, a0[1]), b = local(s, b0[0], 0, b0[1]);
          const q = [a, b, add(b, [0, .91, 0]), add(a, [0, .91, 0])];
          const normal = unit(cross(sub(b, a), UP));
          quad(p, ...q, normal); quad(p, ...q, mul(normal, -1));
        }
      } else {
        quad(p, local(s, -.055, 0, .19), local(s, .055, 0, .19), local(s, .055, .91, .19), local(s, -.055, .91, .19), mul(f.r, -1));
      }
      pieces.push(p);
      if (niveau === 2) return;
      const e = piece('ecarteurs-' + indice, .25, SUPPORTS);
      for (let lame = 0; lame < 3; lame++) {
        // Contact avec le maillage réellement dessiné, aussi en N1 (cordes de 2 m).
        const module = Math.min(fin - 1, Math.floor(s / 4)), ss = sections[module];
        let i = 0;
        while (i < ss.length - 2 && ss[i + 1] < s) i++;
        const t = (s - ss[i]) / (ss[i + 1] - ss[i]);
        const contact = add(mul(surface(ss[i], lame, .5, 0, .0032, module), 1 - t),
          mul(surface(ss[i + 1], lame, .5, 0, .0032, module), t));
        const relatif = sub(contact, f.p), h = relatif[1], decalage = dot(relatif, f.t);
        const d = dot(relatif, f.r) - defauts(s, 1)[0] + .0002;
        const dos = Math.max(.176, d + .015);
        if (niveau === 0) boite(e, s, decalage - .042, decalage + .042, h - .027, h + .027, d, dos);
        else quad(e, local(s, decalage - .042, h, d), local(s, decalage + .042, h, d),
          local(s, decalage + .042, h, dos), local(s, decalage - .042, h, dos), UP);
      }
      pieces.push(e);
      if (niveau === 0) {
        const vis = piece('fixations-' + indice, 1.125, VIS);
        for (let lame = 0; lame < 3; lame++) boulon(vis, s, lame, .5, Math.min(fin - 1, Math.floor(s / 4)));
        pieces.push(vis);
      }
    }

    function boulon(p, s, lame, h, module) {
      // Asseoir la rondelle sur le triangle réellement dessiné, pas sur la
      // spline ni sur une normale lissée : sinon les vis flottent en courbe.
      const ss = sections[module];
      let col = 0, rang = 0;
      while (col < ss.length - 2 && ss[col + 1] < s) col++;
      while (profil[rang + 1][0] < h) rang++;
      const fs = (s - ss[col]) / (ss[col + 1] - ss[col]);
      const fh = (h - profil[rang][0]) / (profil[rang + 1][0] - profil[rang][0]);
      const sommet = (i, j) => surface(ss[i], lame, profil[j][0], profil[j][1], 0, module);
      const a = sommet(col, rang), b = sommet(col + 1, rang);
      const c = sommet(col + 1, rang + 1), d = sommet(col, rang + 1);
      const contact = fh <= fs ?
        add(mul(a, 1 - fs), add(mul(b, fs - fh), mul(c, fh))) :
        add(mul(a, 1 - fh), add(mul(c, fs), mul(d, fh - fs)));
      const f = route.repere(s, cote);
      let axe = unit(fh <= fs ? cross(sub(b, a), sub(c, a)) : cross(sub(c, a), sub(d, a)));
      if (dot(axe, f.r) > 0) axe = mul(axe, -1);
      const centre = add(contact, mul(axe, .00025));
      const u = unit(sub(f.t, mul(axe, dot(f.t, axe)))), v = unit(cross(axe, u));
      const base = [], haut = [], rondelle = [];
      for (let k = 0; k < 6; k++) {
        const angle = k * Math.PI / 3, radial = add(mul(u, Math.cos(angle)), mul(v, Math.sin(angle)));
        base.push(add(centre, mul(radial, .0105)));
        haut.push(add(add(centre, mul(axe, .0055)), mul(radial, .0093)));
        rondelle.push(add(centre, mul(radial, .0145)));
      }
      const tete = add(centre, mul(axe, .0055));
      for (let k = 0; k < 6; k++) {
        const j = (k + 1) % 6;
        quad(p, rondelle[k], rondelle[j], base[j], base[k], axe);
        quad(p, base[k], base[j], haut[j], haut[k], sub(add(base[k], base[j]), mul(centre, 2)));
        triangle(p, haut[k], haut[j], tete, axe);
      }
      // Le dessous, plaqué contre la lame, ne coûte aucun triangle invisible.
    }

    function boulons(module, lame) {
      const p = piece('boulons-' + lame + '-' + module, 1.125, VIS);
      for (const col of [-.105, -.035]) for (const h of [.17, .33, .67, .83])
        boulon(p, module * 4 + col, lame, h, module);
      pieces.push(p);
    }

    // Petits retours de tôle des deux bouts, conservés jusque dans la silhouette N2.
    function terminaisons() {
      const p = piece('terminaisons', .25, LAMES);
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
