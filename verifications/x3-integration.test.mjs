// Intégration réelle de la mission X3 (10 décembre 2026) : le contrat de l'épave (src/course.js, src/conduite.js,
// v.abandon + causeAbandon + etat.epave) consommé par src/pilote-piste.js SUR UNE COURSE RÉELLE, et le câblage de
// src/jeu.js (suivre avant animer, lampes des pilotes en feu, creer sur le circuit, lectures position/cap/auBasCote
// pour la caméra qui suit et les résultats). Les tests unitaires par pièce vivent dans x3-ejection-piste (cœur),
// x3-pilote-figure (scène, sur états scriptés) et x3-joueur-* (jeu.js, bacs à sable) ; cette suite recolle les
// trois modules réels et protège les noms du câblage contre un recâblage silencieux.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { test } from 'node:test';

const ici = path.dirname(fileURLToPath(import.meta.url));
const charger = f => createRequire(import.meta.url)(path.join(ici, '..', 'src', f));
for (const f of ['circuit.js', 'pneus.js', 'bords.js', 'mouvements-stand.js', 'equipe-stands.js', 'pilote-piste.js',
                 'conduite.js', 'degats.js', 'contacts.js', 'course.js', 'feu-moteur.js', 'championnat.js'])
  charger(f);
const B = globalThis.BITUME, PP = B.pilotePiste;
const NEUTRE = { gaz: 0, frein: 0, volant: 0, derive: false, haut: false, bas: false, boite: 'auto', aide: 0 };

test('le module réel expose l\'API d\'intégration complète', () => {
  for (const nom of ['creer', 'suivre', 'animer', 'lumieres', 'terminer', 'position', 'cap', 'auBasCote'])
    assert.equal(typeof PP[nom], 'function', 'B.pilotePiste.' + nom + ' doit être une fonction');
});

test('src/jeu.js câble le module : suivre avant animer, lampes, creer sur le circuit', () => {
  const jeu = readFileSync(path.join(ici, '..', 'src', 'jeu.js'), 'utf8');
  const iSuivre = jeu.indexOf('B.pilotePiste.suivre(S.pilotePiste, S.tRendu, ctxPp)');
  const iAnimer = jeu.indexOf('B.pilotePiste.animer(S.pilotePiste, S.tRendu, ctxPp, sortie)');
  assert(iSuivre > 0, 'jeu.js doit appeler suivre à chaque image');
  assert(iAnimer > iSuivre, 'suivre précède animer (le contrat du module l\'exige)');
  assert.match(jeu, /B\.pilotePiste\.lumieres\(S\.pilotePiste, S\.tRendu, L\)/, 'les lampes du pilote en feu rejoignent la séance');
  assert.match(jeu, /B\.pilotePiste\.creer\(S\.course\.c,/, 'creer reçoit le CIRCUIT (S.course.c), pas la course');
  assert.match(jeu, /ctxPp\.sol = typeof scene\.decor\?\.sol === 'function'/, 'le terrain du décor est passé au module (sol)');
});

test('course réelle : l\'épave fatale ouvre la scène, le pilote s\'anime, les lectures tiennent', () => {
  const c = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
  const co = B.course.creer(c, { mode: 'course', graine: 77, rivaux: 1, difficulte: 0, placeJoueur: 1, tours: 3,
                                 ejection: { ia: true, joueur: true } });
  let t = 0;
  while (!co.feux.vert && t < 20) { B.course.pas(co, NEUTRE, co.dt); t += co.dt; }
  // Le contrat fatal du cœur, scripté sur le joueur (le choc réel de 36 m/s est prouvé dans x3-ejection-piste) :
  const v = co.joueur;
  assert(v, 'la course réelle porte un joueur');
  v.abandon = true; v.causeAbandon = 'explosion'; v.tAbandon = co.horloge;
  v.etat.epave = { t0: co.horloge };
  const t0 = co.horloge;
  const e = B.circuit.echantillon(c, v.etat.s);
  const ctx = { course: co, cameraPos: [e.x, e.y + 4, e.z], visible: () => true };
  const mgr = PP.creer(c);
  const sortie = [];
  const image = tt => { PP.suivre(mgr, tt, ctx); sortie.length = 0; PP.animer(mgr, tt, ctx, sortie); };

  image(t0 + .3);
  assert.equal(mgr.piloteDehors, v.id, 'suivre ouvre la scène sur l\'épave abandonnée (course réelle)');
  assert(sortie.length > 0, 'animer pousse les pièces du pilote projeté');
  const p = PP.position(mgr, v.id);
  assert(p && p.length === 3 && p.every(Number.isFinite), 'position donne [x, y, z] finis');
  assert(Number.isFinite(PP.cap(mgr, v.id)), 'cap est finie');
  const epi = Math.hypot(p[0] - e.x, p[2] - e.z);
  assert(epi < 100, `le pilote reste près de son épave (${epi.toFixed(1)} m)`);
  assert.equal(PP.auBasCote(mgr, v.id), false, 'pas encore au bas-côté au lancement');
  const lum = [];
  assert(Number.isFinite(PP.lumieres(mgr, t0 + .3, lum)), 'lumieres rend un nombre sans lever d\'erreur');

  for (let tt = t0 + .4; tt <= t0 + 20; tt += .1) image(tt);
  assert.equal(PP.auBasCote(mgr, v.id), true, 'au bout de 20 s le pilote est à sa place d\'arrêt (results s\'ouvrent)');
  const p2 = PP.position(mgr, v.id);
  assert(p2 && p2.every(Number.isFinite), 'la position reste lisible au bas-côté');
  assert(Number.isFinite(PP.cap(mgr, v.id)), 'le cap reste lisible au bas-côté');

  PP.terminer(mgr);
  assert.equal(mgr.piloteDehors, -1, 'terminer ferme toutes les scènes');
  assert.equal(PP.position(mgr, v.id), null, 'position rend null après terminer');
});