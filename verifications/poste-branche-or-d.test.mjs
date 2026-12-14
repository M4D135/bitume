import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='branche-or-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,46,-17,0xffffffff,'érable',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const poste=ctx.BITUME.poste[nom];
  function creer(options){ctx.options=options;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,ctx,{timeout:2000});}finally{delete ctx.options;}}
  return {poste,creer};
}
function volumes(piece){
  const vertices=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' fermé');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const masses=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!masses.has(k))masses.set(k,{o:t[0],v:0});const m=masses.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,m.o));m.v+=dot(a,cross(b,c))/6;});
  for(const m of masses.values())assert.ok(m.v>0,piece.nom+' volume positif');
  return masses.size;
}
function verifier(pieces,niveau,saison){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  let total=0,feuilles=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-branche-or-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));
        if(j<3)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],t[j][k]);hi[k]=Math.max(hi[k],t[j][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-8);
      }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,p.nom+' aire');
      for(const v of t.slice(3))assert.ok(dot(v,n)/a>0,p.nom+' normale externe');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const n=volumes(p);
    if(p.nom.includes('-feuilles-')){feuilles+=n;assert.equal(p.tri.length,n*(niveau===1?24:32));}
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?500:3000),`budget ${total}`);
  assert.ok(Math.abs(hi[0]-lo[0]-2.6)<1e-8);assert.ok(Math.abs(lo[1])<1e-8);
  assert.ok(hi[1]>.10&&hi[1]<1.4);assert.ok(Math.max(Math.abs(lo[2]),Math.abs(hi[2]))<1.2);
  assert.equal(feuilles,saison==='hiver'?0:niveau===1?12:56);
  return total;
}
test('enveloppe autonome, placement et valeurs par défaut',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(poste.placement.recul[0]>=0&&poste.placement.recul[1]>=poste.placement.recul[0]);
  assert.ok(poste.placement.pas>0&&poste.placement.rayon>0&&poste.placement.souplesse>=0&&poste.placement.souplesse<=1);assert.equal(poste.placement.raccord,0);
  const h=hash(creer());for(const o of [null,{},false,{graine:NaN,niveau:'1',saison:'inconnue',vent:Infinity},{saison:'automne'}])assert.equal(hash(creer(o)),h);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes, saisons et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau,saison);
});
test('phénologie, vents et diversité',()=>{
  const {creer}=charger();const p=saisons.map(saison=>creer({graine:46,saison}));
  assert.equal(new Set(p.map(hash)).size,4);assert.ok(p[0].some(x=>x.nom.endsWith('-fleurs')));assert.ok(p[1].some(x=>x.nom.endsWith('-samares')));assert.ok(p[2].some(x=>x.nom.endsWith('-samares')));assert.ok(p[3].some(x=>x.nom.endsWith('-bourgeons')));
  assert.notEqual(hash(creer({vent:-1})),hash(creer({vent:1})));assert.equal(new Set(graines.map(graine=>hash(creer({graine})))).size,graines.length);
});
test('déterminisme inter-VM, options intactes et tableaux indépendants',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({niveau,graine,saison:'automne',vent:.4}),p=a.creer(o),q=b.creer(o),h=hash(q);a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(p),h);p[0].couleur[0]=10;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer(o)),h);
  }
});
