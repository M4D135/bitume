import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='trappe-roue', source=readFileSync(new URL('../src/poste/trappe-roue.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/trappe-roue.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[temoin&&'temoin',nom].sort());
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['trappe-roue'].creer(options)",ctx,{timeout:1000});}finally{delete ctx.options;}}};
}
function verifierVolume(p){
  const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);if(!edges.has(k))edges.set(k,[]);
    const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);}});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const volumes=new Map();p.tri.forEach((t,i)=>{const r=root(i);if(!volumes.has(r))volumes.set(r,{o:t[0],v:0});
    const c=volumes.get(r),[a,b,d]=t.slice(0,3).map(x=>sub(x,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of volumes.values())assert.ok(c.v>0,p.nom+' volume positif');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisse=0;
  for(const p of pieces){assert.match(p.nom,/^poste-trappe-roue-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,1.25,7.25].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3)t[i].forEach((v,j)=>{min[j]=Math.min(min[j],v);max[j]=Math.max(max[j],v);});else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-8);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' aire');
      for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' normale sortante');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisse++;
    }verifierVolume(p);
  }
  assert.ok(lisse>0);assert.equal(total,niveau===1?180:1380);assert.ok(total<=(niveau===1?180:1400));
  for(const [a,b] of [[min[0],-.25],[max[0],.25],[min[1],0],[max[1],.5],[min[2],.002],[max[2],.034]])assert.ok(Math.abs(a-b)<1e-9,`cote ${a} != ${b}`);
  const trouver=s=>pieces.find(p=>p.nom==='poste-trappe-roue-'+s);
  const joint=trouver('joint'),loquet=trouver('loquet-hexagonal');assert.equal(joint.mat,7.25);assert.equal(loquet.mat,1.25);
  assert.ok(joint.couleur.every(x=>x<.03));assert.ok(loquet.tri.flatMap(t=>t.slice(0,3)).every(v=>Math.hypot(v[0],v[1]-.25)<=.024+1e-10));
  const q=pieces.filter(p=>p.nom.includes('quartier-'));assert.equal(q.length,4);
  for(let k=0;k<4;k++){const a=k*Math.PI/2;for(const t of q[k].tri)for(const v of t.slice(0,3)){
    const x=v[0]*Math.cos(a)+(v[1]-.25)*Math.sin(a),y=-v[0]*Math.sin(a)+(v[1]-.25)*Math.cos(a);
    assert.ok(x>=.0023-1e-9&&y>=.0023-1e-9,'quartiers réellement séparés');}}
}
test('enveloppe autonome, placement et taille',()=>{const {placement,creer}=charger();assert.equal(hash(placement),hash({recul:[0,0],pas:.5,souplesse:0,rayon:.25,raccord:0}));assert.ok(Buffer.byteLength(source)<=14000);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of [0,1,46,-17,0xffffffff,'ferro','',NaN,Infinity,null])verifier(creer({niveau,graine}),niveau);});
test('déterminisme, saisons sans effet mécanique, vent et options invalides',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const opts=Object.freeze({graine:46,niveau});const ref=hash(a.creer(opts));for(const saison of saisons){assert.equal(hash(a.creer({...opts,saison,vent:1})),ref);assert.equal(hash(b.creer({...opts,saison})),ref);}assert.notEqual(hash(a.creer({graine:1,niveau})),ref);assert.equal(hash(a.creer({graine:NaN,niveau})),ref);assert.equal(hash(a.creer(opts)),ref);const mut=a.creer(opts);mut[0].tri[0][0][0]=42;mut[0].couleur[0]=42;assert.equal(hash(a.creer(opts)),ref);}});
