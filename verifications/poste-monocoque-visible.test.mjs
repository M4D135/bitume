import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='monocoque-visible';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,0xffffffff,20261214,'carbone',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),WebSocket:interdit('WebSocket'),XMLHttpRequest:interdit('XMLHttpRequest'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:c.BITUME.poste[nom].placement,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["monocoque-visible"].creer(o)',c,{timeout:2000});}finally{delete c.o;}}};
}
function volumes(p){
  const sommets=new Map(),aretes=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!aretes.has(k))aretes.set(k,[]);const e=aretes.get(k);
    if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of aretes.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const v=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],s:0});const q=v.get(k),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,p.nom+' volume extérieur');
  return v.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=4);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-monocoque-visible-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7.125,1.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' aire');
      for(let j=0;j<3;j++){
        const n=t[j+3];assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);
        for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
      }
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
    const nb=volumes(p);
    if(p.nom.endsWith('peaux-carbone')||p.nom.endsWith('fonds-caissons'))assert.equal(nb,2);
    if(p.nom.endsWith('nervures-omega'))assert.equal(nb,niveau===0?10:6);
    if(p.nom.endsWith('fond-cuve'))assert.equal(nb,1);
  }
  assert.ok(total<=(niveau===0?4200:500));assert.equal(total,niveau===0?4124:484);assert.ok(lisses>0);
  assert.ok(max[0]-min[0]>1.74&&max[0]-min[0]<1.81);assert.ok(max[2]-min[2]>1.48&&max[2]-min[2]<1.53);
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>.61&&max[1]<.66);
  const peau=pieces.find(p=>p.nom.endsWith('peaux-carbone'));assert.equal(peau.mat,7.125);
  // Les deux nappes de chaque flanc sont émises avant les chants, avec les
  // indices inversés. Vérification métrique de chaque sommet correspondant.
  const n=niveau===0?48:12,rad=niveau===0?3:1,m=n*rad*2,bloc=m*2+4*n;
  for(const base of [0,bloc])for(let i=0;i<m;i++)for(let j=0;j<3;j++){
    const a=peau.tri[base+i][j],b=peau.tri[base+m+i][[0,2,1][j]];
    assert.ok(Math.abs(Math.hypot(...sub(a,b))-.003)<1e-9,'stratifié 3 mm');
  }
  return total;
}
test('module autonome, taille et placement',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(placement.recul.length,2);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);
  assert.ok(placement.pas>0&&placement.rayon>=1.17);assert.equal(placement.souplesse,0);assert.equal(placement.raccord,0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b/);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, épaisseur et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons et vent sans effet sur la mécanique',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hs.add(h);
      a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
    }assert.equal(hs.size,graines.length);
  }
});
test('options invalides et absence de tableaux partagés entre créations',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const o of [null,false,0,'',{}])assert.equal(hash(creer(o)),h);
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),h);
  for(const niveau of [null,NaN,2,'1'])assert.equal(hash(creer({niveau})),h);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=10;a[0].tri[0][0][0]=10;a[0].tri[0][3][0]=10;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
