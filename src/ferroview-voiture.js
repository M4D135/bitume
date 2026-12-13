/* BITUME — livrée du seul véhicule d'exposition FerroView. */
(function (B) {
  'use strict';

  // Aucun maillage ni enregistrement au chargement du module. Le branchement
  // FerroView appelle enregistrer avant la création du renderer principal.
  const COUPE_NEZ = 1.60;
  const ROUGE = 'fv-voiture-goutte-rouge', BLANC = 'fv-voiture-nez-blanc';
  let preparation = null, registres = null, traitees = null;

  function lineaire(couleur) {
    return couleur.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  }
  function aireDouble(a, b, c) {
    const u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]);
    return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
  }
  function partager(forme) {
    // Deux couleurs sur UNE peau : les triangles traversant la limite sont
    // découpés, sans doublure, décalage, bouchon ni modification de silhouette.
    // Les deux formes gardent le repère normalisé et les dimensions d'origine.
    const plan = (COUPE_NEZ - forme.centre[0]) / forme.taille[0];
    const rouge = [], blanc = [], intersections = new Map();
    function croisement(a, b) {
      // Un ordre canonique donne exactement le même point et la même normale
      // aux deux couleurs et aux deux faces voisines d'une arête lissée.
      const ka = JSON.stringify([a.p, a.n]), kb = JSON.stringify([b.p, b.n]);
      const cle = ka < kb ? ka + '|' + kb : kb + '|' + ka;
      if (intersections.has(cle)) return intersections.get(cle);
      const u = ka < kb ? a : b, v = ka < kb ? b : a;
      const t = (plan - u.p[0]) / (v.p[0] - u.p[0]);
      const p = u.p.map((x, k) => x + (v.p[k] - x) * t);
      p[0] = plan;
      const n = u.n.map((x, k) => x + (v.n[k] - x) * t);
      const longueur = Math.hypot(...n);
      if (longueur > 0) for (let k = 0; k < 3; k++) n[k] /= longueur;
      const sommet = { p, n };
      intersections.set(cle, sommet);
      return sommet;
    }
    function couper(poly, devant) {
      const resultat = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const dedansA = devant ? a.p[0] >= plan : a.p[0] <= plan;
        const dedansB = devant ? b.p[0] >= plan : b.p[0] <= plan;
        if (dedansA) resultat.push(a);
        if (dedansA !== dedansB) resultat.push(croisement(a, b));
      }
      return resultat;
    }
    function ajouter(poly, destination) {
      for (let i = 1; i + 1 < poly.length; i++) {
        const a = poly[0], b = poly[i], c = poly[i + 1];
        if (aireDouble(a.p, b.p, c.p) > 1e-14) destination.push([a.p, b.p, c.p, a.n, b.n, c.n]);
      }
    }
    for (const face of forme.tri) {
      const poly = [0, 1, 2].map(i => ({ p: face[i].slice(), n: face[i + 3].slice() }));
      if (poly.every(v => v.p[0] === plan)) ajouter(poly, rouge);
      else { ajouter(couper(poly, false), rouge); ajouter(couper(poly, true), blanc); }
    }
    return { rouge, blanc };
  }

  function enregistrer(renderer) {
    if (!renderer || typeof renderer.forme !== 'function') return false;
    if (registres?.has(renderer)) return false;
    if (!preparation) {
      const forme = B.voiture?.FORMES?.goutte;
      if (!forme?.tri?.length) return false;
      const partage = partager(forme);
      const blancs = ['quille', 'fleche', 'bande', 'filet', 'aileron-avant', 'derives-avant', 'aileron-arriere', 'ailerons-levres'];
      const rouges = ['derives-arriere', 'retros', 'retro-boitier'];
      const noms = liste => new Set(liste.map(n => B.voiture.FORMES[n]?.nom).filter(Boolean));
      preparation = { forme, ...partage, blancs: noms(blancs), rouges: noms(rouges),
        blancPeint: lineaire([.93, .925, .90]), rougePeint: lineaire([.82, .055, .025]) };
    }
    renderer.forme(ROUGE, preparation.rouge);
    renderer.forme(BLANC, preparation.blanc);
    (registres || (registres = new WeakSet())).add(renderer);
    return true;
  }

  function appliquer(objets) {
    if (!Array.isArray(objets)) throw new TypeError('appliquer attend les objets du véhicule d’exposition');
    if (!preparation) return 0;
    const p = preparation;
    const couleurRouge = objets.find(o => o.shape === p.forme.nom)?.color || p.rougePeint;
    const deja = traitees || (traitees = new WeakSet());
    let changements = 0;
    function copie(objet, options) {
      // Ne pas retoucher les objets conservés dans le cache du modèle : une
      // pose ultérieure de celui-ci doit encore rendre ses pièces originales.
      const resultat = { ...objet, ...options };
      deja.add(resultat);
      return resultat;
    }
    for (let i = 0; i < objets.length; i++) {
      const o = objets[i];
      if (deja.has(o)) continue;
      if (o.shape === p.forme.nom) {
        const arriere = copie(o, { shape: ROUGE });
        const avant = copie(o, { shape: BLANC, mat: 17, color: p.blancPeint.slice() });
        objets.splice(i, 1, arriere, avant);
        i++; changements++;
      } else if (p.blancs.has(o.shape)) {
        // Blanc peint satiné, et non aluminium nu (matériau 0 des ailerons).
        objets[i] = copie(o, { mat: 17, color: p.blancPeint.slice() });
        changements++;
      } else if (p.rouges.has(o.shape)) {
        objets[i] = copie(o, { mat: 17.125, color: couleurRouge.slice() });
        changements++;
      }
    }
    return changements;
  }

  function compter() {
    return { formes: preparation ? 2 : 0, triangles: preparation ? preparation.rouge.length + preparation.blanc.length : 0 };
  }
  B.ferroviewVoiture = { enregistrer, appliquer, compter };
})(globalThis.BITUME = globalThis.BITUME || {});
