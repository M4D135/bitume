import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='vibreur-courbe-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const graines=[0,1,46,471,20261214,-17,0x7fffffff,0xffffffff,'virage','',NaN,Infinity,null];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,document:undefined,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=3);const noms=new Set(),mats=new Set(),edges=new Map(),vertices=new Map();
  const parents=[];let total=0,lisses=0,volume=0,sMin=Infinity,sMax=-Infinity,zMin=Infinity,zMax=-Infinity,yMin=Infinity,yMax=-Infinity;
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  const volumes=[];
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([18.125,23].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>0,'normale extérieure');}
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      for(const [x,y,z] of [a,b,c]){
        const s=12*Math.atan2(x,12-z),lat=12-Math.hypot(x,12-z);
        sMin=Math.min(sMin,s);sMax=Math.max(sMax,s);zMin=Math.min(zMin,lat);zMax=Math.max(zMax,lat);yMin=Math.min(yMin,y);yMax=Math.max(yMax,y);
      }
      const index=total++;parents.push(index);volumes.push(dot(a,cross(b,c))/6);
      const ids=[a,b,c].map(id);
      for(let j=0;j<3;j++){
        const u=ids[j],v=ids[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
        if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
        if(e.length)parents[root(index)]=root(e[0][0]);e.push([index,sens]);
      }
    }
  }
  // La peinture et le béton sont des groupes de faces d'un même solide :
  // fermeture contrôlée sur l'assemblage, et non sur les matériaux séparés.
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'orientation cohérente');}
  const blocs=new Map();for(let i=0;i<total;i++){const r=root(i);blocs.set(r,(blocs.get(r)||0)+volumes[i]);}
  assert.equal(blocs.size,6);for(const v of blocs.values()){assert.ok(v>0);volume+=v;}assert.ok(volume>.09&&volume<.4);
  assert.equal(mats.size,2);assert.ok(lisses>0);assert.ok(total<=(niveau===1?700:4500));
  assert.ok(Math.abs(sMin+2)<1e-8&&Math.abs(sMax-2)<1e-8,'arc 4 m');
  assert.ok(Math.abs(zMin+.45)<1e-8&&zMax>=.45-1e-8&&zMax<=.455,'largeur radiale 0,9 m');
  assert.equal(yMin,0);assert.ok(yMax>.08&&yMax<.11);
  return total;
}
test('registre isolé, placement, fichier autonome',()=>{
  const p=charger(),a=p.placement;assert.deepEqual(Array.from(a.recul),[0,.02]);assert.equal(a.pas,4);assert.equal(a.souplesse,0);assert.equal(a.raccord,0);assert.ok(a.rayon>=2&&a.rayon<=2.3);
  assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"])/);
});
for(const niveau of [0,1])test('géométrie, cotes, budget, normales et volumes LOD '+niveau,()=>{
  const p=charger(),counts=graines.map(graine=>verifier(p.creer({graine,niveau}),niveau));
  console.log('LOD',niveau,'min/max',Math.min(...counts),Math.max(...counts));
});
test('déterminisme, saisons sans effet sur le béton, options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:471,niveau}),h=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
    a.creer({graine:55,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({graine:472,niveau})),h);
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
  for(const o of [null,undefined,{},false,NaN])assert.equal(hash(a.creer(o)),hash(a.creer()));
  for(const graine of [null,undefined,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
});
