import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='arbre-penche-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,-17,452,20261214,0xffffffff,'route dorée',''];
const saisons=['automne','printemps','ete','hiver'];
const budgets=[14000,3000,500];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const vertex=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tr,i)=>{
    const v=tr.slice(0,3).map(vertex);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const composants=new Map();
  piece.tri.forEach((tr,i)=>{const r=root(i);if(!composants.has(r))composants.set(r,{p:tr[0],v:0});const c=composants.get(r);const [a,b,d]=tr.slice(0,3).map(p=>sub(p,c.p));c.v+=dot(a,cross(b,d))/6;});
  for(const c of composants.values())assert.ok(c.v>0,'volume orienté vers extérieur');
}
function verifier(pieces,lod,saison,placement){
  assert.ok(pieces.length>=2&&pieces.length<=14);let total=0,lisses=0,sol=Infinity,haut=-Infinity,route=Infinity,portee=0;
  const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-arbre-penche-c-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    total+=p.tri.length;
    for(const tr of p.tri){
      assert.equal(tr.length,6);for(const v of tr){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(tr[1],tr[0]),sub(tr[2],tr[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12);
      for(const v of tr.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(f,v)/aire>1e-8);}
      if(dot(tr[3],tr[4])<.99999)lisses++;
      for(const v of tr.slice(0,3)){sol=Math.min(sol,v[1]);haut=Math.max(haut,v[1]);portee=Math.max(portee,-v[2]);assert.ok(Math.hypot(v[0],v[2])<=placement.rayon+1e-8,'rayon');if(v[2]<-placement.recul[0])route=Math.min(route,v[1]);}
    }
    volumes(p);
  }
  assert.ok(lisses>0);assert.ok(total<=budgets[lod]);assert.equal(sol,0);assert.ok(haut>=11.8&&haut<=12.2,`hauteur ${haut}`);
  assert.ok(portee>5.5);assert.ok(route>=4.8&&route<=5.6,`garde au-dessus de la route ${route}`);
  assert.ok([...noms].some(n=>n.includes('tronc')));
  assert.equal(pieces.some(p=>p.nom.includes('feuille')),saison!=='hiver');
  if(lod<2&&saison!=='hiver')assert.ok(pieces.some(p=>p.nom.endsWith(saison==='printemps'?'fleurs':'samares')));
  return total;
}
test('enveloppe autonome, taille et placement',()=>{
  const p=charger(),a=p.placement;assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
  assert.ok(a.recul[0]>0&&a.recul[1]>=a.recul[0]&&a.pas>0&&a.rayon>0&&a.souplesse>=0&&a.souplesse<=1);assert.equal(a.raccord,0);
  assert.equal(hash(p.creer()),hash(p.creer({})));assert.equal(hash(p.creer()),hash(p.creer({graine:NaN,saison:'inconnue',niveau:NaN,vent:Infinity})));
});
for(const lod of [0,1,2])test('géométrie fermée, cotes, normales et saisons LOD '+lod,()=>{
  const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau:lod,saison,vent:graine===1?1:0}),lod,saison,p.placement);
});
test('déterminisme, diversité des graines, saisons et réduction LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){
    const variants=graines.map(graine=>hash(a.creer({graine,niveau})));assert.equal(new Set(variants).size,graines.length);
    const o=Object.freeze({graine:'route dorée',niveau,saison:'automne',vent:.4}),x=a.creer(o),h=hash(x);
    a.creer({graine:12,niveau:2,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.equal(new Set(saisons.map(saison=>hash(a.creer({...o,saison})))).size,4);
    x[0].couleur[0]=1;x[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
  }
  const tot=[0,1,2].map(niveau=>a.creer({niveau}).reduce((s,p)=>s+p.tri.length,0));assert.deepEqual(tot,[13918,2994,494]);
});
