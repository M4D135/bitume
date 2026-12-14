import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';
const nom='ronce-bord-e', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), graines=[0,1,650,20261214,-17,0xffffffff,'lisière',''], saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin=Object.freeze({});const c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);return c.BITUME.poste[nom];}
function verifier(pieces,niveau,saison){const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([26,27,17].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    const edges=new Map(),parents=p.tri.map((_,i)=>i),root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    p.tri.forEach((t,index)=>{assert.equal(t.length,6);for(let k=0;k<6;k++){assert.equal(t[k].length,3);assert.ok(t[k].every(Number.isFinite));if(k<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[k][j]);max[j]=Math.max(max[j],t[k][j]);}}else assert.ok(Math.abs(Math.hypot(...t[k])-1)<1e-8);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8);if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      const v=t.slice(0,3).map(x=>JSON.stringify(x));for(let i=0;i<3;i++){const a=v[i],b=v[(i+1)%3],k=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;const e=edges.get(k);if(e){e.n++;e.s+=sign;parents[root(index)]=root(e.i);}else edges.set(k,{n:1,s:sign,i:index});}
    });for(const e of edges.values()){assert.equal(e.n,2,'volume fermé');assert.equal(e.s,0,'arête orientée');}
    const volumes=new Map();p.tri.forEach((t,i)=>{const k=root(i),v=volumes.get(k)||{o:t[0],s:0},a=t.slice(0,3).map(x=>sub(x,v.o));v.s+=dot(a[0],cross(a[1],a[2]))/6;volumes.set(k,v);});for(const v of volumes.values())assert.ok(v.s>0,'volume orienté vers extérieur');
  }
  assert.ok(total<=(niveau===0?1300:200));assert.ok(lisses>0);assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>.22&&max[1]<.85);assert.ok(Math.abs(Math.max(max[0]-min[0],max[2]-min[2])-1.4)<1e-8);assert.ok(pieces.some(p=>p.nom.endsWith('epines')));assert.equal(pieces.some(p=>p.nom.includes('mures')),saison==='ete'||saison==='automne');assert.equal(pieces.some(p=>p.nom.endsWith('fleurs')),saison==='printemps');return total;
}
test('registre, autonomie, taille et placement',()=>{const p=charger(),r=p.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.ok(r.recul[0]>=0&&r.recul[1]>=r.recul[0]&&r.pas>0&&r.souplesse>=0&&r.souplesse<=1&&r.rayon>=.7&&r.raccord===0);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:fetch|require|document|window|Image)\b/);assert.equal(hash(p.creer()),hash(p.creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget, saisons LOD '+niveau,()=>{const p=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(p.creer({graine,niveau,saison,vent}),niveau,saison);});
test('déterminisme, vent, saison et variation de graines',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const opts=Object.freeze({graine:'lisière',niveau,saison:'automne',vent:.4}),h=hash(a.creer(opts));a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(opts)),h);assert.equal(hash(b.creer(opts)),h);assert.notEqual(hash(a.creer({...opts,vent:-.4})),h);assert.equal(new Set(graines.map(graine=>hash(a.creer({...opts,graine})))).size,graines.length);const total=s=>a.creer({...opts,saison:s}).reduce((n,p)=>n+p.tri.length,0);assert.ok(total('hiver')<total('automne'));assert.equal(new Set(saisons.map(saison=>hash(a.creer({...opts,saison})))).size,4);const x=a.creer(opts);x[0].tri[0][0][0]=42;assert.equal(hash(a.creer(opts)),h);}});
test('repli déterministe pour options et nombres invalides',()=>{const p=charger(),h=hash(p.creer());for(const opts of [null,undefined,{},false,'',NaN,{graine:NaN,niveau:Infinity,vent:Infinity,saison:'inconnue'},{graine:{},niveau:'1',vent:null,saison:null}])assert.equal(hash(p.creer(opts)),h);});
