import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='chene-sombre-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const count=p=>p.reduce((s,x)=>s+x.tri.length,0);
const graines=[0,1,46,20261214,-17,0xffffffff,'chêne',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return ctx.BITUME.poste[nom];
}
function volumes(p){
  const map=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!map.has(k))map.set(k,map.size);return map.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w),s=v<w?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,s]);}});
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const vs=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const q=vs.get(k),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vs.values())assert.ok(q.v>0,'orientation extérieure');
}
function verifier(pieces,L,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);const names=new Set();let minY=Infinity,maxY=-Infinity,rad=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-chene-sombre-e-/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);rad=Math.max(rad,Math.hypot(v[0],v[2]));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,'triangle non dégénéré');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>0,'normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }volumes(p);
  }
  assert.ok(names.has('poste-'+nom+'-tronc'));assert.ok(lisses>0);assert.ok(count(pieces)<=[7000,1500,250][L]);
  assert.ok(minY>=-1e-8&&minY<=1e-8,'sol '+minY);assert.ok(maxY>=15.5&&maxY<=16.15,'hauteur '+maxY);assert.ok(rad<=8.5,'rayon '+rad);
  assert.ok(pieces.some(p=>p.mat===27));
  if(saison==='hiver')assert.ok(!pieces.some(p=>/glands|chatons/.test(p.nom)));
}
test('registre, placement et source autonome',()=>{
  const a=charger();assert.equal(typeof a.creer,'function');assert.equal(a.placement.raccord,0);assert.equal(a.placement.rayon,8.5);assert.ok(a.placement.recul[0]>=0&&a.placement.recul[1]>=a.placement.recul[0]);assert.ok(a.placement.pas>0&&a.placement.souplesse>=0&&a.placement.souplesse<=1);assert.ok(Buffer.byteLength(source)<=14000);
  assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\bfetch\b|\bdocument\b|\brequire\b/);
});
for(const L of [0,1,2])test('géométrie, volumes, normales, cotes et saisons LOD '+L,()=>{
  const a=charger();for(const graine of graines)for(const saison of saisons)verifier(a.creer({graine,niveau:L,saison,vent:.6}),L,saison);
});
test('déterminisme, saisons, vent, indépendance des tableaux',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){
    const o=Object.freeze({graine:'chêne',niveau,saison:'automne',vent:.5}),p=a.creer(o),h=hash(p);
    assert.notEqual(hash(a.creer({...o,graine:1})),h);assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    p[0].tri[0][0][0]=999;p[0].couleur[0]=999;assert.equal(hash(a.creer(o)),h);
    const s=saisons.map(saison=>a.creer({...o,saison}));assert.equal(new Set(s.map(hash)).size,4);assert.ok(count(s[3])<count(s[2]));
    assert.notEqual(hash(a.creer({...o,vent:-.5})),h);
  }
  assert.equal(hash(a.creer()),hash(a.creer({graine:NaN,saison:'x',niveau:'1',vent:Infinity})));assert.equal(hash(a.creer()),hash(a.creer(null)));
});
