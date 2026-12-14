import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='branche-or-c',source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,447,-17,0xffffffff,20261214,'érable','', ...Array.from({length:16},(_,i)=>i*81371)];
const saisons=['printemps','ete','automne','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite')},math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true}),c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,performance:{now:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];}
// Vérifie la fermeture, les arêtes orientées et le volume de chaque composante.
function volumes(piece){const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{const v=t.slice(0,3).map(id);for(let k=0;k<3;k++){const a=v[k],b=v[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b),s=a<b?1:-1;
    if(edges.has(key)){const e=edges.get(key);assert.equal(e.count,1,piece.nom+' arête non-manifold');assert.equal(e.s+s,0,piece.nom+' orientation');e.count++;parent[root(i)]=root(e.i);}
    else edges.set(key,{i,s,count:1});}});
  for(const e of edges.values())assert.equal(e.count,2,piece.nom+' arête ouverte');
  const comps=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!comps.has(r))comps.set(r,{p:t[0],v:0});const q=comps.get(r),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.p));q.v+=dot(a,cross(b,c))/6;});
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' volume positif : '+c.v);return comps.size;}
function verifier(pieces,niveau,saison){assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);let count=0,feuilles=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();
  for(const p of pieces){assert.match(p.nom,/^poste-branche-or-c-/);assert.ok(!names.has(p.nom));names.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);count+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-8);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,p.nom+' dégénérescence');for(const v of t.slice(3))assert.ok(dot(v,n)/a>0,p.nom+' normale sortante');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    const n=volumes(p);if(p.nom.includes('-feuille-'))feuilles+=n;
  }
  assert.ok(lisses>0);assert.ok(count<=(niveau===1?500:3000),String(count));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[0]-min[0]-2.6)<.04,JSON.stringify([min,max]));
  assert.ok(max[1]<1&&max[1]>.40);assert.ok(max[2]-min[2]<1.65);
  if(saison==='hiver')assert.ok(feuilles<=9);else if(niveau===0)assert.ok(feuilles>=45&&feuilles<=70);else assert.ok(feuilles>=15&&feuilles<=20);
  return {count,feuilles};}
test('registre autonome, placement métrique, taille et interdictions',()=>{const p=charger();assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);const x=p.placement;assert.ok(x.recul[0]>=0&&x.recul[1]>=x.recul[0]&&x.pas>0&&x.souplesse>=0&&x.souplesse<=1&&x.rayon>=1.3&&x.raccord===0);
  assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, saisons et budget niveau '+niveau,()=>{const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison}),niveau,saison);});
test('53 feuilles à cinq lobes, LOD allégé, fleurs, samares et chute hivernale',()=>{const p=charger(),graine=447;
  const a=p.creer({graine}),b=p.creer({graine,niveau:1});assert.deepEqual(verifier(a,0,'automne'),{count:2958,feuilles:53});assert.deepEqual(verifier(b,1,'automne'),{count:490,feuilles:17});
  for(const saison of saisons)assert.notEqual(hash(p.creer({graine,saison})),hash(p.creer({graine,saison:saisons[(saisons.indexOf(saison)+1)%4]})));
  assert.ok(p.creer({graine,saison:'printemps'}).some(p=>p.nom.endsWith('fleurs')));assert.ok(p.creer({graine,saison:'ete'}).some(p=>p.nom.endsWith('samares')));});
test('déterminisme, vent borné, repli des entrées invalides et indépendance',()=>{const p=charger(),q=charger(),d=hash(p.creer());for(const o of [undefined,null,0,false,{}, {graine:NaN},{graine:Infinity},{saison:'inconnue'},{vent:NaN},{vent:Infinity},{niveau:'1'}])assert.equal(hash(p.creer(o)),d);
  for(const niveau of [0,1])for(const graine of [0,447,-17,'érable']){const o=Object.freeze({graine,niveau,saison:'automne',vent:.4}),a=p.creer(o),h=hash(a);p.creer({graine:9,niveau:1-niveau,saison:'hiver'});assert.equal(hash(p.creer(o)),h);assert.equal(hash(q.creer(o)),h);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(p.creer(o)),h);assert.notEqual(hash(p.creer({...o,vent:-.4})),h);}
  assert.notEqual(hash(p.creer({graine:1})),hash(p.creer({graine:2})));});
