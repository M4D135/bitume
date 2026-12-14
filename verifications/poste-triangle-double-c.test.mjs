import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='triangle-double-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,490,20261214,-17,0xffffffff,'suspension',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:c.BITUME.poste[nom],creer(options){c.options=options;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,c,{timeout:2000});}finally{delete c.options;}}};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=8&&pieces.length<=14);
  const noms=new Set(), min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,17,1.125,1.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map(), points=new Map(), parents=p.tri.map((_,i)=>i);
    const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const id=v=>{const cle=JSON.stringify(v);if(!points.has(cle))points.set(cle,points.size);return points.get(cle);};
    assert.ok(p.tri.length);total+=p.tri.length;
    p.tri.forEach((tri,i)=>{
      assert.equal(tri.length,6);
      tri.forEach((v,j)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(j<3)v.forEach((n,k)=>{min[k]=Math.min(min[k],n);max[k]=Math.max(max[k],n);});else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);});
      const [a,b,c,...ns]=tri, f=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...f);
      assert.ok(aire>1e-12);for(const n of ns)assert.ok(dot(f,n)/aire>1e-8);
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-6))lisses++;
      const ids=[a,b,c].map(id);
      for(let j=0;j<3;j++){
        const u=ids[j],v=ids[(j+1)%3],cle=Math.min(u,v)+','+Math.max(u,v);
        if(!aretes.has(cle))aretes.set(cle,[]);
        const l=aretes.get(cle);if(l.length)parents[racine(i)]=racine(l[0][0]);l.push([i,u<v?1:-1]);
      }
    });
    for(const l of aretes.values()){assert.equal(l.length,2,'volume fermé');assert.equal(l[0][1]+l[1][1],0,'arête orientée');}
    const volumes=new Map();p.tri.forEach(([a,b,c],i)=>{const k=racine(i);if(!volumes.has(k))volumes.set(k,{o:a,v:0});const q=volumes.get(k);q.v+=dot(sub(a,q.o),cross(sub(b,q.o),sub(c,q.o)))/6;});
    for(const {v} of volumes.values())assert.ok(v>0,'volume orienté vers extérieur');
  }
  for(const suffixe of ['triangle-superieur','triangle-inferieur','biellette-poussee','rotules','porte-moyeu','fusee-moyeu'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?3800:600));
  assert.ok(Math.abs(max[2]-min[2]-.75)<1e-8);assert.ok(Math.abs(min[1])<1e-8);
  assert.ok(max[1]>.28&&max[1]<.36);assert.ok(max[0]-min[0]>.40&&max[0]-min[0]<.52);
  return total;
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.ok(Array.isArray(poste.placement.recul)&&poste.placement.recul.length===2);
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);
  assert.ok(poste.placement.pas>0&&poste.placement.rayon>=.45);
  assert.equal(hash(creer()),hash(creer({})));assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\b|\b(?:fetch|document|window|require|Image|XMLHttpRequest)\b/);
});
for(const niveau of [0,1])test('LOD '+niveau+' : NaN, normales, volumes, cotes et budget',()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, saisons sans effet mécanique, vent et options invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const options=Object.freeze({graine:490,niveau});const ref=hash(a.creer(options));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...options,saison,vent:1})),ref);
    a.creer({graine:1,niveau:1-niveau});assert.equal(hash(a.creer(options)),ref);assert.equal(hash(b.creer(options)),ref);
    assert.notEqual(hash(a.creer({graine:1,niveau})),ref);
    const x=a.creer(options);x[0].couleur[0]=1;x[0].tri[0][0][0]=42;assert.equal(hash(a.creer(options)),ref);
  }
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{}])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const options of [null,false,1,'invalide'])assert.equal(hash(a.creer(options)),hash(a.creer()));
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));
});
