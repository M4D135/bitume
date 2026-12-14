import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='champignons-c', source=readFileSync(new URL('../src/poste/champignons-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,469,20261214,-17,0xffffffff,'sous-bois',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin={};
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,fetch:interdit,require:interdit,document:undefined,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const api=ctx.BITUME.poste[nom];return {api,creer(o){ctx.o=o;try{return vm.runInContext('BITUME.poste["champignons-c"].creer(o)',ctx,{timeout:2000});}finally{delete ctx.o;}}};}
// Vérifier les volumes par arêtes, y compris les joints chapeau/dessous entre matières.
function verifier(pieces,niveau){assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),faces=[],edges=new Map(),parent=[];let minY=Infinity,maxY=-Infinity,lisses=0;
  const racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  for(const p of pieces){assert.match(p.nom,/^poste-champignons-c-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([7,18.125,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12);for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)>aire*1e-8);}if(ns.some(v=>Math.hypot(...sub(v,ns[0]))>1e-5))lisses++;
      for(const v of [a,b,c]){assert.ok(Math.hypot(v[0],v[2])<=.20);assert.ok(v[1]>=0&&v[1]<=.10);minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);}
      const idx=faces.length;parent.push(idx);faces.push({p:p.nom,t});const ids=[a,b,c].map(v=>JSON.stringify(v));for(let j=0;j<3;j++){const u=ids[j],v=ids[(j+1)%3],k=u<v?u+'|'+v:v+'|'+u,sgn=u<v?1:-1;const old=edges.get(k);if(old){assert.equal(old.count,1);assert.equal(old.sgn,-sgn);old.count++;parent[racine(idx)]=racine(old.idx);}else edges.set(k,{idx,sgn,count:1});}
    }}
  assert.equal(faces.length,niveau?300:1992);assert.ok(lisses>faces.length/4);assert.equal(minY,0);assert.ok(maxY>=.09&&maxY<=.1);
  for(const e of edges.values())assert.equal(e.count,2,'volume fermé');
  const comps=new Map();faces.forEach(({p,t},i)=>{const k=racine(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0,min:Infinity,max:-Infinity,noms:new Set()});const q=comps.get(k);q.noms.add(p);const [a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;for(const v of t.slice(0,3)){q.min=Math.min(q.min,v[1]);q.max=Math.max(q.max,v[1]);}});
  let caps=0,pieds=0,feuilles=0,lamelles=0;for(const c of comps.values()){assert.ok(c.v>0,'volume orienté vers extérieur');if([...c.noms].some(n=>/-(chataigne|noisette|brun)$/.test(n))){caps++;assert.ok(c.max>=.04&&c.max<=.10);assert.ok(c.noms.has('poste-'+nom+'-dessous'));}else if([...c.noms].some(n=>/-pied/.test(n))){pieds++;assert.equal(c.min,0);}else if([...c.noms].some(n=>/-litiere/.test(n)))feuilles++;else lamelles++;}
  assert.equal(caps,9);assert.equal(pieds,9);assert.equal(feuilles,niveau?6:14);assert.equal(lamelles,niveau?0:90);
}
test('enveloppe, placement et autonomie',()=>{const {api,creer}=charger();assert.equal(typeof api.creer,'function');assert.equal(api.placement.raccord,0);assert.equal(api.placement.rayon,.20);assert.ok(api.placement.recul[0]>=0&&api.placement.recul[1]>=api.placement.recul[0]);assert.ok(api.placement.pas>0&&api.placement.souplesse>=0&&api.placement.souplesse<=1);assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\/[^\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require)\b|Math\s*\.\s*random/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, neuf sujets, normales, volumes, cotes, saisons et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);for(const saison of saisons)verifier(creer({graine:469,niveau,saison}),niveau);});
test('saisons : palette de litière distincte, champignons et géométrie stables',()=>{const {creer}=charger();for(const niveau of [0,1]){const sorties=saisons.map(saison=>creer({graine:469,niveau,saison}));assert.equal(new Set(sorties.map(p=>hash(p.filter(q=>q.nom.includes('litiere')).map(q=>q.couleur)))).size,4);assert.equal(new Set(sorties.map(p=>hash(p.map(q=>q.tri)))).size,1);assert.equal(new Set(sorties.map(p=>hash(p.filter(q=>!q.nom.includes('litiere'))))).size,1);assert.equal(hash(creer({niveau})),hash(creer({niveau,saison:'automne'})));}});
test('déterminisme, graines invalides, indépendance des appels et des tableaux',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'hiver'}),p=a.creer(o),h=hash(p);empreintes.add(h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);}assert.equal(empreintes.size,graines.length);for(const graine of [null,NaN,Infinity,{},undefined])assert.equal(hash(a.creer({graine,niveau})),hash(a.creer({niveau})));assert.equal(hash(a.creer({niveau,saison:'inconnue'})),hash(a.creer({niveau})));}});
