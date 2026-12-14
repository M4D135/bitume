import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='muret-pierre-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'pierre sèche',''];
function charger() {
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function volumes(piece) {
  const points=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const vertex=p=>{const k=JSON.stringify(p);if(!points.has(k))points.set(k,points.size);return points.get(k);};
  for(const [i,t] of piece.tri.entries()) {
    const ids=t.slice(0,3).map(vertex);
    for(let k=0;k<3;k++) {
      const a=ids[k],b=ids[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const list=edges.get(key);
      if(list.length)parent[root(i)]=root(list[0][0]);
      list.push([i,a<b?1:-1]);
    }
  }
  for(const list of edges.values()) {
    assert.equal(list.length,2,'volume fermé');assert.equal(list[0][1]+list[1][1],0,'orientation cohérente');
  }
  const v=new Map();
  for(const [i,t] of piece.tri.entries()) {
    const id=root(i);if(!v.has(id))v.set(id,{origine:t[0],volume:0});
    const a=v.get(id),[p,q,r]=t.slice(0,3).map(p=>sub(p,a.origine));
    a.volume+=dot(p,cross(q,r))/6;
  }
  for(const a of v.values())assert.ok(a.volume>0,'volume orienté vers extérieur');
  return v.size;
}
function verifier(pieces,niveau) {
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let count=0,tombees=0,lisses=0,porteurs=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-muret-pierre-a-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,23);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);count+=p.tri.length;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(let i=0;i<6;i++) {
        assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6,'normale unitaire');
      }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);
      assert.ok(a>1e-12,'triangle non dégénéré');
      for(const v of t.slice(3))assert.ok(dot(v,n)/a>0,'normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const nb=volumes(p);
    if(p.nom.includes('tombee')) {
      tombees+=nb;assert.equal(nb,1);
      const pts=p.tri.flatMap(t=>t.slice(0,3));
      assert.equal(Math.min(...pts.map(v=>v[1])),0);
      assert.ok(pts.every(v=>v[1]<.16&&v[2]<-.27),'éboulis au pied, séparé du mur');
    }else if(!p.nom.endsWith('cales'))porteurs+=nb;
  }
  assert.equal(tombees,2);assert.equal(porteurs,34);assert.ok(lisses>0);
  assert.equal(min[0],-1.5);assert.equal(max[0],1.5);
  assert.equal(min[1],0);assert.equal(max[1],.9);
  assert.ok(min[2]>=-.7&&max[2]<=.32);
  assert.ok(count<=(niveau===1?500:3500));
  return count;
}
function raccord(pieces,x) {
  return [...new Set(pieces.flatMap(p=>p.tri.flatMap(t=>t.slice(0,3))).filter(p=>p[0]===x).map(p=>p.slice(1).map(v=>Math.round(v*1e8)).join(',')))].sort();
}
test('enveloppe autonome, placement et taille',()=>{
  const a=charger();assert.equal(a.placement.raccord,3);assert.equal(a.placement.pas,3);assert.equal(a.placement.souplesse,0);
  assert.ok(a.placement.rayon>=1.5);assert.ok(a.placement.recul[0]>=0&&a.placement.recul[1]>=a.placement.recul[0]);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|XMLHttpRequest|require|WebSocket)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const a=charger();for(const graine of graines)verifier(a.creer({graine,niveau}),niveau);
});
test('raccord bout à bout invariant entre graines à chaque LOD',()=>{
  const a=charger();for(const niveau of [0,1]){
    const attendu=raccord(a.creer({graine:0,niveau}),-1.5);assert.ok(attendu.length>=20);
    for(const graine of graines){const p=a.creer({graine,niveau});assert.deepEqual(raccord(p,-1.5),attendu);assert.deepEqual(raccord(p,1.5),attendu);}
  }
});
test('déterminisme, diversité, LOD et saisons de la pierre inerte',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hs=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);hs.add(h);
      a.creer({graine:12,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
      p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
    }assert.equal(hs.size,graines.length);
  }
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  assert.equal(hash(a.creer(null)),hash(a.creer()));
});
