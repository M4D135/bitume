import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/toast-message.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/toast-message.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,String(a)+" != "+String(b));
function charger(){
  const interdit=()=>{throw Error('dependance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({});
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,document:undefined,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['temoin','toast-message']);
  return ctx.BITUME.poste['toast-message'];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-toast-message-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'toast-message');assert.ok([1.125,17,16].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const edges=new Map();let vol=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom);vol+=dot(a,cross(b,c))/6;
      for(const v of ns){near(Math.hypot(...v),1);assert.ok(dot(v,n)>aire*1e-8,p.nom);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      for(let i=0;i<3;i++){
        const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),key=a<b?a+'|'+b:b+'|'+a;
        const e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);
      }
    }
    for(const [nb,sens] of edges.values()){assert.equal(nb,2,p.nom);assert.equal(sens,0,p.nom);}
    assert.ok(vol>0,p.nom+' : volume oriente');
  }
  near(min[1],0);near(max[1],.025);near(min[2],-.05);near(max[2],.05);near(min[0],0);
  assert.ok(max[0]>.005&&max[0]<.006);assert.ok(lisses>0);
  assert.ok(total<=(niveau===1?80:600));assert.equal(total,niveau===1?76:584);
  assert.ok(noms.has('poste-toast-message-icone'));
}
test('module autonome et placement',()=>{
  const m=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(m.placement)),{recul:[0,0],pas:.12,souplesse:0,rayon:.056,raccord:0});
  assert.doesNotMatch(source,/\b(?:Math\.random|Date|fetch|document|window|require)\b/);
});
for(const niveau of [0,1])test('volumes, cotes, normales, budget LOD '+niveau,()=>verifier(charger().creer({niveau}),niveau));
test('determinisme, quatre saisons et options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const attendu=hash(a.creer({niveau}));
    for(const saison of ['printemps','ete','automne','hiver',null])for(const graine of [0,1,-17,'toast',NaN,Infinity]){
      const o=Object.freeze({niveau,saison,graine,vent:NaN});
      assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
    }
    const p=a.creer({niveau});p[0].tri[0][0][0]=42;p[0].couleur[0]=42;
    assert.equal(hash(a.creer({niveau})),attendu);
  }
  for(const o of [undefined,null,NaN,{},'1',{niveau:NaN},{niveau:'1'}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
test('entree 200 ms, sortie 3 s, opacite continue et tampon reutilisable',()=>{
  const {etat}=charger(),s={};assert.equal(etat(0,s),s);
  near(s.decalageY,.03);near(s.opacite,1);assert.equal(s.visible,true);
  near(etat(100,s).decalageY,.00375);near(etat(200,s).decalageY,0);
  near(etat(2700,s).opacite,1);near(etat(2850,s).opacite,.5);
  near(etat(3000,s).opacite,0);assert.equal(s.visible,false);
  near(etat(-1,s).opacite,0);assert.equal(s.visible,false);
  let y=Infinity,alpha=1;
  for(let t=0;t<=3200;t++){
    const r=etat(t,s);assert.ok(r.decalageY>=0&&r.decalageY<=y);assert.ok(r.opacite>=0&&r.opacite<=alpha);
    y=r.decalageY;alpha=r.opacite;
  }
  for(const t of [NaN,Infinity,undefined,null]){const r=etat(t,s);assert.ok(Number.isFinite(r.decalageY)&&Number.isFinite(r.opacite));}
});
