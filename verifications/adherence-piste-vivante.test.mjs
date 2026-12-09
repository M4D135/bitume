// Lot piste-vivante (p64, L4, 9 décembre 2026) : l'adhérence par zone que la conduite module
// selon la carte vivante — même contrat que l'eau et la grêle. Champ absent : le facteur vaut
// exactement 1 et chaque bit reste celui de p63. Champ présent : gain lissé sur la trajectoire
// gommée, légère perte sur les gommes mortes, la neige couvre le caoutchouc.
// Le A/B en virage mesure le g latéral à vitesse égale, trajectoire gommée contre morte.
import '../src/pneus.js';
import '../src/usure-pneus.js';
import '../src/circuit.js';
import '../src/couverts.js';
import '../src/chaussee.js';
import '../src/conduite.js';
import '../src/degats.js';
import '../src/contacts.js';
import '../src/course.js';
import assert from 'node:assert/strict';

const B = globalThis.BITUME, C = B.conduite, CH = B.chaussee, PV = C.PISTE_VIVANTE;
const dt = 1 / 120;
let n = 0;
const verifier = (nom, f) => { f(); n++; console.log('ok  ' + nom); };
const c = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
const cNeuf = () => B.circuit.creer(11, { theme: 'foret', longueur: 4200 });

verifier('champ absent : chaque bit reste celui de p63, pour toutes les montes et tous les sols', () => {
  for (const type of B.pneus.TYPES) {
    for (const sec of [{ eau: 0, neige: 0 }, { eau: .4, neige: 0 }, { eau: 0, neige: .6 }, { eau: 1, neige: 0 }]) {
      // Sans usure ni grêle, la formule de p63 vaut neuf : le champ gomme absent ne la touche pas.
      const neuf = (B.pneus.PNEUS[type][0] + B.pneus.PNEUS[type][1] * sec.eau) * (1 - sec.neige)
        + B.pneus.ADHERENCE_NEIGE[type] * sec.neige;
      assert.equal(C.adherencePneus(type, sec), neuf, type);
      // Le champ gomme absent (ou explicitement undefined) laisse la formule de p63 intacte.
      assert.equal(C.adherencePneus(type, { ...sec, gomme: undefined }), neuf, type);
      assert.equal(C.adherencePneus(type, { ...sec, grele: 0 }), neuf, type);
    }
  }
  // Un nombre seul (ancien contrat d'eau) : inchangé.
  assert.equal(C.adherencePneus('slicks', 0), B.pneus.PNEUS.slicks[0]);
});

verifier('champ présent : seuil de trafic, bosse de gomme morte, gain tardif de la trajectoire, neige couvre', () => {
  const sec = { eau: 0, neige: 0 };
  const base = C.adherencePneus('slicks', sec);
  const seuil = PV.seuil;
  // Sous le seuil de trafic : asphalte vierge ou simples traces — facteur exactement 1 (bits de p63).
  assert.equal(C.adherencePneus('slicks', { ...sec, gomme: 0 }), base);
  assert.equal(C.adherencePneus('slicks', { ...sec, gomme: seuil }), base);
  // Continu au seuil : juste au-delà, le facteur reste au plus près de 1.
  assert.ok(Math.abs(C.adherencePneus('slicks', { ...sec, gomme: seuil + 1e-9 }) - base) < 1e-9, 'continu au seuil');
  // Bande morte : une cellule utilisée mais jamais gommée coûte de l'adhérence.
  const t = (0.5 - seuil) / (1 - seuil), lisse = t * t * (3 - 2 * t), morte = 4 * t * (1 - t);
  assert.ok(Math.abs(C.adherencePneus('slicks', { ...sec, gomme: 0.5 })
    - base * (1 + (PV.gagne * lisse * lisse - PV.perd * morte))) < 1e-12, 'bosse de gomme morte à 0,5');
  assert.ok(C.adherencePneus('slicks', { ...sec, gomme: 0.5 }) < base, 'la gomme morte coûte');
  // Trajectoire gommée : gain plein à la couverture pleine.
  assert.ok(Math.abs(C.adherencePneus('slicks', { ...sec, gomme: 1 }) - base * (1 + PV.gagne)) < 1e-12, 'vive : +gagne');
  assert.ok(C.adherencePneus('slicks', { ...sec, gomme: 1 }) > C.adherencePneus('slicks', { ...sec, gomme: 0.5 }),
    'la trajectoire gommée rend plus que la bande morte');
  // La neige couvre le caoutchouc : effet annulé, bit pour bit le sec-neige de p63.
  const neige = { eau: 0, neige: 1 };
  assert.equal(C.adherencePneus('slicks', { ...neige, gomme: 1 }), C.adherencePneus('slicks', neige));
  assert.equal(C.adherencePneus('slicks', { ...neige, gomme: 0.5 }), C.adherencePneus('slicks', neige));
  // Sous abri : pas de véto gomme (le caoutchouc tient sous la voûte), mais l'eau y est déjà nulle.
  const abri = { eau: .5, neige: 0, abri: true, gomme: 1 };
  assert.ok(C.adherencePneus('slicks', abri) > base, 'la gomme vive tient sous un ouvrage');
  // La grêle et la gomme se cumulent (multiplicatif), comme deux champs de chaussée distincts.
  const les2 = C.adherencePneus('slicks', { ...sec, grele: 1, gomme: 1 });
  assert.ok(Math.abs(les2 - base * (1 - C.GRELE_PENTE.slicks) * (1 + PV.gagne)) < 1e-12);
});

verifier('lireChaussee porte la gomme au pas : nulle carte vierge, positive sous un dépôt roulant', () => {
  const circuit = cNeuf();
  const etat = { s: 1000, d: 0 };
  assert.equal(C.lireChaussee(etat, circuit).gomme, 0, 'carte vierge : gomme exactement 0');
  const etatRoulant = C.creer(100, 0);
  Object.assign(etatRoulant, B.pneus.creerEtat('slicks', { seance: 11, voiture: 0 }));
  etatRoulant.v = 30; etatRoulant.rapport = 4;
  for (let k = 0; k < 900; k++) {
    const kk = B.circuit.echantillon(circuit, etatRoulant.s).courbure;
    C.pas(etatRoulant, { gaz: etatRoulant.v < 28 ? .7 : .1, frein: 0, volant: C.volantPour(etatRoulant, kk), aide: 0, guidage: 0, boite: 'auto' }, circuit, dt);
    const g = C.lireChaussee(etatRoulant, circuit).gomme;
    assert.ok(g >= 0 && g <= 1, 'couverture 0..1 au pas');
  }
  assert.ok(C.lireChaussee(etatRoulant, circuit).gomme > 0, 'sous la voiture qui a roulé : gomme positive');
});

// Virage établi R ≈ 83 m (s ≈ 1990–2050 du circuit de la graine 11), abordé à 41 m/s : la même
// commande aux deux variantes, seul le dépôt change — trajectoire gommée (couverture pleine, dépôt
// synthétique gelé au virage, méthode du tapis gelé du lot p63) contre gomme morte (cellule utilisée
// mais jamais gommée). Le g se lit à la limite.
function virage(couvertureVisee) {
  const circuit = cNeuf();
  // La voiture naît avant le dépôt : sa naissance est une séance neuve, la carte repart de vierge.
  const etat = C.creer(1990, 0);
  if (couvertureVisee > 0)
    for (let s = 1985; s <= 2065; s += 1) CH.deposerGomme(circuit, s, 0, couvertureVisee / 3);
  Object.assign(etat, B.pneus.creerEtat('slicks', { seance: 11, voiture: 0 }));
  etat.v = 41; etat.rapport = 5;
  const couverture = CH.lirePiste(circuit, etat.s, etat.d);
  let gSomme = 0, n2 = 0, gMax = 0, glisseMax = 0;
  for (let k = 0; k < 360; k++) {
    const kk = B.circuit.echantillon(circuit, etat.s).courbure;
    C.pas(etat, { gaz: 0, frein: 0, volant: C.volantPour(etat, kk), aide: 0, guidage: 0, boite: 'auto' }, circuit, dt);
    if (k < 240) { const g = Math.abs(etat.alat) / 9.81; gSomme += g; gMax = Math.max(gMax, g); n2++; }
    glisseMax = Math.max(glisseMax, etat.glisse);
  }
  return { gMax, gMoyen: gSomme / n2, glisseMax, couverture };
}

verifier('virage à vitesse égale : la trajectoire gommée rend plus de g que la gomme morte', () => {
  const morte = virage(0.4);
  const gommee = virage(1);
  assert.ok(morte.couverture > 0.3 && morte.couverture < 0.6, `bande morte : ${morte.couverture.toFixed(3)}`);
  assert.ok(gommee.couverture > 0.9, `trajectoire gommée : ${gommee.couverture.toFixed(3)}`);
  assert.ok(gommee.gMax > morte.gMax,
    `g latéral max : morte ${morte.gMax.toFixed(3)} g, gommée ${gommee.gMax.toFixed(3)} g`);
  assert.ok(gommee.gMoyen >= morte.gMoyen - .01, 'la moyenne ne recule pas');
});

verifier('le conseil pneu de préparation est inchangé sans carte lue', () => {
  assert.equal(C.pneusConseilles({ eau: 0, neige: 0 }), 'slicks');
  assert.equal(C.pneusConseilles({ eau: 1, neige: 0 }), 'pluie');
  assert.equal(C.pneusConseilles({ eau: 0, neige: 1 }), 'neige');
});

console.log(`ok  adherence piste vivante : ${n} contrôles`);