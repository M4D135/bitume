// Node consumers retain the direct-load contract; browsers load the explicit build dependency.
if(typeof module!=='undefined'&&module.exports&&!globalThis.FVehicleDynamics)require('./ferro/vehicle-dynamics.js');
if(typeof module!=='undefined'&&module.exports&&!globalThis.BITUME?.pneus)require('./pneus.js');
if(typeof module!=='undefined'&&module.exports&&!globalThis.BITUME?.usurePneus)require('./usure-pneus.js');
if(typeof module!=='undefined'&&module.exports&&!globalThis.BITUME?.chaussee)require('./chaussee.js');
(function (B) {
  'use strict';
  // BITUME : conduite d'une monoplace, dans le repère du circuit (abscisse s, décalage d).
  // Essai 0.1 : premier jet du Spark (KBZA, 12/11/2026), repris par Claude (grille, boîte, rupteur, glissières).
  // Chantier 2, Claude (12/11/2026) : modèle bicyclette dynamique. Deux essieux et quatre charges de roue,
  // transferts de charge longitudinal et latéral filtrés, sensibilité à la charge, appui réparti, courbe de pneu
  // qui sature puis retombe un peu, ellipse d'adhérence partagée avec la motricité (arrière) et le freinage
  // (réparti), inertie de lacet, pente et dévers. Dérive au bouton rendue physique : l'arrière passe en glisse
  // (courbe adoucie, sans retombée) et le pilote la tient au contre-braquage et au gaz ; turbo transmis par les
  // pneus arrière, dans l'adhérence que le virage leur laisse. Équilibre : au-delà du pic, l'arrière en glisse
  // franche perd de l'adhérence totale, partagée avec la motricité, et l'amortisseur de glisse lâche ; une forte
  // glisse non corrigée part en tête-à-queue.
  // Phase 2, réglages (Claude, 12/11/2026) : la poussée du moteur prend plus d'adhérence latérale à l'arrière que
  // l'ellipse (ellipseMotrice : plein gaz en 2e, l'arrière glisse) ; le guidage du clavier s'efface vers le plein
  // volant (plein volant = braquageMax(v), comme pour l'IA) ; le contre-braquage de la dérive compte aussitôt et
  // retombe lentement (des appuis répétés au clavier tiennent la dérive) ; centre de gravité à 0,33 m.
  // La mécanique de la dérive chargée vient de vroom-unreal ; constantes et code sont ceux de BITUME.
  // Conventions : d > 0 à droite ; psi (axe de vitesse positive sur la tangente), beta (caisse − axe) et omega
  // (lacet de la caisse) > 0 vers la droite ; v est signée (recul<0), la caisse garde le cap psi+beta.
  // Tangage > 0 nez levé ; roulis > 0 côté droit plus bas.

  const G = 9.81;
  const PARAMS = Object.freeze({
    // châssis : monoplace de 1990, pilote et essence compris
    masse: 600, empattement: 2.85, repartition: 0.44, hauteurCG: 0.33, voie: 1.75, giration: 1.30,
    roulisAvant: 0.54, chargeTau: 0.062,
    // air : appui (m/s² par (m/s)²), part de l'appui sur l'avant, traînée, roulement, aspiration
    aero: 0.0016, aeroAvant: 0.45, coeffTrainee: 0.00059, roulement: 0.25, aspirationMax: 0.35,
    // pneus : adhérence au pic, sensibilité à la charge, dérive au pic, retombée après le pic (plus basse et plus
    // étalée à l'arrière)
    muPiste: 1.72, muVibreur: 1.58, muHerbe: 0.94, sensibilite: 0.06, chargeNominale: 1500, gripArriere: 1.08,
    alphaAv: 0.105, alphaAr: 0.095, chute: 0.15, chuteLargeur: 1.0, chuteAr: 0.3, chuteArLargeur: 2.0,
    glissement: 0.97,
    // motricité : exposant de l'ellipse d'adhérence arrière sous la poussée du moteur (2 : ellipse ; moins : la
    // poussée prend plus d'adhérence latérale, et plein gaz sur un petit rapport fait glisser l'arrière)
    ellipseMotrice: 1.3,
    largeurVibreur: 1.2, herbeResist: 2.5, herbeResistV: 0.05, herbeMoteur: 0.65,
    // moteur et boîte
    vitessePointe: Object.freeze([27, 40, 52, 63, 75, 86]),
    ralenti: 4000, maxUtile: 12800, rupteur: 13000, monteeAuto: 12300, descenteAuto: 11000,
    couple: Object.freeze([[4000, 0.62], [7000, 0.86], [10500, 1.0], [12800, 0.88]]),
    coeffMoteur: 13, freinMoteur: 1.6, rapportDuree: 0.08, regimeTau: 0.05,
    lancement: 0.70, lancementTau: 0.09,
    // freins : part de l'adhérence totale à pleine pédale, part de l'avant
    freinMax: 0.92, freinAvant: 0.58,
    // direction : le volant commande une part de l'adhérence avant ; plein volant un peu après le pic ;
    // amortisseur de glisse, lâché entre amortSeuil et amortSeuil + amortPlage fois la dérive arrière au pic
    braquageMeca: 0.38, marge: 1.0, vSuivi0: 2, vSuivi1: 6, amortGlisse: 0.5, amortSeuil: 3.0, amortPlage: 0.5,
    volantMontee: 0.030, volantMonteeV: 0.0002, volantRetour: 0.026,
    // aide au volant : rattrape les glisses (niveaux 0,35 et 0,7)
    aideSeuil: 0.062, aidePlage: 0.118, aideGain: 2.15, aideLacet: 0.28,
    // dérive au bouton
    deriveVMin: 12.2, deriveCourbMin: 0.0015, deriveVolantMin: 0.2, deriveFreinMax: 0.05, deriveAnnulV: 10,
    deriveArmement: 0.15, deriveRearmement: 0.25, deriveAttente: 0.2, deriveGrace: 0.18, derivePerte: 0.38,
    deriveNiveaux: Object.freeze([0.5, 1.1, 1.9]), deriveChargeMax: 2.2, deriveDecroit: 0.2, deriveFenDur: 0.22,
    // fondus d'entrée et de sortie de l'arrière, tirage de l'avant et son délai, courbe de l'arrière en dérive,
    // adhérence arrière en dérive, part de l'amortisseur de glisse gardée en dérive
    deriveEntree: 0.10, deriveSortie: 0.16, deriveTirage: 1.4, deriveTirageTau: 0.035, deriveAlpha: 0.12, deriveMuAr: 1.0,
    deriveAmort: 0.25,
    // contre-braquage compté pour la qualité : pris aussitôt, retombée lente (s) ; le clavier contre-braque par appuis
    deriveContreRetombee: 0.25,
    // qualité de la dérive : contre-braquage (nul, plein, au-delà) et angle de caisse (rad) qui comptent
    deriveContreQ: Object.freeze([0.10, 0.22, 0.78]), deriveContreTrop: 0.30, deriveAngleQ: Object.freeze([0.02, 0.06, 0.66, 0.84]),
    deriveAngleMax: 0.85, deriveBond: 0.18, deriveBondDuree: 0.24,
    // turbo : durée par palier, bonus du lâcher parfait, poussée par palier, fondus
    turboDurees: Object.freeze([0, 0.6, 1.1, 1.6]), turboBonus: 0.2, turboAcc: Object.freeze([0, 9, 13, 16]),
    turboMontee: 0.10, turboDescente: 0.16, turboVMax: 92,
    // glissières
    chocRebond: 0.7, chocV: 0.85, chocSeuil: 0.1, chocDuree: 0.4, frottementMur: 6,
    // Chantier 3 : glissières selon l'angle et la vitesse, et emprise de la caisse (coins jamais au-delà du rail)
    caisseL: 4.95, caissel: 2.02,
    glissRasant: 0.14,               // < 8° : on frôle le rail, on garde l'essentiel de la vitesse
    glissAccident: 0.61,             // > 35° et au-delà de glissVAccident : accident
    glissVAccident: 27.0,             // ≈ 97 km/h : au-delà et au-delà de 35°, mur plein = accident
    glissFrottementRasant: 2.2,      // frottement d'une glissade le long du rail (m/s²)
    // attitude visuelle et grille
    tangageCoef: 0.0035, tangageMax: 0.05, roulisCoef: 0.0025, roulisMax: 0.04, attitudeTau: 0.1,
    grilleMonteeTau: 0.09, grilleDescenteTau: 0.22, rupteurRebond: 380, rupteurCadence: 0.1,
    // Chantier 3 — chocs, sauts roue contre roue, dégâts, accident et retour
    bondVMin: 0.65, bondH: 0.22, bondDuree: 0.34,          // petit bond : rapprochement minimal, hauteur, durée
    sautVMin: 6.5, sautH: 1.8, sautDuree: 1.0,             // grand saut : rapprochement au-delà du seuil, arc, durée
    sautTangLim: 0.55, sautRoulLim: 0.72,                  // au-delà à la réception, la voiture tonne (accident)
    contreBon: 0.4, contreMauvais: -0.4,                   // contre-braquage : 100 % / 97 % / 94 % de la vitesse
    volBraquage: 0.15, volTrainee: 0.0011,                 // en l'air on dirige peu ; légère traînée d'air
    accidentDuree: .65, accidentImm: 1, accidentFrein: 3.2, // remise en piste rapide, puis immunité
    // Paramètres historiques conservés ; la roue perdue utilise désormais le retour rapide.
    rouePerdueBraquage: 0.06, rouePerdueTraine: 0.05, rouePerdueLacet: 0.7, rouePerdueFrein: 9,
    reculAttente: .3, reculMax: 12 / 3.6, reculAcc: 3.5, reculFrein: 8,
    reparationDuree: .65,                                      // délai court de remise en piste
    // tableau de bord et fantôme : barre du régime (tr/min), voyant de passage en boîte manuelle et automatique,
    // passages du pilote fantôme (src/course.js)
    barreRegime: Object.freeze([4000, 13000]), passageManuelle: 12100, passageAuto: 12600, fantomeHaut: 12400, fantomeBas: 9300,
    // voix du moteur (src/son.js) : douze-cylindres à plat
    cylindres: 12
  });

  // Peugeot 205 GTI 1.9 (lot G4, d'après docs/reprise/205-GTI-FICHE-2026-11-28.md) : traction, cinq rapports, pneus de
  // route, aucun appui. Elle garde la mécanique de jeu de la monoplace (dérive au bouton, turbo, chocs, sauts, retours) ;
  // seuls changent la voiture, son moteur et ses pneus. 880 kg et le pilote, 62 % sur l'avant ; centre de gravité estimé
  // à 0,50 m (moteur transversal, caisse haute) ; Cx·S 0,615 m², plus les pertes de roulement qui montent avec la
  // vitesse ; 130 ch à 6000 tr/min, 165 Nm à 4750, coupure à 6900 ; rapports 2,923 / 1,850 / 1,360 / 1,069 / 0,865,
  // pont 3,688, rayon sous charge 0,284 m ; disques ventilés à l’avant et pleins à l’arrière, sans ABS ; braquage de
  // 10,3 m entre trottoirs.
  const RAPPORTS_205 = Object.freeze([2.923, 1.850, 1.360, 1.069, 0.865]), PONT_205 = 3.688, RAYON_205 = .284;
  // rendement de la transmission ; inertie des pièces tournantes (volant moteur, transmission, roues) ramenée à la masse,
  // forte sur les petits rapports : 1,03 + 0,0022 × (rapport × pont)², soit 1,29 en première et 1,05 en cinquième.
  // Mesuré (verifications/conduite-205.test.mjs) : 0-100 km/h en 8,0 s, 400 m départ arrêté en 15,9 s, 205 km/h.
  const COUPURE_205 = 6900, COUPLE_MAX_205 = 165, RENDEMENT_205 = .905;
  const INERTIE_205 = i => 1.03 + .0022 * (i * PONT_205) ** 2;
  const PARAMS_205 = Object.freeze(Object.assign({}, PARAMS, {
    vehicule: '205', traction: 'avant',
    // régime proportionnel à la vitesse dans chaque rapport (moteur de route : du ralenti à la coupure), et non la
    // droite du ralenti au haut du régime utile de la monoplace
    regimeProportionnel: true,
    masse: 955, empattement: 2.42, repartition: 0.62, hauteurCG: 0.50, voie: 1.36, giration: 1.17,
    roulisAvant: 0.60, chargeTau: 0.07,
    aero: 0, coeffTrainee: 0.000424, roulement: 0.13, aspirationMax: 0.25,
    // pneus de route 185/55 VR 15 : 0,85 g en virage, pic à plus forte dérive, retombée plus douce qu'un slick. L'arrière,
    // délesté au lever de pied et au freinage, décroche le premier : au lever de pied à la limite il passe d'une dizaine
    // de degrés, que l'aide au volant rattrape (signature de la 205)
    muPiste: 0.98, muVibreur: 0.90, muHerbe: 0.55, chargeNominale: 2300, gripArriere: 0.94,
    alphaAv: 0.12, alphaAr: 0.105, chuteAr: 0.25, chuteArLargeur: 1.8,
    // l'ellipse motrice vaut ici pour l'avant : plein gaz, l'avant élargit (sous-virage en sortie de virage)
    ellipseMotrice: 1.3,
    vitessePointe: Object.freeze(RAPPORTS_205.map(i => COUPURE_205 / 60 * 2 * Math.PI * RAYON_205 / (i * PONT_205))),
    poussee: Object.freeze(RAPPORTS_205.map(i => COUPLE_MAX_205 * i * PONT_205 * RENDEMENT_205 / (955 * RAYON_205 * INERTIE_205(i)))),
    ralenti: 900, maxUtile: COUPURE_205, rupteur: 7000, monteeAuto: 6800, descenteAuto: 4000,
    couple: Object.freeze([[900, 0.50], [2200, 0.89], [4750, 1.0], [6000, 0.92], [6900, 0.76]]),
    freinMoteur: 1.5, rapportDuree: 0.2,
    // sans ABS : pédale à fond, l'avant reste juste sous le blocage (100-0 km/h en 43 m) ; un freinage appuyé en virage
    // fait passer l'arrière (« l'arrière veut passer devant »)
    freinMax: 0.80, freinAvant: 0.80,
    braquageMeca: 0.44, braquageVolant: 3.85 * Math.PI / 22.1,
    // turbo de la dérive à la mesure de la 205
    turboAcc: Object.freeze([0, 4.5, 6.5, 8]), turboVMax: 62,
    caisseL: 3.705, caissel: 1.572,
    tangageCoef: 0.005, tangageMax: 0.07, roulisCoef: 0.004, roulisMax: 0.06, rupteurRebond: 250,
    barreRegime: Object.freeze([900, 6900]), passageManuelle: 6300, passageAuto: 6700, fantomeHaut: 6650, fantomeBas: 3900,
    cylindres: 4,
    // freinage que l'IA prévoit (m/s², avant sa marge de 80 %) : la 205 freine à 8 m/s² environ, sans gain à haute vitesse
    iaFrein: 8.6
  }));

  // Un modèle de conduite par jeu de paramètres (lot G4) : la monoplace et la 205 ont chacune le leur, mêmes équations.
  // Un tunnel de la grande route peut passer à côté du chemin qui porte la voiture.
  // Sa pluie et sa neige suivent le volume réel de l'ouvrage à la pose PhysX.
  function lireChaussee(etat, c, sortie) {
    const ph = etat._physx;
    if (!ph?.rallye) return B.chaussee.lire(c, etat.s, undefined, sortie);
    B.chaussee.exposee(undefined, sortie);
    if (B.couverts?.abri(c, ph.pose)) { sortie.abri = true; sortie.eau = 0; sortie.neige = 0; }
    return sortie;
  }

  function fabriquer(P) {
    // accélération moteur maximale de chaque rapport : 13 × (27 / vitesse de pointe)^0,8
    // (la 205 donne la sienne, tirée de son couple, de ses rapports et de sa masse : P.poussee)
    const POUSSEE = P.poussee || P.vitessePointe.map(v => P.coeffMoteur * Math.pow(27 / v, 0.8));
    // nombre de rapports ; traction avant (205) ou propulsion (monoplace)
    const NR = P.vitessePointe.length, AVANT = P.traction === 'avant';
    // géométrie tirée des constantes
    const L = P.empattement, A = L * (1 - P.repartition), BR = L * P.repartition; // CG → avant, CG → arrière
    const IZ = P.masse * P.giration * P.giration;

    // Shared FERRO force equations; this adapter owns vehicle tuning and world coordinates.
    const {clamp,borne01,sign,expTau,ramener,angle,rampe,regimeBrut:regimeAffine,couple,forme,retombee,pneu,consigne,adherence,suivi,capaciteLaterale,geometrie,braquer,braquageMax}=FVehicleDynamics.create(P);
    const regimeBrut = P.regimeProportionnel ? (v, vPointe) => Math.max(P.ralenti, P.maxUtile * v / vPointe) : regimeAffine;

    // Filtres de constante de temps fixe : au pas fixe, expTau(tau, dt) redonne la même valeur pour chaque voiture et
    // à chaque pas (un Math.exp chaque fois). Elle est retenue pour le dernier dt vu : même fonction, mêmes entrées,
    // donc mêmes bits qu'un calcul neuf. Une mémoire par constante : [dt, valeur].
    const memoTau = () => new Float64Array([NaN, 0]);
    function expTauFixe(m, tau, dt) { if (m[0] !== dt) { m[1] = expTau(tau, dt); m[0] = dt; } return m[1]; }
    const TAU = {
      contre: memoTau(), grilleMontee: memoTau(), grilleDescente: memoTau(), entree: memoTau(), sortie: memoTau(),
      tirage: memoTau(), lancement: memoTau(), regime: memoTau(), charge: memoTau(), attitude: memoTau(), retour: memoTau()
    };
    // Lectures du tracé : un objet par appelant, rempli à chaque lecture (B.circuit.echantillon, troisième argument).
    // Chaque appelant lit sa valeur rendue, jamais l'objet directement : un tracé de test peut rendre un objet neuf.
    const LU = { cap: {}, rail: {}, rouler: {}, attitude: {}, replacer: {}, vol: {}, reculA: {}, reculB: {} };
    const CHAUSSEE = { rouler: {}, recul: {}, eau: {} };

    function creer(s, d) {
      const e = {
        s: s, d: d, psi: 0, beta: 0, v: 0, omega: 0,
        rapport: 1, regime: P.ralenti, volant: 0, gaz: 0, frein: 0, braquage: 0,
        surface: 'piste', vibreur: false, glisse: 0, alat: 0, along: 0,
        chargeX: 0, chargeY: 0, chargeAv: P.repartition, capAv: 0, capAr: 0,
        roues: [0, 1, 2, 3].map(() => ({ charge: 0, glisse: 0 })), // avant gauche, avant droite, arrière gauche, arrière droite
        glisseAv: 0, glisseAr: 0, deriveAv: 0, deriveAr: 0, patinage: 0, blocage: 0, aspiration: 0, pente: 0,
        derive: {
          actif: false, sens: 0, duree: 0, charge: 0, niveau: 0, palier: 0, fenetre: 0, qualite: 0, contre: 0,
          perte: 0, grace: 0, amorce: 0, melange: 0, tirage: 0, verrou: false, arme: 0, relache: P.deriveRearmement
        },
        turbo: { reste: 0, niveau: 0, parfait: false, duree: 0, ecoule: 0, poussee: 0 },
        bond: 0, bondT: 0, choc: 0, distance: 0, tangage: 0, roulis: 0, y: 0,
        coupure: 0, rupteurT: 0, sousVirage: 0,
        // Chantier 3 : vol (saut), accident et retour en piste, immunité, dégâts — tous inactifs au départ, la
        // conduite reste exactement celle des critères quand ils sont absents (tests de conduite sans ces modules)
        saut: null, accident: null, immunite: 0, degats: null, reparation: null, stands: null, standsSortie: false, recuperation: null,
        freinRecul: 0, repositionnements: 0, choc: 0, auRail: false
      };
      // la 205 porte son véhicule (et la part de l'adhérence avant prise en virage, pour son turbo) ; la monoplace n'en
      // porte pas : son état reste celui d'avant le lot G4
      if (AVANT) { e.vehicule = P.vehicule; e.partLatAv = 0; }
      return e;
    }

    // Lot 12E : même réponse pour conduite, conseil et IA. La surface est {eau, neige, abri} ; un nombre garde
    // l'ancien contrat d'eau seule. Le profil saisonnier et les flocons ne sont jamais lus par le pneu.
    const PNEUS = B.pneus.PNEUS;
    const valeurUnite = n => Number.isFinite(n) ? clamp(n, 0, 1) : 0;
    function adherencePneus(type, surface, usure = 0) {
      type = B.pneus.normaliserType(type);
      const p = PNEUS[type], perte = B.pneus.PERTE_USURE[type];
      const abri = surface && typeof surface === 'object' && (surface.abri === true || surface.abri === 1);
      const eau = abri ? 0 : valeurUnite(typeof surface === 'number' ? surface : surface?.eau);
      const neige = abri ? 0 : valeurUnite(surface?.neige), u = valeurUnite(usure);
      const neuf = (p[0] + p[1] * eau) * (1 - neige) + B.pneus.ADHERENCE_NEIGE[type] * neige;
      const degradation = perte.sec + perte.eau * eau * (1 - neige) + perte.neige * neige;
      return neuf * (1 - degradation * u * (.5 + .5 * u));
    }
    function pneusConseilles(surface) {
      let choix = 'slicks', meilleur = -1;
      for (const type of B.pneus.TYPES_JOUABLES) {
        const adhesion = adherencePneus(type, surface);
        if (adhesion > meilleur) { meilleur = adhesion; choix = type; }
      }
      return choix;
    }
    function eauSurPiste(m) { return B.chaussee.lire(undefined, NaN, m, CHAUSSEE.eau).eau; }

    // L'IA retient l'essieu le plus limité ; les contributions de ses deux pneus suivent les mêmes charges et
    // la même loi de sensibilité que rouler(). Avant le premier contact, la charge statique sert de repli.
    function adherenceVoiture(etat, surface) {
      let resultat = Infinity;
      for (let i = 0; i < 4; i += 2) {
        const r0 = etat.roues?.[i], r1 = etat.roues?.[i + 1];
        const c0 = r0 && Number.isFinite(r0.charge) ? Math.max(0, r0.charge) : 0;
        const c1 = r1 && Number.isFinite(r1.charge) ? Math.max(0, r1.charge) : 0;
        const q0 = c0 + c1 > 0 ? c0 : P.chargeNominale, q1 = c0 + c1 > 0 ? c1 : P.chargeNominale;
        let base0 = adherence(1, q0), base1 = adherence(1, q1), somme = base0 + base1;
        if (!Number.isFinite(somme) || !(somme > 0)) {
          base0 = base1 = adherence(1, P.chargeNominale); somme = base0 + base1;
        }
        const a0 = adherencePneus(etat.pneus, surface, etat.etatPneus?.[i]?.usure);
        const a1 = adherencePneus(etat.pneus, surface, etat.etatPneus?.[i + 1]?.usure);
        resultat = Math.min(resultat, a0 * (base0 / somme) + a1 * (base1 / somme));
      }
      return resultat;
    }

    function cap(etat, c) { return B.circuit.echantillon(c, etat.s, LU.cap).cap + etat.psi + etat.beta; }
    function kmh(etat) { return Math.round(Math.abs(etat.v) * 3.6); }

    // glissière du côté donné ; repli sur c.limite pour un circuit sans limites par échantillon
    function limiteCote(c, s, cote) {
      return c.limiteG != null && B.circuit.limiteA ? B.circuit.limiteA(c, s, cote) : c.limite;
    }

    // ---------------------------------------------------------------- dérive et turbo
    function eteindre(dr, doux) {
      dr.actif = false; dr.sens = 0; dr.duree = 0; dr.charge = 0; dr.niveau = 0; dr.palier = 0; dr.fenetre = 0;
      dr.qualite = 0; dr.contre = 0; dr.perte = 0; dr.grace = 0; dr.relache = 0;
      // fin douce : le fondu et le tirage retombent par leurs filtres (sortie 0,16 s), pas d'un cran —
      // la caisse ne peut pas reprendre l'adhérence instantanément, et un saut de β fausse le lissage (S8)
      if (!doux) { dr.amorce = 0; dr.melange = 0; dr.tirage = 0; }
    }
    function couperTurbo(etat) {
      const t = etat.turbo;
      t.reste = 0; t.niveau = 0; t.parfait = false; t.duree = 0; t.ecoule = 0; t.poussee = 0;
    }
    // Fin sans turbo (frein, herbe, contact, perte de contrôle) : le bouton doit être relâché avant une nouvelle dérive.
    // Un contact coupe aussi un turbo en cours.
    function annulerDerive(etat, doux) {
      const dr = etat.derive, avaitTurbo = etat.turbo.reste > 0;
      couperTurbo(etat);
      if (!dr.actif) return avaitTurbo ? { type: 'turboCoupe' } : null;
      eteindre(dr, doux); dr.verrou = true;
      return { type: 'deriveAnnulee' };
    }
    function annuler(etat, ev) { const a = annulerDerive(etat, true); if (a) ev.push(a); }
    function lacher(etat, ev, enPiste) {
      const dr = etat.derive;
      if (enPiste && dr.niveau >= 1 && dr.perte < P.derivePerte) {
        const parfait = dr.fenetre > 0 && dr.niveau === dr.palier, duree = P.turboDurees[dr.niveau] + (parfait ? P.turboBonus : 0);
        const t = etat.turbo;
        t.reste = duree; t.duree = duree; t.niveau = dr.niveau; t.parfait = parfait; t.ecoule = 0;
        ev.push({ type: 'turbo', duree, niveau: dr.niveau, parfait });
      }
      eteindre(dr, true);
    }
    function lisse(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }

    // Machine d'état de la dérive : départ, charge à la qualité du contre-braquage, paliers et fenêtres, fin.
    function piloterDerive(etat, cmd, k, frein, surf, enPiste, dt, ev) {
      const dr = etat.derive, v = etat.v;
      if (!cmd.derive) {
        dr.verrou = false; dr.arme = 0;
        dr.relache = Math.min(P.deriveRearmement, dr.relache + dt);
      }
      if (dr.actif) {
        if (frein >= P.deriveFreinMax || surf === 'herbe' || !enPiste || v < P.deriveAnnulV ||
            Math.abs(etat.beta) > P.deriveAngleMax) { annuler(etat, ev); return; }
        const dansVirage = Math.abs(k) >= P.deriveCourbMin && k * dr.sens > 0;
        dr.grace = dansVirage ? P.deriveGrace : dr.grace - dt;
        dr.duree += dt;
        dr.fenetre = Math.max(0, dr.fenetre - dt);
        // contre-braquage : volant opposé au sens de la dérive
        // compté aussitôt, il retombe en deriveContreRetombee : des appuis répétés au clavier valent un contre-braquage tenu
        const cb = Math.max(0, -dr.sens * etat.volant);
        dr.contre = cb >= dr.contre ? cb : dr.contre + (cb - dr.contre) * expTauFixe(TAU.contre, P.deriveContreRetombee, dt);
        const c = dr.contre;
        const QC = P.deriveContreQ, QA = P.deriveAngleQ;
        const qC = c <= QC[0] ? 0 : c < QC[1] ? (c - QC[0]) / (QC[1] - QC[0]) : c <= QC[2] ? 1 :
          1 - P.deriveContreTrop * (c - QC[2]) / (1 - QC[2]);
        const ab = dr.sens * etat.beta; // angle de dérive, positif nez vers l'intérieur
        const qA = rampe(ab, QA[0], QA[1]) * (1 - rampe(ab, QA[2], QA[3]));
        dr.qualite = qC * qA;
        if (dr.duree > P.deriveAttente) {
          const bon = dr.qualite >= 0.3;
          dr.perte = bon ? Math.max(0, dr.perte - 2 * dt) : dr.perte + dt;
          if (bon && dr.grace > 0) dr.charge = Math.min(P.deriveChargeMax, dr.charge + dr.qualite * dt);
          else dr.charge = Math.max(0, dr.charge - P.deriveDecroit * dt);
          const N = P.deriveNiveaux, niv = dr.charge >= N[2] ? 3 : dr.charge >= N[1] ? 2 : dr.charge >= N[0] ? 1 : 0;
          dr.niveau = niv;
          if (niv > dr.palier) {
            dr.palier = niv; dr.fenetre = P.deriveFenDur;
            ev.push({ type: 'niveau', niveau: niv }); ev.push({ type: 'fenetre', niveau: niv });
          }
        }
        if (!cmd.derive) { lacher(etat, ev, enPiste); dr.relache = 0; return; }
        if (dr.perte > P.derivePerte || dr.grace <= 0) {
          // perte de contrôle ou virage fini bouton tenu : la glisse retombe sans turbo
          eteindre(dr, true); dr.verrou = true; ev.push({ type: 'deriveAnnulee' });
        }
        return;
      }
      if (!cmd.derive || dr.verrou) return;
      dr.arme += dt;
      const possible = v >= P.deriveVMin && surf !== 'herbe' && enPiste && frein < P.deriveFreinMax &&
        etat.turbo.reste <= 0 && dr.relache >= P.deriveRearmement;
      if (possible && Math.abs(k) >= P.deriveCourbMin && Math.abs(etat.volant) >= P.deriveVolantMin &&
          etat.volant * k > 0) {
        eteindre(dr, true);
        dr.actif = true; dr.sens = sign(k); dr.grace = P.deriveGrace;
        etat.bondT = P.deriveBondDuree;
        ev.push({ type: 'derive', sens: dr.sens });
      } else if (dr.arme >= P.deriveArmement || !possible) {
        // appui trop tôt, hors virage ou martelé : il faut relâcher, et le délai de réarmement repart
        dr.verrou = true; dr.relache = 0;
      }
    }

    function changer(etat, sens, ev) {
      etat.rapport += sens; etat.coupure = P.rapportDuree;
      ev.push({ type: 'rapport', rapport: etat.rapport, haut: sens > 0 });
    }

    // Grille et feux : la voiture ne bouge pas, le régime suit le gaz et rebondit sur le rupteur.
    function retenir(etat, gaz, dt, ev) {
      if (etat.derive.actif) eteindre(etat.derive);
      etat.v = 0; etat.omega = 0; etat.psi = 0; etat.beta = 0; etat.alat = 0; etat.along = 0; etat.chargeX = 0; etat.chargeY = 0;
      etat.glisse = 0; etat.glisseAv = 0; etat.glisseAr = 0; etat.sousVirage = 0; etat.patinage = 0; etat.blocage = 0;
      couperTurbo(etat); etat.rapport = 1; etat.coupure = 0;
      etat.derive.amorce = 0; etat.derive.melange = 0; etat.derive.tirage = 0;
      const cible = P.ralenti + (P.rupteur - P.ralenti) * gaz;
      etat.regime += (cible - etat.regime) * (cible > etat.regime ? expTauFixe(TAU.grilleMontee, P.grilleMonteeTau, dt) : expTauFixe(TAU.grilleDescente, P.grilleDescenteTau, dt));
      if (etat.regime >= P.maxUtile) { etat.regime = P.maxUtile - P.rupteurRebond; ev.push({ type: 'rupteur' }); }
    }

    // Force longitudinale transmise par un essieu d'adhérence cap pour une demande fx : linéaire, puis saturée
    // vers P.glissement × cap (patinage ou blocage).
    function transmis(fx, cap) {
      if (cap <= 0) return 0;
      const a = Math.abs(fx) / cap;
      const t = a <= 0.85 ? a : 0.85 + (P.glissement - 0.85) * Math.tanh((a - 0.85) / (P.glissement - 0.85));
      return fx < 0 ? -t * cap : t * cap;
    }

    // Une même réponse pour une caisse roulante, en petit bond ou privée d'une roue.
    function heurterGlissiere(etat, c, dt, ev, enVol = false) {
      // Glissière : le choc dépend de l'angle d'attaque et de la vitesse ; la caisse (emprise
      // 4,95 × 2,02 m) ne franchit jamais le rail, quel que soit son cap, et n'est jamais renvoyée de l'autre
      // côté de l'axe. Un frôlement rasant (< 8°) garde l'essentiel de la vitesse ; un mur plein à plus de
      // 100 km/h (au-delà de 35°) est un accident.
      const cdg = etat.d < 0 ? -1 : 1;
      // Le rail dessiné culmine à 0,80 m au-dessus de l'accotement. Un bond bas reste solide,
      // un vrai survol n'est pas arrêté par un mur invisible. Même dévers et pente d'accotement que decor.js.
      if (enVol) {
        const q = B.circuit.echantillon(c, etat.s, LU.rail), w = c.largeur / 2, L = limiteCote(c, etat.s, cdg);
        const haut = q.y - cdg * w * Math.tan(q.devers) - .02 * (L - w - 1.2) + .8;
        if (etat.y >= haut || etat.y + 1.1 <= haut - .8) { etat.auRail = false; return; }
      }
      const capRel = etat.psi + etat.beta;
      const emprise = (P.caissel / 2) * Math.abs(Math.cos(capRel)) + (P.caisseL / 2) * Math.abs(Math.sin(capRel));
      const lim = limiteCote(c, etat.s, cdg);
      const bord = Math.max(0.2, lim - emprise);   // au-delà, un coin de la caisse passerait le rail
      if (Math.abs(etat.d) > bord) {
        const vAvant=etat.v, normale=Math.max(0,cdg*vAvant*Math.sin(etat.psi));
        const premier=!etat.auRail&&etat.choc<=0, body=etat.psi+etat.beta;
        etat.d=cdg*bord;
        if(normale>.1) {
          if(premier || (B.degats&&normale>=B.degats.PARAMS.chocRoue)) {
            const long=cdg*Math.sin(body),lat=cdg*Math.cos(body);
            const zone=Math.abs(long)>=Math.abs(lat)?(long>=0?'avant':'arriere'):(lat>=0?'droite':'gauche');
            for(const e of subirChoc(etat,normale,{zone,front:long>=0,cote:Math.sign(lat),oblique:lat}))ev.push(e);
          }
          if(!etat.recuperation) {
            // Une réponse normale dissipative fonctionne aussi en marche arrière ; la caisse ne pivote pas.
            const vx=vAvant*Math.cos(etat.psi),vz=vAvant*Math.sin(etat.psi)-cdg*normale*1.05;
            const sg=vAvant<0?-1:1;etat.v=sg*Math.hypot(vx,vz);
            if(Math.abs(etat.v)>.001){etat.psi=angle(Math.atan2(vz,vx)-(sg<0?Math.PI:0));etat.beta=angle(body-etat.psi);}
            etat.omega*=.65;
          }
          if(premier&&normale>=2){ev.push({type:'choc',force:normale});etat.choc=P.chocDuree;}
          annuler(etat,ev);
        } else if(Math.abs(etat.v)<2)etat.d=cdg*Math.max(0,Math.abs(etat.d)-.6*dt);
        etat.auRail = true;
      } else etat.auRail = false;
      if (etat.choc > 0) etat.choc -= dt;

    }

    function capaciteRoue(etat, roue, chaussee, facteurArriere = 1) {
      const mu = roue.surface === 'terre' ? B.rallye.adherence(AVANT, chaussee) : roue.surface === 'piste' ? P.muPiste : roue.surface === 'vibreur' ? P.muVibreur : P.muHerbe;
      return adherence(mu * (etat.degats ? etat.degats.adher : 1) * facteurArriere
        * adherencePneus(etat.pneus, chaussee, etat.etatPneus?.[roue.i]?.usure), roue.load);
    }

    function rouler(etat, cmd, c, dt, gaz, frein, aide, guidage, ev) {
      const ph = etat._physx, dr = etat.derive, m = ph ? ph.mass : P.masse;
      const L = ph ? ph.wheelbase : P.empattement, A = L * (1 - P.repartition), BR = L * P.repartition, IZ = ph ? ph.inertia[1] : P.masse * P.giration * P.giration;
      const e = B.circuit.echantillon(c, etat.s, LU.rouler), branche = ph?.rallye;
      const k = branche ? branche.courbure : e.courbure, v = ph ? Math.abs(etat.v) : etat.v;

      // Surface sous la voiture
      const demi = c.largeur / 2, ad = Math.abs(etat.d), cote = etat.d < 0 ? -1 : 1;
      let mu = P.muPiste, surf = 'piste';
      const voieStand = ad > demi && B.circuit.surVoieStands(c, etat.s, etat.d);
      if (ad > demi && !voieStand) {
        if (ad <= demi + P.largeurVibreur && B.circuit.vibreurA(c, etat.s, cote)) { mu = P.muVibreur; surf = 'vibreur'; }
        else { mu = P.muHerbe; surf = 'herbe'; }
      }
      if (ph) { surf = ph.surface; mu = surf === 'piste' ? P.muPiste : surf === 'vibreur' ? P.muVibreur : P.muHerbe; }
      if (!ph && c.rallye && B.rallye.surTerre(c, etat.s, etat.d)) surf = 'terre';
      etat.surface = surf; etat.vibreur = surf === 'vibreur';
      // dégâts (Chantier 3) : une caisse abîmée perd de l'adhérence (jusqu'à −8 %) ; les débris et le capot
      // de côté la freinent (traînée jusqu'à +8 %, appliquée plus bas). Absents, rien ne change.
      const dg = etat.degats;
      if (dg) mu *= dg.adher;
      const chaussee = lireChaussee(etat, c, CHAUSSEE.rouler);
      if (surf === 'terre') {
        mu = B.rallye.adherence(AVANT, chaussee) * (dg ? dg.adher : 1);
        etat.solRallye = B.rallye.etatSol(chaussee);
        etat.salissure = Math.min(1, (etat.salissure || 0) + dt * Math.min(v,28) * (etat.solRallye === 'boue' ? .008 : .002));
        etat.depotNeige = etat.solRallye === 'neige';
      } else if (etat.solRallye || etat.salissure) {
        etat.solRallye = null;
        etat.salissure = Math.max(0, etat.salissure - dt*(chaussee.eau > .3 ? .012 : .0006));
      }
      const enPiste = branche ? surf === 'terre' : voieStand || ad <= demi + P.largeurVibreur;

      // Dérive au bouton
      piloterDerive(etat, cmd, k, frein, surf, enPiste, dt, ev);
      // l'arrière passe en glisse par un fondu en S (deux filtres en cascade) ; le tirage de l'avant suit au
      // rythme du volant, pour que le contre-braquage ne creuse pas l'effort de l'avant au départ
      const cible = dr.actif ? 1 : 0, kM = dr.actif ? expTauFixe(TAU.entree, P.deriveEntree, dt) : expTauFixe(TAU.sortie, P.deriveSortie, dt);
      dr.amorce += (cible - dr.amorce) * kM;
      dr.melange += (dr.amorce - dr.melange) * kM;
      dr.tirage += (cible - dr.tirage) * expTauFixe(TAU.tirage, P.deriveTirageTau, dt);
      const bd = dr.melange < 1e-4 ? 0 : dr.melange, bt = dr.tirage < 1e-4 ? 0 : dr.tirage;
      const sensD = dr.actif ? dr.sens : sign(etat.beta);

      // Turbo : poussée à fondus, coupée par le frein, l'herbe et la sortie de piste
      const T = etat.turbo;
      if (T.reste > 0 && (frein >= P.deriveFreinMax || surf === 'herbe' || !enPiste)) couperTurbo(etat);
      let aTurbo = 0, envTurbo = 0;
      if (T.reste > 0) {
        T.ecoule += dt;
        const env = Math.min(lisse(T.ecoule / P.turboMontee), lisse(T.reste / P.turboDescente));
        envTurbo = env;
        aTurbo = P.turboAcc[T.niveau] * env * clamp((P.turboVMax - v) / 2, 0, 1);
        T.reste = T.reste - dt > 1e-9 ? T.reste - dt : 0;
        if (T.reste === 0) couperTurbo(etat);
      }
      T.poussee = aTurbo;

      // Boîte et régime
      if (etat.coupure > 0) etat.coupure -= dt;
      if (etat.rupteurT > 0) etat.rupteurT -= dt;
      const VP = P.vitessePointe;
      if (!etat.boiteH && etat.coupure <= 0) {
        if (cmd.boite === 'manuelle') {
          if (cmd.haut && etat.rapport < NR) changer(etat, 1, ev);
          // pas de rétrogradage qui ferait dépasser le rupteur
          else if (cmd.bas && etat.rapport > 1 && regimeBrut(v, VP[etat.rapport - 2]) < P.rupteur) changer(etat, -1, ev);
        } else if (etat.rapport < NR && regimeBrut(v, VP[etat.rapport - 1]) >= P.monteeAuto) changer(etat, 1, ev);
        else if (etat.rapport > 1 && regimeBrut(v, VP[etat.rapport - 2]) < P.descenteAuto) changer(etat, -1, ev);
      }
      const embrayage = etat.rapport === 0 ? 1 : borne01(+cmd.embrayage || 0);
      const brut = etat.rapport > 0 ? regimeBrut(v, VP[etat.rapport - 1]) : P.ralenti;
      // départ : en première, l'embrayage patine et tient le moteur haut tant que les roues ne l'ont pas rattrapé
      const lance = etat.rapport === 1 ? P.ralenti + (P.rupteur - P.ralenti) * P.lancement * gaz : 0;
      const solidaire = Math.max(brut, lance);
      const cibleR = embrayage > 0 ? solidaire + embrayage * (P.ralenti + gaz * (P.rupteur - P.ralenti) - solidaire) : solidaire;
      etat.regime += (clamp(cibleR, P.ralenti, P.rupteur) - etat.regime) * (lance > brut ? expTauFixe(TAU.lancement, P.lancementTau, dt) : expTauFixe(TAU.regime, P.regimeTau, dt));
      // en sixième sous turbo, le moteur reste à fond au-delà de sa pointe sans couper
      const libre = aTurbo > 0 && etat.rapport === NR;
      const auRupteur = brut >= P.maxUtile && !libre;
      if (auRupteur && gaz > 0.05 && etat.rapport < NR && etat.rupteurT <= 0) { ev.push({ type: 'rupteur' }); etat.rupteurT = P.rupteurCadence; }
      let aMot = gaz * (POUSSEE[etat.rapport - 1] || 0) * couple(etat.regime) * (1 - embrayage);
      if (etat.coupure > 0 || auRupteur) aMot = 0;
      if (surf === 'herbe') aMot *= P.herbeMoteur;
      if (surf === 'terre') aMot *= AVANT ? .93 : etat.solRallye === 'terre' ? .52 : .32;

      // Vitesses dans le repère de la caisse (u vers l'avant, w vers la droite)
      let u = ph ? ph.u : v * Math.cos(etat.beta), w = ph ? ph.w : -v * Math.sin(etat.beta), r = etat.omega;

      // Charges : statique, appui, transferts filtrés (accélérations des pneus du pas précédent)
      const appui = m * P.aero * v * v;
      const dx = m * etat.chargeX * P.hauteurCG / L;
      const dy = m * etat.chargeY * P.hauteurCG / P.voie;
      let fzAv = Math.max(0, m * G * P.repartition + appui * P.aeroAvant - dx);
      let fzAr = Math.max(0, m * G * (1 - P.repartition) + appui * (1 - P.aeroAvant) + dx);
      const tAv = dy * P.roulisAvant, tAr = dy * (1 - P.roulisAvant);
      const R = etat.roues;
      // virage à droite (chargeY > 0) : la charge passe sur les roues gauches
      if (ph) {
        for (let i = 0; i < 4; i++) R[i].charge = ph.contacts[i].load;
        fzAv = R[0].charge + R[1].charge; fzAr = R[2].charge + R[3].charge;
      } else {
        R[0].charge = Math.max(0, fzAv / 2 + tAv); R[1].charge = Math.max(0, fzAv / 2 - tAv);
        R[2].charge = Math.max(0, fzAr / 2 + tAr); R[3].charge = Math.max(0, fzAr / 2 - tAr);
      }
      const muRoue = i => ph ? (ph.contacts[i].surface === 'terre' ? B.rallye.adherence(AVANT, chaussee) : ph.contacts[i].surface === 'piste' ? P.muPiste : ph.contacts[i].surface === 'vibreur' ? P.muVibreur : P.muHerbe) * (dg ? dg.adher : 1) : mu;
      const muAr = mu * P.gripArriere * (1 - (1 - P.deriveMuAr) * bd);
      const capAVG = adherence(muRoue(0) * adherencePneus(etat.pneus, chaussee, etat.etatPneus?.[0]?.usure), R[0].charge);
      const capAVD = adherence(muRoue(1) * adherencePneus(etat.pneus, chaussee, etat.etatPneus?.[1]?.usure), R[1].charge);
      const capAv = capAVG + capAVD;
      const capAr = adherence((ph ? muRoue(2) * P.gripArriere * (1 - (1 - P.deriveMuAr) * bd) : muAr) * adherencePneus(etat.pneus, chaussee, etat.etatPneus?.[2]?.usure), R[2].charge)
        + adherence((ph ? muRoue(3) * P.gripArriere * (1 - (1 - P.deriveMuAr) * bd) : muAr) * adherencePneus(etat.pneus, chaussee, etat.etatPneus?.[3]?.usure), R[3].charge);
      if (ph) for (let i = 0; i < 4; i++) ph.contacts[i].capacity = capaciteRoue(etat, ph.contacts[i], chaussee,
        i < 2 ? 1 : P.gripArriere * (1 - (1 - P.deriveMuAr) * bd));
      etat.capAv = capAv; etat.capAr = capAr; etat.chargeAv = (fzAv + fzAr) > 0 ? fzAv / (fzAv + fzAr) : P.repartition;

      // Longitudinal : moteur et frein moteur à l'arrière, freins répartis
      const pied = 1 - gaz;
      const freinMoteur = u > 0.5 ? m * P.freinMoteur * pied * (1 - embrayage) : 0;
      const fFrein = frein * P.freinMax * P.muPiste * (m * G + appui) * (ph ? Math.abs(u) > .05 ? Math.sign(u) : 0 : u > .05 ? 1 : 0);
      // Vitesses des essieux, dérive et adhérence de l'arrière. Au-delà du pic, un arrière qui glisse perd de
      // l'adhérence totale, partagée ensuite entre motricité et virage : sous le gaz, une glisse franche ne se rattrape
      // plus seule. En dérive au bouton, l'arrière suit une courbe adoucie, sans retombée.
      const ua = Math.max(Math.abs(u), 1);
      const angCG = Math.atan2(w, ua), angAv = Math.atan2(w + A * r, ua), angAr = Math.atan2(w - BR * r, ua);
      const alphaAr = -angAr, xAr = alphaAr / P.alphaAr;
      const capArG = capAr * (1 - (1 - retombee(xAr, P.chuteAr, P.chuteArLargeur)) * (1 - bd));
      let fAr = forme(xAr);
      if (bd > 0) fAr = (1 - bd) * fAr + bd * Math.tanh(alphaAr / P.deriveAlpha);
      // le turbo ne pousse qu'avec l'adhérence arrière que le virage laisse libre (1 − f², en deçà de l'ellipse
      // √(1 − f²)) et que le moteur n'a pas déjà prise : il accélère sans faire décrocher l'arrière
      const fMot = m * aMot;
      // Sous la poussée, le train moteur perd plus d'adhérence latérale que ne le dit l'ellipse (exposant
      // ellipseMotrice) ; en dérive au bouton et sous turbo, l'ellipse reste entière : le turbo est déjà borné par ce
      // qu'elle laisse.
      const nM = P.ellipseMotrice + (2 - P.ellipseMotrice) * Math.max(bd, envTurbo);
      const ellipseMoteur = (fx, cap) => fx > 0 && nM < 2
        ? cap * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, fx / Math.max(cap, 1)), nM)), 1 / nM)
        : Math.sqrt(Math.max(0, cap * cap - fx * fx));
      let demAr, demAv, fxAr, fxAv, latAv, latAr;
      if (AVANT) {
        // Traction (205) : moteur, frein moteur et turbo passent par l'avant. Le turbo prend l'adhérence avant que le
        // virage du pas précédent laissait libre ; sous le gaz, l'avant perd de son effort latéral (sous-virage en
        // sortie), au lever de pied l'arrière se déleste (survirage au lever de pied).
        const fLat = etat.partLatAv || 0;
        const fTurbo = (1 - embrayage) * Math.min(m * aTurbo, Math.max(0, capAv * (1 - fLat * fLat) - Math.max(0, fMot)));
        const motricite = 2 * Math.min(capAVG, capAVD);
        const moteur = Math.min(fMot + fTurbo, motricite);
        demAv = moteur - freinMoteur - fFrein * P.freinAvant;
        if (ph) ph.moteurEgal = moteur > 0 && demAv > 0;
        demAr = -fFrein * (1 - P.freinAvant) - (cmd.freinMain || cmd.derive ? Math.sign(u) * Math.min(Math.abs(u)*m/dt, capArG*1.5) : 0);
        fxAv = transmis(demAv, capAv); fxAr = transmis(demAr, capArG);
        etat.patinage = fMot > 0 ? rampe((fMot + fTurbo) / Math.max(motricite, 1), 0.85, 1.15) : 0;
        latAv = ellipseMoteur(fxAv, capAv);
        latAr = Math.sqrt(Math.max(0, capArG * capArG - fxAr * fxAr));
      } else {
        const fTurbo = Math.min(m * aTurbo, Math.max(0, capArG * (1 - fAr * fAr) - Math.max(0, fMot)));
        demAr = fMot + fTurbo - freinMoteur - fFrein * (1 - P.freinAvant);
        demAv = -fFrein * P.freinAvant;
        fxAr = transmis(demAr, capArG); fxAv = transmis(demAv, capAv);
        etat.patinage = demAr > 0 ? rampe(demAr / Math.max(capArG, 1), 0.85, 1.15) : 0;
        latAv = Math.sqrt(Math.max(0, capAv * capAv - fxAv * fxAv));
        latAr = ellipseMoteur(fxAr, capArG);
      }
      etat.blocage = rampe(-Math.min(demAv / Math.max(capAv, 1), demAr / Math.max(capArG, 1)), 0.9, 1.2);
      const demMot = AVANT ? demAv : demAr;

      // Direction : le volant (après aide et guidage) commande une part de l'adhérence avant.
      let rho = etat.volant;
      // le guidage du clavier s'efface vers le plein volant : plein volant = braquageMax(v), comme pour l'IA
      if (guidage > 0) rho = clamp(rho + guidage * (1 - Math.abs(rho)) * volantPour(etat, k / Math.max(1 - k * (branche ? branche.d : etat.d), 0.3)), -1, 1);
      // aide au volant : quand l'arrière décroche (nez vers l'intérieur au-delà du seuil), la consigne vers
      // l'intérieur s'efface et un contre-braquage s'ajoute ; inactive pendant une dérive au bouton. Le lacet rattrapé
      // est surtout l'excès de rotation (lacet plus vif que la trajectoire), pas le lacet d'un virage propre : la limite
      // reste lisible au lieu d'un sous-virage artificiel (relecture Spark, David 16/11 : « précision et fun »).
      if (aide > 0 && bd < 0.5) {
        const exces = rampe(Math.abs(etat.beta), P.aideSeuil, P.aideSeuil + P.aidePlage) * aide * (1 - 2 * bd);
        if (exces > 0) {
          const sb = sign(etat.beta), lacetExces = r - etat.alat / ua, rAide = 0.6 * r + (lacetExces * sb > 0 ? lacetExces : 0);
          if (rho * sb > 0) rho *= 1 - Math.min(1, P.aideGain * exces);
          rho -= sb * exces * P.aideGain * 0.5 + P.aideLacet * aide * rAide * (1 - 2 * bd);
        }
      }
      if (bt > 0) rho += bt * sensD * P.deriveTirage;
      rho = clamp(rho, -1 - P.deriveTirage, 1 + P.deriveTirage);
      // la direction suit la vitesse du centre de gravité (contre-braquage naturel des glisses) ; le lacet, vu de
      // l'avant, reste dans la dérive du pneu et amortit la rotation
      const amaxAv = capAv * L / (m * BR);
      // amortisseur de glisse : quand la caisse tourne plus vite que sa trajectoire (dérapage qui grandit), l'avant
      // rend une part de son effort ; nul en virage établi. Il lâche quand l'arrière glisse franchement : la glisse
      // se rattrape alors au volant, en levant le pied ou par l'aide. La dérive au bouton et son turbo le gardent.
      const lache = rampe(Math.abs(xAr), P.amortSeuil, P.amortSeuil + P.amortPlage) * (1 - Math.max(bd, envTurbo));
      const glisseLacet = r - etat.alat / ua;
      rho -= suivi(v) * P.amortGlisse * (1 - lache) * (1 - (1 - P.deriveAmort) * bd) * glisseLacet * Math.max(v, 1) / Math.max(amaxAv, 1);
      const butee = cmd.directionDirecte && P.braquageVolant || P.braquageMeca;
      let delta = cmd.directionDirecte ? etat.volant * butee : suivi(v) * angCG + braquer(rho, v, amaxAv);
      delta = clamp(delta, -butee, butee);
      etat.braquage = delta;

      // Pneus : dérives et forces latérales (fAr et la retombée de l'arrière, dans capArG, sont calculées plus haut)
      const sgnU = u >= 0 ? 1 : -1;
      const alphaAv = delta * sgnU - angAv;
      const fAv = pneu(alphaAv / P.alphaAv), fyAv = latAv * fAv, fyAr = latAr * fAr;
      if (AVANT) etat.partLatAv = Math.min(1, Math.abs(fAv));
      etat.deriveAv = alphaAv; etat.deriveAr = alphaAr;

      // Forces dans le repère de la caisse
      const cd = Math.cos(delta), sd = Math.sin(delta);
      let fx = fxAv * cd - fyAv * sd + fxAr, fy = fxAv * sd + fyAv * cd + fyAr;
      const mz = A * (fxAv * sd + fyAv * cd) - BR * fyAr;
      const axPneus = fx / m, ayPneus = fy / m, fxPneus = fx, fyPneus = fy;
      // air, roulement, herbe : opposés au mouvement
      const vv = Math.hypot(u, w);
      let resist = P.coeffTrainee * (1 - P.aspirationMax * clamp(etat.aspiration, 0, 1)) * vv * vv;
      if (vv > 0.1) resist += P.roulement;
      if (surf === 'terre') {
        // Les pneus larges de la monoplace chassent davantage de matière en roulant.
        // À l'arrêt ce travail s'annule : elle peut redémarrer, même avec peu de motricité.
        const labourage = AVANT ? .17 : .72;
        resist += labourage * vv / (vv + 3) + vv * (AVANT ? .014 : .055) * (1 + chaussee.eau + chaussee.neige);
      }
      if (surf === 'herbe' && vv > 0.1) resist += P.herbeResist + P.herbeResistV * vv;
      if (dg) { resist *= dg.trainee; if (B.degats && B.degats.uneRouePerdue(dg)) resist += 0.02 * vv; }
      if (vv > 1e-6) { fx -= m * resist * u / vv; fy -= m * resist * w / vv; }
      if (ph) {
        // Efforts en N, jamais une consigne de position/vitesse. PhysX applique gravité, moments et contacts.
        ph.forces.avant[0] = fxAv * cd - fyAv * sd; ph.forces.avant[1] = fxAv * sd + fyAv * cd;
        ph.forces.arriere[0] = fxAr; ph.forces.arriere[1] = fyAr;
        ph.forces.resistance[0] = fx - fxPneus; ph.forces.resistance[1] = fy - fyPneus; ph.forces.appui = appui;
        ph.controle = true; etat.along = axPneus; etat.alat = ayPneus; etat.pente = branche ? branche.pente : e.pente || 0;
        const kc = expTauFixe(TAU.charge, P.chargeTau, dt);
        etat.chargeX += (axPneus - etat.chargeX) * kc; etat.chargeY += (ayPneus - etat.chargeY) * kc;
      } else {
      // pente et dévers : gravité le long de la tangente et vers la droite de la piste
      const thetaB = etat.psi + etat.beta, ct = Math.cos(thetaB), st = Math.sin(thetaB);
      const pente = Number.isFinite(e.pente) ? e.pente : 0, devers = Number.isFinite(e.devers) ? e.devers : 0;
      const gT = -G * pente / Math.sqrt(1 + pente * pente), gN = G * Math.sin(devers);
      etat.pente = pente;
      fx += m * (gT * ct + gN * st); fy += m * (-gT * st + gN * ct);

      // Intégration semi-implicite : vitesses, puis positions
      const u0 = u;
      u += (fx / m + w * r) * dt;
      w += (fy / m - u0 * r) * dt;
      r += mz / IZ * dt;
      // Le solveur de marche avant s’arrête à zéro ; le recul volontaire est traité par reculer().
      if (u0 >= 0 && u < 0 && demMot <= 0) u = 0;
      // au pas, le mouvement se rapproche du roulement sans glisse
      const lk = rampe(Math.hypot(u, w), 1, 4);
      if (lk < 1) {
        const rCin = u * Math.tan(delta) / L, wCin = BR * rCin;
        r = lk * r + (1 - lk) * rCin; w = lk * w + (1 - lk) * wCin;
      }
      const vN = Math.hypot(u, w);
      if (vN < 0.02 && demMot <= 0) { u = 0; w = 0; r = 0; }
      etat.v = Math.hypot(u, w);
      // presque arrêtée, la vitesse n'a plus de direction : elle reprend celle de la caisse. Sinon une voiture arrêtée
      // caisse retournée (tête-à-queue), là où la poussée est faible (herbe), se reconstruit à reculons à chaque pas
      // et ne repart jamais.
      if (etat.v > 0.05) etat.beta = -Math.atan2(w, u); else etat.beta = 0;
      etat.omega = r;
      etat.along = axPneus; etat.alat = ayPneus;
      const kc = expTauFixe(TAU.charge, P.chargeTau, dt);
      etat.chargeX += (axPneus - etat.chargeX) * kc;
      etat.chargeY += (ayPneus - etat.chargeY) * kc;

      // Cinématique de Frenet : la caisse tourne de r, la piste de k·ds
      const den = Math.max(1 - k * etat.d, 0.1);
      const psiV = angle(thetaB - etat.beta);
      const dsdt = etat.v * Math.cos(psiV) / den;
      const thetaN = angle(thetaB + (r - k * dsdt) * dt);
      etat.psi = angle(thetaN - etat.beta);
      const dsdt2 = etat.v * Math.cos(etat.psi) / den;
      if (c.ouvert) {
        const sNew = etat.s + dsdt2 * dt;
        if (sNew <= 0) { etat.s = 0; if (etat.v < 0) etat.v = 0; }
        else if (sNew >= c.longueur) { etat.s = c.longueur; if (etat.v > 0) etat.v = 0; }
        else etat.s = sNew;
      } else {
        etat.s = ramener(etat.s + dsdt2 * dt, c.longueur);
      }
      etat.d += etat.v * Math.sin(etat.psi) * dt;
      etat.distance += Math.abs(dsdt2) * dt;

      // Longueur réellement roulée, indépendante de s/d et des corrections de collision ou de replacement.
      heurterGlissiere(etat, c, dt, ev);

      }
      const distancePneus = Math.abs(etat.v) * dt;

      // Glisse par essieu et par roue, pour le son et les effets
      const gAv = AVANT ? Math.max(rampe(Math.abs(alphaAv) / P.alphaAv, 0.8, 1.6), etat.patinage) : rampe(Math.abs(alphaAv) / P.alphaAv, 0.8, 1.6);
      const gAr = AVANT ? rampe(Math.abs(alphaAr) / P.alphaAr, 0.8, 1.6) : Math.max(rampe(Math.abs(alphaAr) / P.alphaAr, 0.8, 1.6), etat.patinage);
      etat.glisseAv = Math.max(gAv, etat.blocage); etat.glisseAr = Math.max(gAr, etat.blocage);
      const pAv = Math.max(fzAv, 1), pAr = Math.max(fzAr, 1);
      R[0].glisse = etat.glisseAv * clamp(2 * R[0].charge / pAv, 0, 1); R[1].glisse = etat.glisseAv * clamp(2 * R[1].charge / pAv, 0, 1);
      R[2].glisse = etat.glisseAr * clamp(2 * R[2].charge / pAr, 0, 1); R[3].glisse = etat.glisseAr * clamp(2 * R[3].charge / pAr, 0, 1);
      etat.sousVirage = Math.max(0, Math.abs(alphaAv) / P.alphaAv - 1);
      etat.glisse = etat.v > 3 ? clamp(Math.max(etat.glisseAv, etat.glisseAr), 0, 1) : 0;
      // Contacts frais : l'abrasion lit exactement l'eau et la neige employées pour les forces de CE pas.
      if (B.usurePneus) B.usurePneus.pas(etat, dt, distancePneus,
        chaussee.eau, chaussee.neige);
    }

    // Volant (part de l'adhérence avant) qui tient une trajectoire de courbure kp en régime établi, à la vitesse
    // actuelle : partagé par l'IA et le guidage du clavier.
    function volantPour(etat, kp) {
      const v = Math.max(etat.v, 1), m = P.masse;
      const cap = etat.capAv > 0 ? etat.capAv : P.muPiste * (m * G * P.repartition + m * P.aero * v * v * P.aeroAvant);
      return clamp(m * v * v * kp * (BR / L) / Math.max(cap, 1), -1, 1);
    }

    function poserAttitude(etat, c, dt) {
      const e = B.circuit.echantillon(c, etat.s, LU.attitude), kA = expTauFixe(TAU.attitude, P.attitudeTau, dt);
      // sol sous la voiture, même profil que le décor : dévers sur la piste, vibreur, accotement à 2 %
      const w = c.largeur / 2, ad = Math.abs(etat.d);
      const voieStand = ad > w && B.circuit.surVoieStands(c, etat.s, etat.d);
      etat.vibreur=!voieStand&&ad>w&&ad<=w+P.largeurVibreur&&B.circuit.vibreurA(c,etat.s,etat.d<0?-1:1);
      etat.surface=c.rallye && B.rallye.surTerre(c,etat.s,etat.d)?'terre':ad<=w||voieStand?'piste':etat.vibreur?'vibreur':'herbe';
      etat.y = e.y - clamp(etat.d, -w, w) * Math.tan(e.devers);
      if (!voieStand && ad > w + P.largeurVibreur) etat.y -= 0.015 + 0.02 * (ad - w - P.largeurVibreur);
      else if (!voieStand && ad > w) etat.y += (etat.vibreur ? 0.05 : -0.015) * (ad - w) / P.largeurVibreur;
      // petit bond au départ d'une dérive
      if (etat.bondT > 0) {
        etat.bondT = Math.max(0, etat.bondT - dt);
        const t = 1 - etat.bondT / P.deriveBondDuree;
        etat.bond = 4 * P.deriveBond * t * (1 - t);
      } else etat.bond = 0;
      etat.y += etat.bond;
      const tang = Math.atan(e.pente) + clamp(P.tangageCoef * etat.chargeX, -P.tangageMax, P.tangageMax);
      const roul = e.devers + clamp(-P.roulisCoef * etat.chargeY, -P.roulisMax, P.roulisMax);
      etat.tangage += (tang - etat.tangage) * kA;
      etat.roulis += (roul - etat.roulis) * kA;
    }

    // Volant filtré : montée un peu plus douce à haute vitesse, retour et contre-braquage vifs.
    function filtrerVolant(etat, cible, dt) {
      const x = etat.volant;
      const retour = cible * x < 0 || Math.abs(cible) < Math.abs(x);
      // la montée dépend de la vitesse : seul le retour, de constante fixe, se retient
      const k = retour ? expTauFixe(TAU.retour, P.volantRetour, dt) : expTau(P.volantMontee + P.volantMonteeV * etat.v, dt);
      etat.volant = x + (cible - x) * k;
      if (Math.abs(etat.volant) < 1e-6) etat.volant = 0;
    }

    // ---------------------------------------------------------------- Chantier 3 : vol (saut) et accident
    // Lancer un saut (petit bond ou grand arc). `o` = { grand, h, duree, tangV, roulV, pouss, omega }. Appelé par
    // contacts.js quand deux roues se frôlent. La hauteur de décollage est prise à l'état du sol du moment.
    function lancerSaut(etat, o = {}) {
      const grand = !!o.grand;
      if (etat._physx) {
        const ph = etat._physx, h = o.h != null ? o.h : grand ? P.sautH : P.bondH;
        ph.world.impulse(ph.id, [0, ph.mass * Math.sqrt(2 * G * Math.max(0, h)), 0]);
        etat.saut = { actif: true, physx: true, grand, t: 0 }; annuler(etat, []); return;
      }
      etat.saut = {
        actif: true, t: 0, grand,
        duree: o.duree || (grand ? P.sautDuree : P.bondDuree),
        h: o.h != null ? o.h : (grand ? P.sautH : P.bondH),
        ySol: etat.y, tang0: etat.tangage, roul0: etat.roulis,
        tangV: o.tangV || 0, roulV: o.roulV || 0, pouss: o.pouss || 0, contre: 0
      };
      if (o.omega) etat.omega = o.omega;
      annuler(etat, []); // plus de dérive ni de turbo pendant le vol
    }

    // Déclencher un accident : la caisse n'obéit plus, freine et revient seule sur le revêtement, puis immunité.
    function declencherAccident(etat, o = {}) {
      if(etat.recuperation)return;
      immobiliser(etat,[]);
      etat.recuperation.cause='accident';
      etat.accident={t:0,duree:P.accidentDuree,d0:etat.d,reception:!!o.reception};
    }

    // Décision David16/11 : l'impact reste visible, puis la voiture revient vite, sans gagner d'abscisse.
    function immobiliser(etat, ev) {
      etat.v=0;etat.gaz=0;etat.frein=1;etat.regime=P.ralenti;
      etat.psi=angle(etat.psi+etat.beta);etat.omega=0;etat.beta=0;etat.saut=null;etat.accident=null;etat.reparation=null;
      etat.bond=0;etat.bondT=0;etat.glisse=0;etat.immunite=0;etat.freinRecul=0;
      if(!etat.recuperation)etat.recuperation={t:0,cause:'choc'};
      annuler(etat,ev);
    }
    function replacer(etat,c) {
      const s=etat.s,distance=etat.distance,degats=etat.degats,numero=(etat.repositionnements||0)+1;
      annulerDerive(etat,true);couperTurbo(etat);
      if(degats&&B.degats)B.degats.reparerUrgence(degats);   // jouable, pas neuve : la réparation complète se fait aux stands
      Object.assign(etat,creer(s,0));etat.distance=distance;etat.degats=degats;etat.repositionnements=numero;etat.immunite=P.accidentImm;
      const q=B.circuit.echantillon(c,s,LU.replacer);etat.y=q.y;etat.tangage=Math.atan(q.pente||0);etat.roulis=q.devers||0;
      return [{type:'retour',repositionnement:true}];
    }
    function recuperer(etat,c,dt,ev) {
      etat.recuperation.t+=dt;
      if(etat.accident)etat.accident.t=etat.recuperation.t;
      if(etat.recuperation.t>=P.accidentDuree)ev.push(...replacer(etat,c));
    }

    // L'immunité protège les dégâts, pas la géométrie : rails, solides et concurrents restent présents.
    function subirChoc(etat, force, options = {}) {
      if(etat.immunite>0 || etat.recuperation)return [];
      const ev=B.degats&&etat.degats?(B.degats.choc(etat.degats,force,options)||[]):[];
      if(etat.degats&&(etat.degats.casse||B.degats.uneRouePerdue(etat.degats)))immobiliser(etat,ev);
      return ev;
    }

    // Vol : arc parabolique, tangage et roulis qui tournent, peu de direction ; à la réception, la vitesse garde
    // 100 % / 97 % / 94 % selon le contre-braquage, et au-delà d'une limite d'attitude c'est l'accident.
    function voler(etat, cmd, c, dt, ev) {
      const s = etat.saut; s.t += dt;
      // contre-braquage : on retient si le pilote braque à l'opposé de la poussée reçue (moyenne glissante sur le vol)
      const cB = s.pouss ? -Math.sign(s.pouss) * etat.volant : 0;
      s.contre += (cB - s.contre) * clamp(dt / s.duree, 0, 1);
      // en l'air, on dirige peu : le lacet pris au décollage se poursuit, le volant n'a qu'une faible emprise
      const rCible = etat.volant * P.volBraquage * (etat.v > 1 ? 0.5 : 0);
      etat.omega += (rCible - etat.omega) * (1 - Math.exp(-dt / 0.5));
      // légère traînée d'air, jamais de gain
      etat.v = Math.sign(etat.v) * Math.max(0, Math.abs(etat.v) - P.volTrainee * etat.v * etat.v * dt);
      // cinématique de Frenet, comme au sol, pour que cap et position restent continus
      const e = B.circuit.echantillon(c, etat.s, LU.vol), k = e.courbure;
      const den = Math.max(1 - k * etat.d, 0.1);
      const psiV = angle(e.cap - etat.beta);
      const dsdt = etat.v * Math.cos(psiV) / den;
      if (c.ouvert) {
        const sNew = etat.s + etat.v * Math.cos(etat.psi) / den * dt;
        if (sNew <= 0) { etat.s = 0; if (etat.v < 0) etat.v = 0; }
        else if (sNew >= c.longueur) { etat.s = c.longueur; if (etat.v > 0) etat.v = 0; }
        else etat.s = sNew;
      } else {
        etat.s = ramener(etat.s + etat.v * Math.cos(etat.psi) / den * dt, c.longueur);
      }
      etat.d += etat.v * Math.sin(etat.psi) * dt;
      etat.psi = angle(etat.psi + etat.omega * dt);
      // hauteur et attitude
      const p = clamp(s.t / s.duree, 0, 1);
      etat.y = s.ySol + s.h * 4 * p * (1 - p);
      etat.tangage = s.tang0 + s.tangV * s.t;
      etat.roulis = s.roul0 + s.roulV * s.t;
      if (s.t < s.duree) return;
      // réception
      if (Math.abs(etat.tangage) > P.sautTangLim || Math.abs(etat.roulis) > P.sautRoulLim) {
        etat.saut = null; declencherAccident(etat, { reception: true });
        ev.push({ type: 'tonneau' });
        return;
      }
      const corr = s.contre >= P.contreBon ? 1 : (s.contre <= P.contreMauvais ? 0.94 : 0.97);
      etat.v *= corr; // jamais de gain : corr ≤ 1
      etat.saut = null;
      etat.bondT = P.deriveBondDuree; // petit écrasement visuel à l'atterrissage
      ev.push({ type: 'reception', corr, force: (1 - corr) * etat.v, bon: corr >= 1, grand: s.grand });
    }

    // Recul réservé à une commande joueur explicite. Le cap reste celui de l'axe avant de la caisse,
    // v devient négative ; les normales de collision emploient toujours v*cos(psi),v*sin(psi).
    function reculer(etat,cmd,c,dt,gaz,frein,ev) {
      annuler(etat,ev);couperTurbo(etat);
      const levier = etat.boiteH;
      const autorise=cmd.marcheArriere===true;
      // En H, le sens vient du levier. Les pédales gardent leur fonction en marche arrière.
      if (levier) { const moteur = gaz * (1 - borne01(+cmd.embrayage || 0)); gaz = frein; frein = moteur; }
      const avant=etat.v;
      if (etat._physx) {
        const ph = etat._physx, u = ph.u, w = ph.w, r = etat.omega;
        etat.rapport = -1; etat.braquage = etat.volant * (cmd.directionDirecte && P.braquageVolant || P.braquageMeca);
        // Sortie du recul sur intention avant (gaz) OU relâchement. Pour le joueur, marcheArriere est
        // toujours vrai (le recul s'engage au frein maintenu à l'arrêt) : sans le gaz ici, rapport
        // resterait bloqué à -1 et le joueur ne pourrait plus accélérer après avoir reculé.
        if (!levier && u > -.04 && (gaz > 0 || !autorise)) { etat.rapport = 1; etat.freinRecul = 0; return; }
        // Frein du recul appliqué dès que le joueur demande l'avant (gaz), pas seulement au relâchement.
        const moteur = levier && gaz > 0 ? ph.mass * Math.min(P.reculFrein * gaz, Math.max(0, -u) / dt) : (autorise && gaz <= 0)
          ? -ph.mass * P.reculAcc * frein * clamp((P.reculMax + u) / .5, 0, 1)
          : ph.mass * P.reculFrein * Math.max(gaz, .5);
        const a = ph.wheelbase * (1 - ph.front), b = ph.wheelbase * ph.front, ua = Math.max(Math.abs(u), 1);
        const alphaAv = -etat.braquage - Math.atan2(w + a * r, ua), alphaAr = -Math.atan2(w - b * r, ua);
        const surface = lireChaussee(etat, c, CHAUSSEE.recul);
        for (const roue of ph.contacts) roue.capacity = capaciteRoue(etat, roue, surface);
        const av = ph.contacts[0].capacity + ph.contacts[1].capacity, ar = ph.contacts[2].capacity + ph.contacts[3].capacity;
        const fxAv = AVANT ? clamp(moteur, -2 * Math.min(ph.contacts[0].capacity, ph.contacts[1].capacity), av) : 0;
        const fxAr = AVANT ? 0 : clamp(moteur, -ar, ar), fyAr = Math.sqrt(Math.max(0, ar * ar - fxAr * fxAr)) * pneu(alphaAr / P.alphaAr);
        const fyAv = Math.sqrt(Math.max(0, av * av - fxAv * fxAv)) * pneu(alphaAv / P.alphaAv), cd = Math.cos(etat.braquage), sd = Math.sin(etat.braquage);
        ph.forces.avant[0] = fxAv * cd - fyAv * sd; ph.forces.avant[1] = fxAv * sd + fyAv * cd; ph.forces.arriere[0] = fxAr; ph.forces.arriere[1] = fyAr;
        ph.forces.resistance[0] = -ph.mass * .8 * Math.sign(u); ph.controle = true;
        etat.regime = P.ralenti + Math.abs(u) / P.reculMax * 1800; etat.glisse = 0; etat.along = moteur / ph.mass; etat.alat = (fyAv + fyAr) / ph.mass;
        for (let i = 0; i < 4; i++) { etat.roues[i].charge = ph.contacts[i].load; etat.roues[i].glisse = 0; }
        if (B.usurePneus) B.usurePneus.pas(etat, dt, etat.v * dt, surface.eau, surface.neige);
        return;
      }
      if(gaz>0 || !autorise)etat.v=Math.min(0,etat.v+P.reculFrein*Math.max(gaz,.5)*dt);
      else if(frein>0)etat.v=Math.max(-P.reculMax,etat.v-P.reculAcc*frein*dt);
      else etat.v=Math.min(0,etat.v+.8*dt);
      if(etat.v>=0){
        etat.v=0;etat.omega=0;etat.along=0;etat.alat=0;
        // Le joueur garde marcheArriere toujours vrai : seule l'intention avant (gaz) ou le relâchement
        // fait repasser en marche avant ; sinon la voiture reste bloquée en recul à l'arrêt.
        if(levier || (autorise && gaz<=0))etat.rapport=-1;
        else {etat.rapport=1;etat.freinRecul=0;}
        return;
      }
      etat.rapport=-1;etat.regime=P.ralenti+Math.abs(etat.v)/P.reculMax*1800;
      const q=B.circuit.echantillon(c,etat.s,LU.reculA),body=q.cap+etat.psi+etat.beta;
      etat.braquage=etat.volant * (cmd.directionDirecte && P.braquageVolant || P.braquageMeca);etat.omega=etat.v*Math.tan(etat.braquage)/L;
      const rel=angle(body-q.cap),ds=etat.v*Math.cos(rel)/Math.max(.1,1-q.courbure*etat.d)*dt;
      if (c.ouvert) {
        const sNew = etat.s + ds;
        if (sNew <= 0) { etat.s = 0; if (etat.v < 0) etat.v = 0; }
        else if (sNew >= c.longueur) { etat.s = c.longueur; if (etat.v > 0) etat.v = 0; }
        else etat.s = sNew;
      } else etat.s=ramener(etat.s+ds,c.longueur);
      etat.d+=etat.v*Math.sin(rel)*dt;etat.distance+=ds;
      etat.psi=angle(body+etat.omega*dt-B.circuit.echantillon(c,etat.s,LU.reculB).cap);etat.beta=0;
      etat.along=(etat.v-avant)/dt;etat.alat=etat.v*etat.omega;etat.glisse=0;
      const kc=expTauFixe(TAU.charge,P.chargeTau,dt);
      etat.chargeX+=(etat.along-etat.chargeX)*kc;etat.chargeY+=(etat.alat-etat.chargeY)*kc;
      const distancePneus = etat.v * dt;
      heurterGlissiere(etat,c,dt,ev);
      if (B.usurePneus) {
        // Le recul ne calcule pas les contacts dynamiques de rouler. Ne pas réemployer leurs anciennes charges
        // ou glisses : contacts statiques visuels explicites, surface relue sans muter la physique.
        const ad = Math.abs(etat.d), demi = c.largeur / 2;
        const surface = ad <= demi || B.circuit.surVoieStands(c, etat.s, etat.d) ? 'piste' : ad <= demi + P.largeurVibreur && B.circuit.vibreurA(c, etat.s, etat.d < 0 ? -1 : 1) ? 'vibreur' : 'herbe';
        const chaussee = B.chaussee.lire(c, etat.s, undefined, CHAUSSEE.recul);
        B.usurePneus.pas(etat, dt, distancePneus,
          chaussee.eau, chaussee.neige, 'recul', surface);
      }
    }

    // cmd = { gaz, frein, volant, derive, haut, bas, boite, aide, guidage, marcheArriere: true uniquement pour le joueur }
    // `sortie`, facultatif : tableau d'événements de l'appelant, complété (jamais vidé) et rendu au lieu d'un neuf ;
    // la course y verse directement ceux de ses douze voitures à chaque pas.
    function pas(etat, cmd, c, dt, retenue = false, sortie) {
      const ev=sortie||[];
      if(!etat.recuperation&&(etat.accident||etat.reparation||(etat.degats&&(etat.degats.casse||B.degats?.uneRouePerdue(etat.degats)))))immobiliser(etat,ev);
      if(etat.recuperation){recuperer(etat,c,dt,ev);return ev;}
      const seuilPedales = 0.06;
      const gazBrut = cmd.gaz, freinBrut = cmd.frein;
      const gaz = gazBrut <= seuilPedales ? 0 : borne01(gazBrut);
      const frein = freinBrut <= seuilPedales ? 0 : borne01(freinBrut);
      const aide=borne01(cmd.aide),guidage=borne01(cmd.guidage);
      const direct = Number.isInteger(cmd.rapportDirect) && cmd.boite === 'manuelle';
      if (!direct && etat.boiteH && etat.rapport === 0) etat.rapport = 1;
      if (direct || etat.boiteH) etat.boiteH = direct;
      if (direct) {
        const choix = cmd.rapportDirect, vitesse = etat._physx ? etat._physx.u : etat.v;
        const refus = choix < -1 || choix > NR || (choix === -1 && vitesse > .35) ||
          (choix > 0 && (vitesse < -.35 || regimeBrut(Math.abs(vitesse), P.vitessePointe[choix-1]) >= P.rupteur));
        const cible = refus ? 0 : choix;
        if (cible !== etat.rapport && (cible === 0 || cmd.embrayage == null || cmd.embrayage >= .6))
          changer(etat, cible - etat.rapport, ev);
      }
      etat.gaz=gaz;etat.frein=frein;
      if (cmd.directionDirecte) etat.volant = clamp(+cmd.volant || 0, -1, 1);
      else filtrerVolant(etat,clamp(+cmd.volant||0,-1,1),dt);
      if(etat.immunite>0)etat.immunite=Math.max(0,etat.immunite-dt);
      if(!etat._physx&&etat.saut&&etat.saut.actif){voler(etat,cmd,c,dt,ev);heurterGlissiere(etat,c,dt,ev,true);return ev;}
      if(retenue){const selection=etat.rapport;etat.freinRecul=0;retenir(etat,gaz,dt,ev);if(direct)etat.rapport=selection;}
      else if((!direct&&!etat._physx&&etat.v<0)||etat.rapport===-1)reculer(etat,cmd,c,dt,gaz,frein,ev);
      else if(!direct&&cmd.marcheArriere===true&&etat.v<=.05&&frein>.5&&gaz<.01){
        etat.v=0;etat.omega=0;etat.psi=angle(etat.psi+etat.beta);etat.beta=0;etat.freinRecul+=dt;
        if(etat.freinRecul>=P.reculAttente){etat.rapport=-1;reculer(etat,cmd,c,dt,gaz,frein,ev);}
      } else {etat.freinRecul=0;rouler(etat,cmd,c,dt,gaz,frein,aide,guidage,ev);}
      if(!etat._physx&&!etat.recuperation)poserAttitude(etat,c,dt);
      return ev;
    }

    return Object.freeze({ P, PNEUS, adherencePneus, adherenceVoiture, pneusConseilles, eauSurPiste, creer, pas, annulerDerive, couperTurbo, cap, kmh, couple, limiteCote, braquageMax, volantPour, capaciteLaterale, capaciteRoue, pneu, lancerSaut, declencherAccident, subirChoc, replacer });
  }

  const MONOPLACE = fabriquer(PARAMS), GTI = fabriquer(PARAMS_205);
  // modèle d'un état de voiture (etat.vehicule), d'un nom de véhicule ('205'), sinon celui de la monoplace
  const modele = x => (x === '205' || (x && x.vehicule === '205')) ? GTI : MONOPLACE;
  B.conduite = {
    lireChaussee,
    PARAMS, PARAMS_205, PNEUS: MONOPLACE.PNEUS, modele, params: x => modele(x).P,
    adherencePneus: MONOPLACE.adherencePneus, pneusConseilles: MONOPLACE.pneusConseilles, eauSurPiste: MONOPLACE.eauSurPiste,
    cap: MONOPLACE.cap, kmh: MONOPLACE.kmh, limiteCote: MONOPLACE.limiteCote,
    // la 205 porte son véhicule dans son état (etat.vehicule) ; la monoplace n'en porte pas
    creer: (s, d, vehicule) => modele(vehicule).creer(s, d),
    pas: (etat, cmd, c, dt, retenue, sortie) => modele(etat).pas(etat, cmd, c, dt, retenue, sortie),
    adherenceVoiture: (etat, surface) => modele(etat).adherenceVoiture(etat, surface),
    annulerDerive: (etat, doux) => modele(etat).annulerDerive(etat, doux),
    couperTurbo: etat => modele(etat).couperTurbo(etat),
    couple: (r, vehicule) => modele(vehicule).couple(r),
    braquageMax: (v, vehicule) => modele(vehicule).braquageMax(v),
    volantPour: (etat, kp) => modele(etat).volantPour(etat, kp),
    capaciteLaterale: (v, vehicule) => modele(vehicule).capaciteLaterale(v),
    capaciteRoue: (etat, roue, chaussee, facteurArriere) => modele(etat).capaciteRoue(etat, roue, chaussee, facteurArriere),
    pneu: (x, vehicule) => modele(vehicule).pneu(x),
    lancerSaut: (etat, o) => modele(etat).lancerSaut(etat, o),
    declencherAccident: (etat, o) => modele(etat).declencherAccident(etat, o),
    subirChoc: (etat, force, options) => modele(etat).subirChoc(etat, force, options),
    replacer: (etat, c) => modele(etat).replacer(etat, c)
  };
})(globalThis.BITUME = globalThis.BITUME || {});
