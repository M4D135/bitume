import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/buis.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/buis.js' });
const graines = [0, 1, 44, 20261214, -17, 0x7fffffff, 0xffffffff, 'garrigue', 'buis sauvage', ''];
const saisons = ['printemps', 'ete', 'automne', 'hiver'];
const hash = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter = p => p.reduce((n,x)=>n+x.tri.length,0);
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : '+nom); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['buis','temoin']);
  return ctx.BITUME.poste.buis;
}
// La couronne est répartie entre plusieurs teintes : les arêtes doivent
// être fermées sur l'ensemble des pièces, et chaque volume orienté dehors.
function verifierVolumes(pieces) {
  const tris=pieces.flatMap(p=>p.tri),edges=new Map(),vertices=new Map(),parents=tris.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const key=JSON.stringify(p);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
  tris.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const list=edges.get(key);
      if(list.length)parents[root(i)]=root(list[0][0]);
      list.push([i,a<b?1:-1]);
    }
  });
  for(const list of edges.values()){
    assert.equal(list.length,2,'arête fermée');
    assert.equal(list[0][1]+list[1][1],0,'arête orientée');
  }
  const volumes=new Map();
  tris.forEach((t,i)=>{
    const k=root(i);
    if(!volumes.has(k))volumes.set(k,{origin:t[0],v:0});
    const a=volumes.get(k),[u,v,w]=t.slice(0,3).map(p=>sub(p,a.origin));
    a.v+=dot(u,cross(v,w))/6;
  });
  for(const {v} of volumes.values())assert.ok(v>0,'volume orienté vers l’extérieur');
}
function verifier(pieces,niveau,saison,placement) {
  assert.ok(pieces.length>0&&pieces.length<=14);
  const names=new Set();let min=Infinity,max=-Infinity,rad=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-buis-.+$/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,'buis');assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'aucun NaN');}
      for(const v of t.slice(0,3)){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rad=Math.max(rad,Math.hypot(v[0],v[2]));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,'normale unitaire');assert.ok(dot(face,n)/aire>1e-8,'normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
  }
  const total=compter(pieces);
  assert.equal(total,niveau===0?(saison==='hiver'?3496:3584):(saison==='hiver'?336:344));
  assert.ok(total<=(niveau===0?3600:350));
  assert.ok(Math.abs(min)<1e-8,'sol y=0');
  assert.ok(Math.abs(max-1.5)<1e-8,'hauteur 1,5 m');
  assert.ok(rad<=placement.rayon+1e-8,'rayon placement');
  assert.ok(lisses>0,'normales lissées');
  assert.ok(names.has('poste-buis-bois'));assert.ok([...names].some(n=>n.includes('coeur')));
  assert.equal(names.has('poste-buis-fleurs'),saison==='printemps');
  assert.equal(names.has('poste-buis-capsules'),saison==='ete'||saison==='automne');
  verifierVolumes(pieces);
}
test('buis : module autonome, placement et taille',()=>{
  const b=charger(),p=b.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(p.recul.length===2&&p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>=2*p.rayon&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(|\bexport\s/);
});
for(const niveau of [0,1])test('buis : maillage, normales, cotes, saisons et budget niveau '+niveau,()=>{
  const b=charger();
  for(const graine of graines)for(const saison of saisons)verifier(b.creer({graine,niveau,saison,vent:graine===44?-1:1}),niveau,saison,b.placement);
});
test('buis : déterminisme, graines et vent',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const signatures=[];
    for(const graine of graines){
      const o=Object.freeze({graine,niveau,saison:'automne',vent:.6});
      const h=hash(a.creer(o));signatures.push(h);
      a.creer({graine:3,niveau:1-niveau,saison:'hiver'});
      assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      assert.notEqual(hash(a.creer({...o,vent:-.6})),h);
    }
    assert.equal(new Set(signatures).size,graines.length);
  }
});
test('buis : persistance du feuillage, floraison et capsules saisonnières',()=>{
  const b=charger();
  for(const niveau of [0,1]){
    const p=saisons.map(saison=>b.creer({graine:44,niveau,saison}));
    const teintes=p.map(x=>hash(x.filter(q=>q.nom.includes('coeur')).map(q=>q.couleur)));
    assert.equal(new Set(teintes).size,4);
    const volumes=p.map(x=>hash(x.filter(q=>q.nom.includes('coeur')||q.nom.includes('limbe')).map(q=>q.tri)));
    assert.equal(new Set(volumes).size,1,'la structure persistante ne disparaît pas');
  }
});
test('buis : valeurs par défaut et options invalides',()=>{
  const b=charger(),h=hash(b.creer());
  for(const o of [null,false,0,'buis',{}])assert.equal(hash(b.creer(o)),h);
  for(const graine of [null,undefined,NaN,Infinity,{},[]])assert.equal(hash(b.creer({graine})),h);
  for(const niveau of [null,undefined,-1,2,'1',NaN])assert.equal(hash(b.creer({niveau})),h);
  for(const saison of [null,'','inconnue','__proto__'])assert.equal(hash(b.creer({saison})),h);
  for(const vent of [null,NaN,Infinity,'1',{}])assert.equal(hash(b.creer({vent})),h);
});
test('buis : créations indépendantes, LOD réellement simplifié',()=>{
  const b=charger();
  for(const niveau of [0,1]){
    const o={graine:44,niveau},a=b.creer(o),c=b.creer(o),h=hash(c);
    a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;
    assert.equal(hash(c),h);assert.equal(hash(b.creer(o)),h);
  }
  assert.ok(compter(b.creer({niveau:1}))<compter(b.creer({niveau:0}))/10);
});
