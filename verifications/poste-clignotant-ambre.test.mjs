import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/clignotant-ambre.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/clignotant-ambre.js'});
const NOM='clignotant-ambre';
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const interdit=()=>{throw new Error('Dépendance interdite');};
function charger(){
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,
    fetch:interdit,require:interdit,Image:interdit,WebSocket:interdit,setTimeout:interdit,
    setInterval:interdit,performance:{now:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[NOM,'temoin']);
  return ctx.BITUME.poste[NOM];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-clignotant-ambre-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,NOM);assert.ok([7.375,7.25,16,1.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map(),parents=p.tri.map((_,i)=>i),volumes=new Map();
    const root=i=>{while(parents[i]!==i)i=parents[i];return i;};
    assert.ok(p.tri.length>0);total+=p.tri.length;
    p.tri.forEach((tri,i)=>{
      assert.equal(tri.length,6);
      tri.forEach((v,j)=>{
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(j<3)v.forEach((x,k)=>{min[k]=Math.min(min[k],x);max[k]=Math.max(max[k],x);});
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);
      });
      const [a,b,c,na,nb,nc]=tri,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(face,n)/aire>1e-8,p.nom+' : normale intérieure');
      if(Math.hypot(...sub(na,nb))>1e-5||Math.hypot(...sub(na,nc))>1e-5)lisses++;
      const ids=[a,b,c].map(v=>JSON.stringify(v));
      for(let j=0;j<3;j++){
        const u=ids[j],v=ids[(j+1)%3],cle=u<v?u+'|'+v:v+'|'+u,sens=u<v?1:-1;
        if(!aretes.has(cle))aretes.set(cle,[]);
        const liste=aretes.get(cle);if(liste.length)parents[root(i)]=root(liste[0][0]);liste.push([i,sens]);
      }
    });
    for(const a of aretes.values()){assert.equal(a.length,2,p.nom+' : arête ouverte');assert.equal(a[0][1]+a[1][1],0);}
    p.tri.forEach(([a,b,c],i)=>{const r=root(i);if(!volumes.has(r))volumes.set(r,{o:a,v:0});const q=volumes.get(r);q.v+=dot(sub(a,q.o),cross(sub(b,q.o),sub(c,q.o)))/6;});
    for(const q of volumes.values())assert.ok(q.v>0,p.nom+' : volume extérieur');
  }
  assert.equal(total,niveau===1?60:372);assert.ok(total<=(niveau===1?60:400));assert.ok(lisses>0);
  assert.ok(Math.abs(max[2]-min[2]-.06)<1e-9);assert.ok(Math.abs(max[1]-min[1]-.04)<1e-9);
  assert.ok(Math.abs(min[1])<1e-9&&Math.abs(min[0]+.029)<1e-9&&max[0]>.009&&max[0]<.010);
  const trouver=n=>pieces.find(p=>p.nom==='poste-'+NOM+'-'+n);
  assert.ok(trouver('lentille')&&trouver('boitier')&&trouver('cosses'));
  if(niveau===0){assert.equal(trouver('prismes').tri.length,120);assert.ok(trouver('joint')&&trouver('isolants'));}
  const cosses=trouver('cosses').tri.flatMap(t=>t.slice(0,3));
  assert.ok(cosses.some(v=>v[0]<-.025&&v[2]<-.008)&&cosses.some(v=>v[0]<-.025&&v[2]>.008));
}

test('module autonome et placement',()=>{
  const p=charger();assert.equal(p.periode,.7);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.035);
  assert.equal(empreinte(p.creer()),empreinte(p.creer({})));assert.equal(empreinte(p.creer(null)),empreinte(p.creer()));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|require|Image|Date|WebSocket|setTimeout|setInterval)\b|\bMath\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, normales, cotes, saisons et budget niveau '+niveau,()=>{
  const p=charger();const attendu=empreinte(p.creer({niveau}));
  for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,46,-17,'ambre',NaN,Infinity]){
    const options=Object.freeze({niveau,saison,graine});const pieces=p.creer(options);verifier(pieces,niveau);
    assert.equal(empreinte(pieces),attendu,'pièce automobile invariante avec graine et saison');
  }
});
test('flash périodique 0,7 s et état éteint, géométrie inchangée',()=>{
  const p=charger();
  for(let n=-20;n<=20;n++)for(const [t,i] of [[0,1],[.1,1],[.349,1],[.35,0],[.5,0],[.699,0]])assert.equal(p.intensite(n*.7+t),i);
  for(const t of [NaN,Infinity,-Infinity,'0'])assert.equal(p.intensite(t),0);
  assert.equal(p.intensite(0,false),0);
  for(const niveau of [0,1]){
    const a=p.creer({niveau,temps:.1}),b=p.creer({niveau,temps:.5});verifier(a,niveau);verifier(b,niveau);
    assert.notEqual(empreinte(a),empreinte(b));assert.equal(empreinte(a.map(x=>x.tri)),empreinte(b.map(x=>x.tri)));
    for(let i=0;i<a.length;i++){if(a[i].mat===16)assert.ok(a[i].couleur[0]>b[i].couleur[0]);else assert.equal(empreinte(a[i]),empreinte(b[i]));}
    assert.equal(empreinte(b),empreinte(p.creer({niveau,actif:false})));
  }
});
test('déterminisme inter-VM, options invalides et tableaux indépendants',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({niveau,temps:.14,graine:123});const x=a.creer(o),y=b.creer(o),h=empreinte(y);
    assert.equal(empreinte(x),h);a.creer({niveau:1-niveau,temps:.5});assert.equal(empreinte(a.creer(o)),h);
    x[0].couleur[0]=10;x[0].tri[0][0][0]=10;x[0].tri[0][3][0]=10;
    assert.equal(empreinte(y),h);assert.equal(empreinte(a.creer(o)),h);
  }
  for(const niveau of [NaN,Infinity,'1',-1,2,null])assert.equal(empreinte(a.creer({niveau})),empreinte(a.creer()));
});
