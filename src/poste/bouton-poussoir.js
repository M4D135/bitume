(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const COURSE = .002;
  const placement = { recul: [0, 0], pas: .024, souplesse: 0, rayon: .009, raccord: 0 };
  const borne = (v, defaut = 0) => Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : defaut;
  const unit = (a, b) => { const n = Math.hypot(a, b); return [a / n, b / n]; };

  // Pression normalisee, puis temps depuis le relachement (secondes).
  // Ressort amorti critique : course exacte, retour monotone sans rebond.
  function course(options) {
    const o = options || {};
    const p = borne(o.pression);
    if (!Number.isFinite(o.tempsRetour) || o.tempsRetour <= 0) return COURSE * p;
    const t = 35 * o.tempsRetour;
    return t > 40 ? 0 : COURSE * p * (1 + t) * Math.exp(-t);
  }

  // Profil (rayon, hauteur) parcouru du fond vers l'exterieur puis le sommet.
  // Revolution fermee : les poles sont uniques, les anneaux partagent leurs
  // sommets et les normales analytiques moyennent les tangentes du profil.
  function revolution(nom, profil, n, ferme, mat, couleur, groupe, dy = 0) {
    const tri = [], m = profil.length, anneaux = [];
    for (let k = 0; k < m; k++) {
      const [r, y] = profil[k];
      const pole = r === 0;
      let nr = 0, ny = k === 0 ? -1 : 1;
      if (!pole) {
        const a = profil[(k + m - 1) % m], b = profil[(k + 1) % m];
        const u = unit(y - a[1], a[0] - r), v = unit(b[1] - y, r - b[0]);
        [nr, ny] = unit(u[0] + v[0], u[1] + v[1]);
      }
      const points = [], normales = [];
      for (let i = 0; i < (pole ? 1 : n); i++) {
        const a = TAU * i / n, c = Math.cos(a), s = Math.sin(a);
        points.push([r * c, y + dy, r * s]);
        normales.push([nr * c, ny, nr * s]);
      }
      anneaux.push({ points, normales, pole });
    }
    function face(a, i, b, j, c, k) {
      i = a.pole ? 0 : i; j = b.pole ? 0 : j; k = c.pole ? 0 : k;
      tri.push([a.points[i], b.points[j], c.points[k], a.normales[i], b.normales[j], c.normales[k]]);
    }
    for (let k = 0; k < m - (ferme ? 0 : 1); k++) {
      const a = anneaux[k], b = anneaux[(k + 1) % m];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        if (!b.pole) face(a, i, b, i, b, j);
        if (!a.pole) face(a, i, b, j, a, j);
      }
    }
    return { nom: 'poste-bouton-poussoir-' + nom, tri, mat, couleur, groupe };
  }

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const loin = o.niveau === 1, n = loin ? 10 : 32, dy = -course(o);
    const lumiere = borne(o.lueur, 1);
    const fixe = 'bouton-poussoir-fixe', mobile = 'bouton-poussoir-mobile';
    // Coupelle graphite de 18 mm, fond ferme et alesage libre pour la course.
    const corps = loin ? [[0, 0], [.009, 0], [.009, .00425], [.0076, .00425], [.0076, .00025], [0, .00025]] :
      [[0, 0], [.0086, 0], [.009, .0004], [.009, .00375], [.0087, .00425], [.008, .00425], [.0076, .00395], [.0076, .00025], [0, .00025]];
    // Calotte convexe polie : aspect verre par la laque (pas d'IOR/alpha dans le contrat).
    const verre = loin ? [[0, .0023], [.00725, .0023], [.00725, .0052], [0, .0076]] :
      [[0, .0023], [.0068, .0023], [.00725, .00265], [.00725, .0052], [.0068, .00585], [.0057, .00665], [.0038, .0072], [.0019, .0075], [0, .0076]];
    // Fin guide de lumiere ambre a la jonction : mobile avec la lentille.
    const guide = loin ? [[.007255, .00502], [.00742, .005105], [.007255, .00519]] :
      [[.007255, .00502], [.00742, .005055], [.00742, .005155], [.007255, .00519]];
    const pieces = [
      revolution('anneau-graphite', corps, n, false, 17, [.066, .052, .042], fixe),
      revolution('calotte-ambre', verre, n, false, 16, [.26 + .16 * lumiere, .058 + .042 * lumiere, .008 + .004 * lumiere], mobile, dy),
      revolution('guide-lumiere', guide, n, true, 16, [.18 + .82 * lumiere, .043 + .40 * lumiere, .004 + .045 * lumiere], mobile, dy)
    ];
    if (!loin) pieces.push(revolution('chanfrein-poli', [[.0083, .00425], [.00865, .00425], [.00857, .00437]], n, true, 1.125, [.27, .205, .145], fixe));
    return pieces;
  }

  B.poste['bouton-poussoir'] = { placement, creer, course };
})(globalThis.BITUME = globalThis.BITUME || {});
