import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='aileron-arriere-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,485,-17,0xffffffff,'ferro','',NaN,Infinity];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([16,17,1.125,7.125,18.125]);
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const api=ctx.BITUME.poste[nom];
  return {api,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(p){
  const edges=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
  function root(i){while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(v){const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  p.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),s=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,s]);
    }
  });
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée '+k);}
  const comps=new Map();
  p.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const q=comps.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of comps.values())assert.ok(v>1e-14,p.nom+' volume positif');
  return comps.size;
}
function cotes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
  return {min,max};
}
function proche(a,b,t=.000001){assert.ok(Math.abs(a-b)<=t,`${a} ≠ ${b}`);}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=8&&pieces.length<=14);let total=0,lisses=0;
  const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-aileron-arriere-c-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' aire');
      for(const u of ns){proche(Math.hypot(...u),1);assert.ok(dot(n,u)/aire>1e-8,p.nom+' normale sortante');}
      if(Math.hypot(...sub(ns[0],ns[1]))>1e-5)lisses++;
    }
    const nb=volumes(p);if(p.nom.endsWith('-derives'))assert.equal(nb,2);if(p.nom.endsWith('-mat-central'))assert.equal(nb,1);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?700:4500),`${total} triangles`);
  const {min,max}=cotes(pieces);proche(min[1],0);proche(max[2]-min[2],1.05);assert.ok(max[1]<=.50);
  const trouver=s=>pieces.find(p=>p.nom==='poste-'+nom+'-'+s);
  const d=cotes([trouver('derives')]);proche(d.max[0]-d.min[0],.45);proche(d.max[1]-d.min[1],.42);
  const plan=trouver('plan-principal'),volet=trouver('volet-blanc'),filet=trouver('filet-rouge');
  assert.ok(plan.couleur[0]>.6&&volet.couleur[0]>.6&&filet.couleur[0]>10*filet.couleur[1]);
  assert.ok(cotes([volet,filet]).min[0]-cotes([plan]).max[0]>.015,'fente ouverte');
  assert.ok(cotes([plan]).max[1]-cotes([plan]).min[1]>.075,'profil incliné');
  return total;
}
test('enveloppe autonome, taille et placement',()=>{
  const {api,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(typeof api.creer,'function');
  assert.ok(api.placement.recul.every(Number.isFinite));assert.equal(api.placement.raccord,0);assert.equal(api.placement.souplesse,0);assert.ok(api.placement.rayon>=.525);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|Image|require|Date)\b|Math\.random/);
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer(null)),hash(creer()));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons neutres, indépendance des appels',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of [0,485,'ferro']){
    const o=Object.freeze({niveau,graine}),ref=hash(a.creer(o));
    a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),ref);
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),ref);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
  const count=p=>p.reduce((s,p)=>s+p.tri.length,0);assert.ok(count(a.creer({niveau:1}))<count(a.creer({niveau:0})));
});
