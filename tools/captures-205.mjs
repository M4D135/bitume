#!/usr/bin/env node
// Banc visuel de la 205 GTI : vrais voiture.js, voiture-205.js et FERRO WebGPU, sans jeu.js ni construction du jeu.
// Vues extérieures aux trois niveaux, roues braquées, vue du siège (volant droit puis tourné), aiguilles des cadrans au
// repos puis à 110 km/h et au début de la zone rouge, trois teintes.
// node tools/captures-205.mjs --sortie <dossier> [--chrome <chemin de Chrome>] [--moteur webgpu|logiciel]
import { capturerPilote, optionsPilote, MODULES_PILOTE } from './captures-pilote-module.mjs';

const MODULES = [...MODULES_PILOTE, 'voiture-205-data.js', 'voiture-205.js'];
const TROIS_QUARTS = { poste: [4.7, 1.75, -3.7], cible: [0, .52, 0] };
const SCENARIOS = [
  { id: 'trois-quarts-avant', ...TROIS_QUARTS },
  { id: 'profil-gauche', poste: [0, .95, -6.6], cible: [0, .62, 0] },
  { id: 'trois-quarts-arriere', poste: [-4.8, 1.9, 3.5], cible: [0, .55, 0] },
  { id: 'face', poste: [5.6, 1.1, 0], cible: [0, .55, 0] },
  { id: 'dessus', poste: [-.001, 7.2, 0], cible: [0, 0, 0] },
  { id: 'roues-braquees', poste: [3.6, 1.4, -2.6], cible: [1.1, .35, -.5], braquage: .35 },
  { id: 'habitacle-portiere', poste: [-.2, 1.25, -1.55], cible: [.1, .85, -.2] },
  { id: 'cockpit', cockpit: true },
  { id: 'cockpit-volant-tourne', cockpit: true, braquage: .06 },
  // combiné vu de près (vue du siège, œil avancé) : moteur au ralenti à l'arrêt, puis 110 km/h et haut du régime utile
  { id: 'cadrans-arret', cockpit: true, poste: [.06, 1.03, -.31], cible: [.43, .925, -.31], kmh: 0, regime: 4000 },
  { id: 'cadrans-110-zone-rouge', cockpit: true, poste: [.06, 1.03, -.31], cible: [.43, .925, -.31], kmh: 110, regime: 12800 },
  // caméra du rendu de référence du modèle (modeles/peugeot-205-gti/apercus/tableau.png, rendus.json : Blender
  // (-0,4 ; 0,17 ; 1,12) vers (0,42 ; 0 ; 0,84), 24 mm sur 36 mm, image 16:9), passée en repère glTF (x, z, −y)
  { id: 'tableau-reference', cockpit: true, poste: [-.4, 1.12, -.17], cible: [.42, .84, 0], fov: 45.7, kmh: 0, regime: 4000 },
  { id: 'lod-moyen', detail: 'moyen', ...TROIS_QUARTS },
  { id: 'lod-simple', detail: 'simple', ...TROIS_QUARTS },
  { id: 'teinte-blanc-meije', teinte: 'blanc-meije', ...TROIS_QUARTS },
  { id: 'teinte-gris-futura', teinte: 'gris-futura', ...TROIS_QUARTS },
  { id: 'teinte-bleu-topaze', teinte: 'bleu-topaze', poste: [-4.8, 1.9, 3.5], cible: [0, .55, 0] },
].map(s => ({ detail: 'complet', fov: 40, teinte: 'rouge-vallelunga', ...s }));

// Sérialisée dans la page de banc (voir captures-pilote-module.mjs) : pose window.__PILOTE
async function scene205() {
  const V = BITUME.voiture, canvas = document.querySelector('canvas'), modeles = {};
  const rendu = await FRenderWebGPU.create(canvas, { msaa: 4, reflections: false, shadowMapScale: 1, overlayLighting: 'world' });
  const sol = { shape: 'box', p: [0, -.045, 0], s: [60, .06, 60], r: [0, 0, 0], mat: 0, color: [.28, .30, .32], outdoor: true };
  rendu.setWorld([sol], [], { sunDirection: [1, 1.8, -1.2], ambient: [.42, .45, .49], sunColor: [.9, .88, .84],
    skyTop: [.33, .43, .52], skyBottom: [.68, .72, .75], fog: [.68, .72, .75], fogDensity: .0001, wind: 0,
    outdoorZones: [{ x: 0, z: 0, w: 100, d: 100 }] });
  window.__PILOTE = { environnement: environnementWebGPU(rendu),
    async dessiner(s) {
      const modele = modeles[s.teinte] || (modeles[s.teinte] = V.modele({ vehicule: '205', teinte: s.teinte }));
      const etat = { volant: 0, braquage: s.braquage || 0, rapport: 3, regime: s.regime ?? 4000, kmh: s.kmh ?? 80, roues: null, casse: false };
      const ev = { p: [0, 0, 0], cap: 0, tangage: 0, roulis: 0, braquage: s.braquage || 0, roule: 0, v: 0 };
      const objets = [];
      if (s.cockpit) V.cockpit(modele, ev, objets, etat); else V.poser(modele, ev, objets, { detail: s.detail });
      let camera;
      if (s.cockpit && !s.poste) camera = { pos: Array.from(modele.oeil), yaw: Math.PI / 2, pitch: modele.inclinaisonCockpit, roll: 0,
        fov: 2 * Math.atan(Math.tan(35 * Math.PI / 180) / (960 / 640)) * 180 / Math.PI, near: .05, far: 180 };
      else {
        const d = s.cible.map((v, i) => v - s.poste[i]);
        camera = { pos: s.poste, yaw: Math.atan2(d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])), roll: 0, fov: s.fov, near: .045, far: 180 };
      }
      const fx = { time: 12, shadows: true, bloom: false, msaa: true, torch: false, sunOnly: true, adaptive: false, vignette: false,
        reflections: false, brightness: 1, damage: 0, flash: 0, photo: 0 };
      for (let i = 0; i < 3; i++) rendu.draw(camera, objets, fx);
      await rendu.gpu.device.queue.onSubmittedWorkDone();
      const erreursGPU = [...rendu.stats.errorEvents];
      if (rendu.stats.deviceLost) erreursGPU.push('Périphérique perdu');
      return { id: s.id, camera, detailPrescrit: s.detail, cockpit: !!s.cockpit, teinte: s.teinte, objets: objets.length,
        resolution: [canvas.width, canvas.height], statistiques: { triangles: rendu.stats.triangles, instances: rendu.stats.instances, backend: rendu.stats.backend }, erreursGPU };
    }
  };
}

const o = optionsPilote(process.argv.slice(2));
const rapport = await capturerPilote(o, SCENARIOS, 'bitume-205-module-1', { modules: MODULES, scene: scene205 });
console.log(JSON.stringify({ statut: rapport.statut, sortie: o.sortie, images: Object.values(rapport.variantes).map(v => v.images.length), erreurs: rapport.erreurs }));
if (rapport.statut === 'erreurs_conservees') process.exitCode = 1;
