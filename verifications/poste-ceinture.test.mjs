import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/ceinture.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/ceinture.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'harnais',''];
const saisons=['printemps','ete','automne','hiver'];
const mats=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),
    performance:{now:interdit('performance.now')},fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),
    WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['ceinture','temoin']);
  return {poste:ctx.BITUME.poste.ceinture,creer(options){ctx.o=options;
    try{return vm.runInContext('BITUME.poste.ceinture.creer(o)',ctx,{timeout:3000});}finally{delete ctx.o;}}};
}
// Vérifie chaque composante fermée, indépendamment de ses plis de normales.
function volumes(p){
  const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  function id(v){const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  for(const [i,t] of p.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const comps=new Map();
  for(const [i,t] of p.tri.entries()){
    const r=root(i);if(!comps.has(r))comps.set(r,{origine:t[0],v:0});const c=comps.get(r);
    const [a,b,d]=t.slice(0,3).map(v=>sub(v,c.origine));c.v+=dot(a,cross(b,d))/6;
  }
  for(const c of comps.values())assert.ok(c.v>0,p.nom+' volume positif '+c.v);
  return comps.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0,brins=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-ceinture-/);assert.equal(p.groupe,'ceinture');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);n+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' aire');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,f)/a>1e-8,p.nom+' normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const c=volumes(p);if(p.nom.endsWith('-sangles'))brins=c;
  }
  assert.equal(brins,6,'six sangles indépendantes');assert.ok(lisses>0);
  for(const k of ['coque','tissu','sangles','boucle','acier','rails'])assert.ok(noms.has('poste-ceinture-'+k));
  if(niveau===0)for(const k of ['fil','lisere','passe','bourrelets'])assert.ok(noms.has('poste-ceinture-'+k));
  assert.ok(n<=(niveau===0?6000:600),'budget : '+n);
  assert.ok(Math.abs(min[1])<1e-8,'sol');assert.ok(max[1]>=.98&&max[1]<=1.06,'hauteur');
  assert.ok(max[0]-min[0]>.75&&max[0]-min[0]<.95,'profondeur');
  assert.ok(max[2]-min[2]>.5&&max[2]-min[2]<.65,'largeur');
  assert.ok(Math.hypot(Math.max(-min[0],max[0]),Math.max(-min[2],max[2]))<=.62,'rayon');
  return n;
}
test('ceinture : registre, placement et source autonome',()=>{
  const {poste,creer}=charger();const p=poste.placement;
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>0);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Math\s*\.\s*random|Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('ceinture : six brins, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('ceinture : saisons sans effet sur une pièce mécanique ; déterminisme inter-VM',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({niveau,graine,saison:'automne',vent:.5}),h=hash(a.creer(o));
    a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:0})),h);
  }
});
test('ceinture : valeurs limites, variation de la boucle, isolation des créations',()=>{
  const {creer}=charger(),def=hash(creer());for(const o of [null,false,0,'ceinture',{}])assert.equal(hash(creer(o)),def);
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),def);
  for(const niveau of [null,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),def);
  for(const niveau of [0,1]){
    const v=new Set(graines.map(graine=>hash(creer({graine,niveau}))));assert.equal(v.size,graines.length);
    const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;
    assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);
  }
  const count=p=>p.reduce((s,x)=>s+x.tri.length,0);assert.ok(count(creer({niveau:1}))<count(creer({niveau:0})));
});
