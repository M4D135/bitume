import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/meleze.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/meleze.js'});
const saisons=['printemps','ete','automne','hiver'], budgets=[14000,3000,500];
const graines=[0,1,9,80,-17,0xffffffff,'alpin','mélèze',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const count=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),performance:{now:interdit('performance.now')},fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste.meleze;
  assert.equal(typeof poste?.creer,'function');
  return {contexte,poste,creer(o){contexte.optionsDeTest=o;try{return vm.runInContext('BITUME.poste.meleze.creer(optionsDeTest)',contexte,{timeout:3000});}finally{delete contexte.optionsDeTest;}}};
}
// Vérifier les arêtes géométriques, les composantes et leurs volumes signés.
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête orientée');}
  const comp=new Map();
  piece.tri.forEach((t,i)=>{
    const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});
    const c=comp.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comp.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
}
function verifier(p,l,s,rayon,topologie=false){
  assert.ok(Array.isArray(p)&&p.length>0&&p.length<=14);
  assert.ok(count(p)<=budgets[l],`LOD ${l}: ${count(p)}`);
  assert.ok(p.some(x=>x.nom==='poste-meleze-tronc'));
  assert.ok(p.some(x=>x.nom==='poste-meleze-cones'));
  assert.equal(p.some(x=>x.mat===27),s!=='hiver');
  const noms=new Set();let minY=Infinity,maxY=-Infinity,maxR=0,lisses=0;
  for(const x of p){
    assert.match(x.nom,/^poste-meleze-.+$/);assert.ok(!noms.has(x.nom));noms.add(x.nom);
    assert.equal(x.groupe,'meleze');assert.ok([26,27].includes(x.mat));
    assert.ok(Array.isArray(x.couleur)&&x.couleur.length===3&&x.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(Array.isArray(x.tri)&&x.tri.length>0);
    for(const t of x.tri){
      assert.equal(t.length,6);
      for(const v of t)assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite));
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,x.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,x.nom+' : normale extérieure');}
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
      for(const v of [a,b,c]){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);maxR=Math.max(maxR,Math.hypot(v[0],v[2]));}
    }
    if(topologie)volumes(x);
  }
  assert.ok(lisses>0);assert.ok(Math.abs(minY)<1e-8,`sol : ${minY}`);
  assert.ok(Math.abs(maxY-20)<1e-8,`hauteur : ${maxY}`);assert.ok(maxR<=rayon,`rayon : ${maxR}`);
}
test('registre isolé, placement, limites et absence de dépendances',()=>{
  const {contexte,poste,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['meleze','temoin']);
  const p=poste.placement;assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const l of [0,1,2])test('géométrie, normales, cotes, saisons et budget LOD '+l,()=>{
  const {poste,creer}=charger();
  for(const [i,graine] of graines.entries())for(const s of saisons){
    const p=creer({graine,niveau:l,saison:s,vent:i%2?1:-1});
    verifier(p,l,s,poste.placement.rayon,i===0||i===2);
  }
});
test('cycle saisonnier : printemps tendre, été vert, automne or, hiver nu avec cônes',()=>{
  const {creer}=charger();
  for(const niveau of [0,1,2]){
    const p=saisons.map(saison=>creer({graine:80,niveau,saison}));
    const bois=x=>x.filter(y=>y.mat===26).map(y=>[y.nom,y.tri]);
    const feuilles=x=>x.filter(y=>y.mat===27);
    for(const x of p)assert.equal(hash(bois(x)),hash(bois(p[0])),'structure et cônes persistants');
    assert.ok(feuilles(p[0]).every(x=>x.couleur[1]>x.couleur[0]));
    assert.ok(feuilles(p[1]).every(x=>x.couleur[1]>x.couleur[0]));
    assert.ok(feuilles(p[2]).every(x=>x.couleur[0]>x.couleur[1]&&x.couleur[1]>x.couleur[2]));
    assert.notEqual(hash(feuilles(p[0])),hash(feuilles(p[1])));
    assert.equal(feuilles(p[3]).length,0);
    assert.equal(hash(creer({graine:80,niveau})),hash(p[2]));
  }
});
test('déterminisme inter-VM, options invalides, vent et simplification',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1,2]){
    const o=Object.freeze({graine:'alpin',niveau,saison:'ete',vent:.7}),p=a.creer(o),h=hash(p);
    a.creer({graine:13,niveau:2,saison:'hiver'});
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);
    assert.notEqual(hash(a.creer({...o,vent:-.7})),h);
    p[0].couleur[0]=42;p[0].tri[0][0][0]=42;
    assert.equal(hash(a.creer(o)),h);
  }
  const def=hash(a.creer());
  for(const o of [null,false,1,'',{}, {graine:NaN,niveau:3,saison:'?',vent:Infinity},{graine:[],niveau:'1',vent:NaN}])assert.equal(hash(a.creer(o)),def);
  const n=[0,1,2].map(niveau=>count(a.creer({niveau})));assert.ok(n[0]>n[1]&&n[1]>n[2]);
});
