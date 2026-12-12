// Protocole et verdicts purs. Le transport et le jeu restent dans les outils existants.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { comparerSequences } from '../visuel-images.mjs';

export const PROTOCOLE = Object.freeze({
  id: 'longues-ombres', version: 1, circuitId: 'forets-du-pacifique', vehicule: 'monoplace',
  departs: [800, 5200], graine: 17017, vitesse: 44,
  conditions: ['sec-cockpit', 'sec-poursuite', 'pluie-cockpit', 'pluie-poursuite'],
  portee: 'Deux sous-séquences du circuit pilote ; ni un tour complet ni la totalité du catalogue.',
  horloges: { visuel: 'raf-commande', cadence: 'raf-reel', endurance: 'raf-reel' }
});

// Le profil standard garde les options historiques. Le chemin logiciel fenêtré est
// réservé aux images : son instrumentation ne constitue pas un banc de cadence.
export const PROFILS_CAPTURE = Object.freeze({
  standard: Object.freeze({}),
  'fenetre-blit': Object.freeze({ angle: 'swiftshader', fenetre: true,
    configurationPresentation: 'swiftshader-vulkan-blit', diagnosticWebGPU: true,
    attendreGPUParPas: false, preuveToileParImage: true })
});

export function canonique(v) {
  if (Array.isArray(v)) return '[' + v.map(canonique).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonique(v[k])).join(',') + '}';
  return JSON.stringify(v);
}
export const empreinte = v => createHash('sha256').update(canonique(v)).digest('hex');

export function optionsParcours(argv) {
  const a = {}, noms = new Set(['url', 'html', 'sortie', 'mode', 'chrome', 'angle', 'fenetre', 'taille', 'qualite', 'nature',
    'departs', 'conditions', 'images', 'pas', 'chauffe-images', 'duree', 'chauffe', 'cycles', 'attendre', 'reference', 'axe', 'p95', 'pire', 'profil-capture']);
  for (let i = 0; i < argv.length; i += 2) {
    if (['--help', '-h'].includes(argv[i])) return { aide: true };
    const nom = argv[i].replace(/^--/, '');
    if (!argv[i].startsWith('--') || !noms.has(nom) || a[nom] !== undefined || argv[i + 1] === undefined || argv[i + 1].startsWith('--'))
      throw new Error('Option inconnue, répétée ou sans valeur : ' + argv[i]);
    a[nom] = argv[i + 1];
  }
  if ((!a.url && !a.html) || (a.url && a.html) || !a.sortie) throw new Error('--html (ou --url file://) et --sortie sont nécessaires');
  const url = a.url ? new URL(a.url) : pathToFileURL(path.resolve(a.html));
  if (url.protocol !== 'file:' || (url.hostname && url.hostname !== 'localhost')) throw new Error('Page locale file:// requise, aucun serveur ni accès distant');
  // fileURLToPath refuse aussi les séparateurs encodés et les hôtes distants.
  const html = fileURLToPath(url);
  if (!existsSync(html)) throw new Error('Page HTML absente : ' + html);
  const nombre = (nom, defaut, min, max, entier = false) => {
    const n = Number(a[nom] ?? defaut);
    if (!Number.isFinite(n) || n < min || n > max || (entier && !Number.isInteger(n))) throw new Error('Valeur invalide : --' + nom);
    return n;
  };
  const choix = (nom, defaut, valeurs) => {
    const v = a[nom] ?? defaut;
    if (!valeurs.includes(v)) throw new Error('Valeur invalide : --' + nom);
    return v;
  };
  const taille = (a.taille || '960,540').split(/[x,]/).map(Number);
  if (taille.length !== 2 || taille.some(n => !Number.isInteger(n) || n < 240 || n > 4096)) throw new Error('Taille attendue : largeur,hauteur (240..4096)');
  const departs = (a.departs || PROTOCOLE.departs.join(',')).split(',').map(Number);
  if (!departs.length || departs.length > 8 || departs.some(n => !Number.isFinite(n) || n < 0 || n > 10000) || new Set(departs).size !== departs.length)
    throw new Error('--departs : 1 à 8 abscisses distinctes entre 0 et 10000 m');
  const conditions = (a.conditions || PROTOCOLE.conditions.join(',')).split(',');
  if (!conditions.length || conditions.some(c => !PROTOCOLE.conditions.includes(c)) || new Set(conditions).size !== conditions.length)
    throw new Error('--conditions : couples sec/pluie-cockpit/poursuite distincts');
  const o = {
    url: url.href, html, sortie: path.resolve(a.sortie), mode: choix('mode', 'tout', ['visuel', 'cadence', 'endurance', 'tout']),
    chrome: a.chrome || process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome'),
    angle: choix('angle', 'swiftshader', ['swiftshader', 'native']), fenetre: choix('fenetre', 'non', ['oui', 'non']) === 'oui', taille,
    profilCapture: choix('profil-capture', 'standard', Object.keys(PROFILS_CAPTURE)),
    qualite: choix('qualite', 'medium', ['low', 'medium', 'high']),
    nature: choix('nature', 'origine', ['origine', 'clairieres', 'sous-bois', 'prairie-fleurie', 'longues-ombres']),
    departs, conditions, images: nombre('images', 48, 3, 1000, true), pas: nombre('pas', .05, 1 / 240, .1),
    chauffeImages: nombre('chauffe-images', 4, 0, 240, true), duree: nombre('duree', 20, 1, 3600), chauffe: nombre('chauffe', 2, 0, 60),
    cycles: nombre('cycles', 3, 2, 30, true), attendre: nombre('attendre', 120000, 1000, 300000),
    reference: a.reference ? path.resolve(a.reference) : null, axe: choix('axe', 'aucun', ['aucun', 'nature']),
    seuils: { p95: nombre('p95', 1000 / 60, 1, 1000), pire: nombre('pire', 50, 1, 10000) }
  };
  if (o.profilCapture !== 'standard') {
    if (o.mode !== 'visuel') throw new Error('--profil-capture fenetre-blit exige --mode visuel ; aucune cadence qualifiée');
    if (a.angle !== undefined && a.angle !== 'swiftshader' || a.fenetre !== undefined && a.fenetre !== 'oui')
      throw new Error('--profil-capture fenetre-blit exige SwiftShader dans une fenêtre ; options contradictoires');
    Object.assign(o, PROFILS_CAPTURE[o.profilCapture]);
  }
  if (o.axe !== 'aucun' && !o.reference) throw new Error('--axe exige --reference ; toute variation comparée doit être déclarée');
  return o;
}

export function creerPlan(o, catalogue) {
  const index = catalogue.findIndex(c => c.id === PROTOCOLE.circuitId);
  if (index < 0) throw new Error('Circuit pilote absent du catalogue : ' + PROTOCOLE.circuitId);
  return o.departs.flatMap(depart => o.conditions.map(condition => {
    const [meteo, vue] = condition.split('-');
    return { id: 's' + String(depart).replace('.', '_') + '-' + condition, circuitId: PROTOCOLE.circuitId,
      vehicule: PROTOCOLE.vehicule, reference: { circuit: index, graine: PROTOCOLE.graine, depart,
        qualite: o.qualite, nature: o.nature, mode: 'solo', meteo, vue, retro: 'oui', moment: 'jour', saison: 'ete',
        vitesse: PROTOCOLE.vitesse, pilote: true, difficulte: 1, tours: 99, decor: 'enrichi' } };
  }));
}

export function verifierReference(ref, cas) {
  const erreurs = [];
  if (!ref) return ['Référence de course absente'];
  if (ref.circuitId !== cas.circuitId) erreurs.push('Mauvais circuit : ' + ref.circuitId);
  for (const [k, attendu] of Object.entries(cas.reference)) {
    // L'indice est relatif au catalogue du build exécuté ; la direction nature est normalisée dans le jeu.
    if (k === 'circuit' || k === 'nature') continue;
    const valeur = k === 'meteo' && attendu === 'sec' ? 'soleil' : attendu;
    if (ref[k] !== valeur) erreurs.push('Réglage effectif différent : ' + k);
  }
  return erreurs;
}

export function verifierObservation(o, cas, { exigerGlaces = true } = {}) {
  if (!o) return ['Observation du jeu absente'];
  const erreurs = verifierReference(o.reference, cas);
  if (o.ecran !== 'course' || o.type !== 'course' || !['course', 'arrivee'].includes(o.phase)) erreurs.push('Mauvaise scène : ' + o.ecran + '/' + o.type + '/' + o.phase);
  if (o.essai !== true) erreurs.push('La séance ne porte pas le marqueur essai');
  if (o.vehicule !== 'monoplace') erreurs.push('Véhicule F1 non attesté');
  if (o.backend !== 'webgpu') erreurs.push('Rendu WebGPU absent');
  if (o.deviceLost || (o.errorEvents || []).length) erreurs.push('Erreur ou perte du périphérique WebGPU');
  if (!Number.isFinite(o.joueur?.s) || !Number.isFinite(o.joueur?.d) || !Number.isFinite(o.joueur?.v)) erreurs.push('Position du joueur invalide');
  if (!(o.longueur > cas.reference.depart)) erreurs.push('Abscisse de référence hors du circuit réel');
  if (!o.nature || !o.nature.attendue || !o.nature.installee || canonique(o.nature.attendue) !== canonique(o.nature.installee))
    erreurs.push('Direction nature non attestée dans le décor construit');
  if (o.nature?.signature !== o.nature?.signatureAttendue || o.nature?.signatureScene !== o.nature?.signatureAttendue || o.reference?.directionNature !== o.nature?.signatureAttendue)
    erreurs.push('Signatures nature différentes entre référence et scène');
  if (exigerGlaces && cas.reference.vue === 'cockpit' && (!o.glaces?.gauche || !o.glaces?.droite)) erreurs.push('Deux rétroviseurs cockpit non visibles');
  return erreurs;
}

const uniques = a => [...new Set(a)];
export function verifierPreuvesToile(r, attendu = r.images?.length) {
  const erreurs = [], fichiers = new Set();
  if (r.parametres?.preuveToileParImage !== true) erreurs.push('Preuve de toile par image non activée');
  if (!Number.isInteger(attendu) || attendu < 1 || r.images?.length !== attendu) erreurs.push('Nombre de preuves de toile incomplet');
  for (const [i, im] of (r.images || []).entries()) {
    const p = im.preuveToile, prefixe = 'Image ' + i + ' : ';
    if (!p) { erreurs.push(prefixe + 'preuve de toile absente'); continue; }
    if (p.valide !== true || !Array.isArray(p.erreurs) || p.erreurs.length)
      erreurs.push(prefixe + 'preuve de toile refusée');
    if (p.image !== i || !Number.isFinite(im.temps) || p.temps !== im.temps || p.horsSequence !== false || p.imageSupplementaire !== false)
      erreurs.push(prefixe + 'preuve de toile issue d’un autre pas');
    if (!p.toile?.couleurs?.length || !p.presentation?.couleurs?.length)
      erreurs.push(prefixe + 'mesures de toile ou de présentation absentes');
    if (!/^[a-f0-9]{64}$/.test(p.sha256Toile || '') || !/^[a-f0-9]{64}$/.test(p.sha256Presentation || '') ||
        !Number.isInteger(p.octetsToile) || p.octetsToile < 1 || !Number.isInteger(p.octetsPresentation) || p.octetsPresentation < 1)
      erreurs.push(prefixe + 'empreintes des PNG complets absentes');
    for (const cle of ['fichierToile', 'fichierPresentation']) {
      const nom = p[cle];
      if (typeof nom !== 'string' || !nom.endsWith('.png') || nom.includes('\\') || path.basename(nom) !== nom || fichiers.has(nom))
        erreurs.push(prefixe + 'pièce de preuve absente, réutilisée ou hors du dossier : ' + cle);
      else fichiers.add(nom);
    }
  }
  return uniques(erreurs);
}

export function jugerVisuel(r, cas, attendu, { exigerPreuveToile = r.parametres?.preuveToileParImage === true } = {}) {
  const erreurs = [...(r.erreurs || [])], alertes = r.alertes || [];
  if (r.fatal) erreurs.push(r.fatal);
  erreurs.push(...verifierReference(r.referenceJeu, cas));
  if (r.environnement?.physx?.ready !== true) erreurs.push('PhysX non prêt pendant la capture');
  if (r.horloge?.mode !== 'raf-commande') erreurs.push('Horloge de capture non déterministe');
  if (r.images?.length !== attendu) erreurs.push('Nombre de captures incomplet');
  if (exigerPreuveToile) erreurs.push(...verifierPreuvesToile(r, attendu));
  for (const [i, im] of (r.images || []).entries()) {
    erreurs.push(...verifierObservation(im.observation, cas).map(s => 'Image ' + i + ' : ' + s));
    if (!im.vues?.scene) erreurs.push('Toile principale absente image ' + i);
    if (cas.reference.vue === 'cockpit' && (!im.vues?.['glace-g'] || !im.vues?.['glace-d'])) erreurs.push('Toiles des rétroviseurs absentes image ' + i);
  }
  if ((r.images || []).length > 1) {
    const a = r.images[0].etat, b = r.images.at(-1).etat;
    if (!(b?.horloge > a?.horloge) || b?.joueurs?.[0]?.s === a?.joueurs?.[0]?.s) erreurs.push('Simulation figée ou parcours non effectué');
  }
  return { statut: erreurs.length ? 'echec' : alertes.length ? 'a-examiner' : 'sain', erreurs: uniques(erreurs),
    alertes: alertes.length, controleImageHumain: 'requis', performancesMateriellesQualifiees: false };
}

export function jugerCadence(r, cas, o) {
  const erreurs = [...(r.erreurs || [])], limites = [], b = r.banc;
  if (r.fatal) erreurs.push(r.fatal);
  if (!b) erreurs.push('Résultat du banc absent');
  erreurs.push(...verifierReference(b?.reference, cas));
  // Les toiles sont hidden dans le gabarit et ne sont posées que par le premier rendu.
  // L'identité et la santé sont obligatoires dès le départ ; les glaces après la chauffe native.
  erreurs.push(...verifierObservation(r.debut, cas, { exigerGlaces: false }));
  const apresChauffe = (r.observations || []).filter(obs => obs.apresChauffe === true);
  for (const obs of r.observations || []) erreurs.push(...verifierObservation(obs, cas, { exigerGlaces: obs.apresChauffe === true }));
  if (!apresChauffe.length) limites.push('Aucune observation de la scène après la chauffe');
  if (b?.interrompu || !b?.complete) erreurs.push('Mesure interrompue ou incomplète : ' + (b?.motifInterruption || 'aucune image'));
  if (!(b?.images > 0) || !(b?.renduPrincipal?.images > 1) || !Number.isFinite(b?.renduPrincipal?.p95)) erreurs.push('Aucune cadence de rendu exploitable');
  if (r.horloge !== 'raf-reel') erreurs.push('La cadence exige une horloge rAF réelle');
  if (r.fin?.ecran !== 'titre') erreurs.push('Retour au titre absent après le banc');
  if (r.fin?.deviceLost || r.fin?.errorEvents?.length) erreurs.push('Périphérique perdu ou en erreur en fin de cycle');
  if (r.fin?.reglagesRestaures !== true) erreurs.push('Réglages utilisateur non restaurés');
  if (r.environnement?.physx?.ready !== true) erreurs.push('PhysX non prêt pendant le banc');
  if (r.environnement?.backend !== 'webgpu' || r.environnement?.logiciel !== false ||
      !r.environnement?.gpu || /non identifi|unknown|inconnu/i.test(r.environnement.gpu))
    limites.push('Adaptateur matériel non attesté positivement');
  if (r.environnement?.logiciel || /swiftshader|llvmpipe|lavapipe|software/i.test(r.environnement?.gpu || '')) limites.push('Rendu logiciel');
  if (!o.fenetre) limites.push('Navigateur sans fenêtre : cadence de présentation matérielle non qualifiée');
  if (r.debut?.visibilite !== 'visible' || (r.observations || []).some(v => v.visibilite !== 'visible')) limites.push('Page non visible pendant la mesure');
  if ((b?.renduPrincipal?.images || 0) < 120 || (b?.duree || 0) < 10) limites.push('Échantillon trop court : au moins 10 s et 120 rendus requis pour le seuil');
  const materiel = !erreurs.length && !limites.length;
  const budgetTenu = materiel ? b.renduPrincipal.p95 <= o.seuils.p95 && b.renduPrincipal.pire <= o.seuils.pire : null;
  return { statut: erreurs.length ? 'echec' : 'sain', erreurs: uniques(erreurs), limites,
    performancesMateriellesQualifiees: materiel, budgetTenu, seuils: o.seuils,
    interpretation: 'Les intervalles rAF et les rendus principaux sont distincts. Aucun temps GPU estimé à partir du CPU.' };
}

export function resumerParcours(r) {
  const visuel = r.visuel || [], cadence = r.cadence || [];
  const panne = r.fatal || r.fatalReel || visuel.some(c => c.verdict?.statut === 'echec') || cadence.some(c => c.verdict?.statut === 'echec');
  const budgetDepasse = cadence.some(c => c.verdict?.budgetTenu === false);
  const materiel = cadence.length > 0 && cadence.every(c => c.verdict?.performancesMateriellesQualifiees);
  return {
    statut: panne ? 'echec' : r.comparaison?.comparable === false ? 'non-comparable' : budgetDepasse ? 'budget-depasse'
      : visuel.some(c => c.verdict?.statut === 'a-examiner') || r.memoire?.statut === 'a-examiner' ? 'a-examiner' : 'sain',
    qualifications: { sante: panne ? 'echec' : 'sain', image: visuel.length ? 'revue-humaine-requise' : 'non-demandee',
      cadence: !cadence.length ? 'non-mesuree' : budgetDepasse ? 'budget-depasse' : materiel ? 'budget-tenu' : 'materiel-non-qualifie',
      performancesMateriellesQualifiees: materiel, memoire: r.memoire?.statut || 'non-mesuree' }
  };
}

export function analyserMemoire(points) {
  // Chaque point est pris au titre après un cycle complet, jamais au milieu d'une création de scène.
  const a = points.filter(p => Number.isFinite(p.octets) && p.octets >= 0), valeurs = a.map(p => p.octets);
  const deltas = valeurs.slice(1).map((v, i) => v - valeurs[i]);
  return { points: points.length, disponibles: a.length, source: 'Runtime.getHeapUsage.usedSize',
    avant: valeurs[0] ?? null, apres: valeurs.at(-1) ?? null,
    delta: valeurs.length > 1 ? valeurs.at(-1) - valeurs[0] : null,
    maximum: valeurs.length ? Math.max(...valeurs) : null,
    croissanceContinue: deltas.length >= 3 && deltas.every(d => d > 0),
    statut: a.length < 2 ? 'non-mesure' : deltas.length >= 3 && deltas.every(d => d > 0) ? 'a-examiner' : 'observe',
    limites: ['Tas JavaScript seulement ; ni VRAM ni mémoire totale du processus.',
      'Aucun GC forcé ; caches et cycles de collecte peuvent faire varier ces chiffres.',
      'Une croissance continue demande une investigation ; aucun delta seul ne prouve ou ne réfute une fuite.'] };
}

export function comparerParcours(a, b, axe = 'aucun') {
  const ecarts = [], visuels = [], cadences = [];
  const normaliser = v => {
    const copie = structuredClone(v);
    if (axe === 'nature') {
      if (copie?.reference) { delete copie.reference.nature; delete copie.reference.directionNature; }
      if (copie?.parametres) delete copie.parametres.nature;
      if (copie?.referenceJeu) { delete copie.referenceJeu.nature; delete copie.referenceJeu.directionNature; }
    }
    // Les différences artistiques portent sur les pixels sans HUD dont la
    // présentation a été attestée, tout en conservant les gardes de trajectoire.
    if (copie?.parametres?.preuveToileParImage === true)
      for (const im of copie.images || []) if (im.preuveToile?.presentation)
        im.vues = { ...im.vues, scene: im.preuveToile.presentation };
    return copie;
  };
  if (a.format !== b.format || a.formatVersion !== b.formatVersion || a.protocole?.empreinte !== b.protocole?.empreinte) ecarts.push('protocole');
  if (canonique(a.plan?.map(normaliser)) !== canonique(b.plan?.map(normaliser))) ecarts.push('plan');
  if (canonique(a.configuration) !== canonique(b.configuration)) ecarts.push('configuration');
  if (a.versions?.physique !== b.versions?.physique) ecarts.push('version-physique');
  if (!a.versions?.physique || !b.versions?.physique) ecarts.push('version-physique-absente');
  if (!a.build?.sha256 || !b.build?.sha256) ecarts.push('empreinte-build-absente');
  if (axe === 'nature' && a.build?.sha256 !== b.build?.sha256) ecarts.push('build-different-pour-nature');
  if (!(a.visuel?.length || a.cadence?.length) || !(b.visuel?.length || b.cadence?.length)) ecarts.push('preuve-absente');
  if (a.visuel?.length !== b.visuel?.length) ecarts.push('nombre-sequences');
  for (const apres of b.visuel || []) {
    const avant = (a.visuel || []).find(v => v.id === apres.id);
    if (!avant) { ecarts.push('sequence-absente:' + apres.id); continue; }
    const resultat = comparerSequences(normaliser(avant.rapport), normaliser(apres.rapport));
    if (avant.rapport.parametres?.preuveToileParImage || apres.rapport.parametres?.preuveToileParImage) {
      resultat.ecarts.push(...verifierPreuvesToile(avant.rapport).map(e => 'origine:' + e));
      resultat.ecarts.push(...verifierPreuvesToile(apres.rapport).map(e => 'variante:' + e));
      resultat.imagesComparees = 'presentation-canvas-sans-HUD';
    }
    if (avant.verdict?.statut === 'echec' || apres.verdict?.statut === 'echec') resultat.ecarts.push('sequence-en-echec');
    resultat.comparable = resultat.ecarts.length === 0;
    if (!resultat.comparable) ecarts.push('visuel:' + apres.id);
    visuels.push({ id: apres.id, ...resultat });
  }
  if (a.cadence?.length !== b.cadence?.length) ecarts.push('nombre-mesures');
  for (const apres of b.cadence || []) {
    const avant = (a.cadence || []).find(v => v.id === apres.id && v.cycle === apres.cycle), incompatibles = [];
    if (!avant) { ecarts.push('mesure-absente:' + apres.id + ':' + apres.cycle); continue; }
    if (!a.contexte?.machine || !b.contexte?.machine) incompatibles.push('machine-non-attestee');
    for (const k of ['machine', 'systeme', 'architecture'])
      if (a.contexte?.[k] !== b.contexte?.[k]) incompatibles.push('contexte.' + k);
    for (const k of ['navigateur', 'gpu', 'resolution', 'backend', 'logiciel', 'physx'])
      if (canonique(avant.environnement?.[k]) !== canonique(apres.environnement?.[k])) incompatibles.push('environnement.' + k);
    if (canonique(avant.profil) !== canonique(apres.profil)) incompatibles.push('profil');
    if (canonique(normaliser({ reference: avant.banc?.reference })) !== canonique(normaliser({ reference: apres.banc?.reference }))) incompatibles.push('referenceJeu');
    if (!avant.verdict?.performancesMateriellesQualifiees || !apres.verdict?.performancesMateriellesQualifiees) incompatibles.push('performance-materielle-non-qualifiee');
    // En temps réel le parcours n'est pas rejoué à l'identique : comparer seulement si la distance simulée reste proche.
    const distance = r => r.observations?.at(-1)?.distanceDepuisDepart;
    const da = distance(avant), db = distance(apres);
    if (!Number.isFinite(da) || !Number.isFinite(db) || Math.abs(da - db) > Math.max(10, Math.abs(da) * .05)) incompatibles.push('couverture-parcours');
    cadences.push({ id: apres.id, cycle: apres.cycle, comparable: !incompatibles.length, ecarts: incompatibles,
      p95Avant: avant.banc?.renduPrincipal?.p95 ?? null, p95Apres: apres.banc?.renduPrincipal?.p95 ?? null,
      deltaP95: incompatibles.length ? null : apres.banc.renduPrincipal.p95 - avant.banc.renduPrincipal.p95 });
  }
  return { comparable: !ecarts.length, ecarts: uniques(ecarts), axe, visuels, cadences,
    performancesComparables: cadences.length > 0 && cadences.every(c => c.comparable),
    interpretation: 'Les captures ont une trajectoire exacte. Les mesures réelles comparent une charge contrôlée, sans démontrer une causalité à elles seules.' };
}
