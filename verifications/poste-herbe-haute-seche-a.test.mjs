import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='herbe-haute-seche-a';
const source=readFileSync(new URL('../src/poste/herbe-haute-seche-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/herbe-haute-seche-a.js'});
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const graines=[0,1,277,20261214,-17,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,document:undefined,Image:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const obj=ctx.BITUME.poste[nom];
  return {ctx,obj,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["herbe-haute-seche-a"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const edges=new Map(), pts=new Map(), parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  for(const [i,t] of piece.tri.entries()){
    const ids=t.slice(0,3).map(p=>{const k=JSON.stringify(p);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);});
    for(let k=0;k<3;k++){
      const a=ids[k],b=ids[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);
      if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const composants=new Map();
  for(const [i,t] of piece.tri.entries()){
    const id=root(i);if(!composants.has(id))composants.set(id,{o:t[0],v:0});const c=composants.get(id);
    const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  }
  for(const c of composants.values())assert.ok(c.v>0,'volume orienté vers extérieur');
  return composants.size;
}
function verifier(pieces,niveau,rayon){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set();let total=0,minY=Infinity,maxY=-Infinity,maxR=0,lisses=0,epis=0,brisures=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-herbe-haute-seche-a-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,27);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'ni NaN ni infini');
        if(i<3){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);maxR=Math.max(maxR,Math.hypot(v[0],v[2]));}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');
      }
      const [a,b,c,na,nb,nc]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const v of [na,nb,nc])assert.ok(dot(v,n)/aire>1e-8,'normale extérieure');
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
    }
    const nb=volumes(p);
    if(p.nom.includes('-epis-'))epis+=nb;
    if(p.nom.endsWith('-brisures'))brisures+=nb;
  }
  assert.equal(total,niveau?280:2388);assert.ok(total<=(niveau?300:2400));
  assert.ok(Math.abs(minY)<1e-10,'ancrage au sol');assert.ok(maxY>=.85&&maxY<=.95,'hauteur voisine de 0,9 m');
  assert.ok(maxR<=rayon,'rayon de placement');assert.ok(lisses>0);
  assert.equal(epis,niveau?10:154);assert.equal(brisures,niveau?1:4);
}
test('registre autonome, taille et placement',()=>{
  const {ctx,obj,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=obj.placement;assert.equal(p.raccord,0);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>0);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, saisons, vent et budget LOD '+niveau,()=>{
  const {obj,creer}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau,obj.placement.rayon);
});
test('déterminisme, valeurs hors domaine, saisons et vent',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:'lisière',niveau,saison:'automne',vent:.4});const ref=hash(a.creer(o));
    a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);
    assert.equal(new Set(saisons.map(saison=>hash(a.creer({niveau,saison})))).size,4);
    assert.notEqual(hash(a.creer({niveau,vent:-1})),hash(a.creer({niveau,vent:1})));
    assert.equal(hash(a.creer({niveau,graine:NaN,saison:'inconnue',vent:Infinity})),hash(a.creer({niveau})));
    const x=a.creer(o),y=a.creer(o);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(y),ref);assert.equal(hash(a.creer(o)),ref);
  }
});
