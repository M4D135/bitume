import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='cactus-saguaro';
const source=readFileSync(new URL('../src/poste/cactus-saguaro.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/cactus-saguaro.js'});
const graines=[0,1,143,-17,0x7fffffff,0xffffffff,20261214,'Sonora','', 'désert'];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),XMLHttpRequest:interdit('XMLHttpRequest'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['cactus-saguaro'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérifie la fermeture des volumes, l'orientation des arêtes et le signe du
// volume de chaque composante (même lorsque deux organes se recouvrent).
function volumes(piece){
  const points=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!points.has(k))points.set(k,points.size);return points.get(k);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const comps=new Map();
  piece.tri.forEach((tri,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:tri[0],v:0});const c=comps.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,'volume positif');
  return comps.size;
}
function verifier(pieces,niveau,saison,placement){
  assert.equal(pieces.length,3);assert.equal(new Set(pieces.map(p=>p.nom)).size,3);
  let min=Infinity,max=-Infinity,rayon=0,n=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-cactus-saguaro-(colonnes|raquettes|fruits)$/);assert.equal(p.groupe,nom);assert.equal(p.mat,27);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    n+=p.tri.length;
    for(const tri of p.tri){
      assert.equal(tri.length,6);
      for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=tri,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const v of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');assert.ok(dot(v,face)/aire>1e-8,'normale vers sa face');}
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
      for(const v of [a,b,c]){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
    }
    const c=volumes(p);
    if(p.nom.endsWith('colonnes'))assert.equal(c,7,'tronc, trois bras et trois cierges');
    if(p.nom.endsWith('raquettes'))assert.equal(c,niveau===1?7:33,'raquettes et aréoles');
    if(p.nom.endsWith('fruits'))assert.equal(c,saison==='hiver'?(niveau===1?2:4):(niveau===1?3:8));
  }
  assert.ok(lisses>0);assert.ok(n<=(niveau===1?600:5600));
  assert.ok(Math.abs(min)<1e-7,'sol y=0 : '+min);assert.ok(Math.abs(max-6)<1e-7,'saguaro 6 m : '+max);
  assert.ok(rayon<=placement.rayon,'emprise : '+rayon);return n;
}
test('module autonome, placement complet, source sous 14 Ko',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>=2*p.rayon);assert.ok(p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|Date|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bimport\s|\bexport\s/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0,'automne',p);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budgets LOD '+niveau,()=>{
  const {poste,creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau,saison,poste.placement);
});
test('saisons : teintes et organes reproducteurs, défaut automne',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const v=saisons.map(saison=>creer({graine:143,niveau,saison}));
    assert.equal(new Set(v.map(p=>hash(p.map(q=>q.couleur)))).size,4);
    assert.equal(new Set(v.map(p=>hash(p[0].tri))).size,1,'architecture persistante');
    assert.equal(new Set(v.map(p=>hash(p[1].tri))).size,1,'raquettes persistantes');
    assert.notEqual(hash(v[0][2].tri),hash(v[2][2].tri));assert.ok(v[3][2].tri.length<v[2][2].tri.length);
    assert.equal(hash(creer({niveau})),hash(v[2]));
    for(const saison of [undefined,null,NaN,'inconnu','__proto__'])assert.equal(hash(creer({niveau,saison})),hash(v[2]));
  }
});
test('déterminisme inter-VM, diversification, LOD et absence de partage mutable',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),p=a.creer(o),h=hash(p);hashes.add(h);a.creer({graine:0,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}
    assert.equal(hashes.size,graines.length);
  }
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const niveau of [undefined,null,-1,2,'1',NaN])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
  for(const graine of graines){const n=p=>p.reduce((s,q)=>s+q.tri.length,0);assert.ok(n(a.creer({graine,niveau:1}))<n(a.creer({graine,niveau:0})));}
});
