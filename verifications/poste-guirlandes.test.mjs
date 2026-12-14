import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/guirlandes.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/guirlandes.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,String(a)+' ≠ '+String(b));
const graines=[0,46,-17,0xffffffff,20261214,'fête',''];
const saisons=['printemps','ete','automne','hiver'];
const compte=p=>p.reduce((s,q)=>s+q.tri.length,0);
const trouver=(p,n)=>p.find(q=>q.nom==='poste-guirlandes-'+n);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');}, math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  return ctx.BITUME.poste.guirlandes;
}
function verifier(pieces,niveau,on){
  assert.ok(pieces.length<=14&&pieces.length>0);assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-guirlandes-/);assert.equal(p.groupe,'guirlandes');
    assert.ok([5,17,23,7.25,7.375,1.125,18.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    if(p.nom.includes('ampoules')){assert.equal(p.mat,on?5:17);assert.ok(on?p.emissive>0:p.emissive===0);}
    else assert.notEqual(p.mat,5);
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12);
      for(const v of ns){proche(Math.hypot(...v),1);assert.ok(dot(v,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      volume+=dot(a,cross(b,c))/6;
      const keys=[a,b,c].map(v=>JSON.stringify(v));for(let i=0;i<3;i++){
        const A=keys[i],B=keys[(i+1)%3],k=A<B?A+';'+B:B+';'+A;
        const e=aretes.get(k)||[0,0];e[0]++;e[1]+=A<B?1:-1;aretes.set(k,e);
      }
    }
    for(const [n,sens] of aretes.values()){assert.equal(n,2);assert.equal(sens,0);}
    assert.ok(volume>0,p.nom+' : volume orienté');
  }
  assert.ok(lisses>0);assert.ok(compte(pieces)<=(niveau?350:3200));
  proche(min[1],0);assert.ok(max[1]>=3.90&&max[1]<=4);assert.ok(min[0]>=-6.21&&max[0]<=6.21);assert.ok(max[0]-min[0]>=12.2);
  assert.ok(min[2]>=-.65&&max[2]<=.65);
}
function centres(p,niveau){
  const n=niveau?3:5,m=niveau?12:32,t=trouver(p,'cable').tri,r=[t[0][0]];
  for(let j=1;j<=m;j++){
    const c=[0,0,0];for(let i=0;i<n;i++)t[n+(j-1)*2*n+2*i][2].forEach((v,k)=>c[k]+=v/n);r.push(c);
  }
  return r;
}
function catenaire(p,niveau,vent){
  const r=centres(p,niveau),theta=.43*vent,ct=Math.cos(theta),st=Math.sin(theta),milieu=r[(r.length-1)/2];
  const fleche=(3.8-milieu[1])/ct;
  let bas=19,haut=21;
  for(let i=0;i<55;i++){const a=(bas+haut)/2;if(a*(Math.cosh(6/a)-1)>fleche)bas=a;else haut=a;}
  const a=(bas+haut)/2;
  for(let i=0;i<r.length;i++){
    const x=-6+12*i/(r.length-1),f=a*(Math.cosh(6/a)-Math.cosh(x/a));
    proche(r[i][0],x);proche(r[i][1],3.8-f*ct);proche(r[i][2],f*st);
  }
  proche(r[0][0],-6);proche(r.at(-1)[0],6);proche(r[0][1],3.8);proche(r.at(-1)[1],3.8);
}
test('registre autonome, taille et placement',()=>{
  const api=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.ok(api.placement.recul[0]>=0&&api.placement.recul[1]>=api.placement.recul[0]);
  assert.ok(api.placement.pas>=12&&api.placement.rayon>=6&&api.placement.souplesse>=0&&api.placement.souplesse<=1);assert.equal(api.placement.raccord,0);
  assert.equal(hash(api.creer()),hash(api.creer({})));assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\bimport\b|\bfetch\b/);
});
for(const niveau of [0,1])test('géométrie fermée, cotes, normales, budget et caténaire LOD '+niveau,()=>{
  const api=charger();for(const graine of graines)for(const vent of [-1,0,1]){
    const p=api.creer({graine,niveau,vent});verifier(p,niveau,true);catenaire(p,niveau,vent);
    const e=api.creer({graine,niveau,vent,allumee:false});verifier(e,niveau,false);assert.equal(hash(p.map(q=>q.tri)),hash(e.map(q=>q.tri)));
  }
});
test('saisons neutres, états lumineux, vent et repli déterministe',()=>{
  const api=charger();for(const niveau of [0,1]){
    const o={graine:46,niveau};const h=hash(api.creer(o));for(const saison of saisons)assert.equal(hash(api.creer({...o,saison})),h);
    for(const vent of [NaN,Infinity,-Infinity,null,'1'])assert.equal(hash(api.creer({...o,vent})),h);
    assert.equal(hash(api.creer({...o,vent:10})),hash(api.creer({...o,vent:1})));assert.notEqual(hash(api.creer({...o,vent:1})),h);
    assert.notEqual(hash(api.creer({...o,allumee:false})),h);
    assert.notEqual(hash(api.creer({...o,graine:47})),h);
  }
});
test('LOD : ancrages et neuf suspensions conservés aux mêmes positions',()=>{
  const api=charger();for(const graine of graines){
    const a=api.creer({graine,vent:.7}),b=api.creer({graine,vent:.7,niveau:1});
    const A=trouver(a,'douilles').tri,B=trouver(b,'douilles').tri;
    assert.equal(A.length,17*40);assert.equal(B.length,9*12);
    for(let i=0;i<9;i++)assert.equal(hash(A[i*2*40+30][0]),hash(B[i*12+6][0]));
    assert.ok(compte(b)<compte(a));
  }
});
test('déterminisme inter-VM, options immuables et aucun tableau partagé',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau,vent:-.4}),x=a.creer(o),y=b.creer(o),h=hash(y);
    assert.equal(hash(x),h);a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);
    x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(y),h);assert.equal(hash(a.creer(o)),h);
  }
});
