import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='chene-sombre-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const count=p=>p.reduce((s,x)=>s+x.tri.length,0);
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,543,20261214,-17,0xffffffff,'chêne',''];
const budgets=[14000,3000,500];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    setTimeout:interdit,setInterval:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:3000});}finally{delete ctx.options;}}};
}
// Vérifier fermeture, sens opposé des deux occurrences de chaque arête et volume positif par composante.
function volumes(p){
  const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(edges.has(k)){const e=edges.get(k);e.n++;e.s+=sens;parent[root(i)]=root(e.i);}else edges.set(k,{n:1,s:sens,i});}});
  for(const e of edges.values()){assert.equal(e.n,2,p.nom+' arête fermée');assert.equal(e.s,0,p.nom+' orientation');}
  const comps=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});
    const c=comps.get(k),[a,b,d]=t.slice(0,3).map(x=>sub(x,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,p.nom+' volume positif');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);assert.ok(count(pieces)<=budgets[niveau]);
  const noms=new Set();let minY=Infinity,maxY=-Infinity,r=0,diam=0;
  for(const p of pieces){assert.match(p.nom,/^poste-chene-sombre-d-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0]));assert.ok(Math.hypot(...f)>1e-12);
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(f,v)>0);}
      for(const v of t.slice(0,3)){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);r=Math.max(r,Math.hypot(v[0],v[2]));
        if(p.nom.endsWith('-tronc')&&v[1]>.95&&v[1]<1.60)diam=Math.max(diam,2*Math.hypot(v[0],v[2]));}}
    volumes(p);
  }
  assert.ok(noms.has('poste-'+nom+'-tronc'));assert.ok(pieces.some(x=>x.nom.includes('-feuilles-')));
  assert.ok(minY>=-1e-8&&minY<1e-8,'sol y=0');assert.ok(maxY>=15.90&&maxY<16.25,'hauteur 16 m : '+maxY);
  assert.ok(r<=10.4,'rayon de placement : '+r);assert.ok(diam>.48&&diam<1.6,'fût de 0,7 m autour de son axe courbe');
}
test('enveloppe autonome, placement, taille',()=>{const {placement,creer}=charger();
  assert.ok(Buffer.byteLength(source)<=14000);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);
  assert.ok(placement.pas>0&&placement.souplesse>=0&&placement.souplesse<=1&&placement.rayon===10.4&&placement.raccord===0);
  assert.equal(hash(creer()),hash(creer({graine:543,niveau:0,saison:'automne',vent:0})));
  assert.equal(hash(creer({graine:NaN,niveau:NaN,saison:'inconnue',vent:Infinity})),hash(creer()));
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
});
for(const niveau of [0,1,2])test('géométrie, cotes, normales, volumes, budgets LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:graine===1?1:-1}),niveau);
});
test('saisons : palette, chute des feuilles et fruits ; charpente conservée',()=>{const {creer}=charger();
  for(const niveau of [0,1,2]){const p=saisons.map(saison=>creer({graine:543,niveau,saison}));
    const feuille=x=>x.filter(a=>a.nom.includes('-feuilles-'));const tronc=x=>x.filter(a=>a.mat===26);
    assert.equal(new Set(p.map(x=>hash(feuille(x)))).size,4);assert.ok(count(feuille(p[3]))<count(feuille(p[2]))*.5);
    assert.equal(new Set(p.map(x=>hash(tronc(x)))).size,1);}
  assert.ok(creer({saison:'printemps'}).some(x=>x.nom.endsWith('-bourgeons')));
  assert.ok(creer({saison:'automne'}).some(x=>x.nom.endsWith('-glands')));
  for(const saison of ['ete','hiver'])assert.ok(!creer({saison}).some(x=>/glands|bourgeons/.test(x.nom)));
});
test('déterminisme, graines, vent et isolation des résultats',()=>{const a=charger(),b=charger();
  for(const niveau of [0,1,2]){const o=Object.freeze({graine:'lisière',niveau,saison:'automne',vent:.35});const p=a.creer(o),h=hash(p);
    assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);assert.notEqual(hash(a.creer({...o,vent:-.5})),h);
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
  const c=[0,1,2].map(niveau=>count(a.creer({niveau})));assert.ok(c[0]>c[1]&&c[1]>c[2]);
});
