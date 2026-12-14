import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='aileron-avant-a';
const source=readFileSync(new URL('../src/poste/aileron-avant-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/aileron-avant-a.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const proche=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<=e,`${a} != ${b}`);
const sommets=p=>p.tri.flatMap(t=>t.slice(0,3));
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  const module=contexte.BITUME.poste[nom];
  return {placement:module.placement,creer(options){
    contexte.options=options;
    try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,contexte,{timeout:2000});}
    finally{delete contexte.options;}
  }};
}
function verifier(piece){
  assert.match(piece.nom,/^poste-aileron-avant-a-/);
  assert.equal(piece.groupe,nom);
  assert.ok([16,7.125,1.125].includes(piece.mat));
  assert.equal(piece.couleur.length,3);
  assert.ok(piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  let lisses=0;
  for(const [i,t] of piece.tri.entries()){
    assert.equal(t.length,6);
    for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);
    assert.ok(aire>1e-12);
    for(const v of t.slice(3)){proche(Math.hypot(...v),1,1e-6);assert.ok(dot(v,n)/aire>1e-8);}
    if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-5))lisses++;
    const keys=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=keys[j],b=keys[(j+1)%3],k=[Math.min(a,b),Math.max(a,b)].join(',');
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const volumes=new Map();
  piece.tri.forEach((t,i)=>{const r=root(i);if(!volumes.has(r))volumes.set(r,{o:t[0],v:0});
    const c=volumes.get(r),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of volumes.values())assert.ok(c.v>0,'volume orienté vers extérieur');
  if(piece.nom.endsWith('principal')||piece.nom.endsWith('volet'))assert.ok(lisses>0);
}
function section(piece,z=0){
  const p=sommets(piece).filter(p=>Math.abs(p[2]-z)<1e-8);
  assert.ok(p.length>0);
  const xs=p.map(v=>v[0]),ys=p.map(v=>v[1]);
  let ep=0;
  for(const a of p)for(const b of p)if(Math.abs(a[0]-b[0])<1e-9)ep=Math.max(ep,Math.abs(a[1]-b[1]));
  return {av:Math.max(...xs),ar:Math.min(...xs),bas:Math.min(...ys),ep};
}
for(const niveau of [0,1])test('aileron : volumes, normales, cotes et budget LOD '+niveau,()=>{
  const p=charger().creer({niveau,graine:46});
  assert.ok(p.length<=14);assert.equal(new Set(p.map(x=>x.nom)).size,p.length);
  assert.equal(p.reduce((s,x)=>s+x.tri.length,0),niveau===0?4296:696);
  assert.ok(p.reduce((s,x)=>s+x.tri.length,0)<=(niveau===0?4500:700));
  p.forEach(verifier);
  const plan=p.find(x=>x.nom.endsWith('principal')),volet=p.find(x=>x.nom.endsWith('volet'));
  const a=section(plan),b=section(volet);
  proche(a.av-a.ar,.30);proche(b.av-b.ar,.17);proche(a.ar-b.av,.026);
  proche(a.ep,.030,.0005);proche(b.ep,.019,.0005);
  assert.ok(b.bas>a.bas);
  const verts=p.flatMap(sommets),zs=verts.map(v=>v[2]),ys=verts.map(v=>v[1]);
  proche(Math.min(...zs),-.95);proche(Math.max(...zs),.95);proche(Math.min(...ys),0);
  assert.ok(Math.max(...ys)<.11);
  for(const piece of [plan,volet])assert.ok(piece.tri.some(t=>t.slice(3).every(n=>n[1]<-.6)),'intrados présent');
});
test('aileron : placement et module autonome',()=>{
  const {placement,creer}=charger();
  assert.deepEqual(JSON.parse(JSON.stringify(placement)),{recul:[0,0],pas:1.9,souplesse:0,rayon:1,raccord:0});
  assert.equal(hash(creer()),hash(creer({})));assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|XMLHttpRequest|WebSocket)\b|\bMath\s*\.\s*random\b/);
});
test('aileron : déterministe, saisons et graines sans effet sur une pièce industrielle',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const ref=hash(a.creer({niveau}));
    for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,46,-17,'bitume',NaN,Infinity]){
      const o=Object.freeze({niveau,saison,graine,vent:1});
      assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    }
  }
});
test('aileron : créations indépendantes, repli sûr des options',()=>{
  const {creer}=charger(),a=creer(),b=creer(),ref=hash(b);
  a[0].couleur[0]=0;a[0].tri[0][0][0]=42;a[0].tri[0][3][1]=42;
  assert.equal(hash(b),ref);assert.equal(hash(creer()),ref);
  for(const o of [null,false,NaN,'1',{niveau:NaN},{niveau:'1'},{niveau:2}])assert.equal(hash(creer(o)),ref);
  assert.notEqual(hash(creer({niveau:1})),ref);
});
