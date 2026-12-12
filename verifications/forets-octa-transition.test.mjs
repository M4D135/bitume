import assert from 'node:assert/strict';
import test from 'node:test';
import '../src/ferro/render-shared.js';
import '../src/forets-octa.js';

const {foretsOcta} = globalThis.BITUME;
const partage = globalThis.FRender.shared;
const triangle = [[-.5, -.5, 0], [.5, -.5, 0], [0, .5, 0], [0, 0, 1], [0, 0, 1], [0, 0, 1]];
for (let v = 0; v < 3; v++) FRender.forme('futaie-feuillu-' + v + '-lisiere', [triangle]);
FRender.forme('feuillage-verification', [triangle]);

// Les appels GPU sont enregistrés ; les choix de visibilité, le packer et les données
// soumis au moteur sont les vrais. La compilation WGSL est qualifiée dans le navigateur.
function gpuFactice(samples = 4) {
  globalThis.GPUTextureUsage = {RENDER_ATTACHMENT: 1, TEXTURE_BINDING: 2};
  globalThis.GPUBufferUsage = {VERTEX: 1, UNIFORM: 2, COPY_DST: 4};
  const pipelines = [], ecritures = [], modules = [];
  const passe = {setPipeline() {}, setBindGroup() {}, setVertexBuffer(i,tampon) {this.tampon=tampon;}, draw() {}, end() {}};
  const device = {
    createShaderModule(d) { modules.push(d); return d; },
    createBindGroupLayout(d) { return d; }, createPipelineLayout(d) { return d; },
    createRenderPipeline(d) { pipelines.push(d); return {...d, getBindGroupLayout() { return {}; }}; },
    createSampler(d) { return d; }, createBindGroup(d) { return d; },
    createTexture(d) { return {...d, createView() { return {}; }, destroy() {}}; },
    createBuffer(d) { const data = new ArrayBuffer(d.size); return {...d, getMappedRange() { return data; }, unmap() {}, destroy() {}}; },
    createCommandEncoder() { return {beginRenderPass() { return passe; }, finish() { return {}; }}; },
    queue: {submit() {}, writeBuffer(buffer, offset, data, debut = 0, taille = data.length) {
      new Float32Array(buffer.getMappedRange(),offset,taille).set(data.subarray(debut,debut+taille));
      ecritures.push({buffer, offset, data: Array.from(data.subarray(debut, debut + taille))});
    }}
  };
  return {gpu: {device, samples, format: 'rgba16float', depthFormat: 'depth24plus'}, passe, pipelines, ecritures, modules};
}

function scene(variante = 0, nu = false, bascule = 36, nombre = 16, inverse = false) {
  const feuilles = Array.from({length: nombre}, (_, i) => Object.freeze({
    shape: i % 2 ? 'feuillage-verification' : 'futaie-feuillu-' + variante + '-lisiere',
    p: [(i % 4) * 2 - 3, Math.floor(i / 4), i % 3 - 1], s: [8, 12, 8], r: [0, .37 + i * .01, 0], mat: 27, color: [.2 + i * .005, .4, .1]
  }));
  if (inverse) feuilles.reverse();
  const bois = Object.freeze({...feuilles[0], shape: 'box', mat: 26});
  const objets = Object.freeze(nu ? [bois] : [bois, ...feuilles]);
  const lot = {
    foret: true, nu, typeForet: 0, varianteForet: variante, lisiere: true,
    centre: [0, 0, 0], rayon: 10, portee: 620, bascule, lodReferenceFov: 60, lodReferenceHeight: 1080,
    objets: [], loin: [], preparerLoin: () => objets, preparerDetail: () => ({objets, loin: objets}), objetsOmbreLointaine: () => objets
  };
  const decor = {lots: [lot], atmosphere: partage.environmentInfo({wind: 0})};
  const lots = foretsOcta.lotsPrincipaux(decor, decor.lots);
  return {decor, lots, lot, feuilles, objets};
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

function lignes(paquet, pas) {
  return Array.from({length: paquet.length / pas}, (_, i) => Array.from(paquet.slice(i * pas, (i + 1) * pas)));
}
const identite = ligne => ligne.slice(0, 3).join(',');

// Vérifier les flux réellement soumis, y compris le regroupement par forme du packer FERRO.
// Le lot natif complet doit être masqué dès qu'un seul arbre passe dans le flux octaédrique.
function verifierPartition(octa, rendu, decor, feuilles, distance, options) {
  const {masque, cam} = preparer(octa, decor, distance, options);
  const reference = partage.pack(feuilles, decor.atmosphere);
  const attendus = new Map(lignes(reference.values, 16).map(ligne => [identite(ligne), ligne]));
  const supplement = octa.fx.lotsTransition[0];
  const natifs = masque[1] ? lignes(supplement?.values || [], 16) : lignes(reference.values, 16);
  let octas = [];
  if (octa.mesure.arbres) {
    dessiner(octa, rendu, decor, cam, rendu.gpu.samples);
    octas = lignes(new Float32Array(rendu.passe.tampon.getMappedRange(),0,octa.mesure.arbres*12), 12);
  }
  const idNatifs = natifs.map(identite), idOctas = octas.map(identite);
  assert.equal(masque[0], 0, 'le bois reste dessiné');
  assert.equal(masque[1], Number(octas.length > 0), 'la couronne source entière laisse la place aux deux sous-ensembles');
  assert.equal(new Set(idNatifs).size, idNatifs.length, 'aucun doublon dans le maillage');
  assert.equal(new Set(idOctas).size, idOctas.length, 'aucun doublon dans les imposteurs');
  assert.ok(idNatifs.every(id => !idOctas.includes(id)), 'intersection vide des représentations couleur');
  assert.deepEqual([...idNatifs, ...idOctas].sort(), [...attendus.keys()].sort(), 'union égale à tous les arbres');
  for (const ligne of natifs) assert.deepEqual(ligne, attendus.get(identite(ligne)), 'instance native entière, sans changement de matière ni opacité');
  assert.equal(octa.mesure.arbres, octas.length);
  assert.equal(octa.mesure.triangles, octas.length * 2);
  assert.equal(octa.mesure.arbresTransition, supplement ? natifs.length : 0);
  if (supplement) {
    assert.equal(supplement.groups.reduce((n, g) => n + g.count, 0), natifs.length);
    let position = 0;
    for (const groupe of supplement.groups) {
      assert.equal(groupe.offset, position * 64, 'offset exprimé en octets');
      for (let i = 0; i < groupe.count; i++) {
        const id = idNatifs[position + i];
        assert.equal(feuilles.find(f => identite(f.p) === id)?.shape, groupe.name, 'la forme reste attachée au bon arbre');
      }
      position += groupe.count;
    }
  }
  return {natifs: idNatifs.sort(), octas: idOctas.sort()};
}

test('relais T3 : chaque arbre a exactement une représentation, pour les trois variantes et dans les deux sens', () => {
  for (let variante = 0; variante < 3; variante++) {
    const rendu = gpuFactice(), {decor, lot, lots, objets, feuilles} = scene(variante);
    const octa = foretsOcta.creer(rendu), centre = 135 + 8 * variante;
    const parcours = new Map(); let precedent = [];
    for (let distance = centre - 25; distance <= centre + 25; distance += .5) {
      const partition = verifierPartition(octa, rendu, decor, feuilles, distance);
      assert.ok(precedent.every(id => partition.octas.includes(id)), 'les relais sont monotones à distance croissante');
      assert.ok(partition.octas.length - precedent.length <= 1, 'les seize arbres ne basculent pas en bloc');
      precedent = partition.octas; parcours.set(distance, partition);
    }
    assert.equal(parcours.get(centre - 24).octas.length, 0);
    assert.equal(parcours.get(centre).octas.length, feuilles.length / 2);
    assert.equal(parcours.get(centre + 24).natifs.length, 0);
    for (const [distance, partition] of [...parcours].reverse()) {
      assert.deepEqual(verifierPartition(octa, rendu, decor, feuilles, distance), partition, 'retour identique, sans retard ni résidu');
    }
    assert.deepEqual(lot.preparerLoin(), objets);
    assert.deepEqual(lots[1].objetsOmbreLointaine(), feuilles, 'ombres d’origine complètes et à pleine opacité');
    assert.ok(feuilles.every(f => f.opacity === undefined), 'pas de mutation des objets partagés avec les glaces');
    octa.liberer();
  }
});

test('raccord : compteurs, version du flux et buffers réutilisés ; aucun résidu hors champ', () => {
  const rendu = gpuFactice(), {decor} = scene(), octa = foretsOcta.creer(rendu);
  preparer(octa, decor, 135);
  const liste = octa.fx.lotsTransition, paquet = liste[0], buffer = paquet.values.buffer, version = paquet.version;
  assert.equal(octa.mesure.arbresTransition, 8);
  preparer(octa, decor, 145);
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

test('champ et définition gardent la bascule projetée ; un lot encore détaillé ne saute pas le relais', () => {
  const rendu = gpuFactice(), {decor} = scene(), tardif = scene(0, false, 200), octa = foretsOcta.creer(rendu);
  for (const [hauteur, fov] of [[800, 60], [1600, 60], [800, 30]]) {
    const limite = Math.max(135, 170 * hauteur / 1080 * Math.tan(Math.PI / 6) / Math.tan(fov * Math.PI / 360));
    preparer(octa, decor, limite, {hauteur, fov});
    assert.equal(octa.mesure.arbres, 8); assert.equal(octa.mesure.arbresTransition, 8);
  }
  const debut = partage.lotDetailDistance(tardif.lot, Math.tan(Math.PI / 6), 800);
  preparer(octa, tardif.decor, debut * 1.35 + 24);
  assert.equal(octa.mesure.arbres, 8); assert.equal(octa.mesure.arbresTransition, 8);
  octa.liberer();
});

test('MSAA 1 et 4, deux vues et ordre des objets : mêmes arbres relayés, données indépendantes', () => {
  for (const samples of [1, 4]) {
    const rendu = gpuFactice(samples), {decor, feuilles} = scene(), inverse = scene(0, false, 36, 16, true);
    const a = foretsOcta.creer(rendu), b = foretsOcta.creer(rendu);
    const va = verifierPartition(a, rendu, decor, feuilles, 135);
    const vb = verifierPartition(b, rendu, decor, feuilles, 147);
    assert.equal(va.octas.length, 8); assert.equal(vb.octas.length, 12);
    assert.equal(a.mesure.arbres, 8, 'la seconde vue ne modifie pas la première');
    assert.deepEqual(verifierPartition(b, rendu, inverse.decor, inverse.feuilles, 135), va, 'reconstruction et ordre source sans effet sur les rangs');
    const pipeline = rendu.pipelines.at(-1);
    assert.equal(pipeline.multisample.alphaToCoverageEnabled, samples > 1);
    assert.equal(pipeline.vertex.buffers[0].arrayStride, 48, 'format T3 conservé');
    assert.equal(rendu.ecritures.at(-1).data.length, 12 * 8);
    a.liberer(); b.liberer();
  }
});

test('une sélection immobile reste en mémoire GPU, le changement de distance remplace ses instances', () => {
  const rendu=gpuFactice(), {decor,feuilles}=scene(), octa=foretsOcta.creer(rendu);
  verifierPartition(octa,rendu,decor,feuilles,164);
  const tampon=rendu.passe.tampon;
  const envois=()=>rendu.ecritures.filter(e=>e.buffer===tampon).length;
  for(let i=0;i<3;i++)verifierPartition(octa,rendu,decor,feuilles,165+i);
  assert.equal(envois(),1);
  verifierPartition(octa,rendu,decor,feuilles,135);
  assert.equal(envois(),2);
  octa.liberer();
});

test('une parcelle à arbre unique garde son arbre entier avant et après son relais', () => {
  const rendu = gpuFactice(), {decor, feuilles} = scene(0, false, 36, 1), octa = foretsOcta.creer(rendu);
  for (const distance of [122, 128, 135, 141, 148, 135, 122]) {
    const partition = verifierPartition(octa, rendu, decor, feuilles, distance);
    assert.equal(partition.natifs.length + partition.octas.length, 1);
    assert.equal(octa.fx.lotsTransition.length, 0, 'un arbre entier ne demande jamais deux flux');
  }
  octa.liberer();
});

test('une couronne éligible traverse dix intervalles de couverture dans les deux sens', () => {
  const rendu = gpuFactice(), {decor, lot} = scene(0, false, 36, 1);
  lot.lodBlend = true;
  const octa = foretsOcta.creer(rendu), aller = new Map(), niveaux = new Set();
  for (const sens of [1,-1]) for (let i=0; i<=240; i++) {
    const d = 111 + (sens===1 ? i : 240-i)/5, {cam,masque} = preparer(octa,decor,d);
    let proche = 10;
    if (masque[1]) {
      dessiner(octa,rendu,decor,cam);
      const atlas = new Float32Array(rendu.passe.tampon.getMappedRange(),0,12);
      proche = Math.round((atlas[7] % 1)*32);
      const natif = octa.fx.lotsTransition[0];
      if (proche) assert.ok(Math.abs((natif.values[15]-4)*10-proche)<.00001);
      else assert.equal(natif,undefined);
    }
    if (sens===1) { aller.set(d,proche); niveaux.add(proche); }
    else assert.equal(proche,aller.get(d));
  }
  assert.deepEqual([...niveaux],[10,9,8,7,6,5,4,3,2,1,0]);
  octa.liberer();
});
