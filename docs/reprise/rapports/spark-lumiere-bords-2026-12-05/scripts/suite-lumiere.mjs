// Spark 2026-12-05, bug A : suite de captures vers une lisière, caméra à hauteur et direction fixes.
// node suite-lumiere.mjs HTML SORTIE [--mode octa|maillage|sans-couronnes|sans-foret] [--ombres oui|non]
//   [--circuit grand-huit|marseille|nord-atlantique] [--saison ete] [--moment jour] [--essaim 220-90-10]
//   [--pente 10|oeil]  « oeil » : travelling à 1,70 m au-dessus du terrain, regard horizontal (vue de pilote).
// Les captures sont déterministes (horloge commandée, mêmes graines que la qualification T3).
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { optionsCapture, capturer } from '../../../../../tools/controle-visuel.mjs';
import { installerPassageDetectionBanc } from '../../../../../tools/qualification/banc-detection.mjs';

const [html, sortie, ...reste] = process.argv.slice(2);
if (!html || !sortie) { console.error('usage : node suite-lumiere.mjs HTML SORTIE [options]'); process.exit(2); }
const opt = (n, def) => { const i = reste.indexOf('--' + n); return i < 0 || (reste[i + 1] || '').startsWith('--') ? def : reste[i + 1]; };
const mode = opt('mode', 'octa');
const ombres = opt('ombres', 'oui');
const halo = opt('halo', 'profil'); // « off » : diagnostic sans la branche photo des imposteurs
const saison = opt('saison', 'ete');
const moment = opt('moment', 'jour');
const circuits = { 'grand-huit': [9, 0], 'marseille': [1, 1], 'nord-atlantique': [4, 2] };
const [circuit, type] = circuits[opt('circuit', 'grand-huit')];
const [loin, pres, pas] = opt('essaim', '220-90-10').split('-').map(Number);
const distances = [];
for (let d = loin; d >= pres; d -= pas) distances.push(d);
const EL = opt('pente', '10') === 'oeil' ? 0 : Number(opt('pente', '10')); // degrés de hauteur fixe de la caméra
const Oeil = opt('pente', '10') === 'oeil';
const dense = opt('dense', 'non') === 'oui'; // « oui » : lot de forêt dense (pas de lisière), pour tester les ombres portées par les voisins
assert(['octa', 'maillage', 'sans-couronnes', 'sans-foret'].includes(mode), 'Mode inconnu');

// La lisière visée : le lot forestier de l'essence, bordant le plus la route au départ. En mode dense, le lot non-lisière le plus proche.
function cible(typeForet, dense) {
  const S = BITUME_JEU.session, ref = BITUME.circuit.echantillon(S.c, 160);
  const choix = S.sc.decor.lots.map((l, i) => ({ l, i })).filter(({ l }) => l.foret && (!!l.lisiere === !dense) && l.typeForet === typeForet);
  choix.sort((a, b) => Math.hypot(a.l.centre[0] - ref.x, a.l.centre[2] - ref.z) - Math.hypot(b.l.centre[0] - ref.x, b.l.centre[2] - ref.z));
  const { l, i } = choix[0];
  if (!l) throw Error('Parcelle de lisière introuvable');
  return { index: i, centre: l.centre.slice(), rayon: l.rayon, v: l.varianteForet, nu: l.nu, parcelles: l.parcelles, typeForet, lisiere: !!l.lisiere };
}
// Les voitures restent à leur place : la simulation avance un peu entre deux captures.
function figer() {
  const co = BITUME_JEU.session.course;
  globalThis.__BITUME_FIGE = co.voitures.map(v => {
    const e = v.etat;
    return { v, s: e.s, d: e.d, y: e.y, v0: e.v, gaz: e.gaz, rapport: e.rapport, regime: e.regime,
      tangage: e.tangage, roulis: e.roulis, psi: e.psi, beta: e.beta, progression: v.progression, roule: v.roule };
  });
  return globalThis.__BITUME_FIGE.length;
}
function rendreFige() {
  for (const f of globalThis.__BITUME_FIGE || []) {
    const e = f.v.etat;
    e.s = f.s; e.d = f.d; e.y = f.y; e.v = f.v0; e.gaz = f.gaz; e.rapport = f.rapport; e.regime = f.regime;
    e.tangage = f.tangage; e.roulis = f.roulis; e.psi = f.psi; e.beta = f.beta;
    f.v.progression = f.progression; f.v.roule = f.roule;
  }
  const co = BITUME_JEU.session.course;
  if (co.physique && BITUME.physique && BITUME.physique.repositionner) BITUME.physique.repositionner(co);
  return true;
}

const o = optionsCapture(['--url', pathToFileURL(resolve(html)).href + '?moteur=webgpu', '--sortie', sortie, '--scenario', 'piste',
  '--angle', 'native', '--taille', '1280,800', '--circuit', String(circuit), '--saison', saison, '--meteo', 'sec',
  '--graine', '18496', '--depart', '160', '--retro', 'oui', '--vitesse', '0', '--images', String(distances.length),
  '--chauffe', '16', '--pas', '0.016666666666666666', '--attendre', '180000']);
o.referenceJeu.pilote = false;
o.referenceJeu.moment = moment;
o.avantNavigation = ({ envoyer }) => envoyer('Page.addScriptToEvaluateOnNewDocument', { source: '(' + installerPassageDetectionBanc.toString() + ')()' });

let sujet = null, posesCamera = null;
o.initialiser = async ({ evaluer }) => {
  await evaluer(`(async()=>{const fin=performance.now()+30000;
    while(document.getElementById('glace-g').width===300 && performance.now()<fin)await new Promise(r=>setTimeout(r,20));
    if(document.getElementById('glace-g').width===300)throw Error('Moteur des glaces indisponible');
  })()`);
  sujet = await evaluer('(' + cible.toString() + ')(' + type + ',' + dense + ')');
  const voitures = await evaluer('(' + figer.toString() + ')()');
  if (Oeil) {
    // Travelling à hauteur de yeux de pilote : la caméra suit le terrain (1,70 m au-dessus), regard horizontal vers le bois.
    const points = distances.map(d => [sujet.centre[0], sujet.centre[2] + d + sujet.rayon]);
    const sols = await evaluer('(' + function (pts) {
      const sol = BITUME_JEU.session.sc.decor.sol;
      return pts.map(([x, z]) => sol ? sol(x, z) : 0);
    }.toString() + ')(' + JSON.stringify(points) + ')');
    posesCamera = distances.map((d, i) => ({ pos: [points[i][0], sols[i] + 1.7, points[i][1]], yaw: 0, pitch: 0, fov: 60, roll: 0 }));
  } else {
    posesCamera = distances.map(d => {
      const b = EL * Math.PI / 180, r = d + sujet.rayon;
      const pos = sujet.centre.map((v, k) => v + r * [0, Math.sin(b), Math.cos(b)][k]);
      return { pos, yaw: 0, pitch: -b, fov: 60, roll: 0 };
    });
  }
  await evaluer('BITUME.foretsOcta.mode=' + JSON.stringify(mode) + ';' +
    'BITUME_JEU.reglages.ombres=' + JSON.stringify(ombres === 'oui' ? 'profil' : 'off') + ';' +
    'BITUME_JEU.reglages.halo=' + JSON.stringify(halo) + ';true');
  return { sujet, voitures, seuil: 135 + 8 * sujet.v, distances, elevation: EL, posesCamera, mode, ombres, halo };
};
o.avantImage = async ({ evaluer, i }) => {
  const cam = posesCamera[i];
  await evaluer('BITUME_JEU.camera=' + (cam ? '()=>(' + JSON.stringify(cam) + ')' : 'null') + ';true');
  await evaluer('(' + rendreFige.toString() + ')();true');
  for (let k = 0; k < 3; k++) await evaluer('__BITUME_CAPTURE.avancer(1000/60);true');
  if (i === 0) await evaluer("for(const id of ['hud','retroviseurs'])document.getElementById(id)?.style.setProperty('visibility','hidden');true");
};
o.observer = async ({ evaluer }) => {
  const index = sujet.index;
  return await evaluer(`(async()=>{
    const J=BITUME_JEU,r=J.rendu,S=J.session;await r.gpu.device.queue.onSubmittedWorkDone();
    const cam=S.camera,l=S.sc.decor.lots[${index}];
    const dx=l.centre[0]-cam.pos[0],dy=l.centre[1]-cam.pos[1],dz=l.centre[2]-cam.pos[2];
    return {octa:S.sc.octas?.[0]?.mesure||null,erreurs:r.stats.errorEvents,triangles:r.stats.triangles,
      cible:{distance:Math.sqrt(dx*dx+dy*dy+dz*dz)-l.rayon}};
  })()`);
};

const r = await capturer(o);
assert(!r.fatal, r.fatal);
assert.deepEqual(r.erreurs, []);
assert.equal(r.environnement.logiciel, false);
console.log(JSON.stringify({ dossier: sortie, mode, ombres, sujet: r.initialisation?.sujet, seuil: r.initialisation?.seuil,
  images: r.images.length, erreurs: r.erreurs }, null, 1));