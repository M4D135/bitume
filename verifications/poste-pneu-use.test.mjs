import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/pneu-use.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pneu-use.js'});
const graines=[0,1,181,20261214,-17,0x7fffffff,0xffffffff,'slick','gomme brûlée',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const count=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,require:interdit,Image:interdit,document:undefined,window:undefined,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const module=ctx.BITUME.poste['pneu-use'];
  return {ctx,module,creer:o=>module.creer(o)};
}
function ferme(piece){
  const sommets=new Map(),edges=new Map();let volume=0;
  function id(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  for(const [a,b,c] of piece.tri){
    const ids=[a,b,c].map(id);volume+=dot(a,cross(b,c))/6;
    for(let i=0;i<3;i++){const u=ids[i],v=ids[(i+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
      if(!edges.has(k))edges.set(k,[]);edges.get(k).push(u<v?1:-1);}
  }
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0]+e[1],0,piece.nom+' : arête orientée');}
  assert.ok(volume>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=3&&pieces.length<=14);assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-pneu-use-.+$/);assert.equal(p.groupe,'pneu-use');assert.equal(p.mat,7.25);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let i=0;i<6;i++){
        assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6,'normale unitaire');
      }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
    }
    ferme(p);
  }
  assert.ok(lisses>0);assert.ok(count(pieces)<=(niveau?250:2000));
  assert.ok(Math.abs(min[1])<1e-9,'contact y=0');assert.ok(max[1]>=.65-1e-9&&max[1]<.6503);
  assert.ok(max[0]-min[0]>=.65-1e-9&&max[0]-min[0]<.651);
  assert.ok(max[2]-min[2]>.279&&max[2]-min[2]<.300,'flanc dilaté');
  const corps=pieces.find(p=>p.nom.endsWith('carcasse'));
  const inner=Math.min(...corps.tri.flatMap(t=>t.slice(0,3).map(v=>Math.hypot(v[0],v[1]-.325))));
  assert.ok(inner>=.189&&inner<.195,'passage de jante ouvert');
  assert.ok(pieces.some(p=>p.nom.endsWith('gomme-brunie'))&&pieces.some(p=>p.nom.endsWith('gomme-cuite')));
  if(niveau===0){
    const bande=pieces.find(p=>p.nom.endsWith('bande-lissee-2mm'));assert.ok(bande);
    const sommet=p=>Math.max(...p.tri.flatMap(t=>t.slice(0,3).filter(v=>Math.abs(v[2])<1e-9).map(v=>v[1])));
    assert.ok(Math.abs(sommet(bande)-sommet(corps)-.002)<1e-9,'2 mm au centre de la coiffe');
  }
}
test('pneu usé : registre, placement et source autonome',()=>{
  const {ctx,module}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['pneu-use','temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=module.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=.325);
  assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\b(?:import|export)\s/);
});
for(const niveau of [0,1])test('pneu usé : budget, volumes, cotes, normales LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('pneu usé : déterminisme, saisons inertes, graines et repli',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const h=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau}),ref=hash(a.creer(o));h.add(ref);a.creer({graine:999,niveau:1-niveau});
      assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);
    }assert.equal(h.size,graines.length);
  }
  const ref=hash(a.creer());for(const o of [null,false,{},'pneu',{graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:2}])assert.equal(hash(a.creer(o)),ref);
  assert.ok(count(a.creer({niveau:1}))<count(a.creer({niveau:0})));
});
test('pneu usé : créations indépendantes',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),ref=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;
    assert.equal(hash(b),ref);assert.equal(hash(creer({niveau})),ref);
  }
});
