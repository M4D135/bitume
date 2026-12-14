import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';
const nom='vibreur-droit-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,379,20261214,-17,0x7fffffff,0xffffffff,'route','',NaN,Infinity,null];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('API interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  new vm.Script(source).runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['temoin',nom].sort());
  return ctx.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let nb=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,7.25,18.125,23].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    const aretes=new Map();let vol=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,'triangle degenere');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7);assert.ok(dot(v,n)>aire*1e-8,'normale opposee');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      vol+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const x=JSON.stringify(t[j]),y=JSON.stringify(t[(j+1)%3]),k=x<y?x+'|'+y:y+'|'+x;
        const pair=aretes.get(k)||[0,0];pair[0]++;pair[1]+=x<y?1:-1;aretes.set(k,pair);
      }
    }
    for(const [compte,sens] of aretes.values()){assert.equal(compte,2,'volume ouvert');assert.equal(sens,0,'orientation de bord');}
    assert.ok(vol>0,'volume inverse');
  }
  assert.ok(nb<=(niveau===1?500:3500));assert.ok(lisses>0);
  for(const [i,v] of [[0,-2],[1,0],[2,-.45]])assert.ok(Math.abs(min[i]-v)<1e-7);
  assert.ok(Math.abs(max[0]-2)<1e-7&&Math.abs(max[2]-.45)<1e-7);
  assert.ok(max[1]>.09&&max[1]<.14);
  return nb;
}
function profil(pieces,x){
  const s=new Set();for(const p of pieces)if(/-(?:rouge|blanc)\d?$/.test(p.nom))for(const t of p.tri)for(const v of t.slice(0,3))if(Math.abs(v[0]-x)<1e-10)s.add(JSON.stringify(v.slice(1)));
  return [...s].sort();
}
test('module autonome, taille et placement',()=>{
  const p=charger(),q=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(q.raccord,4);assert.equal(q.pas,4);assert.equal(q.souplesse,0);assert.ok(q.rayon>=Math.hypot(2,.45));
  assert.deepEqual(Array.from(q.recul),[0,0]);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|importScripts)\b|\bMath\s*\.\s*random/);
});
for(const niveau of [0,1])test('geometrie, volumes, normales, cotes, budget niveau '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('raccord exact a graines distinctes et pente vers z negatif',()=>{
  const p=charger();for(const niveau of [0,1]){
    const a=profil(p.creer({graine:1,niveau}),2),b=profil(p.creer({graine:'route',niveau}),-2);
    assert.ok(a.length>4);assert.deepEqual(a,b);
    const pts=a.map(JSON.parse).filter(v=>v[0]>.006);const h=z=>Math.max(...pts.filter(v=>Math.abs(v[1]-z)<1e-7).map(v=>v[0]));
    assert.ok(h(.45)>h(-.45)+.04);
  }
});
test('determinisme, variation des graines, saisons inertes (beton), LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'route',niveau}),ref=hash(a.creer(o));
    a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    assert.notEqual(hash(a.creer({graine:18,niveau})),ref);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),ref);
    const c=a.creer(o),d=a.creer(o);c[0].couleur[0]=99;c[0].tri[0][0][0]=99;assert.equal(hash(d),ref);assert.equal(hash(a.creer(o)),ref);
  }
  assert.equal(hash(a.creer()),hash(a.creer({})));assert.equal(hash(a.creer({graine:NaN})),hash(a.creer()));
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
