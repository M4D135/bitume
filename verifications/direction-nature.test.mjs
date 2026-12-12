// Direction artistique optionnelle de la nature : identité historique, habitats,
// mêmes solides, palettes isolées et propagation aux thèmes secondaires.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
import { test } from 'node:test';
import { catalogueJeu, creerCircuitCatalogue } from '../tools/qualification/circuit-catalogue.mjs';
const require = createRequire(import.meta.url);
require('../src/ecologie.js');
const B = globalThis.BITUME, E = B.ecologie;
const CHAMPS = ['herbe', 'fleurs', 'insectes', 'boisement'];
const sortie = () => Object.seal({ herbe: 0, fleurs: 0, insectes: 0, boisement: 0 });
const sha = objet => createHash('sha256').update(JSON.stringify(objet)).digest('hex');

function empreinteChamp(nature) {
  const hash = createHash('sha256'), buffer = Buffer.alloc(32), e = sortie();
  for (const graine of [0, 11, 47, 0xffffffff]) for (const biome of ['foret', 'cote', 'montagne', 'baikal', 'pacifique']) {
    const champ = E.creer(graine, biome, nature);
    for (let x = -1000; x <= 1000; x += 97) for (let z = -700; z <= 700; z += 83) {
      champ.echantillonner(x, z, e);
      CHAMPS.forEach((cle, i) => buffer.writeDoubleLE(e[cle], i * 8));
      hash.update(buffer);
    }
  }
  return hash.digest('hex');
}

test('champ historique : 7 140 échantillons identiques au bit pour tous les réglages neutres', () => {
  // Mesuré AVANT modification sur ecologie.js de ffee270 (0.2.463). Les nombres
  // sont encodés en Float64 little endian explicite, sans dépendance au CPU.
  const historique = '5880ea63006d1e8969cca256188f7d905989dbff06e3ce7cf4321cd3cab07b03';
  for (const nature of [undefined, null, {}, 'origine', { preset: 'origine' },
    { prairie: 1, fleurs: 1, boisementDecoratif: 1, clairieres: -0, echelle: 1 }]) {
    assert.equal(empreinteChamp(nature), historique);
    const champ = E.creer(11, 'foret', nature);
    assert.equal(champ.signatureDirection, '');
    assert.strictEqual(champ.direction, E.DIRECTIONS.origine);
    assert.equal(champ.physique, undefined, 'aucun cycle vers soi-même');
    assert.deepEqual(Object.keys(champ), ['graine', 'biome', 'echantillonner']);
  }
});

test('réglages : bornes, erreurs explicites, signatures canoniques et recettes immuables', () => {
  assert(Object.isFrozen(E.DIRECTIONS)); assert(Object.isFrozen(E.REGLAGES_DIRECTION));
  for (const p of Object.values(E.DIRECTIONS)) assert(Object.isFrozen(p));
  for (const p of Object.values(E.REGLAGES_DIRECTION)) assert(Object.isFrozen(p));
  const recette = { preset: 'longues-ombres', prairie: 12, fleurs: -3, boisementDecoratif: 5, clairieres: 3, echelle: .01 };
  const avant = structuredClone(recette), champ = E.creer(11, 'foret', recette);
  assert.deepEqual(recette, avant);
  assert.deepEqual(champ.direction, { prairie: 2, fleurs: 0, boisementDecoratif: 2, clairieres: 1, echelle: .5 });
  assert(Object.isFrozen(champ)); assert(Object.isFrozen(champ.direction)); assert(Object.isFrozen(champ.physique));
  const mesure = champ.echantillonner(125, -317), signature = champ.signatureDirection;
  recette.prairie = 0; recette.echelle = 3;
  assert.deepEqual(champ.echantillonner(125, -317), mesure);
  assert.equal(champ.signatureDirection, signature);
  assert.throws(() => { champ.direction.prairie = 0; }, TypeError);
  assert.throws(() => { E.DIRECTIONS['longues-ombres'].clairieres = 0; }, TypeError);
  for (const nature of [false, 0, [], new Date(), 'inconnu', { preset: null }, { prairie: null }, { fleurs: '1' },
    { prairie: NaN }, { echelle: Infinity }, { clairieres: -Infinity }, { praire: 1 }]) assert.throws(() => E.normaliserDirection(nature));
  assert.deepEqual(E.normaliserDirection({ echelle: 100, prairie: -10, clairieres: -1 }),
    { prairie: 0, fleurs: 1, boisementDecoratif: 1, clairieres: 0, echelle: 3 });
  for (const [id, direction] of Object.entries(E.DIRECTIONS)) {
    assert.equal(E.signatureDirection(id), E.signatureDirection({ ...direction }));
    assert.equal(E.signatureDirection(id), E.signatureDirection({ preset: id }));
  }
  assert.equal(E.signatureDirection({ clairieres: -10, prairie: 1, echelle: 1 }), '');
  assert.equal(JSON.stringify(champ), JSON.stringify(E.creer(11, 'foret')), 'les métadonnées ne grossissent pas les messages sérialisés');
});

test('champs dirigés : déterminisme, continuité et habitats bornés avec sortie scellée réutilisée', () => {
  const hasard = Math.random, a = sortie(), b = sortie(), proche = sortie();
  Math.random = () => { throw new Error('Le champ ne consomme aucun hasard global'); };
  try {
    for (const nature of [...Object.keys(E.DIRECTIONS), { prairie: 2, fleurs: 2, boisementDecoratif: 2, clairieres: 1, echelle: .5 }])
      for (const biome of ['foret', 'pacifique', 'montagne']) {
        const champ = E.creer(11, biome, nature), repetee = E.creer(11, biome, nature), historique = E.creer(11, biome);
        let variations = 0;
        for (let x = -700; x <= 700; x += 43) for (let z = -600; z <= 600; z += 47) {
          assert.strictEqual(champ.echantillonner(x, z, a), a);
          assert.deepEqual(a, repetee.echantillonner(x, z, b));
          assert.deepEqual(Object.keys(a), CHAMPS);
          for (const v of Object.values(a)) assert(Number.isFinite(v) && v >= 0 && v <= 1);
          assert(a.fleurs <= a.herbe && a.insectes <= a.herbe, 'fleurs et insectes ont un habitat herbeux');
          if (!a.herbe) { assert.equal(a.fleurs, 0); assert.equal(a.insectes, 0); }
          champ.echantillonner(x + .001, z + .001, proche);
          for (const cle of CHAMPS) assert(Math.abs(a[cle] - proche[cle]) < .002, 'continuité de ' + cle);
          historique.echantillonner(x, z, b);
          if (a.herbe !== b.herbe || a.boisement !== b.boisement) variations++;
          if (champ.physique) assert.deepEqual(champ.physique.echantillonner(x, z, proche), b, 'champ physique aux coordonnées historiques');
        }
        if (champ.signatureDirection) assert(variations > 50, 'le préréglage modifie réellement le milieu');
        for (const [x, z] of [[NaN, 1], [1, Infinity], [-Infinity, 0]]) {
          assert.strictEqual(champ.echantillonner(x, z, a), a);
          assert.deepEqual(Object.values(a), [0, 0, 0, 0]);
        }
      }
  } finally { Math.random = hasard; }
});

test('champs dirigés : commandes indépendantes et clairières spatiales, sans coutures de fenêtre', () => {
  const base = E.creer(11), petite = E.creer(11, 'foret', { prairie: .5 }), dense = E.creer(11, 'foret', { prairie: 1.5 });
  const nue = E.creer(11, 'foret', { prairie: 0 }), sansFleurs = E.creer(11, 'foret', { fleurs: 0 });
  const sansBois = E.creer(11, 'foret', { boisementDecoratif: 0 }), echelle = E.creer(11, 'foret', { echelle: 2 });
  const ouverte = E.creer(11, 'foret', { clairieres: 1 }), fenetreSuivante = E.creer(11, 'foret', { clairieres: 1 });
  const a = sortie(), b = sortie();
  let eclaircies = 0, inchangees = 0, videsBoises = 0;
  for (let x = -1200; x < 1200; x += 37) for (let z = -900; z < 900; z += 41) {
    base.echantillonner(x, z, a);
    assert.equal(petite.echantillonner(x, z, b).herbe, a.herbe * .5);
    assert.equal(dense.echantillonner(x, z, b).herbe, Math.min(1, a.herbe * 1.5));
    assert.deepEqual(Object.values(nue.echantillonner(x, z, b)), [0, 0, 0, a.boisement]);
    assert.equal(sansFleurs.echantillonner(x, z, b).fleurs, 0);
    assert.equal(sansBois.echantillonner(x, z, b).boisement, 0);
    assert.deepEqual(echelle.echantillonner(x, z, b), base.echantillonner(x / 2, z / 2));
    ouverte.echantillonner(x, z, b);
    assert(b.herbe >= a.herbe && b.boisement <= a.boisement);
    if (b.herbe > a.herbe) eclaircies++; else inchangees++;
    if (a.boisement > .1 && b.boisement === 0) videsBoises++;
    assert.deepEqual(b, fenetreSuivante.echantillonner(x, z), 'la position mondiale, seule, détermine le motif');
  }
  assert(eclaircies > 100 && inchangees > 100 && videsBoises > 10, 'poches ouvertes et poches préservées, sans amincissement uniforme');
});

function chargerDecor() {
  for (const nom of ['circuit', 'carene', 'botanique', 'saisons', 'bords', 'destinations', 'bosquets', 'decor']) require('../src/' + nom + '.js');
}
function empreinteSol(decor, couleurs) {
  const hash = createHash('sha256'), buffer = Buffer.alloc(couleurs ? 12 : 40);
  for (const nappe of decor.nappes) {
    for (let i = 0; i < nappe.sommets.length; i += 13) {
      for (let j = 0; j < (couleurs ? 3 : 10); j++) buffer.writeFloatLE(nappe.sommets[i + j + (couleurs ? 10 : 0)], j * 4);
      hash.update(buffer);
    }
    if (!couleurs) hash.update(Buffer.from(nappe.indices.buffer, nappe.indices.byteOffset, nappe.indices.byteLength));
  }
  return hash.digest('hex');
}
function empreinteHerbier(herbier) {
  return sha(herbier.triangles.map(t => [t.points, t.normal, t.color, t.type, t.aire]));
}

test('Longues Ombres : direction visible, solides exacts, cache de palette borné et retour origine exact', () => {
  chargerDecor();
  const definition = catalogueJeu.find(c => c.id === 'forets-du-pacifique');
  assert(definition, 'le vrai circuit pilote figure au catalogue');
  const c = creerCircuitCatalogue(B, definition), geometrieCircuit = sha([c.x, c.y, c.z, c.cap, c.devers, c.courbure]);
  const options = Object.freeze({ qualite: 'medium', vegetation: true, vegetationQualite: 'medium', organique: true, saison: 'printemps', arbres: 220 });
  const d0 = B.decor.comptesHerbier.decoupes, r0 = B.decor.comptesHerbier.reprises;
  const origine = B.decor.construire(c, options), herbier0 = origine.herbier;
  const couleurs0 = empreinteSol(origine, true), sol0 = empreinteSol(origine, false), palette0 = empreinteHerbier(herbier0);
  const creer = E.creer, secondaires = [];
  let dirige;
  E.creer = (graine, biome, nature) => { const champ = creer(graine, biome, nature); secondaires.push(champ); return champ; };
  try { dirige = B.decor.construire(c, { ...options, nature: 'longues-ombres' }); } finally { E.creer = creer; }
  const herbier1 = dirige.herbier;
  assert.equal(dirige.ecologie.signatureDirection, E.signatureDirection('longues-ombres'), 'la scène utilise réellement la recette');
  assert(secondaires.some(e => e.biome === 'pacifique'), 'le thème secondaire du circuit crée son champ');
  for (const champ of secondaires) assert.equal(champ.signatureDirection, dirige.ecologie.signatureDirection, 'direction transmise à chaque thème');
  assert.notEqual(empreinteSol(dirige, true), couleurs0, 'le terrain répond au champ de prairie');
  assert.notEqual(empreinteHerbier(herbier1), palette0, 'l’herbier reçoit la palette de la nouvelle direction');
  assert.notStrictEqual(herbier1, herbier0);
  assert.equal(B.decor.comptesHerbier.decoupes - d0, 1, 'pas de nouvelle découpe géométrique');
  assert.equal(B.decor.comptesHerbier.reprises - r0, 1, 'une palette remplace la précédente sous la même clé');
  const equivalente = B.decor.construire(c, { ...options, nature: { ...E.DIRECTIONS['longues-ombres'] } });
  assert.strictEqual(equivalente.herbier, herbier1, 'une recette équivalente réutilise la même palette');
  const retour = B.decor.construire(c, { ...options, nature: 'origine' }), herbier2 = retour.herbier;
  assert.equal(empreinteSol(retour, true), couleurs0);
  assert.equal(empreinteHerbier(herbier2), palette0);
  assert.equal(empreinteHerbier(herbier0), palette0, 'l’ancienne scène reste intacte');
  assert.equal(B.decor.comptesHerbier.decoupes - d0, 1);
  assert.equal(B.decor.comptesHerbier.reprises - r0, 2);
  for (const autre of [dirige, equivalente, retour]) {
    assert.equal(empreinteSol(autre, false), sol0, 'géométrie, normales, matières et indices inchangés');
    for (const cle of ['obstacles', 'arbres', 'mobilesPhysX', 'limites']) assert.deepEqual(autre[cle], origine[cle], cle + ' exacts');
  }
  assert.equal(sha([c.x, c.y, c.z, c.cap, c.devers, c.courbure]), geometrieCircuit, 'le circuit ne reçoit aucune modification');
  const bosquets = decor => decor.lots.filter(l => l.bosquets).flatMap(l => l.objets);
  assert(bosquets(origine).length > 0);
  assert.notEqual(sha(bosquets(dirige)), sha(bosquets(origine)), 'les bosquets décoratifs répondent à la direction');
  for (const o of bosquets(dirige)) assert(!o.collision && !o.solidePhysX, 'aucun bosquet dirigé ne devient solide');
  console.log(JSON.stringify({ nature: 'longues-ombres', circuit: c.id, arbresPhysiques: origine.arbres.length,
    obstaclesSHA256: sha(origine.obstacles), geometrieSolSHA256: sol0, couleursOrigineSHA256: couleurs0,
    couleursDirigeesSHA256: empreinteSol(dirige, true), bosquetsOrigine: bosquets(origine).length,
    bosquetsDiriges: bosquets(dirige).length, decoupesHerbier: 1, reprisesPalette: 2 }));
});

test('préqualification visuelle Longues Ombres : cinq préréglages high/été, vrais sols et solides identiques', () => {
  chargerDecor();
  // Modules présents dans le jeu livré, y compris les parcelles et la végétation.
  // Aucune limite artificielle du nombre d’arbres, aucun profil medium de substitution.
  for (const nom of ['graphismes', 'couverts', 'vegetation', 'prairie-proche', 'forets', 'signalisation-course']) require('../src/' + nom + '.js');
  const wasm = readFileSync(new URL('../src/herbier/noyau.wasm', import.meta.url));
  const sourceWasm = readFileSync(new URL('../src/herbier-wasm.js', import.meta.url), 'utf8').replace('__BITUME_HERBIER_WASM__', wasm.toString('base64'));
  runInThisContext(sourceWasm, { filename: 'herbier-wasm-prequalification.js' });
  const definition = catalogueJeu.find(c => c.id === 'forets-du-pacifique');
  assert(definition, 'le circuit pilote réel est obligatoire');
  const c = creerCircuitCatalogue(B, definition), geometrieCircuit = sha([c.x, c.y, c.z, c.cap, c.devers, c.courbure]);
  const profil = B.graphismes.melange('high', 0, { decor: 'high', options: {} }), veut = profil.decor;
  // Même recette que voeuDecor()/installer() pour une référence enrichie high,
  // dans un profil Chrome neuf : les choix Image indépendants restent « profil ».
  const options = Object.freeze({ qualite: 'high', saison: 'ete', vegetation: veut.vegetation,
    vegetationQualite: veut.vegetationQualite, matieres: veut.matieres, horizon: veut.horizon,
    decorCinema: veut.decorCinema !== false, neigeVolume: true, decorProgressif: true,
    echelleBascule: profil.lod.bascule / B.graphismes.profil('high').lod.bascule,
    herbierWasm: true, solsProceduraux: true, pierresProcedurales: veut.matieres,
    organique: true, public: veut.foule !== false });
  assert.equal(options.vegetationQualite, 'high');
  assert.equal(options.horizon, 'complet');
  assert.equal(options.decorCinema, false);
  assert.equal(Object.hasOwn(options, 'arbres'), false);
  const noms = Object.keys(E.DIRECTIONS);
  assert.deepEqual(noms, ['origine', 'clairieres', 'sous-bois', 'prairie-fleurie', 'longues-ombres']);
  const creer = E.creer, preuves = [];
  let origine, sol0;
  for (const nature of noms) {
    const secondaires = [];
    let decor;
    E.creer = (graine, biome, recette) => { const champ = creer(graine, biome, recette); secondaires.push(champ); return champ; };
    try { decor = B.decor.construire(c, { ...options, nature }); } finally { E.creer = creer; }
    // installer() prépare les lots non forestiers avant la première image.
    // Le semis progressif des bosquets doit donc être matérialisé, sans créer de GPU.
    for (const lot of decor.lots) if (!lot.foret) lot.preparerDetail?.();
    assert.equal(decor.qualite, 'high');
    assert.equal(decor.ecologie.signatureDirection, E.signatureDirection(nature));
    assert(secondaires.some(champ => champ.biome === 'pacifique'), nature + ' atteint le thème secondaire');
    for (const champ of secondaires) assert.equal(champ.signatureDirection, E.signatureDirection(nature), nature + ' propagé à chaque thème');
    const sol = empreinteSol(decor, false);
    if (!origine) { origine = decor; sol0 = sol; }
    else {
      assert.equal(sol, sol0, nature + ' : géométrie, normales, matières et indices des sols identiques');
      for (const cle of ['obstacles', 'arbres', 'mobilesPhysX', 'limites'])
        assert.deepEqual(decor[cle], origine[cle], nature + ' : ' + cle + ' exacts');
    }
    assert.equal(sha([c.x, c.y, c.z, c.cap, c.devers, c.courbure]), geometrieCircuit, nature + ' : circuit inchangé');
    const bosquets = decor.lots.filter(lot => lot.bosquets).flatMap(lot => lot.objets);
    assert(bosquets.length > 0, nature + ' possède ses bosquets décoratifs');
    for (const objet of bosquets) assert(!objet.collision && !objet.solidePhysX, nature + ' : bosquet non solide');
    preuves.push({ nature, signature: decor.ecologie.signatureDirection, arbresPhysiques: decor.arbres.length,
      arbresSHA256: sha(decor.arbres), obstaclesSHA256: sha(decor.obstacles), geometrieSolSHA256: sol,
      bosquetsDecoratifs: bosquets.length, themes: [...new Set(secondaires.map(champ => champ.biome))] });
  }
  console.log(JSON.stringify({ prequalification: 'nature-high-ete', circuitId: c.id, graineCircuit: c.graine,
    options, geometrieCircuitSHA256: geometrieCircuit, identites: ['arbres', 'obstacles', 'mobilesPhysX', 'limites', 'geometrieSol', 'geometrieCircuit'],
    preuves, valide: true, performancesMateriellesQualifiees: false }));
});
