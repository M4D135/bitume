import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='bord-beton-b', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,380,20261214,-17,0x7fffffff,0xffffffff,'bordure','béton',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,XMLHttpRequest:interdit,require:interdit,performance:{now:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  const module=contexte.BITUME.poste[nom];
  return {placement:module.placement,creer(o){contexte.options=o;try{return vm.runInContext('BITUME.poste["bord-beton-b"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;
  const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-bord-beton-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,18.125,23,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    const edges=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i),volumes=new Map();
    function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
    function id(v){const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
    for(const [i,t] of p.tri.entries()){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);
      assert.ok(area>1e-12,p.nom+' : triangle '+i+' dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)>area*1e-8,p.nom+' : normale inversée');}
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-5))lisses++;
      const ids=[a,b,c].map(id);
      for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
        if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);}
      for(const q of [a,b,c]){assert.ok(q[1]>=-1e-8&&q[1]<=.19);assert.ok(Math.abs(q[0])<2.1&&q[2]>-.14&&q[2]<.43);}
    }
    for(const e of edges.values()){assert.equal(e.length,2,p.nom+' : arête ouverte');assert.equal(e[0][1]+e[1][1],0,p.nom+' : orientation');}
    p.tri.forEach(([a,b,c],i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:a,v:0});const q=volumes.get(k);q.v+=dot(sub(a,q.o),cross(sub(b,q.o),sub(c,q.o)))/6;});
    for(const {v} of volumes.values())assert.ok(v>0,p.nom+' : volume orienté');
    total+=p.tri.length;
  }
  assert.ok(total<=(niveau===1?300:2200),'budget '+total);assert.ok(lisses>0);
  const corps=pieces.find(p=>p.nom.endsWith('-blanc'));assert.ok(corps);
  const pts=corps.tri.flatMap(t=>t.slice(0,3)),sol=pts.filter(p=>p[1]===0);
  const u=sol.map(([x,y,z])=>12-Math.hypot(x,12-z)),s=sol.map(([x,y,z])=>12*Math.atan2(x,12-z));
  assert.ok(Math.abs(Math.max(...s)-Math.min(...s)-4)<1e-8,'longueur curviligne');
  assert.ok(Math.abs(Math.max(...u)-Math.min(...u)-.25)<1e-8,'largeur radiale');
  assert.ok(Math.max(...pts.map(v=>v[1]))>.055&&Math.max(...pts.map(v=>v[1]))<.08);
  assert.ok(pieces.some(p=>p.mat===27));assert.ok(noms.has('poste-'+nom+'-fissure'));return total;
}
test('registre autonome, taille et placement',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(placement.pas,4);assert.ok(placement.recul[0]>=.9&&placement.recul[1]>=placement.recul[0]);
  assert.ok(placement.souplesse>=0&&placement.souplesse<=1&&placement.rayon>=2);assert.equal(placement.raccord,0);
  assert.doesNotMatch(source,/\bMath\.random\s*\(|\bDate\s*\(|\b(?:document|window|fetch|require|Image|XMLHttpRequest)\b/);
  assert.equal(empreinte(creer()),empreinte(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('saisons et vent, sans déplacer le béton',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const saisons=['printemps','ete','automne','hiver'].map(saison=>creer({graine:380,niveau,saison}));
    saisons.forEach(p=>verifier(p,niveau));
    assert.equal(new Set(saisons.map(p=>empreinte(p.filter(x=>x.mat!==27)))).size,1);
    assert.equal(new Set(saisons.map(p=>empreinte(p.filter(x=>x.mat===27)))).size,4);
    assert.equal(empreinte(saisons[2]),empreinte(creer({graine:380,niveau})));
    const a=creer({graine:380,niveau,vent:-1}),b=creer({graine:380,niveau,vent:1});
    assert.notEqual(empreinte(a),empreinte(b));assert.equal(empreinte(a[0]),empreinte(b[0]));verifier(a,niveau);verifier(b,niveau);
  }
});
test('déterminisme, diversité des graines et absence de partage mutable',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const ids=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),p=a.creer(o),e=empreinte(p);ids.add(e);
      a.creer({graine:42,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),e);assert.equal(empreinte(b.creer(o)),e);
      p[0].couleur[0]=123;p[0].tri[0][0][0]=123;assert.equal(empreinte(a.creer(o)),e);}
    assert.equal(ids.size,graines.length);
  }
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(empreinte(a.creer({graine})),empreinte(a.creer()));
  assert.equal(empreinte(a.creer({niveau:'1',saison:'?',vent:NaN})),empreinte(a.creer()));
});
