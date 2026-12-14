import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='boite-arriere-c', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const graines=[0,1,506,20261214,-17,0xffffffff,'magnésium',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function volumes(p){
  const edges=new Map(), parents=p.tri.map((_,i)=>i), pts=new Map();
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const key=JSON.stringify(v);if(!pts.has(key))pts.set(key,pts.size);return pts.get(key);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],key=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);
    if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,sens]);
  }});
  for(const [key,e] of edges){assert.equal(e.length,2,p.nom+' arête '+key);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const composantes=new Map();
  p.tri.forEach((t,i)=>{const k=racine(i);if(!composantes.has(k))composantes.set(k,{o:t[0],v:0});const c=composantes.get(k),[a,b,d]=t.slice(0,3).map(x=>sub(x,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of composantes.values())assert.ok(c.v>1e-14,p.nom+' volume extérieur');
}
function verifier(ps,niveau){
  assert.ok(ps.length>0&&ps.length<=14);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of ps){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(let j=0;j<6;j++){assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-7);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' dégénérescence');for(const nn of t.slice(3))assert.ok(dot(f,nn)/aire>1e-8,p.nom+' normale extérieure');
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-6))lisses++;
    }
    volumes(p);
  }
  assert.equal(n,niveau===0?5972:888);assert.ok(n<=(niveau===0?6000:900));assert.ok(lisses>20);
  assert.ok(Math.abs(max[0]-min[0]-.55)<1e-8,'longueur 55 cm');assert.ok(Math.abs(min[1])<1e-8,'sol');assert.ok(max[1]>.28&&max[1]<.34,'hauteur');
  assert.ok(max[2]>.54&&max[2]<.59&&Math.abs(max[2]+min[2])<1e-8,'train arrière symétrique');
  for(const famille of ['carter-magnesium','nervures-fonderie','plans-usines','boulonnerie','cardans-acier','soufflets','triangles-arriere','ancrages'])assert.ok(noms.has('poste-'+nom+'-'+famille));
  return n;
}
test('module autonome et placement',()=>{const p=charger(),x=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(x.souplesse,0);assert.equal(x.raccord,0);assert.ok(x.pas>0&&x.rayon>=.56&&x.recul.length===2);assert.doesNotMatch(source,/\bMath\.random\b|\b(?:Date|document|window|fetch|WebSocket|require)\b/);});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, saisons mécaniques neutres, repli et isolation',()=>{const p=charger(),q=charger();for(const niveau of [0,1]){
  const h=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),a=p.creer(o),e=empreinte(a);h.add(e);p.creer({graine:17,niveau:1-niveau});assert.equal(empreinte(p.creer(o)),e);assert.equal(empreinte(q.creer(o)),e);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(p.creer({...o,saison,vent:1})),e);
    a[0].couleur[0]=42;a[0].tri[0][0][0]=42;assert.equal(empreinte(p.creer(o)),e);
  }assert.equal(h.size,graines.length);
}const e=empreinte(p.creer());for(const o of [null,false,{}, {graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:2}])assert.equal(empreinte(p.creer(o)),e);});
