// Sources publiées concaténées dans l’ordre de chargement de chaque témoin.
// Les archives restent utilisables dans un checkout superficiel ou exporté sans Git.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import vm from 'node:vm';
const sommes = {
  'index-axe': '3ca1af14b672d3556219e2085b41e93af51a551653ffe74e889a1bd3d4f51a36', // 4f0afe2fdff16317002d35c9fb993f4142c1bea6
  'route-0246': '1838a36e204786de8608910440c14e01c6c26350ac27943ecf0a5c17ed78899e', // 9c49abad670b16c67127c921b6522fecd29daf79
  'reperes-0254': 'b3e3fc493b69b69f3640be1225a09158e012b9739c48ba0dac1406e419333260', // 10f71ff1ad6c9ae5ae26fbe761c8bfa7332c3c30
  'baikal-0259': 'cf1f401babe2e9f75dad84c956ba074d6cae72a390794ce7aec70099918ea28d', // f350dd796aa497b0933182858001c504f8204a04
};
export function archiveDecor(nom) {
  const source = gunzipSync(readFileSync(new URL('../fixtures/' + nom + '.js.gz', import.meta.url)));
  assert.equal(createHash('sha256').update(source).digest('hex'), sommes[nom], nom);
  const contexte = vm.createContext({ console, performance });
  vm.runInContext(source.toString('utf8'), contexte, { filename: nom + '.js' });
  return { B: contexte.BITUME, source: source.toString('utf8') };
}
