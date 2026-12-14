import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='echappement-chrome-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'chrome','', 'échappement'];
function charger(){
  const interdit=n=>()=>{throw Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste[nom];
  return {poste,contexte,creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
// Vérifie la fermeture des volumes toutes matières confondues : les changements
// de teinte du même tube ne doivent pas créer de bouchons ni de fissures.
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const noms=new Set(),aretes=new Map(),sommets=new Map(),parents=[],tris=[];
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  let lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.25,1.125,7].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t, f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,'normale vers la face');}
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const i=tris.length;tris.push(t);parents.push(i);
      const ids=[a,b,c].map(id);
      for(let j=0;j<3;j++){
        const u=ids[j],v=ids[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
        if(!aretes.has(k))aretes.set(k,[]);const voisines=aretes.get(k);
        if(voisines.length)parents[racine(i)]=racine(voisines[0][0]);
        voisines.push([i,u<v?1:-1]);
      }
    }
  }
  for(const a of aretes.values()){assert.equal(a.length,2,'arête fermée');assert.equal(a[0][1]+a[1][1],0,'arête orientée');}
  const composantes=new Map();
  tris.forEach((t,i)=>{const k=racine(i);if(!composantes.has(k))composantes.set(k,{o:t[0],v:0});const q=composantes.get(k);const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  assert.equal(composantes.size,niveau===1?4:6,'deux tubes creux et leurs fixations');
  for(const q of composantes.values())assert.ok(q.v>0,'volume orienté vers extérieur');
  assert.ok(lisses>0);assert.equal(tris.length,niveau===1?344:2176);
  assert.ok(tris.length<=(niveau===1?350:2250),'demi-budget E');
  assert.ok(Math.abs(min[0]+.30)<1e-8&&Math.abs(max[0]-.30)<1e-8);
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.10&&max[1]<.13);
  assert.ok(max[2]-min[2]>.26&&max[2]-min[2]<.29);
  const suie=pieces.find(p=>p.nom.endsWith('-suie'));
  assert.equal(suie.mat,7);assert.ok(Math.max(...suie.couleur)<.02);
  // Deux bouches de diamètre intérieur 64 mm ; aucune face ne bouche le centre.
  const bord=pieces.find(p=>p.nom.endsWith('-levre'));
  for(const s of [-1,1]){
    const r=suie.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]===-.30&&Math.sign(v[2])===s);
    assert.ok(r.length>0);for(const v of r)assert.ok(Math.abs(Math.hypot(v[1]-.073,v[2]-s*.099)-.032)<1e-8);
    for(const t of bord.tri.filter(t=>t.slice(0,3).every(v=>v[0]===-.30&&Math.sign(v[2])===s))){
      const m=[1,2].map(j=>t.slice(0,3).reduce((a,v)=>a+v[j]/3,0));
      assert.ok(Math.hypot(m[0]-.073,m[1]-s*.099)>.029,'bouche non obturée');
    }
  }
  return tris.length;
}
test('module autonome, placement et taille',()=>{
  const {poste,contexte,creer}=charger();assert.equal(typeof poste.creer,'function');
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin'].sort());
  assert.deepEqual(Array.from(poste.placement.recul),[0,0]);assert.equal(poste.placement.raccord,0);assert.equal(poste.placement.souplesse,0);
  assert.ok(poste.placement.rayon>=Math.hypot(.3,.137)&&poste.placement.pas>0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, cotes, volumes et demi-budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, saisons neutres, repli et isolation',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variantes=new Set();
    for(const graine of graines){
      const o=Object.freeze({niveau,graine}),p=a.creer(o),h=hash(p);variantes.add(h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
      a.creer({graine:33,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      p[0].couleur[0]=10;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;assert.equal(hash(a.creer(o)),h);
    }
    assert.equal(variantes.size,graines.length);
  }
  const h=hash(a.creer());for(const graine of [NaN,Infinity,-Infinity,null,{},[]])assert.equal(hash(a.creer({graine})),h);
  for(const niveau of [undefined,null,-1,2,'1',NaN])assert.equal(hash(a.creer({niveau})),h);
});
