import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'gravier-bord-c';
const source = readFileSync(new URL('../src/poste/gravier-bord-c.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/gravier-bord-c.js' });
const graines = [0,1,480,20261214,-17,0x7fffffff,0xffffffff,'gravier','éclat',''];
const hash = p => createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger() {
  const interdit = n => () => { throw Error('Dépendance interdite : '+n); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),performance:Object.freeze({now:interdit('performance.now')}),
    crypto:Object.freeze({getRandomValues:interdit('crypto.getRandomValues')}),
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),
    Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:c.BITUME.poste[nom],creer(options){
    c.options=options;
    try {return vm.runInContext('BITUME.poste["gravier-bord-c"].creer(options)',c,{timeout:3000});}
    finally {delete c.options;}
  }};
}
// Vérifie chaque arête, l'orientation et le volume par composante fermée.
// La composante métrique est le lit de gravier ; les autres sont des cailloux.
function volumes(piece) {
  const verts=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!verts.has(k))verts.set(k,verts.size);return verts.get(k);}
  for(const [i,t] of piece.tri.entries()) {
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++) {
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);
      if(e.length)parents[racine(i)]=racine(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  }
  for(const e of edges.values()) {assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const comp=new Map();
  for(const [i,t] of piece.tri.entries()) {
    const r=racine(i);
    if(!comp.has(r))comp.set(r,{origine:t[0],p:new Map(),v:0});
    const c=comp.get(r);
    for(const p of t.slice(0,3))c.p.set(JSON.stringify(p),p);
    const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.origine));
    c.v+=dot(a,cross(b,d))/6;
  }
  const diametres=[];
  for(const c of comp.values()) {
    assert.ok(c.v>0,'volume orienté vers extérieur');
    const p=[...c.p.values()];let diam=0;
    for(let i=0;i<p.length;i++)for(let j=0;j<i;j++)diam=Math.max(diam,Math.hypot(...sub(p[i],p[j])));
    assert.ok(p.some(v=>Math.abs(v[1])<1e-10),'ancré au sol');
    diametres.push(diam);
  }
  return diametres;
}
function verifier(pieces,niveau) {
  assert.equal(pieces.length,3,'exactement trois gris-bruns');
  assert.equal(new Set(pieces.map(p=>JSON.stringify(p.couleur))).size,3);
  const noms=new Set(),diam=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let triangles=0,lisses=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-gravier-bord-c-gris-[012]$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,23);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);triangles+=p.tri.length;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'ni NaN ni infini');}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...face);
      assert.ok(a>1e-12,'triangle non dégénéré');
      for(let j=0;j<3;j++){
        for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        const n=t[j+3];assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,'normale unitaire');
        assert.ok(dot(face,n)/a>0,'normale du côté extérieur');
      }
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    diam.push(...volumes(p));
  }
  assert.ok(lisses>0,'normales interpolées');
  assert.ok(triangles<=(niveau===1?450:3500),'budget : '+triangles);
  assert.equal(diam.filter(d=>d>1).length,1,'lit unique');
  const pierres=diam.filter(d=>d<=1);
  assert.equal(pierres.length,niveau===1?36:260,'nombre de cailloux');
  for(const d of pierres)assert.ok(d>=.01-1e-10&&d<=.04+1e-10,'diamètre 1–4 cm : '+d);
  assert.ok(pierres.some(d=>d>.035),'gros éclats conservés');
  for(const [i,b] of [[0,1],[2,.3]]){assert.ok(Math.abs(min[i]+b)<1e-9);assert.ok(Math.abs(max[i]-b)<1e-9);}
  assert.ok(Math.abs(min[1])<1e-9&&max[1]>.005&&max[1]<=.04,'sol y=0 et relief réel');
  return triangles;
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();const p=poste.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(Object.keys(p).sort(),['pas','raccord','rayon','recul','souplesse']);
  assert.equal(p.pas,2);assert.equal(p.raccord,2);assert.equal(p.souplesse,0);
  assert.ok(p.rayon>=Math.hypot(1,.3));assert.ok(p.recul[0]>=.3&&p.recul[1]>=p.recul[0]);
  assert.equal(hash(creer()),hash(creer({})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie, dimensions, volumes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, diversité des graines, saisons minérales et vent inertes',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const h=new Set();
    for(const graine of [0,480,-17,'gravier','']){
      const o=Object.freeze({graine,niveau}),attendu=hash(a.creer(o));h.add(attendu);
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);
      assert.equal(hash(b.creer(o)),attendu);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),attendu);
    }
    assert.equal(h.size,5);
  }
});
test('options invalides, indépendance des tableaux et baisse du coût',()=>{
  const {creer}=charger(),def=hash(creer());
  for(const o of [null,false,0,'gravier',{}])assert.equal(hash(creer(o)),def);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),def);
  for(const niveau of [undefined,null,-1,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),def);
  for(const niveau of [0,1]){
    const o={graine:480,niveau},a=creer(o),b=creer(o),attendu=hash(b);
    a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(hash(b),attendu);assert.equal(hash(creer(o)),attendu);
  }
  const count=p=>p.reduce((s,x)=>s+x.tri.length,0);
  assert.ok(count(creer({niveau:1}))<count(creer({niveau:0})));
});
