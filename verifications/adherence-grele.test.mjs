// Lot physique p63 — adhérence directe sur grêlons (clôture M2, option 1 du rapport
// grele-suite-2026-12-09) : champ scalaire, lu au PAS de simulation, jamais une passe par image.
// La couverture pondérée du tapis de src/grele.js est lue par src/chaussee.js (lierGrele/couvertureGrele/
// lireGrele) et module la conduite comme de l'eau granulaire : adhérence par monte (GRELE_PENTE),
// conseil pneu, usure abrasive. Sans état lié, chaque valeur reste exactement celle de p62.
import '../src/circuit.js';
import '../src/grele.js';
import '../src/chaussee.js';
import '../src/conduite.js';
import '../src/degats.js';
import '../src/contacts.js';
import '../src/course.js';
import assert from 'node:assert/strict';

const B = globalThis.BITUME, C = B.conduite, CH = B.chaussee, G = B.grele;
const dt = 1 / 120;
let n = 0;
const verifier = (nom, f) => { f(); n++; console.log('ok  ' + nom); };
const c = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
const montagne = B.circuit.creer(29, { theme: 'montagne', longueur: 5200 });
const decorNu = {}; // pas de sol hors route : la grêle ne se dépose que sur la chaussée du masque
const sVoiture = 800;
const pVoiture = B.circuit.point(c, sVoiture, 0, 0);

// Orage de grêle simulé : même graine, même séance, même tapis.
function orage(duree, meteo = { grele: 1, pluie: .8 }) {
  const e = G.creer(c, decorNu);
  for (let k = 0; k < Math.round(duree * 120); k++)
    G.avancer(e, { meteo: { ...meteo, mouille: 0, ventX: 0, ventZ: 0 }, dt, palier: 'ultra',
      x: pVoiture[0], y: pVoiture[1], z: pVoiture[2] });
  return e;
}

verifier('la couverture pondérée lit le tapis : nulle sans liaison, positive sous le dépôt, nulle loin de là', () => {
  CH.lierGrele(null);
  assert.equal(CH.couvertureGrele(pVoiture[0], pVoiture[2]), 0);
  const e = orage(25);
  assert.ok(e.cellules.size > 0, 'orage sans cellule');
  CH.lierGrele(e);
  const sous = CH.couvertureGrele(pVoiture[0], pVoiture[2]);
  assert.ok(sous > 0 && sous <= 1, `couverture sous la voiture : ${sous}`);
  const loin = CH.couvertureGrele(pVoiture[0] + 900, pVoiture[2] + 900);
  assert.equal(loin, 0, 'la couverture ne naît pas loin du dépôt');
  CH.lierGrele(null);
});

verifier('lireGrele lit au pas de simulation en (s, d) et s’efface sous un ouvrage', () => {
  const e = orage(25);
  CH.lierGrele(e);
  assert.ok(CH.lireGrele(c, sVoiture, 0) > 0, 'lecture circuit (s, d)');
  assert.ok(CH.lireGrele(c, sVoiture, 2) > 0, 'lecture avec décalage');
  assert.equal(CH.lireGrele(null, sVoiture, 0), 0);
  assert.equal(CH.lireGrele(c, NaN, 0), 0);
  const sousToit = (montagne.tunnel.debut + montagne.tunnel.fin) / 2;
  assert.equal(CH.lireGrele(montagne, sousToit, 0), 0, 'sous voûte : ni dépôt ni lecture');
  CH.lierGrele(null);
});

verifier('le contrat de chaussée (eau, neige, abri) est inchangé : la grêle se lit à part', () => {
  CH.lierGrele(orage(20));
  try {
    const out = CH.lire(c, sVoiture, { pluie: .3 });
    assert.deepEqual(Object.keys(out).sort(), ['abri', 'eau', 'neige']);
    assert.equal(out.eau, .3);
  } finally { CH.lierGrele(null); }
});

verifier('la grêle module les pneus comme de l’eau granulaire, monte par monte, sans toucher le sec', () => {
  const sec = { eau: 0, neige: 0 };
  for (const type of B.pneus.TYPES) {
    // Sans tapis : exactement les coefficients historiques, bit pour bit.
    assert.equal(C.adherencePneus(type, { ...sec, grele: 0 }), C.adherencePneus(type, sec));
    assert.equal(C.adherencePneus(type, 0), B.pneus.PNEUS[type][0]);
    // Tapis plein : perte granulaire de la monte, sur sa base sèche comme mouillée.
    const plein = { eau: 0, neige: 0, grele: 1 };
    const base = C.adherencePneus(type, sec);
    assert.ok(Math.abs(C.adherencePneus(type, plein) - base * (1 - C.GRELE_PENTE[type])) < 1e-12, type);
    assert.ok(C.adherencePneus(type, plein) < base, type + ' : la grêle coûte de l’adhérence');
    const mouille = { eau: .5, neige: 0, grele: 1 };
    assert.ok(Math.abs(C.adherencePneus(type, mouille) - C.adherencePneus(type, { eau: .5 }) * (1 - C.GRELE_PENTE[type])) < 1e-12,
      type + ' : l’eau liquide et la grêle se combinent');
  }
  // Un slick sur grêle perd plus qu'un inter ; l'inter redevient le meilleur conseil.
  assert.ok(C.adherencePneus('slicks', { grele: 1 }) < C.adherencePneus('inter', { grele: 1 }));
  assert.equal(C.pneusConseilles(sec), 'slicks');
  assert.equal(C.pneusConseilles({ grele: 1 }), 'inter');
  // Sous neige, le tapis granulaire disparaît ; sous abri, rien ne change.
  assert.equal(C.adherencePneus('slicks', { neige: 1, grele: 1 }), C.adherencePneus('slicks', { neige: 1 }));
  assert.equal(C.adherencePneus('slicks', { abri: true, grele: 1 }), C.adherencePneus('slicks', { abri: true }));
});

verifier('la grêle use comme une abrasion : distance de roulage majorée, exacte sans tapis', () => {
  const original = B.usurePneus, appels = [];
  B.usurePneus = { ...original, pas(...args) { appels.push(args[2]); return original.pas(...args); } };
  const etat = () => Object.assign(C.creer(sVoiture, 0), B.pneus.creerEtat('slicks', { seance: 7, voiture: 1 }));
  const roulerLibre = e => C.pas(e, { gaz: 0, frein: 0, volant: 0, aide: 0, guidage: 0, boite: 'auto' }, c, dt);
  try {
    // Sans tapis : la distance usée est exactement |v|·dt, comme en p62.
    CH.lierGrele(null);
    const sec = etat(); sec.v = 40; roulerLibre(sec);
    const dSec = appels.pop();
    assert.equal(dSec, Math.abs(sec.v) * dt, 'sans tapis : distance exactement l’ancienne');
    // Sous orage : la trajectoire longitudinale est celle-ci même (la grêle ne change ni moteur
    // ni trainée ici), la distance usée porte le majoré abrasif 1 + greleUsure × couverture.
    const e = orage(25);
    const grele = (CH.lierGrele(e), CH.lireGrele(c, sVoiture, 0));
    assert.ok(grele > 0, 'pas de tapis sous la voiture de mesure');
    const sous = etat(); sous.v = 40; roulerLibre(sous);
    const dGrele = appels.pop();
    assert.equal(sous.v, sec.v, 'la grêle ne change pas la trajectoire mesurée');
    assert.equal(dGrele, dSec * (1 + C.PARAMS.greleUsure * grele), 'majoré abrasif exact');
    assert.ok(dGrele > dSec && dGrele <= dSec * (1 + C.PARAMS.greleUsure) + 1e-12);
  } finally { B.usurePneus = original; CH.lierGrele(null); }
});

verifier('une lecture au pas de simulation : une seule lecture de couverture par voiture et par pas', () => {
  const original = CH.lireGrele; let lectures = 0;
  CH.lireGrele = (...args) => { lectures++; return original(...args); };
  try {
    CH.lierGrele(orage(20));
    const e = Object.assign(C.creer(sVoiture, 0), B.pneus.creerEtat('slicks'));
    e.v = 30;
    C.pas(e, { gaz: 1, frein: 0, volant: 0, aide: 0, guidage: 0, boite: 'auto' }, c, dt);
    assert.equal(lectures, 1, 'une lecture par pas de conduite');
  } finally { CH.lireGrele = original; CH.lierGrele(null); }
});

verifier('budget : la couverture ne lit que les quatre cellules voisines, jamais tout le tapis', () => {
  const e = orage(25);
  CH.lierGrele(e);           // la liaison exige une vraie Map : on lie avant d'instrumenter
  const reel = e.cellules;
  let getts = 0;
  e.cellules = { size: reel.size, get(k) { getts++; return reel.get(k); } };
  try {
    CH.couvertureGrele(pVoiture[0], pVoiture[2]);
    assert.ok(getts > 0 && getts <= 4, `lectures de Map par couverture : ${getts}`);
    getts = 0;
    CH.couvertureGrele(pVoiture[0] + 3, pVoiture[2] - 3);
    assert.equal(getts, 4, 'au centre d’une cellule : les quatre voisines');
  } finally { e.cellules = reel; CH.lierGrele(null); }
});

verifier('déterminisme strict : même graine, même orage, mêmes lectures ; Math.random interdit', () => {
  const vrai = Math.random;
  Math.random = () => { throw new Error('Math.random pendant l’orage de grêle'); };
  try {
    const a = orage(20), b = orage(20);
    CH.lierGrele(a);
    const seqA = [], seqB = [];
    CH.lierGrele(b);
    for (let k = 0; k < 1200; k++) {
      seqA.push(CH.lireGrele(c, sVoiture + k * .5, 0));
      seqB.push(CH.lireGrele(c, sVoiture + k * .5, 0));
    }
    assert.deepEqual(seqA, seqB);
    assert.ok(seqA.some(x => x > 0), 'séquence sans tapis');
  } finally { Math.random = vrai; CH.lierGrele(null); }
});

verifier('la grêle fond en eau comme avant : la fonte nourrit toujours « mouille » et rien n’a changé', () => {
  const e = G.creer(c, decorNu);
  const m = { grele: 1, pluie: .8, mouille: 0 };
  for (let k = 0; k < 120 * 60; k++) G.avancer(e, { meteo: m, dt, palier: 'ultra', x: pVoiture[0], y: pVoiture[1], z: pVoiture[2] });
  assert.ok(m.mouille > 0, 'la fonte ne nourrit plus mouille');
  assert.equal(G.FONT_EAU, .008);
  assert.equal(G.DELAI_FONTE, 20);
});

console.log(n + ' contrôles adhérence grêle (p63) réussis');