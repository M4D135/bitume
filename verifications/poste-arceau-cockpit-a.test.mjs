import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='arceau-cockpit-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(...a);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const MathLocal=Object.create(Math);Object.defineProperty(MathLocal,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(MathLocal),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
// Vérifie la fermeture de chaque composante, l'orientation des arêtes et le volume signé.
function volumes(p){
  const vertices=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  function root(i){while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(v){const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  p.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const composants=new Map();
  p.tri.forEach((t,i)=>{const k=root(i);if(!composants.has(k))composants.set(k,{o:t[0],v:0});const q=composants.get(k);q.v+=dot(sub(t[0],q.o),cross(sub(t[1],q.o),sub(t[2],q.o)))/6;});
  for(const q of composants.values())assert.ok(q.v>0,p.nom+' volume positif');
  return composants.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=4);let total=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set(),counts={};
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok([1.125,1.25].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=norm(f);assert.ok(a>1e-12,p.nom+' face non dégénérée');
      for(let j=0;j<3;j++){for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        assert.ok(Math.abs(norm(t[j+3])-1)<1e-6,p.nom+' normale unitaire');assert.ok(dot(f,t[j+3])/a>1e-8,p.nom+' normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    counts[p.nom.slice(('poste-'+nom+'-').length)]=volumes(p);
  }
  assert.ok(total<=(niveau===0?2400:350));assert.ok(lisses>0);
  assert.equal(counts.tube,1);assert.equal(counts.jambes,2);assert.equal(counts.platines,4);assert.equal(counts.boulons,8);
  if(niveau===0){assert.equal(counts.soudures,6);assert.equal(counts.rondelles,8);}
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-.42)<1e-6);
  const tube=pieces.find(p=>p.nom.endsWith('-tube')),pts=tube.tri.flatMap(t=>t.slice(0,3));
  const z=pts.map(v=>v[2]);assert.ok(Math.abs(Math.max(...z)-Math.min(...z)-.42)<1e-6);
  const x=pts.filter(v=>v[1]<.02).map(v=>v[0]);assert.ok(Math.max(...x)-Math.min(...x)>.034&&Math.max(...x)-Math.min(...x)<.041);
  assert.ok(min[0]>=-.305&&max[0]<=.075&&min[2]>=-.221&&max[2]<=.221);
  return total;
}
test('enveloppe autonome, taille et placement',()=>{
  const m=charger();assert.equal(typeof m.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);
  const p=m.placement;assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(p.recul[0]<=p.recul[1]&&p.pas>0&&p.rayon>=.3);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const m=charger();for(const graine of [0,1,-17,0xffffffff,20261214,'cockpit',NaN,Infinity,null])verifier(m.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans effet mécanique, repli et diversité de serrage',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:42,niveau});const h=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({graine:43,niveau})),h);
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
  const h=hash(a.creer());for(const o of [null,{},false,{graine:NaN},{niveau:'1'},{niveau:NaN}])assert.equal(hash(a.creer(o)),h);
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));
});
