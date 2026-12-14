import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/fleurs-pre.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/fleurs-pre.js'});
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,72,20261214,-17,0x7fffffff,0xffffffff,'prairie','', 'pré fleuri'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
const noms=p=>new Set(p.map(x=>x.nom.slice('poste-fleurs-pre-'.length)));
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),WebSocket:interdit('WebSocket'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste['fleurs-pre'],creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['fleurs-pre'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérifie chaque arête et chaque composante fermée, même pour les pétales minces.
function volumes(piece,label){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);let list=edges.get(k);if(!list)edges.set(k,list=[]);
    if(list.length)parents[root(i)]=root(list[0][0]);list.push([i,u<v?1:-1]);
  }});
  for(const list of edges.values()){assert.equal(list.length,2,label+' : arête fermée');assert.equal(list[0][1]+list[1][1],0,label+' : orientation cohérente');}
  const comps=new Map();
  piece.tri.forEach((tri,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{origin:tri[0],v:0});const c=comps.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.origin));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,label+' : volume extérieur positif '+c.v);
}
function verifier(pieces,niveau,saison,graine){
  const label=`${saison}/${niveau}/${graine}`;assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14,label+' : nombre de pièces');
  const unique=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let lisses=0,herbe=0;
  for(const p of pieces){const nom=label+' '+p.nom;assert.match(p.nom,/^poste-fleurs-pre-.+$/);assert.ok(!unique.has(p.nom),nom);unique.add(p.nom);
    assert.equal(p.groupe,'fleurs-pre');assert.ok([7,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){assert.equal(t.length,6,nom);for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),nom+' : vecteur fini');if(j<3){for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[k]);hi[k]=Math.max(hi[k],v[k]);}if(/-(herbe|ombre|paille)$/.test(p.nom))herbe=Math.max(herbe,v[1]);}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,nom+' : normale unitaire');}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,nom+' : triangle non dégénéré');for(const v of t.slice(3))assert.ok(dot(n,v)/a>1e-8,nom+' : normale extérieure');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }volumes(p,nom);
  }
  assert.ok(compter(pieces)<=(niveau?420:4200),label+' : budget '+compter(pieces));assert.ok(lisses>0,label+' : normales lissées');
  for(const k of [0,2]){assert.ok(Math.abs(lo[k]+1)<1e-8,label+' : bord min '+lo[k]);assert.ok(Math.abs(hi[k]-1)<1e-8,label+' : bord max '+hi[k]);}
  assert.ok(Math.abs(lo[1])<1e-8&&hi[1]<.55,label+' : hauteur '+lo[1]+' '+hi[1]);assert.ok(herbe<=.401&&herbe>(saison==='hiver'?.19:.29),label+' : hauteur herbe '+herbe);
  const ns=noms(pieces);for(const n of ['sol','herbe','ombre'])assert.ok(ns.has(n),label+' : '+n);
  for(const n of ['rouge','blanc','bleu','jaune'])assert.equal(ns.has(n),saison!=='hiver',label+' : floraison '+n);
  if(saison==='automne'||saison==='hiver'){assert.ok(ns.has('capsule'));assert.ok(ns.has('sec'));}
  return compter(pieces);
}
test('enveloppe autonome, placement et limite du fichier',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['fleurs-pre','temoin']);assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>=2);assert.ok(p.souplesse>=0&&p.souplesse<=1);assert.ok(p.rayon>=Math.SQRT2);assert.equal(p.raccord,0);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
  assert.equal(hash(creer()),hash(creer({saison:'automne'})));
});
for(const niveau of [0,1])test('géométrie et saisons LOD '+niveau,()=>{
  const {creer}=charger();for(const saison of saisons)for(const graine of graines)verifier(creer({graine,niveau,saison,vent:typeof graine==='number'?(graine%2?1:-1):0}),niveau,saison,graine);
});
test('saisons, fruits et simplification',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=saisons.map(saison=>creer({graine:72,saison,niveau}));assert.equal(new Set(a.map(hash)).size,4);
    assert.ok(compter(a[1])>compter(a[3]));assert.ok(compter(a[1])>compter(a[2]));assert.ok(noms(a[2]).has('capsule'));
    assert.notEqual(hash(a[0].find(p=>p.nom.endsWith('-herbe')).couleur),hash(a[3].find(p=>p.nom.endsWith('-herbe')).couleur));
  }for(const saison of saisons)assert.ok(compter(creer({saison,niveau:1}))<compter(creer({saison,niveau:0}))/5);
});
test('déterminisme, vent, options invalides et données non partagées',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'ete',vent:.5}),expected=hash(a.creer(o));a.creer({graine:43,niveau:1-niveau});assert.equal(hash(a.creer(o)),expected);assert.equal(hash(b.creer(o)),expected);assert.notEqual(hash(a.creer({...o,vent:-.5})),expected);}
  for(const niveau of [0,1])assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau}).map(p=>p.tri)))).size,graines.length);
  const h=hash(a.creer());for(const o of [null,false,0,'x',{}, {graine:NaN,saison:'inconnue',niveau:'1',vent:Infinity},{graine:[],vent:{}}])assert.equal(hash(a.creer(o)),h);
  const x=a.creer(),y=a.creer();x[0].couleur[0]=42;x[0].tri[0][0][0]=42;x[0].tri[0][3][0]=42;assert.equal(hash(y),h);assert.equal(hash(a.creer()),h);
});
