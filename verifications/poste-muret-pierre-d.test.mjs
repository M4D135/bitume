import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='muret-pierre-d';
const source=readFileSync(new URL('../src/poste/muret-pierre-d.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'mur','',...Array.from({length:32},(_,i)=>Math.imul(i+3,0x9e3779b1))];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function volumes(piece){
  const points=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const s=JSON.stringify(p);if(!points.has(s))points.set(s,points.size);return points.get(s);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sign=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sign]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const parts=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!parts.has(k))parts.set(k,{origin:t[0],v:0,zMin:Infinity,yMin:Infinity,yMax:-Infinity});const q=parts.get(k);
    const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.origin));q.v+=dot(a,cross(b,c))/6;
    for(const p of t.slice(0,3)){q.zMin=Math.min(q.zMin,p[2]);q.yMin=Math.min(q.yMin,p[1]);q.yMax=Math.max(q.yMax,p[1]);}
  });
  for(const p of parts.values())assert.ok(p.v>0,'faces extérieures');
  return [...parts.values()];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0,parts=[];
  for(const p of pieces){assert.match(p.nom,/^poste-muret-pierre-d-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.equal(p.mat,23);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12,'triangle non dégénéré');
      for(const v of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(f,v)>0,'normale extérieure');}
      if(Math.hypot(...sub(na,nb))>1e-6)lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
    }parts.push(...volumes(p));
  }
  assert.ok(lisses>0);assert.ok(n<=(niveau===1?500:3500));assert.equal(n,niveau===1?408:3488);
  assert.ok(Math.abs(min[0]+1.5)<1e-8&&Math.abs(max[0]-1.5)<1e-8,'longueur et raccord');
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-.9)<1e-8,'sol et hauteur');
  assert.ok(min[2]>=-.31&&max[2]<=.74,'encombrement');
  assert.equal(parts.length,niveau===1?34:46);
  assert.equal(parts.filter(p=>p.zMin>.16&&Math.abs(p.yMin)<1e-8&&p.yMax<.16).length,2,'deux pierres tombées');
  return n;
}
test('registre autonome, taille et placement',()=>{
  const p=charger(),m=p.placement;assert.equal(m.pas,3);assert.equal(m.raccord,3);assert.equal(m.souplesse,0);assert.ok(m.recul[0]>=0&&m.recul[1]>=m.recul[0]);assert.ok(m.rayon>=1.5);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"])/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons minérales, options invalides et indépendance',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines.slice(0,9)){
      const opt=Object.freeze({graine,niveau}),h=hash(a.creer(opt));hashes.add(h);
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(opt)),h);assert.equal(hash(b.creer(opt)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...opt,saison,vent:1})),h);
    }assert.equal(hashes.size,9);
    const p=a.creer({niveau}),q=a.creer({niveau}),h=hash(q);p[0].couleur[0]=1;p[0].tri[0][0][0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer({niveau})),h);
  }
  const h=hash(a.creer());for(const o of [null,undefined,{},false,{graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:2}])assert.equal(hash(a.creer(o)),h);
});
