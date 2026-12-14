import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='compte-tours-b';
const source=readFileSync(new URL('../src/poste/compte-tours-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/compte-tours-b.js'});
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,28,29.125]);
const graines=[0,1,402,20261214,-17,0x7fffffff,0xffffffff,'cockpit','',null,NaN,Infinity];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),
    WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),
    performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["compte-tours-b"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérifie chaque composante fermée, les arêtes orientées et les volumes signés.
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const voisins=aretes.get(k);
      if(voisins.length)parents[root(i)]=root(voisins[0].i);
      voisins.push({i,sens:a<b?1:-1});
    }
  });
  for(const [k,v] of aretes){assert.equal(v.length,2,piece.nom+' arête fermée '+k);assert.equal(v[0].sens+v[1].sens,0,piece.nom+' arête orientée '+k);}
  const comps=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);if(!comps.has(k))comps.set(k,{o:tri[0],v:0});
    const c=comps.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' volume positif');
  return comps.size;
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=7);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0,traits=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-compte-tours-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' triangle dégénéré');
      for(let j=0;j<3;j++){
        for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        assert.ok(Math.abs(Math.hypot(...t[j+3])-1)<1e-6,p.nom+' normale unitaire');
        assert.ok(dot(f,t[j+3])/aire>1e-8,p.nom+' normale extérieure');
      }
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const n=volumes(p);
    if(p.nom.endsWith('graduations-courtes')){assert.equal(n,40);traits+=n;}
    if(p.nom.endsWith('graduations-longues')){assert.equal(n,10);traits+=n;}
  }
  for(const suffixe of ['lunette-chromee','fond-noir-mat','verre-bombe','aiguille-orange','moyeu','boitier'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  assert.equal(traits,50);assert.ok(lisses>0);
  assert.ok(total<=(niveau===1?700:4500));
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[1]-.11)<1e-8);
  assert.ok(Math.abs(max[2]-min[2]-.11)<.0008);
  assert.ok(min[0]>=-.008&&max[0]<=.025);
  return total;
}
test('enregistrement autonome, placement, taille et interdictions',()=>{
  const {ctx,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const placement=ctx.BITUME.poste[nom].placement;
  assert.equal(placement.rayon,.055);assert.equal(placement.souplesse,0);assert.equal(placement.raccord,0);
  assert.ok(placement.pas>=.11);assert.equal(placement.recul.length,2);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*\.\s*random|\b(?:document|window|Date|fetch|Image|require|importScripts|XMLHttpRequest|WebSocket)\b/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, volumes, 50 index, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans effet sur une pièce mécanique, appels intercalés',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of [0,402,-17,'cockpit']){
    const o=Object.freeze({graine,niveau,saison:'automne'}),h=hash(a.creer(o));
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    a.creer({graine:55,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
  }
});
test('repli déterministe, diversité de graines, LOD et absence de partage mutable',()=>{
  const {creer}=charger(),def=hash(creer());
  for(const o of [undefined,null,false,0,'x',{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{niveau:2}])assert.equal(hash(creer(o)),def);
  for(const niveau of [0,1]){
    assert.notEqual(hash(creer({graine:1,niveau})),hash(creer({graine:2,niveau})));
    const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;
    assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);
  }
  assert.ok(verifier(creer({niveau:1}),1)<verifier(creer({niveau:0}),0));
});
