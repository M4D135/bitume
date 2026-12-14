import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='champignons-b';
const source=readFileSync(new URL('../src/poste/champignons-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/champignons-b.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'lisière','',NaN,Infinity];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
// Vérifie chaque composante fermée, même quand plusieurs objets partagent une matière.
function volumes(tris){
  const edges=new Map(), pts=new Map(), parent=tris.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);}
  tris.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);}});
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const components=new Map();tris.forEach((t,i)=>{const k=root(i);if(!components.has(k))components.set(k,{o:t[0],v:0,y0:Infinity,y1:-Infinity});
    const c=components.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
    for(const p of t.slice(0,3)){c.y0=Math.min(c.y0,p[1]);c.y1=Math.max(c.y1,p[1]);}});
  for(const c of components.values())assert.ok(c.v>0,'volume orienté vers extérieur');return [...components.values()];
}
function verifier(pieces,niveau){
  const names=new Set();let n=0,caps=0,stems=0,gills=0,leaves=0,smooth=0,top=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-champignons-b-/);assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok([7,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    n+=p.tri.length;assert.ok(p.tri.length>0);
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,f)/a>0);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))smooth++;
      for(const v of t.slice(0,3)){assert.ok(v[1]>=0&&v[1]<=.100001);assert.ok(Math.hypot(v[0],v[2])<=.22);top=Math.max(top,v[1]);}}
    const comps=volumes(p.tri);
    if(p.nom.includes('-chapeau')){caps+=comps.length;for(const c of comps)assert.ok(c.y1>=.04&&c.y1<=.10);}
    if(p.nom.includes('-pied')){stems+=comps.length;for(const c of comps)assert.equal(c.y0,0);}
    if(p.nom.includes('-lamelles'))gills+=comps.length;
    if(p.nom.includes('-feuille'))leaves+=comps.length;
  }
  assert.equal(caps,9);assert.equal(stems,9);assert.equal(gills,niveau?0:9);assert.equal(leaves,niveau?2:12);
  assert.equal(n,niveau?300:1968);assert.ok(top>.09&&smooth>0);return n;
}
test('registre isolé, contrat placement et source autonome',()=>{
  const b=charger(),p=b.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>2*p.rayon);assert.equal(p.raccord,0);assert.ok(p.souplesse>=0&&p.souplesse<=1);
  assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\/[^\n]*/g,'');assert.doesNotMatch(code,/Math\.random|\b(?:Date|document|window|fetch|Image|require)\b/);
  assert.equal(hash(b.creer()),hash(b.creer({})));assert.equal(hash(b.creer({saison:'inconnue'})),hash(b.creer({saison:'automne'})));
});
for(const niveau of [0,1])test('géométrie, neuf individus, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const b=charger();for(const graine of graines)for(const saison of saisons)verifier(b.creer({graine,niveau,saison}),niveau);
});
test('déterminisme, diversité des graines, saisons de la litière et appels indépendants',()=>{
  const b=charger(),c=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:46,niveau,saison:'automne'}),a=b.creer(o),empreinte=hash(a);
    assert.notEqual(hash(b.creer({...o,graine:47})),empreinte);assert.equal(hash(c.creer(o)),empreinte);assert.equal(hash(b.creer(o)),empreinte);
    const autres=saisons.map(saison=>b.creer({...o,saison}));assert.equal(new Set(autres.map(hash)).size,4);
    for(const p of autres)assert.equal(hash(p.filter(x=>!x.nom.includes('-feuille'))),hash(a.filter(x=>!x.nom.includes('-feuille'))));
    a[0].couleur[0]=123;a[0].tri[0][0][0]=123;assert.equal(hash(b.creer(o)),empreinte);
  }
});
