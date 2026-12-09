// Lot piste-vivante (p64, L4, 9 décembre 2026) : la trajectoire se gomme au fil de la séance.
// Carte de caoutchouc en cellules monde absolues (src/chaussee.js) : dépôt aux roues au PAS de
// simulation (src/conduite.js), lecture au même pas, jamais une passe par image, aucune allocation
// hors naissance d'une cellule. Bornes mémoire déclarées. La carte survit aux bascules de fenêtre
// de la Route sans fin, comme l'adoption de la grêle ; même graine, même séance → même carte.
import '../src/pneus.js';
import '../src/usure-pneus.js';
import '../src/circuit.js';
import '../src/couverts.js';
import '../src/chaussee.js';
import '../src/conduite.js';
import '../src/degats.js';
import '../src/contacts.js';
import '../src/course.js';
import '../src/route-sans-fin.js';
import '../src/route-sans-fin-fenetre.js';
import assert from 'node:assert/strict';

const B = globalThis.BITUME, CH = B.chaussee, C = B.conduite, F = B.routeSansFinFenetre;
const dt = 1 / 120;
let n = 0;
const verifier = (nom, f) => { f(); n++; console.log('ok  ' + nom); };
const c = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
const cNeuf = () => B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
const dumper = carte => [...carte.cellules].map(([cle, cell]) => [cle, cell.gomme]);

verifier('carte vierge : lecture nulle, dépôt qui naît sous la voiture et nulle part ailleurs', () => {
  const circuit = cNeuf();
  assert.equal(CH.lirePiste(circuit, 1000, 0), 0);
  for (let k = 0; k < 100; k++) CH.deposerGomme(circuit, 1000 + k * .5, 0, .02);
  assert.ok(CH.lirePiste(circuit, 1000.2, 0) > 0, 'sous le dépôt');
  assert.equal(CH.lirePiste(circuit, 1300, 0), 0, 'loin du dépôt');
  assert.equal(CH.lirePiste(circuit, 1000, 8), 0, 'hors de la bande roulée');
  assert.equal(CH.deposerGomme(circuit, NaN, 0, .1), 0, 'abscisse non finie : rien');
  assert.equal(CH.deposerGomme(circuit, 1000, 0, 0), 0, 'quantité nulle : rien');
  assert.equal(CH.deposerGomme(null, 1000, 0, .1), 0, 'circuit absent : rien');
});

verifier('la couverture se sature au plafond déclaré et reste continue entre deux cellules', () => {
  const circuit = cNeuf();
  for (let k = 0; k < 400; k++) CH.deposerGomme(circuit, 1000 + k * .1, 0, .05);
  assert.ok(CH.lirePiste(circuit, 1000.05, 0) <= 1, 'couverture ≤ 1');
  assert.ok(CH.lirePiste(circuit, 1002, 0) > 0, 'la bilinéaire lit entre les cellules déposées');
  const circuit2 = cNeuf();
  for (let k = 0; k < 600; k++) CH.deposerGomme(circuit2, 800 + k * .3, 1.2, .2);
  assert.ok(CH.lirePiste(circuit2, 800.1, 1.2) <= 1);
});

verifier('cycle de vie : une carte par circuit, chaque circuit garde la sienne', () => {
  const un = cNeuf(), deux = cNeuf();
  for (let k = 0; k < 50; k++) CH.deposerGomme(un, 500 + k * .5, 0, .05);
  const carteUn = CH.etatPiste();
  CH.lirePiste(deux, 0, 0);
  assert.notEqual(CH.etatPiste(), carteUn, 'le circuit neuf a sa carte vierge');
  assert.equal(CH.etatPiste().cellules.size, 0);
  assert.ok(CH.lirePiste(un, 500.2, 0) > 0, 'le premier circuit garde sa carte');
  assert.equal(CH.etatPiste(), carteUn);
});

verifier('la conduite dépose en roulant : les roues au pas alimentent la carte', () => {
  const circuit = cNeuf();
  const etat = C.creer(100, 0);
  Object.assign(etat, B.pneus.creerEtat('slicks', { seance: 11, voiture: 0 }));
  etat.v = 30; etat.rapport = 4;
  for (let k = 0; k < 600; k++) {
    const kk = B.circuit.echantillon(circuit, etat.s).courbure;
    C.pas(etat, { gaz: etat.v < 28 ? .7 : .1, frein: 0, volant: C.volantPour(etat, kk), aide: 0, guidage: 0, boite: 'auto' }, circuit, dt);
  }
  const carte = CH.etatPiste();
  assert.ok(carte && carte.cellules.size > 50, 'la séance roulée dépose : ' + (carte ? carte.cellules.size : 0) + ' cellules');
  assert.ok(CH.lirePiste(circuit, etat.s, etat.d) >= 0, 'la carte se lit sous la voiture qui roule');
});

verifier("une séance neuve repart de zéro et l'herbe ne gomme pas la chaussée", () => {
  const circuit = cNeuf();
  for (let k = 0; k < 50; k++) CH.deposerGomme(circuit, 500 + k * .5, 0, .05);
  assert.ok(CH.etatPiste().cellules.size > 0, 'des cellules avant la séance neuve');
  // Naître voiture, c'est naître séance : la carte de la chaussée repart de vierge.
  const etat2 = C.creer(2000, c.largeur / 2 + 3);
  assert.equal(CH.etatPiste(), null, 'la séance neuve efface les cartes');
  Object.assign(etat2, B.pneus.creerEtat('slicks', { seance: 11, voiture: 0 }));
  etat2.v = 20; etat2.rapport = 3;
  for (let k = 0; k < 240; k++) {
    C.pas(etat2, { gaz: .5, frein: 0, volant: 0, aide: 0, guidage: 0, boite: 'auto' }, circuit, dt);
    assert.equal(etat2.surface, 'herbe', 'la voiture de contrôle reste hors chaussée');
  }
  assert.equal(CH.etatPiste().cellules.size, 0, 'herbe ne gomme pas la chaussée');
});

verifier('déterminisme : même graine, même séance → même carte, bit pour bit ; pas de Math.random', () => {
  const rejouer = () => {
    const circuit = cNeuf();
    const etat = C.creer(0, 0);
    Object.assign(etat, B.pneus.creerEtat('slicks', { seance: 11, voiture: 0 }));
    const aleaReel = Math.random;
    Math.random = () => { throw new Error('Math.random pendant la piste vivante'); };
    try {
      for (let k = 0; k < 2400; k++) {
        const kk = B.circuit.echantillon(circuit, etat.s).courbure;
        C.pas(etat, { gaz: etat.v < 25 ? .7 : etat.v < 27 ? .2 : 0, frein: 0, volant: C.volantPour(etat, kk), aide: 0, guidage: 0, boite: 'auto' }, circuit, dt);
      }
    } finally { Math.random = aleaReel; }
    return { carte: JSON.stringify(dumper(CH.etatPiste())), etat: [etat.s, etat.d, etat.v, etat.psi, etat.beta, etat.distance] };
  };
  const a = rejouer(), b = rejouer();
  assert.equal(a.carte, b.carte, 'deux séances à même graine : mêmes cellules, mêmes valeurs');
  assert.deepEqual(a.etat, b.etat, 'deux séances à même graine : même fin de séance');
});

verifier('Route sans fin : la carte survit aux bascules de fenêtre (cellules monde absolues)', () => {
  const graine = 4242;
  const f = F.creer(graine, { maxSegments: 3 });
  const PAS = 1 / 60, VITESSE = 100;
  let s = 0, dernierCircuit = f.c, bascules = 0, instantane = null, k0Max = 0;
  let premierPoint = null;
  for (let i = 0; i < Math.round(90 / PAS); i++) {
    s += VITESSE * PAS;
    const circuit = F.avancer(f, [s]);
    if (circuit !== dernierCircuit) {
      bascules++;
      dernierCircuit = circuit;
      // Instantané avant la première bascule : les cellules doivent survivre intactes.
      if (bascules === 1) instantane = dumper(CH.etatPiste());
    }
    k0Max = Math.max(k0Max, circuit.sansFinFenetre.k0);
    const sRel = Math.min(Math.max(s - circuit.sansFinFenetre.sOrigine, 0), circuit.longueur - 1);
    CH.deposerGomme(circuit, sRel, 0, .05);
    if (!premierPoint) {
      const q = B.circuit.echantillon(circuit, sRel);
      premierPoint = [q.x, q.z];   // premier point déposé, en coordonnées monde absolues
    }
  }
  assert.ok(bascules > 0, 'au moins une bascule de fenêtre en 90 s');
  assert.ok(k0Max >= 1, 'la fenêtre a libéré derrière (k0 au moins 1)');
  const carte = CH.etatPiste();
  assert.ok(carte.fen, 'la carte est bien la carte Route sans fin');
  assert.equal(carte.graine, graine);
  assert.ok(instantane.length > 0, 'des cellules avant la première bascule');
  for (const [cle, gomme] of instantane) {
    const cell = carte.cellules.get(cle);
    assert.ok(cell, 'cellule survivante à la bascule ' + cle);
    assert.ok(cell.gomme >= gomme, 'gomme conservée ou déposée par la suite');
  }
  // Le premier point déposé se lit encore à travers la dernière fenêtre : coordonnées monde.
  assert.ok(CH.couverturePiste(premierPoint[0], premierPoint[1]) > 0,
    'la gomme du début de route se lit à travers la dernière fenêtre');
});

verifier('Route sans fin : séance neuve à même graine, la carte repart de zéro', () => {
  const graine = 777;
  const f = F.creer(graine, { maxSegments: 3 });
  const PAS = 1 / 60, VITESSE = 100;
  let s = 0, circuit = f.c, k0Max = 0;
  for (let i = 0; i < Math.round(60 / PAS); i++) {
    s += VITESSE * PAS;
    circuit = F.avancer(f, [s]);
    k0Max = Math.max(k0Max, circuit.sansFinFenetre.k0);
    const sRel = Math.min(Math.max(s - circuit.sansFinFenetre.sOrigine, 0), circuit.longueur - 1);
    CH.deposerGomme(circuit, sRel, 0, .05);
  }
  assert.ok(k0Max >= 1, 'la première séance a fait avancer sa fenêtre');
  const ancienne = CH.etatPiste();
  assert.ok(ancienne.cellules.size > 0);
  // Seconde séance, même graine : la première fenêtre (k0 = 0) reprend une carte vierge.
  const f2 = F.creer(graine, { maxSegments: 3 });
  assert.equal(f2.c.sansFinFenetre.k0, 0);
  CH.lirePiste(f2.c, 0, 0);
  const neuve = CH.etatPiste();
  assert.notEqual(neuve, ancienne, 'carte neuve pour la séance neuve');
  assert.equal(neuve.cellules.size, 0, 'vierge');
});

verifier('bornes mémoire déclarées : au-delà du plafond, les plus anciennes cellules cèdent', () => {
  const circuit = cNeuf();
  for (let k = 0; k < CH.MAX_CELLULES * 3; k++) {
    const s = (k * 7.3) % c.longueur, d = ((k * 1.7) % (c.largeur - 2)) - (c.largeur / 2 - 1);
    CH.deposerGomme(circuit, s, d, .05);
  }
  assert.ok(CH.etatPiste().cellules.size <= CH.MAX_CELLULES, 'plafond tenu : ' + CH.etatPiste().cellules.size);
});

verifier('budget : lecture et dépôt sous dix microsecondes par appel (12 voitures à 120 Hz)', () => {
  const circuit = cNeuf();
  for (let k = 0; k < 4000; k++) CH.deposerGomme(circuit, (k * .9) % c.longueur, (k % 7) - 3, .05);
  const mesure = (fn, pas) => {
    const t0 = process.hrtime.bigint();
    for (let k = 0; k < 20000; k++) fn(k);
    return Number(process.hrtime.bigint() - t0) / 1000 / 20000;
  };
  const lecture = mesure(k => CH.lirePiste(circuit, (k * 1.1) % c.longueur, (k % 5) - 2));
  const depot = mesure(k => CH.deposerGomme(circuit, (k * 1.3) % c.longueur, (k % 5) - 2, .001));
  assert.ok(lecture < 10, 'lecture : ' + lecture.toFixed(3) + ' µs');
  assert.ok(depot < 10, 'dépôt : ' + depot.toFixed(3) + ' µs');
  // Deux appels par voiture et par pas (lecture + dépôt) : 12 × 120 × (lecture + dépôt) par seconde.
  const parSeconde = 12 * 120 * (lecture + depot) / 1000;
  assert.ok(parSeconde < 5, 'budget séance : ' + parSeconde.toFixed(2) + ' ms/s pour douze voitures');
});

verifier('le contrat de chaussée (eau, neige, abri) est inchangé : la gomme se lit à part', () => {
  const circuit = cNeuf();
  for (let k = 0; k < 50; k++) CH.deposerGomme(circuit, 900 + k * .5, 0, .05);
  const out = CH.lire(circuit, 900, { pluie: .3 });
  assert.deepEqual(Object.keys(out).sort(), ['abri', 'eau', 'neige']);
  assert.equal(out.eau, .3);
  const portee = C.lireChaussee({ s: 900.2, d: 0 }, circuit);
  assert.ok(portee.gomme >= 0 && portee.gomme <= 1, 'lireChaussee porte la gomme : ' + portee.gomme);
  assert.ok('grele' in portee, 'la grêle reste lue au même pas');
});

console.log(`ok  piste vivante : ${n} contrôles`);