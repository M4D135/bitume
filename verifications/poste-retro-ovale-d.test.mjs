import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='retro-ovale-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,-17,0xffffffff,20261214,'paddock',''];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,String(a)+" ≠ "+String(b));
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function bornes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){
    min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);
  }
  return {min,max};
}
// Vérifie la fermeture de chaque surface et le volume signé de chaque composante.
function volumes(p){
  const edges=new Map(),parent=p.tri.map((_,i)=>i),ids=new Map();
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(v){const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  p.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(cle))edges.set(cle,[]);
      const e=edges.get(cle);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête ouverte');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const vs=new Map();
  p.tri.forEach((t,i)=>{
    const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const q=vs.get(k);
    const [a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;
  });
  for(const q of vs.values())assert.ok(q.v>0,p.nom+' volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=7);
  const noms=new Set();let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-retro-ovale-d-.+/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' triangle dégénéré');
      for(const n of t.slice(3)){proche(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale retournée');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(total<=(niveau===0?3500:500));assert.ok(lisses>0);
  const choisir=s=>pieces.find(p=>p.nom==='poste-'+nom+'-'+s);
  for(const s of ['coque-chrome','lunette-chromee','joint-noir','miroir','bras-rouge','semelle-et-jeu','fixations'])assert.ok(choisir(s));
  const coque=bornes([choisir('coque-chrome'),choisir('lunette-chromee')]);
  proche(coque.max[2]-coque.min[2],.20);proche(coque.max[1]-coque.min[1],.13);
  const miroir=bornes([choisir('miroir')]),lunette=bornes([choisir('lunette-chromee')]);
  assert.ok(miroir.min[0]-lunette.min[0]>.001&&miroir.min[0]-lunette.min[0]<.006);
  assert.ok(miroir.max[2]-miroir.min[2]<.20);
  const bras=choisir('bras-rouge').tri,fin=bras.slice(-(niveau===0?32:12));
  // Les centres des deux obturations sont les premiers sommets des triangles alternés.
  const a=fin[0][0],b=fin[1][0];proche(Math.hypot(...sub(b,a)),.16);
  const {min,max}=bornes(pieces);proche(min[1],0);assert.ok(max[1]<.23&&max[2]<.30);
  assert.ok(min[0]>-.03&&max[0]<.05);return total;
}
test('enveloppe autonome, placement et taille',()=>{
  const m=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''),/\b(?:Math\.random|Date|document|window|fetch|Image|require)\b/);
  assert.deepEqual(JSON.parse(JSON.stringify(m.placement)),{recul:[0,0],pas:1,souplesse:0,rayon:.30,raccord:0});
  verifier(m.creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const m=charger();for(const graine of graines)verifier(m.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans effet mécanique, repli et LOD',()=>{
  const m=charger(),autre=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}),h=hash(m.creer(o));m.creer({graine:99,niveau:1-niveau});
    assert.equal(hash(m.creer(o)),h);assert.equal(hash(autre.creer(o)),h);
    for(const saison of saisons)assert.equal(hash(m.creer({...o,saison,vent:.9})),h);
  }
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(m.creer({graine})),hash(m.creer()));
  for(const o of [null,0,undefined,{},false])assert.equal(hash(m.creer(o)),hash(m.creer()));
  assert.notEqual(hash(m.creer({graine:1})),hash(m.creer({graine:2})));
  assert.ok(verifier(m.creer({niveau:1}),1)<verifier(m.creer(),0));
});
test('aucun tableau mutable partagé entre créations',()=>{
  const m=charger(),a=m.creer(),b=m.creer(),h=hash(b);a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;
  assert.equal(hash(b),h);assert.equal(hash(m.creer()),h);
});
