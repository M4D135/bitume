import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/bache-roue.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/bache-roue.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'carbone','',NaN,Infinity,null];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,WebSocket:interdit,XMLHttpRequest:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['bache-roue','temoin']);
  return c.BITUME.poste['bache-roue'];
}
function volumes(p){
  const edges=new Map(),ids=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),e=edges.get(k)||[];
    if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);edges.set(k,e);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const components=new Map();p.tri.forEach((t,i)=>{const r=root(i),c=components.get(r)||{o:t[0],v:0};const [a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;components.set(r,c);});
  for(const c of components.values())assert.ok(c.v>0,p.nom+' volume extérieur');
  return components.size;
}
function verifier(ps,niveau){
  assert.ok(ps.length>0&&ps.length<=14);const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of ps){
    assert.match(p.nom,/^poste-bache-roue-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'bache-roue');assert.ok([7,7.125,1.125,1.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12);
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i]);}
    }
    const nb=volumes(p);if(p.nom.endsWith('platines-inox'))assert.equal(nb,6);if(p.nom.endsWith('anneaux-rapides'))assert.equal(nb,4);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?280:2200));assert.equal(total,niveau===1?236:2128);
  assert.ok(Math.abs(lo[0]+.6)<1e-8&&Math.abs(hi[0]-.6)<1e-8);assert.ok(Math.abs(lo[1])<1e-8&&Math.abs(hi[1]-.4)<1e-8);
  assert.ok(hi[2]-lo[2]>.04&&hi[2]-lo[2]<.10);assert.ok(ps.some(p=>p.mat===7.125)&&ps.some(p=>p.mat===1.125));
}
test('module autonome, taille et placement',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(typeof p.creer,'function');
  assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.6);assert.ok(p.placement.pas>=1.2);assert.equal(p.placement.recul.length,2);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, graines, saisons sans effet sur la pièce mécanique',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:46,niveau}),h=hash(a.creer(o));a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    assert.notEqual(hash(a.creer({graine:47,niveau})),h);
    const p=a.creer(o);p[0].couleur[0]=1;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
  }
  assert.equal(hash(a.creer()),hash(a.creer({})));assert.equal(hash(a.creer()),hash(a.creer({graine:NaN,niveau:'1'})));
});
