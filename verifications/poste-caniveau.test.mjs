import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/caniveau.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/caniveau.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,95,20261214,-17,0xffffffff,'caniveau',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=nom=>()=>{throw Error('interdit '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),require:interdit('require')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['caniveau','temoin']);
  return {poste:c.BITUME.poste.caniveau,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste.caniveau.creer(o)',c,{timeout:2000});}finally{delete c.o;}}};
}
function volumes(p){
  const edges=new Map(),ids=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const vertex=v=>{const key=JSON.stringify(v);if(!ids.has(key))ids.set(key,ids.size);return ids.get(key);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(vertex);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],key=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);
    if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const [key,e] of edges){assert.equal(e.length,2,p.nom+' arête fermée '+key);assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const sums=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!sums.has(k))sums.set(k,{o:t[0],v:0});const q=sums.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of sums.values())assert.ok(v>0,p.nom+' volume extérieur');
  return sums.size;
}
function verifier(ps,niveau,saison){
  assert.ok(ps.length>0&&ps.length<=14);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of ps){assert.match(p.nom,/^poste-caniveau-.+$/);assert.equal(p.groupe,'caniveau');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7,23,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      const a=t[i];assert.equal(a.length,3);assert.ok(a.every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],a[j]);max[j]=Math.max(max[j],a[j]);}}else assert.ok(Math.abs(Math.hypot(...a)-1)<1e-6);
    }const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' aire');for(const nn of ns)assert.ok(dot(f,nn)/aire>1e-8,p.nom+' normale extérieure');if(ns[0].some((x,i)=>Math.abs(x-ns[1][i])>1e-5))lisses++;}
    const composants=volumes(p);if(p.nom.endsWith('barreaux-fonte'))assert.equal(composants,niveau===1?7:15);
  }
  assert.ok(lisses>0);assert.ok(n<=(niveau===1?300:2800));assert.equal(n,niveau===1?300:saison==='automne'?2704:saison==='hiver'?2572:2500);
  assert.equal(min[0],-2);assert.equal(max[0],2);assert.equal(min[1],0);assert.ok(max[1]>=.25&&max[1]<.26);assert.equal(min[2],-.36);assert.equal(max[2],.36);
  for(const suffixe of ['beton','cadre-fonte','barreaux-fonte','mousse-sombre','mousse-claire','feuilles-0','feuilles-1','limon-humide'])assert.ok(noms.has('poste-caniveau-'+suffixe));
}
const piece=(ps,nom)=>ps.find(p=>p.nom==='poste-caniveau-'+nom);
const profil=(ps,x)=>[...new Set(piece(ps,'beton').tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1))))].sort();

test('caniveau : module autonome et placement raccordable',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.raccord,4);assert.equal(poste.placement.pas,4);assert.equal(poste.placement.rayon,.36);assert.equal(poste.placement.souplesse,0);assert.ok(poste.placement.recul[0]>=0&&poste.placement.recul[1]>=poste.placement.recul[0]);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|Date|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0,'automne');
});
for(const niveau of [0,1])test('caniveau : géométrie, volumes, saisons et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau,saison);
});
test('caniveau : raccord exact entre graines, saisons et LOD',()=>{
  const {creer}=charger();const a=creer(),reference=profil(a,-2);assert.equal(reference.length,28);assert.deepEqual(profil(a,2),reference);
  for(const niveau of [0,1])for(const graine of graines)for(const saison of saisons){const ps=creer({graine,niveau,saison});assert.deepEqual(profil(ps,-2),reference);assert.deepEqual(profil(ps,2),reference);assert.equal(hash(piece(ps,'beton')),hash(piece(a,'beton')));for(const p of ps.filter(p=>p.nom!=='poste-caniveau-beton'))for(const t of p.tri)for(const v of t.slice(0,3))assert.ok(Math.abs(v[0])<2);}
});
test('caniveau : vraie grille ajourée, feuillage saisonnier, graines distinctes',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const ps=creer({niveau}),barres=piece(ps,'barreaux-fonte');const nb=niveau===1?7:15,taille=barres.tri.length/nb;
    const intervalles=Array.from({length:nb},(_,i)=>{const xs=barres.tri.slice(i*taille,(i+1)*taille).flatMap(t=>t.slice(0,3).map(v=>v[0]));return [Math.min(...xs),Math.max(...xs)];});for(let i=1;i<nb;i++)assert.ok(intervalles[i][0]-intervalles[i-1][1]>.01);
    assert.equal(new Set(saisons.map(saison=>hash(piece(creer({niveau,saison}),'feuilles-0').couleur))).size,4);
    assert.equal(new Set(graines.map(graine=>hash(creer({niveau,graine}).map(p=>p.tri)))).size,graines.length);
  }
});
test('caniveau : déterminisme, options invalides et isolation des tableaux',()=>{
  const a=charger(),b=charger();const defaut=hash(a.creer());for(const o of [undefined,null,0,false,'',{}])assert.equal(hash(a.creer(o)),defaut);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),defaut);
  for(const niveau of [undefined,null,0,-1,2,'1',NaN])assert.equal(hash(a.creer({niveau})),defaut);
  assert.equal(hash(a.creer({saison:'inconnue'})),defaut);
  for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({niveau,graine,saison:'hiver'}),p=a.creer(o),h=hash(p);a.creer({graine:12});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].couleur[0]=10;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;assert.equal(hash(a.creer(o)),h);}
});
