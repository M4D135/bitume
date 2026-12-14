import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='appuie-tete-c';
const source=readFileSync(new URL('../src/poste/appuie-tete-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/appuie-tete-c.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,488,20261214,-17,0xffffffff,'cuir',''];
function charger(){
  const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,document:undefined,Image:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:c.BITUME.poste[nom],creer(options){c.options=options;try{return vm.runInContext("BITUME.poste['appuie-tete-c'].creer(options)",c,{timeout:2000});}finally{delete c.options;}}};
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const vols=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!vols.has(k))vols.set(k,{o:t[0],v:0});const q=vols.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vols.values())assert.ok(q.v>0,piece.nom+' volume positif');return vols.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=5&&pieces.length<=14);
  const noms=new Set(),mats=new Set([1.125,7,7.375,28,29.125]);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-appuie-tete-c-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom);for(const q of t.slice(3))assert.ok(dot(f,q)/a>1e-8,p.nom);
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const composants=volumes(p);if(p.nom.endsWith('fixations')||p.nom.endsWith('platines'))assert.equal(composants,2);
    if(p.nom.endsWith('surpiqures'))assert.ok(composants>=6);
  }
  assert.ok(lisses>0);assert.ok(n<=(niveau===1?350:2400));assert.equal(min[1],0);
  assert.ok(max[1]>=.28&&max[1]<=.30);assert.ok(max[2]-min[2]>=.28&&max[2]-min[2]<=.31);assert.ok(max[0]-min[0]>=.115&&max[0]-min[0]<=.15);
  for(const suffixe of ['coque','cuir-matelasse','surpiqures','fixations','platines'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  if(niveau===0)assert.ok(noms.has('poste-'+nom+'-passepoil'));
  return n;
}
test('registre autonome, placement et taille',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.15);assert.ok(poste.placement.pas>=2*poste.placement.rayon);assert.equal(poste.placement.recul.length,2);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:Date|fetch|document|window|require|importScripts|XMLHttpRequest)\b/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons et vent sans effet sur une pièce rigide',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);}
  for(const niveau of [0,1])assert.notEqual(hash(a.creer({graine:0,niveau})),hash(a.creer({graine:1,niveau})));
});
test('replis NaN/infini et tableaux indépendants',()=>{
  const {creer}=charger(),def=hash(creer());for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),def);
  for(const o of [null,false,{},'x'])assert.equal(hash(creer(o)),def);for(const niveau of [-1,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),def);
  const a=creer(),b=creer();a[0].couleur[0]=1;a[0].tri[0][0][0]=42;assert.equal(hash(b),def);assert.equal(hash(creer()),def);
  assert.ok(verifier(creer({niveau:1}),1)<verifier(creer(),0));
});
