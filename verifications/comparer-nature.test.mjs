import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { PROTOCOLE, PROFILS_CAPTURE, empreinte, creerPlan, jugerVisuel } from '../tools/qualification/parcours-reference-modele.mjs';
import { mesurerPreuveToile } from '../tools/qualification/sonde-webgpu.mjs';
import { NATURES_COMPAREES, optionsComparaisonNature, verifierRapportNature, executerComparaisonNature } from '../tools/qualification/comparer-nature.mjs';

const require = createRequire(import.meta.url); require('../src/ecologie.js');
const E = globalThis.BITUME.ecologie;
const moteur = JSON.parse(readFileSync(new URL('../FERRO.lock.json', import.meta.url))).version;
const sha = b => createHash('sha256').update(b).digest('hex');
function png(width, height, couleur, niveau = 9) {
  const bloc = (nom, data) => {
    const type = Buffer.from(nom), longueur = Buffer.alloc(4), crc = Buffer.alloc(4); longueur.writeUInt32BE(data.length);
    let c = 0xffffffff;
    for (const b of Buffer.concat([type, data])) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0); }
    crc.writeUInt32BE((c ^ 0xffffffff) >>> 0); return Buffer.concat([longueur, type, data, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  const donnees = Buffer.alloc((1 + width * 3) * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++)
    for (let k = 0; k < 3; k++) donnees[y * (1 + width * 3) + 1 + x * 3 + k] = couleur[k];
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('IDAT', deflateSync(donnees, { level: niveau })), bloc('IEND', Buffer.alloc(0))]);
}
const pieces = new Map(NATURES_COMPAREES.map((nature, i) => {
  const couleur = [70 + i * 7, 100 + i * 5, 90 + i * 3], brut = png(24, 24, couleur), presente = png(960, 540, couleur);
  return [nature, { couleur, brut, presente, mesure: { ...mesurerPreuveToile(brut, presente),
    sha256Toile: sha(brut), sha256Presentation: sha(presente), octetsToile: brut.length, octetsPresentation: presente.length } }];
}));

function rapport(nature) {
  const plan = creerPlan({ departs: [2300, 5200], conditions: ['sec-poursuite'], qualite: 'high', nature }, [{ id: 'forets-du-pacifique' }]);
  const direction = E.normaliserDirection(nature), signature = E.signatureDirection(nature);
  const r = { format: 'bitume-parcours-reference', formatVersion: 1, statut: 'sain', qualifications: { sante: 'sain' },
    protocole: { ...PROTOCOLE, empreinte: empreinte(PROTOCOLE) }, plan,
    build: { sha256: 'a'.repeat(64) }, versions: { moteur, physique: 'p64', vehicule: 'monoplace' },
    configuration: { mode: 'visuel', taille: [960, 540], qualite: 'high', images: 3, pas: .05, chauffeImages: 4,
      profilCapture: 'fenetre-blit', ...PROFILS_CAPTURE['fenetre-blit'] }, cadence: [], visuel: [] };
  for (const cas of plan) {
    const reference = { ...cas.reference, circuitId: cas.circuitId, meteo: 'soleil', nature: direction, directionNature: signature };
    const capture = { scenario: 'piste', circuitId: cas.circuitId, build: r.build, erreurs: [], alertes: [], referenceJeu: reference,
      parametres: { ...cas.reference, circuitId: cas.circuitId, images: 3, pas: .05, chauffe: 4, taille: [960, 540], angle: 'swiftshader', sansInterface: false,
        diagnosticWebGPU: true, attendreGPUParPas: false, configurationPresentation: 'swiftshader-vulkan-blit', preuveToileParImage: true },
      horloge: { mode: 'raf-commande', pasMs: 50, performancesQualifiees: false },
      environnement: { navigateur: 'Chrome identique', gpu: 'SwiftShader', resolution: [960, 540, 1], webgpu: true, backend: 'webgpu', physx: { ready: true, version: '5' } }, images: [] };
    for (let i = 0; i < 3; i++) {
      const nom = String(i).padStart(4, '0'), temps = (i + 5) * .05, joueur = { id: 0, s: cas.reference.depart + 2.2 * (i + 1), d: 0, v: 44 };
      const observation = { reference, ecran: 'course', type: 'course', phase: 'course', essai: true,
        vehicule: 'monoplace', backend: 'webgpu', deviceLost: false, errorEvents: [], longueur: 9708, joueur,
        nature: { attendue: direction, installee: direction, signature, signatureAttendue: signature, signatureScene: signature } };
      capture.images.push({ fichier: nom + '.png', temps, etat: { horloge: temps, joueurs: [joueur] }, observation,
        vues: { scene: structuredClone(pieces.get(nature).mesure.presentation) },
        preuveToile: { ...structuredClone(pieces.get(nature).mesure), image: i, temps, horsSequence: false, imageSupplementaire: false,
          fichierToile: nom + '-toile.png', fichierPresentation: nom + '-presentation.png' } });
    }
    r.visuel.push({ id: cas.id, rapport: capture, verdict: jugerVisuel(capture, cas, 3) });
  }
  return r;
}
function fixture(t) {
  const racine = mkdtempSync(path.join(tmpdir(), 'bitume-comparer-nature-')); t.after(() => rmSync(racine, { recursive: true, force: true }));
  const entree = path.join(racine, 'nature'), sortie = path.join(racine, 'comparaison');
  for (const nature of NATURES_COMPAREES) {
    const r = rapport(nature), dossier = path.join(entree, nature); mkdirSync(dossier, { recursive: true });
    writeFileSync(path.join(dossier, 'rapport.json'), JSON.stringify(r));
    for (const sequence of r.visuel) {
      const s = path.join(dossier, 'visuel', sequence.id); mkdirSync(s, { recursive: true });
      for (const im of sequence.rapport.images) {
        writeFileSync(path.join(s, im.fichier), pieces.get(nature).presente);
        writeFileSync(path.join(s, im.preuveToile.fichierToile), pieces.get(nature).brut);
        writeFileSync(path.join(s, im.preuveToile.fichierPresentation), pieces.get(nature).presente);
      }
    }
  }
  return { entree, sortie };
}

test('options : dossiers explicites, aucun repli sur un préréglage ou dossier absent', () => {
  assert.throws(() => optionsComparaisonNature([]));
  assert.throws(() => optionsComparaisonNature(['--entree', '/tmp/a', '--sortie', '/tmp/a']));
  assert.throws(() => optionsComparaisonNature(['--entree', '/tmp/a', '--sortie', '/tmp/b', '--ignorer', 'oui']));
  assert.deepEqual(optionsComparaisonNature(['--entree', '/tmp/a', '--sortie', '/tmp/b']), { entree: '/tmp/a', sortie: '/tmp/b' });
});

test('contrat : deux poses high/été, cinq recettes et toutes les preuves sont exigées', () => {
  for (const nature of NATURES_COMPAREES) assert.deepEqual(verifierRapportNature(rapport(nature), nature, moteur), []);
  for (const modifier of [r => r.versions.moteur = '0.3.54', r => r.versions.physique = 'p63', r => r.configuration.qualite = 'medium',
    r => r.plan[0].reference.saison = 'hiver', r => r.plan[0].reference.nature = 'origine', r => r.visuel.pop(),
    r => r.visuel[1].id = r.visuel[0].id, r => r.visuel[0].rapport.parametres.chauffe = 0,
    r => r.visuel[0].rapport.build = { sha256: 'b'.repeat(64) }, r => r.visuel[0].rapport.images[1].preuveToile.horsSequence = true,
    r => r.visuel[0].rapport.images[1].observation.deviceLost = true]) {
    const r = rapport('clairieres'); modifier(r);
    assert.ok(verifierRapportNature(r, 'clairieres', moteur).length > 0);
  }
});

test('agrégation réelle des fichiers : trente paires vérifiées, quatre comparaisons et galerie autonome', t => {
  const o = fixture(t), r = executerComparaisonNature(o);
  assert.equal(r.valide, true, r.erreurs.join('\n')); assert.equal(r.images.length, 30); assert.equal(r.comparaisons.length, 4);
  assert.equal(r.buildSHA256, 'a'.repeat(64)); assert.equal(r.performancesMateriellesQualifiees, false);
  assert(r.comparaisons.every(c => c.comparable && !c.performancesComparables));
  assert(r.images.every(im => existsPiece(o.sortie, im.toile) && existsPiece(o.sortie, im.presentation)));
  const html = readFileSync(path.join(o.sortie, 'index.html'), 'utf8');
  assert.equal((html.match(/<img /g) || []).length, 30); assert.match(html, /revue artistique/);
  assert.throws(() => executerComparaisonNature(o), /neuf/);
});
function existsPiece(base, relatif) { try { return readFileSync(path.resolve(base, relatif)).length > 0; } catch { return false; } }

test('fichiers absents, PNG réencodé aux mêmes pixels, noir et autre HTML restent des échecs', t => {
  const o = fixture(t), s = 's2300-sec-poursuite';
  unlinkSync(path.join(o.entree, 'origine', 'visuel', s, '0001-toile.png'));
  // Les pixels restent exacts : seul le SHA des octets complets décèle cette substitution.
  const recode = png(960, 540, pieces.get('clairieres').couleur, 1);
  assert.notEqual(sha(recode), pieces.get('clairieres').mesure.sha256Presentation);
  assert.deepEqual(mesurerPreuveToile(pieces.get('clairieres').brut, recode).presentation, pieces.get('clairieres').mesure.presentation);
  writeFileSync(path.join(o.entree, 'clairieres', 'visuel', s, '0000-presentation.png'), recode);
  const noir = png(24, 24, [0, 0, 0]), sousBois = rapport('sous-bois');
  const preuve = sousBois.visuel[0].rapport.images[0].preuveToile;
  preuve.sha256Toile = sha(noir); preuve.octetsToile = noir.length;
  writeFileSync(path.join(o.entree, 'sous-bois', 'visuel', s, preuve.fichierToile), noir);
  writeFileSync(path.join(o.entree, 'sous-bois', 'rapport.json'), JSON.stringify(sousBois));
  const autre = rapport('longues-ombres'); autre.build.sha256 = 'b'.repeat(64);
  writeFileSync(path.join(o.entree, 'longues-ombres', 'rapport.json'), JSON.stringify(autre));
  const r = executerComparaisonNature(o);
  assert.equal(r.valide, false); assert.equal(r.statut, 'echec');
  assert.match(r.erreurs.join('\n'), /origine.*ENOENT/);
  assert.match(r.erreurs.join('\n'), /clairieres.*Octets PNG/);
  assert.match(r.erreurs.join('\n'), /sous-bois.*brut noir/);
  assert.match(r.erreurs.join('\n'), /build-different-pour-nature/);
  assert(r.images.length < 30);
});

test('témoin absent : rapport rouge conservé, aucune comparaison artificiellement réussie', t => {
  const o = fixture(t); unlinkSync(path.join(o.entree, 'origine', 'rapport.json'));
  const r = executerComparaisonNature(o);
  assert.equal(r.valide, false); assert.equal(r.comparaisons.length, 0);
  assert.match(r.erreurs.join('\n'), /origine.*ENOENT/);
  assert.equal(JSON.parse(readFileSync(path.join(o.sortie, 'rapport.json'))).statut, 'echec');
});
