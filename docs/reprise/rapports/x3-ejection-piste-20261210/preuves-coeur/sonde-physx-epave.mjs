// X3 — mission du 10 décembre 2026, partie B.1 : l'épave abandonnée dans le vrai PhysX (WASM 5.12).
// Contrats sondés : l'épave reste un corps DYNAMIQUE freiné (moteur coupé, frein à 1), ni retiré ni
// traversable ; les autres voitures la percutent vraiment ; après 25 s les commissaires la poussent
// hors de la chaussée — glissement ≤ 1,5 m/s jusqu'à |d| = largeur/2 + 4 m ; elle fume encore et
// n'est jamais réparée (aucun replacement). Deux variantes : casse sans roues arrachées (le maintien
// statique de src/physique.js peut prendre appui sur les pneus) et casse franche réelle à 36 m/s
// (quatre roues arrachées : la caisse glisse sur son plancher, là où la physique la laisse).
// Exécution : node docs/reprise/rapports/x3-ejection-piste-20261210/preuves-coeur/sonde-physx-epave.mjs
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chargerPhysX } from '../../../../../verifications/helpers/physx-runtime.mjs';

const ici = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
for (const f of ['circuit', 'conduite', 'degats', 'contacts', 'obstacles', 'strategie-stands', 'chronometrage', 'course', 'solides-physx', 'physique'])
  require(path.join(ici, '../../../../../src', f + '.js'));
const B = globalThis.BITUME;
const X = globalThis.FPhysX = await chargerPhysX();
const DT = 1 / 120;
const NEUTRE = { gaz: 0, frein: 0, volant: 0, derive: false, haut: false, bas: false, boite: 'auto', aide: 0 };

// Piste plate de qualification : 2 000 m de triangles cuits par PhysX, limites très écartées.
function terrain() {
  const n = 1000, pas = 2, c = { n, pas, longueur: n * pas, largeur: 14, graine: 7, theme: 'foret', depart: 0 };
  for (const k of ['x', 'y', 'z', 'cap', 'courbure', 'pente', 'devers', 'ligne', 'vitesse', 'limiteG', 'limiteD']) c[k] = new Float64Array(n);
  c.vibreur = new Uint8Array(n);
  for (let i = 0; i < n; i++) { c.x[i] = i * pas; c.vitesse[i] = 75; c.limiteG[i] = c.limiteD[i] = 100; }
  const sommets = [], indices = [], nx = 66, nz = 9;
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    sommets.push(-50 + ix * 10, 0, -40 + iz * 10, 0, 1, 0, 0, 0, 0, 14, .16, .16, .17);
    if (ix && iz) { const d = iz * nx + ix, a = d - nx - 1, b = d - nx, c0 = d - 1; indices.push(a, c0, b, b, c0, d); }
  }
  const decor = { nappes: [{ sommets: new Float32Array(sommets), indices: new Uint32Array(indices), surfaceType: 'accotement' }], lots: [], obstacles: [] };
  c.obstacles = B.obstacles.creer(decor.obstacles);
  return { c, decor };
}

// Une séance : A (rival) est l'épave abandonnée, arrêtée à s = 200 ; B (joueur, NEUTRE) la percute
// à 25 m/s. `rouesIntactes` : casse sans roues arrachées ; sinon casse franche réelle à 36 m/s.
function seance(rouesIntactes) {
  const { c, decor } = terrain();
  const co = B.course.creer(c, { mode: 'course', rivaux: 1, graine: 5, tours: 3, ejection: { ia: true, joueur: true } });
  co.phase = 'course'; co.feux.vert = true; co.temps = co.horloge = 0; co.dt = DT;
  const A = co.voitures[1], Bv = co.voitures[0];
  A.abandon = true; A.causeAbandon = 'explosion'; A.tAbandon = 0;
  A.etat.epave = { t0: 0, poussee: 0 };
  if (rouesIntactes) A.degats.casse = true;
  else B.degats.choc(A.degats, 36);
  A.etat.feu = 1;
  Object.assign(A.etat, { s: 200, d: 0, v: 0, psi: 0, beta: 0, omega: 0 });
  Object.assign(Bv.etat, { s: 100, d: 0, v: 25, psi: 0, beta: 0, omega: 0 });
  Bv.progression = 100;
  const p = B.physique.installer(co, decor);
  return { co, A, Bv, p, phA: A.etat._physx, phB: Bv.etat._physx };
}

function sonder(rouesIntactes) {
  const s = seance(rouesIntactes), { co, A, Bv, p, phA } = s;
  const ev = [];
  const mesures = { contact: false, bDevantA: false, vitesseMax: 0, projectionMax: 0, dAvantPas: A.etat.d, arretA: null, sArret: null,
    epaveDynamique: true, epavePresente: true, replacements: 0, frein: true, gaz: true };
  try {
    assert.equal(p.backend, 'PhysX');
    assert.equal(p.world._bodies.get(phA.id).type, 'dynamic', 'le corps de l’épave est dynamique dès l’installation');
    for (let k = 0; k < Math.round(36 / DT); k++) {
      B.course.pas(co, NEUTRE, DT, ev);
      const eA = A.etat, eB = Bv.etat;
      for (const x of ev) if (x.type === 'contact' &&
        ((x.a === A.id && x.b === Bv.id) || (x.a === Bv.id && x.b === A.id))) mesures.contact = true;
      if (eB.s > eA.s + .5) mesures.bDevantA = true;
      if (!p.world._bodies.has(phA.id)) mesures.epavePresente = false;
      else if (p.world._bodies.get(phA.id).type !== 'dynamic') mesures.epaveDynamique = false;
      if (eA.gaz !== 0 || eA.frein !== 1) { mesures.gaz = false; mesures.frein = false; }
      if (eA.repositionnements > 0) mesures.replacements = eA.repositionnements;
      if (co.horloge >= B.course.DEGAGEMENT.delai) {
        // La vitesse réelle du corps (barycentre) est le glissement des commissaires ; la trace
        // projetée (s, d) peut montrer un cheveu de plus : le corps a son lacet propre, et la
        // projection suit l'origine, pas le barycentre. Les deux sont consignés.
        mesures.vitesseMax = Math.max(mesures.vitesseMax, Math.abs(phA.velocity[2]));
        mesures.projectionMax = Math.max(mesures.projectionMax, Math.abs(eA.d - mesures.dAvantPas) / DT);
      }
      mesures.dAvantPas = eA.d;
      if (mesures.arretA === null && co.horloge > 8 && Math.abs(eA.v) < .05 && Math.abs(eA.d) < 1.5) {
        mesures.arretA = co.horloge; mesures.sArret = eA.s;
      }
    }
  } finally { B.physique.liberer(co); }
  const eA = A.etat;
  return { rouesIntactes, mesures, final: {
    s: +eA.s.toFixed(2), d: +eA.d.toFixed(2), v: +eA.v.toFixed(3), feu: eA.feu, casse: A.degats.casse,
    rouesArrachees: A.degats.roues.filter(Boolean).length, repositionnements: eA.repositionnements,
    recuperation: eA.recuperation, epave: { t0: eA.epave.t0, poussee: eA.epave.poussee },
    degagements: { delai: B.course.DEGAGEMENT.delai, vitesse: B.course.DEGAGEMENT.vitesse, portee: B.course.DEGAGEMENT.portee }
  } };
}

const rapport = [];
for (const rouesIntactes of [true, false]) {
  const r = sonder(rouesIntactes);
  const m = r.mesures;
  // Contrats communs aux deux variantes.
  assert.equal(m.contact, true, 'les autres voitures percutent vraiment l’épave');
  assert.equal(m.bDevantA, false, "l'épave n'est pas traversable : personne ne passe devant");
  assert.equal(m.epaveDynamique, true, "l'épave reste un corps dynamique");
  assert.equal(m.epavePresente, true, "l'épave n'est jamais retirée du monde");
  assert.equal(m.gaz, true, 'moteur coupé (gaz 0) imposé à chaque pas');
  assert.equal(m.frein, true, 'frein à 1 imposé à chaque pas');
  assert.equal(m.replacements, 0, "l'épave ne passe jamais par replacer");
  assert.ok(r.final.feu > 0, "l'épave fume encore (feu moteur)");
  assert.ok(r.final.casse, 'la casse reste : jamais réparée');
  assert.ok(!(r.final.recuperation && r.final.recuperation.t >= .6), "aucun minuteur de remise en piste ne court au terme");
  // Dégagement : glissement lent jusqu'à hors chaussée, borné par largeur/2 + 4. Le seuil du contrat
  // (1,5 m/s) est asserté sur la vitesse réelle du corps ; la trace projetée (s, d) porte le lacet
  // propre du corps et est consignée séparément, avec sa marge d'artefact de projection.
  assert.ok(m.vitesseMax <= B.course.DEGAGEMENT.vitesse + .005,
    'glissement des commissaires au plus 1,5 m/s (' + m.vitesseMax.toFixed(3) + ' m/s de vitesse corps mesurés)');
  assert.ok(m.projectionMax <= B.course.DEGAGEMENT.vitesse + .15,
    'trace projetée cohérente avec le glissement (' + m.projectionMax.toFixed(3) + ' m/s, lacet du corps compris)');
  assert.ok(Math.abs(r.final.d) >= 14 / 2 + 1, "l'épave est poussée hors de la chaussée");
  // La poussée s'arrête à largeur/2 + 4 ; la caisse glisse ensuite passément jusqu'à l'arrêt —
  // freinée aux roues intactes, sur son plancher quand les roues sont arrachées : « où PhysX la
  // laisse ». La marge de 0,5 m couvre ce glissement mesuré (0,09 et 0,14 m aux deux variantes).
  assert.ok(Math.abs(r.final.d) <= 14 / 2 + B.course.DEGAGEMENT.portee + .5, "bornée à largeur/2 + 4 m (glissement d'arrêt compris)");
  assert.equal(r.final.epave.poussee, 0, 'poussée terminée');
  rapport.push(r);
  console.log('ok  épave PhysX ' + (rouesIntactes ? '(casse, roues intactes)' : '(casse franche 36 m/s, quatre roues arrachées)') +
    ' : dynamique, percutée, non traversable, dégagée à ' + m.vitesseMax.toFixed(2) + ' m/s de corps max (' +
    m.projectionMax.toFixed(2) + ' projetés), |d| final ' + Math.abs(r.final.d).toFixed(2) + ' m');
}
const sortie = { sonde: 'x3-coeur épave PhysX', physique: X.status().version, node: process.version, platform: process.platform, arch: process.arch, cas: rapport };
const fichier = path.join(ici, 'sonde-physx-epave.json');
writeFileSync(fichier, JSON.stringify(sortie, null, 2) + '\n');
console.log('preuve écrite : ' + fichier);