// Lot physique p63 — L10 : vibreurs bombés et ondulés + contact du pneu en plusieurs points.
// Le maillage dessiné garde sa rampe droite (le décor et ses 54 empreintes PhysX sont intacts) ;
// la suspension PhysX lit sous la roue le vrai profil (src/chaussee.hauteurVibreur) et chaque roue
// sonde son empreinte au sol en trois points. Mesures : réaction de la caisse (charge, centre de
// pression, normale), ondulation mesurée sous la roue, déterminisme, budget de pas.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chargerPhysX } from './helpers/physx-runtime.mjs';
const require = createRequire(import.meta.url);
for (const f of ['circuit', 'conduite', 'degats', 'contacts', 'obstacles', 'course', 'solides-physx', 'physique'])
  require('../src/' + f + '.js');
const B = globalThis.BITUME, X = globalThis.FPhysX = await chargerPhysX(), DT = 1 / 120;
const NEUTRE = { gaz: 0, frein: 0, volant: 0, aide: 0, guidage: 0, boite: 'auto' };
let n = 0;
const verifier = (nom, f) => { f(); n++; console.log('ok  ' + nom); };

// Tracé droit de mesure : chaussée de 14 m, section de vibreur à droite sur s ∈ [300, 380].
const N = 500, PAS = 2, LONGUEUR = N * PAS;
function tracé() {
  const c = { n: N, pas: PAS, longueur: LONGUEUR, largeur: 14, graine: 7, theme: 'foret', depart: 0 };
  for (const k of ['x', 'y', 'z', 'cap', 'courbure', 'pente', 'devers', 'ligne', 'vitesse', 'limiteG', 'limiteD'])
    c[k] = new Float64Array(N);
  c.vibreur = new Uint8Array(N);
  for (let i = 0; i < N; i++) { c.x[i] = i * PAS; c.vitesse[i] = 75; c.limiteG[i] = c.limiteD[i] = 100; }
  for (let i = 150; i < 190; i++) c.vibreur[i] = 2;   // à droite : bit 2
  return c;
}
// Décor de mesure : chaussée plane taguée piste (1), herbe plate taguée herbe (3), et une
// rampelette de vibreur sur [290, 390] — rampe droite dessinée de 0 à +0,05 m sur 1,2 m comme
// src/decor.js, taguée vibreur (2) ou piste (1) : même maillage dans les deux branches A/B,
// seul le taguage (et le drapeau du tracé) change, la comparaison ne porte que sur la lecture.
function decor(rampetteVibreur) {
  const rangs = [[-40, 0], [-8.2, 0], [8.2, 0], [40, 0]];
  const nx = 28, sommets = [], indices = [], surfaces = [];
  for (let ix = 0; ix < nx; ix++) for (const [z, y] of rangs)
    sommets.push(-50 + ix * 20, y, z, 0, 1, 0, 0, 0, 0, 14, .16, .16, .17);
  const no = (ix, iz) => ix * rangs.length + iz;
  for (let ix = 0; ix < nx - 1; ix++) for (let iz = 0; iz < rangs.length - 1; iz++) {
    const a = no(ix, iz), b = no(ix, iz + 1), c0 = no(ix + 1, iz), d = no(ix + 1, iz + 1);
    indices.push(a, b, c0, b, d, c0);   // même chiralité que le fixture physique-voitures (face visible d'en haut)
    const z0 = rangs[iz][0], z1 = rangs[iz + 1][0];
    const herbe = Math.max(z0, z1) <= -8.2 || Math.min(z0, z1) >= 8.2;
    surfaces.push(herbe ? 3 : 1, herbe ? 3 : 1);
  }
  if (rampetteVibreur !== null) {
    // Rampe [290, 390] × z ∈ [7, 8.2] : deux triangles, tagué 2 (vibreur) ou 1 (piste).
    const x0 = 290, x1 = 390, base = sommets.length / 13;
    sommets.push(x0, 0, 7, 0, 1, 0, 0, 0, 0, 14, .16, .16, .17);
    sommets.push(x0, .05, 8.2, 0, 1, 0, 0, 0, 0, 14, .16, .16, .17);
    sommets.push(x1, 0, 7, 0, 1, 0, 0, 0, 0, 14, .16, .16, .17);
    sommets.push(x1, .05, 8.2, 0, 1, 0, 0, 0, 0, 14, .16, .16, .17);
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    surfaces.push(rampetteVibreur ? 2 : 1, rampetteVibreur ? 2 : 1);
  }
  return { nappes: [{ sommets: new Float32Array(sommets), indices: new Uint32Array(indices),
    surfaceType: 'accotement', surfacesPhysX: new Uint8Array(surfaces) }], lots: [], obstacles: [] };
}
function seance(rampetteVibreur, drapeau, d, vitesse) {
  const c = tracé();
  if (!drapeau) c.vibreur.fill(0);
  const decorFixe = decor(rampetteVibreur);
  c.obstacles = B.obstacles.creer([]);
  const co = B.course.creer(c, { mode: 'chrono', rivaux: 0, tours: 10, graine: 1 });
  co.phase = 'course';
  const v = co.voitures[0];
  v.etat.s = 250; v.etat.d = d; v.etat.v = vitesse; v.joueur = true;
  B.physique.installer(co, decorFixe);
  return { c, co, v, ph: v.etat._physx };
}
function rouler(seconde, pas, cmd) {
  const suite = [];
  for (let k = 0; k < pas; k++) {
    B.course.pas(seconde.co, cmd, DT);
    const w = seconde.ph.contacts;
    suite.push({ s: seconde.ph.e.s, ar: (w[1].load + w[3].load) / 2,
      surface: w[1].surface, touches: w.reduce((t, r) => t + r.sondes.filter(h => h.hit).length, 0) });
  }
  return suite;
}
// Oscillation de la charge droite dans la section drapeée : rugosité (secondes différences)
// séparée de la charge moyenne.
function onde(charges) {
  const dans = charges.filter(x => x.s >= 300 && x.s <= 380).map(x => x.ar);
  let m = 0; for (const x of dans) m += x; m /= dans.length;
  let v = 0; for (const x of dans) v += (x - m) ** 2;
  let d2 = 0; for (let i = 2; i < dans.length; i++) { d2 += (dans[i] - 2 * dans[i - 1] + dans[i - 2]) ** 2; }
  return { moyenne: m, ecart: Math.sqrt(v / dans.length), rugosite: Math.sqrt(d2 / (dans.length - 2)), echantillons: dans.length };
}

verifier('le profil des vibreurs est une courbe réelle : zéro hors bande, rampe monotone dedans, ondule continue', () => {
  const c = tracé(), CH = B.chaussee, w = 7;
  assert.equal(CH.hauteurVibreur(c, 340, 0), 0, 'centre de chaussée');
  assert.equal(CH.hauteurVibreur(c, 340, w - 0.01), 0, 'intérieur au bord');
  assert.equal(CH.hauteurVibreur(c, 340, w + CH.LARGEUR_VIBREUR + 0.01), 0, 'au-delà de la bande');
  c.vibreur.fill(0);
  assert.equal(CH.hauteurVibreur(c, 340, w + 0.6), 0, 'sans drapeau de vibreur');
  c.vibreur.fill(2);
  let avant = -1;
  for (let k = 0; k <= 40; k++) {           // monotone en travers (smoothstep, sans genou)
    const h = CH.hauteurVibreur(c, 340, w + (k / 40) * CH.LARGEUR_VIBREUR);
    assert.ok(h >= avant - 1e-12, 'rampe monotone');
    avant = h;
  }
  const haut = CH.hauteurVibreur(c, 340, w + CH.LARGEUR_VIBREUR);
  assert.ok(haut > CH.HAUTEUR_VIBREUR * (1 - CH.ONDULATION_VIBREUR) - 1e-12 &&
    haut < CH.HAUTEUR_VIBREUR * (1 + CH.ONDULATION_VIBREUR) + 1e-12, 'haut de bande à ±ondulation');
  const h0 = CH.hauteurVibreur(c, 0.0001, w + 0.6), hL = CH.hauteurVibreur(c, LONGUEUR - 0.0001, w + 0.6);
  assert.ok(Math.abs(h0 - hL) < 1e-3, 'ondule continue au raccord de la boucle');
  let bas = 1, hau = 0;
  for (let s = 300; s < 380; s += 0.05) {   // l'ondulation existe dans le sens de la marche
    const h = CH.hauteurVibreur(c, s, w + 0.6);
    bas = Math.min(bas, h); hau = Math.max(hau, h);
  }
  assert.ok(hau - bas > CH.HAUTEUR_VIBREUR * CH.ONDULATION_VIBREUR * 0.5, 'ondulation mesurée dans la marche');
});

verifier('le contact d’un pneu plat se lit en trois points : charge totale, centre de pression, normale', () => {
  const seconde = seance(null, false, 0, 0);
  for (let k = 0; k < 120; k++) B.course.pas(seconde.co, NEUTRE, DT);
  const ph = seconde.ph, poids = ph.mass * 9.81;
  let somme = 0;
  for (const w of ph.contacts) {
    assert.equal(w.sondes.filter(h => h.hit).length, 3, 'trois sondes au sol par roue');
    assert.ok(w.load > 0, 'roue chargée');
    somme += w.load;
    assert.ok(w.normal[1] > 0.999, 'normale verticale sur le plat');
    let mx = 0, my = 0, mz = 0;
    for (const h of w.sondes) { mx += h.x / 3; my += h.y / 3; mz += h.z / 3; }
    assert.ok(Math.abs(w.point[0] - mx) < 0.02 && Math.abs(w.point[1] - my) < 0.02 && Math.abs(w.point[2] - mz) < 0.02,
      'centre de pression au centre du patch');
    assert.ok(Math.abs(w.sondes[2].z - w.sondes[0].z) > 0.1, 'empreinte plus large qu’un point');
  }
  assert.ok(Math.abs(somme - poids) < 0.02 * poids, `charge totale ${somme.toFixed(1)} ≈ ${poids.toFixed(1)}`);
  B.physique.liberer(seconde.co);
});

let mesureA, mesureB;
verifier('vibreur bombé et ondulé : la caisse sent la courbe réelle, pas la rampe droite', () => {
  const cmd = { ...NEUTRE, gaz: .35 };
  const A = seance(true, true, 7.0, 30), Bb = seance(false, false, 7.0, 30);
  const chargesA = rouler(A, 700, cmd), chargesB = rouler(Bb, 700, cmd);
  B.physique.liberer(A.co); B.physique.liberer(Bb.co);
  mesureA = onde(chargesA); mesureB = onde(chargesB);
  assert.ok(mesureA.echantillons > 100 && mesureB.echantillons > 100, 'section assez longue');
  assert.ok(chargesA.some(x => x.surface === 'vibreur'), 'la roue droite lit bien le vibreur');
  assert.ok(!chargesB.some(x => x.surface === 'vibreur'), 'sans drapeau, aucune lecture vibreur');
  assert.ok(chargesA.every(x => x.touches === 12) && chargesB.every(x => x.touches === 12),
    'les douze points de l’empattement restent au sol');
  // La rampe dessinée est constante dans la marche : sans lecture analytique la charge est lisse.
  // Avec le profil bombé ondulé, l'ondulation se lit dans la réaction des suspensions.
  assert.ok(mesureA.rugosite > mesureB.rugosite * 3,
    `rugosité de charge A ${mesureA.rugosite.toFixed(1)} N vs B ${mesureB.rugosite.toFixed(1)} N`);
  assert.ok(Math.abs(mesureA.moyenne - mesureB.moyenne) < 0.15 * mesureB.moyenne,
    'la courbe bombé garde la charge moyenne de la rampe');
  const A2 = seance(true, true, 7.0, 30);
  const chargesA2 = rouler(A2, 700, cmd);
  B.physique.liberer(A2.co);
  assert.deepEqual(chargesA2, chargesA, 'deux séances identiques, bits identiques');
});

verifier('budget du pas : le patch de trois sondes tient son coût (mesure, pas promesse)', () => {
  const seconde = seance(true, true, 7.0, 30);
  const cmd = { ...NEUTRE, gaz: .35 };
  for (let k = 0; k < 120; k++) B.course.pas(seconde.co, cmd, DT);   // chauffe
  const t0 = performance.now(), pas = 600;
  for (let k = 0; k < pas; k++) B.course.pas(seconde.co, cmd, DT);
  const ms = (performance.now() - t0) / pas;
  B.physique.liberer(seconde.co);
  console.log(`    budget mesuré : ${ms.toFixed(3)} ms/pas (1 voiture, PhysX complet, patch de 3)`);
  assert.ok(ms < 8, `${ms.toFixed(2)} ms par pas`);
});

console.log(n + ' contrôles vibreurs bombés/ondulés et patch de contact (p63) réussis');