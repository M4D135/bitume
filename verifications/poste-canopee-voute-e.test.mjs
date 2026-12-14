import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import test from 'node:test';
const nom='canopee-voute-e',source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const count=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin=Object.freeze({});const c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);return c.BITUME.poste[nom];}
function verifier(p,niveau){assert.ok(p.length>=2&&p.length<=14);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const x of p){assert.ok(x.nom.startsWith('poste-'+nom+'-')&&!noms.has(x.nom));noms.add(x.nom);assert.equal(x.groupe,nom);assert.ok([26,27].includes(x.mat));assert.equal(x.couleur.length,3);assert.ok(x.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(x.tri.length);
    const edges=new Map();let volume=0;
    for(const t of x.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12);for(const n of [na,nb,nc])assert.ok(dot(f,n)/area>0);if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),key=a<b?a+'|'+b:b+'|'+a,old=edges.get(key)||[0,0];old[0]++;old[1]+=a<b?1:-1;edges.set(key,old);}
    }for(const e of edges.values())assert.deepEqual(e,[2,0]);assert.ok(volume>0);
  }
  assert.ok(lisses>0);assert.ok(count(p)<=(niveau?450:3000));assert.ok(min[1]>=5-1e-8&&max[1]<=9+1e-8,JSON.stringify({min,max}));assert.ok(max[1]>7.5);assert.ok(min[0]>=-3.6&&max[0]<=3.6&&max[0]-min[0]>=5.1);assert.ok(min[2]>=-5.06&&max[2]<=5.06&&max[2]-min[2]>=9.4);return count(p);
}
test('module autonome, placement et taille',()=>{const p=charger();assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);const {recul,pas,souplesse,rayon,raccord}=p.placement;assert.equal(recul.length,2);assert.equal(pas,7);assert.ok(souplesse>=0&&souplesse<=1&&rayon>=5);assert.equal(raccord,0);assert.doesNotMatch(source,/\bMath\.random\b|\b(?:document|window|fetch|require|Date)\b/);});
for(const niveau of [0,1])test('volumes, normales, budgets, saisons et cotes LOD '+niveau,()=>{const p=charger();for(const graine of [0,1,651,-17,0xffffffff,'voute',''])for(const saison of ['printemps','ete','automne','hiver']){const a=p.creer({graine,niveau,saison,vent:.7});const n=verifier(a,niveau);if(saison!=='hiver')assert.equal(n,niveau?450:2976);}});
test('déterminisme, vent, saison et isolation des créations',()=>{const p=charger(),q=charger();for(const niveau of [0,1]){const o=Object.freeze({graine:651,niveau});const a=p.creer(o),h=hash(a);assert.equal(hash(p.creer({...o,saison:'automne'})),h);assert.equal(hash(q.creer(o)),h);assert.notEqual(hash(p.creer({...o,graine:652})),h);assert.notEqual(hash(p.creer({...o,vent:1})),h);assert.notEqual(hash(p.creer({...o,saison:'ete'})),h);assert.ok(count(p.creer({...o,saison:'hiver'}))<count(a));a[0].tri[0][0][0]=42;assert.equal(hash(p.creer(o)),h);}assert.equal(hash(p.creer()),hash(p.creer({graine:NaN,saison:'inconnue'})));});
