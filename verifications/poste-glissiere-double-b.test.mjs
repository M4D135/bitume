import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='glissiere-double-b';
const source=readFileSync(new URL('../src/poste/glissiere-double-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/glissiere-double-b.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'bitume','glissière',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-8)=>Math.abs(a-b)<e;
function charger(){
  const interdit=nom=>()=>{throw Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,placement:ctx.BITUME.poste[nom].placement,creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["glissiere-double-b"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  // Arêtes géométriques indépendantes des groupes de lissage ; chaque coque est fermée.
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i),vol=new Map();
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),arr=edges.get(k)||[];
    if(arr.length)parents[root(i)]=root(arr[0][0]);arr.push([i,u<v?1:-1]);edges.set(k,arr);
  }});
  for(const [k,a] of edges){assert.equal(a.length,2,piece.nom+' arête fermée '+k);assert.equal(a[0][1]+a[1][1],0,piece.nom+' orientation '+k);}
  piece.tri.forEach((tri,i)=>{const k=root(i);if(!vol.has(k))vol.set(k,{o:tri[0],v:0});const q=vol.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of vol.values())assert.ok(v>1e-12,piece.nom+' volume positif');return vol.size;
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=5);let count=0,smooth=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();
  for(const p of pieces){assert.match(p.nom,/^poste-glissiere-double-b-/);assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok([1.125,1.25].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);count+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}else assert.ok(proche(Math.hypot(...t[i]),1,1e-6));}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12);for(const v of t.slice(3))assert.ok(dot(v,n)/a>0,p.nom+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))smooth++;
    }
    const nb=volumes(p);if(p.nom.endsWith('poteaux'))assert.equal(nb,2);if(p.nom.endsWith('entretoises'))assert.equal(nb,4);
  }
  assert.ok(smooth>0);assert.equal(count,niveau===1?496:3496);assert.ok(count<=(niveau===1?500:3500));
  assert.equal(min[0],-2);assert.equal(max[0],2);assert.equal(min[1],0);assert.ok(max[1]>=.90&&max[1]<.94);assert.ok(min[2]>-.15&&max[2]<.28);
  const posts=pieces.find(p=>p.nom.endsWith('poteaux')).tri.flatMap(t=>t.slice(0,3)).filter(p=>p[1]===0);
  const centres=[posts.filter(p=>p[0]<0),posts.filter(p=>p[0]>0)].map(a=>(Math.min(...a.map(p=>p[0]))+Math.max(...a.map(p=>p[0])))/2);
  assert.ok(proche(centres[1]-centres[0],2));
  for(const suffix of ['basse','haute']){const p=pieces.find(p=>p.nom.endsWith(suffix)),points=p.tri.flatMap(t=>t.slice(0,3));
    const end=points.filter(v=>v[0]===-2),ys=end.map(v=>v[1]);assert.ok(proche(Math.max(...ys)-Math.min(...ys),.31));
    // Les deux crêtes sont devant la gorge : le W subsiste au LOD distant.
    const cy=suffix==='basse'?.405:.755;for(const y of [-.092,.102])assert.ok(end.some(v=>proche(v[1],cy+y)&&v[2]<-.105));
    assert.ok(end.some(v=>proche(v[1],cy)&&proche(v[2],-.048)));
  }
}
function profil(pieces,x){return pieces.filter(p=>/-(basse|haute)$/.test(p.nom)).map(p=>[p.nom,[...new Set(p.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1))))].sort()]);}
test('registre et placement raccordable, source autonome',()=>{
  const {ctx,placement,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  assert.equal(placement.raccord,4);assert.equal(placement.pas,4);assert.equal(placement.souplesse,0);assert.ok(placement.rayon>=2&&placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Math\s*\.\s*random|Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, W, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('raccord exact à 4 m entre graines distinctes et profils invariants par saison',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const base=creer({graine:46,niveau});const ref=hash(profil(base,-2));
    for(const graine of graines){const p=creer({graine,niveau});assert.equal(hash(profil(p,-2)),ref);assert.equal(hash(profil(p,2)),ref);}
    for(const saison of saisons)assert.equal(hash(creer({graine:46,niveau,saison,vent:.9})),hash(base));}
});
test('déterminisme, variété, options invalides et isolation des tableaux',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){const h=[];for(const graine of graines){const o=Object.freeze({graine,niveau}),p=a.creer(o),d=hash(p);h.push(d);a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),d);assert.equal(hash(b.creer(o)),d);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),d);}assert.equal(new Set(h).size,graines.length);}
  for(const graine of [null,undefined,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const niveau of [null,undefined,NaN,Infinity,-1,2,'1'])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
});
