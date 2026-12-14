import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='bord-beton-d', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'béton','',NaN];
const saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true}),c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,poste:c.BITUME.poste[nom],creer(o){c.o=o;try{return vm.runInContext("BITUME.poste['bord-beton-d'].creer(o)",c,{timeout:2000});}finally{delete c.o;}}};}
// Vérifie la fermeture de chaque composante, y compris les petites écailles.
function volumes(p){const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i),root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  p.tri.forEach((t,i)=>{const k=t.slice(0,3).map(v=>{const s=JSON.stringify(v);if(!ids.has(s))ids.set(s,ids.size);return ids.get(s);});
    for(let j=0;j<3;j++){const a=k[j],b=k[(j+1)%3],key=Math.min(a,b)+','+Math.max(a,b),e=edges.get(key)||[];if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);edges.set(key,e);}});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const vol=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!vol.has(k))vol.set(k,{o:t[0],v:0});const q=vol.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vol.values())assert.ok(q.v>0,p.nom+' volume positif '+q.v);}
function verifier(pieces,niveau){assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=7);let total=0,lisse=0;const noms=new Set();let minY=Infinity,maxY=-Infinity;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([7,18.125,23,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' aire');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7,p.nom+' normale unitaire');assert.ok(dot(v,f)/a>0,p.nom+' normale extérieure');}
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisse++;
      for(const [x,y,z] of t.slice(0,3)){minY=Math.min(minY,y);maxY=Math.max(maxY,y);assert.ok(Math.abs(x)<2.06&&Math.abs(z)<.30);}}
    volumes(p);}
  assert.ok(lisse>0);assert.ok(Math.abs(minY)<1e-9&&maxY<.25&&maxY>.10);assert.ok(total<=(niveau===0?2200:300));
  const points=pieces.find(p=>p.nom.endsWith('-peinture')).tri.flatMap(t=>t.slice(0,3)),r=12.575;
  const s=points.map(([x,y,z])=>r*Math.atan2(x,z+r)),w=points.map(([x,y,z])=>Math.hypot(x,z+r)-r);
  assert.ok(Math.abs(Math.min(...s)+2)<1e-8&&Math.abs(Math.max(...s)-2)<1e-8,'arc 4 m');
  assert.ok(Math.abs(Math.min(...w)+.125)<1e-8&&Math.abs(Math.max(...w)-.125)<1e-8,'largeur .25 m');
  assert.ok(points.every(p=>p[1]>=0&&p[1]<.115));return total;}
test('registre, placement et autonomie',()=>{const {c,poste,creer}=charger();assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  assert.equal(poste.placement.pas,4);assert.equal(poste.placement.raccord,4);assert.ok(poste.placement.rayon>=2&&poste.placement.souplesse===0);assert.equal(poste.placement.recul.length,2);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|Image|require)\b|Math\s*\.\s*random|\bimport\s/);verifier(creer(),0);});
for(const niveau of [0,1])test('géométrie, budget, saisons, graines niveau '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)assert.equal(verifier(creer({graine,niveau,saison}),niveau),niveau?268:2188);});
test('déterminisme, valeurs limites, isolation et saisons',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),h=hash(a.creer(o));a.creer({graine:32,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);}
  const o={graine:46,niveau};assert.equal(hash(a.creer(o)),hash(a.creer({...o,saison:'automne'})));assert.equal(hash(a.creer(o)),hash(a.creer({...o,saison:'invalide'})));
  const variants=saisons.map(saison=>a.creer({...o,saison}));assert.equal(new Set(variants.map(hash)).size,4);assert.equal(new Set(variants.map(p=>hash(p.filter(x=>x.mat!==27)))).size,1);assert.equal(new Set(graines.filter(Number.isFinite).map(graine=>hash(a.creer({graine,niveau})))).size,7);
  const p=a.creer(o),q=a.creer(o),h=hash(q);p[0].couleur[0]=0;p[0].tri[0][0][0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer(o)),h);}
  const d=hash(a.creer());for(const o of [undefined,null,0,false,{}, {graine:Infinity},{graine:NaN},{niveau:'1'},{saison:'__proto__'}])assert.equal(hash(a.creer(o)),d);});
