import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='disque-etrier-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,0xffffffff,'frein','',20261214];
function charger(){
  const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,
    Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,document:undefined,window:undefined},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:c.BITUME.poste[nom],creer(options){c.options=options;
    try{return vm.runInContext('BITUME.poste["disque-etrier-c"].creer(options)',c,{timeout:2000});}
    finally{delete c.options;}}};
}
// Vérifie chaque arête et chaque composante fermée, même aux plis de normales.
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=p.join(',');if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sign=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sign]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation '+k);}
  const sums=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!sums.has(r))sums.set(r,{o:t[0],v:0});
    const v=sums.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,v.o));v.v+=dot(a,cross(b,c))/6;});
  for(const {v} of sums.values())assert.ok(v>1e-14,piece.nom+' volume extérieur positif');return sums.size;
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),counts=new Map(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' aire');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>1e-8,p.nom+' normale sortante');}
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
    }counts.set(p.nom.slice(('poste-'+nom+'-').length),volumes(p));
  }
  assert.equal(total,niveau===0?4488:678);assert.ok(total<=(niveau===0?4500:700));assert.ok(lisses>0);
  assert.equal(counts.get('pistes'),2);assert.equal(counts.get('aubes'),niveau===0?12:4);
  assert.equal(counts.get('etrier'),3);if(niveau===0){assert.equal(counts.get('bossages-quatre-pistons'),4);assert.equal(counts.get('tresse-inox'),2);}
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.28)<1e-9);
  assert.ok(min[0]>=-.140000001&&max[0]<.24&&min[2]>=-.041&&max[2]<=.041);
  const rotor=pieces.find(p=>p.nom.endsWith('-pistes'));let rmax=0;
  for(const t of rotor.tri)for(const v of t.slice(0,3))rmax=Math.max(rmax,Math.hypot(v[0],v[1]-.14));
  assert.ok(Math.abs(rmax-.14)<1e-8,'diamètre rotor 280 mm');
  return total;
}
// Un rayon axial au centre de chaque perçage ne doit rencontrer aucune face du disque détaillé.
function contient(t,x,y){const [a,b,c]=t;const s=(u,v)=>(v[0]-u[0])*(y-u[1])-(v[1]-u[1])*(x-u[0]);
  const v=[s(a,b),s(b,c),s(c,a)];return v.every(z=>z>1e-12)||v.every(z=>z< -1e-12);}
test('registre autonome, placement, taille et interdictions',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);
  assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.24&&poste.placement.pas>0);
  assert.deepEqual(Array.from(poste.placement.recul),[0,0]);assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budgets LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('perçages traversants, rainures creusées et espace ventilé',()=>{
  const {creer}=charger(),rotor=creer({graine:46})[0];const tau=2*Math.PI,phase=46/10007*tau;
  for(let k=0;k<12;k++){const r=.105+.007*Math.sin(k*2.399963+phase),a=(k+.5)*tau/12+.16*(r-.1388)/(.14-.075);
    const x=r*Math.cos(a),y=.14+r*Math.sin(a);assert.ok(!rotor.tri.some(t=>contient(t,x,y)),'trou '+k+' libre sur les deux flasques');}
  const pts=rotor.tri.flatMap(t=>t.slice(0,3));assert.ok(pts.some(v=>Math.abs(v[2]-.01265)<1e-9),'rainures à 1,35 mm');
  assert.ok(pts.every(v=>Math.abs(v[2])>=.006-1e-9),'vide de ventilation de 12 mm');
});
test('déterminisme, graines, saisons, vent et options invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const h=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));h.add(ref);
      a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),ref,'métal indépendant de la saison');}
    assert.equal(h.size,graines.length);
  }const d=hash(a.creer());for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),d);
  for(const niveau of [null,NaN,Infinity,'1',2,-1])assert.equal(hash(a.creer({niveau})),d);
  const p=a.creer(),q=a.creer();p[0].couleur[0]=1;p[0].tri[0][0][0]=42;assert.equal(hash(q),d);assert.equal(hash(a.creer()),d);
});
