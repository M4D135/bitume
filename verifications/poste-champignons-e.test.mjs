import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='champignons-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,20261214,-17,0xffffffff,'foret','',NaN,Infinity];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const math=Object.create(Math);math.random=()=>{throw Error('random interdit');};
  const interdit=()=>{throw Error('dependance interdite');};
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function volumes(tris){
  // Les bandes de couleur du chapeau partagent leurs arêtes entre pièces.
  const edges=new Map(),parents=tris.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  tris.forEach((t,i)=>{for(let k=0;k<3;k++){
    const a=JSON.stringify(t[k]),b=JSON.stringify(t[(k+1)%3]),key=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;
    if(!edges.has(key))edges.set(key,[]);const es=edges.get(key);
    if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,sign]);
  }});
  for(const es of edges.values()){assert.equal(es.length,2,'volume ferme');assert.equal(es[0][1]+es[1][1],0,'orientation arête');}
  const cs=new Map();tris.forEach((t,i)=>{const k=root(i);if(!cs.has(k))cs.set(k,{v:0,tri:[]});const c=cs.get(k);c.tri.push(t);c.v+=dot(t[0],cross(t[1],t[2]))/6;});
  for(const c of cs.values())assert.ok(c.v>1e-12,'volume extérieur');return [...cs.values()];
}
function verifier(ps,n){
  assert.ok(ps.length>0&&ps.length<=14);const noms=new Set(),caps=[],pieds=[],feuilles=[];let total=0,lisses=0;
  for(const p of ps){assert.match(p.nom,/^poste-champignons-e-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0]));const area=Math.hypot(...f);assert.ok(area>1e-12);
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);assert.ok(dot(f,v)/area>0,'normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      for(const [x,y,z] of t.slice(0,3)){assert.ok(y>=0&&y<=.1000001);assert.ok(Math.hypot(x,z)<=.28);}
    }
    if(p.nom.includes('-pied'))pieds.push(...p.tri);else if(p.nom.includes('-feuille'))feuilles.push(...p.tri);else caps.push(...p.tri);
  }
  assert.ok(lisses>0);assert.ok(total<=(n===0?1000:150));
  const c=volumes(caps),p=volumes(pieds);assert.equal(c.length,9);assert.equal(p.length,9);
  for(const cc of c){const pts=cc.tri.flatMap(t=>t.slice(0,3));const h=Math.max(...pts.map(v=>v[1]));assert.ok(h>=.04&&h<=.1000001);}
  for(const pp of p)assert.equal(Math.min(...pp.tri.flatMap(t=>t.slice(0,3).map(v=>v[1]))),0);
  if(n===0)assert.equal(volumes(feuilles).length,10);else assert.equal(feuilles.length,0);
  return total;
}
test('enveloppe, placement et autonomie',()=>{const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.26);assert.ok(p.placement.recul[0]>=0&&p.placement.pas>0&&p.placement.souplesse>=0&&p.placement.souplesse<=1);assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\b(?:document|window|Math\.random|Date|fetch|require|import)\b/);});
for(const n of [0,1])test('géométrie, neuf individus, cotes, normales et budget LOD '+n,()=>{const p=charger();for(const graine of graines)for(const saison of saisons)assert.equal(verifier(p.creer({graine,niveau:n,saison}),n),n?144:984);});
test('déterminisme, saisons, défauts et absence de partage mutable',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'lisiere',niveau,saison:'automne'});const x=a.creer(o),attendu=hash(x);
    a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
    assert.notEqual(hash(a.creer({...o,graine:'autre'})),attendu);assert.equal(hash(a.creer({...o,saison:undefined})),attendu);
    assert.equal(new Set(saisons.map(saison=>hash(a.creer({...o,saison})))).size,4);
    x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(a.creer(o)),attendu);
  }
  for(const o of [undefined,null,{},false])assert.equal(hash(a.creer(o)),hash(a.creer()));
  for(const graine of [NaN,Infinity,null,{}])assert.equal(hash(a.creer({graine})),hash(a.creer()));
});
