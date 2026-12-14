(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // FERROVIEW : N extérieure et V de la surface vers la caméra, même repère.
  // RGB linéaire additif prémultiplié ; sortie[3] = intensité, pas une opacité.
  // Aucune allocation dans les fonctions d'évaluation. Épaisseur en mètres.
  const borner = x => Math.max(0, Math.min(1, x));
  const forceValide = x => Number.isFinite(x) ? borner(x) : 1;
  const epaisseurValide = x => Number.isFinite(x) ? Math.max(0, Math.min(.012, x)) : .006;

  // Normalisation robuste même pour des vecteurs très petits ou très grands.
  // -1 désigne une direction invalide ou un dos, à éteindre sans NaN.
  function cosinus(n, v) {
    if (!n || !v) return -1;
    let x = n[0], y = n[1], z = n[2], a = v[0], b = v[1], c = v[2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) ||
        !Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) return -1;
    const sn = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
    const sv = Math.max(Math.abs(a), Math.abs(b), Math.abs(c));
    if (!sn || !sv) return -1;
    x /= sn; y /= sn; z /= sn; a /= sv; b /= sv; c /= sv;
    const d = (x*a + y*b + z*c) / (Math.hypot(x, y, z) * Math.hypot(a, b, c));
    return d < 0 ? -1 : Math.min(1, d);
  }

  function reponse(c, force, epaisseur) {
    if (!Number.isFinite(c) || c < 0) return 0;
    const t = 1 - borner(c), t2 = t*t;
    const gain = .76 + .24 * epaisseur / .012;
    return borner(force * gain * .98 * (.22 * t2 + .78 * t2*t2*t));
  }

  function fresnel(cosVue, force = 1, epaisseur = .006) {
    return reponse(cosVue, forceValide(force), epaisseurValide(epaisseur));
  }

  function intensite(normale, vue, force = 1, epaisseur = .006) {
    return fresnel(cosinus(normale, vue), force, epaisseur);
  }

  function ecrire(c, force, epaisseur, sortie) {
    if (!sortie || sortie.length < 4) return null;
    const i = reponse(c, force, epaisseur);
    const u = borner((.34 - c) / .34), coeur = u*u*(3 - 2*u);
    sortie[0] = i;
    sortie[1] = i * (.30 + .63 * coeur);
    sortie[2] = i * (.043 + .457 * coeur);
    sortie[3] = i;
    return sortie;
  }

  // Le tampon (Array/Float32Array de quatre cases) appartient à l'appelant.
  function evaluer(normale, vue, sortie, force = 1, epaisseur = .006) {
    return ecrire(cosinus(normale, vue), forceValide(force), epaisseurValide(epaisseur), sortie);
  }

  // Paramètres figés une fois, fonctions sans état ni mémoire partagée.
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const f = forceValide(o.force), e = epaisseurValide(o.epaisseur);
    return Object.freeze({
      fresnel: c => reponse(c, f, e),
      intensite: (n, v) => reponse(cosinus(n, v), f, e),
      evaluer: (n, v, sortie) => ecrire(cosinus(n, v), f, e, sortie)
    });
  }

  B.poste['edge-light'] = { creer, fresnel, intensite, evaluer };
})(globalThis.BITUME = globalThis.BITUME || {});
