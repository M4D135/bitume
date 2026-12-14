import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/carex.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/carex.js'});
const graines=[0,1,65,20261214,-17,0x7fffffff,0xffffffff,'laîche','touradon',''];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,performance:{now:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['carex','temoin']);
  const p=ctx.BITUME.poste.carex;
  return {placement:p.placement,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste.carex.creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const comps=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!comps.has(r))comps.set(r,{o:t[0],v:0});const c=comps.get(r);const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,'volume extérieur positif');
}
function verifier(pieces,niveau,rayon){
  assert.ok(Array.isArray(pieces)&&pieces.length>=3&&pieces.length<=14);
  const noms=new Set();let nb=0,min=Infinity,max=-Infinity,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-carex-[a-z-]+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'carex');assert.ok([7,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){min=Math.min(min,v[1]);max=Math.max(max,v[1]);assert.ok(Math.hypot(v[0],v[2])<=rayon+1e-8,'encombrement');}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,'normale unitaire');assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(noms.has('poste-carex-pied-brun'));assert.ok(lisses>0);
  assert.ok(nb<=(niveau===1?260:2600),'budget '+nb);
  assert.ok(Math.abs(min)<1e-8,'ancrage y=0');assert.ok(max>.60&&max<=.8,'hauteur '+max);
  return nb;
}
test('carex : autonomie, placement et valeur par défaut',()=>{
  const {creer,placement:p}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  const def=empreinte(creer());assert.equal(def,empreinte(creer({saison:'automne'})));
  for(const o of [null,false,0,'carex',{}, {graine:NaN},{graine:Infinity},{saison:'inconnue'},{niveau:2},{niveau:'1'},{vent:NaN}])assert.equal(empreinte(creer(o)),def);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
});
for(const niveau of [0,1])test('carex : géométrie fermée, normales, cotes, saisons, budget LOD '+niveau,()=>{
  const {creer,placement}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau,placement.rayon);
});
test('carex : déterminisme, saisons distinctes, vent et simplification',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const variantes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),ref=empreinte(a.creer(o));a.creer({graine:123,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),ref);assert.equal(empreinte(b.creer(o)),ref);variantes.add(ref);}
    assert.equal(variantes.size,graines.length);assert.equal(new Set(saisons.map(saison=>empreinte(a.creer({niveau,saison})))).size,4);
    assert.notEqual(empreinte(a.creer({niveau,vent:1})),empreinte(a.creer({niveau,vent:-1})));
    const o={niveau},p=a.creer(o),q=a.creer(o),ref=empreinte(q);p[0].couleur[0]=2;p[0].tri[0][0][0]=42;assert.equal(empreinte(q),ref);assert.equal(empreinte(a.creer(o)),ref);
  }
  const compter=x=>x.reduce((s,p)=>s+p.tri.length,0);assert.ok(compter(a.creer({niveau:1}))<compter(a.creer({niveau:0})));
});
