(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Coordonnées locales en pixels (x, y), ou en 3D (x, y, z).
  // Même topologie et même ordre des sommets aux deux extrémités :
  // le moteur garde ses indices et son matériau pendant toute la transition.
  const duree = 200;
  function progression(temps) {
    if (typeof temps !== 'number' || !(temps > 0)) return 0;
    if (temps >= duree) return 1;
    // Sinus au carré : même courbe qu’un cosinus décalé, mais sans
    // perte de précision par soustraction près du départ.
    const s = Math.sin(Math.PI * temps / (2 * duree));
    return s * s;
  }

  function lire(points, dimension) {
    if (!Array.isArray(points) && !ArrayBuffer.isView(points))
      throw new TypeError('Sommets attendus');
    const imbriques = Array.isArray(points[0]) || ArrayBuffer.isView(points[0]);
    const n = imbriques ? points.length * dimension : points.length;
    if (!Number.isSafeInteger(n) || !n || n % dimension)
      throw new RangeError('Nombre de coordonnées invalide');
    const copie = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const p = imbriques ? points[Math.floor(i / dimension)] : points;
      if (imbriques && (!p || p.length !== dimension))
        throw new RangeError('Dimension du sommet invalide');
      const v = p[imbriques ? i % dimension : i];
      if (!Number.isFinite(v) || !Number.isFinite(Math.fround(v)))
        throw new RangeError('Coordonnée non finie');
      copie[i] = v;
    }
    return copie;
  }

  // Interpolation sans état caché, dans un tampon fourni par l’appelant.
  // Tableaux plats de même longueur, validés lors de creer ; sortie distincte.
  function interpoler(depart, arrivee, temps, sortie) {
    const t = progression(temps), u = 1 - t;
    if (t === 0) sortie.set(depart);
    else if (t === 1) sortie.set(arrivee);
    else for (let i = 0; i < sortie.length; i++)
      sortie[i] = u * depart[i] + t * arrivee[i];
    return t;
  }

  // Création hors de la boucle de rendu. Les sources sont copiées pour que
  // les modifications de l'appelant n'altèrent pas une animation en cours.
  function creer(options) {
    const o = options || {};
    const dimension = o.dimension === undefined ? 2 : o.dimension;
    if (dimension !== 2 && dimension !== 3)
      throw new RangeError('Dimension 2 ou 3 attendue');
    const depart = lire(o.depart, dimension), arrivee = lire(o.arrivee, dimension);
    if (depart.length !== arrivee.length)
      throw new RangeError('Les pictogrammes doivent avoir le même nombre de sommets');
    const sommets = new Float32Array(depart.length);
    const etat = { sommets, dimension, nombre: depart.length / dimension, progression: 0, termine: false, duree };
    // Une seule mémoire de sortie. Temps absolu relatif au début (ms), pas
    // d'intégration par frame : résultat indépendant de la cadence et du sens.
    etat.evaluer = function (temps) {
      etat.progression = interpoler(depart, arrivee, temps, sommets);
      etat.termine = typeof temps === 'number' && temps >= duree;
      return etat;
    };
    return etat.evaluer(0);
  }

  B.poste['morph-icon'] = { duree, progression, interpoler, creer };
})(globalThis.BITUME = globalThis.BITUME || {});
