import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/delta-time-bar.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/delta-time-bar.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const interdit=()=>{throw new Error('dépendance interdite');};
function charger(){
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit},fetch:interdit,Image:interdit,
    document:undefined,window:undefined,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['delta-time-bar','temoin']);
  return c.BITUME.poste['delta-time-bar'];
}
function bornes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let k=0;k<3;k++){
    min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);
  }
  return {min,max};
}
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
function geometrie(pieces,niveau){
  assert.equal(pieces.length,6);let total=0,lisses=0;const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-delta-time-bar-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'delta-time-bar');assert.ok([1.125,7,17].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;const edges=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,g=cross(sub(b,a),sub(c,a)),area=Math.hypot(...g);
      assert.ok(area>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(n,g)/area>1e-8);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5||Math.abs(v-ns[2][i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),key=a<b?a+'|'+b:b+'|'+a;
        const e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);
      }
    }
    assert.ok(volume>0,p.nom+' : volume extérieur');
    for(const e of edges.values())assert.deepEqual(e,[2,0],p.nom+' : arête fermée orientée');
  }
  assert.equal(total,niveau===1?144:1008);assert.ok(total<=(niveau===1?150:1200));
  assert.ok(lisses>0);const {min,max}=bornes(pieces);
  proche(min[1],0);proche(max[1],.006);proche(min[2],-.06);proche(max[2],.06);
  assert.ok(max[0]-min[0]<=.004);return total;
}
test('module autonome, registre, placement et taille du fichier',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.06);
  assert.equal(p.placement.recul.length,2);assert.ok(p.placement.pas>0);
});
for(const niveau of [0,1])test('géométrie étanche, normales, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const ecart of [-100,-2,-1,-.001,0,.001,1,2,100,NaN,Infinity,-Infinity])geometrie(p.creer({niveau,ecart}),niveau);
});
test('écart signé, déplacement continu, butées et superposition au zéro',()=>{
  const p=charger();for(const niveau of [0,1]){
    const centre=(nom,ecart)=>{const a=p.creer({niveau,ecart}).find(x=>x.nom.endsWith(nom));const {min,max}=bornes([a]);return (min[2]+max[2])/2;};
    for(let i=-20;i<=20;i++){const e=i/10;proche(centre('curseur-ambre',e),.0265*e);proche(centre('reference-grise',e),0);}
    proche(centre('curseur-ambre',-100),-.053);proche(centre('curseur-ambre',100),.053);
    const ps=p.creer({niveau});const g=bornes([ps[4]]),a=bornes([ps[5]]);assert.ok(a.min[0]>g.max[0]);
    assert.ok(a.min[2]>g.min[2]&&a.max[2]<g.max[2]);
  }
});
test('déterminisme, options invalides, saisons et graines sans effet sur une pièce usinée',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const opt=Object.freeze({niveau,ecart:-.75});const h=hash(a.creer(opt));a.creer({ecart:1});
    assert.equal(hash(a.creer(opt)),h);assert.equal(hash(b.creer(opt)),h);
    for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,1,-17,NaN,'bitume'])
      assert.equal(hash(a.creer({...opt,saison,graine,vent:1})),h);
    const def=hash(a.creer({niveau}));for(const ecart of [NaN,Infinity,-Infinity,null,'1',{}])assert.equal(hash(a.creer({niveau,ecart})),def);
    const m=a.creer(opt);m[0].couleur[0]=1;m[0].tri[0][0][0]=42;m[0].tri[0][3][0]=42;assert.equal(hash(a.creer(opt)),h);
  }
  for(const o of [undefined,null,0,false,'1',{}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
