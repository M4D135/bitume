import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/cerf.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/cerf.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,-17,127,20261214,0xffffffff,'foret',''];
const matieres=new Set([7,7.25,26]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return contexte.BITUME.poste.cerf;
}
function verifier(pieces,niveau,animal){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),edges=new Map(),vertices=new Map(),parent=[],vol=[];
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  const vertex=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  for(const p of pieces){
    assert.match(p.nom,/^poste-cerf-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'cerf');assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){
      const idx=total++;parent[idx]=idx;
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);
      assert.ok(area>1e-12,`triangle dégénéré ${p.nom}`);
      for(const q of ns){assert.ok(Math.abs(Math.hypot(...q)-1)<1e-6);assert.ok(dot(q,n)/area>1e-8,`normale inversée ${p.nom}`);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])v.forEach((q,i)=>{min[i]=Math.min(min[i],q);max[i]=Math.max(max[i],q);});
      vol.push(dot(a,cross(b,c))/6);
      const ids=[a,b,c].map(vertex);for(let i=0;i<3;i++){
        const x=ids[i],y=ids[(i+1)%3],k=Math.min(x,y)+','+Math.max(x,y),s=x<y?1:-1;
        if(edges.has(k)){const e=edges.get(k);parent[root(idx)]=root(e.idx);e.n++;e.s+=s;}else edges.set(k,{idx,n:1,s});
      }
    }
  }
  // Les couleurs découpent une enveloppe continue : topologie sur toutes les matières.
  for(const e of edges.values()){assert.equal(e.n,2,'arête non fermée');assert.equal(e.s,0,'arête non orientée');}
  const volumes=new Map();vol.forEach((v,i)=>{const k=root(i);volumes.set(k,(volumes.get(k)||0)+v);});
  for(const v of volumes.values())assert.ok(v>1e-12,'volume orienté vers extérieur');
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?1000:9000),`budget ${total}`);
  assert.ok(Math.abs(min[1])<1e-8,`sol ${min[1]}`);assert.ok(max[1]>1.1&&max[1]<2.9);
  assert.ok(max[0]-min[0]>1.6&&max[0]-min[0]<3.2);assert.ok(Math.max(Math.abs(min[2]),Math.abs(max[2]))<2.4);
  assert.equal(noms.has('poste-cerf-bois'),animal!=='biche');
  return total;
}
test('cerf : module autonome, placement et taille du fichier',()=>{
  const m=charger();assert.equal(typeof m.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(m.placement)),{recul:[8,28],pas:75,souplesse:0,rayon:2.4,raccord:0});
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Math\.random|Date|document|window|fetch|Image|require|import|export)\b/);
});
for(const niveau of [0,1])test('cerf : géométrie, normales, cotes, poses et budget LOD '+niveau,()=>{
  const m=charger();for(const graine of graines)for(const saison of saisons){
    verifier(m.creer({graine,saison,niveau}),niveau);
    for(const animal of ['cerf','biche'])for(const pose of [0,1])verifier(m.creer({graine,saison,niveau,animal,pose}),niveau,animal);
  }
});
test('cerf : quatre variantes, saisons, défaut et déterminisme',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const h=[];for(let variante=0;variante<4;variante++){
      const o=Object.freeze({graine:'foret',niveau,variante});const x=a.creer(o),id=hash(x);h.push(id);
      a.creer({graine:1,niveau:1-niveau});assert.equal(hash(a.creer(o)),id);assert.equal(hash(b.creer(o)),id);
      const maxY=Math.max(...x.flatMap(p=>p.tri.map(t=>Math.max(...t.slice(0,3).map(v=>v[1])))));
      assert.ok(maxY>(variante===0?2.3:variante===2?1.5:1.1));
      if(variante%2===1)assert.ok(maxY<1.6);
      assert.equal(hash(x),hash(a.creer({...o,animal:variante<2?'cerf':'biche',pose:variante%2})));
    }assert.equal(new Set(h).size,4);
    assert.equal(new Set(saisons.map(saison=>hash(a.creer({niveau,saison})))).size,4);
    assert.equal(hash(a.creer({niveau})),hash(a.creer({niveau,saison:'automne'})));
    assert.notEqual(hash(a.creer({niveau,graine:1})),hash(a.creer({niveau,graine:2})));
  }
  for(const o of [null,undefined,{},false,{graine:NaN,saison:'inconnue',niveau:2}])assert.equal(hash(a.creer(o)),hash(a.creer()));
  const x=a.creer(),y=a.creer(),h=hash(y);x[0].couleur[0]=99;x[0].tri[0][0][0]=99;assert.equal(hash(y),h);assert.equal(hash(a.creer()),h);
});
