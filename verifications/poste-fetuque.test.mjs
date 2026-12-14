import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/fetuque.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/fetuque.js'});
const graines=[0,1,59,20261214,-17,0x7fffffff,0xffffffff,'fétuque','brome',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste.fetuque.creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const points=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!points.has(k))points.set(k,points.size);return points.get(k);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arêtes orientées');}
  const v=new Map();
  piece.tri.forEach((tri,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:tri[0],s:0});const q=v.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let count=0,lisse=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-fetuque-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'fetuque');assert.equal(p.mat,27);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);count+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6,'normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);
      assert.ok(a>1e-12,'triangle non dégénéré');
      for(let j=3;j<6;j++)assert.ok(dot(f,t[j])/a>1e-8,'normale extérieure');
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisse++;
    }
    volumes(p);
  }
  assert.ok(lisse>0);assert.ok(count<=(niveau===1?280:3000));
  assert.equal(count,niveau===1?276:saison==='hiver'?2676:2916);
  assert.ok(noms.has('poste-fetuque-epillets')&&noms.has('poste-fetuque-brins-couches'));
  for(let k=0;k<3;k++){assert.ok(Math.abs(min[k]-[-1,0,-.5][k])<1e-7,'min '+k+': '+min[k]);assert.ok(Math.abs(max[k]-[1,.7,.5][k])<1e-7,'max '+k+': '+max[k]);}
}
test('registre autonome, taille et placement',()=>{
  const {ctx,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['fetuque','temoin']);
  const p=ctx.BITUME.poste.fetuque.placement;
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=Math.hypot(1,.5)&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s/);
  assert.equal(hash(creer()),hash(creer({graine:59,saison:'automne',niveau:0})));
});
for(const niveau of [0,1])test('géométrie et saisons LOD '+niveau,()=>{
  const {creer}=charger();
  for(const graine of graines)for(const saison of saisons)for(const vent of [0,-1,1])verifier(creer({graine,niveau,saison,vent}),niveau,saison);
});
test('déterminisme, saisons, vent et isolation des tableaux',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:'fétuque',niveau,saison:'automne'}),p=a.creer(o),h=hash(p);
    a.creer({graine:1,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    const couleurs=saisons.map(saison=>hash(a.creer({...o,saison}).map(p=>p.couleur)));assert.equal(new Set(couleurs).size,4);
    assert.notEqual(hash(a.creer({...o,saison:'hiver'}).map(p=>p.tri)),hash(p.map(p=>p.tri)));
    assert.notEqual(hash(a.creer({...o,vent:1})),h);assert.notEqual(hash(a.creer({...o,graine:2})),h);
    p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
  }
  const def=hash(a.creer());for(const o of [undefined,null,{},false,{graine:NaN,saison:'constructor',niveau:'1',vent:Infinity}])assert.equal(hash(a.creer(o)),def);
});
