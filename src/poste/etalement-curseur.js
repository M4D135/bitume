(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Révélation horizontale d'une valeur normalisée [0, 1]. Les temps sont
  // exprimés en ms depuis l'appui, non depuis une horloge interne.
  const dureeMs = 150;
  const borner = v => typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
  const appuye = t => typeof t === 'number' && Number.isFinite(t) && t >= 0;
  const temps = t => appuye(t) ? Math.min(t, dureeMs) : 0;
  // Infinity (ou omission) signifie que le bouton est encore tenu. Un temps
  // de relâchement invalide est traité comme une annulation immédiate.
  const instantRelachement = r => r === undefined || r === Infinity ? dureeMs : temps(r);

  function annulee(t, relachement) {
    const r = instantRelachement(relachement);
    return appuye(t) && r < dureeMs && temps(t) >= r;
  }

  function validee(t, relachement) {
    return temps(t) === dureeMs && instantRelachement(relachement) === dureeMs;
  }

  // Le moteur peut distinguer la couche provisoire de la valeur confirmée.
  function enCours(t, relachement) {
    return appuye(t) && !annulee(t, relachement) && !validee(t, relachement);
  }

  function progression(t, relachement) {
    if (annulee(t, relachement)) return 0;
    const u = temps(t) / dureeMs;
    // Hermite cubique : tangentes horizontales aux deux extrémités.
    // Calcul symétrique près de 1 : aucun dépassement dû aux arrondis.
    const v = u <= .5 ? u : 1 - u;
    const q = v * v * (3 - 2 * v);
    return u <= .5 ? q : 1 - q;
  }

  function valeur(initiale, cible, t, relachement) {
    // Révélation depuis le bord gauche, y compris pour une cible inférieure
    // à la valeur précédente. Après annulation, cette dernière est restaurée.
    if (!appuye(t) || annulee(t, relachement)) return borner(initiale);
    return borner(cible) * progression(t, relachement);
  }

  function valeurConfirmee(initiale, cible, t, relachement) {
    return validee(t, relachement) ? borner(cible) : borner(initiale);
  }

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const initiale = borner(o.initiale), cible = borner(o.cible === undefined ? 1 : o.cible);
    // Aucun objet, tableau, fermeture ou état mutable créé lors d'un appel
    // par image. Un nouvel appui crée une instance avec ses propres valeurs.
    return Object.freeze({
      dureeMs, initiale, cible, progression, annulee, validee, enCours,
      valeur: (t, r) => valeur(initiale, cible, t, r),
      valeurConfirmee: (t, r) => valeurConfirmee(initiale, cible, t, r)
    });
  }

  B.poste['etalement-curseur'] = {
    dureeMs, creer, progression, annulee, validee, enCours, valeur, valeurConfirmee
  };
})(globalThis.BITUME = globalThis.BITUME || {});
