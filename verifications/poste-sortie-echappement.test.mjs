import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='sortie-echappement';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
const seeds=[0,1,132,-17,0xffffffff,'inox',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const api=ctx.BITUME.poste[nom];
  return {api,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['"+nom+"'].creer(options)",ctx,{timeout:1000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),verts=[],ids=new Map(),edges=new Map(),faces=[],parent=[];
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k)){ids.set(k,verts.length);verts.push(p);}return ids.get(k);};
  let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-sortie-echappement-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.25,7].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-10);
      for(const n of t.slice(3)){near(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/a>1e-8);}
      if(dot(t[3],t[4])<.99999)lisses++;
      for(const v of t.slice(0,3)){assert.ok(v[1]>.10&&v[1]<.23);assert.ok(Math.hypot(v[0],v[2])<=placement.rayon);}
      const i=faces.length,v=t.slice(0,3).map(id);faces.push({v,t});parent.push(i);
      for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
        if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);}
    }
  }
  assert.ok(lisses>0);assert.equal(faces.length,niveau?288:2304);assert.ok(faces.length<=(niveau?300:2400));
  // Les matériaux se rejoignent : contrôler la fermeture de chaque conduit complet.
  for(const e of edges.values()){assert.equal(e.length,2);assert.equal(e[0][1]+e[1][1],0);}
  const comps=new Map();faces.forEach((f,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,[]);comps.get(k).push(f);});
  assert.equal(comps.size,4);
  const centres=[];
  for(const fs of comps.values()){
    const vs=new Set(fs.flatMap(f=>f.v)),origin=fs[0].t[0];
    let volume=0;for(const {t} of fs)volume+=dot(sub(t[0],origin),cross(sub(t[1],origin),sub(t[2],origin)))/6;
    assert.ok(volume>0);near(vs.size-fs.length*1.5+fs.length,0); // genre 1 : conduit percé
    const cap=fs.find(({t})=>Math.abs(t[3][1])<1e-10&&dot(t[3],t[4])>.999999999&&dot(t[3],t[5])>.999999999);
    assert.ok(cap);const axis=cap.t[3].map(x=>-x),base=dot(cap.t[0],axis);
    const rings=new Map();for(const i of vs){const v=verts[i],t=dot(v,axis)-base,k=Math.round(t*1e7);if(!rings.has(k))rings.set(k,[]);rings.get(k).push(v);}
    function rayons(t){const ring=rings.get(Math.round(t*1e7));assert.ok(ring);const c=[0,1,2].map(j=>ring.reduce((s,v)=>s+v[j],0)/ring.length);const rs=ring.map(v=>Math.hypot(...sub(v,c))).sort((a,b)=>a-b);return {c,min:rs[0],max:rs.at(-1)};}
    const inlet=rayons(0),start=rayons(.32),end=rayons(.36);near(inlet.max*2,.08);near(inlet.min*2,.0732);
    near(start.max,.04);near(Math.atan((end.max-start.max)/.04),Math.PI/12);near(end.min,end.max-.0034);
    assert.ok(axis[0]<0&&Math.abs(axis[2])>.95);assert.ok(axis[2]*inlet.c[2]>0);near(Math.abs(inlet.c[2]),.55);
    assert.ok(inlet.c[1]>.165&&inlet.c[1]<.171);centres.push(inlet.c);
  }
  for(const side of [-1,1]){const cs=centres.filter(c=>c[2]*side>0);assert.equal(cs.length,2);near(Math.abs(cs[0][0]-cs[1][0]),.118);}
}
test('module autonome, taille et placement',()=>{
  const {api,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source.replace(/\/\/[^\r\n]*/g,''),/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);
  const p=api.placement;assert.deepEqual(Array.from(p.recul),[0,0]);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(p.pas>0&&p.rayon>0);verifier(creer(),0,p);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{const {api,creer}=charger();for(const graine of seeds)verifier(creer({graine,niveau}),niveau,api.placement);});
test('déterminisme, saisons neutres, graines et repli',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of seeds){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));empreintes.add(ref);a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);}
    assert.equal(empreintes.size,seeds.length);
    for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),hash(a.creer({niveau})));
  }
  for(const o of [undefined,null,false,0,'',{}])assert.equal(hash(a.creer(o)),hash(a.creer()));
  for(const niveau of [NaN,Infinity,2,-1,'1'])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
});
test('aucun tableau mutable partagé entre créations',()=>{const {creer}=charger();const a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=0;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);});
