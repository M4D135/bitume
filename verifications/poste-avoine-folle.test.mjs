import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/avoine-folle.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/avoine-folle.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,60,20261214,-17,0xffffffff,'avena fatua','folle avoine',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    performance:{now:interdit},fetch:interdit,require:interdit,Image:interdit,document:undefined,
    XMLHttpRequest:interdit,WebSocket:interdit,crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste['avoine-folle'];
  return {poste,ctx,creer(options){ctx.options=options;return vm.runInContext("BITUME.poste['avoine-folle'].creer(options)",ctx,{timeout:2000});}};
}
function volumes(piece){
  // Arêtes par coordonnées, composantes fermées, orientation et volume signé.
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const comp=new Map();
  for(const [i,t] of piece.tri.entries()){
    const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const q=comp.get(k);
    const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;
  }
  for(const q of comp.values())assert.ok(q.v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  let total=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-avoine-folle-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'avoine-folle');assert.equal(p.mat,27);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'ni NaN ni infini');
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');
      }
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of t.slice(3))assert.ok(dot(face,n)/aire>1e-8,'normale du côté de la face');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.equal(total,niveau===0?2600:256);assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>=1.08&&max[1]<=1.11,'sol et hauteur 1,1 m');
  assert.ok(min[0]>=-1.025&&max[0]<=1.025&&max[0]-min[0]>=1.65,'bande de 2 m');
  assert.ok(min[2]>=-.55&&max[2]<=.55,'largeur transversale');
  assert.ok(noms.has('poste-avoine-folle-glume-or')&&noms.has('poste-avoine-folle-glume-ombre'));
}
test('registre autonome, placement et taille',()=>{
  const {poste,ctx,creer}=charger();
  assert.equal(typeof poste.creer,'function');assert.equal(Object.keys(ctx.BITUME.poste).length,2);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>=2&&p.rayon>=1&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\s*\(|\b(?:fetch|require|document|window|XMLHttpRequest|WebSocket)\b/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, saisons, vent et budget niveau '+niveau,()=>{
  const {creer}=charger();
  for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau);
});
test('saisons : palette et géométrie distinctes, automne par défaut',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]){
    const variantes=saisons.map(saison=>creer({graine:60,niveau,saison}));
    assert.equal(new Set(variantes.map(p=>hash(p.map(q=>q.couleur)))).size,4);
    assert.equal(new Set(variantes.map(p=>hash(p.map(q=>q.tri)))).size,4);
    assert.equal(hash(creer({graine:60,niveau})),hash(variantes[2]));
    assert.equal(hash(creer({graine:60,niveau,saison:'inconnue'})),hash(variantes[2]));
  }
});
test('déterminisme, diversité des graines et appels isolés',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const empreintes=new Set();
    for(const graine of graines){
      const o=Object.freeze({niveau,graine,saison:'ete',vent:.4});const p=a.creer(o),h=hash(p);
      a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);empreintes.add(h);
    }
    assert.equal(empreintes.size,graines.length);
  }
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const vent of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({vent})),hash(a.creer()));
  for(const niveau of [null,NaN,2,'1'])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
});
