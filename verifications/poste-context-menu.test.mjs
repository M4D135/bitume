import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/context-menu.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/context-menu.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
function charger() {
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin); assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste['context-menu'];
  return {ctx,poste,creer:options=>{ctx.options=options;return vm.runInContext('BITUME.poste["context-menu"].creer(options)',ctx,{timeout:1000});}};
}
function cotes(tri) {
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  for(const t of tri) for(const v of t.slice(0,3)) for(let k=0;k<3;k++) {min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
  return {min,max};
}
// Arêtes fermées et orientées, volume signé positif pour chaque composante.
function verifierVolume(p) {
  const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of p.tri.entries()) {
    const v=t.slice(0,3).map(id);
    for(let k=0;k<3;k++) {
      const a=v[k],b=v[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  }
  for(const e of edges.values()) {assert.equal(e.length,2,p.nom);assert.equal(e[0][1]+e[1][1],0,p.nom);}
  const vols=new Map();
  for(const [i,t] of p.tri.entries()) {
    const r=root(i);if(!vols.has(r))vols.set(r,{o:t[0],v:0});
    const v=vols.get(r),[a,b,c]=t.slice(0,3).map(x=>sub(x,v.o));v.v+=dot(a,cross(b,c))/6;
  }
  for(const v of vols.values())assert.ok(v.v>0,p.nom+' : volume extérieur');
}
function verifier(pieces,niveau) {
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set();let total=0,lisses=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-context-menu-[012]-/); assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'context-menu');assert.ok([7.375,1.125,17,18.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const v of t) {assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-16,p.nom+' : triangle dégénéré');
      for(const n of ns){proche(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/area>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
    }
    verifierVolume(p);
  }
  assert.equal(total,niveau===1?212:1560);assert.ok(total<=(niveau===1?220:1800));
  if(niveau===0)assert.ok(lisses>0);
  return total;
}
const piece=(p,i,n)=>p.find(x=>x.nom==='poste-context-menu-'+i+'-'+n);

test('registre autonome, placement et taille du fichier',()=>{
  const {ctx,poste,creer}=charger();
  assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['context-menu','temoin']);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.equal(p.pas,.10);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(p.rayon>=.042);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\s*\(|\b(?:document|window|fetch|require|Image|XMLHttpRequest)\b/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, saisons, budget LOD '+niveau,()=>{
  const {creer}=charger(),base=creer({niveau});verifier(base,niveau);
  for(let i=0;i<3;i++) {
    const {min,max}=cotes(piece(base,i,'corps').tri);proche(max[2]-min[2],.080);proche(max[1]-min[1],.018);proche(min[0],0);proche(min[1],.040-i*.020);
    assert.ok(piece(base,i,'icones').tri.length>0);
  }
  const {min,max}=cotes(base.flatMap(p=>p.tri));proche(min[1],0);proche(max[1],.058);assert.ok(max[0]<=.006);
  for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(creer({niveau,saison})),hash(base));
  for(const survol of [-1,0,1,2])verifier(creer({niveau,survol}),niveau);
});
test('scale depuis le clic, hover slide et transition sortante',()=>{
  const {creer}=charger();const pz=.019,py=.030;
  assert.equal(creer({temps:0}).length,0);
  const full=creer({temps:160,pointClic:[pz,py]}),demi=creer({temps:80,pointClic:[pz,py]});
  const k=.875;const a=piece(full,0,'corps').tri[0][0],b=piece(demi,0,'corps').tri[0][0];
  proche(b[0],a[0]*k);proche(b[1],py+(a[1]-py)*k);proche(b[2],pz+(a[2]-pz)*k);verifier(demi,0);
  const etat=t=>creer({survol:1,survolPrecedent:0,tempsSurvol:t});
  const z=(p,i)=>cotes(piece(p,i,'corps').tri).max[2];
  proche(z(etat(0),0),.042);proche(z(etat(0),1),.040);proche(z(etat(55),0),.041);proche(z(etat(55),1),.041);proche(z(etat(110),0),.040);proche(z(etat(110),1),.042);
  assert.ok(piece(etat(110),1,'liseret').couleur[0]>.9);assert.ok(piece(etat(110),0,'liseret').couleur[0]<.2);
});
test('déterminisme, valeurs non finies et absence de mutation partagée',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of [0,46,-7,0xffffffff,'menu']){
    const o=Object.freeze({niveau,graine,survol:2,pointClic:Object.freeze([-.02,.01]),temps:73});
    const p=a.creer(o),h=hash(p);a.creer({niveau:1-niveau,survol:0});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
  const base=hash(a.creer());for(const o of [null,false,NaN,'menu',{}, {graine:NaN,niveau:NaN,temps:Infinity,progression:NaN,survol:Infinity,pointClic:[NaN,Infinity],tempsSurvol:NaN}])assert.equal(hash(a.creer(o)),base);
});
