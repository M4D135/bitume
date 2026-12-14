import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='souche-moussue-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,0x7fffffff,'souche','forêt',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite')};
  const MathSans=Object.create(Math);Object.defineProperty(MathSans,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(MathSans),Date:interdit,
    fetch:interdit,document:undefined,window:undefined,Image:interdit,require:interdit,XMLHttpRequest:interdit,
    WebSocket:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste[nom];
  return {ctx,poste,creer(o){ctx.options=o;return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:3000});}};
}
function volumes(p){
  const edges=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  p.tri.forEach((t,i)=>{
    const ids=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);
      if(es.length)parents[root(i)]=root(es[0].i);
      es.push({i,s:a<b?1:-1});
    }
  });
  for(const es of edges.values()){assert.equal(es.length,2,p.nom+' arête fermée');assert.equal(es[0].s+es[1].s,0,p.nom+' orientation');}
  const comp=new Map();
  p.tri.forEach((t,i)=>{
    const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const c=comp.get(k);
    const [a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comp.values())assert.ok(c.v>0,p.nom+' volume positif');
}
function verifier(ps,niveau,rayon){
  assert.ok(ps.length>0&&ps.length<=14);let total=0,lisses=0,haut=-Infinity,bas=Infinity;
  const noms=new Set();
  for(const p of ps){
    assert.match(p.nom,/^poste-souche-moussue-a-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),p.nom+' vecteur fini');}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>0,p.nom+' normale sortante');}
      if(Math.hypot(...sub(ns[0],ns[1]))>1e-5)lisses++;
      for(const [x,y,z] of [a,b,c]){assert.ok(Math.hypot(x,z)<=rayon+1e-6,p.nom+' rayon');bas=Math.min(bas,y);haut=Math.max(haut,y);}
    }
    volumes(p);
  }
  assert.ok(total<=(niveau===0?2200:350),'budget '+total);assert.ok(lisses>0);
  assert.ok(Math.abs(bas)<1e-8,'sol '+bas);assert.ok(haut>=.575&&haut<=.625,'hauteur '+haut);
  for(const k of ['ecorce','bois','cernes','lambeaux','mousse0'])assert.ok(noms.has('poste-'+nom+'-'+k));
  return total;
}
test('enveloppe autonome, placement et taille',()=>{
  const {ctx,poste}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=.3);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Math\.random|Date|document|window|fetch|require|Image|XMLHttpRequest|WebSocket)\b/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {poste,creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({niveau,graine,saison}),niveau,poste.placement.rayon);
});
test('déterminisme, diversité des graines et réduction du LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const signatures=[];for(const graine of graines){const o=Object.freeze({graine,niveau});const sig=hash(a.creer(o));signatures.push(sig);a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),sig);assert.equal(hash(b.creer(o)),sig);}
    assert.equal(new Set(signatures).size,graines.length);
  }
  for(const graine of graines)assert.ok(a.creer({graine,niveau:1}).reduce((n,p)=>n+p.tri.length,0)<a.creer({graine,niveau:0}).reduce((n,p)=>n+p.tri.length,0));
});
test('saisons : teintes des mousses seules, automne par défaut',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const o={graine:46,niveau};const ref=creer(o);assert.equal(hash(ref),hash(creer({...o,saison:'automne'})));assert.equal(hash(ref),hash(creer({...o,saison:'inconnue'})));
    const signatures=new Set();for(const saison of saisons){const ps=creer({...o,saison});assert.equal(hash(ps.map(p=>p.tri)),hash(ref.map(p=>p.tri)));assert.equal(hash(ps.filter(p=>p.mat!==27)),hash(ref.filter(p=>p.mat!==27)));signatures.add(hash(ps.filter(p=>p.mat===27).map(p=>p.couleur)));}assert.equal(signatures.size,4);
  }
});
test('replis, vent sans effet et créations indépendantes',()=>{
  const {creer}=charger(),ref=hash(creer());for(const o of [null,undefined,false,{},'x',{graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{vent:100}])assert.equal(hash(creer(o)),ref);
  const a=creer(),b=creer();a[0].couleur[0]=42;a[0].tri[0][0][0]=42;assert.equal(hash(b),ref);assert.equal(hash(creer()),ref);
});
