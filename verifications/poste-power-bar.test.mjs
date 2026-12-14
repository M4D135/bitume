import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/power-bar.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/power-bar.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,document:undefined,require:interdit,performance:{now:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['power-bar','temoin']);
  return ctx.BITUME.poste['power-bar'];
}
const segments=p=>p.filter(x=>x.nom.startsWith('poste-power-bar-segment-'));
const compter=p=>p.reduce((n,x)=>n+x.tri.length,0);
function boite(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){
    min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);
  }
  return {min,max};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14);assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  assert.equal(compter(pieces),niveau===0?1196:144);
  assert.ok(compter(pieces)<=(niveau===0?1200:150));
  let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-power-bar-.+$/);assert.equal(p.groupe,'power-bar');
    assert.ok([7,7.375,16,17,1.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map(),origine=p.tri[0][0];let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);assert.ok(t.every(v=>v.length===3&&v.every(Number.isFinite)));
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');}
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
      volume+=dot(sub(a,origine),cross(sub(b,origine),sub(c,origine)))/6;
      for(let j=0;j<3;j++){
        const u=JSON.stringify(t[j]),v=JSON.stringify(t[(j+1)%3]),cle=u<v?u+'|'+v:v+'|'+u;
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(cle,e);
      }
    }
    assert.ok(volume>0,'volume orienté vers extérieur');
    for(const e of aretes.values())assert.deepEqual(e,[2,0],'arête fermée et orientée');
  }
  if(niveau===0)assert.ok(lisses>0,'normales interpolées sur les chanfreins');
  const {min,max}=boite(pieces);
  assert.ok(Math.abs(min[1])<1e-10);assert.ok(Math.abs(max[1]-.08)<1e-10);
  assert.ok(Math.abs(min[2]+.006)<1e-10);assert.ok(Math.abs(max[2]-.006)<1e-10);
  assert.ok(max[0]-min[0]<.006);
  const seg=segments(pieces);assert.equal(seg.length,10);
  for(let i=0;i<10;i++){
    assert.equal(seg[i].nom,'poste-power-bar-segment-'+i);
    if(i>0)assert.ok(boite([seg[i]]).min[1]>boite([seg[i-1]]).max[1]);
  }
}
test('module autonome, taille et placement',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);
  assert.ok(p.placement.pas>=.012&&p.placement.rayon>=.04);
  assert.ok(p.placement.recul.every(Number.isFinite));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\.random/);
});
for(const niveau of [0,1]){
  test('géométrie, cotes et budget LOD '+niveau,()=>{
    const p=charger();for(const puissance of [0,.46,1,NaN])verifier(p.creer({niveau,puissance,temps:.25}),niveau);
  });
  test('remplissage, impulsion rouge et actualisation LOD '+niveau,()=>{
    const p=charger(),pieces=p.creer({niveau,puissance:0}),seg=segments(pieces),off=seg.map(s=>s.couleur[0]);
    const geo=hash(pieces.map(x=>x.tri)),refs=seg.map(x=>x.couleur);
    for(let i=0;i<=10;i++){
      assert.equal(p.actualiser(pieces,{puissance:i/10,temps:0}),pieces);
      for(let j=0;j<10;j++)assert.equal(seg[j].couleur[0]>off[j]+.1,j<i);
    }
    const haut=seg[9].couleur[0],ambre=seg[8].couleur[0];
    assert.ok(seg[9].couleur[1]<.05&&seg[9].couleur[0]>.9);
    p.actualiser(pieces,{puissance:1,temps:.25});assert.ok(seg[9].couleur[0]<haut-.4);assert.equal(seg[8].couleur[0],ambre);
    p.actualiser(pieces,{puissance:1,temps:.5});assert.equal(seg[9].couleur[0],haut);
    p.actualiser(pieces,{puissance:.46,temps:0});assert.ok(seg[4].couleur[0]>off[4]&&seg[4].couleur[0]<ambre);
    assert.equal(hash(pieces.map(x=>x.tri)),geo);seg.forEach((s,i)=>assert.equal(s.couleur,refs[i]));
    assert.equal(hash(pieces),hash(p.creer({niveau,puissance:.46,temps:0})));
  });
  test('déterminisme, saisons, options invalides LOD '+niveau,()=>{
    const p=charger(),q=charger(),options=Object.freeze({niveau,puissance:.72,temps:1.75}),h=hash(p.creer(options));
    for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,1,-17,NaN,'poste']){
      assert.equal(hash(p.creer({...options,saison,graine,vent:1})),h);
      assert.equal(hash(q.creer({...options,saison,graine})),h);
    }
    assert.equal(hash(p.creer({niveau,puissance:NaN,temps:Infinity})),hash(p.creer({niveau})));
    assert.equal(hash(p.creer({niveau,puissance:-1})),hash(p.creer({niveau,puissance:0})));
    assert.equal(hash(p.creer({niveau,puissance:2})),hash(p.creer({niveau,puissance:1})));
    const a=p.creer(options),b=p.creer(options);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;
    assert.equal(hash(b),h);assert.equal(hash(p.creer(options)),h);
  });
}
