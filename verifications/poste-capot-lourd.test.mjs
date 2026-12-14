import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/capot-lourd.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/capot-lourd.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'carbone',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,document:undefined,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste['capot-lourd'];
  assert.equal(typeof poste.creer,'function');
  return {poste,ctx,creer:options=>{ctx.options=options;try{return vm.runInContext("BITUME.poste['capot-lourd'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const aretes=new Map(),ids=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  function sommet(p){const cle=JSON.stringify(p);if(!ids.has(cle))ids.set(cle,ids.size);return ids.get(cle);}
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(sommet);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],cle=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!aretes.has(cle))aretes.set(cle,[]);const voisines=aretes.get(cle);if(voisines.length)parents[racine(i)]=racine(voisines[0][0]);voisines.push([i,sens]);
  }});
  for(const [cle,v] of aretes){assert.equal(v.length,2,piece.nom+' arête fermée '+cle);assert.equal(v[0][1]+v[1][1],0,piece.nom+' orientation');}
  const composantes=new Map();piece.tri.forEach((tri,i)=>{const r=racine(i);if(!composantes.has(r))composantes.set(r,{origine:tri[0],v:0});const c=composantes.get(r),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.origine));c.v+=dot(a,cross(b,d))/6;});
  for(const c of composantes.values())assert.ok(c.v>0,piece.nom+' volume positif');
}
const compte=p=>p.reduce((s,v)=>s+v.tri.length,0);
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);assert.ok(compte(pieces)<=(niveau?550:4800));
  for(const p of pieces){assert.match(p.nom,/^poste-capot-lourd-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'capot-lourd');assert.ok([7.125,7.375,1.125,1.25].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3)for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);
    }const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' triangle dégénéré');for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale extérieure');if(na.some((v,i)=>Math.abs(v-nb[i])>1e-6))lisses++;}
    volumes(p);
  }
  assert.ok(lisses>0);assert.ok(Math.abs(max[0]-min[0]-1.8)<1e-8);assert.ok(Math.abs(max[2]-min[2]-1.1)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]<.17);
  const peau=pieces.find(p=>p.nom.endsWith('peau-carbone'));assert.equal(peau.mat,7.125);
  for(const s of [-1,1]){
    const points=peau.tri.flatMap(t=>t.slice(0,3)).filter(([x,y,z])=>Math.abs(x-.14)<1e-8&&Math.abs(z-s*.253)<1e-8);
    assert.ok(points.length,'sommet de bulle');const base=.016+.024*(1-.46**2)+.011*(1-(.14/.9)**2);
    assert.ok(Math.abs(Math.max(...points.map(p=>p[1]))-base-.1)<1e-8,'saillie de 100 mm');
  }
  for(const [nom,signe] of [['charnieres-inox',1],['loquets-rapides',-1]]){
    const p=pieces.find(p=>p.nom.endsWith(nom));assert.equal(p.mat,1.125);const pts=p.tri.flatMap(t=>t.slice(0,3));assert.ok(pts.every(v=>v[0]*signe>.65));for(const s of [-1,1])assert.ok(pts.some(v=>v[2]*s>.35));
  }
}
test('module autonome, enveloppe et placement',()=>{const {poste,ctx,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['capot-lourd','temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=Math.hypot(.9,.55));assert.ok(poste.placement.pas>0);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);});
test('déterminisme, saisons sans effet, options non modifiées et repli',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({niveau,graine});const h=hash(a.creer(o));a.creer({niveau:1-niveau,graine:'autre'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);}for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));assert.ok(compte(a.creer({niveau:1}))<compte(a.creer()));});
test('créations indépendantes',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}});
