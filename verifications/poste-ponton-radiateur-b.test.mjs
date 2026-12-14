import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='ponton-radiateur-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'ponton','',NaN];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    setTimeout:interdit,setInterval:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.options=o;
    try{return vm.runInContext("BITUME.poste['ponton-radiateur-b'].creer(options)",ctx,{timeout:2000});}
    finally{delete ctx.options;}}};
}
function volumes(triangles){
  const edges=new Map(),parents=triangles.map((_,i)=>i),ids=new Map();
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const key=JSON.stringify(p);if(!ids.has(key))ids.set(key,ids.size);return ids.get(key);};
  triangles.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],key=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);
    if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);}});
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const comps=new Map();triangles.forEach((tri,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:tri[0],v:0});
    const c=comps.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,'volume orienté vers extérieur');return comps.size;
}
// Rayon axial : intersection avec un triangle dans le plan transversal y-z.
function touche(tri,y,z,xmin,xmax){const [a,b,c]=tri,u=sub(b,a),v=sub(c,a),d=u[1]*v[2]-u[2]*v[1];
  if(Math.abs(d)<1e-14)return false;const yy=y-a[1],zz=z-a[2],s=(yy*v[2]-zz*v[1])/d,t=(u[1]*zz-u[2]*yy)/d;
  if(s<0||t<0||s+t>1)return false;const x=a[0]+s*u[0]+t*v[0];return x>xmin&&x<xmax;}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=7);const noms=new Set(),shell=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0,fins=0;const mats=new Set([16,7.125,7,1.125]);
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
      if(j>=3)assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);else for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12);
      for(const v of t.slice(3))assert.ok(dot(v,n)/a>0,'normale tournée du côté de la face');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    const role=p.nom.slice(('poste-'+nom+'-').length);
    if(['rouge','blanc','conduit'].includes(role))shell.push(...p.tri);
    else{const count=volumes(p.tri);if(['ailettes','ombre'].includes(role))fins+=count;}
  }
  assert.equal(volumes(shell),1,'coque tubulaire fermée entre les trois matières');assert.ok(lisses>100);
  assert.equal(fins,niveau===0?43:13);assert.ok(total<=(niveau===0?5000:800));
  assert.ok(Math.abs(max[0]-min[0]-1.1)<1e-9);assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>.40&&max[1]<.43);
  assert.ok(max[2]-min[2]>.47&&max[2]-min[2]<.52);
  assert.ok(!shell.some(t=>touche(t,.219,0,.39,.56)),'entrée non bouchée');
  assert.ok(!shell.some(t=>touche(t,.142,-.055,-.56,-.44)),'sortie non bouchée');
  const core=pieces.filter(p=>/-(ailettes|ombre|tubes|collecteurs|cadre)$/.test(p.nom)).flatMap(p=>p.tri);
  assert.ok(core.some(t=>touche(t,.121,.014,.28,.40)),'radiateur présent en retrait');
  return total;
}
test('registre isolé, placement, source et défauts',()=>{const {creer,placement}=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);assert.ok(placement.rayon>=.6);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  const h=hash(creer());for(const o of [null,{},0,false,{graine:NaN},{niveau:'1'},{niveau:2}])assert.equal(hash(creer(o)),h);
  assert.equal(verifier(creer(),0),4632);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)assert.equal(verifier(creer({graine,niveau}),niveau),niveau===0?4632:540);
});
test('graines, saisons et appels intercalés entre VM',()=>{const a=charger(),b=charger();
  for(const niveau of [0,1]){const hs=new Set();for(const graine of graines.slice(0,-1)){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hs.add(h);
    a.creer({graine:79,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h,'pièce automobile insensible aux saisons');}
    assert.equal(hs.size,graines.length-1);}
});
test('créations indépendantes et LOD réduit',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);
  a[0].couleur[0]=9;a[0].tri[0][0][0]=9;a[0].tri[0][3][0]=9;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
  assert.ok(creer({niveau:1}).reduce((a,p)=>a+p.tri.length,0)<creer({niveau:0}).reduce((a,p)=>a+p.tri.length,0));});
