import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/famille.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/famille.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,124,-17,0xffffffff,'famille',''];
const saisons=['printemps','ete','automne','hiver'];
const mats=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const creer=options=>{contexte.opts=options;try{return vm.runInContext('BITUME.poste.famille.creer(opts)',contexte,{timeout:2000});}finally{delete contexte.opts;}};
  return {contexte,creer};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>0);const noms=new Set();let count=0,smooth=0,sol=Infinity,haut=0;
  for(const p of pieces){assert.match(p.nom,/^poste-famille-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'famille');assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);count+=p.tri.length;
    const edges=new Map(),vertices=new Map();const ids=new Map(),parent=[];const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
    const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
    for(const [i,t] of p.tri.entries()){parent.push(i);assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12,p.nom+' : aire');for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>0,p.nom+' : normale');}if(Math.hypot(...sub(na,nb))>1e-5)smooth++;
      for(const v of [a,b,c]){assert.ok(Math.hypot(v[0],v[2])<=2.5);assert.ok(v[1]>=-1e-8&&v[1]<2);sol=Math.min(sol,v[1]);haut=Math.max(haut,v[1]);}
      const vi=[id(a),id(b),id(c)];for(let j=0;j<3;j++){const a=vi[j],b=vi[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;const list=edges.get(k)||[];if(list.length)parent[root(i)]=root(list[0][0]);list.push([i,sens]);edges.set(k,list);}
    }
    for(const e of edges.values()){assert.equal(e.length,2,p.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' : orientation');}
    for(const [i,t]of p.tri.entries()){const k=root(i);if(!ids.has(k))ids.set(k,{o:t[0],v:0});const q=ids.get(k);const [a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;}
    for(const q of ids.values())assert.ok(q.v>0,p.nom+' : volume extérieur');
  }
  assert.ok(count<=(niveau===1?1500:14000));assert.ok(smooth>0);assert.ok(Math.abs(sol)<1e-8);assert.ok(haut>1.75&&haut<1.95);
  for(const k of ['ocre','sapin','brique','bleu','peau','chien','couverture','thermos'])assert.ok(noms.has('poste-famille-'+k));return count;
}
test('famille : registre, placement et source autonome',()=>{const {contexte,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['famille','temoin']);const p=contexte.BITUME.poste.famille.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>2*p.rayon&&p.souplesse===0&&p.raccord===0);assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('famille : cotes, volumes, normales et budget N'+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('famille : saisons identiques (accessoire non végétal), replis et graines',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=hash(creer({niveau}));for(const saison of saisons)assert.equal(hash(creer({niveau,saison})),a);for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine,niveau})),a);assert.equal(new Set(graines.map(graine=>hash(creer({graine,niveau})))).size,graines.length);}});
test('famille : déterminisme inter-VM, options intactes et tableaux indépendants',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const o=Object.freeze({graine:124,niveau,saison:'automne'});const x=a.creer(o),h=hash(x);a.creer({graine:1,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);const y=b.creer(o);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(y),h);assert.equal(hash(a.creer(o)),h);assert.deepEqual(o,{graine:124,niveau,saison:'automne'});}});
