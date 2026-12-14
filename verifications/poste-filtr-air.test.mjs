import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/filtr-air.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,0xffffffff,'filtre','',NaN,Infinity,null];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  return ctx.BITUME.poste['filtr-air'];
}
function volumes(p){
  const edges=new Map(),ids=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>parents[i]===i?i:(parents[i]=root(parents[i]));
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const vol=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!vol.has(k))vol.set(k,{o:t[0],v:0});const q=vol.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of vol.values())assert.ok(v>1e-12,p.nom+' volume extérieur');
  return vol.size;
}
function verifier(ps,niveau,angle){
  assert.ok(ps.length>0&&ps.length<=14);let n=0,lisse=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of ps){
    assert.match(p.nom,/^poste-filtr-air-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'filtr-air');assert.ok([7.375,7.25,29.125,1.125,1.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom);
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,face)/aire>1e-8,p.nom+' normale sortante');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisse++;
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
    }
    const nb=volumes(p);if(p.nom.endsWith('-clips'))assert.equal(nb,6);
  }
  assert.equal(n,niveau===1?128:996);assert.ok(n<=(niveau===1?130:1000));
  if(niveau===0)assert.ok(lisse>0);
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[2]-min[2]-.203)<1e-8);
  assert.ok(Math.abs(max[0]-.175)<1e-8);assert.ok(min[0]>=-.21);
  if(angle===0){assert.ok(Math.abs(min[0]+.175)<1e-8);assert.ok(max[1]>=.11&&max[1]<=.113);}
  else if(angle>=65)assert.ok(max[1]>.37&&max[1]<.44);
  const papier=ps.find(p=>p.nom.endsWith('-papier'));assert.ok(papier.couleur[0]>papier.couleur[1]&&papier.couleur[1]>papier.couleur[2]);
  const sommets=new Set(papier.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[1]===.072).map(v=>v[0]));
  assert.equal(sommets.size,niveau===1?4:48);
}
test('module autonome, taille et placement',()=>{
  const m=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(typeof m.creer,'function');
  assert.deepEqual(JSON.parse(JSON.stringify(m.placement)),{recul:[0,0],pas:.36,souplesse:0,rayon:.23,raccord:0});
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, volumes, six clips, cotes et budget LOD '+niveau,()=>{
  const m=charger();for(const graine of graines)for(const angle of [0,15,65,85])verifier(m.creer({graine,niveau,angle}),niveau,angle);
});
test('déterminisme, saisons sans effet mécanique, repli et ouverture',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau,ouvert:true});const h=hash(a.creer(o));a.creer({niveau:1-niveau,graine:99});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    assert.equal(hash(a.creer({...o,angle:65})),h);assert.notEqual(hash(a.creer({...o,angle:0})),h);
  }
  for(const o of [undefined,null,NaN,{},false,{angle:NaN,graine:NaN},{niveau:'1',angle:Infinity}])assert.equal(hash(a.creer(o)),hash(a.creer()));
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
  const ps=a.creer(),h=hash(ps);ps[0].tri[0][0][0]=42;assert.equal(hash(a.creer()),h);
});
