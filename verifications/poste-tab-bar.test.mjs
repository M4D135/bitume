import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/tab-bar.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tab-bar.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' ≠ '+b);
const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);
const bornes=p=>{
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const piece of p)for(const tri of piece.tri)for(const v of tri.slice(0,3))for(let i=0;i<3;i++){
    min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);
  }
  return {min,max};
};
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit,setTimeout:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['tab-bar','temoin']);
  return ctx.BITUME.poste['tab-bar'];
}
function volumes(piece){
  const aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(p=>JSON.stringify(p));
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],cle=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;
      if(!aretes.has(cle))aretes.set(cle,[]);
      const list=aretes.get(cle);if(list.length)parents[root(i)]=root(list[0][0]);list.push([i,sign]);
    }
  });
  for(const list of aretes.values()){assert.equal(list.length,2,'volume fermé');assert.equal(list[0][1]+list[1][1],0,'arête orientée');}
  const vs=new Map();
  piece.tri.forEach((tri,i)=>{
    const id=root(i);if(!vs.has(id))vs.set(id,{o:tri[0],v:0});const q=vs.get(id);
    const [a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;
  });
  for(const q of vs.values())assert.ok(q.v>0,'volume orienté vers extérieur');
  return vs.size;
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,4);assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-tab-bar-/);assert.equal(p.groupe,'tab-bar');assert.ok([7.375,17,1.125,16].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc]){proche(Math.hypot(...n),1);assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');}
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-6||Math.abs(v-nc[i])>1e-6))lisses++;
    }
    const n=volumes(p);if(p.nom.endsWith('sections'))assert.equal(n,4,'quatre sections séparées');
  }
  assert.ok(lisses>0,'normales interpolées');assert.ok(compter(pieces)<=(niveau?350:2800));
  const {min,max}=bornes(pieces);proche(min[1],0);proche(max[1],.02);proche(min[2],-.12);proche(max[2],.12);
  assert.ok(max[0]-min[0]<.006);
}
test('autonomie, placement et taille du module',()=>{
  const m=charger();assert.equal(m.dureeTransition,120);assert.equal(m.placement.souplesse,0);assert.equal(m.placement.raccord,0);
  assert.ok(m.placement.rayon>=Math.hypot(.12,.01));assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|Math\.random|\bDate\b/);
});
for(const niveau of [0,1])test('géométrie, cotes, budget et normales niveau '+niveau,()=>{
  const m=charger();for(let actif=0;actif<4;actif++)verifier(m.creer({niveau,actif}),niveau);
});
test('translation 120 ms avec easing, dans les deux sens et pour chaque paire',()=>{
  const m=charger();for(let precedent=0;precedent<4;precedent++)for(let actif=0;actif<4;actif++){
    const p=(temps)=>m.positionSoulignement({precedent,actif,temps});
    const a=(precedent-1.5)*.06,b=(actif-1.5)*.06;
    proche(p(-1),a);proche(p(0),a);proche(p(30),a+(b-a)*.15625);proche(p(60),(a+b)/2);proche(p(90),a+(b-a)*.84375);proche(p(120),b);proche(p(900),b);
    for(const temps of [0,30,60,90,120])for(const niveau of [0,1]){
      const pieces=m.creer({actif,precedent,temps,niveau});const {min,max}=bornes([pieces[3]]);
      proche((min[2]+max[2])/2,p(temps));proche(max[2]-min[2],.044);proche(max[1]-min[1],.00125);
    }
  }
});
test('déterminisme, saisons sans effet, graines et options invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const options=Object.freeze({actif:3,precedent:1,temps:35,niveau});const attendu=hash(a.creer(options));
    for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,1,-17,'ferro',NaN]){
      assert.equal(hash(a.creer({...options,saison,graine,vent:1})),attendu);
    }
    assert.equal(hash(b.creer(options)),attendu);
  }
  const defaut=hash(a.creer());for(const opts of [null,undefined,{},false,{actif:NaN,precedent:Infinity,temps:NaN,niveau:'1'}])assert.equal(hash(a.creer(opts)),defaut);
  assert.equal(hash(a.creer({actif:99})),hash(a.creer({actif:3})));
  assert.ok(compter(a.creer({niveau:1}))<compter(a.creer({niveau:0})));
});
test('créations isolées sans partage de tableaux mutables',()=>{
  const m=charger(),a=m.creer(),b=m.creer(),attendu=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;
  assert.equal(hash(b),attendu);assert.equal(hash(m.creer()),attendu);
});
