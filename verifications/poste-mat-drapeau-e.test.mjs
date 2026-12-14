import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='mat-drapeau-e';
const source=readFileSync(new URL('../src/poste/mat-drapeau-e.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/mat-drapeau-e.js'});
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=ps=>ps.reduce((s,p)=>s+p.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('appel interdit');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:c.BITUME.poste[nom].placement,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["mat-drapeau-e"].creer(options)',c,{timeout:1000});}finally{delete c.options;}}};
}
function ferme(p){
  const aretes=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  for(const [k,t] of p.tri.entries()){
    const ids=t.slice(0,3).map(id);
    for(let i=0;i<3;i++){const a=ids[i],b=ids[(i+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);const e=aretes.get(cle)||[];if(e.length)parents[racine(k)]=racine(e[0][0]);e.push([k,a<b?1:-1]);aretes.set(cle,e);}
  }
  for(const e of aretes.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const volumes=new Map();
  for(const [k,t] of p.tri.entries()){const r=racine(k);if(!volumes.has(r))volumes.set(r,{o:t[0],v:0});const e=volumes.get(r),[a,b,c]=t.slice(0,3).map(x=>sub(x,e.o));e.v+=dot(a,cross(b,c))/6;}
  for(const e of volumes.values())assert.ok(e.v>0,p.nom+' volume extérieur');
}
function verifier(ps,niveau){
  assert.equal(total(ps),niveau?172:1096);assert.ok(total(ps)<=(niveau?175:1100));assert.ok(ps.length<=14);
  assert.equal(new Set(ps.map(p=>p.nom)).size,ps.length);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of ps){
    assert.match(p.nom,/^poste-mat-drapeau-e-.+$/);assert.equal(p.groupe,nom);assert.ok([1.125,1.25,23,29.125].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);
    for(const t of p.tri){
      assert.equal(t.length,6);for(let i=0;i<6;i++){const a=t[i];assert.ok(a.length===3&&a.every(Number.isFinite));if(i<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],a[k]);max[k]=Math.max(max[k],a[k]);}}else assert.ok(Math.abs(Math.hypot(...a)-1)<1e-6);}
      const [a,b,c,...ns]=t,k=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...k);assert.ok(aire>1e-12,p.nom);for(const n of ns)assert.ok(dot(k,n)/aire>1e-8,p.nom+' normale sortante');
      if(ns[0].some((x,i)=>Math.abs(x-ns[1][i])>1e-5))lisses++;
    }ferme(p);
  }
  assert.ok(lisses>0);assert.ok(Math.abs(min[1])<1e-10&&Math.abs(max[1]-6)<1e-10);
  assert.ok(min[0]>=-.201&&max[0]<=1.58&&min[2]>=-.65&&max[2]<=.65);
  for(const suffixe of ['mat','socle','poulie','drisse','toile','sangle'])assert.ok(ps.some(p=>p.nom.endsWith('-'+suffixe)));
  const toile=ps.find(p=>p.nom.endsWith('-toile')),nu=niveau?5:14,nv=niveau?2:8;
  for(let j=0;j<nv;j++){let l=0;for(let i=0;i<nu;i++){const [a,b]=toile.tri[(j*nu+i)*4];l+=Math.hypot(...sub(b,a));}assert.ok(l>=(niveau?1.38:1.48)&&l<=1.50001,'longueur développée');}
  assert.ok(Math.abs(toile.tri[(nv*nu-1)*4][2][0])>1,'drapeau déployé');
  assert.ok(Math.abs(toile.tri[(nu*(nv-1))*4+1][2][1]-toile.tri[0][0][1]-.9)<1e-9,'guindant de 0,90 m');
}
test('enveloppe autonome, placement et taille du fichier',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>0&&placement.rayon>=1.5&&placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);
  verifier(creer(),0);assert.equal(h(creer()),h(creer({})));assert.doesNotMatch(source,/\b(?:document|window|Math\.random|Date|fetch|require|XMLHttpRequest)\b/);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of [0,1,46,-17,0xffffffff,20261214,'vent',''])for(const vent of [0,.5,1])verifier(creer({graine,vent,niveau}),niveau);
});
test('déterminisme, vent, saisons et options hors domaine',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:46,niveau,vent:.7}),ref=h(a.creer(o));
    assert.notEqual(ref,h(a.creer({...o,graine:47})));assert.notEqual(h(a.creer({...o,vent:0})),h(a.creer({...o,vent:1})));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(h(a.creer({...o,saison})),ref,'objet non végétal');
    assert.equal(h(b.creer(o)),ref);assert.equal(h(a.creer(o)),ref);
    for(const vent of [NaN,Infinity,-Infinity,null,{}])assert.equal(h(a.creer({graine:46,niveau,vent})),ref);
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(h(a.creer(o)),ref);
  }
  for(const o of [null,false,'mat',0])assert.equal(h(a.creer(o)),h(a.creer()));
});
