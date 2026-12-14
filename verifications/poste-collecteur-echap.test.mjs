import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='collecteur-echap';
const source=readFileSync(new URL('../src/poste/collecteur-echap.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/collecteur-echap.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const graines=[0,1,46,-17,0xffffffff,20261214,'inox',''];
function charger(){
  const interdit=n=>()=>{throw Error(n);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),performance:{now:interdit('performance.now')},crypto:{getRandomValues:interdit('crypto') }},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  const poste=c.BITUME.poste[nom];
  return {poste,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["collecteur-echap"].creer(o)',c,{timeout:2000});}finally{delete c.o;}}};
}
// La coque est continue entre nuances : vérifier les arêtes de l'ensemble,
// et non les bandes de matière, dont les frontières sont intentionnelles.
function verifier(pieces,niveau){
  const sommets=new Map(),aretes=new Map(),parents=[],triangles=[];
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  assert.ok(pieces.length>0&&pieces.length<=14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-collecteur-echap-.+$/);assert.equal(p.groupe,nom);
    assert.ok([1.125,1.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);
      assert.ok(a>1e-12,'triangle dégénéré');
      for(const n of t.slice(3)){proche(Math.hypot(...n),1);assert.ok(dot(f,n)/a>0,'normale inversée');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      const i=triangles.length;triangles.push(t);parents.push(i);
      const ids=t.slice(0,3).map(id);
      for(let j=0;j<3;j++){
        const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
        if(!aretes.has(k))aretes.set(k,[]);
        const adj=aretes.get(k);if(adj.length)parents[root(i)]=root(adj[0][0]);adj.push([i,a<b?1:-1]);
      }
    }
  }
  assert.equal(triangles.length,niveau===0?2560:312);assert.ok(triangles.length<=(niveau===0?2600:320));assert.ok(lisses>0);
  for(const adj of aretes.values()){assert.equal(adj.length,2,'coque étanche');assert.equal(adj[0][1]+adj[1][1],0,'orientation de l’arête');}
  const volumes=new Map();
  triangles.forEach((t,i)=>{const r=root(i);volumes.set(r,(volumes.get(r)||0)+dot(t[0],cross(t[1],t[2]))/6);});
  assert.equal(volumes.size,2,'deux Y indépendants');assert.ok([...volumes.values()].every(v=>v>0));
  proche(min[0],-.2);proche(max[0],.2);proche(min[1],0);assert.ok(max[1]<.16);assert.ok(min[2]>=-.19&&max[2]<=.19);
  // Mesurer les sections : quatre primaires Ø60, deux sorties Ø80, six alésages.
  const points=[...sommets.keys()].map(JSON.parse);
  function section(x,z,n,d,creux=true){
    const v=points.filter(p=>Math.abs(p[0]-x)<1e-9&&Math.abs(p[2]-z)<d/2+.000001);
    assert.equal(v.length,n*(creux?2:1),'anneaux de la section');
    const ys=v.map(p=>p[1]),haut=Math.max(...ys),bas=Math.min(...ys),cy=(haut+bas)/2;
    proche(haut-bas,d);
    const rayons=v.map(p=>Math.hypot(p[1]-cy,p[2]-z));
    proche(Math.max(...rayons),d/2);proche(Math.min(...rayons),creux?(d===.075?.0275:d/2-.0025):d/2);
  }
  const n=niveau===0?16:6;
  for(const z of [-.144,-.048,.048,.144]){
    section(niveau===0?-.183:-.2,z,n,.06,niveau===1);
    if(niveau===0)section(-.2,z,n,.075);
  }
  for(const z of [-.096,.096])section(.2,z,n,.08);
}
test('module autonome, placement et limite de taille',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=.27);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie et budget N'+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons inertes (inox), vent et repli',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:30})),ref);
  }
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const niveau of [null,'1',NaN,Infinity,-1,2])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
  for(const niveau of [0,1])assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);
});
test('aucun tableau mutable partagé entre créations',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
