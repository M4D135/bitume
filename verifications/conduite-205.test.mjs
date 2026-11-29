// Lot G4 (David, 29/11 : « prepare nouvelle conduite poids etc chassi repartition hauteur bruit rauque ») : la 205 GTI
// a sa conduite (src/conduite.js, PARAMS_205 : traction, cinq rapports, pneus de route, aucun appui), sa loi de vitesse
// pour l'IA (src/circuit.js) et sa voix de quatre-cylindres (src/son.js). La monoplace ne change pas. Critères de
// docs/reprise/205-GTI-LOTS-2026-11-28.md, mesurés comme verifications/conduite-criteres.test.mjs le fait pour la F1.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { B, CD, G, DT, deg, clamp, circuit, commande, piloter, rouler } from './phase2/outils.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const req = createRequire(import.meta.url);
const P = CD.PARAMS_205, F1 = CD.PARAMS;
let nbOk = 0;
function verifier(nom, f) {
  try { f(); nbOk++; console.log('ok  ' + nom); } catch (e) { console.error('KO  ' + nom); console.error(e); process.exit(1); }
}

verifier('un modèle par véhicule : la 205 porte le sien, la monoplace reste celle d’avant', () => {
  const e = CD.creer(0, 0, '205'), f = CD.creer(0, 0);
  assert.equal(e.vehicule, '205'); assert.equal(f.vehicule, undefined, 'aucun champ nouveau dans l’état de la monoplace');
  assert.equal(CD.params(e), P); assert.equal(CD.params(f), F1); assert.equal(CD.params('205'), P); assert.equal(CD.modele(f), CD.modele());
  assert.ok(Object.isFrozen(P) && P.traction === 'avant' && F1.traction === undefined);
  assert.equal(P.vitessePointe.length, 5); assert.equal(F1.vitessePointe.length, 6);
  assert.equal(e.regime, 900, 'ralenti de la 205');
  for (const k of ['masse', 'empattement', 'repartition', 'hauteurCG', 'aero', 'muPiste', 'cylindres']) assert.notEqual(P[k], F1[k], k);
  assert.equal(P.masse, 955); assert.equal(P.aero, 0); assert.equal(P.cylindres, 4);
});

// Départ arrêté, plein gaz, boîte auto, sur une ligne droite plate
function depart() {
  const c = circuit({}), et = CD.creer(0, 0, '205'), cmd = commande({ gaz: 1 });
  let t = 0, t100 = null, t400 = null, regimeMax = 0, rapportMax = 0;
  for (let i = 0; i < 120 * 90; i++) {
    CD.pas(et, cmd, c, DT); t += DT;
    if (t100 === null && et.v >= 100 / 3.6) t100 = t;
    if (t400 === null && et.s >= 400) t400 = t;
    regimeMax = Math.max(regimeMax, et.regime); rapportMax = Math.max(rapportMax, et.rapport);
  }
  return { t100, t400, vmax: et.v * 3.6, regimeMax, rapportMax, rapport: et.rapport };
}
const D = depart();
console.log(`    0-100 km/h ${D.t100.toFixed(2)} s ; 400 m ${D.t400.toFixed(2)} s ; pointe ${D.vmax.toFixed(1)} km/h en ${D.rapport}e`);
verifier('0-100 km/h entre 7,8 et 8,3 s', () => assert.ok(D.t100 >= 7.8 && D.t100 <= 8.3, D.t100));
verifier('400 m départ arrêté entre 15,8 et 16,0 s', () => assert.ok(D.t400 >= 15.8 && D.t400 <= 16.0, D.t400));
verifier('pointe de 204 à 206 km/h, en cinquième, sous la coupure', () => {
  assert.ok(D.vmax >= 204 && D.vmax <= 206, D.vmax);
  assert.equal(D.rapport, 5); assert.equal(D.rapportMax, 5);
  assert.ok(D.regimeMax <= P.rupteur, 'régime ' + D.regimeMax);
});

// Virage établi tenu par le pilote du banc, puis manœuvre
function tenir(R, vc, duree = 8, o = {}) {
  const c = circuit({ R, largeur: 400, limite: 500 });
  const et = CD.creer(0, 0, '205'); et.v = vc; if (o.rapport) et.rapport = o.rapport;
  const cmd = commande({ boite: o.rapport ? 'manuelle' : 'auto' });
  let pire = 0;
  rouler(et, c, cmd, duree, (et, cmd, t) => { piloter(et, c, vc, cmd); if (t > duree - 2) pire = Math.max(pire, Math.abs(et.d), Math.abs(et.v - vc) / 2); });
  return { et, c, cmd, tenu: pire < 1 && Math.abs(et.beta) < .15 };
}
const limites = new Map();
function vLimite(R) {
  if (limites.has(R)) return limites.get(R);
  let lo = 8, hi = 70;
  for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (tenir(R, m).tenu) lo = m; else hi = m; }
  limites.set(R, lo); return lo;
}
verifier('adhérence d’un pneu de route : 0,8 à 0,9 g en virage, loin de la monoplace', () => {
  const g = vLimite(60) ** 2 / 60 / G;
  console.log(`    limite en R 60 : ${(vLimite(60) * 3.6).toFixed(0)} km/h, ${g.toFixed(2)} g`);
  assert.ok(g >= .8 && g <= .9, g);
});
function lever(R, aide) {
  const vl = vLimite(R), { et, c, cmd } = tenir(R, vl * .98, 8), w0 = et.omega, b0 = et.beta;
  let dB = 0, tq = false, w05 = 0;
  rouler(et, c, commande({ volant: cmd.volant, gaz: 0, aide }), 3, (e, q, t) => {
    if (Math.abs(t - .5) < DT / 2) w05 = e.omega / w0;
    dB = Math.max(dB, e.beta * Math.sign(b0 || 1) - Math.abs(b0)); tq ||= Math.abs(e.beta) > Math.PI / 2;
  });
  return { w05, dB: dB * deg, tq };
}
verifier('survirage au lever de pied : visible sans aide, rattrapé par l’aide au volant', () => {
  const sans = lever(60, 0), avec = lever(60, .35);
  console.log(`    lever de pied R 60 : lacet ×${sans.w05.toFixed(2)}, l’arrière passe de ${sans.dB.toFixed(1)}° sans aide, ${avec.dB.toFixed(1)}° avec`);
  assert.ok(sans.w05 >= 1.05, 'la voiture se referme au lever de pied');
  assert.ok(sans.dB >= 5, 'arrière qui passe sans aide : ' + sans.dB);
  assert.ok(!avec.tq && avec.dB <= 3, 'aide : ' + avec.dB);
});
verifier('traction : plein gaz en virage, l’avant élargit (sous-virage)', () => {
  const R = 40, { et, cmd } = tenir(R, .9 * vLimite(R), 8, { rapport: 2 }), k0 = et.omega / et.v;
  let av = 0, ar = 0;
  rouler(et, circuit({ R, largeur: 400, limite: 500 }), commande({ volant: cmd.volant, gaz: 1, boite: 'manuelle' }), 1.5, e => { av = Math.max(av, Math.abs(e.deriveAv)); ar = Math.max(ar, Math.abs(e.deriveAr)); });
  const ratio = (et.omega / et.v) / k0;
  console.log(`    plein gaz R 40 en 2e : courbure ×${ratio.toFixed(2)}, dérive avant ${(av * deg).toFixed(1)}° arrière ${(ar * deg).toFixed(1)}°`);
  assert.ok(ratio < .8, 'la trajectoire s’ouvre : ' + ratio); assert.ok(av > ar, 'l’avant glisse plus que l’arrière');
});
verifier('freinage plein sans ABS : 100-0 km/h en 40 à 47 m, droit, l’avant juste sous le blocage', () => {
  const c = circuit({}), et = CD.creer(0, 0, '205'); et.v = 100 / 3.6; et.rapport = 3;
  let t = 0, beta = 0, bloque = 0;
  while (et.v > .3 && t < 10) { CD.pas(et, commande({ frein: 1 }), c, DT); t += DT; beta = Math.max(beta, Math.abs(et.beta)); if (t > .3 && et.v > 10) bloque = Math.max(bloque, et.blocage); }
  console.log(`    freinage 100-0 : ${et.s.toFixed(1)} m, blocage ${bloque.toFixed(2)}`);
  assert.ok(et.s >= 40 && et.s <= 47, et.s); assert.ok(beta < .01, 'la voiture reste droite'); assert.ok(bloque < 1, 'roues non bloquées');
});

// Loi de vitesse de l'IA pour la 205 et course complète de douze 205
for (const f of ['circuit', 'degats', 'contacts', 'obstacles', 'course']) req(path.join(root, 'src', f + '.js'));
const C = globalThis.BITUME.circuit, CO = globalThis.BITUME.course;
const piste = C.creer(31, { theme: 'foret', longueur: 4200 });
verifier('loi de vitesse de l’IA de la 205 : sous celle de la monoplace et sous sa pointe, retenue', () => {
  const avant = Float64Array.from(piste.vitesse), v = C.vitessesVehicule(piste, '205');
  assert.notEqual(v, piste.vitesse); assert.equal(C.vitessesVehicule(piste, '205'), v, 'calculée une fois');
  assert.equal(C.vitessesVehicule(piste, 'monoplace'), piste.vitesse); assert.equal(C.vitessesVehicule(piste), piste.vitesse);
  assert.deepEqual(Array.from(piste.vitesse), Array.from(avant), 'profil de la monoplace intact');
  let min = Infinity;
  for (let i = 0; i < piste.n; i++) { assert.ok(v[i] <= piste.vitesse[i] + 1e-9 && v[i] <= 58 + 1e-9 && v[i] > 0, i); min = Math.min(min, v[i] / piste.vitesse[i]); }
  assert.ok(min < .8, 'les virages sont pris bien plus lentement qu’en monoplace');
});
verifier('course de douze 205 : toutes à l’arrivée, sans replacement, au rythme de leur loi', () => {
  const co = CO.creer(piste, { rivaux: 11, graine: 31, tours: 3, difficulte: 2, combativite: .6, vehicule: '205' });
  assert.equal(co.vehicule, '205'); for (const x of co.voitures) assert.equal(x.etat.vehicule, '205');
  co.joueur.ia.hab = .965;
  const cmd = {}, cj = { gaz: 0, frein: 0, volant: 0, derive: false, boite: 'auto', aide: .35, guidage: 0 };
  let t = 0, retours = 0;
  while (t < 600 && !co.termine) {
    const b = CO.commandesIA(co, co.joueur, cmd); cj.gaz = b.gaz; cj.frein = b.frein; cj.volant = b.volant;
    for (const e of CO.pas(co, cj, 1 / 120) || []) if (e.type === 'retour') retours++;
    t += 1 / 120;
  }
  const meilleur = Math.min(...co.voitures.map(x => x.meilleur || Infinity));
  console.log(`    course : ${t.toFixed(0)} s, meilleur tour ${meilleur.toFixed(1)} s pour une référence de ${co.tempsReference.toFixed(1)} s`);
  assert.ok(co.termine, 'course finie'); assert.equal(co.voitures.filter(x => x.fini).length, 12); assert.equal(retours, 0);
  assert.ok(meilleur > co.tempsReference && meilleur < co.tempsReference * 1.12, meilleur);
  const f1 = CO.creer(piste, { rivaux: 11, graine: 31, tours: 3, difficulte: 2 });
  assert.ok(co.tempsReference > 1.3 * f1.tempsReference, 'la 205 tourne bien moins vite que la monoplace');
});

// Voix du moteur : quatre-cylindres pour la 205, douze-cylindres sinon
req(path.join(root, 'src', 'son.js'));
const SON = globalThis.BITUME.son;
function fauxAudio() {
  const oscillateurs = [], contextes = [];
  const param = v => ({ value: v, cibles: [], setValueAtTime() {}, setTargetAtTime(v, t, tc) { this.cibles.push({ v, t, tc }); }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
  let n = 0;
  const noeud = x => Object.assign({ rang: n++, connect(y) { return y; }, disconnect() {} }, x);
  const source = x => noeud(Object.assign({ start() {}, stop() {}, set onended(f) {} }, x));
  class Ctx {
    constructor() { this.currentTime = 0; this.sampleRate = 48000; this.state = 'running'; this.destination = noeud({}); contextes.push(this); }
    resume() {}
    createGain() { return noeud({ gain: param(1) }); }
    createOscillator() { const o = source({ type: 'sine', frequency: param(440), detune: param(0), setPeriodicWave(w) { o.onde = w; } }); oscillateurs.push(o); return o; }
    createPeriodicWave(re, im) { return { re, im }; }
    createDelay() { return noeud({ delayTime: param(0) }); }
    createBiquadFilter() { return noeud({ type: 'lowpass', frequency: param(350), Q: param(1), gain: param(0) }); }
    createWaveShaper() { return noeud({ curve: null, oversample: 'none' }); }
    createDynamicsCompressor() { return noeud({ threshold: param(-24), knee: param(30), ratio: param(12), attack: param(.003), release: param(.25) }); }
    createStereoPanner() { return noeud({ pan: param(0) }); }
    createBuffer(c, k) { const d = new Float32Array(k); return { getChannelData: () => d }; }
    createBufferSource() { return source({ buffer: null, loop: false, playbackRate: param(1) }); }
  }
  return { Ctx, oscillateurs, contextes, noeuds: () => n };
}
verifier('voix du moteur : quatre-cylindres rauque pour la 205, douze-cylindres de la monoplace inchangé', () => {
  const s4 = SON.spectreMoteur(64, 4), s12 = SON.spectreMoteur(64);
  assert.ok(s4[4] > s4[3] && s4[8] > s4[7] && s4[4] > s4[6], 'ordres d’allumage du quatre-cylindres');
  const impairs = a => { let i = 0, t = 0; for (let k = 1; k < a.length; k++) { t += a[k] * a[k]; if (k % 2) i += a[k] * a[k]; } return i / t; };
  assert.ok(impairs(s4) > 2.5 * impairs(s12), 'impairs bien plus présents : la voix râpe');
  const fa = fauxAudio(); globalThis.window = { AudioContext: fa.Ctx };
  try {
    const s = SON.creer(); s.demarrer();
    const j = { id: 0, regime: 6000, gaz: 1, vue: 'cockpit', cylindres: 4 }, etat = { joueur: j, rivaux: [{ id: 3, distance: 5, regime: 5000, gaz: 1, angle: 0, vRel: 0, cylindres: 4 }] };
    s.mettreAJour(etat);
    const noeuds = fa.noeuds(), ondes = new Set(fa.oscillateurs.filter(o => o.onde).map(o => o.onde));
    assert.ok(fa.oscillateurs.some(o => o.frequency.cibles.some(c => c.v === 4 * 6000 / 120)), 'râpe à la fréquence d’allumage du quatre-cylindres');
    j.cylindres = 12; j.regime = 12000; etat.rivaux[0].cylindres = 12; s.mettreAJour(etat);
    assert.ok(fa.oscillateurs.some(o => o.frequency.cibles.some(c => c.v === 12 * 12000 / 120)), 'douze allumages par cycle pour la monoplace');
    const ondes2 = new Set(fa.oscillateurs.filter(o => o.onde).map(o => o.onde));
    assert.equal(fa.noeuds(), noeuds, 'changer de moteur ne crée aucun nœud');
    assert.ok([...ondes].some(w => !ondes2.has(w)) || ondes2.size >= 2, 'l’onde change avec le moteur');
  } finally { delete globalThis.window; }
});

console.log(nbOk + ' vérifications passées');
