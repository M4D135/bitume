// Instrumentation de l'outil de banc, exécutée avant le document : aucun module du jeu n'est remplacé.
// Ces fonctions sont sérialisées pour Page.addScriptToEvaluateOnNewDocument / Runtime.evaluate.
export function installerPassageDetectionBanc() {
  const cle = '__BITUME_BANC_DETECTION__';
  if (globalThis[cle]) return;
  const etat = { installe: true, actif: true, apparitions: 0, clics: 0, origines: [], arret: null };
  let panneauOuvert = false, panneauClique = null;
  const auTitre = () => document.getElementById('jeu')?.dataset.ecran === 'titre';
  const arreter = motif => {
    if (!etat.actif) return;
    observateur.disconnect(); etat.actif = false; etat.arret = motif;
  };
  const passer = origine => {
    if (!etat.actif) return false;
    if (auTitre()) { arreter('titre'); return false; }
    const boite = document.getElementById('autodetection');
    if (!boite || boite.hidden) { panneauOuvert = false; panneauClique = null; return false; }
    if (!panneauOuvert) { etat.apparitions++; panneauOuvert = true; }
    const bouton = document.getElementById('detection-annuler');
    if (!bouton || bouton.disabled || panneauClique === boite) return false;
    // Le panneau est hidden dans le gabarit. Le jeu installe ce listener avant
    // setTimeout(demarrer, 20), puis retire hidden lorsqu'il lance la détection.
    // Ne pas attendre BITUME_JEU : il n'est publié qu'après cette détection.
    panneauClique = boite;
    bouton.click(); etat.clics++; etat.origines.push(origine);
    return true;
  };
  const observateur = new MutationObserver(() => passer('observateur'));
  globalThis[cle] = { etat, passer, arreter };
  observateur.observe(document, { subtree: true, childList: true, attributes: true,
    attributeFilter: ['hidden', 'data-ecran', 'disabled'] });
  passer('installation');
}

export function releverDetectionBanc() {
  const cleCache = globalThis.BITUME?.autoconfig?.CLE || 'bitume.detection.v1';
  let cache = null, erreurCache = null;
  try {
    const texte = localStorage.getItem(cleCache);
    cache = texte === null ? null : JSON.parse(texte);
  } catch (e) { erreurCache = e?.name || 'Erreur de lecture'; }
  const boite = document.getElementById('autodetection');
  return {
    observateur: globalThis.__BITUME_BANC_DETECTION__ ? { ...globalThis.__BITUME_BANC_DETECTION__.etat,
      origines: [...globalThis.__BITUME_BANC_DETECTION__.etat.origines] } : null,
    panneau: boite ? { visible: !boite.hidden, progression: document.getElementById('detection-progres')?.value ?? null,
      texte: document.getElementById('detection-texte')?.textContent || null } : null,
    etatAffiche: document.getElementById('r-detection-etat')?.textContent || null,
    cleCache, cache, erreurCache,
    resultatExposeParCache: cache ? { statut: cache.statut ?? null, motif: cache.motif ?? null,
      selection: cache.selection ?? null, methode: cache.methode ?? null,
      performancesMesurees: cache.performancesMesurees ?? null } : null,
  };
}

export function releverProfilBanc() {
  const jeu = globalThis.BITUME_JEU;
  if (!jeu) return null;
  // À lire immédiatement après banc(), avant sa promesse : sa résolution restaure
  // les réglages du menu et ne représente donc plus le profil de la course mesurée.
  return JSON.parse(JSON.stringify({ gpuModeste: jeu.gpuModeste, profil: jeu.profil,
    palier: jeu.palier, ancre: jeu.ancre }));
}
