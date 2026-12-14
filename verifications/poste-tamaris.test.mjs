import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/tamaris.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tamaris.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,49,20261214,-17,0x7fffffff,0xffffffff,'littoral','tamaris',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return c.BITUME.poste.tamaris;}
function verifier(pieces,niveau,saison,placement){assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set();let total=0,ymin=Infinity,ymax=-Infinity,rmax=0,avant=-Infinity,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-tamaris-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'tamaris');assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i),root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
    const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
    for(const [i,t] of p.tri.entries()){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);rmax=Math.max(rmax,Math.hypot(v[0],v[2]));if(v[1]>2.5)avant=Math.max(avant,v[0]);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8,p.nom+' normale inversée');}
      if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-5))lisses++;
      const ids=t.slice(0,3).map(id);for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);if(!aretes.has(k))aretes.set(k,[]);const es=aretes.get(k);if(es.length)parent[root(i)]=root(es[0][0]);es.push([i,a<b?1:-1]);}}
    for(const es of aretes.values()){assert.equal(es.length,2,p.nom+' arête fermée');assert.equal(es[0][1]+es[1][1],0,p.nom+' arête orientée');}
    const volumes=new Map();for(const [i,t] of p.tri.entries()){const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;}
    for(const q of volumes.values())assert.ok(q.v>0,p.nom+' volume extérieur');}
  assert.ok(total<=(niveau===1?450:4200));assert.ok(lisses>0);assert.ok(Math.abs(ymin)<1e-8);assert.ok(Math.abs(ymax-3.5)<1e-8);assert.ok(rmax<=placement.rayon,'rayon '+rmax);assert.ok(avant>1,'cime penchée');
  assert.equal(pieces.some(p=>p.nom.includes('racemes')),saison==='printemps'||saison==='ete');assert.equal(pieces.some(p=>p.mat===27),saison!=='hiver');assert.ok(noms.has('poste-tamaris-tronc'));return total;}
test('tamaris : enveloppe autonome, taille et placement',()=>{const p=charger(),c=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.ok(c.recul[0]>=0&&c.recul[1]>=c.recul[0]&&c.pas>0&&c.rayon>0&&c.raccord===0&&c.souplesse>=0&&c.souplesse<=1);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|Date|require|importScripts)\b|Math\s*\.\s*random/);});
for(const niveau of [0,1])test('tamaris : géométrie fermée, normales, cotes, saisons, LOD '+niveau,()=>{const p=charger();for(const saison of saisons)for(const graine of graines)verifier(p.creer({graine,niveau,saison}),niveau,saison,p.placement);for(const vent of [0,1])verifier(p.creer({graine:49,niveau,saison:'printemps',vent}),niveau,'printemps',p.placement);});
test('tamaris : déterminisme, graines, vent et saisons',()=>{const p=charger(),q=charger();for(const niveau of [0,1]){const opts=Object.freeze({graine:'embruns',niveau,saison:'printemps',vent:.5}),a=hash(p.creer(opts));p.creer({graine:5,saison:'hiver'});assert.equal(hash(p.creer(opts)),a);assert.equal(hash(q.creer(opts)),a);assert.equal(new Set(graines.map(graine=>hash(p.creer({graine,niveau})))).size,graines.length);assert.equal(new Set(saisons.map(saison=>hash(p.creer({...opts,saison})))).size,4);assert.notEqual(hash(p.creer({...opts,vent:0})),hash(p.creer({...opts,vent:1})));}});
test('tamaris : défaut automne et valeurs hors domaine',()=>{const p=charger(),a=hash(p.creer());for(const opts of [null,{},false,{graine:NaN},{niveau:'1'},{saison:'inconnue'},{saison:'automne'},{vent:NaN},{vent:Infinity}])assert.equal(hash(p.creer(opts)),a);assert.notEqual(hash(p.creer({niveau:1})),a);});
test('tamaris : absence de partage mutable entre créations',()=>{const p=charger(),a=p.creer(),b=p.creer(),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);});
