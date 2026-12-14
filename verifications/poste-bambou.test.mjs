import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/bambou.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/bambou.js'});
const graines=[0,1,52,20261214,-17,0x7fffffff,0xffffffff,'bambou','lisière',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compte=p=>p.reduce((s,q)=>s+q.tri.length,0);

function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),performance:{now:interdit('performance.now')},
    crypto:{getRandomValues:interdit('crypto')},fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),
    WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),
    setTimeout:interdit('setTimeout'),setInterval:interdit('setInterval')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['bambou','temoin']);
  return {placement:c.BITUME.poste.bambou.placement,creer(o){
    c.options=o;
    try{return vm.runInContext('BITUME.poste.bambou.creer(options)',c,{timeout:2000});}
    finally{delete c.options;}
  }};
}

// Toute composante doit être fermée et ses arêtes parcourues dans les deux sens.
// Le volume signé de chaque composante distingue l'extérieur de l'intérieur.
function verifierVolumes(triangles){
  const ids=new Map(),edges=new Map(),parent=triangles.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function vertex(v){const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  triangles.forEach((t,i)=>{
    const v=t.slice(0,3).map(vertex);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),s=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);
      const l=edges.get(k);if(l.length)parent[root(i)]=root(l[0][0]);l.push([i,s]);
    }
  });
  for(const l of edges.values()){assert.equal(l.length,2,'arête fermée');assert.equal(l[0][1]+l[1][1],0,'arête orientée');}
  const volumes=new Map();
  triangles.forEach((t,i)=>{
    const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});
    const d=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,d.o));d.v+=dot(a,cross(b,c))/6;
  });
  for(const d of volumes.values())assert.ok(d.v>0,'volume orienté vers extérieur');
}

function verifier(pieces,niveau,rayon){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),mats=new Set();let bas=Infinity,haut=-Infinity,maxR=0,lisse=false;
  for(const p of pieces){
    assert.match(p.nom,/^poste-bambou-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'bambou');assert.ok([17,26,27].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(Array.isArray(p.tri)&&p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'ni NaN ni infini');}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,'normale unitaire');assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');}
      for(const v of [a,b,c]){bas=Math.min(bas,v[1]);haut=Math.max(haut,v[1]);maxR=Math.max(maxR,Math.hypot(v[0],v[2]));}
      lisse ||= na.some((v,i)=>Math.abs(v-nb[i])>1e-5);
    }
    verifierVolumes(p.tri);
  }
  assert.equal(bas,0,'sol y=0');assert.ok(haut>=6.90&&haut<=7.01,'hauteur nominale 7 m');
  assert.ok(maxR<=rayon,'emprise bornée');assert.ok(lisse,'normales interpolées');
  for(const m of [17,26,27])assert.ok(mats.has(m),'matière présente');
  assert.equal(compte(pieces),niveau===0?5184:598);
  assert.ok(compte(pieces)<=(niveau===0?5200:600),'budget');
  for(const i of [0,1,2])assert.ok(noms.has('poste-bambou-chaume-'+i),'chaumes verts et jaunes');
}

test('bambou : registre autonome, taille et placement',()=>{
  const {placement,creer}=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(placement.recul[0]>=placement.rayon&&placement.recul[1]>=placement.recul[0]);
  assert.ok(placement.pas>0&&placement.souplesse>=0&&placement.souplesse<=1&&placement.rayon>0);
  assert.equal(placement.raccord,0);
  assert.equal(hash(creer()),hash(creer({})));
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
});
for(const niveau of [0,1])test('bambou : géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer,placement}=charger();
  for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:graine===0?-1:1}),niveau,placement.rayon);
});
test('bambou : variations saisonnières persistantes, vent et déterminisme',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:52,niveau,saison:'automne',vent:.3}),p=a.creer(o),h=hash(p);
    const variantes=saisons.map(saison=>a.creer({...o,saison}));
    assert.equal(new Set(variantes.map(hash)).size,4);
    assert.equal(new Set(variantes.map(p=>hash(p.filter(q=>q.mat===27).map(q=>q.couleur)))).size,4);
    assert.equal(new Set(variantes.map(p=>hash(p.filter(q=>q.mat===17)))).size,1,'chaumes stables avec saison');
    assert.notEqual(hash(a.creer({...o,vent:-.3})),h);
    assert.notEqual(hash(a.creer({...o,graine:53})),h);
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.equal(hash(a.creer({...o,saison:undefined})),h,'automne par défaut');
    p[0].couleur[0]=99;p[0].tri[0][0][0]=99;p[0].tri[0][3][0]=99;
    assert.equal(hash(a.creer(o)),h,'pas de partage mutable entre créations');
  }
});
test('bambou : entrées hors domaine et vent borné',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const o of [null,false,1,'x',undefined,{graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{saison:'x'},{saison:{}},{vent:NaN}])assert.equal(hash(creer(o)),h);
  for(const niveau of [0,1])assert.equal(hash(creer({niveau,vent:10})),hash(creer({niveau,vent:1})));
});
