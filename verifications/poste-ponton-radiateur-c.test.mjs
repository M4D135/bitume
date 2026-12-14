import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='ponton-radiateur-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'ponton',''];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,document:undefined,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['ponton-radiateur-c'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);}});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' arête orientée');}
  const v=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!v.has(r))v.set(r,{p:t[0],s:0});const q=v.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.p));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,piece.nom+' volume extérieur positif');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}
      else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,p.nom+' triangle non dégénéré');for(const v of t.slice(3))assert.ok(dot(n,v)/a>1e-8,p.nom+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }volumes(p);
  }
  assert.ok(total<=(niveau===1?800:5000));assert.ok(lisses>0);assert.ok(Math.abs(max[0]-min[0]-1.1)<1e-8);assert.ok(Math.abs(min[1])<1e-8&&max[1]>.33&&max[1]<.37);assert.ok(max[2]-min[2]>.40&&max[2]-min[2]<.51);
  for(const s of ['coque-laquee','bande-ivoire','conduit-carbone','ailettes-alu','fond-radiateur'])assert.ok(noms.has('poste-'+nom+'-'+s));
  return total;
}
// Vérifie l'absence de bouchon à l'entrée et à la sortie, par intersection
// des rayons parallèles à x avec les triangles de la coque, dans chaque lèvre.
function boucheLibre(p,y,z,lim,sens){
  for(const t of p.tri){const [a,b,c]=t;const u=sub(b,a),v=sub(c,a),d=u[1]*v[2]-u[2]*v[1];if(Math.abs(d)<1e-12)continue;
    const q=((y-a[1])*v[2]-(z-a[2])*v[1])/d,r=(u[1]*(z-a[2])-u[2]*(y-a[1]))/d;
    if(q>=0&&r>=0&&q+r<=1){const x=a[0]+q*u[0]+r*v[0];assert.ok(sens*(x-lim)<0,'bouche non obturée');}}
}
test('module autonome, placement et limite de taille',()=>{const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.equal(poste.placement.recul.length,2);assert.ok(poste.placement.rayon>=.60&&poste.placement.pas>=1.1);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, volumes et bouches LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines){const p=creer({graine,niveau});verifier(p,niveau);boucheLibre(p[0],.18,.012,.48,1);boucheLibre(p[0],.112,-.054,-.47,-1);}});
test('déterminisme, graines, saisons sans effet sur la mécanique',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){
  const variantes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));variantes.add(h);a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),h);}
  assert.ok(variantes.size>1);for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),hash(a.creer({niveau})));}
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
test('créations indépendantes et niveau strict',()=>{const {creer}=charger(),a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);for(const niveau of [null,'1',NaN,2,-1])assert.equal(hash(creer({niveau})),h);});
