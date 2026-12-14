import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='pare-brise-fume-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'cockpit',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,
    XMLHttpRequest:interdit,WebSocket:interdit,performance:{now:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  const poste=contexte.BITUME.poste[nom];
  return {poste,creer(o){contexte.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
// Vérifier l'orientation et l'étanchéité de chaque composante, y compris les
// sept empreintes creusées : deux incidences de sens contraire par arête.
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=ids[k],b=ids[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parents[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const comps=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);if(!comps.has(k))comps.set(k,{o:tri[0],v:0});
    const q=comps.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;
  });
  for(const q of comps.values())assert.ok(q.v>0,piece.nom+' : volume extérieur positif');
  return comps.size;
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,4);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  const mats=new Set([16,7.25,1.125]);let tris=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-pare-brise-fume-a-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok(mats.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);tris+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-8);
      }
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of t.slice(3))assert.ok(dot(face,n)/aire>1e-8,p.nom+' : normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6||Math.abs(v-t[5][i])>1e-6))lisses++;
    }
    assert.equal(volumes(p),p.nom.endsWith('sept-vis')?7:1);
  }
  assert.ok(lisses>0);assert.equal(tris,niveau===0?2134:344);
  assert.ok(tris<=(niveau===0?2200:350));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.14)<1e-9);
  assert.ok(Math.abs(max[2]-min[2]-.55)<1e-9);assert.ok(Math.abs(min[2]+max[2])<1e-9);
  assert.ok(max[0]-min[0]>.25&&max[0]-min[0]<.35);
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:.60,souplesse:0,rayon:.34,raccord:0});
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|XMLHttpRequest|WebSocket)\b|\bMath\s*\.\s*random/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('maillage fermé, normales, sept vis, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, graines et repli des entrées invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const empreintes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));empreintes.add(h);
      a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    }
    assert.equal(empreintes.size,graines.length);
  }
  const defaut=hash(a.creer());
  for(const o of [null,false,0,'',{}])assert.equal(hash(a.creer(o)),defaut);
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),defaut);
  for(const niveau of [null,-1,2,'1',NaN,Infinity])assert.equal(hash(a.creer({niveau})),defaut);
});
test('saisons et vent sans effet sur une pièce rigide ; tableaux indépendants',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]){
    const o={graine:46,niveau};const b=creer(o),h=hash(b);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(creer({...o,saison,vent:1})),h);
    const a=creer(o);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(hash(b),h);assert.equal(hash(creer(o)),h);
  }
});
