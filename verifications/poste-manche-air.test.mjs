import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/manche-air.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/manche-air.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger() {
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit},setTimeout:interdit,setInterval:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['manche-air','temoin']);
  return {placement:ctx.BITUME.poste['manche-air'].placement,creer(o){
    ctx.options=o;
    try{return vm.runInContext("BITUME.poste['manche-air'].creer(options)",ctx,{timeout:2000});}
    finally{delete ctx.options;}
  }};
}
function verifier(pieces,niveau,vent) {
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(), sommets=new Map(), aretes=new Map(), parents=[];
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  const tris=[];let lisses=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-manche-air-.+$/);assert.equal(p.groupe,'manche-air');
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([1.125,29.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const index=tris.length;tris.push(t);parents.push(index);
      const ids=[a,b,c].map(id);
      for(let j=0;j<3;j++) {
        const x=ids[j],y=ids[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y),sens=x<y?1:-1;
        if(!aretes.has(k))aretes.set(k,[]);
        const voisines=aretes.get(k);
        if(voisines.length)parents[racine(index)]=racine(voisines[0][0]);
        voisines.push([index,sens]);
      }
    }
  }
  // Les bandes sont des pièces différentes, mais l'enveloppe assemblée est fermée.
  for(const v of aretes.values()){assert.equal(v.length,2,'arête fermée');assert.equal(v[0][1]+v[1][1],0,'orientation cohérente');}
  const volumes=new Map();
  for(let i=0;i<tris.length;i++) {
    const r=racine(i),t=tris[i];if(!volumes.has(r))volumes.set(r,{origine:t[0],v:0});
    const o=volumes.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,o.origine));o.v+=dot(a,cross(b,c))/6;
  }
  for(const o of volumes.values())assert.ok(o.v>0,'volume orienté vers extérieur');
  assert.ok(lisses>0);
  assert.ok(tris.length<=(niveau===1?400:2600));
  assert.equal(min[1],0);assert.equal(max[1],6);
  assert.ok(min[0]>=-.2&&max[0]<2.9&&min[2]>=-.5&&max[2]<=.5);
  assert.ok(noms.has('poste-manche-air-rouge')&&noms.has('poste-manche-air-blanc'));
  const tissu=pieces.filter(p=>p.mat===29.125);
  const points=tissu.flatMap(p=>p.tri.flatMap(t=>t.slice(0,3)));
  const xmax=Math.max(...points.map(p=>p[0])),ymin=Math.min(...points.map(p=>p[1]));
  if(vent===0){assert.ok(xmax<1.85&&ymin<4.1,'manche tombante');}
  if(vent===1){assert.ok(xmax>2.55&&ymin>5.1,'manche gonflée et presque horizontale');}
  return tris.length;
}
test('module autonome, placement et limite de taille',()=>{
  const {placement,creer}=charger();
  assert.ok(Buffer.byteLength(source)<=14000);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);
  assert.ok(placement.pas>0&&placement.rayon>=2.7&&placement.souplesse>=0&&placement.souplesse<=1);
  assert.equal(placement.raccord,0);verifier(creer(),0,.45);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes, budget LOD '+niveau,()=>{
  const {creer}=charger();
  for(const graine of [0,6,-17,0xffffffff,'rafale',''])for(const vent of [0,.15,.5,.85,1])
    assert.equal(verifier(creer({niveau,vent,graine}),niveau,vent),niveau?396:2584);
});
test('vent continu, gonflement progressif et bornes',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]) {
    const empreinte=vent=>hash(creer({niveau,vent}));
    assert.equal(empreinte(-1),empreinte(0));assert.equal(empreinte(2),empreinte(1));
    assert.equal(empreinte(NaN),empreinte(.45));assert.equal(empreinte(Infinity),empreinte(.45));
    assert.notEqual(empreinte(0),empreinte(1));
    const fin=vent=>{const p=creer({niveau,vent}).filter(p=>p.mat===29.125);
      return Math.max(...p.flatMap(p=>p.tri.flatMap(t=>t.slice(0,3).map(v=>v[0]))));};
    let x=fin(0);
    for(let i=1;i<=20;i++){const y=fin(i/20);assert.ok(y>=x-.005&&y-x<.2);x=y;}
  }
});
test('déterminisme, graines, saisons sans effet sur le tissu, options et créations indépendantes',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) {
    const o=Object.freeze({niveau,vent:.6,graine:'vent'}),h=hash(a.creer(o));
    a.creer({niveau:1-niveau,vent:0,graine:0});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison})),h);
    const p=a.creer(o);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
  }
  assert.equal(hash(a.creer(null)),hash(a.creer()));assert.equal(hash(a.creer({})),hash(a.creer()));
  assert.equal(hash(a.creer({niveau:'1'})),hash(a.creer()));
});
