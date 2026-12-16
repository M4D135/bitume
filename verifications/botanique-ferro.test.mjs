import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import vm from 'node:vm';

const require=createRequire(import.meta.url);
const lire=nom=>readFileSync(new URL('../'+nom,import.meta.url),'utf8');

test('Le parcours et sa Route sans fin chargent le même profil historique',()=>{
  const path='world/ferro-botany.js',module=lire('src/'+path);
  for(const entry of ['construire.py','src/route-sans-fin-flux.js','src/ferroview-scene.js']){
    const source=lire(entry);
    assert.ok(source.includes("'"+path+"'")&&source.indexOf("'"+path+"'")<source.indexOf("'botanique.js'"));
  }
  const lock=JSON.parse(lire('WORLD.lock.json'));
  assert.equal(lock.modules.find(x=>x.id==='botany').sha256,createHash('sha256').update(module).digest('hex'));
  const formes=new Map();
  const context=vm.createContext({BITUME:{circuit:313},FRender:{forme(n,t){formes.set(n,t.length);}}});
  vm.runInContext(module,context);
  assert.equal(formes.size,0);
  assert.equal(context.FerroBotany.version,lock.version);
  vm.runInContext(lire('src/botanique.js'),context);
  assert.equal(context.BITUME.circuit,313);
  assert.equal(formes.size,157);
  assert.equal([...formes.values()].reduce((a,b)=>a+b),290179);
  assert.ok([...formes.keys()].every(k=>!k.startsWith('ferro-botany-')));
  assert.deepEqual([...context.BITUME.botanique.ESSENCES],['feuillu','pin','conifere']);
});

test('Les plantes du catalogue utilisent la palette et les formes FERRO sur demande',()=>{
  require('../src/moteur/renderer.js');
  const botany=require('../src/world/ferro-botany.js');
  const shapes=new Map();
  const palette={materials:FRender.materials,forme:(name,faces)=>shapes.set(name,faces.length)};
  for(const e of botany.index){
    const material=[FRender.materials[e.bark],FRender.materials[e.leaf]];
    assert.ok(material.every(Number.isFinite),e.id);
    const m=botany.generate(e.id,{lod:2,seed:1234},palette);
    assert.ok(m.meshes.every(o=>material.includes(o.mat)));
    assert.equal(m.triangles,m.meshes.reduce((s,o)=>s+shapes.get(o.shape),0));
    assert.deepEqual(botany.generate(e.id,{lod:2,seed:1234},palette).meshes,m.meshes);
  }
  assert.ok(shapes.size>=botany.index.length);
});
