import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/myrtillier.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/myrtillier.js'});
const graines=[0,1,46,20261214,-17,0xffffffff,'lande','',0x7fffffff];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste.myrtillier;
  return {poste,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste.myrtillier.creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-myrtillier-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'myrtillier');assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    // Un volume fermé doit avoir deux utilisations opposées par arête et un volume signé positif.
    const aretes=new Map(),parents=p.tri.map((_,i)=>i),ids=new Map();
    const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
    for(const [j,t] of p.tri.entries()){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(let k=0;k<3;k++)for(let a=0;a<3;a++){min[a]=Math.min(min[a],t[k][a]);max[a]=Math.max(max[a],t[k][a]);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/aire>1e-8,`${p.nom}: normale opposée`);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      for(let k=0;k<3;k++){
        const a=id(t[k]),b=id(t[(k+1)%3]),cle=Math.min(a,b)+','+Math.max(a,b);
        if(!aretes.has(cle))aretes.set(cle,[]);const vois=aretes.get(cle);
        if(vois.length)parents[root(j)]=root(vois[0][0]);vois.push([j,a<b?1:-1]);
      }
    }
    for(const vois of aretes.values()){assert.equal(vois.length,2,`${p.nom}: arête ouverte`);assert.equal(vois[0][1]+vois[1][1],0,`${p.nom}: arête inversée`);}
    const volumes=new Map();for(const [j,t] of p.tri.entries()){
      const i=root(j);if(!volumes.has(i))volumes.set(i,{o:t[0],v:0});const e=volumes.get(i),[a,b,c]=t.slice(0,3).map(v=>sub(v,e.o));e.v+=dot(a,cross(b,c))/6;
    }for(const e of volumes.values())assert.ok(e.v>0,`${p.nom}: orientation extérieure`);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?350:3200));
  for(let a=0;a<3;a++){assert.ok(Math.abs(min[a]-[-1,0,-.6][a])<1e-8);assert.ok(Math.abs(max[a]-[1,saison==='hiver'?.29:.35,.6][a])<1e-8);}
  const feuilles=pieces.filter(p=>p.nom.includes('feuille'));
  if(saison==='hiver'){assert.equal(feuilles.length,0);assert.equal(pieces.length,1);}
  else{
    assert.equal(feuilles.length,3);
    assert.ok(feuilles.every(p=>saison==='automne'?p.couleur[0]>p.couleur[1]*5:p.couleur[1]>p.couleur[0]));
    assert.ok(pieces.some(p=>p.nom.includes(saison==='printemps'?'clochette':'baie')));
    assert.ok(!pieces.some(p=>p.nom.includes(saison==='printemps'?'baie':'clochette')));
  }
  return total;
}
test('module autonome, placement et taille',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const {poste,creer}=charger(),p=poste.placement;
  assert.ok(p.recul.length===2&&p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>=Math.hypot(1,.6));assert.equal(p.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|Math\s*\.\s*random/);
  assert.equal(hash(creer()),hash(creer({saison:'automne'})));
});
for(const niveau of [0,1])test(`maillage fermé, normales, cotes, saisons, budget LOD ${niveau}`,()=>{
  const {creer}=charger();for(const saison of saisons)for(const graine of graines)verifier(creer({niveau,saison,graine,vent:graine===1?1:graine===46?-1:0}),niveau,saison);
});
test('déterminisme, diversité, indépendance entre créations et repli',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const valeurs=[];for(const graine of graines){const o=Object.freeze({niveau,graine,saison:'ete'}),p=a.creer(o),h=hash(p);valeurs.push(h);a.creer({graine:99,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}
    assert.equal(new Set(valeurs).size,graines.length);
  }
  const d=hash(a.creer());for(const o of [null,{},false,{graine:NaN},{graine:Infinity},{saison:'?'},{niveau:'1'},{vent:NaN}])assert.equal(hash(a.creer(o)),d);
  assert.notEqual(hash(a.creer({vent:1})),d);
});
