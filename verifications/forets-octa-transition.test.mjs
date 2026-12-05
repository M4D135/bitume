import assert from 'node:assert/strict';
import test from 'node:test';
import '../src/ferro/render-shared.js';
import '../src/forets-octa.js';

const {foretsOcta} = globalThis.BITUME;
const partage = globalThis.FRender.shared;
const triangle = [[-.5, -.5, 0], [.5, -.5, 0], [0, .5, 0], [0, 0, 1], [0, 0, 1], [0, 0, 1]];
for (let v = 0; v < 3; v++) FRender.forme('futaie-feuillu-' + v + '-lisiere', [triangle]);

// Les appels GPU sont enregistrés ; les choix de visibilité, le packer et les données
// soumis au moteur sont les vrais. La compilation WGSL est qualifiée dans le navigateur.
function gpuFactice(samples = 4) {
  globalThis.GPUTextureUsage = {RENDER_ATTACHMENT: 1, TEXTURE_BINDING: 2};
  globalThis.GPUBufferUsage = {VERTEX: 1, UNIFORM: 2, COPY_DST: 4};
  const pipelines = [], ecritures = [], modules = [];
  const passe = {setPipeline() {}, setBindGroup() {}, setVertexBuffer() {}, draw() {}, end() {}};
  const device = {
    createShaderModule(d) { modules.push(d); return d; },
    createBindGroupLayout(d) { return d; }, createPipelineLayout(d) { return d; },
    createRenderPipeline(d) { pipelines.push(d); return {...d, getBindGroupLayout() { return {}; }}; },
    createSampler(d) { return d; }, createBindGroup(d) { return d; },
    createTexture(d) { return {...d, createView() { return {}; }, destroy() {}}; },
    createBuffer(d) { const data = new ArrayBuffer(d.size); return {...d, getMappedRange() { return data; }, unmap() {}, destroy() {}}; },
    createCommandEncoder() { return {beginRenderPass() { return passe; }, finish() { return {}; }}; },
    queue: {submit() {}, writeBuffer(buffer, offset, data, debut = 0, taille = data.length) {
      ecritures.push({buffer, offset, data: Array.from(data.subarray(debut, debut + taille))});
    }}
  };
  return {gpu: {device, samples, format: 'rgba16float', depthFormat: 'depth24plus'}, passe, pipelines, ecritures, modules};
}

function scene(variante = 0, nu = false, bascule = 36) {
  const feuille = Object.freeze({shape: 'futaie-feuillu-' + variante + '-lisiere', p: [0, 0, 0], s: [8, 12, 8], r: [0, .37, 0], mat: 27, color: [.2, .4, .1]});
  const bois = Object.freeze({...feuille, shape: 'box', mat: 26});
  const objets = Object.freeze(nu ? [bois] : [bois, feuille]);
  const lot = {
    foret: true, nu, typeForet: 0, varianteForet: variante, lisiere: true,
    centre: [0, 0, 0], rayon: 10, portee: 620, bascule, lodReferenceFov: 60, lodReferenceHeight: 1080,
    objets: [], loin: [], preparerLoin: () => objets, preparerDetail: () => ({objets, loin: objets}), objetsOmbreLointaine: () => objets
  };
  const decor = {lots: [lot], atmosphere: partage.environmentInfo({wind: 0})};
  const lots = foretsOcta.lotsPrincipaux(decor, decor.lots);
  return {decor, lots, lot, feuille, objets};
}

function preparer(octa, decor, distance, {hauteur = 800, fov = 60, masque, yaw = 0} = {}) {
  const cam = {pos: [0, 0, distance + 10], yaw, fov, far: 1000};
  const resultat = octa.preparer(decor, cam, hauteur * 1.6, hauteur, masque, null, null, 0, false);
  return {masque: Array.from(resultat), cam};
}

function dessiner(octa, rendu, decor, cam, samples = 4) {
  const a = decor.atmosphere;
  octa.fx.gpuColor(rendu.passe, {vp: new Float32Array(16), oeil: cam.pos, temps: 0, soleil: a.sunDirection,
    couleurSoleil: a.sunColor, ambiance: a.ambient, brouillard: a.fog, densiteBrouillard: a.fogDensity,
    cielHaut: a.skyTop, cielBas: a.skyBottom, focale: 800, msaa: samples});
}

test('bascule T3 : les trois variantes se raccordent progressivement, dans les deux sens', () => {
  for (let variante = 0; variante < 3; variante++) {
    const rendu = gpuFactice(), {decor, lot, lots, objets, feuille} = scene(variante);
    const octa = foretsOcta.creer(rendu), centre = 135 + 8 * variante;
    const forces = [];
    for (const distance of [centre - 12, centre - 11.99, centre - 6, centre, centre + 6, centre + 11.99, centre + 12]) {
      const {masque, cam} = preparer(octa, decor, distance);
      assert.equal(masque[0], 0, 'le bois reste dessiné');
      if (distance === centre - 12) {
        assert.equal(masque[1], 0); assert.equal(octa.mesure.arbres, 0); assert.equal(octa.fx.lotsTransition.length, 0);
        forces.push(1); continue;
      }
      assert.equal(masque[1], 1); assert.equal(octa.mesure.arbres, 1);
      const paquet = octa.fx.lotsTransition[0];
      const opacity = paquet ? paquet.values[15] - 2 : 0;
      forces.push(opacity);
      if (paquet) {
        const reference = partage.pack([feuille], decor.atmosphere);
        assert.deepEqual(Array.from(paquet.values.subarray(0, 15)), Array.from(reference.values.subarray(0, 15)), 'matière et géométrie inchangées');
        assert.deepEqual(paquet.groups, reference.groups);
      }
      dessiner(octa, rendu, decor, cam);
      const instance = rendu.ecritures.at(-1).data;
      assert.equal(instance.length, 16);
      assert.ok(Math.abs(instance[12] - opacity) < 3e-7, 'même fraction de maillage dans les deux passes');
    }
    assert.ok(forces[1] > .9999 && forces.at(-2) < .0001, 'pas de saut aux extrémités');
    assert.equal(forces[3], .5);
    for (let i = 1; i < forces.length; i++) assert.ok(forces[i] <= forces[i - 1]);
    preparer(octa, decor, centre);
    assert.equal(octa.fx.lotsTransition[0].values[15] - 2, .5, 'retour sans retard ni hystérésis');
    assert.deepEqual(lot.preparerLoin(), objets);
    assert.deepEqual(lots[1].objetsOmbreLointaine(), [feuille], 'ombres d’origine à pleine opacité');
    assert.equal(feuille.opacity, undefined, 'pas de mutation des objets partagés avec les glaces');
    octa.liberer();
  }
});

test('raccord : compteurs, version du flux et buffers réutilisés ; aucun résidu hors champ', () => {
  const rendu = gpuFactice(), {decor} = scene(), octa = foretsOcta.creer(rendu);
  preparer(octa, decor, 135);
  const liste = octa.fx.lotsTransition, paquet = liste[0], buffer = paquet.values.buffer, version = paquet.version;
  assert.equal(octa.mesure.arbresTransition, 1);
  preparer(octa, decor, 140);
  assert.strictEqual(octa.fx.lotsTransition, liste); assert.strictEqual(liste[0], paquet);
  assert.strictEqual(paquet.values.buffer, buffer); assert.ok(paquet.version > version);
  for (const options of [{masque: new Uint8Array([1])}, {yaw: Math.PI}]) {
    preparer(octa, decor, 135, options);
    assert.equal(liste.length, 0); assert.equal(octa.mesure.arbresTransition, 0); assert.equal(octa.mesure.arbres, 0);
  }
  preparer(octa, decor, 700);
  assert.equal(liste.length, 0); assert.equal(octa.mesure.arbres, 0);
  octa.liberer();
});

test('diagnostic maillage, couronnes retirées, forêt retirée et hiver purgent les raccords', () => {
  const rendu = gpuFactice(), {decor} = scene(), hiver = scene(0, true), octa = foretsOcta.creer(rendu);
  try {
    for (const mode of ['maillage', 'sans-couronnes', 'sans-foret']) {
      foretsOcta.mode = 'octa'; preparer(octa, decor, 135); assert.equal(octa.fx.lotsTransition.length, 1);
      foretsOcta.mode = mode; preparer(octa, decor, 135);
      assert.equal(octa.fx.lotsTransition.length, 0); assert.equal(octa.mesure.arbres, 0);
    }
    foretsOcta.mode = 'octa'; preparer(octa, decor, 135); preparer(octa, hiver.decor, 135);
    assert.equal(octa.fx.lotsTransition.length, 0); assert.equal(octa.mesure.arbres, 0);
  } finally {foretsOcta.mode = 'octa'; octa.liberer();}
});

test('champ et définition gardent la bascule projetée ; un lot encore détaillé ne saute pas le fondu', () => {
  const rendu = gpuFactice(), {decor} = scene(), tardif = scene(0, false, 200), octa = foretsOcta.creer(rendu);
  for (const [hauteur, fov] of [[800, 60], [1600, 60], [800, 30]]) {
    const limite = Math.max(135, 170 * hauteur / 1080 * Math.tan(Math.PI / 6) / Math.tan(fov * Math.PI / 360));
    preparer(octa, decor, limite, {hauteur, fov});
    assert.ok(Math.abs(octa.fx.lotsTransition[0].values[15] - 2.5) < 1e-6);
  }
  const debut = partage.lotDetailDistance(tardif.lot, Math.tan(Math.PI / 6), 800);
  preparer(octa, tardif.decor, debut + 12);
  assert.equal(octa.fx.lotsTransition[0].values[15] - 2, .5);
  octa.liberer();
});

test('MSAA 1 et 4, et deux vues : même raccord, données indépendantes', () => {
  for (const samples of [1, 4]) {
    const rendu = gpuFactice(samples), {decor} = scene();
    const a = foretsOcta.creer(rendu), b = foretsOcta.creer(rendu);
    const va = preparer(a, decor, 135), vb = preparer(b, decor, 141);
    assert.equal(a.fx.lotsTransition[0].values[15] - 2, .5);
    assert.ok(b.fx.lotsTransition[0].values[15] < a.fx.lotsTransition[0].values[15]);
    dessiner(a, rendu, decor, va.cam, samples); dessiner(b, rendu, decor, vb.cam, samples);
    const pipeline = rendu.pipelines.at(-1);
    assert.equal(pipeline.multisample.alphaToCoverageEnabled, samples > 1);
    assert.equal(pipeline.vertex.buffers[0].arrayStride, 64);
    assert.equal(rendu.ecritures.at(-1).data.length, 16);
    a.liberer(); b.liberer();
  }
});
