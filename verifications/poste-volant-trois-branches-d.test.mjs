import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='volant-trois-branches-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,-17,46,20261214,0xffffffff,'cuir',''];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];}
// Vérifier fermeture, arêtes de sens opposés, et volume signé de chaque composante.
function volume(p){const vertices=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const x=a[j],y=a[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y),s=x<y?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,s]);}});
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation '+k);}
  const v=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],s:0});const a=v.get(k),q=t.slice(0,3).map(x=>sub(x,a.o));a.s+=dot(q[0],cross(q[1],q[2]))/6;});
  for(const a of v.values())assert.ok(a.s>0,p.nom+' volume positif');return v.size;}
function verifier(pieces,niveau){assert.ok(pieces.length<=14&&pieces.length>=5);let count=0,smooth=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok([28,1.125,1.25,29.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    count+=p.tri.length;for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' dégénérescence');for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' normale retournée');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))smooth++;}
    const n=volume(p);if(p.nom.endsWith('branches-ajourees'))assert.equal(n,3);if(p.nom.endsWith('six-vis'))assert.equal(n,6);}
  assert.ok(smooth>0);assert.ok(count<=(niveau===1?900:6000),String(count));
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[1]-.30)<1e-8);assert.ok(Math.abs(min[2]+.15)<1e-8);assert.ok(Math.abs(max[2]-.15)<1e-8);assert.ok(min[0]>=-.03&&max[0]<=.014);
  // Un rayon parallèle à X passant par le centre de chaque trou ne touche aucune branche.
  const bras=pieces.find(p=>p.nom.endsWith('branches-ajourees'));
  for(const a of [0,Math.PI,-Math.PI/2]){const y=.15+.050*Math.sin(a),z=.050*Math.cos(a);
    for(const t of bras.tri){const [p,q,r]=t;const d=(q[1]-p[1])*(r[2]-p[2])-(q[2]-p[2])*(r[1]-p[1]);if(Math.abs(d)<1e-12)continue;
      const u=((y-p[1])*(r[2]-p[2])-(z-p[2])*(r[1]-p[1]))/d,v=((q[1]-p[1])*(z-p[2])-(q[2]-p[2])*(y-p[1]))/d;assert.ok(u<0||v<0||u+v>1,'perçage libre');}}
  return count;}
test('registre isolé, enveloppe et taille',()=>{const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.rayon,.15);assert.equal(p.placement.raccord,0);assert.equal(p.placement.souplesse,0);assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/Math\.random|\bDate\b|\b(?:fetch|document|window|require|Image|XMLHttpRequest)\b/);});
for(const niveau of [0,1])test('géométrie, cotes, volumes, normales et budget niveau '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, valeurs par défaut et saisons neutres',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));a.creer({graine:92,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);}for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));});
test('patine variable, niveaux réduits et tableaux indépendants',()=>{const p=charger();assert.notEqual(hash(p.creer({graine:1})),hash(p.creer({graine:2})));const a=p.creer(),b=p.creer(),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);assert.ok(verifier(p.creer({niveau:1}),1)<verifier(b,0));});
