import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='feuillu-miniature-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const graines=[0,1,607,20261214,-17,0x7fffffff,0xffffffff,'ferro','feuillu',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
function volumes(piece){
  const edges=new Map(), pts=new Map(), parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const key=JSON.stringify(p);if(!pts.has(key))pts.set(key,pts.size);return pts.get(key);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3], k=Math.min(u,v)+','+Math.max(u,v);
    if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,u<v?1:-1]);
  }});
  for(const es of edges.values()){assert.equal(es.length,2,piece.nom+' : arête fermée');assert.equal(es[0][1]+es[1][1],0,piece.nom+' : orientation');}
  const components=new Map();
  piece.tri.forEach((t,i)=>{const key=root(i);if(!components.has(key))components.set(key,{o:t[0],v:0});const q=components.get(key);const [a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of components.values())assert.ok(q.v>0,piece.nom+' : volume orienté');
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  assert.ok(pieces.some(p=>p.nom.endsWith('-tronc')&&p.mat===26));
  assert.ok(pieces.some(p=>p.mat===27));
  let min=Infinity,max=-Infinity,rayon=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-12,p.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>1e-8,p.nom+' : normale inversée');}
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
      for(const v of [a,b,c]){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
    }
    volumes(p);
  }
  assert.ok(lisses>0);assert.ok(Math.abs(min)<1e-8);assert.ok(Math.abs(max-1)<1e-8);assert.ok(rayon<=.43);
  assert.ok(compter(pieces)<=(niveau?150:900));
  if(saison!=='hiver')assert.equal(compter(pieces),niveau?146:896);
}
test('module autonome, taille et placement',()=>{
  const p=charger(), a=p.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.ok(a.recul[0]>=0&&a.recul[1]>=a.recul[0]);assert.ok(a.pas>0&&a.rayon>0&&a.souplesse>=0&&a.souplesse<=1);assert.equal(a.raccord,0);
  assert.equal(hash(p.creer()),hash(p.creer({})));assert.equal(hash(p.creer()),hash(p.creer({saison:'automne'})));
  for(const options of [null,false,NaN,'x',{graine:NaN},{saison:'__proto__'},{vent:NaN},{niveau:'1'}])assert.equal(hash(p.creer(options)),hash(p.creer()));
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, saisons et budget niveau '+niveau,()=>{
  const p=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(p.creer({graine,niveau,saison,vent}),niveau,saison);
});
test('saisons, LOD, vent et variété des graines',()=>{
  const p=charger();for(const niveau of [0,1]){
    const variantes=saisons.map(saison=>p.creer({graine:607,niveau,saison}));
    assert.equal(new Set(variantes.map(hash)).size,4);assert.ok(compter(variantes[3])<compter(variantes[2]));
    assert.equal(new Set(graines.map(graine=>hash(p.creer({graine,niveau})))).size,graines.length);
    assert.notEqual(hash(p.creer({niveau,vent:-1})),hash(p.creer({niveau,vent:1})));
  }
});
test('déterminisme inter-VM, options immuables et créations indépendantes',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const saison of saisons){
    const o=Object.freeze({graine:'ferro',niveau,saison,vent:.35}), x=a.creer(o), empreinte=hash(x);
    a.creer({graine:-17,niveau:1-niveau});assert.equal(hash(a.creer(o)),empreinte);assert.equal(hash(b.creer(o)),empreinte);
    x[0].couleur[0]=42;x[0].tri[0][0][0]=42;x[0].tri[0][3][0]=42;assert.equal(hash(a.creer(o)),empreinte);
  }
});
