#!/usr/bin/env node
// Réception ciblée C1 : l'outil de capture strict reste inchangé.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { capturerCiel, optionsCiel, POSITIONS_CIEL, preuvePixels, verifierRapportCiel } from './ciel-captures.mjs';

export const DEPARTS_CIEL_CIBLES = Object.freeze(POSITIONS_CIEL.map((p, i) => i === 5 ? 2930 : p.positions[0]));
export const TAILLE_CIEL_CIBLE = Object.freeze([1280, 720]);
// La reprojection de la pose du jeu dérive de quelques micromètres sans modifier
// la pose relative avant/après. Tolérance absolue de 1 mm sur la demande ;
// comparerObservationsCiel conserve sa propre exigence d’égalité des deux variantes.
export const TOLERANCE_DEPART_CIEL_METRES = 0.001;

export function optionsCielCible(argv) {
  const v = {}, connus = new Set(['avant', 'apres', 'avant-commit', 'avant-sha256', 'apres-sha256', 'sortie', 'circuit', 'chrome', 'recevoir']);
  for (let i = 0; i < argv.length; i += 2) {
    const k = argv[i].replace(/^--/, '');
    if (!argv[i].startsWith('--') || !connus.has(k) || v[k] !== undefined || !argv[i + 1]) throw Error('Option inconnue ou incomplète : ' + argv[i]);
    v[k] = argv[i + 1];
  }
  for (const k of ['avant', 'apres', 'avant-commit', 'avant-sha256', 'apres-sha256', 'sortie', 'circuit']) if (!v[k]) throw Error('--' + k + ' requis');
  for (const k of ['avant-sha256', 'apres-sha256']) if (!/^[a-f0-9]{64}$/.test(v[k])) throw Error('SHA-256 complet requis : ' + k);
  if (v.recevoir !== undefined && v.recevoir !== 'oui') throw Error('--recevoir oui attendu');
  const circuit = Number(v.circuit);
  const o = optionsCiel(['--avant', v.avant, '--apres', v.apres, '--avant-commit', v['avant-commit'],
    '--sortie', v.sortie, '--circuit', String(circuit), '--depart', String(DEPARTS_CIEL_CIBLES[circuit]),
    '--taille', TAILLE_CIEL_CIBLE.join(','), '--configuration', 'native', '--campagne', 'principale',
    '--vehicule', 'monoplace', ...(v.chrome ? ['--chrome', v.chrome] : [])]);
  return { ...o, sha256Avant: v['avant-sha256'], sha256Apres: v['apres-sha256'], recevoir: v.recevoir === 'oui' };
}

export function detectionPassee(d) {
  const o = d?.observateur, c = d?.cache;
  return !!(o?.installe === true && o.actif === false && o.arret === 'titre' && o.clics === 1 &&
    o.apparitions === 1 && o.origines?.length === 1 && o.origines[0] === 'observateur' &&
    c?.statut === 'interrompu' && c.motif === 'annule' && d.erreurCache === null && d.panneau?.visible === false);
}

export function adaptateurMateriel(e) {
  return !!(e?.backend === 'webgpu' && e.webgpu === true && e.logiciel === false &&
    typeof e.gpu === 'string' && e.gpu.length && !/swiftshader|llvmpipe|lavapipe|software/i.test(e.gpu));
}

function fichierDans(dossier, nom) {
  if (typeof nom !== 'string' || path.basename(nom) !== nom || !/\.png$/.test(nom)) throw Error('Nom PNG invalide');
  return path.join(dossier, nom);
}
const sha = b => createHash('sha256').update(b).digest('hex');

export function recevoirCielCible(r, o) {
  const strict = verifierRapportCiel(r, o), erreurs = [...strict.erreurs], fichiers = [];
  if (!strict.observationsCompletes || strict.limites.length) erreurs.push('Observations strictes incomplètes');
  if (r.horloge !== 'rAF commandé ; aucune mesure FPS') erreurs.push('Horloge de comparaison inattendue');
  for (const variante of ['avant', 'apres']) {
    const attendu = variante === 'avant' ? o.sha256Avant : o.sha256Apres;
    if (r[variante]?.sha256 !== attendu) erreurs.push(variante + ' : mauvais HTML');
    if (!adaptateurMateriel(r[variante]?.environnement)) erreurs.push(variante + ' : adaptateur matériel absent');
    if (!detectionPassee(r[variante]?.detection)) erreurs.push(variante + ' : détection non passée par le bouton');
  }
  for (const k of ['gpu', 'navigateur']) if (typeof r.avant?.environnement?.[k] !== 'string' ||
      r.avant.environnement[k] !== r.apres?.environnement?.[k]) erreurs.push(k + ' différent ou absent');
  for (const im of r.images || []) {
    const observation = im.observation;
    const moment = typeof im.scenario === 'string' && im.scenario.startsWith('jour-') ? 'jour'
      : typeof im.scenario === 'string' && im.scenario.startsWith('nuit-') ? 'nuit' : null;
    if (!Number.isFinite(o.depart) || observation?.reference?.depart !== o.depart ||
        !Number.isFinite(observation?.joueur?.s) || Math.abs(observation.joueur.s - o.depart) > TOLERANCE_DEPART_CIEL_METRES)
      erreurs.push(String(im.scenario) + ' : départ réel inattendu');
    if (!moment || observation?.reference?.moment !== moment) erreurs.push(String(im.scenario) + ' : moment réel inattendu');
    if (observation?.atmosphere?.phase !== moment || observation?.atmosphere?.night !== (moment === 'nuit' ? 1 : 0))
      erreurs.push(String(im.scenario) + ' : ambiance observée différente du moment demandé');
    if (observation?.visibilitePage !== 'visible') erreurs.push(String(im.scenario) + ' : page masquée');
    if (observation?.profilComplet?.effets?.ombres !== true) erreurs.push(String(im.scenario) + ' : ombres désactivées');
    if (observation?.rendu?.deviceLost || observation?.rendu?.erreurs?.length || !(observation?.rendu?.triangles > 0))
      erreurs.push(String(im.scenario) + ' : rendu invalide');
    for (const toile of [false, true]) {
      const nom = toile ? im.fichierToile : im.fichier;
      try {
        if (nom !== `${im.variante}-${im.scenario}${toile ? '-toile' : ''}.png`) throw Error('Nom du PNG différent de son scénario');
        const b = readFileSync(fichierDans(o.sortie, nom));
        const pixels = preuvePixels(b, toile ? undefined : im.observation?.rectangleToile);
        const declare = toile ? im.pixelsToile : im.pixels;
        fichiers.push({ fichier: nom, sha256: sha(b), octets: b.length, pixels });
        if (!declare || pixels.empreinte !== declare.empreinte) erreurs.push(nom + ' : empreinte de pixels différente du rapport');
        if (pixels.rejetNoir) erreurs.push(nom + ' : présentation noire');
        if (pixels.dimensions[0] !== o.taille[0] || pixels.dimensions[1] !== o.taille[1]) erreurs.push(nom + ' : dimensions inattendues');
      } catch (e) { erreurs.push(String(nom) + ' : ' + e.message); }
    }
  }
  if (fichiers.length !== 16 || new Set(fichiers.map(f => f.fichier)).size !== 16) erreurs.push('Seize PNG page/toile distincts attendus pour quatre paires');
  return { format: 'bitume-ciel-cible-reception-v1', circuit: o.circuit, depart: o.depart,
    pairesAttendues: 4, recevable: erreurs.length === 0, observationsCompletes: strict.observationsCompletes,
    toleranceDepartMetres: TOLERANCE_DEPART_CIEL_METRES,
    ecartsDepart: (r.images || []).map(im => ({ variante: im.variante, scenario: im.scenario,
      demande: o.depart, reference: im.observation?.reference?.depart ?? null,
      reel: im.observation?.joueur?.s ?? null,
      ecartMetres: Number.isFinite(im.observation?.joueur?.s) && Number.isFinite(o.depart) ? im.observation.joueur.s - o.depart : null })),
    erreurs, fichiers, inspectionVisuelle: 'À effectuer sur les PNG : astres, nuages, relief, HUD et ombres.',
    limite: 'Ces quatre paires fixes ne prouvent ni le scintillement en mouvement ni la cadence ; aucune ancienne capture n’est requalifiée.' };
}

export async function campagneCielCible(o) {
  mkdirSync(o.sortie, { recursive: true });
  if (!o.recevoir) {
    for (const [f, attendu] of [[o.avant, o.sha256Avant], [o.apres, o.sha256Apres]])
      if (sha(readFileSync(f)) !== attendu) throw Error('Empreinte HTML inattendue : ' + path.basename(f));
  }
  const r = o.recevoir ? JSON.parse(readFileSync(path.join(o.sortie, 'rapport.json'), 'utf8')) : await capturerCiel(o);
  const reception = recevoirCielCible(r, o);
  writeFileSync(path.join(o.sortie, 'reception-cible.json'), JSON.stringify(reception, null, 2) + '\n');
  return reception;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const r = await campagneCielCible(optionsCielCible(process.argv.slice(2)));
    console.log(JSON.stringify({ circuit: r.circuit, depart: r.depart, recevable: r.recevable, erreurs: r.erreurs }, null, 2));
    if (!r.recevable) process.exitCode = 1;
  } catch (e) { console.error(e.stack || String(e)); process.exitCode = 2; }
}
