import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/separator-trait.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename:'src/poste/separator-trait.js' });
const nom = 'separator-trait', eps = 1e-10;
const hash = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche = (a,b) => assert.ok(Math.abs(a-b)<eps, `${a} ≠ ${b}`);
const total = ps => ps.reduce((s,p)=>s+p.tri.length,0);
function charger() {
  const interdit = n => () => { throw Error('Interdit : '+n); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),
    WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),
    performance:{now:interdit('performance.now')},setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte, poste:contexte.BITUME.poste[nom], creer(o) {
    contexte.o=o;
    try { return vm.runInContext("BITUME.poste['separator-trait'].creer(o)",contexte,{timeout:1000}); }
    finally { delete contexte.o; }
  }};
}
function verifier(ps,niveau,pointilles,px=.00025) {
  assert.ok(Array.isArray(ps)&&ps.length>0&&ps.length<=14);
  const noms=new Set(), min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  const segments=[];
  for(const p of ps) {
    assert.match(p.nom,/^poste-separator-trait-/);
    assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe,nom); assert.equal(p.mat,18.125);
    assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.couleur[0]>p.couleur[1]&&p.couleur[1]>p.couleur[2]);
    const aretes=new Map(), parents=p.tri.map((_,i)=>i);
    const racine=i=>{while(parents[i]!==i)i=parents[i];return i;};
    let lisses=0;
    for(const [i,t] of p.tri.entries()) {
      assert.equal(t.length,6);
      for(const [j,v] of t.entries()) {
        assert.equal(v.length,3); assert.ok(v.every(Number.isFinite));
        if(j>=3) proche(Math.hypot(...v),1);
        else for(let k=0;k<3;k++) {min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      }
      const [a,b,c,na,nb,nc]=t, face=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...face);
      assert.ok(aire>1e-15, 'triangle non dégénéré');
      for(const n of [na,nb,nc]) assert.ok(dot(face,n)/aire>1e-8,'normale extérieure');
      if(Math.hypot(...sub(na,nb))>1e-6) lisses++;
      for(let j=0;j<3;j++) {
        const u=JSON.stringify(t[j]),v=JSON.stringify(t[(j+1)%3]), k=u<v?u+'|'+v:v+'|'+u;
        if(!aretes.has(k))aretes.set(k,[]);
        const liste=aretes.get(k);
        if(liste.length)parents[racine(i)]=racine(liste[0].i);
        liste.push({i,sens:u<v?1:-1});
      }
    }
    assert.ok(lisses>0);
    for(const a of aretes.values()) {assert.equal(a.length,2,'volume fermé');assert.equal(a[0].sens+a[1].sens,0);}
    const comp=new Map();
    p.tri.forEach((t,i)=>{
      const k=racine(i);
      if(!comp.has(k))comp.set(k,{o:t[0],v:0,a:Infinity,b:-Infinity});
      const c=comp.get(k), [a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));
      c.v+=dot(a,cross(b,d))/6;
      for(const q of t.slice(0,3)){c.a=Math.min(c.a,q[2]);c.b=Math.max(c.b,q[2]);}
    });
    for(const c of comp.values()){assert.ok(c.v>0,'volume orienté vers extérieur');segments.push([c.a,c.b,p.couleur[0]]);}
  }
  proche(min[2],-.075);proche(max[2],.075);proche(min[1],0);proche(max[1],px);
  assert.ok(max[0]-min[0]<=px*.25+eps);
  const compte=total(ps);
  assert.ok(compte<=(niveau===1?30:200));
  assert.equal(compte,pointilles?(niveau===1?30:120):(niveau===1?24:144));
  segments.sort((a,b)=>a[0]-b[0]);
  assert.equal(segments.length,pointilles?5:niveau===1?3:13);
  for(let i=0;i<segments.length;i++) {
    const [a,b,c]=segments[i], [aa,bb,cc]=segments[segments.length-1-i];
    proche(a,-bb);proche(b,-aa);proche(c,cc);
    if(i>0) {
      if(pointilles){proche(b-a,.012);assert.ok(a-segments[i-1][1]>.02);}
      else proche(a,segments[i-1][1]);
    }
    if(i<Math.floor(segments.length/2))assert.ok(c<segments[i+1][2]);
  }
  // Les extrémités de l'enveloppe sont réellement réduites à un point.
  for(const z of [-.075,.075]) for(const p of ps) for(const t of p.tri)
    for(const v of t.slice(0,3))if(Math.abs(v[2]-z)<eps){proche(v[0],0);proche(v[1],px/2);}
}

test('enveloppe autonome, registre, placement et limite de taille',()=>{
  const {contexte,poste,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:.15,souplesse:0,rayon:.075,raccord:0});
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
  verifier(creer(),0,false);
});
for(const niveau of [0,1])for(const pointilles of [false,true])test(`maillage ${niveau}, pointillés ${pointilles}`,()=>{
  const {creer}=charger();
  for(const metresParPixel of [.0001,.00025,.001])verifier(creer({niveau,pointilles,metresParPixel}),niveau,pointilles,metresParPixel);
});
test('déterminisme, saisons sans effet, options gelées et repli NaN',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const pointilles of [false,true]) {
    const attendu=hash(a.creer({niveau,pointilles}));
    for(const graine of [0,1,-17,NaN,Infinity,'ambre'])for(const saison of ['printemps','ete','automne','hiver']) {
      const o=Object.freeze({niveau,pointilles,graine,saison,vent:Infinity,metresParPixel:NaN});
      assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
    }
  }
  const defaut=hash(a.creer());
  for(const o of [null,false,{},'1',{niveau:'1'},{niveau:NaN},{metresParPixel:-1},{metresParPixel:Infinity},{pointilles:1}])assert.equal(hash(a.creer(o)),defaut);
});
test('créations indépendantes et LOD réduit',()=>{
  const {creer}=charger();
  for(const pointilles of [false,true]){
    const a=creer({pointilles}), b=creer({pointilles}), h=hash(b);
    a[0].couleur[0]=0;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(hash(b),h);assert.equal(hash(creer({pointilles})),h);
    assert.ok(total(creer({pointilles,niveau:1}))<total(b));
  }
});
