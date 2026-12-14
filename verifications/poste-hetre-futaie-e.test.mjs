import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='hetre-futaie-e', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const graines=[0,1,637,20261214,-17,0x7fffffff,0xffffffff,'futaie',''];
const saisons=['printemps','ete','automne','hiver'], budgets=[7000,1500,250];
const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');}, math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=c.BITUME.poste[nom];return {poste,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',c,{timeout:3000});}finally{delete c.o;}}};
}
function verifier(pieces,L,placement,saison){
  const noms=new Set();let total=0,minY=Infinity,maxY=-Infinity,minFeuille=Infinity,feuilles=0,lisses=0;
  assert.ok(pieces.length<=14&&pieces.length>=2);
  for(const p of pieces){
    assert.match(p.nom,/^poste-hetre-futaie-e-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i),volumes=new Map();
    const id=v=>{const key=JSON.stringify(v);if(!ids.has(key))ids.set(key,ids.size);return ids.get(key);};
    function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
    for(let i=0;i<p.tri.length;i++){
      const t=p.tri[i];assert.equal(t.length,6);assert.ok(t.every(v=>v.length===3&&v.every(Number.isFinite)));
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/aire>0);}
      if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-5))lisses++;
      for(const v of t.slice(0,3)){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);assert.ok(Math.hypot(v[0],v[2])<=placement.rayon+1e-8,'rayon');if(p.mat===27)minFeuille=Math.min(minFeuille,v[1]);}
      const v=t.slice(0,3).map(id);for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],key=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
        if(!edges.has(key))edges.set(key,{i,n:1,sens});else{const e=edges.get(key);e.n++;e.sens+=sens;parent[root(i)]=root(e.i);}}
    }
    for(const e of edges.values()){assert.equal(e.n,2,'volume fermé');assert.equal(e.sens,0,'arête orientée');}
    for(let i=0;i<p.tri.length;i++){const r=root(i),t=p.tri[i];if(!volumes.has(r))volumes.set(r,{o:t[0],v:0});const q=volumes.get(r);const [a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;}
    for(const q of volumes.values())assert.ok(q.v>0,'volume orienté vers extérieur');
    total+=p.tri.length;if(p.mat===27)feuilles+=p.tri.length;
  }
  assert.ok(noms.has('poste-'+nom+'-tronc'));assert.ok(lisses>0);assert.ok(total<=budgets[L],`budget ${total}/${budgets[L]}`);
  assert.ok(Math.abs(minY)<1e-8&&Math.abs(maxY-20)<.035,`hauteur ${minY},${maxY}`);
  assert.ok(minFeuille>=8.95,`fût dégagé ${minFeuille}`);if(saison!=='hiver')assert.ok(feuilles>0);
  return {total,feuilles};
}
test('enveloppe autonome, placement et limite de taille',()=>{
  const {poste,creer}=charger(),p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|require|XMLHttpRequest)\b/);
  assert.equal(empreinte(creer()),empreinte(creer({niveau:0,saison:'automne'})));
});
for(const L of [0,1,2])test('LOD '+L+' : saisons, cotes, normales, volumes, budgets',()=>{
  const {poste,creer}=charger();for(const graine of graines)for(const saison of saisons){const p=creer({graine,niveau:L,saison,vent:.7});verifier(p,L,poste.placement,saison);}
});
test('saisons et LOD réduisent effectivement le coût, la charpente ne varie pas avec la saison',()=>{
  const {creer}=charger();for(const graine of graines){let precedent=Infinity;for(let niveau=0;niveau<3;niveau++){
    const a=creer({graine,niveau,saison:'automne'}),h=creer({graine,niveau,saison:'hiver'}),e=creer({graine,niveau,saison:'ete'}),p=creer({graine,niveau,saison:'printemps'}),n=x=>x.reduce((s,p)=>s+p.tri.length,0);
    assert.ok(n(a)<precedent&&n(h)<n(a));precedent=n(a);assert.notEqual(empreinte(a),empreinte(e));assert.notEqual(empreinte(p),empreinte(e));
    assert.equal(empreinte(a.filter(p=>p.mat===26)),empreinte(h.filter(p=>p.mat===26)));
    if(niveau===0){assert.ok(p.some(x=>x.nom.endsWith('chatons')));assert.ok(a.some(x=>x.nom.endsWith('faines')));}
  }}
});
test('déterminisme inter-VM, repli et absence de mémoire mutable',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){
    for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.3}),x=a.creer(o),hash=empreinte(x);a.creer({graine:32,niveau:2});assert.equal(empreinte(a.creer(o)),hash);assert.equal(empreinte(b.creer(o)),hash);x[0].tri[0][0][0]=42;assert.equal(empreinte(a.creer(o)),hash);}
    assert.notEqual(empreinte(a.creer({niveau,graine:1})),empreinte(a.creer({niveau,graine:2})));
  }for(const graine of [null,NaN,Infinity,{},[]])assert.equal(empreinte(a.creer({graine})),empreinte(a.creer()));
});
