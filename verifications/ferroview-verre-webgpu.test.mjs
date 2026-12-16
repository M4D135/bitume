/* Le vrai compositeur et son backend WebGPU, sur une file enregistrée en mémoire.
   Les pixels et la compilation WGSL sont contrôlés séparément dans le navigateur. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const U = { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, RENDER_ATTACHMENT: 16 };
const c = vm.createContext({ devicePixelRatio: 2, GPUTextureUsage: U, GPUBufferUsage: { COPY_DST: 8, UNIFORM: 64 },
  GPUShaderStage: { VERTEX: 1, FRAGMENT: 2 } });
for (const f of ['ferroview-verre.js', 'ferroview-verre-webgpu.js'])
  vm.runInContext(readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), c, { filename: f });

function banc(disponible = true) {
  const traces = { contextes: [], travaux: [], ecritures: 0, encodeurs: 0, lectures: 0, retraits: 0, fermetures: 0 };
  const reserves = new Set();
  function privee(data) {
    reserves.add(data);
    data.destroy = () => assert.ok(reserves.delete(data), 'ressource libérée une seule fois');
    return data;
  }
  const scene = { usage: U.COPY_SRC }, ecran = { usage: U.COPY_DST, createView: () => ecran };
  const source = { width: 960, height: 540, parentElement: { insertBefore(t) { assert.equal(t, toile); traces.inseree = true; } } };
  const contexte = {
    configure(d) {
      assert.equal(d.device, device);
      assert.equal(d.format, 'bgra8unorm');
      assert.equal(d.alphaMode, 'premultiplied');
      assert.ok(d.usage & U.COPY_DST);
    },
    unconfigure() { traces.fermetures++; },
    getCurrentTexture: () => ecran
  };
  const toile = {
    getContext(n) { traces.contextes.push(n); assert.equal(n, 'webgpu'); return disponible ? contexte : null; },
    remove() { traces.retraits++; }
  };
  const device = {
    lost: new Promise(resolve => { traces.perdre = resolve; }),
    createShaderModule: d => d, createSampler: d => d, createBindGroupLayout: d => d, createPipelineLayout: d => d,
    createRenderPipeline: d => ({ ...d, getBindGroupLayout: () => ({}) }),
    createBindGroup: d => Object.fromEntries(d.entries.map(e => [e.binding, e.resource])),
    createBuffer: d => privee({ mots: new Float32Array(d.size / 4) }),
    createTexture: d => privee({ usage: d.usage, width: d.size[0], height: d.size[1], createView() { return this; } }),
    queue: {
      writeBuffer(b, offset, data, debut = 0, taille = data.length - debut) {
        assert.ok(reserves.has(b));
        b.mots.set(data.subarray(debut, debut + taille), offset / 4);
        traces.ecritures++;
      },
      submit(liste) { traces.travaux.push(...liste); }
    },
    createCommandEncoder() {
      traces.encodeurs++;
      const copies = [], passes = [];
      return {
        copyTextureToTexture({ texture: de }, { texture: vers }, taille) {
          assert.ok(de.usage & U.COPY_SRC && vers.usage & U.COPY_DST);
          copies.push({ de, vers, taille: [...taille] });
        },
        beginRenderPass({ colorAttachments: [{ view, loadOp, clearValue }] }) {
          const passe = { cible: view, loadOp, alpha: clearValue.a, dessins: [] };
          let groupe, decalage, programme;
          return {
            setPipeline(p) { programme = p; },
            setScissorRect(...zone) { passe.zone = zone; },
            setBindGroup(i, g, [d] = [0]) { assert.equal(i, 0); groupe = g; decalage = d; },
            draw(n) {
              assert.equal(n, 4);
              assert.equal(programme.primitive.topology, 'triangle-strip');
              const bloc = groupe?.[0], octets = (bloc?.offset || 0) + (decalage || 0);
              assert.equal(octets % 256, 0);
              const valeurs = bloc?.buffer.mots.slice(octets / 4, (octets + bloc.size) / 4);
              if (bloc) assert.equal(valeurs.byteLength, bloc.size);
              passe.dessins.push({ valeurs, octets, image: groupe?.[2], flou: groupe?.[3], cible: programme.fragment.targets[0] });
            },
            end() { passes.push(passe); }
          };
        },
        finish: () => ({ copies, passes })
      };
    }
  };
  const gpu = { device, canvasFormat: 'bgra8unorm', context: { getCurrentTexture() { traces.lectures++; return scene; } } };
  const verre = c.BITUME.ferroviewVerre.creer({ gpu, source, document: { createElement: () => toile } });
  const vue = { x: 20, y: 28, width: 641, height: 359 };
  const bouton = x => ({ type: 'bouton', id: 'solo', x, y: 108, width: 90, height: 34, rayons: [0],
    coins: [[x, 108], [x + 90, 108], [x + 90, 142], [x, 142]] });
  const fixe = { type: 'ruban', x: 480, y: 250, width: 100, height: 45, layer: 5 };
  function dessiner(x = 120, survol = false) {
    return verre.dessiner(x === null ? [fixe] : [bouton(x), fixe], vue, {
      echelle: 1, filtre: [1, .75, .5], fondConserve: true,
      selection: p => p.id === 'solo', survol: p => survol && p.id === 'solo'
    });
  }
  return { traces, reserves, scene, ecran, source, vue, verre, dessiner };
}

test('le verre partage le périphérique de la scène, sans aucun repli sur WebGL', () => {
  const { traces, verre, reserves } = banc(false);
  assert.equal(verre, null);
  assert.deepEqual(traces.contextes, ['webgpu']);
  assert.ok(!traces.inseree);
  assert.equal(reserves.size, 0);
});

test('la scène reste sur le GPU pendant les quatre diffusions et la composition des panneaux', () => {
  const { traces, scene, ecran, verre, dessiner } = banc();
  assert.ok(traces.inseree && dessiner());
  assert.deepEqual(traces.contextes, ['webgpu']);
  const [{ copies, passes }] = traces.travaux;
  assert.equal(copies.length, 2);
  assert.equal(copies[0].de, scene);
  assert.deepEqual(copies[0].taille, [960, 540]);
  assert.equal(passes.length, 5);
  const [a, b, , , verreFinal] = passes, fond = copies[0].vers;
  const pas = [[1, 0], [0, 1], [2.1, 0], [0, 2.1]];
  for (const [i, p] of passes.slice(0, 4).entries()) {
    assert.equal(p.cible, i % 2 ? b.cible : a.cible);
    assert.deepEqual([p.cible.width, p.cible.height], [321, 180]);
    assert.equal(p.dessins.length, 1);
    const [d] = p.dessins;
    assert.equal(d.image, i ? passes[i - 1].cible : fond);
    assert.notEqual(d.image, p.cible);
    assert.deepEqual([...d.valeurs], [Math.fround(pas[i][0] / 321), Math.fround(pas[i][1] / 180), 0, 0]);
  }
  assert.equal(verreFinal.loadOp, 'clear');
  const dessins = verreFinal.dessins;
  assert.deepEqual(dessins.map(d => d.valeurs[23]), [0, 1, 2, 0, 2], 'ombre, lueur et face du choix puis ombre et face du ruban');
  dessins.forEach((d, i) => {
    assert.equal(d.image, fond);
    assert.equal(d.flou, b.cible);
    assert.equal(d.cible.blend.color.dstFactor, 'one-minus-src-alpha');
    assert.equal(d.octets, i * 336 * 16);
    assert.deepEqual([...d.valeurs.slice(8, 11)], [1282, 718, 2]);
  });
  const face = dessins[2].valeurs;
  assert.deepEqual([...face.slice(4, 8)], [200, 160, 180, 68]);
  assert.deepEqual([...face.slice(103 * 4, 103 * 4 + 2)], [200, 160], 'origine en haut à gauche');
  assert.equal(copies[1].de, verreFinal.cible);
  assert.equal(copies[1].vers, ecran);
  assert.deepEqual(copies[1].taille, [1282, 718]);
  verre.detruire();
});

test('au repos aucune commande, puis seules les anciennes et nouvelles emprises avec halo sont repeintes', () => {
  const { traces, verre, dessiner } = banc();
  dessiner();
  const activite = () => [traces.lectures, traces.encodeurs, traces.ecritures, traces.travaux.length, verre.stats().images];
  const avant = activite();
  assert.ok(dessiner());
  assert.deepEqual(activite(), avant);
  const calque = traces.travaux[0].passes.at(-1).cible;
  for (const [x, zone] of [[120, [106, 66, 368, 256]], [145, [106, 66, 418, 256]], [null, [156, 66, 368, 256]]]) {
    assert.ok(dessiner(x, true));
    const { copies, passes } = traces.travaux.at(-1);
    assert.equal(traces.lectures, 1);
    assert.equal(copies.length, 1);
    assert.equal(passes.length, 1);
    const [p] = passes;
    assert.equal(p.cible, calque);
    assert.equal(p.loadOp, 'load');
    assert.deepEqual(p.zone, zone);
    assert.equal(p.dessins[0].valeurs, undefined, 'effacement local avant les couches de verre');
    assert.equal(p.dessins.length, x === null ? 1 : 4, 'le ruban éloigné est conservé');
    if (x !== null) assert.equal(p.dessins.at(-1).valeurs[26], 1);
  }
  assert.equal(verre.stats().images, 4);
  verre.detruire();
});

test('effacement, redimensionnement et perte du périphérique libèrent les seules ressources du verre', async () => {
  const { traces, reserves, source, ecran, verre, dessiner } = banc();
  dessiner();
  verre.effacer();
  verre.effacer();
  assert.equal(traces.travaux.length, 2);
  const [vide] = traces.travaux[1].passes;
  assert.equal(vide.cible, ecran);
  assert.deepEqual([vide.loadOp, vide.alpha, vide.dessins.length], ['clear', 0, 0]);
  dessiner();
  assert.equal(traces.travaux[2].passes.length, 5);
  const anciennes = [...reserves].filter(r => r.createView);
  source.width = 1200;
  dessiner();
  assert.equal(traces.travaux[3].passes.length, 5);
  assert.deepEqual(traces.travaux[3].copies[0].taille, [1200, 540]);
  assert.ok(anciennes.length && anciennes.every(r => !reserves.has(r)));
  traces.perdre();
  await Promise.resolve();
  assert.equal(dessiner(), false);
  assert.equal(verre.stats().erreur, 1);
  verre.effacer();
  assert.equal(traces.travaux.length, 4);
  verre.detruire();
  assert.equal(reserves.size, 0);
  assert.deepEqual([traces.retraits, traces.fermetures], [1, 1]);
  assert.deepEqual(traces.contextes, ['webgpu']);
});
