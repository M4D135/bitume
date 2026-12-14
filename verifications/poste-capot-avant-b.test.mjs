import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='capot-avant-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,409,20261214,-17,0xffffffff,'capot',''];
function charger(){
  const math=Object.create(Math), interdit=()=>{throw Error('dépendance interdite');};
  Object.defineProperty(math,'random',{value:interdit});
  const temoin={};
  const c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,document:undefined,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  let total=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([16,7,7.375,1.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map();let volume=0;total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);assert.ok(t.every(v=>v.length===3&&v.every(Number.isFinite)));
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : aire');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      for(const q of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],q[i]);max[i]=Math.max(max[i],q[i]);}
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){
        const x=JSON.stringify(t[i]),y=JSON.stringify(t[(i+1)%3]),k=x<y?x+'|'+y:y+'|'+x;
        const e=aretes.get(k)||[0,0];e[0]++;e[1]+=x<y?1:-1;aretes.set(k,e);
      }
    }
    for(const e of aretes.values()){assert.equal(e[0],2,p.nom+' : fermé');assert.equal(e[1],0,p.nom+' : orienté');}
    assert.ok(volume>0,p.nom+' : volume positif');
  }
  assert.ok(total<=(niveau===1?800:5000));assert.ok(lisses>0);
  assert.ok(Math.abs(max[0]-min[0]-1.1)<.0001,'longueur 1,1 m');
  assert.ok(Math.abs(min[1])<1e-9&&max[1]>.29&&max[1]<.35,'sol et hauteur');
  assert.ok(max[2]-min[2]>.64&&max[2]-min[2]<.68,'largeur');
  assert.equal(pieces.find(p=>p.nom.endsWith('-fentes')).tri.length,48,'quatre attaches');
  return total;
}
test('registre, placement et source autonome',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|require|importScripts)\b/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons neutres, graines et repli',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    const empreintes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),a=hash(p.creer(o));empreintes.add(a);
      p.creer({graine:17,niveau:1-niveau});assert.equal(hash(p.creer(o)),a);assert.equal(hash(q.creer(o)),a);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...o,saison,vent:1})),a);
    }
    assert.equal(empreintes.size,graines.length);
  }
  for(const graine of [NaN,Infinity,null,undefined,{}])assert.equal(hash(p.creer({graine})),hash(p.creer()));
  assert.ok(verifier(p.creer({niveau:1}),1)<verifier(p.creer(),0));
  const a=p.creer(),b=p.creer(),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
});
