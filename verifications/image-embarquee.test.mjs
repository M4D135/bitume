// Image embarquée d'un rival sous la tour de classement (TV2b, 0.2.365 ; David, 29/11 : photos d'une séance
// qualificative télévisée, « RUSSELL » à bord sous le classement). Choix du rival (choisirEmbarquee de src/jeu.js,
// exécuté tel quel), place dans la tour et taille de la toile (src/style.css), garde-fous du rendu.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(root, 'src/jeu.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/style.css'), 'utf8');

function extraire(debut, fin) {
  const a = source.indexOf(debut), b = source.indexOf(fin, a);
  assert.ok(a >= 0 && b > a, 'extrait introuvable : ' + debut);
  return source.slice(a, b);
}
const choix = extraire('  const rouleEmbarquee =', "  // Ligne de l'image embarquée");
function rig() {
  const E = { k: -1, depuis: -Infinity };
  const choisir = new Function('EMBARQUEE', 'EMB_TENUE', choix + '\nreturn choisirEmbarquee;')(E, 8);
  return { E, choisir };
}
// six voitures ; classement donné par ordre d'ids, positions recalculées comme course.js
function course(ordre) {
  const voitures = Array.from({ length: 6 }, (_, id) => ({ id, position: 0, fini: false, abandon: false, etat: { stands: null } }));
  const co = { voitures, classement: [], horloge: 0 };
  classer(co, ordre);
  return co;
}
function classer(co, ordre) { co.classement = ordre.slice(); ordre.forEach((id, r) => { co.voitures[id].position = r + 1; }); }

test('le rival est la voiture qui précède, à défaut celle qui suit, puis la tête', () => {
  const { choisir } = rig(), co = course([3, 1, 0, 2, 4, 5]), j = co.voitures[0];
  assert.equal(choisir(co, j), 1, 'troisième : la deuxième voiture');
  const t = rig(), co2 = course([0, 3, 1, 2, 4, 5]);
  assert.equal(t.choisir(co2, co2.voitures[0]), 3, 'en tête : la deuxième');
  const u = rig(), co3 = course([3, 1, 0, 2, 4, 5]);
  co3.voitures[1].etat.stands = { phase: 'entree' };
  assert.equal(u.choisir(co3, co3.voitures[0]), 2, 'celle de devant au stand : celle de derrière');
  co3.horloge = 20; co3.voitures[2].fini = true;
  assert.equal(u.choisir(co3, co3.voitures[0]), 3, 'devant au stand, derrière arrivée : la tête');
  co3.voitures[3].abandon = true;
  assert.equal(u.choisir(co3, co3.voitures[0]), -1, 'personne en piste autour : aucune image');
});

test('le choix tient huit secondes, sauf si le rival quitte la piste', () => {
  const { E, choisir } = rig(), co = course([3, 1, 0, 2, 4, 5]), j = co.voitures[0];
  assert.equal(choisir(co, j), 1);
  co.horloge = 3; classer(co, [3, 0, 1, 2, 4, 5]);
  assert.equal(choisir(co, j), 1, 'dépassé depuis 3 s : toujours lui');
  co.horloge = 7.9;
  assert.equal(choisir(co, j), 1);
  co.horloge = 8.1;
  assert.equal(choisir(co, j), 3, 'au-delà de 8 s : la voiture qui précède maintenant');
  assert.equal(E.depuis, 8.1);
  co.horloge = 9; co.voitures[3].etat.stands = { phase: 'service' };
  assert.equal(choisir(co, j), 1, 'le rival rentre au stand : changement immédiat');
  assert.equal(E.depuis, 9);
});

test('la toile, la tour et le rendu restent accordés', () => {
  const L = +source.match(/const EMB_L = (\d+)/)[1], H = +source.match(/EMB_H = (\d+)/)[1];
  assert.ok(Math.abs(L / H - 16 / 9) < .01, 'image en 16/9');
  const regle = css.match(/\.embarquee-image \{([^}]+)\}/);
  assert.ok(regle, 'règle de la toile');
  assert.equal(+regle[1].match(/\bwidth: (\d+)px/)[1], L);
  assert.equal(+regle[1].match(/\bheight: (\d+)px/)[1], H);
  assert.match(css, /\.classement li:not\(\.tour-entete\):not\(\.embarquee\) \{ display: grid; \}/, 'la tour entière ne montre pas l’image d’office');
  assert.match(css, /flex-flow: column wrap;[^}]*overflow: hidden;/, 'ce qui ne tient pas passe dans une colonne masquée');
  // une seule image, pour l'affichage du joueur 1 ; peinte seulement vue entière et hors glaces vives
  assert.match(extraire('  function preparerEmbarquee(', '\n  }'), /HUD1\.lignes\.embarquee \|\| \(HUD1\.lignes\.embarquee = ligneEmbarquee\(H\.classement\)\)/);
  assert.equal((source.match(/ligneEmbarquee\(/g) || []).length, 2, 'une définition, un appel');
  assert.match(source, /e\.isIntersecting && e\.intersectionRatio > \.98/);
  assert.match(source, /if \(!avecGlaces && S === session\) peindreEmbarquee\(S, P, sortie\);/);
  // le moteur des glaces retrouve sa taille avant la première glace, et la présentation part avec lui
  assert.match(extraire('  function tailleGlaces(', '\n  }'), /revenir \|\| retro\.rendu\.stats\.pixelRatio !== r/);
  assert.match(extraire('  function libererRenduSecondaire(', '\n  }'), /retro\.presEmbarquee = null/);
  // rien de créé dans le chemin d'une image : options et lampes préparées ou réutilisées
  const peindre = extraire('  function peindreEmbarquee(', '\n  }');
  assert.doesNotMatch(peindre, /creationTardive|createPresentation/);
});
