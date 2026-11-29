#!/usr/bin/env python3
"""Synthèse locale des rapports réels ; aucune exécution du jeu."""
import argparse
from collections import Counter
import hashlib
import json
import math
import re
from datetime import datetime, timezone
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('artefact', type=Path)
parser.add_argument('--job', type=int, required=True)
parser.add_argument('--run', type=int, required=True)
parser.add_argument('--artifact-id', type=int, required=True)
parser.add_argument('--logs', type=Path)
parser.add_argument('--sortie', type=Path, default=Path(__file__).parent/'banc-synthese')
args = parser.parse_args()
racine = args.artefact
args.sortie.mkdir(parents=True, exist_ok=True)
attendus = {'avant': 'ef078b5d59e8148a751fc535cc25cf59b8c0a1eec5355cbd17bf4d0cec5a9902',
            'apres': 'c93ecdb85f7941b693dbe046809af5f75f14a2adc324d83a547a4e03f460d1b6'}

def lire(nom, defaut=None):
    p = racine/nom
    return json.loads(p.read_text()) if p.exists() else defaut

def empreinte(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def nettoyer(texte):
    if texte is None:
        return None
    texte = str(texte)
    texte = re.sub(r'file://[^\s"<>]+', '[URL locale omise]', texte)
    texte = re.sub(r'wss?://[^\s"<>]+', '[point DevTools omis]', texte)
    texte = re.sub(r'/(?:Users|home|workspace|tmp|private|var)/[^\s"<>]+', '[chemin local omis]', texte)
    texte = re.sub(r'(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?(?![\w.])', '[adresse omise]', texte)
    return texte

def nombre(x):
    return isinstance(x, (float, int)) and not isinstance(x, bool) and math.isfinite(x)

def delta(a, b):
    return round(b-a, 3) if nombre(a) and nombre(b) else None

contexte = lire('CONTEXTE.json', {})
env_text = (racine/'ENVIRONNEMENT.txt').read_text() if (racine/'ENVIRONNEMENT.txt').exists() else ''
env_lignes = [l.strip() for l in env_text.splitlines() if l.strip()]
machine = {'runner': 'macos-15 standard', 'type': 'VM distante GitHub Actions, différente du Mac de David'}
for ligne in env_lignes:
    if ligne.startswith('Google Chrome '): machine['chrome'] = ligne
    elif re.fullmatch(r'v\d+\.\d+\.\d+', ligne): machine['node'] = ligne
    elif ligne.startswith('ProductVersion:'): machine['macOS'] = ligne.split(':', 1)[1].strip()
    elif ligne.startswith('BuildVersion:'): machine['buildOS'] = ligne.split(':', 1)[1].strip()
    elif ligne in ['arm64', 'x86_64']: machine['architecture'] = ligne
sonde = lire('mire-native/rapport.json', {})
observation_sonde = sonde.get('observation') or {}
sonde_resumee = {k: sonde.get(k) for k in ['valide', 'autoriseEssaiBitume', 'budgetMs']}
sonde_resumee['adaptateur'] = observation_sonde.get('adaptateur')
sonde_resumee['visibilite'] = observation_sonde.get('visibilite')
sonde_resumee['pixelsConformes'] = {k: v.get('pixels', {}).get('fractionConforme') for k, v in sonde.get('captures', {}).items()}
controles_sonde = {
    'rapportPresent': (racine/'mire-native/rapport.json').exists(),
    'presentationDeclareeValide': sonde.get('valide') is True,
    'essaiBitumeAutorise': sonde.get('autoriseEssaiBitume') is True,
    'pageVisible': observation_sonde.get('visibilite') == 'visible',
    'adaptateurNonLogiciel': (observation_sonde.get('adaptateur') or {}).get('logiciel') is False,
    'sansErreur': not sonde.get('erreurs') and not observation_sonde.get('erreurs') and not sonde.get('echec'),
    'peripheriqueConserve': observation_sonde.get('perdu') is None,
}
for vue in ['page', 'canvas']:
    pixels = ((sonde.get('captures') or {}).get(vue) or {}).get('pixels') or {}
    # Reprendre les seuils de webgpu-presentation.mjs ; un drapeau de réussite seul
    # ne prouve pas que la page et la toile ont présenté les pixels attendus.
    controles_sonde['pixels_' + vue] = pixels.get('valide') is True and all(
        nombre(pixels.get(k)) and .995 <= pixels[k] <= 1
        for k in ['fractionConforme', 'fractionOpaque'])
sonde_valide = all(controles_sonde.values())
sonde_resumee.update({'recevable': sonde_valide, 'controles': controles_sonde,
                     'anomalies': [k for k, v in controles_sonde.items() if not v]})
logs = args.logs.read_text() if args.logs and args.logs.exists() else ''
statuts = {}
for cote, circuit, etat in re.findall(r'Banc (avant|apres) circuit (\d+) (terminé|en échec)', logs):
    statuts[(cote, int(circuit))] = 'reussi' if etat == 'terminé' else 'echec'

resultats, bruts = [], {}
for circuit in range(9):
    for cote in ['avant', 'apres']:
        p = racine/'mesures'/f'{cote}-circuit-{circuit}.json'
        if not p.exists():
            resultats.append({'circuit': circuit, 'variante': cote, 'present': False, 'valide': False, 'anomalies': ['rapport absent']})
            continue
        d = json.loads(p.read_text()); bruts[(circuit, cote)] = d
        banc = d.get('banc') or {}; rendu = banc.get('renduPrincipal') or {}
        env = d.get('environnement') or {}; param = d.get('parametres') or {}
        ref = banc.get('reference') or {}; vis = d.get('visibilite') or {}
        controles = {
            'mirePresentationValide': sonde_valide,
            'htmlAttendu': (d.get('build') or {}).get('sha256') == attendus[cote],
            'modeBanc': param.get('mode') == 'banc', 'fenetreDemandee': param.get('fenetre') is True,
            'piloteNatif': param.get('angle') == 'native', 'qualiteDemandee': param.get('referenceJeu', {}).get('qualite') == 'high',
            'qualiteMesuree': banc.get('qualite') == 'high', 'qualiteReference': ref.get('qualite') == 'high',
            'graine31': ref.get('graine') == 31, 'circuitAttendu': ref.get('circuit') == circuit,
            'vuePoursuite': ref.get('vue') == 'poursuite', 'dureeDemandee20s': param.get('duree') == 20,
            'chauffeDemandee1s': param.get('chauffe') == 1,
            'tailleDemandee1280x720': param.get('taille') == [1280, 720],
            'fenetreMesuree1280x720': banc.get('fenetre') == '1280×720',
            'dimensionsImageConnues': bool(re.fullmatch(r'[1-9]\d*×[1-9]\d*', str(banc.get('image', '')))),
            'webgpu': env.get('backend') == 'webgpu' and env.get('webgpu') is True,
            'adaptateurNonLogiciel': env.get('logiciel') is False and not re.search('swiftshader|llvmpipe|software', env.get('gpu', ''), re.I),
            'visibiliteContinue': vis.get('debut') == 'visible' and vis.get('fin') == 'visible' and vis.get('masquages') == 0,
            'courseNonInterrompue': banc.get('interrompu') is False,
            'sansErreur': not d.get('erreurs') and not d.get('fatal'),
            'mesure20sComplete': nombre(banc.get('duree')) and banc['duree'] >= 20,
            'callbacksMesures': nombre(banc.get('images')) and banc['images'] > 0 and all(nombre(banc.get(k)) and banc[k] > 0 for k in ['p50', 'p95', 'pire']),
            'rendusMesures': nombre(rendu.get('images')) and rendu['images'] > 0 and all(nombre(rendu.get(k)) and rendu[k] > 0 for k in ['ips', 'p95', 'pire']),
        }
        for k in controles: controles[k] = bool(controles[k])
        raf = {k: banc.get(k) for k in ['duree', 'images', 'p50', 'p95', 'pire']}
        raf['ipsCalculees'] = round(raf['images']/raf['duree'], 2) if nombre(raf['images']) and nombre(raf['duree']) and raf['duree'] else None
        taux = round(rendu['images']/raf['images'], 4) if nombre(rendu.get('images')) and nombre(raf.get('images')) and raf['images'] else None
        r = {
            'circuit': circuit, 'circuitId': ref.get('circuitId'), 'nom': banc.get('circuit'), 'variante': cote,
            'present': True, 'mesureCommencee': d.get('banc') is not None,
            'fichierBrut': p.name, 'sha256RapportBrut': empreinte(p),
            'statutJournalCI': statuts.get((cote, circuit)), 'valide': all(controles.values()),
            'controles': controles, 'anomalies': [k for k, v in controles.items() if not v],
            'build': d.get('build'), 'parametres': param, 'referenceEffective': ref,
            'environnement': {k: env.get(k) for k in ['navigateur', 'gpu', 'backend', 'webgpu', 'logiciel', 'chronoGpu', 'version', 'gpuModeste', 'resolution', 'fenetre', 'visible']},
            'visibilite': vis, 'interrompu': banc.get('interrompu'),
            'detection': d.get('detection'), 'profilBanc': d.get('profilBanc'), 'profilAuTitre': d.get('profilAuTitre'),
            'raf': raf, 'renduPrincipal': rendu, 'rendusParCallback': taux,
            'fenetreMesuree': banc.get('fenetre'), 'imageMesuree': banc.get('image'), 'preparationMs': banc.get('preparationMs'),
            'fin': {k: (d.get('finBanc') or {}).get(k) for k in ['phase', 'simulationEcoulee', 'joueurs', 'visible', 'imagePrincipale']},
            'erreurs': [nettoyer(x.get('texte') if isinstance(x, dict) else x) for x in d.get('erreurs', [])],
            'fatal': nettoyer(d.get('fatal')), 'nombreAvertissements': len(d.get('avertissements') or []),
            'criteresAGENTS': {
                'rafP95AuPlus16_7': nombre(raf['p95']) and raf['p95'] <= 16.7,
                'rafPireAuPlus29': nombre(raf['pire']) and raf['pire'] <= 29,
                'renduP95AuPlus16_7': nombre(rendu.get('p95')) and rendu['p95'] <= 16.7,
                'renduPireAuPlus29': nombre(rendu.get('pire')) and rendu['pire'] <= 29,
            },
        }
        resultats.append(r)

paires = []
for circuit in range(9):
    a, b = [next(r for r in resultats if r['circuit'] == circuit and r['variante'] == cote) for cote in ['avant', 'apres']]
    if not a['present'] or not b['present']:
        paires.append({'circuit': circuit, 'comparable': False, 'anomalies': ['paire incomplète']}); continue
    controles = {
        'mesuresValides': a['valide'] and b['valide'],
        'memesParametres': a['parametres'] == b['parametres'],
        'memeReferenceEffective': bool(a['referenceEffective']) and a['referenceEffective'] == b['referenceEffective'],
        'memeGPU': a['environnement']['gpu'] is not None and a['environnement']['gpu'] == b['environnement']['gpu'],
        'memeNavigateur': a['environnement']['navigateur'] is not None and a['environnement']['navigateur'] == b['environnement']['navigateur'],
        'memeGPUmodeste': a['environnement']['gpuModeste'] is not None and a['environnement']['gpuModeste'] == b['environnement']['gpuModeste'],
        'memesDimensionsFenetre': a['fenetreMesuree'] is not None and a['fenetreMesuree'] == b['fenetreMesuree'],
        'memesDimensionsRendu': a['imageMesuree'] is not None and a['imageMesuree'] == b['imageMesuree'],
        'memeProfilRendu': bool(a['profilBanc']) and a['profilBanc'] == b['profilBanc'],
    }
    paires.append({'circuit': circuit, 'nom': a['nom'], 'comparable': all(controles.values()), 'controles': controles,
        'anomalies': [k for k, v in controles.items() if not v],
        'deltaApresMoinsAvant': {
            'raf': {k: delta(a['raf'].get(k), b['raf'].get(k)) for k in ['p50', 'p95', 'pire', 'ipsCalculees']},
            'renduPrincipal': {k: delta(a['renduPrincipal'].get(k), b['renduPrincipal'].get(k)) for k in ['ips', 'p95', 'pire']},
            'simulationEcoulee': delta(a['fin'].get('simulationEcoulee'), b['fin'].get('simulationEcoulee')),
        }})

bilan = {'rapportsAttendus': 18, 'rapportsPresents': sum(r['present'] for r in resultats),
         'mesuresChronometrees': sum(r.get('mesureCommencee', False) for r in resultats),
         'mesuresValides': sum(r['valide'] for r in resultats), 'pairesComparables': sum(p['comparable'] for p in paires)}
for cote in ['avant', 'apres']:
    xs = [r for r in resultats if r['variante'] == cote and r['present']]
    bilan[cote] = {'mesuresValides': sum(r['valide'] for r in xs),
        'circuitsCriteresRafTenus': sum(r['valide'] and r['criteresAGENTS']['rafP95AuPlus16_7'] and r['criteresAGENTS']['rafPireAuPlus29'] for r in xs),
        'circuitsCriteresRenduTenus': sum(r['valide'] and r['criteresAGENTS']['renduP95AuPlus16_7'] and r['criteresAGENTS']['renduPireAuPlus29'] for r in xs),
        'criteresRafTousTenus': bool(len(xs) == 9) and all(r['valide'] and r['criteresAGENTS']['rafP95AuPlus16_7'] and r['criteresAGENTS']['rafPireAuPlus29'] for r in xs),
        'criteresRenduTousTenus': bool(len(xs) == 9) and all(r['valide'] and r['criteresAGENTS']['renduP95AuPlus16_7'] and r['criteresAGENTS']['renduPireAuPlus29'] for r in xs),
        'ipsRenduMin': min((r['renduPrincipal'].get('ips') for r in xs if nombre(r['renduPrincipal'].get('ips'))), default=None),
        'ipsRenduMax': max((r['renduPrincipal'].get('ips') for r in xs if nombre(r['renduPrincipal'].get('ips'))), default=None)}
fatals = Counter(r['fatal'].splitlines()[0].strip() for r in resultats if r.get('fatal'))
erreurs_observees = Counter(e.splitlines()[0].strip() for r in resultats for e in r.get('erreurs', []) if e)
absents = [f"{r['variante']}-circuit-{r['circuit']}" for r in resultats if not r['present']]
diagnostic = {'erreursFatalesObservees': dict(fatals), 'erreursObservees': dict(erreurs_observees),
              'rapportsAbsents': absents, 'sondePresentationRecevable': sonde_valide}
if bilan['mesuresChronometrees'] == 0:
    diagnostic.update({
        'phaseEchec': 'non déterminée par les rapports disponibles',
        'constat': f"{bilan['rapportsPresents']}/18 rapports présents, aucun résultat de banc chronométré disponible.",
        'conclusionCadence': 'Aucune donnée de cadence ; les seuils de performance sont non évalués, pas mesurés en échec.'})
    if bilan['rapportsPresents'] == 18 and fatals.get('aucune cible de page :') == 18:
        diagnostic.update({
            'phaseEchec': 'connexion à la cible CDP, avant navigation vers le jeu',
            'constat': 'Les 18 rapports ont banc=null et déclarent « aucune cible de page ». Aucune mesure de 20 secondes n’est disponible.',
            'inference': 'Le serveur DevTools répondait avant la publication de la première cible de page dans cette campagne.'})
rapport = {'format': 'bitume-c1-banc-macos-v1', 'produitUTC': datetime.now(timezone.utc).isoformat(),
    'provenance': {'depot': 'M4D135/bitume', 'run': args.run, 'job': args.job, 'artifact': args.artifact_id,
        'urlRun': f'https://github.com/M4D135/bitume/actions/runs/{args.run}',
        'urlJob': f'https://github.com/M4D135/bitume/actions/runs/{args.run}/job/{args.job}',
        'htmlAttendus': attendus, 'contexteCI': contexte},
    'machine': machine, 'sondePresentation': sonde_resumee,
    'portee': {'horloge': 'réelle, callbacks requestAnimationFrame natifs ; aucune horloge commandée',
        'vue': 'poursuite', 'resolutionDemandee': [1280, 720], 'qualite': 'high', 'graine': 31,
        'dureeSecondes': 20, 'chauffeSecondes': 1, 'repetitionsParVariante': 1,
        'ordre': 'circuits 0 à 8 ; avant puis après, séquentiellement sur la même VM',
        'referenceQualification': 'Mac de David à 1390×1295 ; ces mesures de VM 1280×720 ne le remplacent pas',
        'interpretation': 'p50/p95/pire du banc sont des intervalles de callbacks ; renduPrincipal compte les dessins effectifs. Les deux lectures restent séparées.',
        'limites': ['Un seul passage par version et circuit, dans un ordre avant/après fixe ; pas de conclusion statistique sur les écarts ni de séparation de la charge de la VM et des caches du pilote.',
            'Le même état initial est demandé ; la progression de simulation peut différer lorsque les longs intervalles sont bridés.',
            'Jour, été et poursuite uniquement ; aucune qualification de cockpit, nuit, cycle complet ni Route sans fin.',
            'Aucune cadence n’est tirée des campagnes de captures à horloge commandée.']},
    'bilan': bilan, 'diagnostic': diagnostic, 'paires': paires, 'resultats': resultats}
sortie_json = args.sortie/'BANC-MACOS-0.2.369-0.2.370.json'
sortie_json.write_text(json.dumps(rapport, ensure_ascii=False, indent=2) + '\n')

def f(x):
    return '—' if x is None else f'{x:.2f}'

if bilan['mesuresChronometrees']:
    resume_cadence = f"**Seuils p95 ≤ 16,7 ms et pire ≤ 29 ms :** callbacks conformes sur {bilan['avant']['circuitsCriteresRafTenus']}/9 circuits avant et {bilan['apres']['circuitsCriteresRafTenus']}/9 après ; dessins effectifs conformes sur {bilan['avant']['circuitsCriteresRenduTenus']}/9 avant et {bilan['apres']['circuitsCriteresRenduTenus']}/9 après."
else:
    motifs = [f'« {message} » ({nombre_fois} rapport(s))' for message, nombre_fois in fatals.items()]
    motifs += [f'erreur « {message} » ({nombre_fois} occurrence(s))' for message, nombre_fois in erreurs_observees.items()]
    if absents:
        motifs.append(f'{len(absents)} rapport(s) absent(s)')
    resume_cadence = '**Aucune cadence mesurée.** ' + diagnostic['constat']
    resume_cadence += (' Motifs observés : ' + ' ; '.join(motifs) + '.') if motifs else ' Aucun motif d’échec n’est renseigné dans les rapports.'
    resume_cadence += ' Les seuils de performance restent non évalués.'
resume_sonde = ('**Mire WebGPU : recevable.** Les preuves de présentation de la page et de la toile sont présentes.' if sonde_valide else
    '**Mire WebGPU : non recevable.** Aucune mesure ni paire ne peut être qualifiée ; contrôles manquants ou échoués : ' + ', '.join(sonde_resumee['anomalies']) + '.')

lignes = ['# C1 — banc réel sur Mac distant, 0.2.369 → 0.2.370', '',
    f"Source : [run {args.run}](https://github.com/M4D135/bitume/actions/runs/{args.run}/job/{args.job}), artefact `{args.artifact_id}`.", '',
    f"**{bilan['rapportsPresents']}/18 rapports présents, {bilan['mesuresChronometrees']}/18 mesures chronométrées, {bilan['mesuresValides']}/18 mesures valides, {bilan['pairesComparables']}/9 paires comparables.**", '',
    f"Machine : {machine.get('macOS', 'macOS non relevé')} ({machine.get('architecture', 'architecture non relevée')}), {machine.get('chrome', 'Chrome non relevé')}, Node {machine.get('node', 'non relevé')}. VM GitHub `macos-15` standard, distincte du Mac de David.", '',
    '**Conditions :** poursuite, high, 1280 × 720 demandés, graine 31, 20 secondes réelles après une seconde de chauffe. Avant puis après, circuit par circuit, sur la même VM. Tous les temps ci-dessous sont en millisecondes.', '',
    resume_sonde, '', resume_cadence, '',
    '## Callbacks et images réellement rendues', '',
    '| Circuit | Avant p50 | Avant p95 | Avant pire | Avant ips rendues | Après p50 | Après p95 | Après pire | Après ips rendues | Comparable |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|:---:|']
for circuit, paire in enumerate(paires):
    a, b = [next(r for r in resultats if r['circuit'] == circuit and r['variante'] == cote) for cote in ['avant', 'apres']]
    valeurs = []
    for r in [a, b]:
        valeurs.extend([f((r.get('raf') or {}).get(k)) for k in ['p50', 'p95', 'pire']])
        valeurs.append(f((r.get('renduPrincipal') or {}).get('ips')))
    lignes.append('| ' + f"{circuit} · {a.get('nom') or b.get('nom') or 'mesure non commencée'}" + ' | ' + ' | '.join(valeurs) + ' | ' + ('oui' if paire['comparable'] else 'non') + ' |')
lignes += ['', 'Les colonnes p50/p95/pire mesurent les callbacks de l’écran. La colonne ips rendues provient de `renduPrincipal` ; un callback ne garantit pas qu’une nouvelle image ait été dessinée.', '',
    '## Intervalles des dessins effectifs', '',
    '| Circuit | Avant p95 rendu | Avant pire rendu | Après p95 rendu | Après pire rendu | Dessins/callback avant | Dessins/callback après |',
    '|---|---:|---:|---:|---:|---:|---:|']
for circuit in range(9):
    a, b = [next(r for r in resultats if r['circuit'] == circuit and r['variante'] == cote) for cote in ['avant', 'apres']]
    vals = [f((r.get('renduPrincipal') or {}).get(k)) for r in [a, b] for k in ['p95', 'pire']]
    vals += [f(r.get('rendusParCallback')) for r in [a, b]]
    lignes.append('| ' + str(circuit) + ' | ' + ' | '.join(vals) + ' |')
lignes += ['', '## Conditions de lecture', '',
    '- Critères AGENTS : p95 ≤ 16,7 ms et pire ≤ 29 ms ; examiner également les dessins effectifs et leur cadence.',
    '- Le JSON contient les contrôles de visibilité, interruptions, GPU, qualité, résolution, graine, référence et empreintes HTML pour chaque rapport.',
    '- Une seule mesure par variante : les écarts restent descriptifs, sans répétition permettant d’isoler le bruit de la VM.',
    '- Cette campagne caractérise le Mac distant à 1280 × 720. Elle ne reçoit ni les 60 images/s du Mac de David à 1390 × 1295, ni les autres vues, la nuit, le cycle complet ou la Route sans fin.',
    '- Les captures comparatives utilisent une horloge commandée ; leurs durées et leurs badges FPS ne figurent dans aucune mesure de ce tableau.', '']
(args.sortie/'TABLEAU-BANC-MACOS.md').write_text('\n'.join(lignes))
print(json.dumps(bilan, ensure_ascii=False, indent=2))
