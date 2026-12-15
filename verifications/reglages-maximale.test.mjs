// 0.2.512 (15/12/2026) — Réglages → Image : Maximale sans réduction automatique cachée, réglages rendus visibles
// (Allègement automatique, Détail du décor, Pluie), persistance, retour au profil et détection.
// Les décisions sont celles de src/jeu.js, src/graphismes.js, src/budget-triangles.js et src/autoconfig.js : les blocs du
// jeu sont extraits tels quels, seules les frontières DOM et moteur sont remplacées.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
const require = createRequire(import.meta.url);
for (const m of ['son', 'graphismes', 'detail-peripherique', 'pneus', 'ambiance', 'saisons', 'chaussee', 'meteo', 'conditions-course',
  'qualite', 'cadence', 'menu-arcade', 'championnat', 'budget-triangles', 'zones-detail', 'autoconfig']) require('../src/' + m + '.js');
const B = globalThis.BITUME, G = B.graphismes, T = B.budgetTriangles, A = B.autoconfig;
const source = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
function bloc(debut, fin) {
  const a = source.indexOf(debut), b = source.indexOf(fin, a);
  assert.ok(a >= 0 && b > a, 'bloc de production disponible : ' + debut);
  return source.slice(a, b);
}

// Même banc que verifications/options-image.test.mjs, avec le gouverneur de triangles et les zones de détail réels.
const executer = new Function('B', 'stockage', `
  const appels = { decor: [], rendu: [], ecritures: [] }, elements = new Map(), ecouteurs = new Map();
  const $ = id => { if (!elements.has(id)) elements.set(id, { classList: { add() {} }, dataset: {}, hidden: false }); return elements.get(id); };
  const localStorage = { getItem: k => stockage[k] ?? null, setItem: (k,v) => { stockage[k] = v; appels.ecritures.push(k); } };
  const document = { hidden: false, addEventListener: (k,f) => ecouteurs.set(k,f), querySelectorAll: () => [],
    createElement: () => ({ width: 0, height: 0, getContext: () => ({}) }) };
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x)), ramener = (s,l) => ((s%l)+l)%l;
  const CATALOGUE = [{ id: 'essai', graine: 11, theme: 'foret' }], c = { longueur: 1000 };
  const circuit = () => c, plan = () => ({}), dessinerTrace = () => {}, appliquerCarte = () => {}, suspendreAnnoncesVirages = () => {};
  const rendu = { plafondInitial: 2400 * 1350, resize: v => appels.rendu.push(['resize',v]), setMaxPixels: v => appels.rendu.push(['maxPixels',v]),
    setWorld: () => {}, setNappes: () => {}, setLots: () => {} };
  const gpuModeste = false, EL = { role: null }, retro = { j1: null, j2: null };
  let scene = null, session = null, decorEnrichi = true, graineCourse = 0, cameraEssai = null, horlogeReelle = 0, tPrec = 0, dureeImage = 16, ecran = 'titre';
  const remplirPoses = () => {}, aller = nom => { ecran = nom; }, majPreparation = () => {}, afficherConditions = () => {}, actualiserConditions = () => {};
  B = { ...B,
    decor: { construire: (c,o) => { appels.decor.push(o); return { nappes: [], lots: [], obstacles: [], atmosphere: { sunDirection: [1,1,0] } }; } },
    obstacles: { creer: objets => ({ objets }) },
    conduite: { PARAMS: { vitessePointe: [20,40,60,80,100], maxUtile: 8000, ralenti: 900 }, params() { return this.PARAMS; }, pneusConseilles: () => 'slicks', eauSurPiste: () => 0 },
    circuit: { ecart: (c,a,b) => b-a, echantillon: () => ({ y: 0, devers: 0, pente: 0 }) },
    mesures: { reinitialiser() {} }
  };
  ${bloc('  const OPTIQUE_COURSE = ', '  // Menus FerroView')}
  ${bloc('  function initialiserChoixPneus(', '  function choixPneusLocaux(')}
  ${bloc('  function lireStock(', '  // records et fantômes')}
  ${bloc('  const palier = ', '  // effets permis par le profil résolu')}
  capacitesRendu = B.graphismes.capacites({ msaa: 4, shadowMapScale: 2 }, false, 1);
  B.graphismes.stabiliser(etatProfils, reglages.qualite, 0, 0);
  ${bloc('  const PORTEE_VUE = ', '  // ---------------------------------------------------------------- séances')}
  ${bloc('  function lotsPrincipaux(', '  function lotsGlaces(')}
  function lancer(type, i) {
    restaurerReference();
    const sc = installer(i), joueur = { id: 0, joueur: true, etat: { s: 0, d: 0, v: 0 } };
    session = { type, i, c: sc.c, locaux: [0], cour: [], prec: [], meteo: {}, course: {
      joueur, voitures: [joueur], feux: {}, sAvant: new Float64Array(1)
    } };
    return session;
  }
  const cadence = B.cadence.creer({ hz: 120, maxPas: 14, mode: reglages.cadence });
  const RANGS_VUE = { vue: 0, vue2: 1, vue3: 2, vue4: 3, vuePret: 0, vuePret2: 1, vuePret3: 2, vuePret4: 3,
    vueDepart: 0, vueDepart2: 1, vueDepart3: 2, vueDepart4: 3 };
  const reglerVue = () => {};
  ${bloc("  document.addEventListener('change', e => {", "  for (const nom of ['general', 'moteur', 'effets'])")}
  ${bloc('  function restaurerReference()', '  // Banc (console)')}
  ${bloc('  function meteoPourConditions(', '  function surfaceAnnoncee(')}
  lancer('course',0);
  return { reglages, stockage, appels, maximale, allegementActif, qualiteReductible, reglerGouverneur, reglerZonesDetail, optiqueCourse,
    get session() { return session; }, get scene() { return scene; }, get profil() { return profilDe(session); },
    choisir: (name,value) => ecouteurs.get('change')({ target: { name, value } }) };
`);
const jeu = (prefs = {}) => executer(B, { 'bitume.reglages': JSON.stringify(prefs) });
const NOUVEAUX = ['allegement', 'detail', 'pluie'];
const HZ8 = 1 / 8;   // 8 images par seconde : la charge la plus lourde des bancs de la mission

test('gouverneur de triangles : sans baisse, ni densité sous le nominal ni niveau de charge, même à 8 images/s', () => {
  // Fine (allègement actif) : comportement inchangé, la densité tombe à MIN et le niveau monte à 3.
  const fine = T.creer();
  for (let i = 0; i < 80; i++) T.regler(fine, HZ8, HZ8 * 1000, 1000 / 60);
  assert.equal(fine.applique, T.MIN); assert.ok(fine.lambda < T.MIN + 1e-3); assert.equal(fine.niveau, 3);
  // Sans baisse : dix secondes à 8 images/s ne retirent rien.
  const maxi = T.creer();
  for (let i = 0; i < 80; i++) {
    T.regler(maxi, HZ8, HZ8 * 1000, 1000 / 60, true);
    assert.ok(maxi.applique >= 1 && maxi.lambda >= 1, 'image ' + i + ' : ' + maxi.applique + ' / ' + maxi.lambda);
    assert.equal(maxi.niveau, 0); assert.equal(maxi.pression, 0);
  }
  // Un gouverneur déjà chargé revient d'un coup au nominal, même sur une image écartée (retour d'onglet : dt nul).
  T.regler(fine, 0, 0, 1000 / 60, true);
  assert.equal(fine.applique, 1); assert.equal(fine.lambda, 1); assert.equal(fine.niveau, 0);
  // La hausse en réserve reste permise : des images deux fois plus rapides que la cible montent au-dessus du nominal.
  const vif = T.creer();
  for (let i = 0; i < 1200; i++) T.regler(vif, 1 / 120, 1000 / 120, 1000 / 60, true);
  assert.ok(vif.applique > 1 && vif.applique <= T.MAX, 'hausse permise : ' + vif.applique);
  // Puis une surcharge la ramène au nominal, jamais en dessous.
  for (let i = 0; i < 80; i++) T.regler(vif, HZ8, HZ8 * 1000, 1000 / 60, true);
  assert.equal(vif.applique, 1); assert.equal(vif.niveau, 0);
});

test('graphismes : trois réglages visibles de plus, table Maximale unique et valide', () => {
  assert.deepEqual(G.OPTIONS.allegement.slice(), ['profil', 'oui', 'non']);
  assert.deepEqual(G.OPTIONS.detail.slice(), ['profil', 'low', 'medium', 'high', 'ultra']);
  assert.deepEqual(G.OPTIONS.pluie.slice(), ['profil', 'low', 'medium', 'high']);
  assert.ok(Object.isFrozen(G.MAXIMALE));
  // Les onze options que Maximale poussait déjà, plus les trois nouvelles ; chaque valeur est une valeur du menu.
  assert.deepEqual(Object.keys(G.MAXIMALE).sort(), ['allegement', 'anticrenelage', 'definition', 'detail', 'faune', 'foule', 'halo',
    'horizon', 'matieres', 'optimisations', 'ombres', 'pluie', 'reflets', 'vegetation'].sort());
  for (const [cle, valeur] of Object.entries(G.MAXIMALE)) assert.ok(G.OPTIONS[cle].includes(valeur) && valeur !== 'profil', cle);
  assert.equal(G.MAXIMALE.allegement, 'non'); assert.equal(G.MAXIMALE.detail, 'ultra'); assert.equal(G.MAXIMALE.pluie, 'high');
  // Des valeurs anciennes ou corrompues reviennent au profil.
  assert.deepEqual(NOUVEAUX.map(k => G.normaliserOptions({ allegement: 'NON ', detail: 'x', pluie: ' HIGH' })[k]), ['non', 'profil', 'high']);
});

test('graphismes : « Selon qualité » reproduit exactement la bascule, le relais et la pluie d’avant pour chaque profil', () => {
  const E = { couloir: .75, etendu: 1.15, complet: 1.8 };
  for (const q of ['low', 'medium', 'high', 'auto']) for (let n = 0; n <= G.NIVEAU_MAX; n++) for (const h of ['profil', 'couloir', 'etendu', 'complet']) {
    const m = G.melange(q, n, { options: { horizon: h } }), p = G.profil(G.resoudre(q, n));
    // Formule de la 0.2.511 : bascule du palier résolu, étirée par l'étendue explicite.
    assert.equal(m.lod.bascule, h === 'profil' ? p.lod.bascule : Math.round(p.lod.bascule * E[m.decor.horizon]), q + n + h);
    assert.equal(m.decor.detail, p.palier); assert.equal(m.pluie, p.palier);
    assert.deepEqual(Object.keys(m.lod), ['bascule']);
  }
});

test('graphismes : Détail du décor et Pluie explicites priment sur le palier, sans portée de coupure', () => {
  for (const q of ['low', 'medium', 'high', 'auto']) {
    for (const d of ['low', 'medium', 'high', 'ultra']) {
      const m = G.melange(q, 2, { options: { detail: d } });
      assert.equal(m.lod.bascule, G.profil(d === 'ultra' ? 'high' : d).lod.bascule, q + d);
      assert.equal(m.decor.detail, d);
      assert.equal(G.melange(q, 2, { options: { detail: d, horizon: 'complet' } }).lod.bascule, Math.round(G.profil(d === 'ultra' ? 'high' : d).lod.bascule * 1.8));
    }
    for (const r of ['low', 'medium', 'high']) assert.equal(G.melange(q, 0, { options: { pluie: r } }).pluie, r);
  }
});

test('jeu : Maximale pousse toute la table, n’allège rien et sa sortie rend au profil ce qu’elle avait poussé', () => {
  const j = jeu();
  assert.equal(j.maximale(), false); assert.equal(j.allegementActif(), true);
  j.choisir('qualite', 'max');
  assert.equal(j.reglages.qualite, 'high'); assert.equal(j.reglages.sansReduction, 'oui'); assert.equal(j.maximale(), true);
  for (const [cle, valeur] of Object.entries(G.MAXIMALE)) assert.equal(j.reglages[cle], valeur, cle);
  assert.equal(j.allegementActif(), false);
  // Persistance : la Maximale relue est la même, sans nouvelle reprise.
  const stocke = JSON.parse(j.stockage['bitume.reglages']);
  const relu = jeu(stocke);
  assert.equal(relu.maximale(), true);
  for (const [cle, valeur] of Object.entries(G.MAXIMALE)) assert.equal(relu.reglages[cle], valeur, 'relu ' + cle);
  // « Selon qualité » choisi ensuite en Maximale reste un choix du joueur, gardé au rechargement.
  j.choisir('detail', 'profil');
  assert.equal(jeu(JSON.parse(j.stockage['bitume.reglages'])).reglages.detail, 'profil');
  // Le joueur peut rallumer l'allègement en Maximale : c'est alors un choix visible.
  j.choisir('allegement', 'oui'); assert.equal(j.allegementActif(), true);
  j.choisir('allegement', 'non');
  // Fine : chaque valeur encore égale à celle de Maximale revient au profil ; l'allègement « Selon qualité » est actif.
  j.choisir('qualite', 'high');
  assert.equal(j.reglages.sansReduction, 'non'); assert.equal(j.maximale(), false);
  for (const cle of Object.keys(G.MAXIMALE)) assert.equal(j.reglages[cle], 'profil', 'retour au profil : ' + cle);
  assert.equal(j.allegementActif(), true);
});

test('jeu : chargement de Maximale normalisé et reprise unique des anciennes Maximale', () => {
  // Valeurs par défaut : rien d'allégé en cachette ne change pour les autres profils.
  const neuf = jeu();
  for (const cle of NOUVEAUX) assert.equal(neuf.reglages[cle], 'profil');
  assert.equal(neuf.reglages.sansReduction, 'non');
  // Maximale n'existe qu'avec Fine ; une valeur mal écrite vaut « non ».
  assert.equal(jeu({ qualite: 'medium', sansReduction: 'oui' }).reglages.sansReduction, 'non');
  assert.equal(jeu({ qualite: 'high', sansReduction: 'OUI' }).reglages.sansReduction, 'non');
  assert.equal(jeu({ qualite: 'high', sansReduction: 42 }).maximale(), false);
  // Une Maximale de la 0.2.511 (sans les trois réglages) reçoit une fois leurs valeurs Maximale : même image qu'avant.
  const ancienne = { qualite: 'high', sansReduction: 'oui', anticrenelage: 'msaa4', ombres: 'ultra', vegetation: 'ultra', faune: 'ultra',
    horizon: 'complet', definition: 'native', reflets: 'on', halo: 'on', optimisations: 'off', matieres: 'on', foule: 'on' };
  const reprise = jeu(ancienne);
  assert.equal(reprise.maximale(), true); assert.equal(reprise.reglages.maximaleRevue, 1);
  for (const [cle, valeur] of Object.entries(G.MAXIMALE)) assert.equal(reprise.reglages[cle], valeur, cle);
  // Une Fine ancienne ne reçoit rien.
  const fine = jeu({ ...ancienne, sansReduction: 'non' });
  for (const cle of NOUVEAUX) assert.equal(fine.reglages[cle], 'profil');
});

test('jeu : à 8 images/s, Maximale garde herbe, faune, forêts, ombres, glaces et pixels ; Fine allège comme avant', () => {
  const j = jeu(), S = j.session, plafonds = depuis => j.appels.rendu.slice(depuis).filter(a => a[0] === 'maxPixels').map(a => a[1]);
  j.choisir('qualite', 'max');
  let avant = j.appels.rendu.length;   // le choix du menu applique lui-même le profil (appliquerPalier)
  for (let i = 0; i < 80; i++) j.reglerGouverneur(S, HZ8, 1000 / 60);
  // Toutes les lectures du gouverneur (herbe-gpu, forets-octa, faune, ombres, MSAA, glaces, plafond de pixels) voient le nominal.
  assert.equal(S.gouv.niveau, 0); assert.equal(T.facteur(), 1); assert.equal(T.densiteContinue(), 1);
  assert.equal(j.qualiteReductible(S), false, 'la cadence Auto n’attend plus une baisse de qualité qui ne viendra pas');
  assert.deepEqual(plafonds(avant), [], 'aucun plafond de pixels posé par la charge');
  // Fine, définition « Selon qualité » : la charge allège et réduit la définition, comme en 0.2.511.
  j.choisir('qualite', 'high');
  assert.equal(j.qualiteReductible(S), true);
  avant = j.appels.rendu.length;
  for (let i = 0; i < 80; i++) j.reglerGouverneur(S, HZ8, 1000 / 60);
  assert.equal(S.gouv.niveau, 3); assert.equal(T.facteur(), T.MIN);
  assert.equal(j.qualiteReductible(S), false, 'niveau 3 atteint : la cadence peut diviser');
  assert.deepEqual(plafonds(avant), [1920 * 1080, 1600 * 900, 1280 * 720]);
  // Allègement coupé à la main en Fine : retour immédiat au nominal.
  j.choisir('allegement', 'non');
  j.reglerGouverneur(S, HZ8, 1000 / 60);
  assert.equal(S.gouv.niveau, 0); assert.equal(T.facteur(), 1);
});

test('jeu : Détail du décor Maximal étire les zones ×2,5 dès le menu et retire le flou lointain', () => {
  const j = jeu();
  j.reglerZonesDetail('complet');
  assert.equal(B.zonesDetail.rayons('ultra')[0], 160);
  const P = G.melange('high', 0);
  assert.ok(j.optiqueCourse(P, 40, 1, null).lointain > 0, 'Fine : flou lointain');
  j.choisir('qualite', 'max');
  j.reglerZonesDetail('complet');
  assert.equal(B.zonesDetail.rayons('ultra')[0], 400);
  assert.equal(j.optiqueCourse(P, 40, 1, null).lointain, 0, 'Maximale : aucun flou');
  // Le choix se voit et se défait : Détail Fin en Maximale rend le flou et les zones normales.
  j.choisir('detail', 'high'); j.reglerZonesDetail('complet');
  assert.equal(B.zonesDetail.rayons('ultra')[0], 160);
  assert.ok(j.optiqueCourse(P, 40, 1, null).lointain > 0);
  B.zonesDetail.regler(1);
});

test('jeu : le relais des forêts, la pluie et l’ombre de pluie lisent les réglages visibles', () => {
  assert.match(source, /facteurRelais = \(P\.decor\.detail === 'high' \|\| P\.decor\.detail === 'ultra' \? 420 : 170\)/);
  assert.match(source, /projection\.palier = profil\.pluie \|\| profil\.palier;/);
  assert.match(source, /const profilOmbrePluie = allegementActif\(\) && /);
  assert.match(source, /B\.budgetTriangles\.regler\(g, tBrut, tBrut \* 1000, cibleMs, !allegementActif\(\)\);/);
  assert.match(source, /ctxCadence\.qualiteReductible = actif && qualiteReductible\(S\);/);
  assert.equal((source.match(/sansReduction === 'oui' \? 2\.5/g) || []).length, 0, 'plus d’étirement caché des zones');
  // La carte d'ombre lointaine n'est plus coupée en Maximale parce que la détection a jugé le GPU modeste.
  assert.equal((source.match(/\(gpuModeste && !maximale\(\)\) \|\| !B\.ombres\.ombresPossibles\(/g) || []).length, 2);
});

test('détection : la mesure du démarrage garde Maximale entière, le bouton Image la remplace', () => {
  const ref = A.reglages('extreme'), recommandes = A.reglages('medium');
  const maxi = { ...ref, qualite: 'high', anticrenelage: 'msaa4', vegetation: 'ultra', faune: 'ultra' };
  // Sans liste à garder (0.2.511) : la qualité égale à la référence passait à « medium » et Maximale tombait.
  assert.equal(A.fusionner(maxi, ref, recommandes, false).valeurs.qualite, 'medium');
  const f = A.fusionner(maxi, ref, recommandes, false, A.CLES);
  assert.deepEqual(f.valeurs, Object.fromEntries(A.CLES.map(k => [k, maxi[k]])));
  assert.deepEqual(f.reference, Object.fromEntries(A.CLES.map(k => [k, ref[k]])));
  assert.deepEqual(f.gardes, A.CLES.filter(k => maxi[k] !== recommandes[k]));
  // Le bouton Image (toutAppliquer) remplace tout, liste ou pas.
  assert.deepEqual(A.fusionner(maxi, ref, recommandes, true, A.CLES).valeurs, recommandes);
  // Sans référence : la liste garde quand même, et la référence suit la recommandation.
  assert.deepEqual(A.fusionner(maxi, null, recommandes, false, A.CLES).reference, recommandes);
});
