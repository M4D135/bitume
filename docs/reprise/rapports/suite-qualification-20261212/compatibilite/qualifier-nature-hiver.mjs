#!/usr/bin/env node
// Qualification documentaire ciblée, exécutée sur les vrais modules du checkout.
// Aucun navigateur, substitut de décor, changement de fixture ou mesure GPU.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../../../../../', import.meta.url), require = createRequire(import.meta.url);
const { B, MODULES_SAISONS, CATALOGUE_SAISONS, creerCircuitSaisons } =
  await import(new URL('tools/qualification/saisons-circuits.mjs', root));
const ajouts = ['bosquets', 'forets', 'vegetation'];
for (const n of ajouts) require(fileURLToPath(new URL('src/' + n + '.js', root)));
const sha = v => createHash('sha256').update(typeof v === 'string' || Buffer.isBuffer(v) ? v : JSON.stringify(v)).digest('hex');
const options = Object.freeze({ qualite: 'high', organique: true, neigeVolume: true, decorProgressif: true,
  horizon: 'complet', decorCinema: false, vegetation: true, vegetationQualite: 'high', matieres: true,
  solsProceduraux: true, pierresProcedurales: true });
const definition = CATALOGUE_SAISONS.find(c => c.id === 'route-des-cimes');
assert(definition); const c = creerCircuitSaisons(definition);
const rapport = { format: 'bitume-direction-nature-hiver-v1', date: '2026-12-12', circuit: definition.id, options,
  version: JSON.parse(readFileSync(new URL('VERSION.json', root), 'utf8')),
  sources: Object.fromEntries([...MODULES_SAISONS, ...ajouts].map(n =>
    [n + '.js', sha(readFileSync(new URL('src/' + n + '.js', root)))])),
  limites: ['Constructions Node des vrais décors, sans rendu ni validation visuelle WebGPU.',
    'Comparaison de géométrie et solides entre directions à saison égale ; la neige en volume est conservée.',
    'p64 est vérifié séparément par le test natif historique, sans retoucher ses références.'], scenes: [], controles: [] };
const cheminRapport = new URL('nature-hiver.json', import.meta.url);
const sauver = () => writeFileSync(cheminRapport, JSON.stringify(rapport, null, 2) + '\n');

function mesurer(d, nature, saison) {
  const geometrie = createHash('sha256'), couleurs = createHash('sha256'), materiaux = new Map();
  const position = Buffer.alloc(40), couleur = Buffer.alloc(12);
  for (const n of d.nappes) {
    geometrie.update(n.surfaceType || '');
    for (let k = 0; k < n.sommets.length; k += 13) {
      for (let j = 0; j < 10; j++) position.writeFloatLE(n.sommets[k + j], j * 4);
      geometrie.update(position);
      for (let j = 0; j < 3; j++) couleur.writeFloatLE(n.sommets[k + 10 + j], j * 4);
      couleurs.update(couleur);
      if (n.surfaceType === 'accotement') {
        const m = n.sommets[k + 9];
        if (!materiaux.has(m)) materiaux.set(m, []);
        materiaux.get(m).push(n.sommets[k + 10], n.sommets[k + 11], n.sommets[k + 12]);
      }
    }
    geometrie.update(Buffer.from(n.indices.buffer, n.indices.byteOffset, n.indices.byteLength));
  }
  const physiques = Object.fromEntries(['arbres', 'obstacles', 'mobilesPhysX', 'limites'].map(k => [k, sha(d[k])]));
  const mesure = { nature, saison, signatureDirection: d.ecologie.signatureDirection,
    geometrieSHA256: geometrie.digest('hex'), couleursSHA256: couleurs.digest('hex'), physiques,
    arbresPhysiques: d.arbres.length, materiaux: Object.fromEntries([...materiaux].map(([m, valeurs]) =>
      [m, { sommets: valeurs.length / 3, couleursSHA256: sha(valeurs) }])) };
  rapport.scenes.push(mesure); sauver();
  console.log(nature + '/' + saison + ' : ' + mesure.arbresPhysiques + ' arbres physiques, empreintes relevées');
  return { mesure, materiaux };
}
const scenes = new Map();
for (const nature of ['origine', 'longues-ombres']) {
  for (const saison of ['ete', 'hiver']) scenes.set(nature + '/' + saison,
    mesurer(B.decor.construire(c, { ...options, nature, saison }), nature, saison));
  const ete = scenes.get(nature + '/ete'), hiver = scenes.get(nature + '/hiver');
  // Le voile est appliqué au matériau 8, puis la fin du vrai constructeur remappe
  // ces sols en 25.125 lorsque solsProceduraux et végétation sont actifs.
  const solHerbeux = hiver.materiaux.get(25.125) || [];
  assert(!hiver.materiaux.has(8), 'remappage procédural réel activé');
  assert(solHerbeux.length > 0 && solHerbeux.every(v => v > .7), 'le voile du sol herbeux reste neigeux après remappage : ' + nature);
  const m14 = hiver.materiaux.get(14.25) || [];
  assert(m14.length > 3000, 'la bande organique est réellement présente');
  assert.deepEqual(m14, ete.materiaux.get(14.25), '14.25 reste hors du voile saisonnier : ' + nature);
  const routeHiver = hiver.materiaux.get(21.125), routeEte = ete.materiaux.get(21.125);
  assert(routeHiver.length > 3000 && routeHiver.length === routeEte.length);
  assert(routeHiver.every((v, i) => v >= routeEte[i]), 'chaussée hivernale au moins aussi claire : ' + nature);
  assert((hiver.materiaux.get(25)?.length || 0) > 3000, 'congères en volume conservées');
  rapport.controles.push({ nature, voileSolHerbeuxRemappe25125: true, horsVoile1425: true, chausseeHivernale: true, congeresVolume: true });
  sauver();
}
for (const saison of ['ete', 'hiver']) {
  const origine = scenes.get('origine/' + saison).mesure, dirigee = scenes.get('longues-ombres/' + saison).mesure;
  assert.equal(dirigee.geometrieSHA256, origine.geometrieSHA256, 'géométrie, normales, UV, matières et indices à saison égale');
  assert.deepEqual(dirigee.physiques, origine.physiques, 'solides et racines à saison égale');
  assert.equal(dirigee.signatureDirection, B.ecologie.signatureDirection('longues-ombres'));
  rapport.controles.push({ saison, directionReelle: true, geometrieEtSolidesIdentiques: true,
    paletteModifiee: dirigee.couleursSHA256 !== origine.couleursSHA256 });
}
assert.notEqual(scenes.get('origine/ete').mesure.couleursSHA256, scenes.get('longues-ombres/ete').mesure.couleursSHA256);
const retour = mesurer(B.decor.construire(c, { ...options, nature: 'origine', saison: 'hiver' }), 'origine-retour', 'hiver');
const hiver0 = scenes.get('origine/hiver').mesure;
for (const k of ['geometrieSHA256', 'couleursSHA256', 'physiques']) assert.deepEqual(retour.mesure[k], hiver0[k], 'retour origine exact : ' + k);
rapport.controles.push({ retourOrigineExact: true }); rapport.ok = true; sauver();
console.log('ok direction nature × hiver : deux directions, deux saisons, retour origine exact ; neige et solides conservés');
