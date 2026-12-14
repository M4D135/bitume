import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'gant-gauche-a';
const source = readFileSync(new URL('../src/poste/gant-gauche-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/gant-gauche-a.js' });
const graines = [0,1,46,20261214,-17,0x7fffffff,0xffffffff,'cockpit','cuir',''];
const empreinte = p => createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin = Object.freeze({intact:true});
  const contexte = vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit,performance:{now:interdit},fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    Image:interdit,require:interdit,setTimeout:interdit,setInterval:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:contexte.BITUME.poste[nom].placement,creer(options){
    contexte.options=options;
    try{return vm.runInContext('BITUME.poste["gant-gauche-a"].creer(options)',contexte,{timeout:3000});}
    finally{delete contexte.options;}
  }};
}
// Vérifie le sens et l'étanchéité de chaque composante, y compris les quatre doigts.
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const vertex=p=>{const key=JSON.stringify(p);if(!ids.has(key))ids.set(key,ids.size);return ids.get(key);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(vertex);
    for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],key=Math.min(v,w)+','+Math.max(v,w),s=v<w?1:-1;
      if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);
      if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,s]);}});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom);assert.equal(e[0][1]+e[1][1],0,piece.nom);}
  const comps=new Map();
  piece.tri.forEach((t,i)=>{const r=root(i);if(!comps.has(r))comps.set(r,{o:t[0],v:0});const q=comps.get(r);
    const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comps.values())assert.ok(q.v>0,piece.nom+' : volume orienté');
  return comps.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set();let nb=0,lisses=0,proche=Infinity;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-gant-gauche-a-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([28,29.125].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/aire>1e-8);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      for(const v of t.slice(0,3)){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
        const [x,y,z]=v,u=.94*(y-.0952)+.341174442*z,r=-.341174442*(y-.0952)+.94*z;
        const d=Math.hypot(x,Math.hypot(u,r-.15)-.15);proche=Math.min(proche,d);
        assert.ok(d>=.0127,p.nom+' : vide pour la jante de 26 mm');}}
    const c=volumes(p);if(p.nom.endsWith('-doigts'))assert.equal(c,4);}
  assert.ok(nb<=(niveau===0?7000:1100));assert.ok(lisses>0);
  assert.ok(proche<.017);assert.ok(Math.abs(min[1])<1e-10);
  const d=max.map((v,i)=>v-min[i]);assert.ok(d[0]>.075&&d[0]<.10);assert.ok(d[1]>.145&&d[1]<.165);assert.ok(d[2]>.155&&d[2]<.185);
  for(const n of ['paume','pouce','doigts','bande','coutures'])assert.ok(noms.has('poste-'+nom+'-'+n));
  return nb;
}
test('registre autonome, taille et placement',()=>{const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(placement.recul.length===2&&placement.recul[0]<=placement.recul[1]);assert.ok(placement.pas>0&&placement.rayon>0);
  assert.ok(placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);
  assert.equal(empreinte(creer()),empreinte(creer({})));});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();const budgets=graines.map(graine=>verifier(creer({graine,niveau}),niveau));
  assert.equal(new Set(budgets).size,1);console.log('LOD',niveau,':',budgets[0],'triangles');});
test('déterminisme, saisons sans effet sur le cuir et indépendance',()=>{const a=charger(),b=charger();
  for(const niveau of [0,1]){const opts=Object.freeze({graine:46,niveau});const ref=empreinte(a.creer(opts));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...opts,saison})),ref);
    assert.notEqual(empreinte(a.creer({graine:47,niveau})),ref);assert.equal(empreinte(b.creer(opts)),ref);
    const p=a.creer(opts);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(empreinte(a.creer(opts)),ref);}
  for(const graine of [NaN,Infinity,-Infinity,null,{},undefined])assert.equal(empreinte(a.creer({graine})),empreinte(a.creer()));});
