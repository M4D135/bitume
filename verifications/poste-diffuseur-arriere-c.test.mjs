import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='diffuseur-arriere-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const interdit=()=>{throw Error('dépendance interdite');};
function charger(){
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  const poste=c.BITUME.poste[nom];
  return {poste,creer(o){c.options=o;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,c,{timeout:2000});}finally{delete c.options;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : sens opposés');}
  const comps=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);if(!comps.has(k))comps.set(k,{origin:tri[0],v:0,z:0});
    const c=comps.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.origin));c.v+=dot(a,cross(b,d))/6;c.z+=tri[0][2];
  });
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
  return comps.size;
}
function verifier(ps,niveau){
  assert.ok(ps.length>0&&ps.length<=14);let total=0,lisse=0;
  const names=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of ps){
    assert.match(p.nom,/^poste-diffuseur-arriere-c-.+/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7.125,7.375,17,16,1.125].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisse++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
    }
    const n=volumes(p);
    if(p.nom.endsWith('six-cloisons')){
      assert.equal(n,6,'six cloisons fermées, cinq canaux');
      const zs=[...new Set(p.tri.flatMap(t=>t.slice(0,3)).filter(v=>Math.abs(v[0]+.36)<1e-8).map(v=>v[2]))].sort((a,b)=>a-b);
      assert.equal(zs.slice(1).filter((z,i)=>z-zs[i]>.10).length,5,'cinq ouvertures distinctes à la sortie');
    }
    if(p.nom.endsWith('lentille-rouge'))assert.ok(p.couleur[0]>.25&&p.tri.every(t=>t.slice(0,3).every(v=>Math.abs(v[2])<=.053)));
  }
  assert.ok(total<=(niveau===0?3500:500));assert.ok(lisse>0);
  assert.ok(names.has('poste-'+nom+'-six-cloisons'));assert.ok(names.has('poste-'+nom+'-lentille-rouge'));
  assert.ok(Math.abs(max[2]-min[2]-1)<1e-8,'largeur exacte 1 m');
  assert.ok(Math.abs(min[1])<1e-8&&max[1]<.33,'sol y=0, hauteur contenue');
  assert.ok(Math.abs(max[0]-.30)<1e-8&&min[0]<-.38&&min[0]>-.39,'orientation x avant');
  return total;
}
test('registre autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:1.05,souplesse:0,rayon:.61,raccord:0});
  assert.equal(hash(creer()),hash(creer({})));assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|require|Image)\b/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of [0,46,-17,0xffffffff,'carbone',NaN,Infinity])verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans effet et graines hors domaine',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:46,niveau});const ref=hash(a.creer(o));
    assert.notEqual(hash(a.creer({graine:47,niveau})),ref);
    assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),ref);
    for(const graine of [NaN,Infinity,null,{},undefined])assert.equal(hash(a.creer({graine,niveau})),ref);
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),ref);
  }
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
