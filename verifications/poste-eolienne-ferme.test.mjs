import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='eolienne-ferme';
const source=readFileSync(new URL('../src/poste/eolienne-ferme.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/eolienne-ferme.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,document:undefined,window:undefined,XMLHttpRequest:interdit,WebSocket:interdit,performance:{now:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:c.BITUME.poste[nom],creer(options){c.options=options;try{return vm.runInContext("BITUME.poste['eolienne-ferme'].creer(options)",c,{timeout:2500});}finally{delete c.options;}}};
}
function verifier(pieces,niveau,angle,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let count=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-eolienne-ferme-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);count+=p.tri.length;
    const edges=new Map(),parents=p.tri.map((_,i)=>i),volumes=new Map();
    function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
    for(const [idx,t] of p.tri.entries()){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.ok(t[j].length===3&&t[j].every(Number.isFinite),p.nom+' vecteur fini');
        if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}assert.ok(Math.hypot(t[j][0],t[j][2])<=placement.rayon+1e-8);}
        else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6,p.nom+' normale unitaire');
      }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');
      for(let j=3;j<6;j++)assert.ok(dot(n,t[j])/aire>1e-8,p.nom+' normale sortante');
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
      for(let j=0;j<3;j++){
        const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),key=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;
        if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);
        if(e.length)parents[root(idx)]=root(e[0][0]);e.push([idx,sign]);
      }
    }
    for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
    for(const [i,t] of p.tri.entries()){
      const id=root(i);if(!volumes.has(id))volumes.set(id,{o:t[0],v:0});const s=volumes.get(id),[a,b,c]=t.slice(0,3).map(v=>sub(v,s.o));s.v+=dot(a,cross(b,c))/6;
    }
    for(const {v} of volumes.values())assert.ok(v>0,p.nom+' composante orientée vers extérieur');
  }
  assert.equal(count,niveau===1?700:5928);
  assert.ok(lisses>0);assert.ok(noms.has('poste-eolienne-ferme-eau'));
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>=10.94&&max[1]<=11+1e-8,'hauteur nominale 11 m');
  if(angle===0)assert.ok(Math.abs(max[1]-11)<1e-8);
  assert.ok(min[0]<=-2.65&&max[2]>=4.3&&max[2]<=4.5,'queue et réservoir');
  return count;
}
test('enveloppe autonome, placement et taille',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const pl=poste.placement;assert.ok(pl.recul.length===2&&pl.recul[0]>=pl.rayon&&pl.recul[1]>=pl.recul[0]);
  assert.ok(pl.pas>2*pl.rayon&&pl.souplesse>=0&&pl.souplesse<=1&&pl.raccord===0);
  verifier(creer(),0,0,pl);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*\.\s*random\b|\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie, volumes, cotes et budget LOD '+niveau,()=>{
  const {poste,creer}=charger();for(const graine of [0,1,145,-17,0xffffffff,'ferme',''])for(const angle of [0,.17,1.3,-2.5])verifier(creer({graine,niveau,angle}),niveau,angle,poste.placement);
});
test('rotation rigide en radians, partie fixe et période',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const base=creer({graine:145,niveau,angle:0}),a=.71,rot=creer({graine:145,niveau,angle:a});
    const p=(ps,k)=>ps.find(x=>x.nom===nomPrefix+k);const nomPrefix='poste-eolienne-ferme-';
    for(const k of ['beton','eau','zinc'])if(k!=='zinc'||niveau===1)assert.equal(hash(p(base,k)),hash(p(rot,k)),k+' fixe');
    const x=p(base,'pales').tri,y=p(rot,'pales').tri;assert.equal(x.length,y.length);
    for(let i=0;i<x.length;i++)for(let j=0;j<3;j++){
      const [u,v,w]=x[i][j],expected=[u,8.9+(v-8.9)*Math.cos(a)-w*Math.sin(a),(v-8.9)*Math.sin(a)+w*Math.cos(a)];
      assert.ok(Math.hypot(...sub(y[i][j],expected))<1e-10);
    }
    assert.equal(hash(base),hash(creer({graine:145,niveau,angle:Math.PI*2})));
  }
});
test('déterminisme, valeurs invalides, saisons sans effet et absence de partage',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const opts=Object.freeze({graine:'ferme',niveau,angle:.4}),p=a.creer(opts),h=hash(p);
    assert.equal(hash(b.creer(opts)),h);assert.notEqual(hash(a.creer({...opts,graine:'autre'})),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...opts,saison})),h);
    assert.equal(hash(a.creer(opts)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(opts)),h);
    const def=hash(a.creer({niveau}));for(const bad of [NaN,Infinity,-Infinity,undefined,null,'angle'])assert.equal(hash(a.creer({niveau,angle:bad})),def);
    for(const bad of [NaN,Infinity,-Infinity,undefined,null,{}])assert.equal(hash(a.creer({niveau,graine:bad})),def);
  }
});
