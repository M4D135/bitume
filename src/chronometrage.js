// BITUME : chronométrage façon retransmission télévisée.
// David, 29/11/2026, sur la photo d'une séance qualificative télévisée : « inspire toi de ce gui pour notre jeu ».
// Le tour est coupé en trois secteurs aux limites du circuit, celles que les portiques affichent (à défaut, au tiers
// et aux deux tiers de sa longueur comptée depuis la ligne). Chaque secteur bouclé prend une couleur : violet, meilleur temps de la séance ; vert, meilleur temps du pilote ; jaune, plus
// lent ; invalide, tour non homologué (replacement, accident). Des boucles de chronométrage tous les ~100 m relèvent
// l'heure de passage de chaque voiture : l'écart entre deux voitures est la différence de leurs heures à la même
// boucle, comme sur un vrai circuit, et non une distance divisée par une vitesse de référence ; il change par crans, à
// chaque boucle, au lieu de trembler à chaque image.
// Affichage seulement : rien ici ne change la conduite, le classement, les tours comptés ni le réseau. course.js
// appelle ce module à chaque pas (avancer), à chaque tour bouclé (ligne) et à chaque replacement ; sans lui (essais
// Node qui ne le chargent pas), la course tourne à l'identique. Module pur, sans DOM.
(function (B) {
  'use strict';

  const COULEURS = Object.freeze({ aucune: 0, jaune: 1, vert: 2, violet: 3, invalide: 4 });
  const AUCUNE = 0, JAUNE = 1, VERT = 2, VIOLET = 3, INVALIDE = 4;
  const ECART_BOUCLES = 100;                     // m entre deux boucles de chronométrage
  const BORNES = Object.freeze([1 / 3, 2 / 3]);  // fins des secteurs 1 et 2, en part du tour
  // Passages marquants, lus par l'affichage : fin du secteur 1, du secteur 2, tour bouclé
  const PASSAGES = Object.freeze({ secteur1: 0, secteur2: 1, tour: 2 });

  // nb : voitures (identifiants 0 à nb − 1) ; L : longueur du tour (m). attendre : le premier tour chronométré part
  // de la ligne (chrono, tour lancé) au lieu du vert (course, départ arrêté derrière la ligne). limites : fins des
  // secteurs 1 et 2 comptées depuis la ligne (celles du circuit, que les portiques affichent) ; à défaut, le tiers et
  // les deux tiers du tour.
  function creer(nb, L, attendre = false, limites = null) {
    const n = Math.max(12, Math.round(L / ECART_BOUCLES));
    const bornes = limites && limites.length === 2 && limites[0] > 0 && limites[1] > limites[0] && limites[1] < L
      ? [limites[0], limites[1]] : BORNES.map(f => f * L);
    return {
      nb, L, n, pas: L / n, bornes,
      // tour en cours : borne attendue (0, 1, puis 2 = la ligne ; −1 = aucun tour chronométré), cumuls aux bornes,
      // temps et couleurs des secteurs
      prochain: new Int8Array(nb).fill(attendre ? -1 : 0),
      cumuls: new Float64Array(nb * 2).fill(NaN), secteurs: new Float64Array(nb * 3).fill(NaN), couleurs: new Uint8Array(nb * 3),
      // meilleurs du pilote : secteurs, et cumuls de son meilleur tour
      persoSecteurs: new Float64Array(nb * 3).fill(Infinity), persoCumuls: new Float64Array(nb * 2).fill(NaN),
      // dernier tour bouclé : temps, secteurs, couleurs, couleur du tour, heure de la ligne
      dernierTemps: new Float64Array(nb).fill(NaN), dernierSecteurs: new Float64Array(nb * 3).fill(NaN),
      dernierCouleurs: new Uint8Array(nb * 3), couleurTour: new Uint8Array(nb), tFin: new Float64Array(nb).fill(-Infinity),
      // dernier passage marquant de chaque voiture (compteur, nature, heure, cumul ou temps du tour, référence de la
      // séance au même point et son détenteur, couleur, tour) : de quoi peindre le cartouche d'écart
      nPassages: new Uint32Array(nb), passage: new Int8Array(nb).fill(-1), tPassage: new Float64Array(nb).fill(-Infinity),
      tempsPassage: new Float64Array(nb).fill(NaN), refPassage: new Float64Array(nb).fill(NaN),
      detenteurPassage: new Int16Array(nb).fill(-1), couleurPassage: new Uint8Array(nb), tourPassage: new Int32Array(nb),
      // meilleurs de la séance
      meilleursSecteurs: new Float64Array(3).fill(Infinity), detenteursSecteurs: new Int16Array(3).fill(-1),
      meilleurTour: Infinity, detenteurTour: -1, cumulsMeilleur: new Float64Array(2).fill(NaN),
      // boucles : heure du dernier passage de chaque voiture à chaque boucle, pour ses deux derniers tours (pair et
      // impair, d'après le nombre de passages de ligne), et le tour où il a eu lieu
      boucles: new Float64Array(nb * 2 * n).fill(NaN), toursBoucles: new Int32Array(nb * 2 * n).fill(-1),
      derniere: new Int32Array(nb).fill(-1), tDerniere: new Float64Array(nb).fill(NaN)
    };
  }

  function couleurSecteur(T, id, k, temps, valide) {
    if (!valide || !(temps > 0)) return INVALIDE;
    const i = id * 3 + k;
    let couleur = JAUNE;
    if (temps < T.persoSecteurs[i]) { T.persoSecteurs[i] = temps; couleur = VERT; }
    if (temps < T.meilleursSecteurs[k]) { T.meilleursSecteurs[k] = temps; T.detenteursSecteurs[k] = id; couleur = VIOLET; }
    return couleur;
  }
  function marquer(T, id, quoi, t, temps, ref, detenteur, couleur, tour) {
    T.nPassages[id]++; T.passage[id] = quoi; T.tPassage[id] = t; T.tempsPassage[id] = temps;
    T.refPassage[id] = ref; T.detenteurPassage[id] = Number.isFinite(ref) ? detenteur : -1;
    T.couleurPassage[id] = couleur; T.tourPassage[id] = tour;
  }
  function nouveauTour(T, id) {
    T.prochain[id] = 0;
    T.cumuls[id * 2] = T.cumuls[id * 2 + 1] = NaN;
    for (let k = 0; k < 3; k++) { T.secteurs[id * 3 + k] = NaN; T.couleurs[id * 3 + k] = AUCUNE; }
  }
  // fin du secteur k (0 ou 1) franchie à l'heure t
  function borne(T, v, k, t) {
    const id = v.id, cumul = t - v.debutTour, temps = k === 0 ? cumul : cumul - T.cumuls[id * 2];
    T.cumuls[id * 2 + k] = cumul; T.secteurs[id * 3 + k] = temps;
    const couleur = couleurSecteur(T, id, k, temps, v.tourValide !== false);
    T.couleurs[id * 3 + k] = couleur;
    marquer(T, id, k, t, cumul, T.cumulsMeilleur[k], T.detenteurTour, couleur, v.tours + 1);
    T.prochain[id] = k + 1;
  }
  function boucle(T, id, tour, k, t) {
    const slot = (id * 2 + (tour & 1)) * T.n + k;
    T.boucles[slot] = t; T.toursBoucles[slot] = tour;
    T.derniere[id] = tour * T.n + k; T.tDerniere[id] = t;
  }

  // Un pas de simulation d'une voiture sur circuit fermé, après le compte des passages de ligne du même pas.
  // a, b : abscisses depuis la ligne avant et après le pas ; t0, dt : début et durée du pas (temps de course).
  function avancer(T, v, a, b, t0, dt) {
    if (v.fini || v.abandon || !(v.passages >= 0)) return;
    const L = T.L, id = v.id;
    if (a > .75 * L && b < .25 * L) {
      // ligne franchie dans le pas (même heure interpolée que passageLigne) : boucle 0 du tour qui commence
      boucle(T, id, v.passages, 0, t0 + dt * (L - a) / (L - a + b));
      return;
    }
    if (!(b > a) || b - a > .25 * L) return;   // arrêt, recul, ou saut (replacement)
    const k = T.prochain[id];
    if (k === 0 || k === 1) {
      const s = T.bornes[k];
      if (a < s && b >= s) borne(T, v, k, t0 + dt * (s - a) / (b - a));
    }
    const kb = Math.floor(b / T.pas);
    if (kb > Math.floor(a / T.pas) && kb < T.n) boucle(T, id, v.passages, kb, t0 + dt * (kb * T.pas - a) / (b - a));
  }

  // Tour bouclé (passageLigne de course.js, après la mise à jour de v.tours et de v.meilleur). temps : temps du tour ;
  // valide : tour homologué ; meilleurPerso : meilleur tour du pilote.
  function ligne(T, v, t, temps, valide, meilleurPerso) {
    const id = v.id, k = T.prochain[id];
    // boucle de la ligne : avancer la relève aussi, sauf au drapeau (la voiture finie ne passe plus par avancer) ;
    // l'écart à l'arrivée est ainsi celui des heures de passage sur la ligne
    boucle(T, id, v.passages, 0, t);
    if (k < 0) return;
    // troisième secteur : le reste du tour, si les deux bornes ont été franchies dans l'ordre
    if (k === 2) {
      const temps3 = temps - T.cumuls[id * 2 + 1];
      T.secteurs[id * 3 + 2] = temps3;
      T.couleurs[id * 3 + 2] = couleurSecteur(T, id, 2, temps3, valide);
    } else for (let i = k; i < 3; i++) T.couleurs[id * 3 + i] = INVALIDE;
    const ref = T.meilleurTour, detenteur = T.detenteurTour;
    let couleur = INVALIDE;
    if (valide) {
      couleur = meilleurPerso ? VERT : JAUNE;
      if (meilleurPerso) { T.persoCumuls[id * 2] = T.cumuls[id * 2]; T.persoCumuls[id * 2 + 1] = T.cumuls[id * 2 + 1]; }
      if (temps < T.meilleurTour) {
        T.meilleurTour = temps; T.detenteurTour = id; couleur = VIOLET;
        T.cumulsMeilleur[0] = T.cumuls[id * 2]; T.cumulsMeilleur[1] = T.cumuls[id * 2 + 1];
      }
    }
    T.dernierTemps[id] = temps; T.couleurTour[id] = couleur; T.tFin[id] = t;
    for (let i = 0; i < 3; i++) { T.dernierSecteurs[id * 3 + i] = T.secteurs[id * 3 + i]; T.dernierCouleurs[id * 3 + i] = T.couleurs[id * 3 + i]; }
    marquer(T, id, PASSAGES.tour, t, temps, Number.isFinite(ref) ? ref : NaN, detenteur, couleur, v.tours);
    nouveauTour(T, id);
  }

  // Chrono : premier passage de ligne, le tour lancé commence.
  function depart(T, v) { nouveauTour(T, v.id); }

  // Voiture replacée (accident, retour manuel) à l'abscisse b : course.js déclasse le tour ; les bornes sautées en
  // avant le sont aussi, pour que la suite du tour reste comptée dans l'ordre.
  function replacer(T, v, b) {
    const id = v.id;
    let k = T.prochain[id];
    if (k < 0) return;
    while (k < 2 && b >= T.bornes[k]) {
      T.couleurs[id * 3 + k] = INVALIDE; T.secteurs[id * 3 + k] = NaN; T.cumuls[id * 2 + k] = NaN; k++;
    }
    T.prochain[id] = k;
  }

  // Heure de passage de la voiture id à la boucle d'indice absolu idx (tour × n + boucle), NaN si elle est inconnue.
  function heure(T, id, idx) {
    if (!(idx >= 0)) return NaN;
    const tour = Math.floor(idx / T.n), k = idx - tour * T.n, slot = (id * 2 + (tour & 1)) * T.n + k;
    return T.toursBoucles[slot] === tour ? T.boucles[slot] : NaN;
  }
  // Écart de la voiture « derriere » sur la voiture « devant », relevé à la dernière boucle franchie par « derriere » :
  // en secondes (sortie.temps, sortie.tours = 0), ou en tours de retard (sortie.tours ≥ 1, temps NaN). temps NaN et
  // tours 0 : pas encore de boucle commune (« devant » vient d'être dépassée, ou départ).
  function ecart(T, devant, derriere, sortie = {}) {
    const idx = T.derniere[derriere], idxD = T.derniere[devant];
    sortie.temps = NaN; sortie.tours = 0;
    if (idx < 0 || idxD < 0) return sortie;
    if (idxD - idx >= T.n) { sortie.tours = Math.floor((idxD - idx) / T.n); return sortie; }
    sortie.temps = T.tDerniere[derriere] - heure(T, devant, idx);
    return sortie;
  }

  B.chronometrage = Object.freeze({ creer, avancer, ligne, depart, replacer, heure, ecart, COULEURS, PASSAGES, ECART_BOUCLES, BORNES });
})(globalThis.BITUME = globalThis.BITUME || {});
