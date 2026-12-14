import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='arceau-cockpit-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,0xffffffff,'cockpit','',NaN,Infinity,null];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({ok:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,WebSocket:interdit,XMLHttpRequest:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.options=o;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(piece){
  const sommets=new Map(), aretes=new Map(), parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  let lisses=0;
  for(const [i,t] of piece.tri.entries()){
    assert.equal(t.length,6);
    for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
    assert.ok(aire>1e-12,piece.nom+' : triangle '+i+' dégénéré');
    for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);assert.ok(dot(v,n)>aire*1e-8,piece.nom+' : normale '+i);}
    if(ns.some(v=>Math.hypot(...sub(v,ns[0]))>1e-5))lisses++;
    const ids=[a,b,c].map(id);
    for(let j=0;j<3;j++){
      const x=ids[j],y=ids[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y),sens=x<y?1:-1;
      if(!aretes.has(k))aretes.set(k,[]);
      const e=aretes.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
    }
  }
  for(const e of aretes.values()){assert.equal(e.length,2,piece.nom+' : arête ouverte');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const volumes=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,piece.nom+' : volume extérieur');
  assert.ok(lisses>0,piece.nom+' : normales interpolées');
  return volumes.size;
}
const points=p=>p.tri.flatMap(t=>t.slice(0,3));
const cote=(p,a)=>{const x=points(p).map(v=>v[a]);return [Math.min(...x),Math.max(...x)];};
const proche=(a,b,e=.001)=>assert.ok(Math.abs(a-b)<=e,`${a} attendu ${b} ± ${e}`);
test('registre, placement et autonomie',()=>{
  const {placement,creer}=charger();assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);assert.ok(placement.rayon>=.33);assert.ok(placement.pas>0);assert.equal(placement.recul.length,2);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();
  for(const graine of graines){
    const p=creer({graine,niveau});assert.equal(p.length,niveau?3:5);assert.ok(p.length<=14);
    assert.equal(new Set(p.map(x=>x.nom)).size,p.length);
    let n=0;
    const attendu=niveau?[1,2,4]:[1,2,4,4,8];
    for(const [i,x] of p.entries()){
      assert.ok(x.nom.startsWith('poste-'+nom+'-'));assert.equal(x.groupe,nom);assert.ok([1.125,1.25].includes(x.mat));
      assert.equal(x.couleur.length,3);assert.ok(x.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
      n+=x.tri.length;assert.equal(verifier(x),attendu[i]);
      assert.ok(cote(x,1)[0]>=-1e-8);assert.ok(cote(x,1)[1]<=.421);
    }
    assert.equal(n,niveau?172:1180);assert.ok(n<=(niveau?175:1200));
    proche(cote(p[0],1)[1],.42);const zz=cote(p[0],2);proche(zz[1]-zz[0],.42,.006);
    const xx=cote(p[0],0);proche(xx[1]-xx[0],.04,niveau?.002:.001);proche(cote(p[2],1)[0],0);
    assert.ok(cote(p[1],0)[0]<-.23&&cote(p[1],1)[1]>.25);
    for(const x of p)for(const v of points(x))assert.ok(Math.hypot(v[0],v[2])<=.34);
  }
});
test('déterminisme, saisons et vent inertes sur métal',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));
    a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const niveau of [null,-1,2,'1',NaN])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
});
test('aucun partage mutable entre créations',()=>{
  const {creer}=charger();const a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;
  assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
