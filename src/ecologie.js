/* BITUME — répartition spatiale déterministe des prairies, bosquets et petites espèces.
   Le champ est interrogé à la préparation du décor ; il ne dépend ni de la route ni du temps. */
(function (B) {
  'use strict';

  const BIOMES = Object.freeze({ foret: 0x25ab3d71, cote: 0x6c8e19f3, montagne: 0x438db527, baikal: 0x71cd923f });
  const lisse = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  // Réglages d'auteur, appliqués seulement à une scène qui les demande. Les
  // nombres désignent des densités relatives, une ouverture et une échelle en
  // coordonnées mondiales ; ils ne changent ni la graine ni les obstacles.
  const REGLAGES_DIRECTION = Object.freeze({
    prairie: Object.freeze({ min: 0, max: 2, defaut: 1 }),
    fleurs: Object.freeze({ min: 0, max: 2, defaut: 1 }),
    boisementDecoratif: Object.freeze({ min: 0, max: 2, defaut: 1 }),
    clairieres: Object.freeze({ min: 0, max: 1, defaut: 0 }),
    echelle: Object.freeze({ min: .5, max: 3, defaut: 1 })
  });
  const CLES_DIRECTION = Object.keys(REGLAGES_DIRECTION);
  const NEUTRE = Object.freeze({ prairie: 1, fleurs: 1, boisementDecoratif: 1, clairieres: 0, echelle: 1 });
  const DIRECTIONS = Object.freeze({
    origine: NEUTRE,
    clairieres: Object.freeze({ prairie: 1.1, fleurs: 1.2, boisementDecoratif: .75, clairieres: .7, echelle: 1.5 }),
    'sous-bois': Object.freeze({ prairie: .75, fleurs: .65, boisementDecoratif: 1.5, clairieres: .12, echelle: 1.15 }),
    'prairie-fleurie': Object.freeze({ prairie: 1.35, fleurs: 1.8, boisementDecoratif: .65, clairieres: .45, echelle: 1.25 }),
    'longues-ombres': Object.freeze({ prairie: 1.1, fleurs: .8, boisementDecoratif: 1.15, clairieres: .25, echelle: 1.35 })
  });
  const propre = (objet, cle) => Object.prototype.hasOwnProperty.call(objet, cle);

  function preset(id) {
    if (typeof id !== 'string' || !propre(DIRECTIONS, id)) throw new RangeError('Direction de nature inconnue : ' + String(id));
    return DIRECTIONS[id];
  }

  function normaliserDirection(nature) {
    if (nature === undefined || nature === null) return NEUTRE;
    if (typeof nature === 'string') return preset(nature);
    if (typeof nature !== 'object' || Array.isArray(nature) || Object.prototype.toString.call(nature) !== '[object Object]')
      throw new TypeError('La direction de nature attend un préréglage ou un objet de réglages.');
    const base = propre(nature, 'preset') ? preset(nature.preset) : NEUTRE;
    for (const cle of Object.keys(nature)) if (cle !== 'preset' && !propre(REGLAGES_DIRECTION, cle))
      throw new RangeError('Réglage de nature inconnu : ' + cle);
    const direction = {};
    let neutre = true;
    for (const cle of CLES_DIRECTION) {
      const valeur = propre(nature, cle) ? nature[cle] : base[cle], reglage = REGLAGES_DIRECTION[cle];
      // Ne pas convertir null, une chaîne ou Infinity en une densité plausible :
      // une faute de recette doit être visible avant de préparer tout le décor.
      if (typeof valeur !== 'number' || !Number.isFinite(valeur)) throw new TypeError('Réglage de nature non fini ou non numérique : ' + cle);
      direction[cle] = Math.max(reglage.min, Math.min(reglage.max, valeur));
      if (direction[cle] !== NEUTRE[cle]) neutre = false;
    }
    return neutre ? NEUTRE : Object.freeze(direction);
  }

  function signatureNormalisee(direction) {
    if (direction === NEUTRE) return '';
    return direction.prairie + '/' + direction.fleurs + '/' + direction.boisementDecoratif + '/' + direction.clairieres + '/' + direction.echelle;
  }

  function signatureDirection(nature) { return signatureNormalisee(normaliserDirection(nature)); }

  // L'algorithme historique reste isolé, sans réglage supplémentaire dans sa
  // boucle. Il sert aussi d'oracle physique pour toute variante visuelle.
  function creerHistorique(graine, biome = 'foret') {
    const g = ((Number(graine) >>> 0) ^ (BIOMES[biome] || BIOMES.foret)) >>> 0;
    function hache(x, z, sel) {
      let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ g ^ sel;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }
    function bruit(x, z, sel) {
      const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
      const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
      const v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
      const a = hache(ix, iz, sel), b = hache(ix + 1, iz, sel);
      const c = hache(ix, iz + 1, sel), d = hache(ix + 1, iz + 1, sel);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    }
    // La rotation et la déformation du domaine effacent les axes de la maille de bruit.
    // Les coordonnées restent mondiales : deux côtés de route ne partagent aucun motif imposé.
    const co = g & 1 ? .8 : .6, si = (g & 2 ? -1 : 1) * (g & 1 ? .6 : .8);
    const ox = hache(17, 43, 5) * 8192, oz = hache(71, 11, 7) * 8192;
    function echantillonner(x, z, sortie) {
      const e = sortie || {};
      if (!Number.isFinite(x) || !Number.isFinite(z)) {
        e.herbe = e.fleurs = e.insectes = e.boisement = 0;
        return e;
      }
      const rx = x * co - z * si + ox, rz = x * si + z * co + oz;
      const px = rx + (bruit(rx / 510, rz / 510, 31) - .5) * 170;
      const pz = rz + (bruit((rx + 713) / 430, (rz - 319) / 430, 47) - .5) * 170;
      const paysage = .78 * bruit(px / 280, pz / 280, 101) + .22 * bruit(px / 610, pz / 610, 131);
      const ouverture = biome === 'foret' ? lisse(.20, .46, paysage)
        : biome === 'baikal' ? lisse(.24, .51, paysage) : lisse(.38, .62, paysage);
      const poche = bruit(px / 63, pz / 63, 173), fin = bruit(rx / 15, rz / 15, 211);
      const prairie = ouverture * lisse(.35, .65, poche * .83 + fin * .17);
      // Une plage entière vaut zéro : les clairières n'allouent ni brins ni habitats d'insectes.
      e.herbe = lisse(.18, .94, prairie);
      e.boisement = ouverture * lisse(.36, .67,
        .74 * bruit((px - 419) / 109, (pz + 227) / 109, 251) + .26 * bruit(rx / 39, rz / 39, 281));
      e.fleurs = e.herbe * lisse(.40, .68, bruit((px + 179) / 34, (pz - 311) / 34, 307)) * (1 - e.boisement * .40);
      e.insectes = e.herbe * (.16 + .84 * lisse(.35, .68, poche * .6 + fin * .4)) * (.65 + .35 * e.fleurs);
      return e;
    }
    const champ = { graine: Number(graine) >>> 0, biome, echantillonner };
    Object.defineProperties(champ, { direction: { value: NEUTRE }, signatureDirection: { value: '' } });
    return Object.freeze(champ);
  }

  function creer(graine, biome = 'foret', nature) {
    const direction = normaliserDirection(nature), physique = creerHistorique(graine, biome);
    if (direction === NEUTRE) return physique;
    // Un second champ existant fournit de grandes poches continues. Aucun
    // tirage partagé, aucun découpage selon le tronçon ou la distance à la route.
    const clairieres = direction.clairieres > 0 ? creerHistorique((Number(graine) >>> 0) ^ 0x91e10da5, biome) : null;
    const poche = clairieres ? {} : null, echelle = direction.echelle;
    function echantillonner(x, z, sortie) {
      const e = sortie || {};
      physique.echantillonner(x / echelle, z / echelle, e);
      if (!Number.isFinite(x) || !Number.isFinite(z)) return e;
      let herbe = e.herbe, fleurs = e.fleurs, insectes = e.insectes, ouverture = 0;
      const fleursAvant = fleurs;
      if (clairieres) {
        clairieres.echantillonner(x / (echelle * 2.4), z / (echelle * 2.4), poche);
        ouverture = direction.clairieres * lisse(.08, .72, poche.herbe);
        const gain = (1 - herbe) * ouverture * .75;
        herbe += gain;
        fleurs += gain * poche.fleurs;
        insectes += gain * (.16 + .84 * poche.insectes);
      }
      e.herbe = Math.min(1, herbe * direction.prairie);
      e.fleurs = Math.min(e.herbe, fleurs * direction.prairie * direction.fleurs);
      e.insectes = Math.min(e.herbe, insectes * direction.prairie * ((.65 + .35 * e.fleurs) / (.65 + .35 * fleursAvant)));
      e.boisement = Math.min(1, e.boisement * direction.boisementDecoratif) * (1 - ouverture);
      return e;
    }
    const champ = { graine: physique.graine, biome, echantillonner };
    Object.defineProperties(champ, {
      direction: { value: direction }, signatureDirection: { value: signatureNormalisee(direction) }, physique: { value: physique }
    });
    return Object.freeze(champ);
  }

  B.ecologie = { creer, normaliserDirection, signatureDirection, DIRECTIONS, REGLAGES_DIRECTION };
})(globalThis.BITUME = globalThis.BITUME || {});
