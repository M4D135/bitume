import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='hetre-futaie-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sum=p=>p.reduce((s,v)=>s+v.tri.length,0);
const graines=[0,1,46,20261214,-17,0xffffffff,'futaie',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,document:undefined,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=ctx.BITUME.poste[nom];return {placement:poste.placement,creer:o=>{ctx.o=o;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(o)`,ctx,{timeout:2500});}finally{delete ctx.o;}}};
}
function verifier(pieces,L,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);assert.ok(sum(pieces)<=[14000,3000,500][L]);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let rayon=0,lisse=0;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    // Les arêtes géométriques de chaque primitive sont fermées et opposées.
    const edges=new Map();let volume=0;for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12,p.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>0,p.nom+' : normale arrière');}
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisse++;
      for(const v of [a,b,c]){for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}rayon=Math.max(rayon,Math.hypot(v[0],v[2]));if(p.nom.includes('-feuille-'))assert.ok(v[1]>=8.85,'feuillage sous le fût');}
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),key=a<b?a+'|'+b:b+'|'+a,old=edges.get(key)||[0,0];old[0]++;old[1]+=a<b?1:-1;edges.set(key,old);}
    }assert.ok(volume>0,p.nom+' : volume extérieur');for(const [n,sens] of edges.values()){assert.equal(n,2,p.nom+' : arête ouverte');assert.equal(sens,0,p.nom+' : orientation');}
  }
  assert.ok(lisse>0);assert.ok(Math.abs(min[1])<1e-8,'ancrage au sol');assert.ok(max[1]>=19.99&&max[1]<=20.15,'hauteur '+max[1]);assert.ok(rayon<=placement.rayon,'rayon '+rayon);
  const tronc=pieces.find(p=>p.nom.endsWith('-tronc'));assert.ok(tronc&&tronc.mat===26);const pts=tronc.tri.flatMap(t=>t.slice(0,3));
  const bas=pts.filter(p=>Math.abs(p[1]-1)<1e-8);assert.ok(bas.length);const diam=Math.max(...bas.map(p=>p[0]))-Math.min(...bas.map(p=>p[0]));assert.ok(diam>=.45&&diam<=.65,'diamètre '+diam);
}
test('enveloppe autonome, placement et limite de taille',()=>{const {placement}=charger();assert.equal(placement.recul.length,2);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>0&&placement.rayon>0&&placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|require|Image|XMLHttpRequest)\b|Math\s*\.\s*random/);});
for(const L of [0,1,2])test('géométrie, normales, volumes, cotes et budget LOD '+L,()=>{const {placement,creer}=charger();for(const graine of graines)verifier(creer({graine,niveau:L}),L,placement);for(const saison of saisons)verifier(creer({graine:46,niveau:L,saison,vent:.7}),L,placement);});
test('saisons : feuillage, couleurs, floraison et fruits ; fût immuable',()=>{const {creer}=charger();for(const niveau of [0,1,2]){const p=saisons.map(saison=>creer({graine:46,niveau,saison}));const feuilles=p.map(v=>v.filter(x=>x.nom.includes('-feuille-')));assert.equal(new Set(feuilles.map(hash)).size,4);assert.ok(sum(feuilles[3])<sum(feuilles[2])*.3);assert.equal(new Set(p.map(v=>hash(v.find(x=>x.nom.endsWith('-tronc'))))).size,1);if(niveau===0){assert.ok(p[0].some(x=>x.nom.endsWith('-chatons')));assert.ok(p[2].some(x=>x.nom.endsWith('-faines')));assert.ok(!p[1].some(x=>/-chatons$|-faines$/.test(x.nom)));}}});
test('déterminisme inter-VM, diversification, LOD et vent',()=>{const a=charger(),b=charger();for(const niveau of [0,1,2]){const o=Object.freeze({graine:'futaie',niveau,saison:'automne',vent:.4});const h=hash(a.creer(o));a.creer({graine:123,niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);assert.notEqual(hash(a.creer({...o,vent:-.4})),h);}const counts=[0,1,2].map(niveau=>sum(a.creer({niveau})));assert.ok(counts[0]>counts[1]&&counts[1]>counts[2]);});
test('replis hors domaine et indépendance des tableaux',()=>{const {creer}=charger(),def=hash(creer());for(const o of [null,false,{},NaN,'x',{graine:NaN,niveau:Infinity,vent:NaN,saison:'inconnue'},{graine:Infinity,vent:Infinity,niveau:'2'}])assert.equal(hash(creer(o)),def);const a=creer(),b=creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),def);assert.equal(hash(creer()),def);});
