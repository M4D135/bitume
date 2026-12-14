import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='bord-beton-a',source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source),hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,20261214,-17,0xffffffff,'bitume','',NaN,Infinity];
const saisons=['printemps','ete','automne','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];}
function verifier(piece){const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  let lisses=0;
  for(const [i,t] of piece.tri.entries()){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,piece.nom+' aire');
    for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7);assert.ok(dot(v,n)/aire>0);}
    if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-6))lisses++;
    const ids=t.slice(0,3).map(id);for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parent[root(i)]=root(es[0].i);es.push({i,sens});}}
  for(const es of edges.values()){assert.equal(es.length,2,piece.nom+' arête fermée');assert.equal(es[0].sens+es[1].sens,0,piece.nom+' orientation');}
  const volumes=new Map();for(const [i,t] of piece.tri.entries()){const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const vol=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,vol.o));vol.v+=dot(a,cross(b,c))/6;}
  for(const {v} of volumes.values())assert.ok(v>0,piece.nom+' volume '+v);return lisses;}
function controle(pieces,niveau){assert.ok(pieces.length<=14&&pieces.length>0);const noms=new Set();let n=0,lisses=0,minS=Infinity,maxS=-Infinity,minW=Infinity,maxW=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok([18.125,23,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;lisses+=verifier(p);
    for(const t of p.tri)for(const [x,y,z] of t.slice(0,3)){minY=Math.min(minY,y);maxY=Math.max(maxY,y);if(p.mat===18.125){const s=12*Math.atan2(x,12-z),w=12-Math.hypot(x,12-z);minS=Math.min(s,minS);maxS=Math.max(s,maxS);minW=Math.min(w,minW);maxW=Math.max(maxW,w);}}}
  assert.ok(lisses>0);assert.equal(n,niveau===0?2148:286);assert.ok(n<=(niveau===0?2200:300));assert.ok(Math.abs(maxS-minS-4)<1e-9);assert.ok(Math.abs(maxW-minW-.25)<1e-9);assert.ok(Math.abs(minY)<1e-9);assert.ok(maxY>.045&&maxY<.14);assert.ok(pieces.some(p=>p.mat===27));return n;}
test('registre isolé, taille, placement et autonomie',()=>{const b=charger();assert.ok(Buffer.byteLength(source)<=14000);const p=b.placement;assert.equal(p.raccord,4);assert.equal(p.pas,4);assert.equal(p.souplesse,0);assert.ok(p.rayon>=2&&p.recul[0]===p.recul[1]);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|require|Image|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random/);});
for(const niveau of [0,1])test('géométrie fermée, cotes, normales et budget LOD '+niveau,()=>{const b=charger();for(const graine of graines)for(const saison of saisons)controle(b.creer({graine,niveau,saison,vent:.7}),niveau);});
test('déterminisme, valeurs invalides, indépendance des créations',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau});const p=a.creer(o),h=hash(p);a.creer({graine:'intercalé',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}assert.equal(hash(a.creer()),hash(a.creer({graine:NaN,saison:'inconnue',niveau:'1',vent:Infinity})));assert.equal(hash(a.creer(null)),hash(a.creer({})));assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));});
test('saisons : béton invariant, herbe distincte et hiver plus bas',()=>{const b=charger();for(const niveau of [0,1]){const versions=saisons.map(saison=>b.creer({graine:46,niveau,saison}));const beton=p=>p.filter(q=>q.mat!==27);const herbe=p=>p.filter(q=>q.mat===27);assert.equal(new Set(versions.map(p=>hash(beton(p)))).size,1);assert.equal(new Set(versions.map(p=>hash(herbe(p)))).size,4);const haut=p=>Math.max(...herbe(p).flatMap(q=>q.tri.flatMap(t=>t.slice(0,3).map(v=>v[1]))));assert.ok(haut(versions[3])<haut(versions[0]));assert.equal(hash(b.creer({niveau})),hash(b.creer({niveau,saison:'automne'})));}});
