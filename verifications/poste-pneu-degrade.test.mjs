import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/pneu-degrade.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pneu-degrade.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,-17,226,20261214,0xffffffff,'pneu',''];
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),setTimeout:interdit('timer')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['pneu-degrade','temoin']);
  const module=ctx.BITUME.poste['pneu-degrade'];
  return {module,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['pneu-degrade'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  assert.ok(pieces.length>=4&&pieces.length<=14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-pneu-degrade-/);assert.equal(p.groupe,'pneu-degrade');
    assert.ok([7.25,1.125,29.125].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const edges=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);assert.ok(t.every(v=>v.length===3&&v.every(Number.isFinite)));
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);
      assert.ok(area>1e-12,p.nom+' : triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)>area*1e-8,p.nom+' : normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      for(let i=0;i<3;i++){
        const u=JSON.stringify(t[i]),v=JSON.stringify(t[(i+1)%3]),key=u<v?u+'|'+v:v+'|'+u;
        const e=edges.get(key)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(key,e);
      }
      volume+=dot(a,cross(b,c))/6;total++;
    }
    for(const [count,sens] of edges.values()){assert.equal(count,2,p.nom+' : arête ouverte');assert.equal(sens,0,p.nom+' : orientation arête');}
    assert.ok(volume>0,p.nom+' : volume orienté');
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?300:2400));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>.49&&max[1]<.57);
  assert.ok(max[0]-min[0]>.53&&max[0]-min[0]<.64);
  assert.ok(max[2]-min[2]>.17&&max[2]-min[2]<.31);
  const gomme=pieces.find(p=>p.nom.endsWith('gomme-affaissee')),jante=pieces.find(p=>p.nom.endsWith('jante-devoilee'));
  const textile=pieces.find(p=>p.nom.endsWith('carcasse-textile')),flap=pieces.find(p=>p.nom.endsWith('lambeau'));
  assert.ok(gomme&&jante&&textile&&flap);assert.equal(textile.mat,29.125);
  // Mesurer le secteur manquant sur les sommets du pneu, avec centre de jante mesuré.
  const jy=jante.tri.flatMap(t=>t.slice(0,3).map(v=>v[1]));const cy=(Math.max(...jy)+Math.min(...jy))/2;
  const ang=gomme.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]>0&&v[1]>cy).map(v=>Math.atan2(v[0],v[1]-cy)).sort((a,b)=>a-b);
  assert.ok(ang.some((v,i)=>i>0&&Math.abs((v-ang[i-1])*.30-.10)<1e-6),'coupe de 100 mm');
  return total;
}
test('module autonome et placement',()=>{
  const {module,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=module.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=.30);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|require|importScripts)\b/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans effet mécanique, repli et isolation',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hs=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);hs.add(h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.8})),h);
      assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
    }assert.equal(hs.size,graines.length);
    for(const graine of [null,NaN,Infinity,undefined,{}])assert.equal(hash(a.creer({graine,niveau})),hash(a.creer({niveau})));
  }
  assert.equal(hash(a.creer({niveau:NaN})),hash(a.creer()));
});
