import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='helicoptere-fin-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  const poste=c.BITUME.poste[nom];return {poste,creer(o){c.o=o;try{return vm.runInContext("BITUME.poste['"+nom+"'].creer(o)",c,{timeout:2000});}finally{delete c.o;}}};}
// Vérifie chaque arête et chaque composante fermée, même en présence de plis.
function volumes(p){const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),d=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,d]);}});
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' sens '+k);}
  const vols=new Map();p.tri.forEach((t,i)=>{const r=root(i);if(!vols.has(r))vols.set(r,{o:t[0],v:0});const q=vols.get(r),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of vols.values())assert.ok(v>1e-14,p.nom+' volume '+v);
}
function verifier(pieces,niveau){assert.equal(pieces.length,12);const noms=new Set();let nb=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);
    nb+=p.tri.length;for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3)t[i].forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-7);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' aire');
      for(let i=3;i<6;i++)assert.ok(dot(f,t[i])/a>0,p.nom+' normale sortante');
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;}
    volumes(p);}
  for(const k of ['bulle-vitree','poutre-treillis','patins','rotor-principal','rotor-anticouple'])assert.ok(noms.has('poste-'+nom+'-'+k));
  assert.ok(lisses>50);assert.equal(nb,niveau===0?6764:1084);assert.ok(nb<=(niveau===0?7000:1100));
  assert.ok(Math.abs(max[0]-min[0]-9)<.04);assert.ok(Math.abs(max[2]-min[2]-8.94)<.08);assert.ok(Math.abs(min[1])<.001);assert.ok(max[1]>3.1&&max[1]<3.3);
}
test('enveloppe autonome, placement et limites',()=>{const {poste}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(poste.placement.recul.length,2);assert.ok(poste.placement.recul[0]>=0&&poste.placement.recul[1]>=poste.placement.recul[0]);assert.ok(poste.placement.pas>0&&poste.placement.rayon>=4.5);assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Math\.random|Date|document|window|fetch|Image|require|importScripts)\b/);});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of [0,46,-17,0xffffffff,'ferro',NaN])verifier(creer({niveau,graine}),niveau);});
test('déterminisme, saisons sans effet sur la machine, options et tableaux isolés',()=>{const a=charger(),b=charger();
  for(const niveau of [0,1]){const opts=Object.freeze({niveau,graine:'a'}),base=a.creer(opts),h=hash(base);
    assert.equal(hash(b.creer(opts)),h);assert.notEqual(hash(a.creer({niveau,graine:'b'})),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...opts,saison})),h);
    base[0].tri[0][0][0]=42;base[0].couleur[0]=42;assert.equal(hash(a.creer(opts)),h);}
  assert.equal(hash(a.creer()),hash(a.creer(null)));assert.equal(hash(a.creer()),hash(a.creer({graine:NaN,niveau:'1'})));});
