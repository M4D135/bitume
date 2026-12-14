import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/colonne-dir.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/colonne-dir.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b)=>a.map((v,i)=>v+b[i]), mul=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+" ≠ "+b);
const graines=[0,1,46,20261214,-17,0xffffffff,'inox',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=nom=>()=>{throw Error(nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),WebSocket:interdit('WebSocket'),XMLHttpRequest:interdit('XMLHttpRequest'),performance:{now:interdit('now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['colonne-dir','temoin']);
  return {poste:c.BITUME.poste['colonne-dir'],creer(o){c.o=o;try{return vm.runInContext("BITUME.poste['colonne-dir'].creer(o)",c,{timeout:2000});}finally{delete c.o;}}};
}
function volumes(piece){
  const edges=new Map(), pts=new Map(), parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const x=a[j],y=a[(j+1)%3], k=[Math.min(x,y),Math.max(x,y)].join(',');
    const e=edges.get(k)||[];if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,x<y?1:-1]);edges.set(k,e);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête orientée');}
  const v=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],volume:0});const q=v.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.volume+=dot(a,cross(b,c))/6;});
  for(const {volume} of v.values())assert.ok(volume>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=5);
  const noms=new Set(), min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-colonne-dir-/);assert.equal(p.groupe,'colonne-dir');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([1.125,1.25,7].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])), aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom);
      for(const n of t.slice(3)){close(Math.hypot(...n),1,1e-6);assert.ok(dot(n,face)/aire>1e-8,p.nom+' : normale extérieure');}
      if(Math.hypot(...sub(t[3],t[4]))>1e-4)lisses++;
    }
    volumes(p);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?130:1000));assert.equal(total,niveau===1?128:988);
  close(min[1],0);assert.ok(max[1]>.25&&max[1]<.29);assert.ok(max[0]-min[0]>.35&&max[0]-min[0]<.39);assert.ok(max[2]-min[2]<=.11600001);
  for(const n of ['tubes-inox','fourches-forgees','croisillon','soudure-nue','fixation-cloison'])assert.ok(noms.has('poste-colonne-dir-'+n));
  // Mesure des rayons et des projections axiales de chaque tube réellement émis.
  const a=[.172,.055,0], w=[-Math.cos(37*Math.PI/180),Math.sin(37*Math.PI/180),0];
  const j=add(a,mul(w,.195)), u=[-Math.cos(25*Math.PI/180),Math.sin(25*Math.PI/180),0], debut=add(j,mul(u,.038));
  const tube=pieces.find(p=>p.nom.endsWith('tubes-inox')).tri, demi=tube.length/2;
  let longueur=0;
  for(const [tris,o,axe,l] of [[tube.slice(0,demi),a,w,.157],[tube.slice(demi),debut,u,.167]]){
    let lo=Infinity,hi=-Infinity,rad=0;
    for(const t of tris)for(const p of t.slice(0,3)){const d=sub(p,o),s=dot(d,axe),r=Math.hypot(...sub(d,mul(axe,s)));lo=Math.min(lo,s);hi=Math.max(hi,s);rad=Math.max(rad,r);assert.ok(r<=.02000001);}
    close(lo,0);close(hi,l);close(rad*2,.040);longueur+=hi-lo;
  }
  close(longueur+.076,.400);close(dot(w,u),Math.cos(12*Math.PI/180));
}
test('registre autonome, placement rigide et taille',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]<=p.recul[1]&&p.pas>0&&p.rayon>0);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.doesNotMatch(source,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\.random\b|\bDate\b/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et saisons LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines){const reference=hash(creer({graine,niveau}));for(const saison of saisons){const p=creer({graine,niveau,saison,vent:1});verifier(p,niveau);assert.equal(hash(p),reference,'métal inerte aux saisons et au vent');}}
});
test('déterminisme, graines et repli',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const signatures=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const sig=hash(a.creer(o));signatures.add(sig);a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),sig);assert.equal(hash(b.creer(o)),sig);}
    assert.ok(signatures.size>1);
    const sig=hash(a.creer({niveau}));for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),sig);
  }
  for(const o of [null,false,0,'inox',{},undefined])assert.equal(hash(a.creer(o)),hash(a.creer()));
  for(const niveau of [-1,2,'1',NaN,Infinity])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
});
test('aucun partage mutable entre créations',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),sig=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),sig);assert.equal(hash(creer({niveau})),sig);}
});
