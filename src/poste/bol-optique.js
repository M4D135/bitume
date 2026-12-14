(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Déflecteur enveloppant de monoplace : x avant, y haut, z droite.
  // 800 mm de large, 600 mm d'emprise longitudinale, flèche haute 240 mm.
  // La palette autorisée ne propose pas de transmission optique : la laque
  // fumée représente le polycarbonate, l'alu poli représente l'inox.
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => a.map(v => v / Math.hypot(...a));
  const larg = .4055, haut = .24, recul = .392, arc = .262, bout = .62, cadre = .015;

  // Surface à double courbure : proue convexe, lèvre haute arrondie,
  // flancs abaissés vers les épaules. Pas de facettes ni de bosses simulant
  // des reflets : les reflets sont produits par la matière et les normales.
  function surface(u, v, dx) {
    return [.3 - recul * v - arc * u * u + dx,
      haut * (v + .38 * v * (1 - v)) * (1 - bout * u ** 4), larg * u * (1 - .05 * v)];
  }
  // Coins thermoformés, tangentes adoucies à la jonction des bords.
  function arrondi(u, v) {
    const w = 2 * v - 1;
    return [u * Math.sqrt(1 - .18 * w ** 8), .5 + .5 * w * Math.sqrt(1 - .18 * u ** 8)];
  }
  function surBord(u, v) { return surface(...arrondi(u, v), 0); }
  function derivees(u, v) {
    return [[-2 * arc * u, -4 * haut * (v + .38 * v * (1 - v)) * bout * u ** 3, larg * (1 - .05 * v)],
      [-recul, haut * (1.38 - .76 * v) * (1 - bout * u ** 4), -.05 * larg * u]];
  }
  // L'offset est construit dans le plan tangent, à angle droit avec le
  // contour réel (et pas simplement en UV). Aux coins on bissecte les
  // tangentes ; le retrait reste constant au lieu de grossir en onglet.
  function retraitBord(u, v) {
    const tangentes = [], e = .00001;
    if (v === 0 || v === 1) {
      const a = unit(sub(surBord(u + e, v), surBord(u - e, v)));
      tangentes.push(a.map(x => v === 0 ? x : -x));
    }
    if (u === -1 || u === 1) {
      const a = unit(sub(surBord(u, v + e), surBord(u, v - e)));
      tangentes.push(a.map(x => u === 1 ? x : -x));
    }
    const t = unit(tangentes.reduce((a, b) => a.map((x, i) => x + b[i]), [0, 0, 0]));
    const [du, dv] = derivees(...arrondi(u, v));
    const interieur = unit(cross(t, unit(cross(dv, du)))).map(x => x * cadre);
    const a = dot(du, du), b = dot(du, dv), c = dot(dv, dv), d = a * c - b * b;
    const r = dot(interieur, du), s = dot(interieur, dv);
    return [(c * r - b * s) / d, (a * s - b * r) / d];
  }
  // Prolongement transfinite des déplacements des bords vers l'intérieur :
  // même contour exact pour la monture et le vitrage, pas de couture.
  function retrait(u, v) {
    if (Math.abs(u) === 1 || v === 0 || v === 1) return retraitBord(u, v);
    const t = (u + 1) / 2;
    const g = retraitBord(-1, v), d = retraitBord(1, v);
    const b = retraitBord(u, 0), h = retraitBord(u, 1);
    const bg = retraitBord(-1, 0), bd = retraitBord(1, 0);
    const hg = retraitBord(-1, 1), hd = retraitBord(1, 1);
    return g.map((x, i) => (1 - t) * x + t * d[i] + (1 - v) * b[i] + v * h[i]
      - (1 - v) * ((1 - t) * bg[i] + t * bd[i]) - v * ((1 - t) * hg[i] + t * hd[i]));
  }
  function point(u, v, s, dx) {
    const [a, b] = arrondi(u, v);
    if (s === 0) return surface(a, b, dx);
    const [du, dv] = retrait(u, v);
    return surface(a + s * du, b + s * dv, dx);
  }

  // Normales pondérées par angle, séparées aux arêtes de la tranche du
  // vitrage. Les faces sont orientées par construction, pas par barycentre
  // (qui serait incorrect pour une coque concave ou un anneau ouvert).
  function maillage(piece, p, faces) {
    const normales = new Map(), donnees = [];
    for (const [a, b, c, groupe] of faces) {
      const ids = [a, b, c], n = unit(cross(sub(p[b], p[a]), sub(p[c], p[a])));
      donnees.push([ids, groupe, n]);
      for (let j = 0; j < 3; j++) {
        const i = ids[j], cle = groupe + ':' + i;
        const u = sub(p[ids[(j + 1) % 3]], p[i]), v = sub(p[ids[(j + 2) % 3]], p[i]);
        const poids = Math.atan2(Math.hypot(...cross(u, v)), dot(u, v));
        const somme = normales.get(cle) || [0, 0, 0];
        for (let k = 0; k < 3; k++) somme[k] += n[k] * poids;
        normales.set(cle, somme);
      }
    }
    for (const [cle, n] of normales) normales.set(cle, unit(n));
    for (const [ids, groupe, n] of donnees) {
      const ns = ids.map(i => {
        const lisse = normales.get(groupe + ':' + i);
        // Aux onglets aigus, garder le côté extérieur de la face.
        return dot(lisse, n) > .02 ? lisse : n;
      });
      piece.tri.push([...ids.map(i => p[i]), ...ns]);
    }
  }
  // Contour dans le sens +u, +v, -u, -v, sans doublon aux angles.
  function contour(nu, nv) {
    const c = [];
    for (let i = 0; i < nu; i++) c.push([i, 0]);
    for (let j = 0; j < nv; j++) c.push([nu, j]);
    for (let i = nu; i > 0; i--) c.push([i, nv]);
    for (let j = nv; j > 0; j--) c.push([0, j]);
    return c;
  }

  function vitrage(piece, nu, nv) {
    const p = [], f = [], n = (nu + 1) * (nv + 1);
    const id = (i, j) => j * (nu + 1) + i;
    // Le bord caché passe sous la monture de 1,5 mm ; deux peaux et une
    // tranche fermée. Epaisseur longitudinale 6 mm, sans plan de fermeture.
    for (const dx of [.003, -.003]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      p.push(point(2 * i / nu - 1, j / nv, .9, dx));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1);
      f.push([a, c, b, 0], [b, c, d, 0], [a + n, b + n, c + n, 1], [b + n, d + n, c + n, 1]);
    }
    const bord = contour(nu, nv);
    for (let k = 0; k < bord.length; k++) {
      const a = id(...bord[k]), b = id(...bord[(k + 1) % bord.length]);
      f.push([a, b, b + n, 2], [a, b + n, a + n, 2]);
    }
    maillage(piece, p, f);
  }

  function monture(piece, nu, nv, loin) {
    const bord = contour(nu, nv), p = [], f = [];
    // Profil continu laminé, à 8 pans près et 4 pans loin. Le sommet de
    // la lèvre ne masque pas inutilement le champ de vision du pilote.
    const profil = loin ? [[0, .0035], [1, .0035], [1, -.0035], [0, -.0035]] :
      [[0, 0], [.12, .0045], [.32, .006], [.82, .006], [1, 0], [.82, -.006], [.32, -.006], [.12, -.0045]];
    const m = profil.length;
    for (const [i, j] of bord) for (const [s, dx] of profil) {
      p.push(point(2 * i / nu - 1, j / nv, s, dx));
    }
    for (let i = 0; i < bord.length; i++) for (let k = 0; k < m; k++) {
      const a = i * m + k, b = ((i + 1) % bord.length) * m + k;
      const c = i * m + (k + 1) % m, d = ((i + 1) % bord.length) * m + (k + 1) % m;
      f.push([a, c, b, 0], [b, c, d, 0]);
    }
    maillage(piece, p, f);
  }

  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine !== 'string') return 46;
    let h = 2166136261;
    for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  B.poste['bol-optique'] = {
    placement: { recul: [0, 0], pas: 1, souplesse: 0, rayon: .5, raccord: 0 },
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const loin = o.niveau === 1;
      const h = Math.imul(graineEntiere(o.graine) ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
      const t = .94 + .12 * h / 4294967295;
      const vitre = { nom: 'poste-bol-optique-polycarbonate', tri: [], mat: 16,
        couleur: [.048 * t, .055 * t, .061 * t], groupe: 'bol-optique' };
      const inox = { nom: 'poste-bol-optique-cadre-inox', tri: [], mat: 1.25,
        couleur: [.55, .57, .59], groupe: 'bol-optique' };
      // 2712 / 296 triangles ; aucun changement saisonnier d'une pièce rigide.
      const nu = loin ? 6 : 24, nv = loin ? 4 : 14;
      vitrage(vitre, nu, nv);
      monture(inox, nu, nv, loin);
      return [vitre, inox];
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
