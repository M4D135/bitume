/* BITUME — état de chaussée et éclairage du ruban de piste.
   Lot physique p63 (9 décembre 2026) : deux lectures ajoutées, toutes deux au PAS de simulation,
   jamais une passe par image.
   — Grêle (clôt M2, option 1 du rapport grele-suite-2026-12-09) : le tapis de grêle vit dans
     src/grele.js (cellules de 6 m en coordonnées monde, hauteurs mesurées au dépôt). La coque
     (src/jeu.js) lie l'état de la séance une fois créée (lierGrele) ; la conduite lit la
     couverture pondérée sous ses roues (lireGrele/couvertureGrele) et la module comme de l'eau
     granulaire. Quelques lectures de Map par voiture et par pas, aucun corps PhysX, aucun hasard.
   — Vibreurs bombés et ondulés (L10) : le maillage dessiné garde sa rampe droite (le décor et ses
     54 empreintes PhysX ne changent pas) ; la physique lit sous les roues le vrai profil —
     rampe couronnée (smoothstep, sans genou au bord de chaussée) ondulé dans le sens de la
     marche (ondes entières par tour, continues au raccord de la boucle). */
(function (B) {
  'use strict';
  const VIDE = Object.freeze({});
  const borner = x => Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0;
  const objet = x => x && typeof x === 'object' ? x : VIDE;

  // Initialisation de séance seulement : la couverture reste explicite, indépendante des flocons.
  // .75 décrit la route du paysage hivernal du jeu, pas une profondeur mesurée de neige.
  // Une couverture fournie par la préparation/l'hôte est conservée, y compris zéro.
  function preparer(m, profilSaison) {
    m = m && typeof m === 'object' ? m : {};
    const p = objet(profilSaison), sud = p.theme === 'cote';
    m.precipitationsNeige = !sud && (m.reel === true ? m.neige === true : p.neige === true);
    m.neigeSol = sud ? 0 : Number.isFinite(m.neigeSol) ? borner(m.neigeSol) : p.neige === true ? .75 : 0;
    return m;
  }

  // Lecture sans mutation ni évolution temporelle ; passer une sortie propre à l'appelant évite
  // toute allocation au pas de simulation. Les limites de tunnel restent celles du circuit.
  function exposee(meteo, sortie) {
    const m = objet(meteo === undefined ? B.meteo && B.meteo.actuel : meteo);
    const out = sortie && typeof sortie === 'object' ? sortie : {};
    const flocons = typeof m.precipitationsNeige === 'boolean' ? m.precipitationsNeige : m.reel === true && m.neige === true;
    // .6 conserve la pondération historique de l'eau résiduelle. Une chute de neige n'est
    // pas une pluie liquide ; de l'eau déjà présente peut néanmoins coexister avec la neige.
    out.eau = Math.max(flocons ? 0 : borner(m.pluie), .6 * borner(m.mouille));
    out.neige = borner(m.neigeSol);
    out.abri = false;
    return out;
  }

  function lire(c, s, meteo, sortie) {
    const out = exposee(meteo, sortie);
    if (c && Number.isFinite(s) && B.circuit?.dansCouvert?.(c, s)) {
      out.abri = true; out.eau = 0; out.neige = 0;
    }
    return out;
  }

  // ---------------------------------------------------------------- grêle sous les roues (p63)
  // Liance posée une fois par séance par la coque ; aucun état de chaussée (lire/exposee) ne porte
  // la grêle : son contrat {eau, neige, abri} reste intact, la couverture se lit à part.
  let greleLiee = null;
  function lierGrele(e) {
    greleLiee = e && typeof e === 'object' && e.cellules instanceof Map ? e : null;
  }
  // Épaisseur de tapis qui vaut une couverture pleine : un dépôt frais de course mesure ~0,05
  // (sondes grele-suite), un résidu d'orage arrêté dépasse 0,5. Entre les deux, la couverture
  // monte en progressivité — constante de réglage, mesurée par les sondes du lot physique p63.
  const SEUIL_COVERTURE = 0.30;
  const LU_GRELE = {};
  // Couverture 0..1 sous (x, z) : épaisseur des quatre cellules de 6 m pondérée par la bilinéaire
  // du point, normalisée par le seuil. Pure, sans allocation ni hasard : même tapis, même lecture.
  function couvertureGrele(x, z) {
    const e = greleLiee;
    if (!e || !B.grele || !Number.isFinite(x) || !Number.isFinite(z)) return 0;
    const cellules = e.cellules;
    if (!cellules.size) return 0;
    const C = B.grele.CELLULE, cle = B.grele.cle;
    const fx = x / C, fz = z / C, cx = Math.floor(fx), cz = Math.floor(fz);
    const u = fx - cx, v = fz - cz;
    let total = 0, poids = 0;
    for (let dz = 0; dz <= 1; dz++) for (let dx = 0; dx <= 1; dx++) {
      const w = (dx ? u : 1 - u) * (dz ? v : 1 - v);
      if (w === 0) continue;
      const cell = cellules.get(cle((cx + dx + .5) * C, (cz + dz + .5) * C));
      if (cell) { total += w * cell.epaisseur; poids += w; }
    }
    if (!poids) return 0;
    return Math.min(1, total / poids / SEUIL_COVERTURE);
  }
  // Lecture au pas de simulation, en coordonnées du circuit (s, d) : point monde de la chaussée,
  // jamais sous un ouvrage (ni grêle déposée, ni couverture à lire). d facultatif, nul au centre.
  function lireGrele(c, s, d) {
    if (!greleLiee || !c || !c.x || !Number.isFinite(s)) return 0;
    if (B.circuit?.dansCouvert?.(c, s)) return 0;
    const dd = Number.isFinite(d) ? d : 0;
    const q = B.circuit.echantillon(c, s, LU_GRELE);
    return couvertureGrele(q.x - Math.sin(q.cap) * dd, q.z + Math.cos(q.cap) * dd);
  }

  // ---------------------------------------------------------------- vibreurs bombés et ondulés (p63, L10)
  // Profils du décor (src/decor.js) conservés tels quels : hautVibreur .05, bande de 1,2 m. La
  // physique lit sous la roue une rampe couronnée (smoothstep : entrée sans genou, courbe réelle
  // qui culmine vers le haut de la bande) ondulée dans le sens de la marche : une onde par
  // ~2,4 m, nombre entier d'ondes par tour pour rester continue au raccord de la boucle.
  const HAUTEUR_VIBREUR = .05, LARGEUR_VIBREUR = 1.2;
  const ONDULATION_VIBREUR = .10, LONGUEUR_ONDE_VIBREUR = 2.4;
  const TAU = 6.283185307179586;
  function hauteurVibreur(c, s, d) {
    if (!c?.vibreur || !Number.isFinite(s) || !Number.isFinite(d)) return 0;
    const w = c.largeur / 2, ad = Math.abs(d);
    if (ad <= w || ad > w + LARGEUR_VIBREUR) return 0;
    if (!B.circuit.vibreurA(c, s, d < 0 ? -1 : 1)) return 0;
    const t = (ad - w) / LARGEUR_VIBREUR;
    const m = Math.max(1, Math.round(c.longueur / LONGUEUR_ONDE_VIBREUR));
    return HAUTEUR_VIBREUR * (t * t * (3 - 2 * t)) *
      (1 + ONDULATION_VIBREUR * Math.sin(TAU * m * s / c.longueur));
  }

  // Différence centrée le long des deux rangées voisines du maillage construit.
  // Une extrémité de spéciale n'a qu'une voisine. Une limite de lot n'interrompt pas le tracé.
  function creerNormalesRuban(c, largeurBord, marcheBord) {
    const demi = c.largeur / 2;
    let f, dx, dy, dz, drx, drz, variationDevers, variationGauche, variationDroite;
    function preparerRangee(cadre) {
      f = cadre;
      const i = f.i, a = i > 0 ? i - 1 : c.ouvert ? 0 : c.n - 1;
      const b = i + 1 < c.n ? i + 1 : c.ouvert ? i : 0;
      dx = c.x[b] - c.x[a]; dy = c.y[b] - c.y[a]; dz = c.z[b] - c.z[a];
      drx = Math.sin(c.cap[a]) - Math.sin(c.cap[b]);
      drz = Math.cos(c.cap[b]) - Math.cos(c.cap[a]);
      variationDevers = Math.tan(c.devers[b]) - Math.tan(c.devers[a]);
      variationGauche = ((c.vibreur[b] & 1) - (c.vibreur[a] & 1)) * marcheBord;
      variationDroite = (((c.vibreur[b] >> 1) & 1) - ((c.vibreur[a] >> 1) & 1)) * marcheBord;
    }
    function normale(d, penteTransverse, bord, sortie) {
      // Tangente entre les deux échantillons au même décalage d. En virage, un
      // mètre d'axe n'est pas un mètre au bord intérieur. Le dévers peut aussi varier.
      const x = dx + d * drx, z = dz + d * drz;
      const avance = x * f.t[0] + z * f.t[2], travers = x * f.r[0] + z * f.r[2];
      let hauteur = dy - Math.max(-demi, Math.min(demi, d)) * variationDevers;
      if (bord) {
        const part = Math.max(0, Math.min(1, (Math.abs(d) - demi) / largeurBord));
        hauteur += part * (d < 0 ? variationGauche : variationDroite);
      }
      const pente = avance > 1e-5 ? (hauteur - penteTransverse * travers) / avance : (c.pente?.[f.i] || 0);
      const ny = 1 / Math.sqrt(1 + pente * pente + penteTransverse * penteTransverse);
      sortie[0] = -(pente * f.t[0] + penteTransverse * f.r[0]) * ny;
      sortie[1] = ny;
      sortie[2] = -(pente * f.t[2] + penteTransverse * f.r[2]) * ny;
    }
    return { preparerRangee, normale };
  }

  B.chaussee = { preparer, lire, exposee, creerNormalesRuban,
    lierGrele, couvertureGrele, lireGrele, SEUIL_COVERTURE,
    hauteurVibreur, HAUTEUR_VIBREUR, LARGEUR_VIBREUR, ONDULATION_VIBREUR, LONGUEUR_ONDE_VIBREUR };
})(globalThis.BITUME = globalThis.BITUME || {});
