import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='moteur-v6-b';
const source=readFileSync(new URL('../src/poste/moteur-v6-b.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'v6',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const contexte=vm.createContext({BITUME:{poste:{temoin:1}},Math:math,Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.poste.temoin,1);
  const module=contexte.BITUME.poste[nom];
  return {module,creer(o){contexte.options=o;return vm.runInContext('BITUME.poste["moteur-v6-b"].creer(options)',contexte,{timeout:3000});}};
}
function verifierVolumes(tri){
  const edges=new Map(),vertices=new Map(),parent=tri.map((_,i)=>i),racine=i=>{while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w),s=v<w?1:-1;let e=edges.get(k);if(!e)edges.set(k,e=[]);if(e.length)parent[racine(i)]=racine(e[0][0]);e.push([i,s]);}});
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'orientation cohérente');}
  const vol=new Map();tri.forEach((t,i)=>{const r=racine(i);if(!vol.has(r))vol.set(r,{o:t[0],v:0});const q=vol.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vol.values())assert.ok(q.v>0,'volume extérieur : '+q.v);
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisse=0;
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-moteur-v6-b-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([1.125,1.25,7,7.25,7.375,17].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' : aire');
      for(let j=0;j<3;j++){for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}assert.ok(Math.abs(Math.hypot(...t[j+3])-1)<1e-6);assert.ok(dot(f,t[j+3])>aire*1e-8,p.nom+' : normale');}if(dot(t[3],t[4])<.99999)lisse++;
    }verifierVolumes(p.tri);
  }
  for(const k of ['alu','couvre','trompettes','collecteurs','turbos','chaud','durites','faisceau','creux'])assert.ok(noms.has('poste-'+nom+'-'+k));
  assert.ok(lisse>0);assert.ok(total<=(niveau===1?1400:9000));assert.ok(Math.abs(max[0]-min[0]-.75)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.40&&max[1]<.50);assert.ok(max[2]-min[2]>.60&&max[2]-min[2]<.80);return total;
}
test('enveloppe autonome, placement et taille',()=>{const {module,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(module.placement.souplesse,0);assert.equal(module.placement.raccord,0);assert.equal(module.placement.recul.length,2);assert.ok(module.placement.rayon>=.5);assert.doesNotMatch(source,/\bMath\.random\s*\(|\bDate\s*\(/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);});
test('déterminisme, saisons neutres, indépendance des appels et graines',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const opts=Object.freeze({graine:46,niveau});const h=hash(a.creer(opts));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...opts,saison,vent:1})),h);assert.equal(hash(b.creer(opts)),h);assert.notEqual(hash(a.creer({...opts,graine:47})),h);const p=a.creer(opts);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(opts)),h);assert.ok(verifier(a.creer(opts),niveau)>0);}assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));});
