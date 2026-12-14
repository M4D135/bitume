import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='mur-soutenement';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,105,20261214,-17,0xffffffff,'montagne','',...Array.from({length:32},(_,i)=>i*7919)];
const saisons=['printemps','ete','automne','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin={};const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);return c.BITUME.poste[nom];}
function verifier(pieces,niveau){let total=0,lisses=0;const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-mur-soutenement-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([7,23,26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
    function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
    const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
    p.tri.forEach((t,index)=>{assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3)for(let a=0;a<3;a++){min[a]=Math.min(min[a],t[i][a]);max[a]=Math.max(max[a],t[i][a]);}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' dégénérescence');for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale inversée');if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      const ids=[a,b,c].map(id);for(let i=0;i<3;i++){const u=ids[i],v=ids[(i+1)%3],k=Math.min(u,v)+','+Math.max(u,v);if(!aretes.has(k))aretes.set(k,[]);const ar=aretes.get(k);if(ar.length)parents[root(index)]=root(ar[0][0]);ar.push([index,u<v?1:-1]);}
    });
    for(const a of aretes.values()){assert.equal(a.length,2,p.nom+' arête ouverte');assert.equal(a[0][1]+a[1][1],0,p.nom+' orientation');}
    const volumes=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});for(const {v} of volumes.values())assert.ok(v>1e-14,p.nom+' volume positif');
  }
  assert.ok(total<=(niveau===0?5600:600),'budget '+total);assert.ok(lisses>0);assert.ok(Math.abs(min[0]+3)<1e-8&&Math.abs(max[0]-3)<1e-8,'longueur 6 m');assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-3)<1e-8,'hauteur 3 m et sol');assert.ok(min[2]>=-.7&&max[2]<=.72+1e-8,'épaisseur');for(const n of ['mortier','chaperon','ombre','humide','feuille'])assert.ok(noms.has('poste-'+nom+'-'+n),n);return total;}
test('enveloppe, placement et source autonome',()=>{const p=charger(),q=p.placement;assert.equal(q.raccord,6);assert.equal(q.pas,6);assert.ok(q.recul[0]>=0&&q.recul[1]>=q.recul[0]);assert.ok(q.rayon>=3&&q.souplesse===0);assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|Date)\b|Math\.random/);assert.equal(hash(p.creer()),hash(p.creer({})));});
for(const niveau of [0,1])test('normales, volumes, cotes, budget et saisons LOD '+niveau,()=>{const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison}),niveau);});
test('déterminisme inter-VM, options invalides, variations et saisons',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){for(const graine of graines.slice(0,8)){const o=Object.freeze({graine,niveau,saison:'ete'}),h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);}assert.equal(new Set(saisons.map(saison=>hash(a.creer({niveau,saison})))).size,4);assert.notEqual(hash(a.creer({niveau,graine:1})),hash(a.creer({niveau,graine:2})));}const h=hash(a.creer());for(const o of [null,NaN,false,{graine:NaN,niveau:Infinity,saison:'invalide'},{graine:Infinity}])assert.equal(hash(a.creer(o)),h);});
test('raccord et barbacanes : extrémités fixes, trois cavités à la même cote aux deux LOD',()=>{const p=charger();for(const niveau of [0,1]){const a=p.creer({niveau,graine:1}),b=p.creer({niveau,graine:2});const seam=ps=>ps.filter(x=>/mortier|chaperon/.test(x.nom)).flatMap(x=>x.tri).flatMap(t=>t.slice(0,3)).filter(v=>v[0]===-3||v[0]===3);assert.equal(hash(seam(a)),hash(seam(b)));const ombre=a.find(x=>x.nom.endsWith('-ombre'));for(const x of [-1.98,0,1.98]){const vs=ombre.tri.flatMap(t=>t.slice(0,3)).filter(v=>Math.abs(v[0]-x)<.12);assert.ok(vs.length>0);assert.ok(vs.every(v=>v[1]>.51&&v[1]<.69&&v[2]>-.32));}assert.ok(ombre.tri.every(t=>t.slice(0,3).every(v=>v[2]>-.32)));}});
