import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';

const lire = nom => readFileSync(new URL('../' + nom, import.meta.url), 'utf8');
const humain = 'src/world/ferro-human.js';
const charger = (page, nom) => vm.runInContext(lire(nom), page, {filename:nom});

test('Le navigateur installe les deux profils une seule fois sans écraser les autres modules de RADE', () => {
  const page = vm.createContext({RADE:{circuit:313}});
  charger(page, humain);
  const verrou = JSON.parse(lire('WORLD.lock.json'));
  assert.equal(page.FerroHuman.version, verrou.version);
  assert.equal(verrou.modules.find(m => m.path === humain).sha256, createHash('sha256').update(lire(humain)).digest('hex'));
  assert.deepEqual(Object.keys(page.RADE), ['circuit']);
  charger(page, 'src/pilote-anatomie.js');
  const {humanData:tete, bodyData:corps, proceduralHuman:profil} = page.RADE;
  assert.equal(page.RADE.circuit, 313);
  assert.equal(typeof profil.surface, 'function');
  assert.deepEqual([tete.positions.length, tete.indices.length/3, corps.positions.length, corps.indices.length/3],
    [1892, 3648, 5164, 9816]);
  charger(page, 'src/humain-donnees.js');
  charger(page, 'src/humain-corps.js');
  assert.equal(page.RADE.humanData, tete);
  assert.equal(page.RADE.bodyData, corps);
  assert.equal(page.RADE.proceduralHuman, profil);
});

test('Les anciens scripts Node peuvent encore charger uniquement la tête puis y ajouter le corps', () => {
  const require = createRequire(import.meta.url);
  require('../src/humain-donnees.js');
  const tete = RADE.humanData;
  assert.ok(tete);
  assert.equal(RADE.bodyData, undefined);
  require('../src/humain-corps.js');
  assert.equal(tete, RADE.humanData);
  const page = vm.createContext({});
  charger(page, humain);
  charger(page, 'src/pilote-anatomie.js');
  for (const nom of ['humanData', 'bodyData']) {
    assert.equal(JSON.stringify(page.RADE[nom]), JSON.stringify(RADE[nom]), nom);
  }
});
