// Read-only review of the production modules installed in BITUME.
// GPU API boundaries are instrumented; no native shader or browser is exercised.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {gpuFixture} from './gpu-fixtures.mjs';

const flush = async () => { await Promise.resolve(); await Promise.resolve(); };
const canvas = () => ({width: 320, height: 180, clientWidth: 320, clientHeight: 180,
  getContext: () => ({configure() {}, unconfigure() {}, getCurrentTexture: () => ({createView: () => ({})})})});

test('disposing the owning renderer destroys its device once without reporting its intentional loss', async () => {
  const callbacks = [], f = await gpuFixture({onDeviceLost: info => callbacks.push(info)});
  f.renderer.dispose(); f.renderer.dispose(); await flush();
  assert.equal(f.deviceDestroys(), 1);
  assert.equal(callbacks.length, 0);
});

test('disposing a shared mirror renderer preserves the primary device and removes its own loss observer', async () => {
  const primary = [], mirror = [], f = await gpuFixture({onDeviceLost: info => primary.push(info)});
  const second = await f.api.create(canvas(), {sharedGpu: f.renderer.gpu, onDeviceLost: info => mirror.push(info), msaa: 0});
  second.dispose(); await flush();
  assert.equal(f.deviceDestroys(), 0);
  assert.equal(primary.length, 0);
  assert.equal(f.renderer.stats.deviceLost, false);
  f.signalLoss({reason: 'unknown', message: 'external loss'}); await flush();
  assert.equal(primary.length, 1);
  assert.equal(primary[0].message, 'external loss');
  assert.equal(mirror.length, 0);
  assert.equal(f.renderer.stats.deviceLost, true);
  f.renderer.dispose();
});

test('destroying a device while its owning renderer is active really does report Device was destroyed', async () => {
  const callbacks = [], f = await gpuFixture({onDeviceLost: info => callbacks.push(info)});
  f.device.destroy(); await flush();
  assert.equal(callbacks.length, 1);
  assert.equal(callbacks[0].reason, 'destroyed');
  assert.equal(callbacks[0].message, 'Device was destroyed.');
  assert.equal(f.renderer.stats.deviceLost, true);
  f.renderer.dispose();
});

test('a late timed-out WebGPU renderer cannot report a loss after WebGL fallback activation', async () => {
  const context = vm.createContext({setTimeout, clearTimeout});
  vm.runInContext(readFileSync(new URL('../../../../../src/ferro/backends.js', import.meta.url), 'utf8'), context);
  const callbacks = [];
  let release, gpuOptions, disposed = 0;
  const pending = new Promise(resolve => { release = resolve; });
  const result = await context.FRenderBackends.create({}, {backend: 'auto', initTimeoutMs: 2,
    onDeviceLost: info => callbacks.push(info)}, {supported: true, replaceCanvas: () => ({}),
    webgpu: (_canvas, options) => { gpuOptions = options; return pending; },
    webgl2: () => ({gl: {}, stats: {backend: 'webgl2'}})});
  assert.equal(result.backend, 'webgl2'); result.activate();
  release({stats: {backend: 'webgpu'}, dispose() {
    disposed++; gpuOptions.onDeviceLost({reason: 'destroyed', message: 'Device was destroyed.'});
  }});
  await flush();
  assert.equal(disposed, 1);
  assert.equal(callbacks.length, 0);
});

test('the public tools stay unavailable while the requested PhysX initialization is pending', async () => {
  const game = readFileSync(new URL('../../../../../src/jeu.js', import.meta.url), 'utf8');
  const extract = name => {
    const match = new RegExp('^  (?:async )?function ' + name + '\\(', 'm').exec(game);
    assert(match, name); const end = game.indexOf('\n  }\n', match.index);
    assert(end > match.index); return game.slice(match.index, end + 4);
  };
  let ready = false, finish;
  const wait = new Promise(resolve => { finish = () => { ready = true; resolve(); }; });
  const window = {FPhysX: {isReady: () => ready}, FERRO: {initPhysics: () => wait}};
  const tools = {reference() {}}, context = vm.createContext({window, B: {}, outilsJeu: tools, console});
  vm.runInContext('let initialisationPhysique = null, erreurPhysique = null;\n' +
    ['preparerPhysique', 'publierOutils', 'ouvrirAccesOutils'].map(extract).join('\n'), context);
  assert.equal(window.BITUME_JEU, undefined);
  context.ouvrirAccesOutils();
  assert.equal(window.BITUME_JEU, undefined); await flush();
  assert.equal(window.BITUME_JEU, undefined);
  finish(); await context.B.jeuPret();
  assert.equal(window.BITUME_JEU, tools);
});
