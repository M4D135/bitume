import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='capot-avant-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
// La coque unique est partitionnée par matière : ses frontières chromatiques
// sont communes. Les attaches sont chacune un volume autonome fermé.
function volumes(tri,attendu){
  const edges=new Map(),parents=tri.map((_,i)=>i),root=i=>{while(parents[i]!==i)i=parents[i];return i;};
  let volume=0;
  tri.forEach(([a,b,c],i)=>{
    const ids=[a,b,c].map(p=>JSON.stringify(p));volume+=dot(a,cross(b,c))/6;
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=a<b?a+'|'+b:b+'|'+a,sgn=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sgn]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'orientation cohérente');}
  assert.equal(new Set(parents.map((_,i)=>root(i))).size,attendu,'nombre de volumes');assert.ok(volume>0,'volume orienté vers extérieur');
}
for(const niveau of [0,1])test('capot : cotes, normales, volumes, budget LOD '+niveau,()=>{
  const m=charger();
  for(const graine of [0,46,-17,0xffffffff,'capot',NaN]){
    const p=m.creer({graine,niveau});assert.ok(p.length<=14);assert.equal(new Set(p.map(x=>x.nom)).size,p.length);
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let compte=0,lisses=0;
    for(const q of p){
      assert.ok(q.nom.startsWith('poste-'+nom+'-'));assert.equal(q.groupe,nom);
      assert.ok([16,17,7,1.25].includes(q.mat));assert.equal(q.couleur.length,3);assert.ok(q.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
      assert.ok(q.tri.length);compte+=q.tri.length;
      for(const t of q.tri){
        assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
        const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a));assert.ok(Math.hypot(...f)>1e-12);
        for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)>0);}
        if(dot(na,nb)<.999999)lisses++;
        for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      }
    }
    assert.ok(compte<=(niveau===0?2500:400));assert.ok(lisses>0);
    assert.ok(Math.abs(max[0]-min[0]-1.1)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.32&&max[1]<.41);
    assert.ok(max[2]-min[2]>.60&&max[2]-min[2]<.72);
    const trouver=s=>p.find(q=>q.nom.endsWith(s));
    volumes(p.slice(0,4).flatMap(q=>Array.from(q.tri)),1);
    volumes(trouver('-attaches-rapides').tri,4);volumes(trouver('-fentes-attaches').tri,4);
    assert.ok(trouver('-jonction').tri.length>0);
  }
});
test('capot : déterminisme, saisons sans effet, options robustes et isolation',()=>{
  const a=charger(),b=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  for(const niveau of [0,1]){
    const opts=Object.freeze({graine:46,niveau});const ref=hash(a.creer(opts));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...opts,saison,vent:.9})),ref);
    assert.equal(hash(b.creer(opts)),ref);assert.notEqual(hash(a.creer({...opts,graine:'autre'})),ref);
    const p=a.creer(opts);p[0].tri[0][0][0]=123;p[0].couleur[0]=123;assert.equal(hash(a.creer(opts)),ref);
  }
  const def=hash(a.creer());for(const o of [null,false,{}, {graine:Infinity},{graine:NaN},{niveau:'1'}])assert.equal(hash(a.creer(o)),def);
  assert.equal(a.placement.souplesse,0);assert.equal(a.placement.raccord,0);assert.equal(a.placement.recul.length,2);
});
