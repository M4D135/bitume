import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='tribune-bois-e',source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const saisons=['printemps','ete','automne','hiver'],graines=[0,46,-17,0xffffffff,'chene',''];
function charger(){const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});script.runInContext(c);assert.equal(c.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['temoin',nom]);return c.BITUME.poste[nom];}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([26,23,1.125,29.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    const edges=new Map();let volume=0;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);volume+=dot(t[0],cross(t[1],t[2]))/6;
      for(let j=0;j<3;j++){const v=t[j],n=t[j+3];assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(dot(f,n)/a>0);for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}const x=JSON.stringify(v),y=JSON.stringify(t[(j+1)%3]),key=x<y?x+'|'+y:y+'|'+x;let e=edges.get(key);if(!e)edges.set(key,e=[0,0]);e[0]++;e[1]+=x<y?1:-1;}
      if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-6))lisses++;
    }
    for(const [key,[count,sens]] of edges){assert.equal(count,2,p.nom+' arête '+key);assert.equal(sens,0,p.nom+' orientation');}assert.ok(volume>0,p.nom+' volume positif');
  }
  assert.ok(total<=(niveau===0?3000:450));assert.ok(lisses>0);assert.ok(Math.abs(max[0]-min[0]-8)<1e-8);assert.ok(Math.abs(min[1])<1e-8&&max[1]>=3.9&&max[1]<4.1);assert.ok(max[2]-min[2]>3.7&&max[2]-min[2]<4.1);
  assert.ok(pieces.some(p=>p.mat===29.125));assert.ok(pieces.some(p=>p.mat===26));return total;
}
test('registre autonome, taille et placement',()=>{const p=charger(),v=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.ok(v.recul[0]>=0&&v.recul[1]>=v.recul[0]&&v.pas>0&&v.rayon>=4&&v.souplesse>=0&&v.souplesse<=1&&v.raccord===0);});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)for(const vent of [-1,0,1])verifier(p.creer({graine,niveau,vent}),niveau);});
test('saisons neutres (construction), vent borné et options invalides',()=>{const p=charger();for(const niveau of [0,1]){const base=hash(p.creer({niveau}));for(const saison of saisons)assert.equal(hash(p.creer({niveau,saison})),base);for(const vent of [NaN,Infinity,null,undefined])assert.equal(hash(p.creer({niveau,vent})),base);assert.equal(hash(p.creer({niveau,vent:10})),hash(p.creer({niveau,vent:1})));}assert.equal(hash(p.creer()),hash(p.creer(null)));});
test('déterminisme inter-VM, indépendance et diversité',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const h=[];for(const graine of graines){const o=Object.freeze({graine,niveau,vent:.4}),x=a.creer(o),y=b.creer(o),s=hash(y);assert.equal(hash(x),s);x[0].tri[0][0][0]=123;x[0].couleur[0]=1;assert.equal(hash(y),s);assert.equal(hash(a.creer(o)),s);h.push(s);}assert.equal(new Set(h).size,h.length);}});
test('quatre niveaux de bancs et réduction du nombre de triangles',()=>{const p=charger();for(const niveau of [0,1]){const parts=p.creer({niveau});for(let i=0;i<4;i++){const y=.30+.38*i+(niveau===0?.404:.38),z=-1.42+.81*i+.22;assert.ok(parts.some(p=>p.nom.includes('-bois')&&p.tri.some(t=>t.slice(0,3).some(v=>Math.abs(v[1]-y)<1e-7&&Math.abs(v[2]-z)<.18&&Math.abs(v[0])>1))),'assise '+i);}assert.equal(verifier(parts,niveau),niveau===0?2916:444);}});
