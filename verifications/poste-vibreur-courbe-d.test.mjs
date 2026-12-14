import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='vibreur-courbe-d';
const source=readFileSync(new URL('../src/poste/vibreur-courbe-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/vibreur-courbe-d.js'});
const graines=[0,1,564,20261214,-17,0x7fffffff,0xffffffff,'bitume','',NaN];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    performance:{now:interdit},fetch:interdit,Image:interdit,require:interdit,document:undefined,
    XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {poste:contexte.BITUME.poste[nom],creer(options){
    contexte.o=options;
    try{return vm.runInContext("BITUME.poste['vibreur-courbe-d'].creer(o)",contexte,{timeout:3000});}
    finally{delete contexte.o;}
  }};
}
function verifierVolumes(piece){
  const aretes=new Map(),parents=piece.tri.map((_,i)=>i),ids=new Map();
  function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function sommet(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const l=aretes.get(k);if(l.length)parents[racine(i)]=racine(l[0][0]);l.push([i,a<b?1:-1]);
    }
  });
  for(const l of aretes.values()){assert.equal(l.length,2,piece.nom+' : arête fermée');assert.equal(l[0][1]+l[1][1],0,piece.nom+' : arête orientée');}
  const volumes=new Map();
  piece.tri.forEach((tri,i)=>{const k=racine(i);if(!volumes.has(k))volumes.set(k,{o:tri[0],v:0});
    const t=volumes.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,t.o));t.v+=dot(a,cross(b,c))/6;});
  for(const t of volumes.values())assert.ok(t.v>0,piece.nom+' : volume extérieur');
  return volumes.size;
}
function verifier(pieces,niveau){
  const noms=new Set(),mats=new Set();let nb=0,lisses=0,mini=Infinity,maxi=-Infinity,rmin=Infinity,rmax=-Infinity,smin=Infinity,smax=-Infinity;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-vibreur-courbe-d-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([23,18.125,7.25].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){proche(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/aire>0,p.nom+' : normale extérieure');}
      if(ns[0].some((x,i)=>Math.abs(x-ns[1][i])>1e-5))lisses++;
      for(const [x,y,z] of [a,b,c]){
        mini=Math.min(mini,y);maxi=Math.max(maxi,y);
        if(p.nom.endsWith('-beton')){
          const r=Math.hypot(x,12-z),s=12*Math.atan2(x,12-z);
          rmin=Math.min(rmin,r);rmax=Math.max(rmax,r);smin=Math.min(smin,s);smax=Math.max(smax,s);
        }
      }
    }
    const volumes=verifierVolumes(p);if(p.nom.endsWith('-beton'))assert.equal(volumes,6,'six blocs indépendants');
  }
  proche(mini,0);assert.ok(maxi>.10&&maxi<.13);
  proche(rmin,11.55,.002);proche(rmax,12.45,.002);proche(smin,-2);proche(smax,2);
  assert.ok(nb<=(niveau===1?700:4500));assert.ok(lisses>0);assert.ok(mats.has(23)&&mats.has(18.125));
  if(niveau===0)assert.ok(mats.has(7.25));
  return nb;
}
test('module autonome, placement et taille du fichier',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(poste.placement.pas,4);assert.equal(poste.placement.raccord,4);assert.equal(poste.placement.souplesse,0);
  assert.ok(poste.placement.rayon>=2&&poste.placement.recul[0]>=0);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('saisons et vent sans effet sur le béton, déterminisme entre VM',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of [0,564,'bitume']){
    const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),ref);
    assert.equal(hash(b.creer(o)),ref);assert.notEqual(hash(a.creer({graine:47,niveau})),ref);
  }
});
test('repli des valeurs invalides et indépendance des tableaux',()=>{
  const {creer}=charger();const ref=hash(creer());
  for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),ref);
  for(const niveau of [undefined,null,-1,2,'1',NaN])assert.equal(hash(creer({niveau})),ref);
  const a=creer(),b=creer();a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
  assert.equal(hash(b),ref);assert.equal(hash(creer()),ref);
});
