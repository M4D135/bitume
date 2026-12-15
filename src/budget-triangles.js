/* BITUME — Gouverneur spatial d'équilibrage des triangles (mission du 6 décembre 2026).
   Pèse en continu le budget de triangles soumis à chaque endroit de chaque carte — vue principale et
   rétroviseurs compris — et lisse les pics (stands, tribunes, forêt dense) par une densité modulée :
   quand l'image se ralentit au-delà de la cible du palier, la densité baisse ; quand elle respire,
   elle remonte. La boucle de retour est temporelle mais suit la carte : en entrant dans un secteur
   dense, les compteurs montent, l'intervalle s'allonge, le facteur descend ; dans un secteur creux il
   remonte. Aucune géométrie n'est créée ni supprimée : seules des densités existantes sont modulées
   (tuiles d'herbe GPU, objets d'animaux, distance de relais maillage → imposteurs), jamais les
   positions, indices, surfaces PhysX ni obstacles.

   Le budget suit les présentations réelles, y compris pendant un ralenti. Il laisse passer
   un accroc isolé, réduit le coût du décor par paliers en surcharge et attend plusieurs secondes
   sans échéance manquée avant de rendre du détail. Le joueur peut choisir une cadence plus basse.

   0.2.512 (15/12/2026) : sans baisse (Maximale, ou « Allègement automatique » coupé dans Réglages → Image), le
   gouverneur ne descend jamais sous la densité nominale 1 et ne monte aucun niveau de charge. La hausse en réserve,
   jusqu'à MAX, reste permise comme avant : elle n'enlève rien. */
(function (B) {
  'use strict';
  // Coût en triangles par unité comptée, relevés du jeu : une entrée d'herbe GPU = 256 instances × 2
  // triangles = 512 ; un spectateur ≈ 320 (bilan de public.test : 960 704 / 3 015) ; un objet d'animaux ≈ 200.
  const COUT_HERBE = 512, COUT_PUBLIC = 320, COUT_ANIMAUX = 200;
  const CIBLE_MS = Object.freeze({ low: 15.5, medium: 16, high: 1000 / 60, ultra: 1000 / 60 });
  const TAU_MS = .35;        // lissage de l'intervalle mesuré
  const TAU_BAISSE = .8;   // descente du facteur en surcharge
  const TAU_HAUSSE = 6;    // remontée lente en réserve
  const MORNEET = .07;     // zone morte : ± 7 % de la cible, rien ne bouge
  const PAS = 1 / 16;      // quantification du facteur appliqué
  const PAS_DUREE = .25;   // au plus un pas de quantification par quart de seconde
  const MIN = .5, MAX = 1.25;
  let courant = null;      // gouverneur de la session principale (lecture par herbe-gpu, jeu)

  function creer() {
    return {
      lambda: 1, applique: 1, cible: 'medium', msLisse: 0, suite: 0, reserve: 0, pression: 0, repos: 0, niveau: 0,
      vue: { palier: 'medium', herbe: 0, publicN: 0, animaux: 0, vues: 1 },
      triEstime: 0,
    };
  }
  function peser(g, entrees) {
    if (!g || !entrees) return g;
    if (entrees.palier) g.cible = entrees.palier;
    if (entrees.herbe != null) g.vue.herbe = entrees.herbe | 0;
    if (entrees.publicN != null) g.vue.publicN = entrees.publicN | 0;
    if (entrees.animaux != null) g.vue.animaux = entrees.animaux | 0;
    if (entrees.vues != null) g.vue.vues = Math.max(1, entrees.vues | 0);
    g.triEstime = estimer(g);
    return g;
  }
  function estimer(g) {
    return (g.vue.herbe * COUT_HERBE + g.vue.publicN * COUT_PUBLIC + g.vue.animaux * COUT_ANIMAUX) * g.vue.vues;
  }
  // Plancher sans baisse : la densité revient d'un coup au nominal, sans pas de seizième (un choix du menu est délibéré).
  function plancher(g) {
    if (g.lambda < 1) g.lambda = 1;
    if (g.applique < 1) g.applique = 1;
    g.niveau = 0; g.pression = 0; g.repos = 0;
    return g;
  }
  // dt : secondes de l'intervalle d'image ; ms : intervalle en millisecondes (ou ms GPU mesurés si disponibles).
  // sansBaisse : aucune réduction (voir l'en-tête, 0.2.512) ; le plancher vaut dès l'appel, même pour une image écartée.
  function regler(g, dt, ms, cibleMs, sansBaisse) {
    if (!g) return 1;
    const bas = sansBaisse ? 1 : MIN;
    if (sansBaisse) plancher(g);
    // Un retour d'onglet ou un chargement ne décrit pas la scène affichée.
    if (!(dt > 0) || !(ms > 0 && ms < 250)) return g.applique;
    const cible = cibleMs > 0 ? cibleMs : CIBLE_MS[g.cible] || CIBLE_MS.medium;
    if (g.msLisse <= 0) g.msLisse = cible;
    // Une échéance isolée a peu de poids, une série de doubles ou triples échéances fait réagir vite.
    g.msLisse += (Math.min(ms, 3 * cible) - g.msLisse) * (1 - Math.exp(-dt / TAU_MS));
    const ecart = g.msLisse / cible - 1;
    const charge = ecart > MORNEET;
    if (charge) {
      g.lambda += (bas - g.lambda) * (1 - Math.exp(-dt / TAU_BAISSE)) * Math.min(1, 3 * ecart);
      g.reserve = 0;
    } else {
      g.reserve = ms <= cible * 1.35 ? g.reserve + dt : Math.max(0, g.reserve - .5);
      if (ecart < -MORNEET || g.reserve > 6) {
        const plafond = ecart < -MORNEET ? MAX : 1;
        if (g.lambda < plafond) g.lambda += (plafond - g.lambda) * (1 - Math.exp(-dt / TAU_HAUSSE));
      }
    }
    g.repos = Math.max(0, g.repos - dt);
    if (!g.repos && !sansBaisse) {
      // La dette s'efface dans les portions fluides. Une image lente ne suffit pas à changer de cible GPU.
      g.pression = Math.min(.35, Math.max(0, g.pression + dt * (charge ? Math.min(2, ecart * 4) : -.7)));
      if (g.pression >= .35 && g.niveau < 3) {
        g.niveau++; g.pression = 0; g.repos = 1.75;
      } else if (g.niveau > 0 && g.reserve > 14 && ecart <= MORNEET) {
        g.niveau--; g.pression = 0; g.reserve = 0; g.repos = 5;
      }
    }
    if (g.lambda < bas) g.lambda = bas;
    if (g.lambda > MAX) g.lambda = MAX;
    g.suite += dt;
    const q = Math.round(g.lambda / PAS) * PAS;
    // Au plus un pas de quantification par libération : le facteur appliqué ne saute jamais de plus d'un
    // seizième, quelle que soit la distance à la cible — c'est anti-pop, pas seulement anti-pompage.
    if (Math.abs(q - g.applique) > 1e-9 && g.suite >= PAS_DUREE) {
      g.applique += q > g.applique ? PAS : -PAS;
      if (g.applique < bas) g.applique = bas;
      if (g.applique > MAX) g.applique = MAX;
      g.suite = 0;
    }
    return g.applique;
  }
  function activer(g) { courant = g || null; return g; }
  function facteur() { return courant ? courant.applique : 1; }
  function densiteContinue() { return courant ? courant.lambda : 1; }
  B.budgetTriangles = {
    creer, peser, estimer, regler, activer, facteur, densiteContinue,
    COUT_HERBE, COUT_PUBLIC, COUT_ANIMAUX, CIBLE_MS, TAU_MS, TAU_BAISSE, TAU_HAUSSE, MORNEET, PAS, PAS_DUREE, MIN, MAX,
  };
})(globalThis.BITUME = globalThis.BITUME || {});