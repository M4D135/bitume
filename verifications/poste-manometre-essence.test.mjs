import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='manometre-essence';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
const graines=[0,1,244,-17,0xffffffff,'essence',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,WebSocket:interdit,XMLHttpRequest:interdit,require:interdit,
    performance:Object.freeze({now:interdit}),crypto:Object.freeze({getRandomValues:interdit})},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const module=contexte.BITUME.poste[nom];
  return {module,contexte,creer(o){contexte.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
function volumes(piece){
  const points=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const cle=JSON.stringify(p);if(!points.has(cle))points.set(cle,points.size);return points.get(cle);};
  piece.tri.forEach((tri,i)=>{
    const s=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=s[j],b=s[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle))aretes.set(cle,[]);
      const l=aretes.get(cle);if(l.length)parents[racine(i)]=racine(l[0][0]);l.push([i,a<b?1:-1]);
    }
  });
  for(const l of aretes.values()){assert.equal(l.length,2,piece.nom+' : arête fermée');assert.equal(l[0][1]+l[1][1],0,piece.nom+' : orientation');}
  const v=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=racine(i);if(!v.has(k))v.set(k,{o:tri[0],s:0});const q=v.get(k);
    const [a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.s+=dot(a,cross(b,c))/6;
  });
  for(const {s} of v.values())assert.ok(s>0,piece.nom+' : volume extérieur positif');
  return v.size;
}
function verifier(pieces,niveau){
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-manometre-essence-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,p.nom+' : normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);
      assert.ok(a>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' : normale extérieure');
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
    }
    const composantes=volumes(p);
    if(p.nom.endsWith('-bar'))assert.equal(composantes,8);
    if(p.nom.endsWith('-psi'))assert.equal(composantes,niveau?6:21);
    if(p.nom.endsWith('-subdivisions'))assert.equal(composantes,28);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau?500:4500));
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-.07)<1e-8);
  assert.ok(Math.abs(min[2]+.035)<1e-8&&Math.abs(max[2]-.035)<1e-8);
  assert.ok(Math.abs(max[0]-.026)<1e-8&&min[0]>=-.005-1e-8);
  return total;
}
test('registre isolé, enveloppe, placement et source autonome',()=>{
  const {module,contexte,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  assert.equal(typeof module.creer,'function');
  assert.equal(JSON.stringify(module.placement),JSON.stringify({recul:[0,0],pas:.10,souplesse:0,rayon:.035,raccord:0}));
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|Date|fetch|Image|XMLHttpRequest|WebSocket|require|import|export)\b|\bMath\s*\.\s*random/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('saisons inertes sur une pièce mécanique, graines et appels isolés',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:10})),h);
    assert.equal(hash(b.creer(o)),h);assert.equal(hash(a.creer(o)),h);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));
});
test('pression bornée, invalides sans NaN, aiguille à 0, 3.5 et 7 bars',()=>{
  const {creer}=charger(),def=hash(creer());
  for(const v of [undefined,null,NaN,Infinity,-Infinity,{},[],'3'])assert.equal(hash(creer({pression:v})),def);
  for(const v of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine:v})),def);
  for(const v of [undefined,null,false,0,'essence'])assert.equal(hash(creer(v)),def);
  assert.equal(hash(creer({pression:-1})),hash(creer({pression:0})));
  assert.equal(hash(creer({pression:8})),hash(creer({pression:7})));
  for(const niveau of [0,1])for(const pression of [0,3.5,7]){
    const p=creer({niveau,pression});verifier(p,niveau);
    const aiguille=p.find(x=>x.nom.endsWith('-aiguille'));
    const point=aiguille.tri.flatMap(t=>t.slice(0,3)).reduce((a,b)=>Math.hypot(b[1]-.035,b[2])>Math.hypot(a[1]-.035,a[2])?b:a);
    const theta=Math.PI*1.25-pression/7*Math.PI*1.5;
    assert.ok(Math.abs(point[2]*Math.sin(theta)-(point[1]-.035)*Math.cos(theta))<.00025);
    assert.ok(Math.abs(Math.hypot(point[1]-.035,point[2])-.027)<.00001);
  }
});
test('aucun partage mutable entre créations',()=>{
  const {creer}=charger();const a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;
  assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
