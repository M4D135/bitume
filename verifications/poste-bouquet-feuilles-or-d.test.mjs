import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='bouquet-feuilles-or-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,541,-17,0xffffffff,20261214,'lisiere','',23,46,99,128];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,document:undefined,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
// Vérifie la fermeture et l'orientation de chaque feuille, pétiole et segment.
// La tranche de chaque limbe partage ses positions, pas ses normales.
function volumes(piece){
  const ids=new Map(),vertices=[],edges=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!ids.has(k)){ids.set(k,vertices.length);vertices.push(p);}return ids.get(k);}
  const faces=piece.tri.map((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }return a;});
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'arête opposée');}
  const comps=new Map();faces.forEach((f,i)=>{const r=root(i);if(!comps.has(r))comps.set(r,{v:new Set(),o:vertices[f[0]],vol:0});const c=comps.get(r);f.forEach(v=>c.v.add(v));const [a,b,d]=f.map(v=>sub(vertices[v],c.o));c.vol+=dot(a,cross(b,d))/6;});
  for(const c of comps.values()){
    assert.ok(c.vol>1e-12,'volume extérieur');
    if(piece.mat===27){const p=[...c.v].map(i=>vertices[i]);let diam=0;for(const a of p)for(const b of p)diam=Math.max(diam,Math.hypot(...sub(a,b)));assert.ok(diam>=.060&&diam<=.091,'limbe 6–9 cm : '+diam);}
  }
  return comps.size;
}
function verifier(pieces,niveau,saison,placement){
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,feuilles=0,lisses=0,rayon=0;
  assert.ok(pieces.length>=2&&pieces.length<=14);
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);for(const v of t.slice(3))assert.ok(dot(f,v)/a>0);if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-6))lisses++;
    }
    const c=volumes(p);if(p.mat===27)feuilles+=c;
  }
  assert.ok(lisses>0);assert.ok(n<=(niveau===0?1400:250));assert.equal(feuilles,saison==='hiver'?9:niveau===0?60:24);
  if(saison!=='hiver')assert.equal(n,niveau===0?1392:240);
  assert.ok(Math.abs(min[1])<1e-10);assert.ok(max[1]>.28&&max[1]<.50);assert.ok(rayon<=placement.rayon);
  const largeur=Math.max(max[0]-min[0],max[2]-min[2]);if(saison!=='hiver')assert.ok(largeur>.74&&largeur<1.01,'encombrement ~0,9 m : '+largeur);
  return n;
}
test('enveloppe autonome, placement et limite de taille',()=>{const p=charger(),m=p.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.ok(m.recul[0]>=0&&m.recul[1]>=m.recul[0]);assert.ok(m.pas>0&&m.souplesse>=0&&m.souplesse<=1&&m.rayon>0);assert.equal(m.raccord,0);assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|XMLHttpRequest|require|Image)\b/);});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, saisons, budget N'+niveau,()=>{const p=charger();for(const saison of saisons)for(const graine of graines)verifier(p.creer({graine,niveau,saison,vent:.65}),niveau,saison,p.placement);});
test('déterminisme, valeurs invalides, saisons et vent',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.3});const h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({...o,vent:-.3})),h);}const def=hash(a.creer());for(const o of [null,{},false,{graine:NaN,vent:Infinity,saison:'?'},{graine:Infinity,niveau:'1'},{saison:'automne'}])assert.equal(hash(a.creer(o)),def);assert.equal(new Set(saisons.map(saison=>hash(a.creer({saison})))).size,4);assert.equal(new Set(graines.map(graine=>hash(a.creer({graine})))).size,graines.length);});
test('quatre couleurs de feuilles en automne, sans mutation entre créations',()=>{const a=charger(),o={graine:541,saison:'automne'},p=a.creer(o),q=a.creer(o),h=hash(q);assert.equal(p.filter(x=>x.mat===27).length,4);assert.equal(new Set(p.filter(x=>x.mat===27).map(x=>JSON.stringify(x.couleur))).size,4);p[0].couleur[0]=1;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer(o)),h);});
