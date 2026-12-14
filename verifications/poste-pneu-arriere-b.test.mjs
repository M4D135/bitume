import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'pneu-arriere-b';
const source = readFileSync(new URL('../src/poste/'+nom+'.js', import.meta.url), 'utf8');
const script = new vm.Script(source, {filename:'src/poste/'+nom+'.js'});
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const graines = [0,1,399,20261214,-17,0x7fffffff,0xffffffff,'slick arrière',''];
const saisons = ['printemps','ete','automne','hiver'];
function charger() {
  const interdit = () => {throw Error('dépendance interdite');};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,Image:interdit,require:interdit,performance:Object.freeze({now:interdit})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const module=ctx.BITUME.poste[nom];
  return {module,creer(options){ctx.options=options;return vm.runInContext('BITUME.poste["pneu-arriere-b"].creer(options)',ctx,{timeout:2000});}};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let count=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-pneu-arriere-b-.+$/); assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe,nom); assert.equal(p.mat,7.25);
    assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0); count+=p.tri.length;
    const aretes=new Map(); let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3); assert.ok(v.every(Number.isFinite));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,'triangle dégénéré');
      for(let j=0;j<3;j++){
        assert.ok(Math.abs(Math.hypot(...t[j+3])-1)<1e-8,'normale unitaire');
        assert.ok(dot(face,t[j+3])/aire>1e-8,'normale orientée');
        for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),key=a<b?a+'|'+b:b+'|'+a;
        const edge=aretes.get(key)||[0,0];edge[0]++;edge[1]+=a<b?1:-1;aretes.set(key,edge);
      }
      volume+=dot(t[0],cross(t[1],t[2]))/6;
    }
    for(const [nb,sens] of aretes.values()){assert.equal(nb,2,'volume fermé');assert.equal(sens,0,'arête cohérente');}
    assert.ok(volume>0,'volume orienté vers extérieur');
  }
  assert.ok(count<=(niveau===0?5500:900),'budget');
  assert.ok(Math.abs(max[0]-min[0]-.68)<.003,'diamètre x');
  assert.ok(Math.abs(max[1]-min[1]-.68)<.003,'diamètre y');
  assert.ok(Math.abs(max[2]-min[2]-.44)<.003,'largeur');
  assert.ok(Math.abs(min[1])<1e-8,'sol y=0');
  const carcasse=pieces.find(p=>p.nom.endsWith('-carcasse'));
  assert.ok(carcasse.tri.every(t=>t.slice(0,3).every(v=>Math.hypot(v[0],v[1]-.34)>.17)),'passage de jante ouvert');
  return count;
}
test('enveloppe autonome, placement et taille',()=>{
  const {module,creer}=charger(); assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=module.placement;assert.equal(p.rayon,.34);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(p.pas>0&&p.recul[0]<=p.recul[1]);
  assert.equal(hash(creer()),hash(creer({}))); verifier(creer(),0);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:document|window|fetch|Image|require|Date)\b|Math\.random/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger(); for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, diversité, indépendance entre VM et saisons',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variants=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o)); variants.add(ref);
      a.creer({graine:'intercalé',niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),ref,'gomme non végétale');
    }
    assert.equal(variants.size,graines.length);
  }
});
test('repli déterministe et réduction réelle du LOD',()=>{
  const {creer}=charger();const ref=hash(creer());
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),ref);
  for(const niveau of [null,-1,2,'1',NaN])assert.equal(hash(creer({niveau})),ref);
  assert.ok(verifier(creer({niveau:1}),1)<verifier(creer(),0));
  const a=creer(),b=creer();a[0].couleur[0]=1;a[0].tri[0][0][0]=42;assert.equal(hash(b),ref);assert.equal(hash(creer()),ref);
});
