#!/usr/bin/env node
// Agrégation hors navigateur : cinq parcours existants, trente preuves canvas,
// mêmes conditions et même HTML. Aucun rendu ni banc matériel n'est lancé ici.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { canonique, creerPlan, comparerParcours, jugerVisuel, PROFILS_CAPTURE } from './parcours-reference-modele.mjs';
import { mesurerPreuveToile } from './sonde-webgpu.mjs';

export const NATURES_COMPAREES = Object.freeze(['origine', 'clairieres', 'sous-bois', 'prairie-fleurie', 'longues-ombres']);
export const DEPARTS_NATURE = Object.freeze([2300, 5200]);
const aide = `Comparer les cinq préréglages de nature sur Longues Ombres
  node tools/qualification/comparer-nature.mjs --entree qualification/nature --sortie qualification/comparaison-nature
L'entrée doit contenir origine/, clairieres/, sous-bois/, prairie-fleurie/ et longues-ombres/,
chacun produit par parcours-reference : high, été/jour, sec-poursuite, départs 2300/5200,
3 images, pas 0.05, chauffe 4, 960x540, profil fenetre-blit avec preuve de chaque canvas.
Une pièce absente ou un échec reste rouge. La préqualification des solides est celle du workflow,
suite direction-nature.test.mjs ; ce rapport ne remplace ni cette suite ni la revue artistique.`;
const sha = b => createHash('sha256').update(b).digest('hex');
const fichierLocal = nom => typeof nom === 'string' && nom.endsWith('.png') && !nom.includes('\\') && path.basename(nom) === nom;

export function optionsComparaisonNature(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (['--help', '-h'].includes(argv[i])) return { aide: true };
    const cle = argv[i].replace(/^--/, '');
    if (!argv[i].startsWith('--') || !['entree', 'sortie'].includes(cle) || a[cle] !== undefined || !argv[i + 1] || argv[i + 1].startsWith('--'))
      throw new Error('Option inconnue, répétée ou sans valeur : ' + argv[i]);
    a[cle] = path.resolve(argv[i + 1]);
  }
  if (!a.entree || !a.sortie) throw new Error('--entree et --sortie sont nécessaires');
  if (a.entree === a.sortie) throw new Error('La sortie doit être distincte des captures');
  return a;
}

export function verifierRapportNature(r, nature, moteur) {
  const erreurs = [];
  if (r?.format !== 'bitume-parcours-reference' || r.formatVersion !== 1) return ['Format de parcours incompatible'];
  if (!['sain', 'a-examiner'].includes(r.statut) || r.qualifications?.sante !== 'sain' || r.fatal || r.fatalReel)
    erreurs.push('Parcours incomplet ou en échec');
  if (!/^[a-f0-9]{64}$/.test(r.build?.sha256 || '')) erreurs.push('Empreinte HTML absente ou invalide');
  if (r.versions?.moteur !== moteur || r.versions?.physique !== 'p64' || r.versions?.vehicule !== 'monoplace')
    erreurs.push('Versions FERRO/p64/F1 différentes du candidat attendu');
  const configuration = { mode: 'visuel', taille: [960, 540], qualite: 'high', images: 3, pas: .05, chauffeImages: 4,
    profilCapture: 'fenetre-blit', ...PROFILS_CAPTURE['fenetre-blit'] };
  for (const [cle, valeur] of Object.entries(configuration))
    if (canonique(r.configuration?.[cle]) !== canonique(valeur)) erreurs.push('Configuration différente : ' + cle);
  if (r.cadence?.length !== 0) erreurs.push('Ce lot ne doit contenir aucune mesure de cadence');
  const attendu = creerPlan({ departs: DEPARTS_NATURE, conditions: ['sec-poursuite'], qualite: 'high', nature }, [{ id: 'forets-du-pacifique' }]);
  const sansIndice = c => { const copie = structuredClone(c); if (copie?.reference) delete copie.reference.circuit; return copie; };
  if (canonique(r.plan?.map(sansIndice)) !== canonique(attendu.map(sansIndice))) erreurs.push('Plan des deux poses différent');
  if (r.visuel?.length !== attendu.length || new Set(r.visuel?.map(c => c.id)).size !== attendu.length)
    erreurs.push('Deux séquences distinctes et complètes sont requises');
  for (const cas of attendu) {
    const sequence = r.visuel?.find(c => c.id === cas.id);
    if (!sequence?.rapport) { erreurs.push('Séquence absente : ' + cas.id); continue; }
    const capture = sequence.rapport;
    if (capture.build?.sha256 !== r.build?.sha256) erreurs.push(cas.id + ' : HTML différent de celui du parcours');
    if (capture.circuitId !== cas.circuitId || capture.parametres?.circuitId !== cas.circuitId)
      erreurs.push(cas.id + ' : identifiant chargé non attesté');
    for (const [cle, valeur] of Object.entries({ images: 3, pas: .05, chauffe: 4, taille: [960, 540], angle: 'swiftshader', sansInterface: false,
      diagnosticWebGPU: true, attendreGPUParPas: false, configurationPresentation: configuration.configurationPresentation }))
      if (canonique(capture.parametres?.[cle]) !== canonique(valeur)) erreurs.push(cas.id + ' : paramètre de capture différent : ' + cle);
    const verdict = jugerVisuel(capture, cas, 3, { exigerPreuveToile: true });
    erreurs.push(...verdict.erreurs.map(e => cas.id + ' : ' + e));
  }
  return erreurs;
}

const echapper = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function galerie(r) {
  const lignes = DEPARTS_NATURE.flatMap(depart => [0, 1, 2].map(image => {
    const id = 's' + depart + '-sec-poursuite';
    const cellules = NATURES_COMPAREES.map(nature => {
      const piece = r.images.find(im => im.nature === nature && im.sequence === id && im.image === image);
      return piece ? `<td><a href="${echapper(piece.presentation)}"><img src="${echapper(piece.presentation)}" alt="${echapper(nature)} — ${depart} m — image ${image + 1}"></a><br><a href="${echapper(piece.toile)}">Canvas brut</a> · ${piece.temps.toFixed(2)} s</td>` : '<td>Preuve absente ou refusée</td>';
    }).join('');
    return `<tr><th>${depart} m<br>Image ${image + 1}</th>${cellules}</tr>`;
  })).join('');
  return `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>BITUME — cinq directions de nature</title>
<style>:root{color-scheme:dark;font:15px system-ui;background:#111720;color:#e5eaf2}body{margin:24px;padding:0 12px;line-height:1.5}a{color:#a6ceff}table{border-collapse:collapse;min-width:1100px;width:100%}td,th{padding:8px;vertical-align:top;border:1px solid #39465a}img{width:100%;height:auto;min-width:150px}pre{white-space:pre-wrap;overflow-wrap:anywhere}.table{overflow:auto}code{overflow-wrap:anywhere}</style>
<h1>Longues Ombres — cinq préréglages</h1><p><strong>${echapper(r.statut)}</strong> · ${r.images.length}/30 preuves · <a href="rapport.json">Rapport complet</a></p>
<p>F1 · été · jour · sec · poursuite · Fine · 960 × 540. Les trois instants de chaque départ sont identiques entre préréglages. Chaque image présentée a sa preuve propre, sans HUD.</p>
<p>HTML commun : <code>${echapper(r.buildSHA256 || 'non attesté')}</code>. FERRO ${echapper(r.moteur)}. Aucune cadence matérielle qualifiée ; la revue artistique reste nécessaire.</p>
<div class="table"><table><thead><tr><th>Pose / instant</th>${NATURES_COMPAREES.map(n => '<th>' + echapper(n) + '</th>').join('')}</tr></thead><tbody>${lignes}</tbody></table></div>
<h2>Comparabilité et limites</h2><pre>${echapper(JSON.stringify({ comparaisons: r.comparaisons, erreurs: r.erreurs, limites: r.limites }, null, 2))}</pre></html>`;
}

export function executerComparaisonNature(o) {
  if (existsSync(o.sortie)) throw new Error('Le dossier de sortie doit être neuf : ' + o.sortie);
  const moteur = JSON.parse(readFileSync(new URL('../../FERRO.lock.json', import.meta.url), 'utf8')).version;
  const r = { format: 'bitume-comparaison-nature', formatVersion: 1, date: new Date().toISOString(), moteur,
    temoin: 'origine', presets: NATURES_COMPAREES, departs: DEPARTS_NATURE, buildSHA256: null,
    images: [], comparaisons: [], erreurs: [], performancesMateriellesQualifiees: false,
    limites: ['Ce rapport ne remplace pas la préqualification obligatoire des sols, arbres et collisions par direction-nature.test.mjs dans le workflow du même commit.',
      'Le verdict technique de présentation ne juge pas la qualité artistique.', 'Deux sous-séquences en été et au sec, pas un tour complet ni toutes les saisons.'] };
  const rapports = new Map();
  for (const nature of NATURES_COMPAREES) {
    try {
      const rapport = JSON.parse(readFileSync(path.join(o.entree, nature, 'rapport.json'), 'utf8'));
      const erreurs = verifierRapportNature(rapport, nature, moteur);
      r.erreurs.push(...erreurs.map(e => nature + ' : ' + e));
      rapports.set(nature, rapport);
      if (erreurs.length) continue;
      for (const sequence of rapport.visuel) for (const im of sequence.rapport.images) {
        const preuve = im.preuveToile, dossier = path.join(o.entree, nature, 'visuel', sequence.id);
        try {
          if (!fichierLocal(preuve.fichierToile) || !fichierLocal(preuve.fichierPresentation)) throw new Error('Nom de pièce hors dossier');
          const toile = path.join(dossier, preuve.fichierToile), presentation = path.join(dossier, preuve.fichierPresentation);
          const brut = readFileSync(toile), presente = readFileSync(presentation);
          if (sha(brut) !== preuve.sha256Toile || sha(presente) !== preuve.sha256Presentation ||
              brut.length !== preuve.octetsToile || presente.length !== preuve.octetsPresentation)
            throw new Error('Octets PNG différents de la preuve enregistrée');
          const mesure = mesurerPreuveToile(brut, presente);
          if (!mesure.valide) throw new Error(mesure.erreurs.join(' ; '));
          if (canonique(mesure.dimensionsPresentation) !== canonique([960, 540])) throw new Error('Présentation différente de 960 × 540');
          if (canonique(mesure.toile) !== canonique(preuve.toile) || canonique(mesure.presentation) !== canonique(preuve.presentation))
            throw new Error('PNG différent de la preuve enregistrée');
          r.images.push({ nature, sequence: sequence.id, image: preuve.image, temps: im.temps,
            toile: path.relative(o.sortie, toile).split(path.sep).join('/'), presentation: path.relative(o.sortie, presentation).split(path.sep).join('/'),
            toileSHA256: sha(brut), presentationSHA256: sha(presente) });
        } catch (e) { r.erreurs.push(nature + ' / ' + sequence.id + ' / image ' + preuve.image + ' : ' + e.message); }
      }
    } catch (e) { r.erreurs.push(nature + ' : ' + e.message); }
  }
  const origine = rapports.get('origine');
  if (origine) r.buildSHA256 = origine.build?.sha256 || null;
  for (const nature of NATURES_COMPAREES.slice(1)) {
    const variante = rapports.get(nature);
    if (!origine || !variante) { r.erreurs.push('Comparaison origine/' + nature + ' impossible : rapport absent'); continue; }
    try {
      const comparaison = comparerParcours(origine, variante, 'nature');
      r.comparaisons.push({ nature, ...comparaison });
      if (!comparaison.comparable) r.erreurs.push('Origine/' + nature + ' non comparable : ' + comparaison.ecarts.join(', '));
    } catch (e) { r.erreurs.push('Comparaison origine/' + nature + ' impossible : ' + e.message); }
  }
  if (r.images.length !== 30 || r.comparaisons.length !== 4) r.erreurs.push('Lot incomplet : trente preuves et quatre comparaisons requises');
  r.valide = r.erreurs.length === 0;
  r.statut = r.valide ? 'comparable-revue-artistique-requise' : 'echec';
  mkdirSync(o.sortie, { recursive: true });
  writeFileSync(path.join(o.sortie, 'rapport.json'), JSON.stringify(r, null, 2) + '\n');
  writeFileSync(path.join(o.sortie, 'index.html'), galerie(r));
  return r;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const o = optionsComparaisonNature(process.argv.slice(2));
    if (o.aide) console.log(aide);
    else {
      const r = executerComparaisonNature(o);
      console.log(JSON.stringify({ statut: r.statut, images: r.images.length, comparaisons: r.comparaisons.length, erreurs: r.erreurs, sortie: o.sortie }, null, 2));
      if (!r.valide) process.exitCode = 1;
    }
  } catch (e) { console.error(e.message); console.error(aide); process.exitCode = 2; }
}
