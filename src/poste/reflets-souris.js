(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Réflexion spéculaire additive, RGB linéaire, en coordonnées locales UV.
  // u va vers la droite, v vers le bas. Le moteur projette le curseur dans
  // le repère du panneau (même hors de celui-ci). Dimensions en mètres.
  // Le temps est fourni en millisecondes ; aucune horloge interne.
  const TAU_MS = 80;
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  const fini = (x, defaut) => Number.isFinite(x) ? x : defaut;
  const valeur = (x, defaut, a, b) => borne(fini(x, defaut), a, b);
  const coord = (x, defaut) => valeur(x, defaut, -2, 3);

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const largeur = valeur(o.largeur, .30, .001, 100);
    const hauteur = valeur(o.hauteur, .12, .001, 100);
    const petit = Math.min(largeur, hauteur);
    const profondeur = valeur(o.profondeur, .012, 0, 100);
    const rugosite = valeur(o.rugosite, .28, .04, 1);
    const angle = valeur(o.angle, -.22, -Math.PI, Math.PI);
    const sigma = petit * (.037 + .19 * rugosite);
    const p = {
      largeur, hauteur, profondeur, rugosite, angle,
      parallaxe: valeur(o.parallaxe, .65, 0, 4),
      intensite: valeur(o.intensite, .55, 0, 1),
      marge: valeur(o.marge, petit * .17, petit * .001, petit * .49),
      rayon: valeur(o.rayon, petit * .10, 0, petit * .5),
      cos: Math.cos(angle), sin: Math.sin(angle),
      invLong: 1 / (sigma * valeur(o.allongement, 3.6, 1, 8)),
      invCourt: 1 / sigma,
      teinte: Object.freeze([
        valeur(o.teinte?.[0], 1, 0, 1),
        valeur(o.teinte?.[1], .64, 0, 1),
        valeur(o.teinte?.[2], .29, 0, 1)
      ]),
      // Buffers propres à chaque instance ; ils peuvent aussi être fournis
      // par l'appelant. Aucun des calculs par image n'en crée de nouveaux.
      curseur: new Float64Array([coord(o.u, .5), coord(o.v, .5)]),
      projection: new Float64Array(2),
      rgb: new Float32Array(3)
    };
    projeter(p, p.curseur, p.projection);
    return Object.freeze(p);
  }

  // Transition exponentielle exacte : 63,2 % du trajet en 80 ms.
  // Fonction sans état caché, compatible avec sortie === precedent.
  function lisser(precedent, u, v, dtMs, sortie) {
    const x = coord(precedent[0], .5), y = coord(precedent[1], .5);
    const a = -Math.expm1(-Math.max(0, fini(dtMs, 0)) / TAU_MS);
    sortie[0] = x + (coord(u, x) - x) * a;
    sortie[1] = y + (coord(v, y) - y) * a;
    return sortie;
  }

  // Le déplacement apparent croît avec la profondeur et l'obliquité.
  // Une saturation douce limite les déplacements à 14 % de chaque axe.
  // Le sens s'inverse de part et d'autre du centre optique du panneau.
  function projeter(p, curseur, sortie) {
    const u = coord(curseur[0], .5), v = coord(curseur[1], .5);
    const k = p.profondeur * p.parallaxe;
    sortie[0] = u + .14 * Math.tanh((2 * u - 1) * k / (.14 * p.largeur));
    sortie[1] = v + .14 * Math.tanh((2 * v - 1) * k / (.14 * p.hauteur));
    return sortie;
  }

  // Distance intérieure au bord d'un rectangle arrondi, en mètres.
  function distance(p, u, v) {
    if (!Number.isFinite(u) || !Number.isFinite(v)) return -Math.max(p.largeur, p.hauteur);
    const x = Math.abs((coord(u, .5) - .5) * p.largeur) - (p.largeur * .5 - p.rayon);
    const y = Math.abs((coord(v, .5) - .5) * p.hauteur) - (p.hauteur * .5 - p.rayon);
    return p.rayon - Math.hypot(Math.max(x, 0), Math.max(y, 0)) - Math.min(Math.max(x, y), 0);
  }

  // Valeur additive [0,1]. Pour une forme quelconque (verre courbe, masque
  // de découpe...), fournir sa distance signée locale en mètres en dernier
  // argument : positive à l'intérieur, négative à l'extérieur.
  function evaluer(p, projection, u, v, distanceBord) {
    if (!Number.isFinite(u) || !Number.isFinite(v) || u < 0 || u > 1 || v < 0 || v > 1) return 0;
    const d = Number.isFinite(distanceBord) ? distanceBord : distance(p, u, v);
    if (d <= 0) return 0;
    const t = borne(d / p.marge, 0, 1);
    const bord = t * t * (3 - 2 * t);
    const x = (u - coord(projection[0], .5)) * p.largeur;
    const y = (v - coord(projection[1], .5)) * p.hauteur;
    const a = (x * p.cos + y * p.sin) * p.invLong;
    const b = (-x * p.sin + y * p.cos) * p.invCourt;
    const q = a * a + b * b;
    // Coeur brillant étroit + pénombre douce d'une source étendue, sans bruit.
    const lobe = .52 * Math.exp(-.5 * q) + .28 * Math.exp(-.5 * (.75 * a * a + 5 * b * b))
      + .20 * Math.exp(-.12 * q);
    return p.intensite * bord * lobe;
  }

  function couleur(p, projection, u, v, sortie, distanceBord) {
    const i = evaluer(p, projection, u, v, distanceBord);
    sortie[0] = i * p.teinte[0];
    sortie[1] = i * p.teinte[1];
    sortie[2] = i * p.teinte[2];
    return sortie;
  }

  // Par image : lisser(p.curseur,u,v,dt,p.curseur), puis projeter(p,...).
  // Pour plusieurs panneaux, convertir le curseur commun en UV de chacun.
  B.poste['reflets-souris'] = { creer, lisser, projeter, distance, evaluer, couleur, tauMs: TAU_MS };
})(globalThis.BITUME = globalThis.BITUME || {});
