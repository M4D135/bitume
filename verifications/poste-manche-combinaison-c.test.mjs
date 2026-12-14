import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='manche-combinaison-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'manche',''];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function volumes(p){
  const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((tr,i)=>{
    const v=tr.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const vol=new Map();p.tri.forEach((tr,i)=>{
    const k=root(i);if(!vol.has(k))vol.set(k,{o:tr[0],v:0});const q=vol.get(k);
    const [a,b,c]=tr.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;
  });
  for(const q of vol.values())assert.ok(q.v>0,p.nom+' volume extérieur '+q.v);
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=3&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();let total=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,29.125);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const tr of p.tri){
      assert.equal(tr.length,6);
      tr.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3)v.forEach((x,k)=>{min[k]=Math.min(min[k],x);max[k]=Math.max(max[k],x);});else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);});
      const n=cross(sub(tr[1],tr[0]),sub(tr[2],tr[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');
      for(const v of tr.slice(3))assert.ok(dot(v,n)/aire>0,p.nom+' normale sortante');
      if(tr[3].some((v,i)=>Math.abs(v-tr[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?500:3500));
  assert.ok(Math.abs(max[0]-min[0]-.32)<1e-9);assert.ok(Math.abs(min[1])<1e-9);
  assert.ok(max[1]>.09&&max[1]<.16);assert.ok(max[2]-min[2]>.10&&max[2]-min[2]<.16);
  for(const k of ['tissu','lisere','couture'])assert.ok(names.has('poste-'+nom+'-'+k));
  return total;
}
test('enveloppe autonome, placement et source bornée',()=>{
  const p=charger(),r=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(r.recul.length,2);assert.ok(r.recul[0]>=0&&r.recul[1]>=r.recul[0]);
  assert.ok(r.pas>0&&r.rayon>=.16&&r.souplesse>=0&&r.souplesse<=1);assert.equal(r.raccord,0);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:document|window|fetch|Image|Date|require|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('normales, volumes, cotes, budget niveau '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, variantes, options et saisons du tissu',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(p.creer(o));hashes.add(h);
      p.creer({graine:3,niveau:1-niveau});assert.equal(hash(p.creer(o)),h);assert.equal(hash(q.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...o,saison,vent:.7})),h,'tissu non végétal');
    }
    assert.equal(hashes.size,graines.length);
  }
  const h=hash(p.creer());for(const g of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(p.creer({graine:g})),h);
  for(const o of [undefined,null,{},false,'tissu'])assert.equal(hash(p.creer(o)),h);
  const a=p.creer(),b=p.creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
  assert.ok(verifier(p.creer({niveau:1}),1)<verifier(p.creer(),0));
});
