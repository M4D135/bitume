import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='hetre-futaie-a';
const source=readFileSync(new URL('../src/poste/hetre-futaie-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/hetre-futaie-a.js'});
const graines=[0,1,46,20261214,-17,0xffffffff,'futaie',''];
const saisons=['printemps','ete','automne','hiver'];
const budget=[14000,3000,500];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const nombre=p=>p.reduce((s,m)=>s+m.tri.length,0);
const feuilles=p=>p.filter(m=>m.mat===27);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:c.BITUME.poste[nom].placement,creer(o){c.o=o;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(o)`,c,{timeout:3000});}finally{delete c.o;}}};
}
// Vérifie la fermeture, le sens opposé de chaque arête et le volume signé
// de chaque composante, indépendamment des plis de normales.
function verifierVolumes(p){
  const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const vol=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!vol.has(k))vol.set(k,[t[0],0]);const a=vol.get(k);const [x,y,z]=t.slice(0,3).map(v=>sub(v,a[0]));a[1]+=dot(x,cross(y,z))/6;});
  for(const a of vol.values())assert.ok(a[1]>0,p.nom+' volume positif');
}
function verifier(p,n){
  assert.ok(p.length>0&&p.length<=14);assert.ok(nombre(p)<=budget[n]);
  const names=new Set();let min=Infinity,max=-Infinity,r=0,nu=Infinity,lisses=0;
  for(const m of p){assert.match(m.nom,/^poste-hetre-futaie-a-/);assert.equal(m.groupe,nom);assert.ok(!names.has(m.nom));names.add(m.nom);
    assert.ok([26,27].includes(m.mat));assert.equal(m.couleur.length,3);assert.ok(m.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(m.tri.length>0);
    for(const t of m.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(f,v)/a>0);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
      for(const v of t.slice(0,3)){min=Math.min(min,v[1]);max=Math.max(max,v[1]);r=Math.max(r,Math.hypot(v[0],v[2]));if(m.mat===27||m.nom.endsWith('charpente')||m.nom.endsWith('rameaux'))nu=Math.min(nu,v[1]);}
    }verifierVolumes(m);
  }
  assert.ok(names.has('poste-hetre-futaie-a-tronc'));assert.ok(feuilles(p).length>0);assert.ok(lisses>0);
  assert.ok(Math.abs(min)<1e-8,'sol exact '+min);assert.ok(Math.abs(max-20)<1e-7,'hauteur '+max);
  assert.ok(r<5.5,'rayon '+r);assert.ok(nu>=9-1e-7,'fût nu '+nu);
}
test('enveloppe autonome, taille et placement',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  const {placement:p,creer}=charger();assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon===5.5&&p.raccord===0);
  assert.equal(hash(creer()),hash(creer({graine:46,niveau:0,saison:'automne',vent:0})));
});
for(const n of [0,1,2])test('géométrie, cotes, normales, volumes, budgets LOD '+n,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau:n}),n);
  for(const saison of saisons)verifier(creer({graine:46,niveau:n,saison,vent:.8}),n);
});
test('saisons : palettes et marcescence hivernale, ossature inchangée',()=>{
  const {creer}=charger();for(const niveau of [0,1,2]){
    const p=saisons.map(saison=>creer({graine:46,niveau,saison}));
    assert.equal(new Set(p.map(m=>hash(feuilles(m)))).size,4);
    assert.ok(nombre(feuilles(p[3]))<nombre(feuilles(p[2]))*.2);
    assert.equal(new Set(p.map(m=>hash(m.filter(x=>x.mat!==27)))).size,1);
  }
});
test('déterminisme, vent, niveaux distincts et tableaux indépendants',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){
    const o=Object.freeze({graine:'futaie',niveau,saison:'automne',vent:.4}),p=a.creer(o),h=hash(p);
    assert.notEqual(hash(a.creer({...o,graine:2})),h);assert.notEqual(hash(a.creer({...o,vent:-.4})),h);
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    p[0].tri[0][0][0]=123;p[0].couleur[0]=123;assert.equal(hash(a.creer(o)),h);
  }
  const ns=[0,1,2].map(niveau=>nombre(a.creer({niveau})));assert.ok(ns[0]>ns[1]&&ns[1]>ns[2]);
  for(const o of [null,false,{}, {graine:NaN,niveau:NaN,saison:'inconnue',vent:Infinity}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
