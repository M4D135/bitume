import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/pneus-pile.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pneus-pile.js'});
const graines=[0,1,46,120,20261214,-17,0x7fffffff,0xffffffff,'paddock','pneus',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')}),crypto:Object.freeze({getRandomValues:interdit('crypto')}),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  const poste=ctx.BITUME.poste['pneus-pile'];
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['pneus-pile','temoin']);
  return {poste,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['pneus-pile'].creer(options)",ctx,{timeout:3000});}finally{delete ctx.options;}}};
}
// Vérification topologique par composante : même arête dans les deux sens,
// volume signé positif, y compris les tores ouverts au centre.
function volumes(piece){
  const vertices=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);
    if(es.length)parent[root(i)]=root(es[0][0]);es.push([i,sens]);
  }});
  for(const es of edges.values()){assert.equal(es.length,2,piece.nom+' arête fermée');assert.equal(es[0][1]+es[1][1],0,piece.nom+' sens');}
  const comps=new Map();piece.tri.forEach((t,i)=>{
    const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const c=comps.get(k);
    const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const {v} of comps.values())assert.ok(v>1e-12,piece.nom+' volume extérieur : '+v);
}
function verifier(pieces,niveau,placement){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let nb=0,lisses=0;
  assert.ok(pieces.length>=6&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-pneus-pile-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'pneus-pile');assert.ok([7.25,7.375,17,1.125,29.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(let i=0;i<6;i++){
        const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3){v.forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});assert.ok(Math.hypot(v[0],v[2])<=placement.rayon+1e-8);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
      }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');
      for(const v of t.slice(3))assert.ok(dot(v,n)/aire>1e-8,p.nom+' normale extérieure');
      if(t[3].some((x,j)=>Math.abs(x-t[4][j])>1e-5))lisses++;
    }
    volumes(p);
  }
  for(const nom of ['gomme','gommeUsee','bache','chauffe','plateau','peinture'])assert.ok(noms.has('poste-pneus-pile-'+nom),nom);
  assert.ok(lisses>0);assert.ok(nb<=(niveau===0?5600:600),'budget '+nb);
  assert.ok(Math.abs(min[1])<1e-8,'ancrage y=0');
  assert.ok(max[1]>.8&&max[1]<.94,'hauteur du chariot');
  assert.ok(max[0]-min[0]>2.4&&max[0]-min[0]<2.7,'longueur hors tout');
  assert.ok(max[2]-min[2]>1.2&&max[2]-min[2]<1.5,'largeur hors tout');
  return {nb,min,max};
}
test('module autonome, placement et taille du fichier',()=>{
  const {poste,creer}=charger();const p=poste.placement;
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>2*p.rayon&&p.souplesse===0&&p.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date|importScripts)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {poste,creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau,poste.placement);
});
test('graine reproductible et variable, niveau lointain cohérent, saison sans effet sur cet objet inerte',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variantes=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));variantes.add(ref);
      a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),ref);
    }
    assert.equal(variantes.size,graines.length);
  }
  const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
  assert.ok(compter(a.creer({niveau:1}))<compter(a.creer({niveau:0}))/8);
});
test('entrées hors domaine, valeurs par défaut et aucune référence mutable partagée entre créations',()=>{
  const {creer}=charger(),ref=hash(creer());
  for(const o of [null,false,0,'pneus',{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{niveau:2}])assert.equal(hash(creer(o)),ref);
  for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),h=hash(b);
    a[0].couleur[0]=100;a[0].tri[0][0][0]=100;a[0].tri[0][3][0]=100;
    assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);
  }
});
