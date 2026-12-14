import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='bord-cockpit-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'cockpit',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,WebSocket:interdit,XMLHttpRequest:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.o=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
// Vérifie chaque arête orientée, chaque volume et le nombre de rivets isolés.
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  piece.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const v=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],s:0,min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});const a=v.get(k),q=t.slice(0,3).map(p=>sub(p,a.o));a.s+=dot(q[0],cross(q[1],q[2]))/6;for(const p of t.slice(0,3))for(let j=0;j<3;j++){a.min[j]=Math.min(a.min[j],p[j]);a.max[j]=Math.max(a.max[j],p[j]);}});
  for(const a of v.values())assert.ok(a.s>0,piece.nom+' : volume extérieur positif');
  return [...v.values()];
}
function verifier(ps,niveau){
  const names=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  assert.ok(ps.length>0&&ps.length<=14);
  for(const p of ps){
    assert.match(p.nom,/^poste-bord-cockpit-c-.+$/);assert.ok(!names.has(p.nom));names.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([16,1.125,7.25].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' : aire');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>0,p.nom+' : normale extérieure');}
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
      for(const v of t.slice(0,3))for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],v[j]);hi[j]=Math.max(hi[j],v[j]);}
    }
    const c=volumes(p);
    if(p.nom.endsWith('rivets-affleurants')){assert.equal(c.length,24);for(const q of c){const d=q.max.map((x,i)=>x-q.min[i]);assert.ok(Math.max(...d)>.008&&Math.max(...d)<.012,'diamètre des têtes');}}
    else assert.equal(c.length,p.nom.endsWith('bande-creme')?2:1);
  }
  assert.ok(lisses>0);assert.ok(names.has('poste-'+nom+'-coque'));assert.ok(names.has('poste-'+nom+'-bande-creme'));assert.ok(names.has('poste-'+nom+'-rivets-affleurants'));
  assert.equal(total,niveau===1?676:4388);assert.ok(total<=(niveau===1?700:4500));
  assert.ok(Math.abs(lo[1])<1e-8);const d=hi.map((x,i)=>x-lo[i]);
  assert.ok(d[0]>1.03&&d[0]<1.30,'longueur');assert.ok(d[2]>.90&&d[2]<1.05,'largeur');assert.ok(d[1]>.23&&d[1]<.36,'hauteur');
}
test('enveloppe autonome, placement et taille',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(placement.souplesse,0);assert.equal(placement.raccord,0);assert.equal(placement.recul.length,2);assert.ok(placement.pas>0&&placement.rayon>0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s/);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales, 24 rivets, budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons invariantes, graines et replis',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const empreintes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));empreintes.add(h);a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
      const p=a.creer(o);p[0].tri[0][0][0]=999;p[0].couleur[0]=999;assert.equal(hash(a.creer(o)),h);
    }
    assert.equal(empreintes.size,graines.length);
  }
  const d=hash(a.creer());for(const o of [null,false,{}, {graine:NaN},{graine:Infinity},{graine:[]},{niveau:'1'},{niveau:2}])assert.equal(hash(a.creer(o)),d);
});
