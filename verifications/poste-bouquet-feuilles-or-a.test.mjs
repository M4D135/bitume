import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='bouquet-feuilles-or-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,262,20261214,-17,0x7fffffff,0xffffffff,'ferro','érable',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.opts=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(opts)',ctx,{timeout:2000});}finally{delete ctx.opts;}}};
}
// Vérifie chaque volume par incidence orientée des arêtes, puis par volume signé.
function volumes(piece){
  const vertices=[],ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k)){ids.set(k,vertices.length);vertices.push(p);}return ids.get(k);};
  const index=piece.tri.map((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parent[racine(i)]=racine(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
    return v;
  });
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'orientation cohérente');}
  const composantes=new Map();
  index.forEach((v,i)=>{
    const r=racine(i);if(!composantes.has(r))composantes.set(r,{origine:vertices[v[0]],v:0,ids:new Set(),n:0});
    const c=composantes.get(r),[a,b,d]=v.map(j=>sub(vertices[j],c.origine));
    c.v+=dot(a,cross(b,d))/6;c.n++;v.forEach(j=>c.ids.add(j));
  });
  for(const c of composantes.values()){
    assert.ok(c.v>0,'volume orienté vers extérieur');
    if(piece.mat===27){
      const p=[...c.ids].map(i=>vertices[i]);let diam=0;
      for(const a of p)for(const b of p)diam=Math.max(diam,Math.hypot(...sub(a,b)));
      assert.ok(diam>=.06&&diam<=.0901,'limbe de 6 à 9 cm : '+diam);
      assert.ok(c.n===20||c.n===8,'limbe découpé ou LOD volumique');
    }
  }
  return composantes.size;
}
function verifier(pieces,niveau,saison,placement){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let n=0,limbes=0,couleurs=0,lisses=0;
  assert.ok(pieces.length>=1&&pieces.length<=14);
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);n+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const a of t){assert.equal(a.length,3);assert.ok(a.every(Number.isFinite));}
      for(const a of t.slice(0,3)){
        a.forEach((x,i)=>{min[i]=Math.min(min[i],x);max[i]=Math.max(max[i],x);});
        assert.ok(Math.hypot(a[0],a[2])<=placement.rayon+1e-8);
      }
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const a of t.slice(3)){
        assert.ok(Math.abs(Math.hypot(...a)-1)<1e-6,'normale unitaire');
        assert.ok(dot(a,face)/aire>1e-8,'normale extérieure');
      }
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
    }
    const nombre=volumes(p);
    if(p.mat===27){limbes+=nombre;couleurs++;}
  }
  assert.ok(lisses>0);assert.equal(min[1],0);assert.ok(max[1]<.5);
  const hiver=saison==='hiver';
  assert.equal(n,hiver?(niveau===0?200:104):(niveau===0?1400:248));
  assert.ok(n<=(niveau===0?1400:250));
  assert.equal(limbes,hiver?0:niveau===0?60:18);assert.equal(couleurs,hiver?0:4);
  if(!hiver){assert.ok(max[0]-min[0]>=.79&&max[0]-min[0]<=.96);assert.ok(max[2]-min[2]>.37&&max[2]-min[2]<.8);}
  return n;
}

test('enveloppe autonome, placement et limite source',()=>{
  const {placement,creer}=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);
  assert.ok(placement.pas>0&&placement.souplesse>=0&&placement.souplesse<=1&&placement.rayon>0);assert.equal(placement.raccord,0);
  assert.equal(hash(creer()),hash(creer({})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|XMLHttpRequest|WebSocket|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et saisons LOD '+niveau,()=>{
  const {creer,placement}=charger();
  for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau,saison,placement);
});
test('pigments saisonniers et défeuillaison sans mutation des rameaux',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]){
    const a=creer({niveau}),p=creer({niveau,saison:'printemps'}),e=creer({niveau,saison:'ete'}),h=creer({niveau,saison:'hiver'});
    assert.equal(hash(a),hash(creer({niveau,saison:'automne'})));
    assert.equal(new Set([hash(a),hash(p),hash(e),hash(h)]).size,4);
    for(const b of [p,e])assert.equal(hash(a.map(x=>x.tri)),hash(b.map(x=>x.tri)));
    assert.equal(hash(a[0]),hash(h[0]));assert.equal(h.length,1);
    assert.equal(hash(a.slice(1).map(x=>x.couleur)),hash([[.15,.096,.016],[.34,.192,.028],[.62,.36,.06],[.022,.031,.007]]));
  }
});
test('déterminisme inter-VM, vent, diversité et options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variantes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau,saison:'automne',vent:.3});const attendu=hash(a.creer(o));
      a.creer({graine:'autre',niveau:1-niveau,saison:'ete'});
      assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);variantes.add(attendu);
      const m=a.creer(o);m[0].couleur[0]=42;m[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),attendu);
    }
    assert.equal(variantes.size,graines.length);
    assert.notEqual(hash(a.creer({niveau,vent:-1})),hash(a.creer({niveau,vent:1})));
  }
  const defaut=hash(a.creer());
  for(const o of [null,false,{},NaN,'x',{graine:NaN,vent:Infinity,niveau:'1',saison:'x'},{graine:Infinity,vent:NaN}])assert.equal(hash(a.creer(o)),defaut);
});
