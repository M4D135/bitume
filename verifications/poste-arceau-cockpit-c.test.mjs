import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='arceau-cockpit-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,487,20261214,-17,0xffffffff,'cockpit',''];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
// Vérifie la fermeture de chaque solide, y compris les soudures toriques.
function volumes(piece){
  const edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(p=>JSON.stringify(p));
    for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=u<v?u+'|'+v:v+'|'+u,sgn=u<v?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sgn]);}
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' sens');}
  const sums=new Map();piece.tri.forEach((tri,i)=>{const k=root(i);if(!sums.has(k))sums.set(k,{o:tri[0],v:0});
    const o=sums.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,o.o));o.v+=dot(a,cross(b,c))/6;});
  for(const {v} of sums.values())assert.ok(v>0,piece.nom+' volume extérieur');
  return sums.size;
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=4);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();let count=0;
  const attendus={'tube-chrome':1,'jambes-de-force':2,'platines':4,'boulons':niveau===0?8:4,'soudures':6};
  for(const p of pieces){
    assert.match(p.nom,/^poste-arceau-cockpit-c-/);assert.equal(p.groupe,nom);
    assert.ok(!names.has(p.nom));names.add(p.nom);assert.ok([1.125,1.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);count+=p.tri.length;
    for(const tri of p.tri){assert.equal(tri.length,6);for(let i=0;i<6;i++){
      const v=tri[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
      if(i<3)v.forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});
      else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,p.nom+' normale unitaire');
    }
      const n=cross(sub(tri[1],tri[0]),sub(tri[2],tri[0])),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' aire positive');
      for(const v of tri.slice(3))assert.ok(dot(n,v)/aire>1e-8,p.nom+' normale extérieure '+dot(n,v)/aire);
    }
    assert.equal(volumes(p),attendus[p.nom.slice(('poste-'+nom+'-').length)]);
  }
  assert.equal(names.size,niveau===0?5:4);
  assert.ok(count<=(niveau===0?2400:350),'budget '+count);
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.42)<1e-9);
  assert.ok(Math.abs(max[2]-min[2]-.419)<1e-9);assert.ok(max[0]-min[0]<.35);
  // À la couronne : diamètres vertical et longitudinal de 40 mm.
  const arceau=pieces.find(p=>p.nom.endsWith('tube-chrome'));
  const pts=arceau.tri.flatMap(t=>t.slice(0,3)).filter(p=>Math.abs(p[2])<1e-10);
  for(const i of [0,1])assert.ok(Math.abs(Math.max(...pts.map(p=>p[i]))-Math.min(...pts.map(p=>p[i]))-.04)<1e-9);
  return count;
}
test('enveloppe autonome, placement et taille',()=>{
  const poste=charger();assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.32);
  assert.equal(poste.placement.recul.length,2);assert.ok(poste.placement.pas>0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie et budget LOD '+niveau,()=>{
  const poste=charger();for(const graine of graines)verifier(poste.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons et vent sans effet sur le métal',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:'intercalée',niveau:1-niveau});
    assert.equal(hash(b.creer(o)),h);assert.equal(hash(a.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
  }
});
test('replis non finis, variations et indépendance',()=>{
  const p=charger(),def=hash(p.creer());for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(p.creer({graine})),def);
  for(const o of [null,false,0,'',{}])assert.equal(hash(p.creer(o)),def);
  for(const niveau of [0,1]){
    const a=p.creer({niveau}),b=p.creer({niveau}),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;
    assert.equal(hash(b),h);assert.equal(hash(p.creer({niveau})),h);
    assert.notEqual(hash(p.creer({graine:1,niveau})),hash(p.creer({graine:2,niveau})));
  }
});
