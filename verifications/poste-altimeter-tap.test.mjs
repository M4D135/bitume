import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='altimeter-tap';
const source=readFileSync(new URL('../src/poste/altimeter-tap.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/altimeter-tap.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=()=>{throw Error('API interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function volumes(p){
  const edges=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const s=JSON.stringify(v);if(!vertices.has(s))vertices.set(s,vertices.size);return vertices.get(s);};
  p.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const comps=new Map();p.tri.forEach((tri,i)=>{const r=root(i);if(!comps.has(r))comps.set(r,{origin:tri[0],v:0});
    const c=comps.get(r),[a,b,d]=tri.slice(0,3).map(v=>sub(v,c.origin));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,p.nom+' volume extérieur');
}
function verifier(pieces,niveau){
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-altimeter-tap-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      for(const v of t.slice(0,3))for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom+' non dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,face)/aire>1e-8,p.nom+' normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  for(const t of ['centaines','dizaines','unites']){assert.ok(noms.has('poste-'+nom+'-roue-'+t));assert.ok(noms.has('poste-'+nom+'-index-'+t));}
  assert.ok(noms.has('poste-'+nom+'-verre-tranche'));assert.ok(lisses>0);
  assert.ok(n<=(niveau===1?350:2800));assert.equal(n,niveau===1?340:2664);
  assert.ok(Math.abs(max[2]-min[2]-.035)<1e-10);assert.ok(Math.abs(max[1]-.020)<1e-10);assert.ok(Math.abs(min[1])<1e-10);
  assert.ok(max[0]<=.00516&&min[0]>=-.00601);
  for(const x of [min[0],max[0]])for(const z of [min[2],max[2]])assert.ok(Math.hypot(x,z)<.019);
}
test('autonomie, placement, taille et options absentes',()=>{
  const a=charger(),p=a.placement;assert.ok(p.recul.length===2&&p.recul.every(Number.isFinite));assert.ok(p.pas>0&&p.rayon>=.0185);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|XMLHttpRequest|WebSocket|require|import|export)\b|Math\s*\.\s*random/);
  const ref=hash(a.creer());for(const o of [null,undefined,false,0,'',{}, {graine:NaN,altitude:NaN,niveau:NaN},{altitude:Infinity,graine:{},niveau:'1'}])assert.equal(hash(a.creer(o)),ref);
});
for(const niveau of [0,1])test('cotes, normales, volumes, budget LOD '+niveau,()=>{
  const a=charger();for(const altitude of [0,9.5,10,99.9,100,123,129.6,999.999,-100,1e15,NaN])verifier(a.creer({niveau,altitude,graine:'atelier'}),niveau);
});
test('saisons sans effet sur la mécanique, déterminisme et absence de partage',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of [0,63,-7,0xffffffff,'atelier','']){
    const opt=Object.freeze({niveau,graine,altitude:129.6});const p=a.creer(opt),h=hash(p);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...opt,saison,vent:1})),h);
    assert.equal(hash(b.creer(opt)),h);a.creer({niveau:1-niveau,altitude:99});assert.equal(hash(a.creer(opt)),h);
    p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(opt)),h);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
test('came et retenues : rotation continue des trois axes, pas de dérive du carter',()=>{
  const a=charger(),get=(altitude,n)=>a.creer({altitude}).find(p=>p.nom.endsWith(n)).tri;
  const d=(p,q)=>Math.max(...p.flatMap((t,i)=>t.slice(0,3).map((v,j)=>Math.hypot(...sub(v,q[i][j])))));
  assert.equal(hash(get(120,'roue-centaines')),hash(get(121,'roue-centaines')));
  assert.equal(hash(get(120,'roue-dizaines')),hash(get(121,'roue-dizaines')));
  assert.notEqual(hash(get(120,'roue-unites')),hash(get(121,'roue-unites')));
  assert.notEqual(hash(get(129,'roue-dizaines')),hash(get(129.5,'roue-dizaines')));
  assert.notEqual(hash(get(190,'roue-centaines')),hash(get(195,'roue-centaines')));
  for(const [alt,n] of [[10,'roue-unites'],[100,'roue-dizaines'],[200,'roue-centaines']]){
    // Au passage modulo 10, deux points homologues conservent leur position.
    assert.ok(d(get(alt-.00001,n),get(alt+.00001,n))<1e-6,n);
  }
  assert.equal(hash(get(0,'carter')),hash(get(999,'carter')));
  assert.equal(hash(a.creer({altitude:-10})),hash(a.creer({altitude:0})));
  assert.equal(hash(a.creer({altitude:10000})),hash(a.creer({altitude:999.999})));
});
