// Drapeaux de course (lot L5, idées LibreCorsa du 28/11, réécrites) : jaune sur épave (casse, réparation),
// voiture de sécurité virtuelle à l'escalade, drapeau bleu du surclassement, allure imposée sans rien écrire
// dans la caisse. Ces contrôles exercent src/course.js tel quel ; la physique n'est pas mesurée ici, les
// empreintes p62 sont gardées par determinisme-simulation.test.mjs.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const ici = path.dirname(fileURLToPath(import.meta.url));
const charger = f => createRequire(import.meta.url)(path.join(ici, '..', 'src', f));
charger('circuit.js');
charger('conduite.js');
charger('degats.js');
charger('course.js');
const B = globalThis.BITUME;

let nbOk = 0;
function verifier(nom, f) {
  try { f(); nbOk++; console.log('ok  ' + nom); } catch (e) {
    console.error('KO  ' + nom); console.error(e); process.exit(1);
  }
}

const NEUTRE = { gaz: 0, frein: 0, volant: 0, derive: false, haut: false, bas: false, boite: 'auto', aide: 0 };
const circuit = () => B.circuit.creer(11, { theme: 'foret', longueur: 4200 });

// une course passée au vert, toutes les voitures roulent (l'IA conduit chacune, y compris la joueur)
function courseRoulante(graine = 77) {
  const c = circuit();
  const co = B.course.creer(c, { mode: 'course', graine, rivaux: 11, difficulte: 0, placeJoueur: 6, tours: 3 });
  const evs = [];
  let t = 0;
  while (!co.feux.vert && t < 20) { evs.push(...B.course.pas(co, NEUTRE, co.dt)); t += co.dt; }
  assert.ok(co.feux.vert, 'le vert arrive');
  return { c, co, evs };
}
function avancer(co, secondes, marque = []) {
  const n = Math.round(secondes / co.dt);
  for (let k = 0; k < n; k++) marque.push(...B.course.pas(co, B.course.commandesIA(co, co.joueur), co.dt));
}

verifier('ni chrono ni Route sans fin : pas de drapeaux', () => {
  const c = circuit();
  assert.equal(B.course.creer(c, { mode: 'chrono', graine: 5 }).drapeaux, null);
  const coSF = B.course.creer(c, { mode: 'sans-fin', graine: 5, checkpoints: [{ s: 500 }] });
  assert.equal(coSF.drapeaux, null);
  assert.equal(B.course.allureDrapeau(coSF), 0);
});

verifier('piste libre : aucune allure imposée, aucun événement', () => {
  const { co, evs } = courseRoulante();
  avancer(co, 12, evs);
  assert.equal(B.course.allureDrapeau(co), 0);
  assert.equal(evs.filter(e => e.type === 'drapeau').length, 0, 'douze voitures paisibles ne lèvent aucun drapeau');
});

verifier("épave (casse) : jaune d'abord, voiture de sécurité à l'escalade, vert une fois dégagée", () => {
  const { co } = courseRoulante(101);
  const evs = [];
  co.voitures[3].degats.casse = true;
  B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.etat, 'jaune', "la première seconde d'épave lève le jaune");
  assert.equal(B.course.allureDrapeau(co), B.course.DRAPEAU.jauneVitesse);
  assert.ok(evs.some(e => e.type === 'drapeau' && e.etat === 'jaune' && e.id === 3));
  co.horloge += B.course.DRAPEAU.escalade + .1;
  B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.etat, 'securite', "épave tenue : la voiture de sécurité virtuelle sort");
  assert.equal(B.course.allureDrapeau(co), B.course.DRAPEAU.securiteVitesse);
  assert.ok(evs.some(e => e.type === 'drapeau' && e.etat === 'securite' && e.id === 3));
  // épave dégagée mais durée minimum pas écoulée : la sécurité tient
  co.voitures[3].degats.casse = false;
  co.horloge += B.course.DRAPEAU.securiteMin - 1;
  B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.etat, 'securite');
  co.horloge += 2;
  B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.etat, 'vert');
  assert.equal(B.course.allureDrapeau(co), 0);
  assert.ok(evs.some(e => e.type === 'drapeau' && e.etat === 'vert'));
});

verifier("les fantômes d'accident ne lèvent rien : accident bref, feu qui roule ; le feu arrêté lève la sécurité", () => {
  const { co } = courseRoulante(150);
  const evs = [];
  // accident d'une demie-seconde : la décision du 16/11 le remet en piste vite, ce n'est pas une dangerie
  B.conduite.declencherAccident(co.voitures[4].etat, {});
  for (let k = 0; k < 40; k++) B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.etat, 'vert', "un accident de 0,65 s ne lève aucun drapeau (témoins p62)");
  assert.equal(evs.filter(e => e.type === 'drapeau').length, 0);
  // un moteur en feu qui roule : rien non plus
  const e4 = co.voitures[4].etat;
  e4.accident = null; e4.recuperation = null;
  e4.feu = 1; e4.v = 30;
  for (let k = 0; k < 40; k++) B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.etat, 'vert');
  assert.equal(evs.filter(e => e.type === 'drapeau').length, 0);
  // la même voiture en feu s'interrompt : arrêtée depuis arretDelai, la sécurité sort d'emblée
  e4.v = 0;
  for (let k = 0; k < Math.round((B.course.DRAPEAU.arretDelai + .1) * 120); k++) B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.etat, 'securite');
  assert.ok(evs.some(e => e.type === 'drapeau' && e.etat === 'securite' && e.id === 4));
  e4.feu = 0;
});

verifier('jaune seul : grâce écoulée après la dernière épave, la piste se libère', () => {
  const { co } = courseRoulante(160);
  const evs = [];
  co.voitures[3].degats.casse = true;
  B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.etat, 'jaune');
  co.voitures[3].degats.casse = false;
  co.horloge += B.course.DRAPEAU.jauneGrace - 1;
  B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.etat, 'jaune', 'la grâce court encore');
  co.horloge += 2;
  B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.etat, 'vert');
  assert.ok(evs.some(e => e.type === 'drapeau' && e.etat === 'vert'));
});

verifier("drapeau bleu : surclassé d'un tour annoncé, hystérésis, relâché au-delà de 1,9 tour", () => {
  const { co } = courseRoulante(303);
  const evs = [], L = co.c.longueur;
  co.voitures[0].progression = L + 100;                    // la tête a un tour d'avance
  B.course.majDrapeaux(co, evs);
  for (let i = 1; i < co.voitures.length; i++) assert.equal(co.drapeaux.bleu[i], 0, 'la voiture ' + i + ' est bleue');
  const bleus = evs.filter(e => e.type === 'drapeau' && e.etat === 'bleu');
  assert.equal(bleus.length, co.voitures.length - 1);
  assert.ok(bleus.every(e => e.qui === 0));
  // hystérésis : une voiture plus proche n'évince pas celle déjà annoncée
  co.voitures[1].progression = .9 * L;
  B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.bleu[5], 0);
  // au-delà de 1,9 tour, le bleu se relâche
  co.voitures[0].progression = 2 * L + 100; co.voitures[1].progression = 10;
  B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.bleu[5], -1);
  // sous 0,85 tour : jamais de bleu
  co.voitures[0].progression = .5 * L;
  B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.bleu[5], -1);
});

verifier('en course : voiture en feu interrompue → sécurité, peloton contenu, aucun engagement, puis vert', () => {
  const { co, evs } = courseRoulante(404);
  avancer(co, 20, evs);
  assert.equal(co.drapeaux.etat, 'vert', "vingt secondes paisibles d'abord");
  const e4 = co.voitures[4].etat;
  // la voiture 4 prend feu et s'interrompt : chaque pas la ramène à l'arrêt, comme une caisse qui rend l'âme
  const pasFige = () => {
    e4.feu = Math.max(e4.feu || 0, 1);
    e4.v = 0;                       // la caisse rend l'âme : elle ne repart plus du tout
    evs.push(...B.course.pas(co, B.course.commandesIA(co, co.joueur), co.dt));
  };
  for (let k = 0; k < 120 * 3; k++) pasFige();
  assert.equal(co.drapeaux.etat, 'securite', "le feu arrêté lève la voiture de sécurité d'emblée");
  assert.ok(evs.some(e => e.type === 'drapeau' && e.etat === 'securite' && e.id === 4));
  // le relevé d'engagements se prend ici : avant la sécurité, les duels restent libres
  const attaquesAvant = co.statsIa.attaques;
  // pendant la sécurité : allure contenue et aucun engagement neuf
  for (let k = 0; k < 120 * 6; k++) pasFige();
  for (const v of co.voitures) {
    assert.ok(v.etat.v <= B.course.DRAPEAU.securiteVitesse + 3, 'voiture ' + v.id + ' à ' + (v.etat.v * 3.6).toFixed(0) + ' km/h sous sécurité');
  }
  assert.equal(co.statsIa.attaques, attaquesAvant, 'aucun dépassement engagé sous voiture de sécurité');
  // le feu éteint, la voiture reprend : la sécurité tient sa durée minimum puis tombe
  for (let k = 0; k < 120 * 60 && co.drapeaux.etat !== 'vert'; k++) {
    e4.feu = 0;
    B.course.pas(co, B.course.commandesIA(co, co.joueur), co.dt, evs);
  }
  assert.equal(co.drapeaux.etat, 'vert', 'la sécurité finit par tomber');
  assert.equal(B.course.allureDrapeau(co), 0);
});

verifier('X3 : l’épave abandonnée compte tant qu’elle est sur la chaussée, plus une fois poussée dehors', () => {
  const { co } = courseRoulante(707);
  const evs = [];
  const v = co.voitures[3], e = v.etat;
  // même contrat que le choc fatal de 36 m/s : abandon, tAbandon, cause, épave, casse — l'épave fume
  v.abandon = true; v.causeAbandon = 'explosion'; v.tAbandon = co.horloge;
  e.epave = { t0: co.horloge, poussee: 0 };
  e.degats.casse = true;
  e.feu = 0;                        // épave pure : le jaune tient la grâce, pas de feu arrêté
  e.v = 0; e.d = 2;                 // arrêtée sur la chaussée
  B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.etat, 'jaune', "une épave abandonnée sur la chaussée lève le jaune");
  assert.ok(evs.some(x => x.type === 'drapeau' && x.etat === 'jaune' && x.id === 3));
  // épave tenue : la sécurité sort à l'escalade, comme pour toute épave
  co.horloge += B.course.DRAPEAU.escalade + .1;
  B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.etat, 'securite', "épave abandonnée tenue : la voiture de sécurité sort");
  // poussée hors de la chaussée par les commissaires : elle ne compte plus
  e.d = co.c.largeur / 2 + 2;
  co.horloge += B.course.DRAPEAU.securiteMin + 1;
  B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.etat, 'vert', 'dégagée, l’épave ne compte plus : les drapeaux retombent');
  // un abandon sans épave (autre cause) garde l’ancien écartement : jamais un danger, même cassée
  e.d = 2; e.epave = null;
  co.horloge += 1;
  B.course.majDrapeaux(co, evs);
  assert.equal(co.drapeaux.etat, 'vert', "un abandon sans épave n'est pas un danger");
});

verifier('déterminisme : deux courses mêmes graine et même voiture en feu arrêtée, même fin', () => {
  const jouer = graine => {
    const { co, evs } = courseRoulante(graine);
    avancer(co, 20, evs);
    const e4 = co.voitures[4].etat, drapeauxVus = [];
    for (let k = 0; k < 120 * 90 && !co.termine; k++) {
      if (k < 120 * 12) { e4.feu = Math.max(e4.feu || 0, 1); e4.v = 0; }
      else e4.feu = 0;
      const pas = [];
      B.course.pas(co, B.course.commandesIA(co, co.joueur), co.dt, pas);
      for (const e of pas) {
        evs.push(e);
        if (e.type === 'drapeau') drapeauxVus.push(e.etat + ':' + (e.id ?? '-') + ':' + (e.qui ?? '-'));
      }
    }
    return JSON.stringify({
      drapeaux: drapeauxVus, classement: co.classement, phase: co.phase,
      voitures: co.voitures.map(v => [v.position, v.tours, Math.round(v.progression * 1000), v.fini, v.abandon])
    });
  };
  assert.equal(jouer(555), jouer(555), 'à graine égale, les drapeaux et la course sont bit à bit les mêmes');
});

console.log('---');
console.log(nbOk + ' vérifications drapeaux réussies');