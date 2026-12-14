import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/branches-cassees.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/branches-cassees.js'});
const graines=[0,1,8,46,20261214,-17,0x7fffffff,0xffffffff,'foret','tempête',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=p=>p.reduce((s,q)=>s+q.tri.length,0);
function charger(){
  const interdit=nom=>()=>{throw Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),
    performance:{now:interdit('performance.now')},fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),
    WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),
    crypto:{getRandomValues:interdit('crypto')},setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin); assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['branches-cassees','temoin']);
  const poste=ctx.BITUME.poste['branches-cassees'];
  return {poste,creer(o){ctx.options=o; try{return vm.runInContext("BITUME.poste['branches-cassees'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// La fermeture s'évalue toutes matières réunies : bois vif et écorce
// se partagent les mêmes arêtes sans doubler la surface de rupture.
function volumes(pieces){
  const ts=pieces.flatMap(p=>p.tri.map(t=>({t,clair:/bois-vif|fibres/.test(p.nom)})));
  const parents=ts.map((_,i)=>i), edges=new Map(), pts=new Map();
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p); if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);}
  ts.forEach(({t},i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3], k=Math.min(u,v)+','+Math.max(u,v), e=edges.get(k)||[];
    if(e.length)parents[root(i)]=root(e[0][0]); e.push([i,u<v?1:-1]); edges.set(k,e);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const comps=new Map();
  ts.forEach(({t,clair},i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{origin:t[0],vol:0,pts:new Map(),n:0,clair:false});
    const c=comps.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.origin));c.vol+=dot(a,cross(b,d))/6;c.n++;c.clair ||= clair;
    for(const p of t.slice(0,3))c.pts.set(id(p),p);
  });
  const tailles=[];
  for(const c of comps.values()){
    assert.ok(c.vol>0,'volume orienté vers extérieur');
    if(c.clair&&c.n>=48){const ps=[...c.pts.values()];let diam=0;for(const a of ps)for(const b of ps)diam=Math.max(diam,Math.hypot(...sub(a,b)));tailles.push(diam);}
  }
  tailles.sort((a,b)=>a-b);assert.equal(tailles.length,3,'trois axes rompus distincts');
  // Le diamètre du bois principal exclut les éclats et les feuilles terminales.
  tailles.forEach((v,i)=>{const L=[.6,1.5,3][i];assert.ok(v>=L*.90&&v<=L*1.04,'longueur du bois principal '+v);});
}
function verifier(pieces,niveau,rayon){
  assert.ok(pieces.length>0&&pieces.length<=14); const noms=new Set();let minY=Infinity,maxY=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-branches-cassees-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'branches-cassees');assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');assert.ok(dot(v,face)/aire>1e-8,'normale vers la face');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);assert.ok(Math.hypot(v[0],v[2])<=rayon+1e-8,'rayon de placement');}
    }
  }
  assert.ok(lisses>0);assert.ok(Math.abs(minY)<1e-8&&maxY<.85&&maxY>.06,'branches couchées au sol');
  assert.ok(pieces.some(p=>p.nom.endsWith('bois-vif'))&&pieces.some(p=>p.mat===27));
  assert.ok(total(pieces)<=(niveau===1?400:3200),'budget');volumes(pieces);
}
test('module autonome et placement',()=>{
  const {poste,creer}=charger(),p=poste.placement;assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>=2*p.rayon&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|require|Image|importScripts)\b/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0,p.rayon);
});
for(const niveau of [0,1])test('géométrie et saisons LOD '+niveau,()=>{
  const {poste,creer}=charger();
  for(const graine of graines)for(const saison of saisons)for(const vent of [0,1])verifier(creer({graine,niveau,saison,vent}),niveau,poste.placement.rayon);
});
test('saisons, LOD et graines',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const ps=saisons.map(saison=>creer({graine:8,niveau,saison}));
    assert.equal(new Set(ps.map(p=>hash(p.filter(q=>q.mat===27).map(q=>q.couleur)))).size,4);
    assert.ok(total(ps[3])<total(ps[2]));assert.equal(hash(ps[2]),hash(creer({graine:8,niveau})));
    assert.equal(new Set(graines.map(graine=>hash(creer({graine,niveau}).map(p=>p.tri)))).size,graines.length);
  }
  assert.ok(total(creer({niveau:1}))<total(creer({niveau:0})));
});
test('déterminisme, paramètres invalides et isolation',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau,saison:'automne',vent:.5}), attendu=hash(a.creer(o));
    a.creer({graine:42,niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
    const p=a.creer(o);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),attendu);
  }
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const vent of [NaN,Infinity,-1])assert.equal(hash(a.creer({vent})),hash(a.creer()));
  assert.equal(hash(a.creer({saison:'__proto__'})),hash(a.creer()));
});
