import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='sapin-miniature-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'sapin',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({ok:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.equal(Object.keys(ctx.BITUME.poste).sort().join(','),nom+',temoin');
  const module=ctx.BITUME.poste[nom];
  return {module,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["sapin-miniature-c"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),s=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,s]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'orientation cohérente');}
  const comps=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const q=comps.get(k);const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const c of comps.values())assert.ok(c.v>0,'volume orienté vers extérieur');
  return comps.size;
}
function verifier(ps,niveau){
  assert.ok(ps.length>1&&ps.length<=14);const noms=new Set();let total=0,min=Infinity,max=-Infinity,rad=0,lisses=0,feuilles=0;
  for(const p of ps){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rad=Math.max(rad,Math.hypot(v[0],v[2]));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/aire>1e-8,'normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const n=volumes(p);if(p.mat===27)feuilles+=n;
  }
  assert.ok(noms.has('poste-'+nom+'-tronc'));assert.ok(lisses>0);
  assert.equal(total,niveau===0?888:146);assert.ok(total<=(niveau===0?900:150));
  assert.ok(Math.abs(min)<1e-9);assert.ok(Math.abs(max-1.2)<1e-9);assert.ok(rad>.30&&rad<=.48);
  assert.ok(feuilles>=(niveau===0?128:10));
}
test('registre autonome, taille et placement',()=>{
  const {module,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|XMLHttpRequest|WebSocket)\b|\bMath\s*\.\s*random|\bimport\s/);
  const p=module.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>=2*p.rayon-.01);assert.ok(p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, saisons, normales, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau);
});
test('saisons persistantes et repli automne',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=creer({niveau}),empreintes=saisons.map(saison=>hash(creer({niveau,saison}).filter(p=>p.mat===27).map(p=>p.couleur)));
    assert.equal(new Set(empreintes).size,4);assert.equal(hash(a),hash(creer({niveau,saison:'automne'})));assert.equal(hash(a),hash(creer({niveau,saison:'inconnue'})));
    const tronc=saison=>creer({niveau,saison}).find(p=>p.mat===26);for(const saison of saisons)assert.equal(hash(tronc(saison)),hash(tronc('automne')));
  }
});
test('déterminisme, graines, repli et isolation',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const variants=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),p=a.creer(o),h=hash(p);variants.add(h);
      a.creer({graine:'autre',niveau:1-niveau,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      p[0].couleur[0]=99;p[0].tri[0][0][0]=99;assert.equal(hash(a.creer(o)),h);
    }assert.equal(variants.size,graines.length);
    for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({niveau,graine})),hash(a.creer({niveau})));
  }
  assert.equal(hash(a.creer(null)),hash(a.creer({})));assert.equal(hash(a.creer({niveau:'1'})),hash(a.creer()));
});
