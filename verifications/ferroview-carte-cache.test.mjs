// 0.2.512 (15/12/2026) : contrat du carrousel WebGPU des maquettes (ferroview-carte.js, creer/dessiner) sur un faux
// GPUDevice qui compte tampons, textures et soumissions. Une image stable est réutilisée telle quelle ; tout changement
// qui touche l'image (circuit, voisin livré, angle, cadre, définition, masquage) la redessine ; le cache LRU ne garde
// que quatre maillages et ne détruit jamais un tampon encore dessiné. Aucun pixel n'est mesuré ici.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/ferroview-carte.js';

const B = globalThis.BITUME;
globalThis.GPUBufferUsage ??= { INDEX: 0x10, VERTEX: 0x20, COPY_DST: 0x8 };
globalThis.GPUTextureUsage ??= { RENDER_ATTACHMENT: 0x10 };

function banc() {
  const compte = { tampons: 0, detruits: 0, textures: 0, texturesDetruites: 0, soumissions: 0, ecritures: 0, configure: 0, deconfigure: 0 };
  const dessins = [];
  const device = {
    createShaderModule: () => ({}),
    createRenderPipeline: () => ({}),
    createBuffer({ size }) {
      compte.tampons++;
      return { size, detruit: false, getMappedRange: () => new ArrayBuffer(size), unmap() {},
        destroy() { assert.equal(this.detruit, false, 'tampon détruit deux fois'); this.detruit = true; compte.detruits++; } };
    },
    createTexture({ size }) {
      compte.textures++;
      return { size, createView: () => ({}), destroy() { compte.texturesDetruites++; } };
    },
    createCommandEncoder() {
      const maillages = [];
      return {
        beginRenderPass: () => ({ setPipeline() {}, setVertexBuffer(slot, t) { assert.equal(t.detruit, false, 'tampon détruit encore dessiné'); if (slot === 0) maillages.push(t); },
          setIndexBuffer(t) { assert.equal(t.detruit, false, 'index détruit encore dessiné'); }, drawIndexed() {}, end() {} }),
        finish: () => ({ maillages })
      };
    },
    queue: { writeBuffer() { compte.ecritures++; }, submit(liste) { for (const c of liste) { compte.soumissions++; dessins.push(c.maillages); } } }
  };
  const parent = { insertBefore(el) { el.parentElement = parent; } };
  const toile = { hidden: false, width: 0, height: 0, style: {}, parentElement: null, setAttribute() {}, remove() { toile.parentElement = null; },
    getContext: type => type === 'webgpu' ? { configure() { compte.configure++; }, unconfigure() { compte.deconfigure++; }, getCurrentTexture: () => ({ createView: () => ({}) }) } : null };
  const carte = B.ferroviewCarte.creer({ device, canvasFormat: 'bgra8unorm' }, { parentElement: parent, nextSibling: null }, { createElement: () => toile });
  return { carte, compte, dessins, toile };
}

// Maillages minimaux : le contrat porte sur le cache, pas sur la géométrie (vérifiée par ferroview-carte.test.mjs).
const piste = n => ({ n, carte: { sommets: new Float32Array(27), indices: new Uint16Array([0, 1, 2]),
  contour: [[-.5, -.3], [.5, -.3], [.5, .3], [-.5, .3]], source: { n }, stats: { n } } });
const PISTES = Array.from({ length: 9 }, (_, i) => piste(i));
const CATALOGUE = PISTES.map(p => ({ nom: 'Circuit ' + p.n }));
const P = { x: 270, y: 247, width: 1148, height: 508 }, V = { x: 0, y: 0, width: 1672, height: 941 };

test('une image stable est réutilisée, les voisins sont les circuits i ± 1 du catalogue de l’aperçu', () => {
  const { carte, compte, dessins } = banc(), demandes = [];
  const voisins = (i, voisin) => { demandes.push([i, voisin]); return PISTES[i]; };
  const etat = { circuit: PISTES[0], circuitIndex: 0, catalogue: CATALOGUE };
  const vue = carte.dessiner(etat, P, V, .5, voisins);
  assert.ok(vue); assert.equal(compte.soumissions, 1);
  assert.deepEqual(demandes, [[8, true], [1, true]], 'gauche = précédent, droite = suivant, toujours en voisin');
  assert.equal(new Set(dessins[0]).size, 3, 'île choisie et deux voisins distincts');
  for (let k = 0; k < 5; k++) assert.equal(carte.dessiner({ ...etat }, { ...P }, { ...V }, .5, voisins), null, 'image stable réutilisée');
  assert.equal(compte.soumissions, 1); assert.equal(compte.ecritures, 1);
  assert.equal(vue.uploads, 3, 'trois maillages envoyés une seule fois');
  carte.detruire();
});

test('chaque changement qui touche l’image la redessine une fois, puis l’image redevient stable', () => {
  const { carte, compte, toile } = banc();
  const voisins = i => PISTES[i];
  let etat = { circuit: PISTES[4], circuitIndex: 4, catalogue: CATALOGUE };
  carte.dessiner(etat, P, V, 0, voisins);
  const redessine = (nom, ...args) => { const avant = compte.soumissions; assert.ok(carte.dessiner(...args), nom); assert.equal(compte.soumissions, avant + 1, nom); assert.equal(carte.dessiner(...args), null, nom + ' puis stable'); };
  redessine('rotation', etat, P, V, .01, voisins);
  redessine('cadre déplacé', etat, { ...P, y: 250 }, V, .01, voisins);
  const texturesAvant = compte.textures;
  redessine('cadre agrandi', etat, { ...P, height: 520 }, V, .01, voisins);
  assert.equal(compte.textures, texturesAvant + 2, 'cibles MSAA refaites à la nouvelle taille');
  assert.equal(compte.texturesDetruites, texturesAvant, 'anciennes cibles libérées');
  globalThis.devicePixelRatio = 2;
  try { redessine('définition ×2', etat, { ...P, height: 520 }, V, .01, voisins); assert.equal(toile.width, 3344); }
  finally { delete globalThis.devicePixelRatio; }
  redessine('retour en ×1', etat, { ...P, height: 520 }, V, .01, voisins);
  // Même rang, objet livré par le Worker à la place de celui du fil principal : nouvelle source, nouvelle image.
  etat = { ...etat, circuit: piste(4) };
  redessine('circuit relivré', etat, { ...P, height: 520 }, V, .01, voisins);
  etat = { circuit: PISTES[5], circuitIndex: 5, catalogue: CATALOGUE };
  redessine('circuit suivant', etat, { ...P, height: 520 }, V, .01, voisins);
  carte.masquer();
  assert.equal(toile.hidden, true);
  redessine('réaffichage après masquage', etat, { ...P, height: 520 }, V, .01, voisins);
  assert.equal(toile.hidden, false);
  carte.detruire();
});

test('un voisin encore en préparation laisse l’image ouverte jusqu’à sa livraison', () => {
  const { carte, compte, dessins } = banc();
  const livres = new Set([0]);
  const voisins = i => livres.has(i) ? PISTES[i] : null;
  const etat = { circuit: PISTES[0], circuitIndex: 0, catalogue: CATALOGUE };
  carte.dessiner(etat, P, V, 0, voisins); carte.dessiner(etat, P, V, 0, voisins);
  assert.equal(compte.soumissions, 2, 'incomplète : redessinée tant qu’un voisin manque');
  assert.equal(dessins.at(-1).length, 1);
  livres.add(1); carte.dessiner(etat, P, V, 0, voisins); assert.equal(dessins.at(-1).length, 2);
  livres.add(8); carte.dessiner(etat, P, V, 0, voisins); assert.equal(dessins.at(-1).length, 3);
  assert.equal(carte.dessiner(etat, P, V, 0, voisins), null, 'complète : réutilisée');
  assert.equal(compte.soumissions, 4);
  carte.detruire();
});

test('le cache LRU garde quatre maillages, libère les autres et ne détruit jamais un tampon dessiné', () => {
  const { carte, compte } = banc();
  const voisins = i => PISTES[i];
  let derniere;
  for (const sens of [1, -1]) for (let k = 0; k < 20; k++) {
    const i = ((sens > 0 ? k : -k) % 9 + 9) % 9;
    derniere = carte.dessiner({ circuit: PISTES[i], circuitIndex: i, catalogue: CATALOGUE }, P, V, k * .1, voisins);
    assert.ok(derniere.cache <= 4, 'au plus quatre maillages en mémoire');
  }
  // Deux tampons (sommets, indices) par maillage, plus le tampon des poses.
  assert.equal(compte.tampons - compte.detruits, 2 * derniere.cache + 1);
  carte.detruire();
  assert.equal(compte.detruits, compte.tampons, 'tout est libéré à la destruction');
  assert.equal(compte.textures, compte.texturesDetruites);
  assert.equal(compte.configure, 1); assert.equal(compte.deconfigure, 1);
});
