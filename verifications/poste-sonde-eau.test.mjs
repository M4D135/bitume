import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/sonde-eau.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/sonde-eau.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
const graines=[0,1,46,20261214,-17,0xffffffff,'eau',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['sonde-eau','temoin']);
  const poste=c.BITUME.poste['sonde-eau'];
  return {poste,creer(o){c.o=o;try{return vm.runInContext("BITUME.poste['sonde-eau'].creer(o)",c,{timeout:2000});}finally{delete c.o;}}};
}
function volumes(p){
  const edges=new Map(),parents=p.tri.map((_,i)=>i),ids=new Map();
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const v=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const comps=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const q=comps.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comps.values())assert.ok(q.v>0,p.nom+' volume extérieur '+q.v);
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){assert.match(p.nom,/^poste-sonde-eau-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'sonde-eau');assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));if(j>=3)assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-8);else for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-13,p.nom+' triangle dégénéré');for(const v of t.slice(3))assert.ok(dot(v,n)/a>0,p.nom+' normale extérieure');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
    }volumes(p);
  }
  assert.ok(total<=(niveau===1?500:4500));assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-10);assert.ok(Math.abs(max[1]-.05)<1e-10);assert.ok(Math.abs(max[2]-min[2]-.05)<1e-10);
  assert.ok(min[0]>=-.0065&&max[0]<=.0101);assert.ok(max[0]-min[0]<.017);
  for(const n of ['boitier','cerclage','fond','froid','chaud','graduations','aiguille','pivot','verre-plan'])assert.ok(noms.has('poste-sonde-eau-'+n));
  const verre=pieces.find(p=>p.nom.endsWith('verre-plan'));for(const t of verre.tri)for(const v of t.slice(0,3))assert.ok(v[0]>=-.00535000001&&v[0]<=-.00519999999,'verre plan');
  assert.equal(pieces.find(p=>p.nom.endsWith('graduations')).tri.length,(niveau===1?10:19)*12);
  return total;
}
test('module autonome, placement et taille',()=>{const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(poste.placement.rayon,.025);assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.pas>=.05);assert.equal(hash(creer()),hash(creer({})));assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:fetch|document|window|require|importScripts)\b/);});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons inertes, entrées hors domaine et indépendance',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){
  const o=Object.freeze({graine:46,niveau}),h=hash(a.creer(o));a.creer({graine:7,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
  for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
  const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);assert.notEqual(hash(a.creer({graine:1,niveau})),h);
  }for(const graine of [NaN,Infinity,-Infinity,null,{},undefined])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));});
test('échelle 40 à 130, aiguille et bornage de température',()=>{const {creer}=charger();const aiguille=t=>creer({graine:46,temperature:t}).find(p=>p.nom.endsWith('aiguille'));assert.equal(hash(aiguille(-100)),hash(aiguille(40)));assert.equal(hash(aiguille(500)),hash(aiguille(130)));assert.notEqual(hash(aiguille(40)),hash(aiguille(130)));for(const t of [40,60,85,110,130]){const p=aiguille(t),v=p.tri.flatMap(tr=>tr.slice(0,3)).reduce((a,b)=>Math.hypot(b[1]-.025,b[2])>Math.hypot(a[1]-.025,a[2])?b:a);const angle=(-125+(t-40)*250/90)*Math.PI/180;assert.ok(Math.abs(Math.atan2(v[2],v[1]-.025)-angle)<1e-9);}});
