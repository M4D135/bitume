import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='sapin-miniature-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,606,20261214,-17,0x7fffffff,0xffffffff,'maquette','sapin',''];
const saisons=['printemps','ete','automne','hiver'];
const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,XMLHttpRequest:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parent=piece.tri.map((_,i)=>i);
  function racine(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function sommet(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle))aretes.set(cle,[]);
      const v=aretes.get(cle);if(v.length)parent[racine(i)]=racine(v[0].i);v.push({i,sens:a<b?1:-1});
    }
  });
  for(const v of aretes.values()){assert.equal(v.length,2,piece.nom+' : volume fermé');assert.equal(v[0].sens+v[1].sens,0,piece.nom+' : orientation cohérente');}
  const composants=new Map();
  piece.tri.forEach((tri,i)=>{
    const id=racine(i);if(!composants.has(id))composants.set(id,{o:tri[0],v:0});
    const c=composants.get(id),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const {v} of composants.values())assert.ok(v>0,piece.nom+' : extérieur');
}
function verifier(p,niveau,rayon){
  assert.ok(p.length>=3&&p.length<=14);assert.equal(new Set(p.map(x=>x.nom)).size,p.length);
  let ymin=Infinity,ymax=-Infinity,rmax=0,lisses=0;
  assert.ok(p.some(x=>x.nom.endsWith('-tronc')&&x.mat===26));assert.ok(p.some(x=>x.mat===27));
  for(const piece of p){
    assert.ok(piece.nom.startsWith('poste-'+nom+'-'));assert.equal(piece.groupe,nom);
    assert.ok([26,27].includes(piece.mat));assert.equal(piece.couleur.length,3);assert.ok(piece.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(piece.tri.length>0);
    for(const t of piece.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);rmax=Math.max(rmax,Math.hypot(v[0],v[2]));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/aire>1e-8);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
    }
    volumes(piece);
  }
  assert.ok(lisses>0);assert.ok(Math.abs(ymin)<1e-9);assert.ok(Math.abs(ymax-1.2)<1e-9);
  assert.ok(rmax>.25&&rmax<=rayon);assert.ok(compter(p)<=(niveau?150:900));
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer()),hash(creer({saison:'automne'})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, saisons et budget LOD '+niveau,()=>{
  const {poste,creer}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau,poste.placement.rayon);
  assert.equal(compter(creer({niveau})),niveau?148:900);
});
test('saisons persistantes, cones automnaux et teintes distinctes',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const p=saisons.map(saison=>creer({graine:606,niveau,saison}));
    assert.equal(new Set(p.map(v=>hash(v.map(x=>x.couleur)))).size,4);
    assert.ok(p.every(v=>v.some(x=>x.mat===27)));
    if(!niveau){assert.equal(p[0].some(x=>x.nom.endsWith('-cones')),false);assert.equal(p[2].some(x=>x.nom.endsWith('-cones')),true);}
  }
});
test('graines, vent, options invalides, déterminisme et indépendance',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau}).map(x=>x.tri)))).size,graines.length);
    for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'hiver',vent:.5}),p=a.creer(o),h=hash(p);a.creer({graine:19,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}
    assert.notEqual(hash(a.creer({niveau,vent:-1})),hash(a.creer({niveau,vent:1})));
    assert.equal(hash(a.creer({niveau,graine:NaN,saison:'invalide',vent:Infinity})),hash(a.creer({niveau})));
  }
});
