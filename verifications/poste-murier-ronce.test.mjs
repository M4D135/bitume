import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='murier-ronce';
const source=readFileSync(new URL('../src/poste/murier-ronce.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/murier-ronce.js'});
const saisons=['printemps','ete','automne','hiver'],graines=[0,1,31,20261214,-17,0xffffffff,'ronce',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('API interdite');},math=Object.create(Math),temoin=Object.freeze({intact:true});Object.defineProperty(math,'random',{value:interdit});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,WebSocket:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste[nom],creer(o){ctx.o=o;try{return vm.runInContext("BITUME.poste['murier-ronce'].creer(o)",ctx,{timeout:2000});}finally{delete ctx.o;}}};}
function verifier(pieces,niveau,saison){assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){assert.match(p.nom,/^poste-murier-ronce-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok([26,27,17].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    const edges=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i),root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
    for(let i=0;i<p.tri.length;i++){const t=p.tri[i];assert.equal(t.length,6);for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12,'triangle dégénéré '+p.nom);for(const n of [na,nb,nc])assert.ok(dot(f,n)/area>1e-8,'normale inversée '+p.nom);if(na.some((v,j)=>Math.abs(v-nb[j])>1e-6))lisses++;
      const ids=t.slice(0,3).map(id);for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;const list=edges.get(k)||[];if(list.length)parents[root(i)]=root(list[0][0]);list.push([i,sens]);edges.set(k,list);}}
    for(const e of edges.values()){assert.equal(e.length,2,'arête ouverte '+p.nom);assert.equal(e[0][1]+e[1][1],0,'arête inversée '+p.nom);}
    const vols=new Map();p.tri.forEach((t,i)=>{const k=root(i),v=vols.get(k)||{o:t[0],v:0},[a,b,c]=t.slice(0,3).map(x=>sub(x,v.o));v.v+=dot(a,cross(b,c))/6;vols.set(k,v);});for(const v of vols.values())assert.ok(v.v>0,'volume inversé '+p.nom+': '+v.v);
  }
  assert.ok(total<=(niveau===1?450:4400),'budget '+total);assert.ok(lisses>0);assert.ok(Math.abs(max[0]-min[0]-3)<1e-8);assert.ok(Math.abs(max[2]-min[2]-1.2)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[1]-1.2)<1e-8);
  const nomsFruits=['vertes','rouges','noires'].map(c=>'poste-'+nom+'-mures-'+c);for(const n of nomsFruits)assert.equal(noms.has(n),saison==='ete'||saison==='automne');assert.equal(noms.has('poste-'+nom+'-fleurs'),saison==='printemps');return total;}
test('ronce : autonomie, registre et placement',()=>{const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=1.5&&p.souplesse>=0&&p.souplesse<=1&&p.raccord===0);assert.equal(hash(creer()),hash(creer({saison:'automne'})));});
for(const niveau of [0,1])test('ronce : volumes, cotes, normales, saisons et budget niveau '+niveau,()=>{const {creer}=charger();for(const saison of saisons)for(const graine of graines)verifier(creer({graine,niveau,saison}),niveau,saison);});
test('ronce : déterminisme, variété, vent et options invalides',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.7}),p=a.creer(o),h=hash(p);hs.add(h);a.creer({graine:7,niveau:1-niveau,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({...o,vent:-.7})),h);assert.notEqual(hash(a.creer({...o,saison:'ete'})),h);assert.ok(verifier(p,niveau,'automne')>0);}assert.equal(hs.size,graines.length);}
  const h=hash(a.creer());for(const o of [null,false,{}, {graine:NaN,vent:Infinity,niveau:'1',saison:'?'},{graine:{},vent:null,saison:null}])assert.equal(hash(a.creer(o)),h);});
test('ronce : LOD et absence de partage mutable',()=>{const {creer}=charger();for(const saison of saisons){const a=creer({saison}),b=creer({saison,niveau:1}),h=hash(creer({saison}));assert.ok(verifier(b,1,saison)<verifier(a,0,saison));a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(creer({saison})),h);}});
