import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='camera-bord-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,429,20261214,-17,0x7fffffff,0xffffffff,'piste','caméra',''];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compte=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:c.BITUME.poste[nom].placement,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["camera-bord-b"].creer(o)',c,{timeout:2000});}finally{delete c.o;}}};
}
// Vérifie la fermeture et l'orientation de chaque composante, y compris le capot annulaire.
function volumes(piece){
  const edges=new Map(),vertices=new Map(),par=piece.tri.map((_,i)=>i);
  function root(i){while(par[i]!==i){par[i]=par[par[i]];i=par[i];}return i;}
  function id(v){const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)par[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : sens opposés');}
  const v=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],s:0});const q=v.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,piece.nom+' : volume extérieur positif');
}
function verifier(pieces,niveau,rayon){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=7);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-camera-bord-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);for(let i=0;i<6;i++){
        const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'NaN/infini');
        if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}assert.ok(Math.hypot(v[0],v[2])<=rayon+1e-8);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');
      }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,'triangle non dégénéré');
      for(const v of t.slice(3))assert.ok(dot(v,n)/a>1e-8,'normale du côté de la face');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }volumes(p);
  }
  for(const k of ['housse','capot','verre','cable','carbone','pieds','boitier'])assert.ok(noms.has('poste-'+nom+'-'+k));
  assert.ok(lisses>0);assert.ok(compte(pieces)<=(niveau?500:3500));
  assert.ok(Math.abs(min[1])<1e-8,'sol y=0');assert.ok(max[1]>=1.64&&max[1]<=1.74,'hauteur 1,70 m');
  assert.ok(max[0]-min[0]>1.15&&max[0]-min[0]<1.5,'emprise longitudinale');assert.ok(max[2]-min[2]>.95&&max[2]-min[2]<1.3,'emprise latérale');
}
test('registre autonome, taille et placement',()=>{
  const {placement:p,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|WebSocket|Image|require|import|export)\b|Math\s*\.\s*random/);
  assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>2*p.rayon);assert.equal(p.raccord,0);assert.equal(p.souplesse,0);verifier(creer(),0,p.rayon);
});
for(const niveau of [0,1])test('normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer,placement}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau,placement.rayon);
});
test('déterminisme, saisons invariantes (objet non végétal), graines et LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const variantes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);variantes.add(h);a.creer({graine:42,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.6})),h);
    }assert.equal(variantes.size,graines.length);
  }assert.ok(compte(a.creer({niveau:1}))<compte(a.creer({niveau:0})));
});
test('replis hors domaine et créations indépendantes',()=>{
  const {creer}=charger(),def=hash(creer());for(const o of [null,false,0,'camera',{},undefined])assert.equal(hash(creer(o)),def);
  for(const graine of [null,undefined,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),def);
  for(const niveau of [null,-1,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),def);
  const a=creer(),b=creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),def);assert.equal(hash(creer()),def);
});
