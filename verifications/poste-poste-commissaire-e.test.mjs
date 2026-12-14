import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='poste-commissaire-e';
const source=readFileSync(new URL('../src/poste/poste-commissaire-e.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'commissaire',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let total=0,lisses=0;const marches=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-poste-commissaire-e-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,23,7,1.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    // Chaque volume fermé garde un nombre égal d'arêtes dans les deux sens.
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);volume+=dot(a,cross(b,c))/6;
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7);assert.ok(dot(f,n)/aire>1e-8);}
      if(Math.hypot(...sub(na,nb))>1e-6||Math.hypot(...sub(na,nc))>1e-6)lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      // Les quatre nez de marche sont horizontaux, et progressent de 14 cm.
      if(f[1]>0&&[a,b,c].every(v=>v[0]>=.35&&v[1]<=.56000001&&Math.abs(v[2])<=.34500001)&&[a,b,c].every(v=>Math.abs(v[1]-a[1])<1e-8))marches.add(Math.round(a[1]*100));
      for(let i=0;i<3;i++){
        const x=JSON.stringify(t[i]),y=JSON.stringify(t[(i+1)%3]),k=x<y?x+'|'+y:y+'|'+x;
        const e=aretes.get(k)||[0,0];e[x<y?0:1]++;aretes.set(k,e);
      }
    }
    assert.ok(volume>0,p.nom+' : volume orienté');
    for(const [a,b] of aretes.values())assert.ok(a===b,p.nom+' : arête ouverte ou inversée');
  }
  assert.equal(total,niveau?348:1968);
  assert.ok(total<=(niveau?350:2250));
  for(let i=0;i<3;i++){assert.ok(Math.abs(min[i]-[-1,0,-1][i])<1e-8);assert.ok(Math.abs(max[i]-[1,2.6,1][i])<1e-8);}
  for(const y of [14,28,42,56])assert.ok(marches.has(y),'marche à '+y+' cm');
  if(!niveau)assert.ok(lisses>0,'chanfreins à normales interpolées');
  return total;
}
test('module autonome, placement et limite de taille',()=>{
  const p=charger(),q=p.placement;assert.equal(typeof p.creer,'function');assert.ok(q.recul[0]>=0&&q.recul[1]>=q.recul[0]);
  assert.ok(q.pas>0&&q.rayon>=Math.SQRT2);assert.equal(q.souplesse,0);assert.equal(q.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\b|\b(?:document|window|fetch|require|XMLHttpRequest|WebSocket)\b/);
});
for(const niveau of [0,1])test('géométrie, normales, cotes, marches, budget et saisons LOD '+niveau,()=>{
  const p=charger();for(const graine of graines){const a=p.creer({graine,niveau});verifier(a,niveau);
    for(const saison of saisons)assert.equal(hash(p.creer({graine,niveau,saison,vent:.9})),hash(a),'structure fixe non végétale');}
});
test('déterminisme inter-VM, options intactes et variantes',()=>{
  const a=charger(),b=charger();const hs=new Set();
  for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({niveau,graine}),x=a.creer(o),h=hash(x);
    a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    x[0].couleur[0]=99;x[0].tri[0][0][0]=99;assert.equal(hash(a.creer(o)),h);if(!niveau)hs.add(h);}
  assert.equal(hs.size,graines.length);
  const h=hash(a.creer());for(const o of [undefined,null,0,{},false,{graine:NaN},{niveau:'1'},{graine:Infinity}])assert.equal(hash(a.creer(o)),h);
});
