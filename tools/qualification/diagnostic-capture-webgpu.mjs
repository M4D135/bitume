#!/usr/bin/env node
// Un seul cas météo existant, complet, dans trois conditions de diagnostic explicites.
// Aucun serveur ni port : page file:// et transport CDP pipe de controle-visuel.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { capturer } from '../controle-visuel.mjs';
import { erreursSanteCapture } from './sonde-webgpu.mjs';
import { SCENARIOS_E3, optionsScenario, preparerEtat, preparerImageMeteo, observerEtat, verifierRapport } from '../captures-meteo.mjs';

export const VARIANTES_DIAGNOSTIC = Object.freeze({
  'headless-historique': Object.freeze({ sansInterface: true, attendreGPUParPas: false }),
  'headless-attente-gpu': Object.freeze({ sansInterface: true, attendreGPUParPas: true }),
  'fenetre-blit': Object.freeze({ sansInterface: false, attendreGPUParPas: false, configurationPresentation: 'swiftshader-vulkan-blit' })
});
const CAS = 'sillage300-portrait-poursuite';
const aide = `Diagnostic des captures WebGPU — un sillage portrait complet par invocation
  --html dist/bitume.html --sortie <dossier neuf> --chrome <binaire>
  --variante headless-historique|headless-attente-gpu|fenetre-blit
Sous Linux, lancer fenetre-blit sous xvfb-run ; les deux headless n'en ont pas besoin.
La sonde est active dans les trois variantes. Chauffe, pas, trois images et gardes météo conservés.
Une image supplémentaire après la séquence compare le canvas brut à sa présentation sans HUD.
Elle ne qualifie pas rétroactivement les trois screenshots historiques, ni la cadence.
Un échec de capture ou de validation reste un code retour 1, même si sa trace a été recueillie.`;

export function optionsDiagnosticCapture(argv) {
  const valeurs = {}, connus = new Set(['html', 'sortie', 'chrome', 'variante']);
  for (let i = 0; i < argv.length; i += 2) {
    if (['--help', '-h'].includes(argv[i])) return { aide: true };
    const cle = argv[i].replace(/^--/, '');
    if (!argv[i].startsWith('--') || !connus.has(cle) || valeurs[cle] !== undefined || !argv[i + 1] || argv[i + 1].startsWith('--'))
      throw new Error('Option inconnue, répétée ou sans valeur : ' + argv[i]);
    valeurs[cle] = argv[i + 1];
  }
  for (const cle of connus) if (!valeurs[cle]) throw new Error('--' + cle + ' requis');
  if (!Object.hasOwn(VARIANTES_DIAGNOSTIC, valeurs.variante)) throw new Error('Variante de diagnostic inconnue');
  return { ...valeurs, html: path.resolve(valeurs.html), sortie: path.resolve(valeurs.sortie) };
}

export function optionsCasDiagnostic(o) {
  const scenario = SCENARIOS_E3.find(s => s.id === CAS);
  if (!scenario || scenario.chauffe !== 60 || scenario.images !== 3 || scenario.taille !== '540,960')
    throw new Error('Le cas météo de référence a changé : réviser explicitement le diagnostic');
  const variante = VARIANTES_DIAGNOSTIC[o.variante];
  if (!variante) throw new Error('Variante de diagnostic inconnue');
  const options = optionsScenario(scenario, pathToFileURL(o.html).href, path.join(o.sortie, 'capture'), { chrome: o.chrome, taille: '960,540' });
  Object.assign(options, variante, { diagnosticWebGPU: true, preuveToileFinale: true, ecrans: ['course'],
    initialiser: ({ evaluer }) => evaluer(`(${preparerEtat.toString()})(${JSON.stringify(scenario)})`),
    avantImage: ({ evaluer, i }) => preparerImageMeteo(scenario, i, evaluer),
    observer: ({ evaluer }) => evaluer(`(${observerEtat.toString()})()`) });
  return { scenario, options };
}

export async function executerDiagnosticCapture(o, lancer = capturer) {
  if (existsSync(o.sortie)) throw new Error('Le dossier de diagnostic doit être neuf');
  const { scenario, options } = optionsCasDiagnostic(o);
  mkdirSync(o.sortie, { recursive: true });
  const resultat = { format: 'bitume-diagnostic-capture-webgpu-v1', date: new Date().toISOString(),
    variante: o.variante, scenario: scenario.id, prescription: scenario, rapportCapture: 'capture/rapport.json',
    diagnosticWebGPU: true, attendreGPUParPas: options.attendreGPUParPas,
    limites: [
      'Diagnostic logiciel ; aucune cadence de GPU matériel qualifiée.',
      'La sonde ajoute une continuation à requestDevice ; son résultat et son motif de rejet sont préservés.',
      'La variante fenêtre modifie aussi les flags de présentation, watchdog et bridage de fond : aucune cause unique ne peut en être déduite.',
      'Une perte sans destroy JavaScript observé n’identifie pas à elle seule une cause navigateur ou pilote.',
      'Une preuve canvas supplémentaire suit les trois screenshots : elle compare export brut et page sans HUD, sans qualifier rétroactivement les trois présentations historiques.'
    ], erreurs: [], fatal: null, images: 0, build: null };
  try {
    const r = await lancer(options);
    resultat.erreurs = verifierRapport(r, scenario, true);
    resultat.fatal = r.fatal || null;
    resultat.images = r.images.length;
    resultat.build = r.build;
    resultat.circuitId = r.circuitId;
    resultat.lancementChrome = r.lancementChrome;
    resultat.environnement = r.environnement;
    const sonde = r.diagnosticWebGPU;
    resultat.erreurs.push(...erreursSanteCapture(r.diagnosticFinal || r.diagnosticEchec, sonde));
    resultat.preuveToileFinale = r.preuveToileFinale || null;
    if (!r.preuveToileFinale?.valide) resultat.erreurs.push('Preuve du canvas brut et de sa présentation finale absente ou invalide');
    resultat.resumeSonde = sonde ? { interceptions: sonde.interceptions, compteurs: sonde.compteurs,
      peripheriqueActuel: sonde.peripheriqueActuel, peripheriqueActuelSuivi: sonde.peripheriqueActuelSuivi,
      peripheriques: sonde.peripheriques, indisponible: sonde.indisponible,
      fluxCDP: { recus: sonde.fluxCDP?.evenements?.length ?? 0, omis: sonde.fluxCDP?.omis, invalides: sonde.fluxCDP?.invalides } } : null;
    if (!sonde?.interceptions?.requestDevice || !sonde?.interceptions?.destroy || !sonde.peripheriqueActuelSuivi)
      resultat.erreurs.push('Diagnostic incomplet : périphérique principal non observé');
    resultat.qualifications = { diagnosticTechniqueComplet: !!(sonde?.interceptions?.requestDevice && sonde?.interceptions?.destroy && sonde?.peripheriqueActuelSuivi),
      presentationFinale: r.preuveToileFinale?.valide === true, presentationTroisScreenshotsHistoriques: false, cadenceMaterielle: false };
  } catch (e) {
    resultat.fatal = e.stack || String(e); resultat.erreurs.push(e.message || String(e));
  }
  resultat.erreurs = [...new Set(resultat.erreurs)];
  resultat.valide = !resultat.fatal && resultat.erreurs.length === 0;
  resultat.statut = resultat.valide ? 'diagnostic-technique-termine-presentation-historique-non-qualifiee' : 'echec-diagnostic';
  writeFileSync(path.join(o.sortie, 'rapport.json'), JSON.stringify(resultat, null, 2) + '\n');
  return resultat;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const o = optionsDiagnosticCapture(process.argv.slice(2));
    if (o.aide) console.log(aide);
    else {
      const r = await executerDiagnosticCapture(o);
      console.log(JSON.stringify({ variante: r.variante, images: r.images, valide: r.valide, statut: r.statut, qualifications: r.qualifications, erreurs: r.erreurs, fatal: r.fatal,
        resumeSonde: r.resumeSonde, sortie: o.sortie }, null, 2));
      process.exitCode = r.valide ? 0 : 1;
    }
  } catch (e) { console.error(e.message); console.error(aide); process.exitCode = 2; }
}
