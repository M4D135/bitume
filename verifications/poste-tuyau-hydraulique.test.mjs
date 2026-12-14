import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tuyau-hydraulique';
const source=readFileSync(new URL('../src/poste/tuyau-hydraulique.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tuyau-hydraulique.js'});
const graines=[0,1,255,20261214,-17,0x7fffffff,0xffffffff,'hydraulique','tresse',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dist=(a,b)=>Math.hypot(...sub(a,b));
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),performance:{now:interdit('performance.now')},fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,poste:c.BITUME.poste[nom],creer(options){c.optionsDeTest=options;try{return vm.runInContext("BITUME.poste['tuyau-hydraulique'].creer(optionsDeTest)",c,{timeout:2000});}finally{delete c.optionsDeTest;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);
      if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,a<b?1:-1]);
    }
  }
  for(const es of edges.values()){assert.equal(es.length,2,piece.nom+' : arête fermée');assert.equal(es[0][1]+es[1][1],0,piece.nom+' : orientation');}
  const vs=new Map();
  for(const [i,t] of piece.tri.entries()){
    const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const q=vs.get(k);
    const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;
  }
  for(const q of vs.values())assert.ok(q.v>0,piece.nom+' : volume extérieur');
  return vs.size;
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,3);const noms=new Set(),mats=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const [k,p] of pieces.entries()){
    assert.match(p.nom,/^poste-tuyau-hydraulique-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([29.125,1.125,17].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(dist(na,nb)>1e-5||dist(na,nc)>1e-5)lisses++;
    }
    assert.equal(volumes(p),[1,2,3][k]);
  }
  assert.equal(mats.size,3);assert.ok(lisses>0);assert.ok(total<=(niveau===0?4500:500));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]<=.020000001);assert.ok(max[0]-min[0]>.46&&max[0]-min[0]<.55);assert.ok(max[2]-min[2]<.15);
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))assert.ok(Math.hypot(v[0],v[2])<=.28);
  // Reconstitue les anneaux du flexible : rayon extérieur 6 mm et longueur
  // curviligne 500 mm (approximation polygonale plus grossière au niveau 1).
  const n=niveau===1?12:148,m=niveau===1?8:12,tri=pieces[0].tri,centres=[];
  for(let i=0;i<=n;i++){
    const anneau=Array.from({length:m},(_,j)=>i<n?tri[(i*m+j)*2][0]:tri[((n-1)*m+j)*2+1][2]);
    const c=[0,1,2].map(a=>anneau.reduce((s,v)=>s+v[a],0)/m);centres.push(c);
    const rayons=anneau.map(v=>dist(v,c));assert.ok(Math.abs(Math.max(...rayons)-.006)<1e-9);assert.ok(Math.min(...rayons)>=.00543);
  }
  let longueur=0;for(let i=1;i<centres.length;i++)longueur+=dist(centres[i],centres[i-1]);
  assert.ok(Math.abs(longueur-.5)<(niveau===1?.002:.00005),'longueur : '+longueur);
  return total;
}
test('module autonome, placement et limite de taille',()=>{
  const {c,poste,creer}=charger();assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[temoinName(),nom].sort());
  assert.equal(typeof poste.creer,'function');const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>=.28&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date|importScripts)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"{*])/);
  verifier(creer(),0);
});
function temoinName(){return 'temoin';}
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)assert.equal(verifier(creer({graine,niveau}),niveau),niveau===0?4440:424);
});
test('déterminisme, saisons neutres, repli NaN et indépendance',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);}
    const o={graine:255,niveau},h=hash(a.creer(o));for(const saison of ['printemps','ete','automne','hiver',null])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),h);
    assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
  const h=hash(a.creer());for(const o of [undefined,null,false,0,'tuyau',{}, {niveau:NaN},{niveau:'1'}])assert.equal(hash(a.creer(o)),h);
});
