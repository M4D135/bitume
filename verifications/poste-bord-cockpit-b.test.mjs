import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';

const nom='bord-cockpit-b',source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,408,20261214,-17,0xffffffff,'cockpit',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function volumes(piece){
  const ar=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((t,i)=>{const ids=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
    if(!ar.has(k))ar.set(k,[]);const v=ar.get(k);if(v.length)parents[root(i)]=root(v[0][0]);v.push([i,sens]);
  }});
  for(const v of ar.values()){assert.equal(v.length,2,piece.nom+' arête fermée');assert.equal(v[0][1]+v[1][1],0,piece.nom+' orientation');}
  const comp=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const c=comp.get(k);const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comp.values())assert.ok(c.v>0,piece.nom+' volume extérieur');
  return comp.size;
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();let nb=0,lisses=0;
  assert.equal(pieces.length,4);assert.ok(pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-bord-cockpit-b-/);assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok([16,1.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    nb+=p.tri.length;for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);
    }const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);for(const n of t.slice(3))assert.ok(dot(f,n)/a>0,p.nom+' normale extérieure');
    if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    assert.equal(volumes(p),p.nom.endsWith('rivets')?24:1);
  }
  assert.ok(lisses>0);assert.equal(nb,niveau===1?672:4224);assert.ok(nb<=(niveau===1?700:4500));
  const dimensions=max.map((v,i)=>v-min[i]);assert.ok(dimensions[0]>1.05&&dimensions[0]<1.16);assert.ok(dimensions[2]>.73&&dimensions[2]<.86);assert.ok(dimensions[1]>.09&&dimensions[1]<.14);assert.ok(Math.abs(min[1])<1e-8);
  for(const n of ['coque','bande-creme','bord-roule','rivets'])assert.ok(names.has('poste-'+nom+'-'+n));
}
test('registre autonome, taille et placement',()=>{const p=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|require|Image)\b/);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.58);assert.equal(hash(p.creer()),hash(p.creer({})));});
for(const niveau of [0,1])test('géométrie, normales, volumes, 24 rivets, cotes et budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, diversité des graines, saisons et repli',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){
  const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));empreintes.add(h);a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);}
  assert.equal(empreintes.size,graines.length);const h=hash(a.creer({niveau}));for(const graine of [NaN,Infinity,-Infinity,null,{},[]])assert.equal(hash(a.creer({graine,niveau})),h);
  const x=a.creer({niveau}),y=a.creer({niveau}),hy=hash(y);x[0].couleur[0]=1;x[0].tri[0][0][0]=42;x[0].tri[0][3][0]=42;assert.equal(hash(y),hy);assert.equal(hash(a.creer({niveau})),hy);
}});
