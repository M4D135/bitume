import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='pneu-avant-c', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,491,20261214,-17,0x7fffffff,0xffffffff,'slick','',NaN,Infinity,null];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  new vm.Script(source).runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function verifier(ps,niveau){
  assert.ok(ps.length>0&&ps.length<=14);let total=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of ps){
    assert.match(p.nom,/^poste-pneu-avant-c-.+$/);assert.equal(p.groupe,nom);assert.equal(p.mat,7.25);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const edges=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a));assert.ok(Math.hypot(...n)>1e-12);
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)>0,'normale extérieure');}
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const v=t[j],w=t[(j+1)%3];for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        const x=JSON.stringify(v),y=JSON.stringify(w),key=x<y?x+'|'+y:y+'|'+x;
        const e=edges.get(key)||[0,0];e[0]++;e[1]+=x<y?1:-1;edges.set(key,e);
      }
    }
    for(const [n,s] of edges.values()){assert.equal(n,2,'volume fermé');assert.equal(s,0,'orientation cohérente');}
    assert.ok(volume>0,'volume orienté vers extérieur');
  }
  assert.equal(total,niveau===1?828:5408);assert.ok(total<=(niveau===1?900:5500));
  for(let i=0;i<3;i++){assert.ok(Math.abs(min[i]-[-.31,0,-.17][i])<1e-7);assert.ok(Math.abs(max[i]-[.31,.62,.17][i])<1e-7);}
  // Le passage de jante doit rester ouvert : aucun sommet à l'intérieur du rayon de talon.
  for(const t of ps[0].tri)for(const p of t.slice(0,3))assert.ok(Math.hypot(p[0],p[1]-.31)>=.179-1e-8);
}
test('enveloppe, placement et autonomie',()=>{
  const p=charger();assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.31);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:document|window|Date|fetch|require|import)\b/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons neutres, options invalides et LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const h=[];for(const graine of graines.slice(0,9)){
      const o=Object.freeze({graine,niveau}),ref=hash(a.creer(o));h.push(ref);a.creer({graine:999,niveau:1-niveau});
      assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);
    }assert.equal(new Set(h).size,h.length);
  }
  const ref=hash(a.creer());for(const o of [null,false,NaN,{}, {graine:NaN},{niveau:'1'},{niveau:Infinity}])assert.equal(hash(a.creer(o)),ref);
  assert.notEqual(hash(a.creer({niveau:1})),ref);
  const x=a.creer(),y=a.creer();x[0].tri[0][0][0]=999;x[0].couleur[0]=999;assert.equal(hash(y),ref);assert.equal(hash(a.creer()),ref);
});
