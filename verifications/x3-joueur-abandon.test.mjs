// Mission X3 (10/12/2026), partie joueur : le choc fatal du joueur. Vraie production de src/jeu.js, exécutée isolément
// (bacs à sable) : l'annonce « Explosion · abandon », l'écriture de l'heure et de la cause de l'abandon (j.tAbandon
// est lu par les résultats), la naissance de la scène du pilote (comptée une fois), le délai des résultats (bas-côté,
// 6 s au plus tard, Entrée pour passer), le titre des résultats et le garde de l'annonce de récupération (un choc
// fatal ne promet plus les extincteurs au stand). Le cœur (course.js) et src/pilote-piste.js ne sont pas dans
// l'arbre : les contrats sont ceux de docs/reprise/MISSION-SPARK-X3-EJECTION-PISTE-2026-12-10.md.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

const jeu = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
function extraire(nom) {
  const debut = jeu.indexOf('  function ' + nom + '('); assert(debut >= 0, nom);
  let fin = jeu.indexOf('{', debut), niveau = 1;
  for (fin++; niveau && fin < jeu.length; fin++) {
    if (jeu[fin] === '{') niveau++;
    else if (jeu[fin] === '}') niveau--;
  }
  assert.equal(niveau, 0, nom); return jeu.slice(debut, fin);
}

// ---------------------------------------------------------------- l'annonce et l'écriture de l'abandon
function seance(options = {}) {
  const voitures = [0, 1].map(id => ({ id, nom: id ? 'J2' : 'Vous', joueur: id === 0, etat: { feu: 0 }, abandon: false,
    fini: false, position: id + 1, tours: 0, meilleur: null, tempsTours: [], tempsFinal: null, causeAbandon: null }));
  return { type: options.type || 'course', i: 0, locaux: options.locaux, vueDehors: false,
    course: { horloge: options.horloge ?? 100, duo: !!options.locaux, joueur: voitures[0], voitures, classement: [0, 1],
      mode: 'course', toursTotal: 3, difficulte: 1, termine: false, drapeau: null, c: { ouvert: false } } };
}
function fabriquerAbandon() {
  const captures = [], scenes = [];
  const B = { pilotePiste: { creer: () => { const pp = { piloteDehors: -1 }; scenes.push(pp); return pp; } } };
  const factory = new Function('B', 'scene', 'creationTardive', 'message', 'sousMessage', `
    ${extraire('creerScenePilotePiste')}
    ${extraire('annoncerAbandon')}
    return { annoncerAbandon, creerScenePilotePiste };
  `);
  const api = factory(B, { decor: {} }, (nom, valeur) => valeur,
    (t, ton, court, qui) => captures.push({ kind: 'message', t, ton, court, qui }),
    (t, qui) => captures.push({ kind: 'sous-message', t, qui }));
  return { ...api, captures, scenes, B };
}

test('le choc fatal du joueur annonce « Explosion · abandon », sur son écran seul', () => {
  const solo = fabriquerAbandon();
  solo.annoncerAbandon(seance(), { type: 'abandon', id: 0, cause: 'explosion' });
  assert.deepEqual(solo.captures, [
    { kind: 'message', t: 'Explosion · abandon', ton: 'rouge', court: false, qui: undefined },
    { kind: 'sous-message', t: 'Entrée · passer aux résultats', qui: undefined }]);
  // écran partagé : chacun sur son écran (qui = indice du pilote local)
  const duo = fabriquerAbandon();
  const S = seance({ locaux: [0, 1] });
  duo.annoncerAbandon(S, { type: 'abandon', id: 1, cause: 'explosion' });
  assert.equal(duo.captures[0].qui, 1, 'l\'annonce va à l\'écran de J2');
  assert.equal(duo.captures[0].t, 'Explosion · abandon');
  duo.captures.length = 0;
  duo.annoncerAbandon(S, { type: 'abandon', id: 0, cause: 'explosion' });
  assert.equal(duo.captures[0].qui, 0, 'celle de J1 va à l\'écran de J1');
});
test('l\'abandon fatal d\'un rival ne s\'annonce pas (il s\'entend et se sent déjà)', () => {
  const api = fabriquerAbandon();
  const S = seance(); S.course.voitures.push({ id: 7, nom: 'Rival', etat: { feu: 0 }, abandon: false });
  api.annoncerAbandon(S, { type: 'abandon', id: 7, cause: 'explosion' });
  assert.deepEqual(api.captures, []);
});
test('l\'heure et la cause de l\'abandon sont écrites : j.tAbandon est lu par les résultats', () => {
  const api = fabriquerAbandon();
  const S = seance({ horloge: 123.5 });
  const v = S.course.voitures[0];
  // le pas du cœur n'a rien posé : l'événement suffit à écrire le contrat
  api.annoncerAbandon(S, { type: 'abandon', id: 0, cause: 'explosion' });
  assert.equal(v.abandon, true, 'abandon écrit');
  assert.equal(v.tAbandon, 123.5, 'tAbandon écrit à l\'horloge du choc');
  assert.equal(v.causeAbandon, 'explosion', 'cause écrite');
  // le cœur l'a déjà posé : jeu.js ne le déplace pas
  const api2 = fabriquerAbandon();
  const S2 = seance({ horloge: 200 });
  const v2 = S2.course.voitures[0];
  v2.abandon = true; v2.tAbandon = 199.25; v2.causeAbandon = 'explosion';
  api2.annoncerAbandon(S2, { type: 'abandon', id: 0, cause: 'explosion' });
  assert.equal(v2.tAbandon, 199.25, 'l\'heure du cœur prime');
  // une cause future sans explosion : écrite, sans annonce ni scène
  const api3 = fabriquerAbandon();
  const S3 = seance({ horloge: 50 });
  api3.annoncerAbandon(S3, { type: 'abandon', id: 1, cause: 'panne' });
  assert.equal(S3.course.voitures[1].tAbandon, 50);
  assert.equal(S3.course.voitures[1].causeAbandon, 'panne');
  assert.deepEqual(api3.captures, []);
});
test('la scène du pilote naît au premier abandon fatal, comptée une fois par séance', () => {
  const scenes = [];
  const factory = new Function('B', 'scene', 'creationTardive', `
    ${extraire('creerScenePilotePiste')}
    return creerScenePilotePiste;
  `);
  // sans module (pas encore dans l'arbre) : rien ne naît, rien ne casse
  const sansModule = factory({}, { decor: {} }, (nom, valeur) => valeur);
  const S = seance();
  assert.equal(sansModule(S), null);
  assert.equal(S.pilotePiste, undefined);
  // avec le module du contrat : créé une seule fois, compté sous son nom
  let creees = 0; const nommes = [];
  const avecModule = factory({ pilotePiste: { creer: () => { creees++; return { piloteDehors: -1 }; } } },
    { decor: {} }, (nom, valeur) => { nommes.push(nom); return valeur; });
  const pp = avecModule(S);
  assert.ok(pp && creees === 1, 'une scène, une création');
  assert.equal(S.pilotePiste, pp);
  assert.deepEqual(nommes, ['pilotePiste'], 'création tardive comptée sous son nom');
  assert.equal(avecModule(S), pp, 'les abandons suivants la retrouvent');
  assert.equal(creees, 1);
  // l'annonce fatale la fait naître dans la séance
  const api = fabriquerAbandon();
  const S2 = seance();
  api.annoncerAbandon(S2, { type: 'abandon', id: 0, cause: 'explosion' });
  assert.equal(api.scenes.length, 1, 'l\'annonce fait naître la scène du module');
  assert.equal(S2.pilotePiste, api.scenes[0], 'la scène est attachée à la séance');
});

// ---------------------------------------------------------------- les résultats : délai et titre
function fabriquerDelai(auBasCote = null) {
  const B = auBasCote ? { pilotePiste: { auBasCote } } : {};
  return new Function('B', `
    ${extraire('delaiResultatsAbandon')}
    return delaiResultatsAbandon;
  `)(B);
}
test('résultats du choc fatal : au bas-côté, 6 s au plus tard, Entrée pour passer', () => {
  let auBasCote = false;
  const delai = fabriquerDelai((pp, id) => auBasCote && id === 0);
  const S = seance({ horloge: 100 }); S.pilotePiste = {};
  const j = S.course.voitures[0];
  j.abandon = true; j.causeAbandon = 'explosion'; j.tAbandon = 100;
  S.course.horloge = 105.99; assert.equal(delai(S, j), false, '5,99 s : la scène joue encore');
  S.course.horloge = 106; assert.equal(delai(S, j), true, '6 s : au plus tard');
  auBasCote = true; S.course.horloge = 101;
  assert.equal(delai(S, j), true, 'le bas-côté atteint ouvre plus tôt');
  auBasCote = false; S.passerResultats = true;
  assert.equal(delai(S, j), true, 'la touche de passage ouvre');
  S.passerResultats = false;
  // sans module ni heure (contract tenu ailleurs) : ni crash, ni ouverture intempestive
  const delaiSans = fabriquerDelai(null);
  const S2 = seance({ horloge: 100 });
  const j2 = { id: 0, abandon: true, causeAbandon: 'explosion', tAbandon: undefined };
  assert.equal(delaiSans(S2, j2), false, 'pas de module, pas d\'heure : on attend l\'heure');
  j2.tAbandon = 94; S2.course.horloge = 100;
  assert.equal(delaiSans(S2, j2), true, '6 s tenues sans module');
});
test('la touche de passage n\'est consommée que pendant la scène du joueur', () => {
  const passer = ecran => new Function('ecran', `
    ${extraire('touchePasserResultats')}
    return touchePasserResultats;
  `)(ecran);
  const touche = code => ({ code });
  const scene = () => { const S = seance(); S.course.voitures[0].abandon = true;
    S.course.voitures[0].causeAbandon = 'explosion'; return S; };
  const S = scene();
  assert.equal(passer('course')(S, touche('Enter')), true, 'Entrée pendant la scène');
  assert.equal(S.passerResultats, true, 'le passage est marqué');
  const entree = { code: 'Enter' };
  assert.equal(passer('course')(scene(), touche('KeyA')), false, 'une autre touche ne passe pas');
  assert.equal(passer('course')({ ...scene(), resultats: true }, entree), false, 'résultats déjà ouverts');
  assert.equal(passer('course')({ ...scene(), replay: {} }, entree), false, 'en relecture');
  assert.equal(passer('resultats')(scene(), entree), false, 'hors de la course');
  assert.equal(passer('course')({ ...scene(), type: 'demo' }, entree), false, 'la démo n\'a pas de résultats à passer');
  const ordinaire = seance();
  assert.equal(passer('course')(ordinaire, entree), false, 'sans abandon fatal');
  assert.equal(ordinaire.passerResultats, undefined);
});

// ---------------------------------------------------------------- titre des résultats et annonce de récupération
const resultat = jeu.match(/  function montrerResultats\([^)]*\) \{[\s\S]*?\n  \}/)[0];
const chrono = jeu.match(/  function chrono\(t\) \{[\s\S]*?\n  \}/)[0];
const cleCircuit = jeu.match(/  const cleCircuit = [^\n]*\n/)[0];
function titre({ abandon = false, causeAbandon = null, fini = false, position = 12 }) {
  const pilote = { id: 0, joueur: true, position, nom: 'Vous', numero: 1, couleur: [1, 0, 0],
    tours: fini ? 1 : 0, fini, abandon, causeAbandon, tempsFinal: fini ? 125.5 : null, tempsTours: fini ? [125.5] : [], meilleur: null };
  const course = { c: { ouvert: true }, mode: 'course', termine: true, joueur: pilote, voitures: [pilote], classement: [0],
    toursTotal: 1, difficulte: 1, drapeau: null };
  const noeuds = { 'res-sous': {}, 'res-titre': {}, 'res-lignes': {} };
  const contexte = { S: { i: 0, course }, final: true, CATALOGUE: [{ id: 'larche', nom: 'Larche' }], records: {},
    $: id => noeuds[id], document: { querySelector: () => ({}) },
    boutonsResultats() {}, aller() {}, finirClassement() {} };
  runInNewContext(cleCircuit + chrono + '\n' + resultat + '\nmontrerResultats(S, true);', contexte);
  return noeuds['res-titre'].textContent;
}
test('le titre des résultats dit l\'explosion fatale, l\'ancien abandon reste', () => {
  assert.equal(titre({ abandon: true, causeAbandon: 'explosion' }), 'Explosion · abandon');
  assert.equal(titre({ abandon: true }), 'Abandon · voiture détruite');
  assert.match(titre({ fini: true, position: 1 }), /Victoire/);
  assert.match(titre({ fini: true }), /Arrivée · 12e/);
});
function fabriquerRecuperation() {
  const captures = [];
  const factory = new Function('message', 'sousMessage', `
    ${extraire('annoncerRecuperation')}
    return annoncerRecuperation;
  `);
  const fn = factory((t, ton, court, qui) => captures.push({ kind: 'message', t, ton, court, qui }),
    (t, qui) => captures.push({ kind: 'sous-message', t, qui }));
  return { fn, captures };
}
test('un choc fatal n\'est plus annoncé « en feu · extincteurs au stand »', () => {
  const { fn, captures } = fabriquerRecuperation();
  const co = { sansFin: false, voitures: [
    { id: 0, etat: { feu: 1 }, abandon: true, causeAbandon: 'explosion' },
    { id: 1, etat: { feu: 1 } }] };
  fn({ type: 'explosion', id: 0, choc: true }, 0, co);
  fn({ type: 'casse', id: 0 }, 0, co);
  assert.deepEqual(captures, [], 'l\'annonce tient à l\'événement « abandon »');
  // le feu ordinaire (sans éjection) garde ses annonces d'avant
  fn({ type: 'explosion', id: 1, choc: true }, 0, co);
  assert.deepEqual(captures.map(c => c.t), ['Explosion', 'En feu · extincteurs au stand']);
  captures.length = 0;
  fn({ type: 'casse', id: 1 }, 0, co);
  assert.deepEqual(captures.map(c => c.t), ['En feu', 'Retour en piste · extincteurs au stand']);
});

// ---------------------------------------------------------------- le branchement dans la production
test('la garde du rendu voit naître la scène au premier abandon fatal', () => {
  const a = new Function(`
    ${extraire('aAbandonExplosion')}
    return aAbandonExplosion;
  `)();
  assert.equal(a({ voitures: [{ abandon: false }, { abandon: true, causeAbandon: null }] }), false, 'rien de fatal');
  assert.equal(a({ voitures: [{ abandon: true, causeAbandon: 'explosion' }] }), true, 'une épave explosive suffit');
  assert.equal(a({ voitures: [] }), false);
});
test('le drapeau jaune de sa propre épave laisse « Explosion · abandon » à l\'écran', () => {
  const S = seance(), duo = seance({ locaux: [0, 1] }), captures = [];
  duo.course.voitures[1].joueur = true;
  const annoncer = seance => new Function('session', 'message', 'sousMessage', `
    ${extraire('ecransEnPiste')}
    ${extraire('annoncerDrapeau')}
    return annoncerDrapeau;
  `)(seance, (t, ton, court, qui) => captures.push([t, ton, qui]), (t, qui) => captures.push([t, qui]));
  const jaune = { etat: 'jaune', id: 0 };
  annoncer(S)(jaune, S.course, undefined);
  assert.deepEqual(captures.splice(0), [['Drapeau jaune', 'ambre', undefined], ['Vous êtes en danger · allure ralentie, aucun dépassement', undefined]]);
  S.course.voitures[0].causeAbandon = duo.course.voitures[0].causeAbandon = 'explosion';
  for (const etat of ['jaune', 'securite', 'vert']) annoncer(S)({ etat, id: 0 }, S.course, undefined);
  assert.deepEqual(captures.splice(0), [], 'seul en piste : son annonce reste');
  duo.course.voitures[0].nom = 'Joueur 1';
  annoncer(duo)(jaune, duo.course, undefined);
  assert.deepEqual(captures.splice(0), [['Drapeau jaune', 'ambre', 1], ['Joueur 1 est en danger · allure ralentie, aucun dépassement', 1]], 'écran partagé : l\'autre pilote voit le drapeau');
});

test('le branchement X3 est dans la production de jeu.js', () => {
  assert.match(jeu, /case 'abandon': annoncerAbandon\(S, e\); break;/, 'la course traite l\'abandon');
  assert.match(jeu, /case 'abandon': if \(e\.cause === 'explosion'\) creerScenePilotePiste\(S\); break;/, 'la démo fait naître la scène');
  assert.match(jeu, /if \(touchePasserResultats\(session, e\)\) \{ e\.preventDefault\(\); return; \}/, 'Entrée passe aux résultats');
  assert.match(jeu, /j\.abandon && delaiResultatsAbandon\(S, j\)/, 'les résultats lisent le délai');
  assert.match(jeu, /const fatal = !!\(v && v\.abandon && v\.causeAbandon === 'explosion'\);/, 'l\'annonce de récupération garde le fatal');
  assert.match(jeu, /ciblePp\.pilotePiste = creerScenePilotePiste\(ciblePp\);/, 'le rendu fait aussi naître la scène (session, pas vue)');
  assert.match(jeu, /const moteurAReparer = \(enFeu \|\| et\.integriteMoteur < 1\) && !abandonne;/,
    'l\'éjecté n\'a plus de consigne de réparation');
});