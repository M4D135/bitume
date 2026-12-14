import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/gouttes-verre.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const S=Math.sin(Math.PI/9),C=Math.cos(Math.PI/9);
const local=p=>[p[2],-S*p[0]+C*p[1],C*p[0]+S*p[1]];
const graines=[0,1,46,20261214,-17,0xffffffff,'pluie','',NaN,Infinity,null];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin}},Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['gouttes-verre','temoin']);
  return ctx.BITUME.poste['gouttes-verre'];
}
function composantes(piece){
  const aretes=new Map(),p=piece.tri.map((_,i)=>i);
  const racine=i=>{while(p[i]!==i){p[i]=p[p[i]];i=p[i];}return i;};
  for(const [i,t] of piece.tri.entries()){
    const ids=t.slice(0,3).map(v=>JSON.stringify(v));
    for(let k=0;k<3;k++){
      const a=ids[k],b=ids[(k+1)%3],cle=a<b?a+'|'+b:b+'|'+a,sgn=a<b?1:-1;
      if(!aretes.has(cle))aretes.set(cle,[]);
      const liste=aretes.get(cle);if(liste.length)p[racine(i)]=racine(liste[0][0]);liste.push([i,sgn]);
    }
  }
  for(const a of aretes.values()){assert.equal(a.length,2,'volume fermé');assert.equal(a[0][1]+a[1][1],0,'arête orientée');}
  const groupes=new Map();
  piece.tri.forEach((t,i)=>{const k=racine(i);if(!groupes.has(k))groupes.set(k,[]);groupes.get(k).push(t);});
  return [...groupes.values()].map(g=>{
    const origine=g[0][0];let volume=0;
    for(const t of g){const [a,b,c]=t.slice(0,3).map(x=>sub(x,origine));volume+=dot(a,cross(b,c))/6;}
    assert.ok(volume>0,'volume orienté vers extérieur');
    const v=g.flatMap(t=>t.slice(0,3).map(local));
    const min=[0,1,2].map(i=>Math.min(...v.map(p=>p[i]))),max=[0,1,2].map(i=>Math.max(...v.map(p=>p[i])));
    return {min,max};
  });
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,2);let n=0,lisses=0;
  for(const piece of pieces){
    assert.match(piece.nom,/^poste-gouttes-verre-/);assert.equal(piece.groupe,'gouttes-verre');assert.ok([16,17].includes(piece.mat));
    assert.equal(piece.couleur.length,3);assert.ok(piece.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    n+=piece.tri.length;
    for(const t of piece.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      assert.ok(t.slice(0,3).every(v=>v[1]>=-1e-10));
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7);assert.ok(dot(f,v)/a>0,'normale extérieure');}
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-7))lisses++;
    }
  }
  assert.ok(lisses>0);assert.ok(n<=(niveau===1?200:1800));
  const plaque=composantes(pieces[0]);assert.equal(plaque.length,1);
  for(const [i,d] of [[0,.3],[1,.2],[2,.002]])assert.ok(Math.abs(plaque[0].max[i]-plaque[0].min[i]-d)<1e-9);
  const gouttes=composantes(pieces[1]);assert.ok(gouttes.length>=12&&gouttes.length<=40);
  for(const {min,max} of gouttes){
    assert.ok(min[0]>=-.15&&max[0]<=.15&&min[1]>=0&&max[1]<=.2);
    assert.ok(Math.abs(min[2]-.002025)<1e-9&&max[2]<=.006);
    const taille=Math.max(max[0]-min[0],max[1]-min[1]);assert.ok(taille>=.0017&&taille<=.007,'diamètre échantillonné, tolérance polygonale');
  }
  return {n,gouttes};
}
test('enveloppe autonome, placement et limite de taille',()=>{
  const b=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(b.placement.raccord,0);assert.equal(b.placement.souplesse,0);assert.ok(b.placement.rayon>=.18);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/Math\.random|\bDate\b|\bfetch\b|\bdocument\b/);
});
for(const niveau of [0,1])test('maillages, normales, cotes, volumes et budget LOD '+niveau,()=>{
  const b=charger();for(const graine of graines)for(const temps of [0,17,1000000000])verifier(b.creer({graine,niveau,temps}),niveau);
});
test('déterminisme, saisons neutres, repli et absence de mutation',()=>{
  const b=charger(),c=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau,temps:14}),a=hash(b.creer(o));
    for(const saison of saisons)assert.equal(hash(b.creer({...o,saison,vent:1})),a);
    assert.equal(hash(c.creer(o)),a);assert.equal(hash(b.creer(o)),a);
  }
  for(const graine of [null,NaN,Infinity,undefined,{}])assert.equal(hash(b.creer({graine})),hash(b.creer()));
  assert.equal(hash(b.creer({temps:NaN})),hash(b.creer()));assert.notEqual(hash(b.creer({graine:1})),hash(b.creer({graine:2})));
  const a=b.creer(),h=hash(b.creer());a[0].tri[0][0][0]=42;assert.equal(hash(b.creer()),h);
});
test('coulures descendantes, vitesse bornée, pas de dérive latérale',()=>{
  const b=charger();const a=verifier(b.creer({graine:46}),0).gouttes,z=verifier(b.creer({graine:46,temps:1}),0).gouttes;
  assert.equal(a.length,z.length);
  for(let i=0;i<a.length;i++){assert.ok(Math.abs(a[i].min[0]-z[i].min[0])<1e-10);const d=a[i].min[1]-z[i].min[1];assert.ok(d>=.00012-1e-10&&d<=.00067+1e-10);}
});
test('réfraction : centre fixe, fond lointain inversé, symétrie, domaine',()=>{
  const b=charger();assert.deepEqual(Array.from(b.refracter()),[0,0]);assert.equal(b.refracter({u:.01}),null);
  const p=b.refracter({u:.0005,v:.0003}),q=b.refracter({u:-.0005,v:-.0003});assert.ok(p[0]<0&&p[1]<0&&p.every(Number.isFinite));assert.ok(p.every((x,i)=>Math.abs(x+q[i])<1e-12));
  assert.ok(b.refracter({u:.0005,distance:0})[0]>0);assert.deepEqual(Array.from(b.refracter({u:NaN,v:Infinity})),[0,0]);
});
