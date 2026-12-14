import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='herbe-bord-c';
const source=readFileSync(new URL('../src/poste/herbe-bord-c.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,462,20261214,-17,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({});
  const c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:c.BITUME.poste[nom].placement,creer(o){c.o=o;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(o)`,c,{timeout:2000});}finally{delete c.o;}}};
}
function verifier(p,niveau){
  assert.ok(p.length>0&&p.length<=14);
  const noms=new Set(), min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const sommets=new Map(),aretes=new Map(),parents=[],volumes=[];
  const id=v=>{const k=JSON.stringify(v);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  let nb=0,lisses=0;
  for(const piece of p){
    assert.match(piece.nom,/^poste-herbe-bord-c-(base|olive|paille)-[012]$/);assert.ok(!noms.has(piece.nom));noms.add(piece.nom);
    assert.equal(piece.groupe,nom);assert.equal(piece.mat,27);
    assert.equal(piece.couleur.length,3);assert.ok(piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    for(const tri of piece.tri){
      assert.equal(tri.length,6);assert.ok(tri.every(v=>v.length===3&&v.every(Number.isFinite)));
      const [a,b,c,...ns]=tri;const f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>0);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const ids=[a,b,c].map(id),t=nb++;parents[t]=t;volumes[t]=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const x=ids[j],y=ids[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y),sens=x<y?1:-1;
        if(!aretes.has(k))aretes.set(k,[]);const vois=aretes.get(k);
        if(vois.length)parents[root(t)]=root(vois[0][0]);vois.push([t,sens]);
      }
    }
  }
  // Les bandes pigmentaires partagent leur frontière, mais chaque brin
  // complet est fermé : aucune surface de séparation interne superflue.
  for(const v of aretes.values()){assert.equal(v.length,2);assert.equal(v[0][1]+v[1][1],0);}
  const comp=new Map();for(let i=0;i<nb;i++){const r=root(i);comp.set(r,(comp.get(r)||0)+volumes[i]);}
  assert.equal(comp.size,niveau===0?90:21);assert.ok([...comp.values()].every(v=>v>0));
  assert.equal(nb,niveau===0?1980:294);assert.ok(nb<=(niveau===0?2200:300));assert.ok(lisses>0);
  assert.ok(noms.size>=2&&[...noms].some(n=>n.includes('-base-'))&&[...noms].some(n=>n.includes('-paille-')));
  assert.equal(min[1],0);assert.ok(max[1]>.19&&max[1]<=.35);
  assert.ok(Math.max(Math.abs(min[0]),Math.abs(max[0]),Math.abs(min[2]),Math.abs(max[2]))<=.23);
  assert.ok(max[0]-min[0]>.19&&max[2]-min[2]>.19);
  return p;
}
test('registre, placement et source autonome',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>0&&placement.rayon>0);assert.ok(placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer({graine:NaN,vent:Infinity,saison:'inconnue'})),hash(creer()));
});
for(const niveau of [0,1])test('géométrie, cotes, volumes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const vent of [-1,0,1,[.7,-.9]])verifier(creer({graine,niveau,vent}),niveau);
});
test('saisons : quatre palettes et mêmes ancrages',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const p=saisons.map(saison=>verifier(creer({graine:462,niveau,saison}),niveau));
    assert.equal(new Set(p.map(v=>hash(v.map(x=>x.couleur)))).size,4);
    assert.equal(new Set(p.map(v=>hash(v.map(x=>x.tri)))).size,1);
    assert.equal(hash(creer({graine:462,niveau})),hash(p[2]));
  }
});
test('déterminisme, vent, graines, indépendance des appels',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau,vent:.35}),p=a.creer(o),h=hash(p);
    assert.notEqual(hash(a.creer({...o,vent:-.35})),h);assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);
    assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
});
