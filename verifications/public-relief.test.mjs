/** Vérifie la liste réellement soumise aux passes couleur et ombre, sans périphérique GPU. */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
for (const n of ['circuit', 'carene', 'botanique', 'ecologie', 'saisons', 'vegetation', 'bords', 'destinations', 'decor', 'obstacles',
  'humain-donnees', 'humain-corps', 'public-shaders', 'public-gpu', 'public', 'visibilite-raycast']) require('../src/' + n + '.js');
const B = globalThis.BITUME;
const c = B.circuit.creer(271, { theme: 'sierra', longueur: 5000, nom: 'Circuit du Second Écho' });
c.reliefAdouci = B.circuit.adoucirRelief(c);
B.circuit.poserSauts(c, { nombre: 1 });
B.bords.limites(c, B.bords.planifier(c));
const d = B.decor.construire(c, { qualite: 'high', matieres: true, saison: 'ete', vegetation: true, vegetationQualite: 'ultra', horizon: 'complet',
  decorCinema: false, decorProgressif: true, organique: true, solsProceduraux: true, neigeVolume: true, public: true });
assert.ok(d.nappes.some(a => a.surfaceType === 'terrain' && a.sommets[9] === 25.125), 'sol avec végétation');
const p = B.public.creer(c, d, { qualite: 'high', saison: 'ete' });
B.public.animer(p, 0, [], 0, { vert: true });
const vis = B.visibiliteRaycast.creer(d);
B.publicGPU = {
  creer() {
    return {
      preparer(pass, vp, vue, ombre, temps, etat, L) { pass.codes = Array.from(L.liste.subarray(0, L.total)); },
      liberer() {}
    };
  }
};
const moteur = { gpu: { device: {} }, stats: {} };
const temoin = B.public.vue(moteur, p), vue = B.public.vue(moteur, p, { nappes: d.nappes });
function camera(s) {
  const e = B.circuit.echantillon(c, s), oeil = [e.x, e.y + 1.15, e.z];
  const avant = [Math.cos(e.cap), 0, Math.sin(e.cap)], droite = [-avant[2], 0, avant[0]], haut = [0, 1, 0];
  const tangente = Math.tan(39.4 * Math.PI / 360);
  B.visibiliteRaycast.occulter(vis, { pos: oeil, yaw: e.cap + Math.PI / 2, fov: 39.4 }, 3344 / 1882, { vue: 'cockpit' });
  return { oeil, avant, droite, haut, tangente, focale: 1882 / (2 * tangente), largeur: 3344, hauteur: 1882, near: .04, far: 3600 };
}
function dessiner(vue, v, nappes = d.nappes, cache = vis.masqueNappes, ombre = false) {
  vue.fx.nappes = nappes;
  vue.fx.masqueNappes = cache;
  const pass = {
    codes: [], triangles: 0, instances: 0,
    drawIndexed(n, nombre, debut, sommet, base) {
      assert.equal(base, this.instances);
      this.triangles += n / 3 * nombre;
      this.instances += nombre;
    }
  };
  if (ombre) vue.fx.gpuShadow(pass, v);
  else vue.fx.gpuColor(pass, v);
  assert.equal(pass.instances, pass.codes.length);
  return { codes: pass.codes, triangles: pass.triangles };
}

const loin = camera(3480), avant = dessiner(temoin, loin), apres = dessiner(vue, loin);
assert.ok(avant.codes.length > 3000 && apres.codes.length < avant.codes.length * .4, 'tribunes derrière le relief en Sierra');
assert.equal(vue.mesure.occultees, avant.codes.length - apres.codes.length);
const retenus = new Set(apres.codes);
assert.deepEqual(apres.codes, avant.codes.filter(x => retenus.has(x)), 'ordre et codes de fondu conservés');
assert.deepEqual(dessiner(vue, loin, d.nappes, new Uint8Array(d.nappes.length).fill(1)), avant, 'aucune nappe soumise');
assert.deepEqual(dessiner(vue, loin, [...d.nappes]), avant, 'autre décor, même public');
assert.deepEqual(dessiner(vue, { ...loin, near: 300 }), avant, 'plan proche inconnu');
assert.deepEqual(dessiner(vue, loin), apres, 'le cache des tribunes reste intact');
for (const mode of ['plat', 'trous', 'transparent']) {
  const nappes = d.nappes.map(a => {
    if (a.surfaceType !== 'terrain' || a.horizon) return a;
    if (mode === 'trous') return { surfaceType: 'terrain', sommets: a.sommets, indices: a.indices.slice(0, 3) };
    const sommets = a.sommets.slice();
    for (let j = 0; j < sommets.length; j += 13) {
      if (mode === 'plat') sommets[j + 1] = -500;
      else sommets[j + 9] = 0;
    }
    return { surfaceType: 'terrain', indices: a.indices, sommets };
  });
  const variante = B.public.vue(moteur, p, { nappes });
  assert.deepEqual(dessiner(variante, loin, nappes), avant, mode);
  variante.liberer();
}
const proche = camera(0);
assert.deepEqual(dessiner(vue, proche), dessiner(temoin, proche), 'grille de départ');
const t = p.gradins.tribunes[0];
const soleil = { centre: [t.x, t.y, t.z], direction: [.3, .85, .2], etendue: 96 };
assert.deepEqual(dessiner(vue, soleil, null, null, true), dessiner(temoin, soleil, null, null, true), 'ombres');
assert.deepEqual(dessiner(vue, camera(3480)), apres, 'retour au point de vue initial');
console.log('Public Sierra, triangles soumis', avant.triangles, '→', apres.triangles, 'spectateurs', avant.codes.length, '→', apres.codes.length);
