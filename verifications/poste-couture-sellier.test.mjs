import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/couture-sellier.js',import.meta.url),'utf8');
const script=new vm.Script(source), nom='couture-sellier';
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const proche=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<=e,`${a} ≠ ${b}`);
const graines=[0,1,46,20261214,-17,0xffffffff,'sellier',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,setTimeout:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return contexte.BITUME.poste[nom];
}
// Vérifie la fermeture et l'orientation de chaque volume connexe par ses arêtes.
function volumes(piece){
  const edges=new Map(), parents=Array.from(piece.tri,(_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  piece.tri.forEach((t,i)=>{
    const ids=t.slice(0,3).map(p=>JSON.stringify(p));
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=a<b?a+'|'+b:b+'|'+a,s=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,s]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête ouverte');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const comp=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0,tri:[]});const c=comp.get(k);const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;c.tri.push(t);});
  for(const c of comp.values())assert.ok(c.v>0,piece.nom+' volume inversé');
  return [...comp.values()];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=3);assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],brins=[];let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-couture-sellier-.+$/);assert.equal(p.groupe,nom);
    assert.ok([7.375,28,29.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' dégénérescence');
      for(const n of t.slice(3)){proche(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/a>0,p.nom+' normale intérieure');}
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
    const comps=volumes(p);if(p.mat===29.125)brins.push(...comps);
    if(p.nom.endsWith('piqures'))assert.equal(comps.length,20);
  }
  assert.equal(total,niveau?378:4428);assert.ok(total<=(niveau?500:4500));assert.ok(lisses>0);
  proche(min[0],-.03);proche(max[0],.03);proche(min[2],-.012);proche(max[2],.012);proche(min[1],0);assert.ok(max[1]>.0055&&max[1]<.007);
  // Bouchons des tubes : centre commun et rayon physique du brin.
  const centres=Array.from({length:10},()=>[]), n=niveau?4:6;
  assert.equal(brins.length,niveau?10:20);
  for(const b of brins){
    const cap=b.tri.slice(-2*n,-n),end=b.tri.slice(-n),a=cap[0][0],z=end[0][0];
    const i=Math.round(((a[0]+z[0])/2+.027)/.006);assert.ok(i>=0&&i<10);
    const rayon=niveau?.0005:.00029;
    for(const t of [...cap,...end]){proche(Math.hypot(...sub(t[0],t[1])),rayon);proche(Math.hypot(...sub(t[0],t[2])),rayon);}
    centres[i].push([a,z]);
  }
  for(let i=0;i<10;i++){
    const c=centres[i];assert.equal(c.length,niveau?1:2);
    const x=c.reduce((s,[a,b])=>s+(a[0]+b[0])/2,0)/c.length;proche(x,(i-4.5)*.006);
    if(!niveau)for(const j of [0,1])proche(Math.hypot(...sub(c[0][j],c[1][j]))+2*.00029,.001);
  }
}
test('registre autonome, taille et placement raccordable',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(p.placement)),{recul:[0,0],pas:.06,souplesse:0,rayon:.033,raccord:.06});
});
for(const niveau of [0,1])test('maillage fermé, normales, cotes du fil, pas et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons neutres, options invalides et tableaux indépendants',()=>{
  const p=charger(),q=charger(),def=hash(p.creer());
  for(const o of [null,undefined,0,false,{}, {graine:NaN},{graine:Infinity},{niveau:NaN},{niveau:'1'}])assert.equal(hash(p.creer(o)),def);
  for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),a=p.creer(o),h=hash(a);empreintes.add(h);
      p.creer({graine:'intercalée',niveau:1-niveau});assert.equal(hash(q.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...o,saison,vent:0.9})),h);
      a[0].couleur[0]=1;a[0].tri[0][0][0]=42;assert.equal(hash(p.creer(o)),h);
    }assert.equal(empreintes.size,graines.length);
  }
});
