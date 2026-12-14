import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='herbe-bord-b';
const source=readFileSync(new URL('../src/poste/herbe-bord-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/herbe-bord-b.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,369,20261214,-17,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['herbe-bord-b'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau,rayon){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(), vertices=new Map(), edges=new Map(), parents=[];
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  const triangles=[];let minY=Infinity,maxY=-Infinity,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-herbe-bord-b-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,27);assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-7);}
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
      for(const v of [a,b,c]){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);assert.ok(Math.hypot(v[0],v[2])<=rayon);}
      const idx=triangles.length;triangles.push(t);parents.push(idx);
      const ids=[a,b,c].map(sommet);
      for(let j=0;j<3;j++){
        const u=ids[j],v=ids[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
        if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);
        if(es.length)parents[root(idx)]=root(es[0].idx);es.push({idx,sens});
      }
    }
  }
  // Les couleurs découpent les lames : la fermeture se vérifie sur leur union.
  for(const e of edges.values()){assert.equal(e.length,2);assert.equal(e[0].sens+e[1].sens,0);}
  const volumes=new Map();
  triangles.forEach((t,i)=>{
    const k=root(i);if(!volumes.has(k))volumes.set(k,{origine:t[0],v:0});
    const o=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,o.origine));o.v+=dot(a,cross(b,c))/6;
  });
  assert.equal(volumes.size,niveau===1?30:90);
  for(const o of volumes.values())assert.ok(o.v>0,'volume orienté vers extérieur');
  assert.equal(triangles.length,niveau===1?300:2196);assert.ok(lisses>0);
  assert.ok(Math.abs(minY)<1e-9);assert.ok(maxY>=.245&&maxY<=.304,`hauteur ${maxY}`);
  assert.ok(pieces.some(p=>p.nom.includes('-pied-'))&&pieces.some(p=>p.nom.includes('-paille-')));
}
test('herbe-bord-b : registre autonome et placement',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>0);assert.ok(p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/Math\.random|\bDate\b|\b(?:fetch|require|document|window|Image)\b/);
  verifier(creer(),0,p.rayon);
});
for(const niveau of [0,1])test('herbe-bord-b : volumes, cotes, normales, budget LOD '+niveau,()=>{
  const {creer,poste}=charger();
  for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1,[.7,0,-.8]])verifier(creer({graine,niveau,saison,vent}),niveau,poste.placement.rayon);
});
test('herbe-bord-b : saison change les couleurs, vent change les positions',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const variants=saisons.map(saison=>creer({graine:369,niveau,saison}));
    assert.equal(new Set(variants.map(p=>hash(p.map(q=>q.couleur)))).size,4);
    assert.equal(new Set(variants.map(p=>hash(p.map(q=>q.tri)))).size,1);
    assert.equal(hash(variants[2]),hash(creer({graine:369,niveau})));
    const a=creer({niveau,vent:-1}),b=creer({niveau,vent:1});
    assert.notEqual(hash(a),hash(b));
    const mx=p=>p.flatMap(q=>q.tri).reduce((s,t)=>s+t[0][0]+t[1][0]+t[2][0],0);
    assert.ok(mx(b)>mx(a),'flexion dans le sens du vent');
  }
});
test('herbe-bord-b : déterminisme, graines, repli et absence de partage mutable',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){
      const o=Object.freeze({niveau,graine,saison:'automne',vent:.4});const p=a.creer(o),h=hash(p);hashes.add(h);
      a.creer({graine:1,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
    }assert.equal(hashes.size,graines.length);
  }
  const d=hash(a.creer());for(const o of [null,false,{}, {graine:NaN},{saison:'inconnue'},{niveau:'1'},{vent:NaN}])assert.equal(hash(a.creer(o)),d);
});
