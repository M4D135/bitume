(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Pastille verticale : face +x, axe y vers le haut, z vers la droite.
  // Le diamètre nominal de la lentille est 10 mm ; le halo n'est pas solide.
  const NOM = 'badge-notification', TAU = 2 * Math.PI;
  const R = .005, HALO = .0078;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const nombre = (x, defaut) => Number.isFinite(x) ? x : defaut;
  const options = o => o && typeof o === 'object' ? o : {};
  function phase(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return (Math.imul(graine >>> 0, 2654435761) >>> 0) / 4294967296;
    if (typeof graine !== 'string') return 0;
    let h = 2166136261;
    for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
    return (h >>> 0) / 4294967296;
  }
  // Temps explicites en millisecondes. Sans ageMs, la pastille est installée.
  // Cette fonction pure peut aussi remplir un état préalloué par l'animateur.
  function etat(o, sortie) {
    o = options(o);
    const age = Math.max(0, nombre(o.ageMs, 220));
    const t = nombre(o.tempsMs, nombre(o.ageMs, 0));
    const u = clamp(age / 100, 0, 1), v = clamp((age - 100) / 120, 0, 1);
    const e = sortie || {};
    e.echelle = age <= 100 ? .72 + .38 * (1 - (1 - u) ** 3) : 1.1 - .1 * v * v * (3 - 2 * v);
    const p = .5 - .5 * Math.cos(TAU * (((t % 1200) / 1200) + phase(o.graine)));
    e.pulsation = p;
    e.emissive = 1.65 + .75 * p;
    e.halo = .75 + .25 * p;
    return e;
  }

  // Révolution fermée. Les anneaux vont de l'arrière à l'avant ; la moyenne
  // des normales de profil supprime la facette des raccords du bombé.
  function revolution(piece, segments, profil, echelle, cy) {
    const points = [], normales = [], anneaux = [];
    const normale = (a, b) => {
      const x = a[1] - b[1], r = b[0] - a[0], l = Math.hypot(x, r);
      return [x / l, r / l];
    };
    const n0 = profil[0], nf = profil[profil.length - 1];
    points.push([n0[0] * echelle, cy, 0]); normales.push([-1, 0, 0]);
    for (let k = 1; k < profil.length - 1; k++) {
      const p = profil[k], a = normale(profil[k - 1], p), b = normale(p, profil[k + 1]);
      const x = a[0] + b[0], r = a[1] + b[1], l = Math.hypot(x, r);
      const anneau = [];
      for (let j = 0; j < segments; j++) {
        const angle = TAU * j / segments, c = Math.cos(angle), s = Math.sin(angle);
        anneau.push(points.length);
        points.push([p[0] * echelle, cy + p[1] * echelle * c, p[1] * echelle * s]);
        normales.push([x / l, r / l * c, r / l * s]);
      }
      anneaux.push(anneau);
    }
    const fin = points.length;
    points.push([nf[0] * echelle, cy, 0]); normales.push([1, 0, 0]);
    const tri = (a, b, c) => piece.tri.push([points[a], points[b], points[c], normales[a], normales[b], normales[c]]);
    const dernier = anneaux.length - 1;
    for (let j = 0; j < segments; j++) {
      const i = (j + 1) % segments;
      tri(0, anneaux[0][i], anneaux[0][j]);
      for (let k = 0; k < dernier; k++) {
        const a = anneaux[k], b = anneaux[k + 1];
        tri(a[j], a[i], b[i]); tri(a[j], b[i], b[j]);
      }
      tri(fin, anneaux[dernier][j], anneaux[dernier][i]);
    }
  }
  const placement = Object.freeze({ recul: Object.freeze([0, 0]), pas: .02, souplesse: 0, rayon: HALO * 1.1, raccord: 0 });
  function creer(o) {
    o = options(o);
    const e = etat(o), loin = o.niveau === 1, s = e.echelle;
    // Ancrage en bas du halo. Le centre de la lentille reste commun aux couches.
    const cy = HALO * s, pieces = [];
    const piece = (nom, mat, couleur, effet) => {
      const p = { nom: 'poste-' + NOM + '-' + nom, tri: [], mat, couleur, groupe: NOM };
      if (effet) Object.assign(p, effet);
      pieces.push(p); return p;
    };
    const couleur = [1, .115 + .035 * e.pulsation, .004 + .003 * e.pulsation];
    // Lentille opaque, laquée, sans glyphe ni compteur. Un seul profil convexe.
    const coeur = piece('ambre', 16, couleur, { emissive: e.emissive });
    const profil = loin ? [[0, 0], [0, .00455], [.00055, R], [.0017, 0]] :
      [[0, 0], [0, .00405], [.00014, .00467], [.00046, R], [.00081, .00489],
        [.00122, .00438], [.00152, .00310], [.00166, .00155], [.0017, 0]];
    revolution(coeur, loin ? 16 : 32, profil, s, cy);
    // Couches FX derrière la lentille. Les paramètres sont ceux des objets
    // FERROVIEW (fx, alpha, emissive, fog) : ne pas les convertir en opaques.
    // Le bloom du moteur adoucit les bords ; pas de texture ni de billboard.
    const halo = (nom, rayon, alpha) => {
      const p = piece(nom, 17, [1, .17, .006], { fx: true, alpha: alpha * e.halo, emissive: .9 + .35 * e.pulsation, fog: 0 });
      revolution(p, loin ? 8 : 24, [[-.00032, 0], [-.00020, rayon], [-.00008, 0]], s, cy);
    };
    halo('halo-externe', HALO, .004);
    if (!loin) { halo('halo-median', .00645, .018); halo('halo-proche', .00555, .065); }
    return pieces;
  }
  B.poste[NOM] = { placement, creer, etat };
})(globalThis.BITUME = globalThis.BITUME || {});
