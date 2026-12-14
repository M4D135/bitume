import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='diffuseur-soufflet';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
const graines=[0,46,-17,0xffffffff,'soufflet','',20261214];
function charger(){
  const interdit=()=>{throw Error('API interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function volumes(p){
  const aretes=new Map(),parents=p.tri.map((_,i)=>i),volumes=new Map();
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  p.tri.forEach((t,i)=>{for(let k=0;k<3;k++){
    const a=JSON.stringify(t[k]),b=JSON.stringify(t[(k+1)%3]);
    const key=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;
    if(!aretes.has(key))aretes.set(key,[]);
    const e=aretes.get(key);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sign]);
  }});
  for(const e of aretes.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'orientation cohérente');}
  p.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k);const [a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,'volume orienté vers extérieur');
  return volumes.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=3);
  const noms=new Set(),mats=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let nb=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7.375,1.125,1.25].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);
      for(const n of t.slice(3)){proche(Math.hypot(...n),1);assert.ok(dot(f,n)/a>0,'normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const composants=volumes(p);
    if(p.nom.endsWith('-cloisons'))assert.equal(composants,17);
    if(p.nom.endsWith('-stries-moulees'))assert.equal(composants,48);
  }
  assert.ok(lisses>0&&mats.has(7.375)&&mats.has(1.125));
  assert.equal(nb,niveau===0?3564:396);assert.ok(nb<=(niveau===0?3600:420));
  proche(min[1],0);proche(max[2]-min[2],1.4);proche(min[2],-.7);proche(max[0]-min[0],.70);
  assert.ok(max[1]>.17&&max[1]<.19);
  const p=pieces.find(p=>p.nom.endsWith('-cloisons'));
  const pas=p.tri.length/17,intervalles=[];
  for(let i=0;i<17;i++){
    const sortie=p.tri.slice(i*pas,(i+1)*pas).flatMap(t=>t.slice(0,3)).filter(v=>Math.abs(v[0]+.36)<1e-8);
    assert.ok(sortie.length);const z=sortie.map(v=>v[2]);intervalles.push([Math.min(...z),Math.max(...z)]);
    proche(Math.min(...sortie.map(v=>v[1])),.094);
    proche(Math.max(...sortie.map(v=>v[1])),.175);
  }
  for(let i=0;i<16;i++)proche(intervalles[i+1][0]-intervalles[i][1],.08);
  const toit=pieces.find(p=>p.nom.endsWith('-rampe')).tri.flatMap(t=>t.slice(0,3)).filter(v=>Math.abs(v[0]+.36)<1e-8);
  proche(Math.min(...toit.map(v=>v[1])),.174);proche(Math.max(...toit.map(v=>v[1]))-.174,.0018);
}
test('module autonome, placement rigide et taille',()=>{
  const p=charger(),v=p.placement;assert.equal(typeof p.creer,'function');
  assert.equal(v.recul.length,2);assert.ok(v.recul[0]<=v.recul[1]&&v.pas>0&&v.rayon>=.7);assert.equal(v.souplesse,0);assert.equal(v.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*\(/);
});
for(const niveau of [0,1])test('géométrie, volumes, canaux et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, valeurs invalides, saisons et vent inopérants',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));
    a.creer({graine:100,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);
  }
  const def=hash(a.creer());for(const o of [null,undefined,{},false,0,NaN])assert.equal(hash(a.creer(o)),def);
  for(const graine of [NaN,Infinity,-Infinity,null,{}])assert.equal(hash(a.creer({graine})),def);
  assert.equal(hash(a.creer({niveau:NaN})),def);assert.equal(hash(a.creer({niveau:'1'})),def);
  assert.notEqual(hash(a.creer({graine:0})),hash(a.creer({graine:1})));
});
test('créations indépendantes',()=>{
  const p=charger(),a=p.creer(),b=p.creer(),ref=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
  assert.equal(hash(b),ref);assert.equal(hash(p.creer()),ref);
});
