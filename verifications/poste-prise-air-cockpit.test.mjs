import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='prise-air-cockpit';
const source=readFileSync(new URL('../src/poste/prise-air-cockpit.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-8)=>Math.abs(a-b)<e;
const compter=p=>p.reduce((s,q)=>s+q.tri.length,0);
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
// Vérifie la fermeture de chaque solide et son orientation par volume signé.
function volumes(p){
  const edges=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  p.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,p.nom);assert.equal(e[0][1]+e[1][1],0,p.nom);}
  const masses=new Map();
  p.tri.forEach((t,i)=>{const k=root(i);if(!masses.has(k))masses.set(k,[t[0],0]);const m=masses.get(k);
    const [a,b,c]=t.slice(0,3).map(v=>sub(v,m[0]));m[1]+=dot(a,cross(b,c))/6;});
  for(const [,v] of masses.values())assert.ok(v>1e-12,p.nom);
  return masses.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=3);
  assert.equal(compter(pieces),niveau===0?1320:176);
  assert.ok(compter(pieces)<=(niveau===0?1400:180));
  const noms=new Set(),mats=new Set([7.125,7.375,1.125]);let yMin=Infinity,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(mats.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const v of t.slice(0,3)){
        yMin=Math.min(yMin,v[1]);assert.ok(v[1]>=-1e-9&&v[1]<=.262&&Math.abs(v[2])<=.397&&Math.abs(v[0])<=.201);
      }
      for(const n of t.slice(3)){assert.ok(proche(Math.hypot(...n),1));assert.ok(dot(f,n)/aire>1e-8);}
      if(t[3].some((x,i)=>!proche(x,t[4][i])))lisses++;
    }
    const nb=volumes(p);
    if(p.nom.endsWith('conduits'))assert.equal(nb,2);
    if(p.nom.endsWith('grilles'))assert.equal(nb,niveau===0?40:4);
    if(p.nom.endsWith('guides-son'))assert.equal(nb,niveau===0?4:2);
  }
  assert.ok(proche(yMin,0));assert.ok(lisses>0);
}
test('registre autonome, taille et placement',()=>{
  const p=charger(),r=p.placement;
  assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(r.recul.length===2&&r.recul[0]<=r.recul[1]&&r.pas>0&&r.rayon>=.397&&r.souplesse===0&&r.raccord===0);
  const code=source.replace(/\/\/[^\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|import|export)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1]){
  test('maillages fermés, normales, budgets et cotes LOD '+niveau,()=>{
    const p=charger();for(const graine of [0,46,-17,0xffffffff,'cockpit','',NaN,Infinity])verifier(p.creer({graine,niveau}),niveau);
  });
  test('deux bouches symétriques et passage libre 300 × 200 mm LOD '+niveau,()=>{
    const ps=charger().creer({niveau}),p=ps.find(q=>q.nom.endsWith('conduits'));
    const pts=p.tri.flatMap(t=>t.slice(0,3));
    const cle=v=>v.map(x=>Math.round(x*1e8)).join(',');const ensemble=new Set(pts.map(cle));
    for(const [x,y,z] of pts)assert.ok(ensemble.has(cle([x,y,-z])));
    for(const z of [-.23,.23]){
      for(const [y,d] of [[.145,.15],[.145,-.15],[.245,0],[.045,0]])
        assert.ok(pts.some(v=>proche(v[0],.20)&&proche(v[1],y)&&proche(v[2],z+d)));
      // Aucun triangle de coque ne ferme le centre de la bouche à x=.20.
      assert.ok(!p.tri.some(t=>t.slice(0,3).every(v=>proche(v[0],.20)&&Math.hypot((v[1]-.145)/.1,(v[2]-z)/.15)<.999)));
    }
  });
}
test('déterminisme, saisons invariantes, entrées invalides et patine',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    for(const graine of [0,1,46,'cockpit',-17]){
      const o=Object.freeze({niveau,graine});const attendu=hash(a.creer(o));
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),attendu);
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
    }
    assert.notEqual(hash(a.creer({niveau,graine:1})),hash(a.creer({niveau,graine:2})));
    assert.equal(hash(a.creer({niveau,graine:NaN})),hash(a.creer({niveau})));
    const x=a.creer({niveau}),y=a.creer({niveau}),h=hash(y);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;
    assert.equal(hash(y),h);assert.equal(hash(a.creer({niveau})),h);
  }
  for(const o of [null,undefined,{},false,{niveau:'1'},{niveau:NaN},{graine:Infinity}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
