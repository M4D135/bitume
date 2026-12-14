import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='moteur-v6-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const graines=[0,1,46,-17,0xffffffff,'v6','',NaN,Infinity,null];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.o=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',ctx,{timeout:3000});}finally{delete ctx.o;}}};
}
function verifierVolume(p){
  const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i),root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const key=JSON.stringify(v);if(!ids.has(key))ids.set(key,ids.size);return ids.get(key);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w),s=v<w?1:-1;const list=edges.get(k)||[];if(list.length)parents[root(i)]=root(list[0][0]);list.push([i,s]);edges.set(k,list);}});
  for(const [k,l] of edges){assert.equal(l.length,2,p.nom+' arête '+k);assert.equal(l[0][1]+l[1][1],0,p.nom+' orientation '+k);}
  const volumes=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of volumes.values())assert.ok(v>1e-14,p.nom+' volume extérieur '+v);
}
function verifier(pieces,niveau){
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  assert.ok(pieces.length>=12&&pieces.length<=14);
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom);for(const q of t.slice(3))assert.ok(dot(f,q)/a>1e-8,p.nom+' normale extérieure');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    verifierVolume(p);
  }
  for(const k of ['carter','couvre','culasses','admission','echappement','compresseurs','turbines','durites','faisceau','courroie'])assert.ok(noms.has('poste-'+nom+'-'+k));
  assert.ok(n<=(niveau===0?9000:1400),'budget '+n);assert.ok(lisses>0);assert.ok(Math.abs(max[0]-min[0]-.75)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.54&&max[1]<.59);assert.ok(max[2]-min[2]>.69&&max[2]-min[2]<.76);return n;
}
test('enveloppe autonome, placement et taille',()=>{const {placement,creer}=charger();assert.equal(placement.souplesse,0);assert.equal(placement.raccord,0);assert.ok(placement.rayon>=.51&&placement.pas>0);assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/Math\.random|\bDate\b|\b(?:document|window|fetch|require|Image|WebSocket)\b/);assert.equal(empreinte(creer()),empreinte(creer({})));});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);});
test('déterminisme, graines, saisons sans effet mécanique',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const distinct=new Set();for(const graine of graines.slice(0,7)){const options=Object.freeze({graine,niveau});const ref=empreinte(a.creer(options));a.creer({graine:999,niveau:1-niveau});assert.equal(empreinte(a.creer(options)),ref);assert.equal(empreinte(b.creer(options)),ref);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...options,saison,vent:1})),ref);distinct.add(ref);}assert.equal(distinct.size,7);}});
test('options invalides et créations indépendantes',()=>{const {creer}=charger();const ref=empreinte(creer());for(const o of [null,undefined,false,0,'v6',{}, {graine:NaN},{niveau:'1'}])assert.equal(empreinte(creer(o)),ref);for(const niveau of [0,1]){const o={graine:46,niveau};const a=creer(o),b=creer(o),h=empreinte(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;assert.equal(empreinte(b),h);assert.equal(empreinte(creer(o)),h);}});
