import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='glissiere-double-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const graines=[0,1,567,20261214,-17,0xffffffff,'acier',''];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true},c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:c.BITUME.poste[nom],creer(options){c.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
function volumes(p){
  const edges=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  function id(v){const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  for(const [i,t] of p.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);}
  }
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation '+k);}
  const composants=new Map();for(const [i,t] of p.tri.entries()){const k=root(i);if(!composants.has(k))composants.set(k,{o:t[0],v:0});const q=composants.get(k);const [a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.v+=dot(a,cross(b,c))/6;}
  for(const q of composants.values())assert.ok(q.v>0,p.nom+' volume positif');return composants.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-glissiere-double-d-.+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([1.125,7].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-8);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' triangle non dégénéré');for(const v of t.slice(3))assert.ok(dot(f,v)/a>1e-8,p.nom+' normale sortante');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
    }
    const c=volumes(p);if(p.nom.endsWith('-lisses')||p.nom.endsWith('-poteaux'))assert.equal(c,2);if(p.nom.endsWith('-entretoises'))assert.equal(c,4);if(p.nom.endsWith('-boulons'))assert.equal(c,niveau===0?12:4);
  }
  assert.ok(lisses>0);assert.ok(n<=(niveau===0?3500:500));assert.equal(min[0],-2);assert.equal(max[0],2);assert.equal(min[1],0);assert.ok(max[1]>=.92&&max[1]<1);assert.ok(min[2]>-.10&&max[2]<.25);return n;
}
test('registre, placement et taille du module',()=>{const {poste,creer}=charger();assert.equal(poste.placement.raccord,4);assert.equal(poste.placement.pas,4);assert.equal(poste.placement.souplesse,0);assert.ok(poste.placement.rayon>=2);assert.ok(Buffer.byteLength(source)<=14000);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie fermée, cotes, normales et budget niveau '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('raccord exact entre graines, deux lisses et deux poteaux espacés de 2 m',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const p=creer({graine:1,niveau}),q=creer({graine:2,niveau});
    const bord=(v,x)=>[...new Set(v.find(p=>p.nom.endsWith('-lisses')).tri.flatMap(t=>t.slice(0,3)).filter(p=>p[0]===x).map(p=>JSON.stringify(p.slice(1))))].sort();
    assert.deepEqual(bord(p,-2),bord(q,2));
    const pts=p.find(p=>p.nom.endsWith('-poteaux')).tri.flatMap(t=>t.slice(0,3));
    const centre=s=>{const x=pts.filter(p=>Math.sign(p[0])===s).map(p=>p[0]);return(Math.min(...x)+Math.max(...x))/2;};assert.equal(centre(1)-centre(-1),2);
  }
});
test('déterminisme, saisons neutres, options invalides, indépendance et vrai LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);hs.add(h);a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison})),h);p[0].couleur[0]=99;p[0].tri[0][0][0]=99;assert.equal(hash(a.creer(o)),h);}assert.equal(hs.size,graines.length);}
  const h=hash(a.creer());for(const graine of [NaN,Infinity,null,{},undefined])assert.equal(hash(a.creer({graine})),h);assert.equal(hash(a.creer({niveau:'1'})),h);assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));
});
