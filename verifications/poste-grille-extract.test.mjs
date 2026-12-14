import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/grille-extract.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/grille-extract.js'});
const graines=[0,1,46,20261214,-17,0xffffffff,'inox',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,String(a)+' != '+String(b));
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),require:interdit('require'),
    setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {api:ctx.BITUME.poste['grille-extract'],ctx,creer(o){ctx.o=o;try{return vm.runInContext("BITUME.poste['grille-extract'].creer(o)",ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
function volumes(p){
  const points=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const key=JSON.stringify(v);if(!points.has(key))points.set(key,points.size);return points.get(key);};
  p.tri.forEach((t,k)=>{const a=t.slice(0,3).map(id);for(let i=0;i<3;i++){
    const u=a[i],v=a[(i+1)%3],key=Math.min(u,v)+','+Math.max(u,v);
    if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);
    if(e.length)parent[root(k)]=root(e[0][0]);e.push([k,u<v?1:-1]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const v=new Map();p.tri.forEach((t,i)=>{const r=root(i);if(!v.has(r))v.set(r,{o:t[0],s:0});const q=v.get(r);
    const [a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,p.nom+' volume positif');
  return v.size;
}
function bornes(tri){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const t of tri)for(const p of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i]);}
  return {min,max};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  const mats=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
  let lisses=0,compte=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-grille-extract-/);assert.equal(p.groupe,'grille-extract');assert.ok(mats.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    compte+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');
      for(const n of [na,nb,nc]){proche(Math.hypot(...n),1);assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale sortante');}
      if(Math.hypot(...sub(na,nb))>1e-5||Math.hypot(...sub(na,nc))>1e-5)lisses++;
    }
    const n=volumes(p);if(p.nom.endsWith('barreaux-inox'))assert.equal(n,12);
  }
  assert.ok(lisses>0);assert.equal(compte,niveau===0?1200:148);assert.ok(compte<=(niveau===0?1200:150));
  const b=bornes(pieces.flatMap(p=>p.tri));proche(b.min[1],0);proche(b.max[1],.3);proche(b.min[2],-.25);proche(b.max[2],.25);
  assert.ok(b.min[0]>=-.081&&b.max[0]<=.036);
  const bars=pieces.find(p=>p.nom.endsWith('barreaux-inox')),n=niveau===0?44:8;
  assert.equal(bars.tri.length,12*n);let prev;
  for(let i=0;i<12;i++){
    const {min,max}=bornes(bars.tri.slice(i*n,(i+1)*n));proche(max[1]-min[1],.008);proche(max[2]-min[2],.478);
    if(prev!==undefined)proche(min[1]-prev,.015);prev=max[1];
  }
  const moteur=pieces.find(p=>p.nom.endsWith('collecteur-chaud'));
  assert.ok(bornes(moteur.tri).max[0]<bornes(bars.tri).min[0],'moteur visible en retrait, aucun panneau devant les barreaux');
}
test('registre isolé, placement et source autonome',()=>{
  const {api,ctx,creer}=charger();assert.equal(typeof api.creer,'function');
  assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['grille-extract','temoin']);
  assert.ok(api.placement.recul[0]>=0&&api.placement.recul[1]>=api.placement.recul[0]);
  assert.ok(api.placement.pas>0&&api.placement.rayon>=Math.hypot(.25,.15));assert.equal(api.placement.souplesse,0);assert.equal(api.placement.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|require|import)\b/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('triangles, normales, volumes, cotes, ouvertures et saisons LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines){const ref=creer({graine,niveau});verifier(ref,niveau);
    for(const saison of saisons)assert.equal(hash(creer({graine,niveau,saison,vent:1})),hash(ref),'pièce métallique insensible aux saisons et au vent');}
});
test('déterminisme, valeurs invalides et indépendance',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    for(const graine of graines){const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);a.creer({graine:99,niveau:1-niveau});
      assert.equal(hash(b.creer(o)),h);assert.equal(hash(a.creer(o)),h);p[0].couleur[0]=123;p[0].tri[0][0][0]=123;assert.equal(hash(a.creer(o)),h);}
    for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),hash(a.creer({niveau})));
    assert.notEqual(hash(a.creer({graine:1,niveau})),hash(a.creer({graine:2,niveau})));
  }
  for(const o of [undefined,null,false,0,'',{}, {niveau:NaN},{niveau:'1'}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
