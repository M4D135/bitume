import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/aubepine.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/aubepine.js'});
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'haie','aubépine',''];
const empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=n=>()=>{throw Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste.aubepine.creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
function volumes(p,desc){
  const vertices=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const key=JSON.stringify(v);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);}});
  for(const [k,e] of edges){assert.equal(e.length,2,desc+' arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,desc+' arête orientée '+k);}
  const comps=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const q=comps.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comps.values())assert.ok(q.v>0,desc+' volume positif');
}
function verifier(pieces,niveau,saison,graine,rayon){
  const desc=[niveau,saison,graine].join('/');assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14,desc+' pièces');
  let min=Infinity,max=-Infinity,r=0,total=0,lisses=0;const noms=new Set();
  for(const p of pieces){const d=desc+' '+p.nom;assert.match(p.nom,/^poste-aubepine-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'aubepine');assert.ok([26,27,17].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),d+' NaN');if(i<3){min=Math.min(min,v[1]);max=Math.max(max,v[1]);r=Math.max(r,Math.hypot(v[0],v[2]));}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,d+' normale unitaire');}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,d+' triangle non dégénéré');for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,d+' normale extérieure');if(na.some((x,i)=>Math.abs(x-nb[i])>1e-5||Math.abs(x-nc[i])>1e-5))lisses++;}
    volumes(p,d);
  }
  assert.ok(total<=(niveau===1?450:4200),desc+' budget '+total);assert.ok(lisses>0,desc+' normales lissées');assert.ok(Math.abs(min)<1e-8,desc+' sol '+min);assert.ok(max>=2.95&&max<=3.000001,desc+' hauteur '+max);assert.ok(r<=rayon+1e-8,desc+' rayon '+r);
  const a=[...noms];assert.ok(a.some(n=>n.endsWith('bois'))&&a.some(n=>n.endsWith('epines')));
  assert.equal(a.some(n=>n.includes('feuilles')||n.endsWith('coeur')),saison!=='hiver');
  assert.equal(a.some(n=>n.includes('fleurs')),saison==='printemps');assert.equal(a.some(n=>n.includes('cenelles')),saison==='automne');return total;
}
test('aubépine : registre isolé, format et placement',()=>{
  const {c,creer}=charger();assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['aubepine','temoin']);const p=c.BITUME.poste.aubepine.placement;
  assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random|\bDate\b/);
  assert.equal(empreinte(creer()),empreinte(creer({saison:'automne'})));
});
for(const niveau of [0,1])test('aubépine : toutes saisons, volumes, normales, cotes, budget LOD'+niveau,()=>{
  const {c,creer}=charger(),rayon=c.BITUME.poste.aubepine.placement.rayon;
  for(const graine of graines)for(const saison of saisons)for(const vent of [0,-1,1])verifier(creer({graine,niveau,saison,vent}),niveau,saison,graine,rayon);
});
test('aubépine : déterminisme, graines, vent, saison et LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=[];for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.4});const h=empreinte(a.creer(o));a.creer({graine:3,niveau:1-niveau,saison:'hiver'});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);hashes.push(h);}assert.equal(new Set(hashes).size,graines.length);const h=saisons.map(saison=>empreinte(a.creer({niveau,saison})));assert.equal(new Set(h).size,4);assert.notEqual(empreinte(a.creer({niveau,vent:-1})),empreinte(a.creer({niveau,vent:1})));}
  for(const saison of saisons){const count=n=>a.creer({niveau:n,saison}).reduce((s,p)=>s+p.tri.length,0);assert.ok(count(1)<count(0));}
});
test('aubépine : défauts robustes et sorties indépendantes',()=>{
  const {creer}=charger(),h=empreinte(creer());for(const o of [undefined,null,{},false,0,'haie',{graine:NaN},{graine:Infinity},{saison:'inconnue'},{saison:'__proto__'},{vent:NaN},{niveau:'1'}])assert.equal(empreinte(creer(o)),h);
  const a=creer();a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(empreinte(creer()),h);
});
