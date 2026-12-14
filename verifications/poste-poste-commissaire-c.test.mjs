import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='poste-commissaire-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'bois',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),WebSocket:interdit('WebSocket'),XMLHttpRequest:interdit('XHR')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,api:c.BITUME.poste[nom],creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const vertex=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(vertex);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
    if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);}});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const composantes=new Map();piece.tri.forEach((t,i)=>{const id=root(i);if(!composantes.has(id))composantes.set(id,{o:t[0],v:0});const q=composantes.get(id),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of composantes.values())assert.ok(q.v>0,piece.nom+' volume positif');
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,23,1.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' normale extérieure');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    volumes(p);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?700:4500));
  for(const [i,v] of [-1,0,-1].entries())assert.ok(Math.abs(min[i]-v)<1e-8);
  for(const [i,v] of [1,2.6,1].entries())assert.ok(Math.abs(max[i]-v)<1e-8);
  // Les quatre nez de marches doivent exister à la bonne altitude.
  for(let j=0;j<4;j++){const x=.465+j*.15,y=.60-j*.15;assert.ok(pieces.filter(p=>p.mat===26).some(p=>p.tri.some(t=>t.slice(0,3).some(v=>Math.abs(v[1]-y)<1e-8&&Math.abs(v[0]-x)<.086&&Math.abs(v[2])<.34))),'marche '+j);}
  return total;
}
test('registre isolé, fichier autonome et placement',()=>{const {c,api,creer}=charger();assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());assert.equal(typeof api.creer,'function');assert.equal(api.placement.raccord,0);assert.equal(api.placement.souplesse,0);assert.ok(api.placement.recul[0]>=0&&api.placement.recul[1]>=api.placement.recul[0]&&api.placement.pas>0&&api.placement.rayon>=Math.SQRT2);assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|require|Image|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random|\bimport\s*\(/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{const {creer}=charger();const chiffres=graines.map(graine=>verifier(creer({graine,niveau}),niveau));assert.equal(new Set(chiffres).size,1);console.log('Triangles niveau '+niveau+': '+chiffres[0]);});
test('déterminisme, saisons sans effet sur le bois mort et options atypiques',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hs=[];for(const graine of graines){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),ref);hs.push(ref);}assert.ok(new Set(hs).size>1);}
  const def=hash(a.creer());for(const o of [null,false,123,'x',{}, {graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:2}])assert.equal(hash(a.creer(o)),def);});
test('tableaux indépendants et LOD allégé',()=>{const {creer}=charger();const a=creer({graine:46}),b=creer({graine:46}),ref=hash(b);a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;assert.equal(hash(b),ref);assert.equal(hash(creer({graine:46})),ref);assert.ok(verifier(creer({niveau:1}),1)<verifier(b,0));});
