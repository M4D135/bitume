#!/usr/bin/env node
// Un seul point d'entrée ; captures déterministes séparées des mesures à cadence réelle.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { hostname, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { capturer, attendreDemarrage } from '../controle-visuel.mjs';
import { argumentsWebGPU, environnementWebGPU } from '../diagnostic-webgpu.mjs';
import { catalogueJeu } from './circuit-catalogue.mjs';
import { installerPassageDetectionBanc, releverProfilBanc, releverDetectionBanc } from './banc-detection.mjs';
import { ouvrirChromePipe } from './parcours-reference-cdp.mjs';
import { PROTOCOLE, empreinte, optionsParcours, creerPlan, jugerVisuel, jugerCadence, resumerParcours, analyserMemoire, comparerParcours } from './parcours-reference-modele.mjs';

const aide = `Parcours de référence BITUME — Longues Ombres, F1
  node tools/qualification/parcours-reference.mjs --html dist/bitume.html --sortie /tmp/parcours-unique
  --mode tout|visuel|cadence|endurance       défaut tout
  --chrome <binaire> --angle swiftshader|native --fenetre oui|non
  --profil-capture standard|fenetre-blit   défaut standard ; fenetre-blit exige visuel et prouve chaque canvas
  --taille 960,540 --qualite medium --nature origine|longues-ombres|clairieres|sous-bois|prairie-fleurie
  --departs 800,5200 --conditions sec-cockpit,sec-poursuite,pluie-cockpit,pluie-poursuite
  --images 48 --pas 0.05 --chauffe-images 4  captures : horloge commandée, aucun FPS qualifié
  --duree 20 --chauffe 2 --cycles 3          cadence/endurance : secondes réelles, même page entre cycles
  --p95 16.6666667 --pire 50                seuils ms sur les rendus principaux ; matériel visible seulement
  --reference /tmp/avant/rapport.json --axe aucun|nature
  --attendre 120000                         délai de préparation / commande CDP, en ms
Page locale file:// exclusivement ; DevTools par tubes, aucun port, serveur ni dépendance npm.
Le rapport JSON et son index HTML distinguent santé, image à examiner, performance et mémoire.
Une comparaison nature doit annoncer --axe nature et employer le même HTML. Toutes les autres conditions restent identiques.
Sous Linux, lancer le profil fenetre-blit sous xvfb-run. Chaque image garde sa preuve brute/présentée sans pas supplémentaire.`;
const dormir = ms => new Promise(r => setTimeout(r, ms));
const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// Sérialisé dans la page : aucune dépendance au module Node. La lecture ne modifie ni simulation ni rendu.
export function observerParcours(nature) {
  const J = globalThis.BITUME_JEU, S = J?.session, c = S?.course, r = J?.rendu;
  const visible = id => {
    const el = document.getElementById(id); if (!el) return false;
    const b = el.getBoundingClientRect(), style = getComputedStyle(el);
    return !el.hidden && style.display !== 'none' && style.visibility !== 'hidden' && b.width > 1 && b.height > 1 && b.right > 0 && b.bottom > 0 && b.x < innerWidth && b.y < innerHeight;
  };
  const stats = r?.stats || {}, e = c?.joueur?.etat;
  const ecologie = J?.scene?.decor?.ecologie;
  const reference = S?.reference ? { ...S.reference } : null;
  const distance = c?.joueur?.roule;
  const debut = globalThis.__BITUME_PARCOURS_DEBUT__;
  const finChauffe = globalThis.__BITUME_PARCOURS_CHAUFFE_JUSQUA__;
  const dernierRendu = S?.banc?.dessins?.at(-1);
  return {
    ecran: J?.ecran, type: S?.type, phase: c?.phase, essai: S?.essai === true,
    vehicule: globalThis.__BITUME_PARCOURS_VERSIONS__?.vehicule || J?.versions?.vehicule || null,
    reference, longueur: c?.c?.longueur ?? null, visibilite: document.visibilityState,
    apresChauffe: finChauffe === undefined || Number.isFinite(dernierRendu) && dernierRendu >= finChauffe,
    dernierRenduPrincipal: dernierRendu ?? null,
    joueur: e ? { s: e.s, d: e.d, v: e.v } : null,
    distanceDepuisDepart: Number.isFinite(distance) && Number.isFinite(debut) ? distance - debut : null,
    horlogeSimulation: c?.horloge ?? null, voitures: c?.voitures?.length ?? 0,
    backend: stats.backend || null, deviceLost: !!stats.deviceLost, errorEvents: [...(stats.errorEvents || [])],
    glaces: { gauche: visible('glace-g'), droite: visible('glace-d') },
    nature: { attendue: globalThis.BITUME?.ecologie?.normaliserDirection?.(nature) || null,
      installee: ecologie?.direction || null, signature: ecologie?.signatureDirection ?? null,
      signatureAttendue: globalThis.BITUME?.ecologie?.signatureDirection?.(nature) ?? null,
      signatureScene: J?.scene?.directionNature ?? null },
    cout: { triangles: stats.triangles ?? null, appels: stats.drawCalls ?? null,
      creations: stats.gpuCreations ?? stats.creations ?? null,
      terrainGlaces: J?.terrainGlaces || null, tardives: J?.chargement?.tardives || null }
  };
}

function sourceGit() {
  try { return { commit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: racine, encoding: 'utf8' }).trim(),
    modifications: execFileSync('git', ['status', '--porcelain'], { cwd: racine, encoding: 'utf8' }).trim().split('\n').filter(Boolean) }; }
  catch { return { commit: null, modifications: null }; }
}

async function preparerPhysx(evaluer) {
  return evaluer(`(async () => {
    if (!window.FPhysX?.init) return { disponible: false, ready: false };
    await FPhysX.init();
    return FPhysX.status();
  })()`);
}
const expressionObservation = nature => `(${observerParcours.toString()})(${JSON.stringify(nature)})`;
const expressionVersions = `(() => {
  const v = BITUME_JEU.versions;
  if (!v) throw new Error('Ce build n’expose pas BITUME_JEU.versions ; reconstruire le candidat');
  globalThis.__BITUME_PARCOURS_VERSIONS__ = v;
  return v;
})()`;

async function releverMemoire(connexion, cycle, erreurs) {
  try {
    const tas = await connexion.envoyer('Runtime.getHeapUsage');
    const dom = await connexion.envoyer('Memory.getDOMCounters');
    return { cycle, octets: tas.usedSize, total: tas.totalSize, dom, phase: cycle ? 'apres-cycle' : 'avant-serie' };
  } catch (e) {
    erreurs.push('Mémoire non disponible : ' + e.message);
    return { cycle, octets: null, phase: cycle ? 'apres-cycle' : 'avant-serie' };
  }
}

async function serieReelle(o, rapport, sauver) {
  const profil = mkdtempSync(path.join(tmpdir(), 'bitume-parcours-'));
  let connexion, casActif = null;
  const erreurs = [], avertissements = [];
  try {
    connexion = await ouvrirChromePipe({ chrome: o.chrome, attendre: o.attendre,
      argumentsChrome: [...(o.fenetre ? [] : ['--headless=new']), '--no-sandbox', '--disable-dev-shm-usage',
        '--disable-gpu-sandbox', '--no-first-run', '--no-default-browser-check', '--user-data-dir=' + profil,
        '--window-size=' + o.taille.join(','), ...argumentsWebGPU(o.angle)],
      evenement(m) {
        if (m.method === 'Runtime.exceptionThrown') erreurs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
        if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type))
          (m.params.type === 'error' ? erreurs : avertissements).push(m.params.args.map(a => a.value ?? a.description ?? a.type).join(' ').slice(0, 2000));
      } });
    const { envoyer, evaluer } = connexion;
    await envoyer('Runtime.enable'); await envoyer('Page.enable');
    await envoyer('Emulation.setDeviceMetricsOverride', { width: o.taille[0], height: o.taille[1], deviceScaleFactor: 1, mobile: false });
    // Graines de lancement fixes, mais Date/performance/rAF restent natifs : les secondes sont réelles.
    await envoyer('Page.addScriptToEvaluateOnNewDocument', { source: `(${installerPassageDetectionBanc.toString()})();
      (() => { let n = ${PROTOCOLE.graine}; Math.random = () => { n = (Math.imul(n,1664525)+1013904223)>>>0; return n/4294967296; }; })();` });
    await envoyer('Page.navigate', { url: o.url });
    await envoyer('Page.bringToFront');
    await attendreDemarrage(evaluer, o.attendre);
    const physx = await preparerPhysx(evaluer);
    rapport.versions = await evaluer(expressionVersions);
    rapport.detection = await evaluer(`(${releverDetectionBanc.toString()})()`);
    rapport.memoirePoints.push(await releverMemoire(connexion, 0, avertissements));
    const cycles = o.mode === 'cadence' ? 1 : o.cycles;
    for (let cycle = 1; cycle <= cycles; cycle++) {
      for (const cas of rapport.plan) {
        const debutErreurs = erreurs.length;
        casActif = { id: cas.id, cycle, horloge: 'raf-reel', erreurs: [], observations: [], banc: null, environnement: null };
        rapport.cadence.push(casActif); sauver();
        const options = { ...cas.reference, duree: o.duree, chauffe: o.chauffe };
        try {
          // Résoudre l'indice par identifiant dans LE build testé, pas seulement dans les sources de l'outil.
          const index = await evaluer(`BITUME_JEU.CATALOGUE.findIndex(c => c.id === ${JSON.stringify(cas.circuitId)})`);
          if (index < 0) throw new Error('Circuit pilote absent du build exécuté');
          options.circuit = index;
          const demarrage = await evaluer(`(() => {
            const J = BITUME_JEU;
            globalThis.__BITUME_PARCOURS_REGLAGES__ = JSON.stringify(J.reglages);
            globalThis.__BITUME_PARCOURS_RESULTAT__ = null;
            globalThis.__BITUME_PARCOURS_ERREUR__ = null;
            const p = J.banc(${JSON.stringify(options)});
            // Le banc a terminé sa préparation synchrone. Ne pas exiger les toiles avant leur premier rendu.
            globalThis.__BITUME_PARCOURS_CHAUFFE_JUSQUA__ = performance.now() + ${o.chauffe * 1000};
            globalThis.__BITUME_PARCOURS_PROMESSE__ = p.then(r => { globalThis.__BITUME_PARCOURS_RESULTAT__ = r; return r; }, e => {
              globalThis.__BITUME_PARCOURS_ERREUR__ = String(e.stack || e); return null;
            });
            globalThis.__BITUME_PARCOURS_DEBUT__ = J.session?.course?.joueur?.roule;
            return { debut: ${expressionObservation(o.nature)}, profil: (${releverProfilBanc.toString()})(),
              environnement: { ...(${environnementWebGPU.toString()})(J.rendu), resolution: [innerWidth,innerHeight,devicePixelRatio], physx: ${JSON.stringify(physx)} } };
          })()`);
          Object.assign(casActif, demarrage);
          const fin = Date.now() + (o.duree + o.chauffe + 20) * 1000 + o.attendre;
          for (;;) {
            const r = await evaluer(`({ resultat: globalThis.__BITUME_PARCOURS_RESULTAT__, erreur: globalThis.__BITUME_PARCOURS_ERREUR__,
              observation: globalThis.__BITUME_PARCOURS_RESULTAT__ || globalThis.__BITUME_PARCOURS_ERREUR__ ? null : ${expressionObservation(o.nature)} })`);
            if (r.erreur) throw new Error(r.erreur);
            if (r.resultat) { casActif.banc = r.resultat; break; }
            if (r.observation) casActif.observations.push(r.observation);
            if (Date.now() > fin) throw new Error('Délai de fin de banc dépassé');
            await dormir(1000);
          }
          casActif.fin = await evaluer(`(() => {
            const J = BITUME_JEU, r = J.rendu;
            return { ecran: J.ecran, deviceLost: !!r.stats.deviceLost, errorEvents: [...(r.stats.errorEvents || [])],
              reglagesRestaures: JSON.stringify(J.reglages) === globalThis.__BITUME_PARCOURS_REGLAGES__ };
          })()`);
        } catch (e) {
          casActif.fatal = e.stack || String(e);
          try { await evaluer('BITUME_JEU.annulerBanc(); true'); } catch { /* navigateur déjà arrêté */ }
        }
        casActif.erreurs = erreurs.slice(debutErreurs);
        casActif.verdict = jugerCadence(casActif, cas, o);
        sauver();
        process.stderr.write(`cadence ${cycle}/${cycles} ${cas.id} : ${casActif.verdict.statut}\n`);
        if (casActif.verdict.statut === 'echec') throw new Error('Série arrêtée après échec de ' + cas.id);
      }
      rapport.memoirePoints.push(await releverMemoire(connexion, cycle, avertissements)); sauver();
    }
  } catch (e) {
    rapport.fatalReel = e.stack || String(e);
  } finally {
    if (connexion) {
      try { await connexion.evaluer('window.BITUME_JEU?.annulerBanc?.(); true'); } catch { /* nettoyage après fermeture */ }
      await connexion.fermer();
    }
    try { rmSync(profil, { recursive: true, force: true }); } catch { avertissements.push('Profil Chrome temporaire non retiré : ' + profil); }
    rapport.erreursReelles = erreurs; rapport.avertissementsReels = avertissements;
    rapport.memoire = analyserMemoire(rapport.memoirePoints); sauver();
  }
}

const echapper = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function indexHtml(r) {
  const ligne = (id, statut, suite) => `<tr><td>${echapper(id)}</td><td>${echapper(statut)}</td><td>${suite}</td></tr>`;
  const preuves = v => (v.rapport.images || []).map((im, i) => im.preuveToile?.valide === true
    ? `<a href="visuel/${echapper(v.id)}/${echapper(im.preuveToile.fichierPresentation)}">Présentation ${i + 1}</a> · <a href="visuel/${echapper(v.id)}/${echapper(im.preuveToile.fichierToile)}">canvas</a>` : '').filter(Boolean).join(' · ');
  return `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>BITUME — parcours Longues Ombres</title><style>:root{color-scheme:dark;font:16px system-ui;background:#111720;color:#e5eaf2}body{max-width:1100px;margin:32px auto;padding:0 20px;line-height:1.55}a{color:#a6ceff}table{border-collapse:collapse;width:100%}td,th{padding:10px;text-align:left;border-bottom:1px solid #3b4658}code,pre{overflow-wrap:anywhere;white-space:pre-wrap}pre{background:#202938;padding:18px}h2{margin-top:32px}</style>
  <h1>Longues Ombres · protocole ${PROTOCOLE.version}</h1><p><strong>${echapper(r.statut)}</strong> · <a href="rapport.json">Rapport JSON complet</a></p>
  <p>Santé : ${echapper(r.qualifications?.sante || 'en cours')} · Cadence : ${echapper(r.qualifications?.cadence || 'en cours')} · Image : revue humaine requise.</p>
  <p>${echapper(PROTOCOLE.portee)} Véhicule : F1. Build SHA-256 : <code>${echapper(r.build.sha256)}</code>.</p>
  <h2>Images déterministes</h2><p>Contrôle du parcours, des vues, des rétroviseurs et des erreurs. Aucune cadence matérielle ne se déduit de ces captures. Une revue humaine de l’image reste nécessaire.</p>
  <table><tr><th>Séquence</th><th>Santé</th><th>Preuves</th></tr>${r.visuel.map(v => ligne(v.id, v.verdict.statut, `<a href="visuel/${v.id}/index.html">Galerie</a> · ${v.rapport.images.length} images · ${v.verdict.alertes} alertes<br>${preuves(v)}`)).join('')}</table>
  <h2>Cadence réelle et endurance</h2><p>Les temps sont ceux de rAF et des rendus principaux. Le seuil matériel exige une fenêtre visible, un GPU matériel et un échantillon suffisant. Les cycles réutilisent une page unique.</p>
  <table><tr><th>Séquence / cycle</th><th>Santé</th><th>Rendu principal / matériel</th></tr>${r.cadence.map(c => ligne(c.id + ' / ' + c.cycle, c.verdict?.statut || 'inacheve', `${echapper(c.banc?.renduPrincipal?.p95 ?? 'N/D')} ms p95 · ${c.verdict?.performancesMateriellesQualifiees ? (c.verdict.budgetTenu ? 'seuil tenu' : 'seuil dépassé') : 'non qualifié'}`)).join('')}</table>
  <h2>Mémoire et limites</h2><pre>${echapper(JSON.stringify({ memoire: r.memoire, limites: r.limites, erreurs: [r.fatal, r.fatalReel].filter(Boolean) }, null, 2))}</pre>
  ${r.comparaison ? `<h2>Comparaison avant / après</h2><pre>${echapper(JSON.stringify({ comparable: r.comparaison.comparable, axe: r.comparaison.axe, ecarts: r.comparaison.ecarts, performancesComparables: r.comparaison.performancesComparables }, null, 2))}</pre>` : ''}
  <details><summary>Contexte et versions</summary><pre>${echapper(JSON.stringify({ versions: r.versions, source: r.source, contexte: r.contexte, configuration: r.configuration }, null, 2))}</pre></details></html>`;
}

export async function executerParcours(o, lancerCapture = capturer) {
  if (existsSync(o.sortie)) throw new Error('Le dossier de sortie doit être neuf : ' + o.sortie);
  const html = readFileSync(o.html), plan = creerPlan(o, catalogueJeu);
  const r = { format: 'bitume-parcours-reference', formatVersion: 1, date: new Date().toISOString(), statut: 'en-cours',
    protocole: { ...PROTOCOLE, empreinte: empreinte(PROTOCOLE) }, plan,
    source: sourceGit(), build: { chemin: o.html, sha256: createHash('sha256').update(html).digest('hex'), octets: html.length,
      versionAfficheeDansHTML: html.toString('utf8').match(/class="version-jeu"[^>]*>([^<]+)</)?.[1] || null },
    versions: null, contexte: { systeme: process.platform, architecture: process.arch, machine: hostname(), node: process.version,
      chrome: o.chrome, transport: 'pipe', page: 'file', fenetre: o.fenetre },
    configuration: { mode: o.mode, taille: o.taille, qualite: o.qualite, angle: o.angle, fenetre: o.fenetre,
      images: o.images, pas: o.pas, chauffeImages: o.chauffeImages, duree: o.duree, chauffe: o.chauffe, cycles: o.cycles, seuils: o.seuils },
    visuel: [], cadence: [], memoirePoints: [], memoire: null,
    limites: [PROTOCOLE.portee, 'Les captures commandées ne mesurent pas les performances.',
      'Le rendu logiciel et le navigateur sans fenêtre ne qualifient pas les performances matérielles.',
      'Les rétroviseurs sont requis en cockpit ; la poursuite peut naturellement les masquer.',
      'La mémoire relevée est le tas JavaScript, sans mesure de VRAM ni preuve automatique d’absence de fuite.',
      'Son, commandes physiques, confort de conduite humain et réseau multijoueur restent hors de ce protocole.'] };
  if (o.profilCapture && o.profilCapture !== 'standard') Object.assign(r.configuration, {
    profilCapture: o.profilCapture, configurationPresentation: o.configurationPresentation,
    diagnosticWebGPU: !!o.diagnosticWebGPU, attendreGPUParPas: !!o.attendreGPUParPas, preuveToileParImage: !!o.preuveToileParImage
  });
  mkdirSync(o.sortie, { recursive: true });
  const sauver = () => {
    writeFileSync(path.join(o.sortie, 'rapport.json'), JSON.stringify(r, null, 2) + '\n');
    writeFileSync(path.join(o.sortie, 'index.html'), indexHtml(r));
  };
  sauver();
  try {
    if (['tout', 'visuel'].includes(o.mode)) {
      for (const cas of plan) {
        process.stderr.write('visuel ' + cas.id + '\n');
        const rapport = await lancerCapture({ url: o.url, sortie: path.join(o.sortie, 'visuel', cas.id), chrome: o.chrome,
          angle: o.angle, sansInterface: !o.fenetre, attendre: o.attendre, taille: o.taille, images: o.images, pas: o.pas,
          configurationPresentation: o.configurationPresentation, diagnosticWebGPU: o.diagnosticWebGPU,
          attendreGPUParPas: o.attendreGPUParPas, preuveToileParImage: o.preuveToileParImage,
          chauffe: o.chauffeImages, scenario: cas.reference.meteo === 'pluie' ? 'pluie' : 'piste', referenceJeu: cas.reference, circuitId: cas.circuitId,
          avantNavigation: async ({ envoyer }) => envoyer('Page.addScriptToEvaluateOnNewDocument', { source: `(${installerPassageDetectionBanc.toString()})()` }),
          initialiser: async ({ evaluer }) => {
            const versions = await evaluer(expressionVersions); r.versions = versions;
            return { versions, observation: await evaluer(expressionObservation(o.nature)) };
          },
          observer: ({ evaluer }) => evaluer(expressionObservation(o.nature)) });
        const verdict = jugerVisuel(rapport, cas, o.images, { exigerPreuveToile: !!o.preuveToileParImage });
        r.visuel.push({ id: cas.id, verdict, rapport }); sauver();
        if (verdict.statut === 'echec') throw new Error('Captures arrêtées après échec de ' + cas.id);
      }
    }
    if (['tout', 'cadence', 'endurance'].includes(o.mode)) await serieReelle(o, r, sauver);
    if (o.reference) {
      const avant = JSON.parse(readFileSync(o.reference, 'utf8'));
      r.comparaison = comparerParcours(avant, r, o.axe); r.comparaison.reference = o.reference;
    }
  } catch (e) { r.fatal = e.stack || String(e); }
  Object.assign(r, resumerParcours(r));
  const dureeMesuree = r.cadence.reduce((n, c) => n + (c.banc?.duree || 0), 0);
  r.permanence = { cyclesDemandes: o.mode === 'cadence' ? 1 : o.cycles, cyclesComplets: r.memoirePoints.filter(p => p.cycle > 0).length,
    secondesMesurees: dureeMesuree, pageUnique: r.cadence.length > 0,
    parcoursCompletQualifie: false, enduranceLongueObservee: !r.fatalReel && dureeMesuree >= 1800 && r.memoirePoints.filter(p => p.cycle > 0).length >= 3 };
  r.termine = new Date().toISOString(); sauver();
  return r;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const o = optionsParcours(process.argv.slice(2));
    if (o.aide) console.log(aide);
    else {
      const r = await executerParcours(o);
      console.log(JSON.stringify({ statut: r.statut, sortie: o.sortie, build: r.build.sha256,
        sequencesVisuelles: r.visuel.length, images: r.visuel.reduce((n, c) => n + c.rapport.images.length, 0), mesures: r.cadence.length, memoire: r.memoire?.statut,
        qualifications: r.qualifications }, null, 2));
      if (['echec', 'non-comparable', 'budget-depasse'].includes(r.statut)) process.exitCode = 1;
    }
  } catch (e) { console.error(e.message); console.error(aide); process.exitCode = 2; }
}
