import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/arbre-couche.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/arbre-couche.js'});
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,9,46,20261214,-17,0x7fffffff,0xffffffff,'chene','chêne',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const nombre=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {poste:c.BITUME.poste['arbre-couche'],creer(options){c.o=options;try{return vm.runInContext('BITUME.poste["arbre-couche"].creer(o)',c,{timeout:3000});}finally{delete c.o;}}};
}
function bornes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
  return {min,max};
}
// Vérifie les arêtes orientées et le volume signé de chaque primitive fermée.
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' arête orientée');}
  const comps=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const c=comps.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' volume extérieur '+c.v);
}
function verifier(pieces,niveau,saison,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);
  assert.ok(nombre(pieces)<=(niveau?1200:9000),'budget '+nombre(pieces));
  const noms=new Set();let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-arbre-couche-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'arbre-couche');assert.ok([7,23,26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);
      assert.ok(a>1e-12,p.nom+' triangle dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(f,v)/a>0,p.nom+' normale inversée');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      for(const v of t.slice(0,3)){assert.ok(v[1]>=-1e-7,p.nom+' sous le sol '+v[1]);assert.ok(Math.hypot(v[0],v[2])<=placement.rayon);assert.ok(Math.abs(v[2])<placement.recul[0]-.5);}
    }
    volumes(p);
  }
  assert.ok(lisses>0);
  const {min,max}=bornes(pieces), motte=bornes(pieces.filter(p=>p.nom.endsWith('-motte'))),tronc=bornes(pieces.filter(p=>p.nom.endsWith('-tronc'))),cime=bornes(pieces.filter(p=>p.nom.endsWith('-charpente')));
  assert.ok(Math.abs(min[1])<1e-7);assert.ok(max[1]<3.2&&max[0]>14&&max[0]<18);
  for(const k of [1,2])assert.ok(Math.abs(motte.max[k]-motte.min[k]-2.5)<1e-7,'galette 2,50 m');
  assert.ok(Math.abs(tronc.max[0]-tronc.min[0]-14)<.25,'fût 14 m');
  assert.ok(cime.max[1]<1.8&&cime.min[0]>4,'houppier couché');
  assert.equal(pieces.some(p=>p.nom.includes('-feuille-')),saison!=='hiver');
  assert.equal(noms.has('poste-arbre-couche-chatons'),saison==='printemps');
  assert.equal(noms.has('poste-arbre-couche-glands'),saison==='automne');
}
test('enveloppe autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);
  const {recul,pas,souplesse,rayon,raccord}=poste.placement;assert.ok(recul[0]>=6&&recul[1]>=recul[0]);assert.ok(pas>=2*rayon&&souplesse>=0&&souplesse<=1);assert.equal(raccord,0);
  assert.equal(hash(creer()),hash(creer({graine:9,niveau:0,saison:'automne',vent:0})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie, cotes, saisons, budgets et volumes LOD '+niveau,()=>{
  const {poste,creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:.8}),niveau,saison,poste.placement);
});
test('saisons : même charpente, feuillage, chatons et glands distincts',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const p=saisons.map(saison=>creer({graine:9,niveau,saison}));
    const bois=v=>v.filter(q=>q.mat!==27);assert.equal(new Set(p.map(v=>hash(bois(v)))).size,1);
    assert.equal(new Set(p.map(hash)).size,4);assert.ok(nombre(p[3])<nombre(p[0]));
  }
});
test('déterminisme, graines, vent et isolation des tableaux',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'chêne',niveau,saison:'automne',vent:.4});const p=a.creer(o),h=hash(p);
    a.creer({graine:17,niveau:1-niveau,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);p[0].tri[0][0][0]=999;p[0].couleur[0]=999;
    assert.equal(hash(a.creer(o)),h);
  }
  assert.notEqual(hash(a.creer({vent:0})),hash(a.creer({vent:1})));
  for(const o of [null,false,{}, {graine:NaN,niveau:'1',saison:'inconnue',vent:Infinity}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
