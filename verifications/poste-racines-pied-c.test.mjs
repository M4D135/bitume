import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='racines-pied-c';
const source=readFileSync(new URL('../src/poste/racines-pied-c.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,457,20261214,-17,0x7fffffff,0xffffffff,'lisière','',...Array.from({length:16},(_,i)=>i*5737+99)];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,
    BITUME:{poste:{temoin},temoin}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  const creer=options=>{c.options=options;try{return vm.runInContext('BITUME.poste["racines-pied-c"].creer(options)',c,{timeout:2000});}finally{delete c.options;}};
  return {creer,placement:c.BITUME.poste[nom].placement};
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sign=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sign]);}});
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const comp=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const q=comp.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comp.values())assert.ok(q.v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set();let tris=0,ymin=Infinity,ymax=-Infinity,rmax=0,lisses=0;
  const bois=[];
  for(const p of pieces){assert.match(p.nom,/^poste-racines-pied-c-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);tris+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite),'ni NaN ni infini');
      if(i<3){const [x,y,z]=t[i];ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);rmax=Math.max(rmax,Math.hypot(x,z));if(p.mat===26)bois.push(t[i]);}
      else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6,'normale unitaire');}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,'triangle non dégénéré');
      for(const n of t.slice(3))assert.ok(dot(f,n)/a>0,'normale côté extérieur');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }volumes(p);
  }
  assert.ok(tris<=(niveau===1?350:2200));assert.ok(lisses>0);assert.ok(pieces.some(p=>p.mat===26)&&pieces.some(p=>p.mat===27));
  assert.ok(Math.abs(ymin)<1e-9&&ymax>.12&&ymax<.27,'collet posé sur le sol');assert.ok(rmax<=.8+1e-8&&rmax>=.73,'rayon nominal 0,8 m');
  const angles=new Set(bois.filter(p=>Math.hypot(p[0],p[2])>.40).map(p=>Math.floor((Math.atan2(p[2],p[0])+Math.PI)*6/(2*Math.PI))));assert.ok(angles.size>=4,'racines rayonnantes');
  return tris;
}
test('enveloppe autonome, placement et limite de taille',()=>{const {creer,placement:p}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|require|Image|XMLHttpRequest)\b/);assert.equal(p.rayon,.8);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>=1.6);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie fermée, cotes, normales et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('saisons : bois identique, litière distincte et géométrie valide',()=>{const {creer}=charger();for(const niveau of [0,1]){const p=saisons.map(saison=>creer({graine:457,niveau,saison}));p.forEach(x=>verifier(x,niveau));assert.equal(new Set(p.map(x=>hash(x.filter(q=>q.mat===26)))).size,1);assert.equal(new Set(p.map(x=>hash(x.filter(q=>q.mat===27)))).size,4);assert.equal(hash(p[2]),hash(creer({graine:457,niveau})));}});
test('déterminisme, diversité des graines, repli et options immuables',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const o=Object.freeze({graine:457,niveau,saison:'automne',vent:1});const v=a.creer(o),h=hash(v);a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.equal(hash(a.creer({...o,vent:0})),h);v[0].tri[0][0][0]=42;v[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);}
  const def=hash(a.creer());for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),def);for(const niveau of [undefined,null,NaN,Infinity,-1,2,'1'])assert.equal(hash(a.creer({niveau})),def);assert.equal(hash(a.creer({saison:'inconnue'})),def);
});
test('LOD simplifié : les ancrages et les matériaux restent présents',()=>{const {creer}=charger();for(const graine of graines.slice(0,8)){const a=creer({graine,niveau:0}),b=creer({graine,niveau:1});assert.ok(verifier(b,1)<verifier(a,0)/5);assert.deepEqual(a.map(p=>p.nom).sort(),b.map(p=>p.nom).sort());}});
