import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='erable-or-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'érable',''];
const saisons=['automne','printemps','ete','hiver'];
const budgets=[7000,1500,250];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const module=ctx.BITUME.poste[nom];
  assert.equal(typeof module.creer,'function');
  return {module,ctx,creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);let triangles=0,minY=Infinity,maxY=-Infinity,radius=0,lisse=0;
  const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-erable-or-e-.+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);triangles+=p.tri.length;
    const aretes=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
    const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
    for(const [i,t] of p.tri.entries()){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);radius=Math.max(radius,Math.hypot(v[0],v[2]));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>1e-8);}
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisse++;
      const ids=t.slice(0,3).map(id);
      for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
        if(!aretes.has(k))aretes.set(k,[]);const es=aretes.get(k);if(es.length)parents[root(i)]=root(es[0].i);es.push({i,sens});}
    }
    for(const es of aretes.values()){assert.equal(es.length,2,p.nom+' arête fermée');assert.equal(es[0].sens+es[1].sens,0,p.nom+' orientation');}
    const volumes=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
    for(const q of volumes.values())assert.ok(q.v>0,p.nom+' volume extérieur');
  }
  assert.ok(noms.has('poste-'+nom+'-tronc'));assert.ok(lisse>0);
  assert.ok(triangles<=budgets[niveau],String(triangles));assert.ok(Math.abs(minY)<1e-8,'sol '+minY);
  assert.ok(maxY>=13.5&&maxY<=14.6,'hauteur '+maxY);assert.ok(radius<=6,'rayon '+radius);
  if(saison==='hiver')assert.ok(!pieces.some(p=>p.nom.includes('feuille-')));else assert.ok(pieces.some(p=>p.nom.includes('feuille-')));
  return triangles;
}
test('registre isolé, taille, placement, défauts',()=>{
  const {module,ctx,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source)<=14000);const p=module.placement;
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon===6&&p.raccord===0);
  const def=hash(creer());for(const o of [null,false,{}, {graine:NaN,niveau:NaN,vent:Infinity,saison:'inconnue'}])assert.equal(hash(creer(o)),def);
  assert.equal(hash(creer({saison:'automne'})),def);
});
for(const niveau of [0,1,2])test('géométrie fermée, normales, cotes, saisons et demi-budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:.4}),niveau,saison);
});
test('déterminisme, variabilité et indépendance',()=>{
  const a=charger(),b=charger();for(let niveau=0;niveau<3;niveau++){
    const o=Object.freeze({graine:'érable',niveau,saison:'automne',vent:.2});const p=a.creer(o),h=hash(p);
    a.creer({graine:93,niveau:(niveau+1)%3,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({...o,graine:42})),h);assert.notEqual(hash(a.creer({...o,saison:'ete'})),h);
    p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
});
test('saisons : même charpente, fleurs et samares saisonnières, hiver nu',()=>{
  const {creer}=charger();const p=saisons.map(saison=>creer({graine:46,saison}));
  const bois=ps=>ps.filter(x=>x.mat===26);for(const ps of p.slice(1))assert.equal(hash(bois(ps)),hash(bois(p[0])));
  assert.ok(p[1].some(x=>x.nom.endsWith('fleurs')));assert.ok(p[2].some(x=>x.nom.endsWith('samares')));
  assert.ok(p[3].every(x=>!x.nom.includes('feuille-')));
  const t=[0,1,2].map(niveau=>creer({niveau}).reduce((a,p)=>a+p.tri.length,0));assert.ok(t[0]>t[1]&&t[1]>t[2]);
});
