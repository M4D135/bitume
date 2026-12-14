import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/oiseaux-poses.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/oiseaux-poses.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const poses=['pose','vol','plane','envol',{etat:'vol',phase:.25},{etat:'vol',phase:.75},Number.MAX_VALUE];
const graines=[0,1,-17,0xffffffff,129,'route','',20261214];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout'),WebSocket:interdit('WebSocket')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,poste:c.BITUME.poste['oiseaux-poses'],creer(options){c.options=options;try{return vm.runInContext("BITUME.poste['oiseaux-poses'].creer(options)",c,{timeout:2000});}finally{delete c.options;}}};
}
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w),s=v<w?1:-1;let e=aretes.get(k);if(!e){e=[];aretes.set(k,e);}if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,s]);}});
  for(const [k,e] of aretes){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const comps=new Map();piece.tri.forEach((t,i)=>{const k=racine(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const q=comps.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comps.values())assert.ok(q.v>0,piece.nom+' volume positif');
}
function verifier(pieces,niveau,pose){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  const groupes=Array.from({length:3},()=>({min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]}));
  for(const p of pieces){assert.match(p.nom,/^poste-oiseaux-poses-.+$/);assert.equal(p.groupe,'oiseaux-poses');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7,17,18.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(j>=3)assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);else{assert.ok(Math.hypot(v[0],v[2])<=2.5);for(let a=0;a<3;a++){min[a]=Math.min(min[a],v[a]);max[a]=Math.max(max[a],v[a]);}const i=Math.max(0,Math.min(2,Math.round(v[2]/1.48)+1));for(let a=0;a<3;a++){groupes[i].min[a]=Math.min(groupes[i].min[a],v[a]);groupes[i].max[a]=Math.max(groupes[i].max[a],v[a]);}}}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0]));const aire=Math.hypot(...face);assert.ok(aire>1e-12);for(const v of t.slice(3))assert.ok(dot(v,face)/aire>1e-8);if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;}
    volumes(p);
  }
  for(const nom of ['corneille','blanc','brun','gris','creme','oeil'])assert.ok(noms.has('poste-oiseaux-poses-'+nom));
  assert.ok(n<=(niveau===1?700:6000));assert.ok(lisses>0);assert.ok(max[0]-min[0]<1.6);assert.ok(max[2]-min[2]<4.6);assert.ok(max[1]<2.8);
  if(pose==='pose'){assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.3&&max[1]<.65);for(const g of groupes){assert.ok(Math.abs(g.min[1])<1e-8);assert.ok(g.max[2]-g.min[2]<.36);}}
  else{assert.ok(min[1]>.25);for(const g of groupes)assert.ok(g.max[2]-g.min[2]>.65);}
  return n;
}
test('oiseaux : module autonome, contrat placement et valeur par défaut',()=>{
  const {c,poste,creer}=charger();assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['oiseaux-poses','temoin']);assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.rayon,2.5);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.pas>0&&poste.placement.recul[0]<=poste.placement.recul[1]&&poste.placement.souplesse>=0&&poste.placement.souplesse<=1);
  assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
  assert.equal(hash(creer()),hash(creer({pose:'pose',saison:'automne'})));verifier(creer(),0,'pose');
});
for(const niveau of [0,1])test('oiseaux : géométrie, normales, volumes, cotes, poses et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const pose of poses)verifier(creer({graine,niveau,pose}),niveau,pose);
});
test('oiseaux : déterminisme, saisons, battement et simplification',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'route',niveau,pose:Object.freeze({etat:'vol',phase:.25})});const ref=hash(a.creer(o));a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    assert.notEqual(hash(a.creer({...o,graine:'autre'})),ref);assert.notEqual(hash(a.creer({...o,pose:{etat:'vol',phase:.75}})),ref);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison})),ref,'plumage adulte constant');
    const p=a.creer(o),q=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(q),ref);
  }
  for(const pose of poses){const compter=n=>a.creer({pose,niveau:n}).reduce((s,p)=>s+p.tri.length,0);assert.ok(compter(1)<compter(0));}
});
test('oiseaux : replis déterministes et paramètres non finis',()=>{
  const {creer}=charger(),defaut=hash(creer());for(const x of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine:x})),defaut);
  for(const pose of [undefined,null,NaN,Infinity,'inconnu',{},0])assert.equal(hash(creer({pose})),defaut);
  for(const phase of [undefined,NaN,Infinity])assert.equal(hash(creer({pose:{etat:'vol',phase}})),hash(creer({pose:'vol'})));
});
