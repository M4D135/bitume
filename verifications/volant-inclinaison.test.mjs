// Volant par inclinaison du téléphone (lot L9 du 9 décembre 2026) : le DeviceOrientation peut tenir le
// rôle d'un volant pour le joueur qui l'active. API absente, permission refusée ou signal perdu : repli
// sur les commandes existantes, jamais de blocage. Les affectations clavier, manette, souris et tactile
// ne sont pas touchées par ce lot.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const ici = path.dirname(fileURLToPath(import.meta.url));
const charger = f => createRequire(import.meta.url)(path.join(ici, '..', 'src', f));
charger('commandes-volant.js');
const V = globalThis.BITUME.commandesVolant;
const I = V.inclinaison;

let nbOk = 0;
function verifier(nom, f) {
  try { f(); nbOk++; console.log('ok  ' + nom); }
  catch (e) { console.error('KO  ' + nom); console.error(e); process.exit(1); }
}

verifier('les clés existantes du module sont conservées, l’inclinaison s’ajoute', () => {
  for (const k of ['noms', 'appareil', 'affecter', 'capture', 'observer', 'lire']) assert.ok(k in V, 'clé existante : ' + k);
  assert.ok(I && typeof I.valeur === 'function');
  assert.ok(Object.isFrozen(V), 'le module reste figé comme avant');
});

verifier('sans capteur (Node, navigateur sans DeviceOrientation), pas de volant par inclinaison', () => {
  assert.equal(I.disponible(), false, 'Node n’a pas de DeviceOrientationEvent');
  assert.equal(I.permissionRequise(), false);
  const calibre = I.creer();
  assert.equal(I.calibrer(calibre, { gamma: Number.NaN, t: 0 }), false, 'gamma absent : pas de calibration');
  assert.equal(I.calibrer(calibre, null), false, 'pas de signal du tout : pas de calibration');
  assert.equal(I.valeur(calibre, { gamma: 12, t: 0 }, 0), null, 'non calibré : null, les commandes existantes restent');
});

verifier('la calibration prend la position tenue ; le neutre commande le zéro', () => {
  const calibre = I.creer();
  assert.equal(I.calibrer(calibre, { gamma: 14, t: 0 }), true);
  assert.equal(calibre.neutre, 14);
  assert.equal(I.valeur(calibre, { gamma: 14, t: 0 }, 0), 0, 'retour au neutre : droit');
  assert.equal(I.valeur(calibre, { gamma: 16, t: 0 }, 0), 0, 'zone morte de 3 degrés autour du neutre');
  assert.equal(I.valeur(calibre, { gamma: -16, t: 0 }, 0), -1, '30 degrés de l’autre côté : à fond à gauche');
});

verifier('l’inclinaison donne un volant borné, à fond à 28 degrés', () => {
  const calibre = I.creer();
  I.calibrer(calibre, { gamma: 0, t: 0 });
  assert.equal(I.valeur(calibre, { gamma: 14, t: 0 }, 0), 0.5, 'moitié de la course à 14 degrés');
  assert.equal(I.valeur(calibre, { gamma: 28, t: 0 }, 0), 1, 'à fond à droite');
  assert.equal(I.valeur(calibre, { gamma: -28, t: 0 }, 0), -1, 'à fond à gauche');
  assert.equal(I.valeur(calibre, { gamma: 90, t: 0 }, 0), 1, 'au-delà de la butée : jamais plus fort que 1');
  assert.equal(I.valeur(calibre, { gamma: -90, t: 0 }, 0), -1);
});

verifier('signal perdu ou capteur mort : null, le jeu reprend ses commandes existantes', () => {
  const calibre = I.creer();
  I.calibrer(calibre, { gamma: 0, t: 100 });
  assert.equal(I.valeur(calibre, { gamma: 14, t: 100 }, 102), 0.5, 'signal frais : il tient le volant');
  assert.equal(I.valeur(calibre, { gamma: 14, t: 100 }, 103), null, 'au-delà de 2,5 s sans évènement : repli');
  assert.equal(I.valeur(calibre, null, 102), null, 'plus de signal du tout : repli');
  assert.equal(I.valeur(calibre, { gamma: Number.NaN, t: 102 }, 102), null, 'gamma mort : repli');
  assert.equal(I.valeur(null, { gamma: 1, t: 0 }, 0), null, 'pas de calibration : repli');
  const agePersonnalise = I.creer();
  I.calibrer(agePersonnalise, { gamma: 0, t: 0 });
  assert.equal(I.valeur(agePersonnalise, { gamma: 10, t: 0 }, 4, 3), null, 'l’âge maximum se règle');
});

verifier('la normalisation des réglages ne garde que oui et non', () => {
  assert.equal(I.normaliser('oui'), 'oui');
  assert.equal(I.normaliser('non'), 'non');
  assert.equal(I.normaliser(undefined), 'non');
  assert.equal(I.normaliser('OUI'), 'non');
});

verifier('les hooooks de src/jeu.js : réglage par joueur, permission iOS, intégration sans blocage', () => {
  const jeu = readFileSync(path.join(ici, '..', 'src', 'jeu.js'), 'utf8');
  assert.match(jeu, /inclinaison: \['non', 'non', 'non', 'non'\]/, 'un choix par joueur, non par défaut');
  assert.match(jeu, /reglages\.inclinaison\[n\] = reglages\.inclinaison\[n\] === 'oui' \? 'oui' : 'non'/, 'valeurs ramenées à oui ou non');
  assert.match(jeu, /addEventListener\('deviceorientation', receptionnerInclinaison\)/, 'le capteur n’est écouté que quand un joueur l’active');
  assert.match(jeu, /DeviceOrientationEvent\.requestPermission\(\)/, 'la permission iOS est demandée dans le geste du réglage');
  assert.match(jeu, /etat !== 'granted'/, 'un refus de permission revient à non, tout au repli');
  assert.match(jeu, /data-inclinaison-calibre/, 'le neutre se calibre dans les réglages de chaque joueur');
  assert.match(jeu, /name="inclinaison' \+ n \+ '"|name="inclinaison'/, 'les radios portent le réglage par joueur');
  // Les trois fonctions de commandes acceptent l’inclinaison sous garde : sans elle (bancs d’essai,
  // réglage absent, capteur mort) elles rendent exactement ce qu’elles rendaient.
  for (const nom of ['commandesJoueur', 'commandesJoueur2', 'commandesJoueurN']) {
    const a = jeu.indexOf('  function ' + nom + '(');
    assert.ok(a >= 0, nom);
    const bloc = jeu.slice(a, jeu.indexOf('\n  }', a));
    assert.match(bloc, /typeof volantInclinaison === 'function'/, nom + ' : garde avant tout appel');
    assert.match(bloc, /volantInclinaison\(/, nom + ' : la source est branchée');
  }
  assert.match(jeu, /Signal perdu ou endormi : les commandes existantes reprennent la main/, 'l’état dit le repli');
  // Les affectations existantes ne sont pas retouchées par ce lot.
  assert.match(jeu, /TOUCHES_DEFAUT/, 'le clavier par défaut reste là');
  assert.doesNotMatch(jeu, /inclinaison.*remplace|remplace.*inclinaison/, 'l’inclinaison ne remplace aucune affectation');
});

console.log('\nvolant-inclinaison : ' + nbOk + '/7 vert');