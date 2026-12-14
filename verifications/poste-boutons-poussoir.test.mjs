import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='boutons-poussoir';
const source=readFileSync(new URL('../src/poste/boutons-poussoir.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/boutons-poussoir.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    performance:{now:interdit},fetch:interdit,Image:interdit,document:undefined,require:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:c.BITUME.poste[nom],creer(options){
    c.options=options;
    try{return vm.runInContext('BITUME.poste["boutons-poussoir"].creer(options)',c,{timeout:2000});}
    finally{delete c.options;}
  }};
}
// Vérifie chaque composante fermée par incidence des arêtes et volume signé.
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const cle=JSON.stringify(p);if(!sommets.has(cle))sommets.set(cle,sommets.size);return sommets.get(cle);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],cle=`${Math.min(a,b)},${Math.max(a,b)}`;
      if(!aretes.has(cle))aretes.set(cle,[]);
      const l=aretes.get(cle);if(l.length)parents[racine(i)]=racine(l[0][0]);
      l.push([i,a<b?1:-1]);
    }
  });
  for(const l of aretes.values()){
    assert.equal(l.length,2,piece.nom+' : arête fermée');
    assert.equal(l[0][1]+l[1][1],0,piece.nom+' : arête orientée');
  }
  const v=new Map();
  piece.tri.forEach((tri,i)=>{
    const r=racine(i);if(!v.has(r))v.set(r,{origine:tri[0],s:0});
    const o=v.get(r),[a,b,c]=tri.slice(0,3).map(p=>sub(p,o.origine));
    o.s+=dot(a,cross(b,c))/6;
  });
  for(const o of v.values())assert.ok(o.s>0,piece.nom+' : volume extérieur');
  return v.size;
}
const piece=(p,s)=>p.find(x=>x.nom===`poste-${nom}-${s}`);
const pts=p=>p.tri.flatMap(t=>t.slice(0,3));
const centres=Array.from({length:6},(_,i)=>(i-2.5)*.024);
function cotes(p,niveau,pression){
  const tetes=piece(p,'tetes');
  assert.equal(tetes.mat,1.125);assert.ok(tetes.couleur.every(x=>x<.05));
  const points=pts(tetes);
  for(let i=0;i<6;i++){
    const z=centres[i],a=points.filter(v=>Math.abs(v[2]-z)<.012);
    assert.ok(a.length>0);
    proche(Math.max(...a.map(v=>Math.hypot(v[1]-.0105,v[2]-z))),.009);
    proche(Math.max(...a.map(v=>v[0])),.006-pression[i]);
    proche(Math.min(...a.map(v=>v[0])),.001-pression[i]);
  }
  const tous=p.flatMap(pts);
  proche(Math.min(...tous.map(v=>v[1])),0);
  assert.ok(tous.every(v=>v[1]>=-1e-10&&v[1]<=.021+1e-10&&Math.abs(v[2])<=.0705+1e-10));
  proche(Math.min(...tous.map(v=>v[0])),-.018);
  const r=piece(p,'ressort');assert.equal(r.mat,1.25);assert.ok(r.tri.length>0);
  assert.ok(pts(r).every(v=>Math.abs(v[2]-centres[5])<.006));
  assert.equal(volumes(tetes),6);assert.equal(volumes(r),1);
  if(niveau===0)assert.equal(tetes.tri.length,2280);
}
function verifier(p,niveau){
  assert.ok(Array.isArray(p)&&p.length===5&&p.length<=14);
  let triangles=0,lisses=0;const noms=new Set();
  for(const x of p){
    assert.match(x.nom,/^poste-boutons-poussoir-.+$/);assert.ok(!noms.has(x.nom));noms.add(x.nom);
    assert.equal(x.groupe,nom);assert.ok(matieres.has(x.mat));
    assert.equal(x.couleur.length,3);assert.ok(x.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(x.tri.length>0);triangles+=x.tri.length;
    for(const t of x.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const q=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...q);assert.ok(a>1e-12);
      for(const n of t.slice(3)){proche(Math.hypot(...n),1,1e-6);assert.ok(dot(q,n)/a>1e-8);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(x);
  }
  assert.ok(lisses>0);assert.equal(triangles,niveau===0?4488:498);
  assert.ok(triangles<=(niveau===0?4500:500));
}
test('registre autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]<=p.recul[1]);
  assert.ok(p.pas>0&&p.rayon>=.073&&p.souplesse===0&&p.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|XMLHttpRequest|WebSocket)\b|\bMath\s*\.\s*random/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1]){
  test(`LOD ${niveau} : cotes, normales, volumes, budgets et graines`,()=>{
    const {creer}=charger();
    for(const graine of [0,1,248,-17,0xffffffff,'atelier','',NaN,Infinity]){
      const p=creer({graine,niveau});verifier(p,niveau);cotes(p,niveau,[0,0,0,0,0,.003]);
    }
  });
  test(`LOD ${niveau} : course exacte et compression`,()=>{
    const {creer}=charger();
    for(const e of [0,.0015,.003,-1,1,[0,.001,.002,.003,.0015,0]]){
      const p=creer({niveau,enfoncement:e});verifier(p,niveau);
      const a=Array.isArray(e)?e:Array(6).fill(Math.min(.003,Math.max(0,e)));
      cotes(p,niveau,a);
    }
    const xMax=p=>Math.max(...pts(piece(p,'ressort')).map(v=>v[0]));
    const repos=creer({niveau,enfoncement:0}),presse=creer({niveau,enfoncement:.003});
    proche(xMax(repos)-xMax(presse),.003,2e-5);
  });
  test(`LOD ${niveau} : saisons inertes, déterminisme et indépendance`,()=>{
    const a=charger(),b=charger(),o=Object.freeze({niveau,graine:'atelier',enfoncement:.002});
    const h=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:10})),h);
    a.creer({graine:3,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
    const def=hash(a.creer({niveau}));
    for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({niveau,graine})),def);
    assert.equal(hash(a.creer({niveau,enfoncement:NaN})),def);
    if(niveau===0)assert.notEqual(hash(a.creer({niveau,graine:1})),hash(a.creer({niveau,graine:2})));
  });
}
