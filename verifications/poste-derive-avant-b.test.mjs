import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='derive-avant-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'nord-atlantique','dérive',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=n=>()=>{throw Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),require:interdit('require')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste[nom],creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["derive-avant-b"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const comps=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const c=comps.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' volume positif');
  return comps.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisse=0;
  const noms=new Set(),mats=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
  for(const p of pieces){
    assert.match(p.nom,/^poste-derive-avant-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' aire');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>1e-8,p.nom+' normale sortante');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisse++;
      for(const v of t.slice(0,3)){assert.ok(v[0]>=-.260001&&v[0]<=.260001);assert.ok(v[1]>=-1e-8&&v[1]<=.320001);assert.ok(Math.abs(v[2])<.012);}
    }
    const nc=volumes(p);
    if(p.nom.endsWith('laque')||p.nom.includes('fixation-'))assert.equal(nc,1);
    if(p.nom.endsWith('rondelles')||p.nom.endsWith('fonds-six-pans'))assert.equal(nc,2);
  }
  assert.ok(lisse>0);assert.ok(total<=(niveau===0?1800:300));
  const panneau=pieces.find(p=>p.nom.endsWith('laque'));assert.ok(panneau);
  const pts=panneau.tri.flatMap(t=>t.slice(0,3));
  const min=i=>Math.min(...pts.map(p=>p[i])),max=i=>Math.max(...pts.map(p=>p[i]));
  assert.ok(Math.abs(max(0)-min(0)-.52)<1e-8);assert.ok(Math.abs(min(1))<1e-8);assert.ok(Math.abs(max(1)-.32)<1e-8);
  assert.ok(Math.abs(max(2)-min(2)-.012)<.0004);
  const avant=pts.filter(p=>p[1]>.30);assert.ok(Math.max(...avant.map(p=>p[0]))<.13,'arête avant fuyante');
  assert.equal(pieces.filter(p=>p.nom.includes('fixation-')).length,2);
  if(niveau===0)assert.ok(pieces.some(p=>p.nom.endsWith('chant-egratigne')));
  return total;
}
test('module autonome, taille et placement',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\b|\b(?:document|window|fetch|require|XMLHttpRequest)\b/);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite));assert.ok(p.pas>0&&p.rayon>=.26);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('graines, LOD, déterminisme entre VM et saisons stables pour une pièce mécanique',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),v=hash(a.creer(o));hs.add(v);a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),v);assert.equal(hash(b.creer(o)),v);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),v);}
    assert.equal(hs.size,graines.length);
  }
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
test('valeurs invalides et absence de partage mutable',()=>{
  const {creer}=charger(),def=hash(creer());
  for(const o of [undefined,null,false,0,'dérive',{}])assert.equal(hash(creer(o)),def);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),def);
  for(const niveau of [undefined,null,0,-1,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),def);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
