import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='echappement-chrome-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,321,-17,0xffffffff,20261214,'chrome',''];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const total=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('Dependance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Les plages colorees d'un tube partagent exactement leurs bords. On verifie
// le volume assemble plutot que de fermer artificiellement chaque teinte.
function volumes(pieces){
  const T=pieces.flatMap(p=>p.tri),edges=new Map(),vertices=new Map(),parent=T.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const index=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  T.forEach((tri,i)=>{const ids=tri.slice(0,3).map(index);for(let j=0;j<3;j++){
    const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);}});
  for(const [k,e] of edges){assert.equal(e.length,2,'arete fermee '+k);assert.equal(e[0][1]+e[1][1],0,'orientation '+k);}
  const v=new Map();T.forEach((tri,i)=>{const id=root(i);if(!v.has(id))v.set(id,{o:tri[0],v:0});const q=v.get(id),[a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.v>1e-12,'volume oriente vers exterieur');
  assert.ok(v.size>=6,'deux tubes, colliers et fixations');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=7);
  assert.equal(total(pieces),niveau===0?4344:696);
  assert.ok(total(pieces)<=(niveau===0?4500:700));
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],bouches=[0,0];let lisses=0;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok([1.25,1.125,7].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
      if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}}
      else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6,'normale unitaire');}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12);
      for(const n of t.slice(3))assert.ok(dot(face,n)/aire>1e-8,'normale du bon cote');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      if(t.slice(0,3).every(v=>Math.abs(v[0]+.3)<1e-10)){
        const s=t[0][2]>0?1:-1;assert.ok(t.slice(0,3).every(v=>Math.sign(v[2])===s));bouches[s>0?1:0]++;
        const y=t.slice(0,3).reduce((a,v)=>a+v[1]/3,0),z=t.slice(0,3).reduce((a,v)=>a+v[2]/3,0);
        assert.ok(Math.hypot(y-.106,z-s*.064)>.037,'bouche non obturee');assert.ok(face[0]<0,'levre vers arriere');}
    }}
  assert.ok(lisses>100);assert.ok(bouches.every(v=>v>=24));
  assert.ok(noms.has('poste-'+nom+'-suie')&&noms.has('poste-'+nom+'-bleu')&&noms.has('poste-'+nom+'-collier'));
  if(niveau===0)assert.ok(noms.has('poste-'+nom+'-soudure'));
  assert.ok(Math.abs(min[0]+.3)<1e-9&&Math.abs(max[0]-.3)<1e-9);
  assert.ok(Math.abs(min[1])<1e-9&&max[1]>.145&&max[1]<.16);
  assert.ok(max[2]-min[2]>.21&&max[2]-min[2]<.23);volumes(pieces);
}
test('registre autonome, taille et placement',()=>{
  const {ctx,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=ctx.BITUME.poste[nom].placement;
  assert.equal(p.recul.length,2);assert.ok(p.recul[0]<=p.recul[1]&&p.pas>0&&p.rayon>=.32);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.equal(empreinte(creer()),empreinte(creer({})));assert.doesNotMatch(source,/\bMath\.random\s*\(|\bDate\s*\(|\b(?:fetch|require|document|window)\s*\(/);
});
for(const niveau of [0,1])test('geometrie, volumes, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('determinisme, graines, saisons et vent inoperants sur le metal',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const ref=empreinte(a.creer(o));hashes.add(ref);
      a.creer({graine:'autre',niveau:1-niveau});assert.equal(empreinte(a.creer(o)),ref);assert.equal(empreinte(b.creer(o)),ref);
      for(const saison of saisons)assert.equal(empreinte(a.creer({...o,saison,vent:1})),ref);
    }assert.equal(hashes.size,graines.length);}
});
test('repli des options invalides et isolation des tableaux',()=>{
  const {creer}=charger(),ref=empreinte(creer());for(const o of [null,false,{},NaN,'x',{graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:2}])assert.equal(empreinte(creer(o)),ref);
  const a=creer(),b=creer();a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(empreinte(b),ref);assert.equal(empreinte(creer()),ref);
});
