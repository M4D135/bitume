import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/noisetier.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/noisetier.js'});
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,46,73,-17,0xffffffff,20261214,'noisetier',''];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compte=p=>p.reduce((s,q)=>s+q.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    setTimeout:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['noisetier','temoin']);
  const poste=c.BITUME.poste.noisetier;
  return {poste,creer:o=>{c.options=o;try{return vm.runInContext('BITUME.poste.noisetier.creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
function verifier(pieces,niveau,saison,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set();let minY=Infinity,maxY=-Infinity,rmax=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-noisetier-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'noisetier');assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    // Chaque arête doit avoir deux incidences orientées en sens opposés.
    const aretes=new Map(),parents=p.tri.map((_,i)=>i),ids=new Map();
    const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const id=v=>{const cle=JSON.stringify(v);if(!ids.has(cle))ids.set(cle,ids.size);return ids.get(cle);};
    for(const [i,t] of p.tri.entries()){
      assert.equal(t.length,6);assert.ok(t.every(v=>v.length===3&&v.every(Number.isFinite)));
      const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-5))lisses++;
      for(const v of [a,b,c]){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);rmax=Math.max(rmax,Math.hypot(v[0],v[2]));}
      const vs=[a,b,c].map(id);
      for(let j=0;j<3;j++){
        const x=vs[j],y=vs[(j+1)%3],cle=Math.min(x,y)+','+Math.max(x,y),sens=x<y?1:-1;
        if(!aretes.has(cle))aretes.set(cle,[]);
        const e=aretes.get(cle);if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,sens]);
      }
    }
    for(const e of aretes.values()){assert.equal(e.length,2,p.nom+' : volume fermé');assert.equal(e[0][1]+e[1][1],0,p.nom+' : arête orientée');}
    const volumes=new Map();
    for(const [i,t] of p.tri.entries()){
      const k=racine(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});
      const g=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,g.o));g.v+=dot(a,cross(b,c))/6;
    }
    for(const g of volumes.values())assert.ok(g.v>0,p.nom+' : volume positif');
  }
  assert.ok(compte(pieces)<=(niveau?450:4200));assert.ok(lisses>0);
  assert.ok(Math.abs(minY)<1e-8);assert.ok(maxY>=3.49&&maxY<=3.501,maxY+' m');assert.ok(rmax<=placement.rayon);
  assert.ok(noms.has('poste-noisetier-tronc')&&noms.has('poste-noisetier-rameaux'));
  assert.equal([...noms].some(n=>n.includes('-feuille-')),saison!=='hiver');
  assert.equal(noms.has('poste-noisetier-noisettes'),saison==='ete'||saison==='automne');
  assert.equal(noms.has('poste-noisetier-involucres'),saison==='ete'||saison==='automne');
  assert.equal(noms.has('poste-noisetier-chatons'),saison==='printemps'||saison==='hiver');
}
test('noisetier : module autonome, placement et taille du source',()=>{
  const {poste,creer}=charger(),p=poste.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>0&&p.souplesse<=1&&p.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);
  assert.equal(empreinte(creer()),empreinte(creer({saison:'automne'})));
});
for(const niveau of [0,1])test('noisetier : cotes, normales, volumes, saisons, budgets LOD '+niveau,()=>{
  const {poste,creer}=charger();
  for(const saison of saisons)for(const graine of graines)for(const vent of [-1,0,1])verifier(creer({niveau,saison,graine,vent}),niveau,saison,poste.placement);
});
test('noisetier : déterminisme intercalé, nouvelles VM et options immuables',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const saison of saisons){
    const o=Object.freeze({graine:'cépée',niveau,saison,vent:.6});const h=empreinte(a.creer(o));
    a.creer({graine:17,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);
  }
  for(const o of [null,false,{}, {graine:NaN,saison:'inconnue',niveau:2,vent:Infinity}])assert.equal(empreinte(a.creer(o)),empreinte(a.creer()));
  for(const niveau of [0,1])assert.equal(new Set(graines.map(graine=>empreinte(a.creer({graine,niveau})))).size,graines.length);
});
test('noisetier : variation du vent et des saisons, même charpente à LOD donné',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const p=saisons.map(saison=>creer({graine:46,niveau,saison}));
    assert.equal(new Set(p.map(empreinte)).size,4);
    const tronc=q=>q.find(v=>v.nom.endsWith('-tronc'));
    assert.equal(new Set(p.map(q=>empreinte(tronc(q)))).size,1);
    assert.notEqual(empreinte(tronc(p[0])),empreinte(tronc(creer({graine:46,niveau,vent:1}))));
  }
  assert.ok(compte(creer({niveau:1}))<compte(creer({niveau:0}))*.11);
});
test('noisetier : aucune référence mutable partagée entre créations',()=>{
  const {creer}=charger(),a=creer(),b=creer(),h=empreinte(b);
  a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;
  assert.equal(empreinte(b),h);assert.equal(empreinte(creer()),h);
});
