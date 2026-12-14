import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='rocher-mousse-b', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,377,20261214,-17,0x7fffffff,0xffffffff,'lisière','',...Array.from({length:48},(_,i)=>Math.imul(i+1,0x9e3779b1))];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');}, math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,document:undefined,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(tris){
  const ids=new Map(),edges=new Map(),parents=tris.map((_,i)=>i);
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  tris.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'orientation cohérente');}
  const vol=new Map();tris.forEach((t,i)=>{const k=root(i);if(!vol.has(k))vol.set(k,{o:t[0],v:0});const q=vol.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vol.values())assert.ok(q.v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),mats=new Set(),coeur=[],mousse=[];
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-rocher-mousse-b-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([23,27].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    n+=p.tri.length;
    (p.nom.includes('-brins-')?mousse:coeur).push(...p.tri);
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-14,'triangle dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');assert.ok(dot(f,v)/aire>1e-8,'normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
  }
  assert.ok(n<=(niveau===1?400:2600),'budget '+n);assert.ok(mats.has(23)&&mats.has(27));assert.ok(lisses>0);
  assert.ok(Math.abs(max[0]-min[0]-1.4)<.08,'longueur 1,4 m');assert.ok(max[2]-min[2]>.65&&max[2]-min[2]<1.45,'largeur');
  assert.ok(Math.abs(min[1]+.46)<1e-8&&max[1]>=.58&&max[1]<.65,'enfouissement et hauteur');
  volumes(coeur);volumes(mousse);return n;
}
test('enveloppe, placement et options par défaut',()=>{
  const {poste,creer}=charger();const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>2*p.rayon&&p.rayon>=.7);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const h=hash(creer());
  for(const o of [null,{},undefined,0,{graine:NaN},{niveau:2},{saison:'inconnue'},{saison:'automne'}])assert.equal(hash(creer(o)),h);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Math\.random|Date|document|window|fetch|require|import|export)\b/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();let lo=Infinity,hi=0;
  for(const graine of graines){const n=verifier(creer({graine,niveau}),niveau);lo=Math.min(lo,n);hi=Math.max(hi,n);}
  console.log('LOD '+niveau+' : '+lo+'–'+hi+' triangles');
});
test('quatre saisons, mousse persistante, pierre stable',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const ps=saisons.map(saison=>creer({graine:377,niveau,saison}));
    for(const p of ps)verifier(p,niveau);
    assert.equal(new Set(ps.map(hash)).size,4);
    assert.equal(new Set(ps.map(p=>hash(p.filter(q=>q.mat===23)))).size,1);
    assert.equal(new Set(ps.map(p=>hash(p.map(q=>q.tri)))).size,1);
  }
});
test('déterminisme inter-VM, diversification, absence de mutation',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines.slice(0,9)){
      const o=Object.freeze({graine,niveau,saison:'ete'}),p=a.creer(o),h=hash(p);hashes.add(h);
      a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      p[0].couleur[0]=99;p[0].tri[0][0][0]=99;assert.equal(hash(a.creer(o)),h);
    }assert.equal(hashes.size,9);
  }
});
