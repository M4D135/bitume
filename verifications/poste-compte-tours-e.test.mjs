import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='compte-tours-e';
const source=readFileSync(new URL('../src/poste/compte-tours-e.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/compte-tours-e.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,0xffffffff,'cockpit','',NaN,Infinity,null];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function volumes(p){
  const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const s=JSON.stringify(v);if(!ids.has(s))ids.set(s,ids.size);return ids.get(s);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const v=new Map();p.tri.forEach((t,i)=>{const r=root(i);if(!v.has(r))v.set(r,{o:t[0],s:0});const q=v.get(r),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,p.nom+' volume extérieur');
  return v.size;
}
function verifier(pieces,niveau){
  const matieres=new Set([1.125,1.25,7,17,18.125]);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,traits=0,lisses=0;
  assert.equal(pieces.length,7);assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  for(const p of pieces){
    assert.match(p.nom,/^poste-compte-tours-e-/);assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    n+=p.tri.length;assert.ok(p.tri.length);
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
      if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}
      else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6,'normale unitaire');
    }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0]));assert.ok(Math.hypot(...f)>1e-12,'triangle non dégénéré');
      for(const u of t.slice(3))assert.ok(dot(f,u)>0,'normale extérieure');
      if(dot(t[3],t[4])<.99999||dot(t[3],t[5])<.99999)lisses++;
    }
    const composantes=volumes(p);if(p.nom.includes('-traits-'))traits+=composantes;
  }
  assert.equal(traits,50,'cinquante traits en relief');assert.ok(lisses>0,'normales lissées');
  assert.ok(n<=(niveau===0?2250:400),'budget E');assert.ok(n<=(niveau===0?4500:700),'budget absolu');
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.11)<1e-9);assert.ok(Math.abs(max[2]-min[2]-.11)<1e-9);
  assert.ok(min[0]>=-.010001&&max[0]<=.018001,'profondeur 28 mm');
  assert.ok(pieces.some(p=>p.nom.endsWith('-verre')),'verre séparé');
  return n;
}
test('module autonome, taille et placement',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.equal(p.placement.rayon,.055);assert.equal(p.placement.recul.length,2);assert.ok(p.placement.pas>=.11);
  assert.doesNotMatch(source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,''),/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, saisons neutres, indépendance et repli',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(p.creer(o));p.creer({graine:123,niveau:1-niveau});assert.equal(hash(p.creer(o)),h);assert.equal(hash(q.creer(o)),h);for(const saison of saisons)assert.equal(hash(p.creer({...o,saison,vent:.9})),h);}
    const a=p.creer({niveau}),b=p.creer({niveau}),h=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;assert.equal(hash(b),h);assert.equal(hash(p.creer({niveau})),h);
    assert.notEqual(hash(p.creer({niveau,graine:1})),hash(p.creer({niveau,graine:46})));
  }
  assert.equal(hash(p.creer()),hash(p.creer(null)));assert.equal(hash(p.creer()),hash(p.creer({graine:NaN,niveau:'1'})));
  assert.ok(verifier(p.creer({niveau:1}),1)<verifier(p.creer({niveau:0}),0));
});
