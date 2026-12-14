import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/fuel-gauge.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/fuel-gauge.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.375,16,17,18.125]);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste['fuel-gauge'];
  return {ctx,poste,creer:o=>{ctx.options=o;try{return vm.runInContext("BITUME.poste['fuel-gauge'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const comps=new Map();piece.tri.forEach((tri,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:tri[0],v:0});const c=comps.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const names=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-fuel-gauge-.+$/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,'fuel-gauge');assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      const a=t[i];assert.equal(a.length,3);assert.ok(a.every(Number.isFinite));
      if(i<3){for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],a[j]);hi[j]=Math.max(hi[j],a[j]);}}
      else assert.ok(Math.abs(Math.hypot(...a)-1)<1e-7,p.nom+' : normale unitaire');
    }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6||Math.abs(v-t[5][i])>1e-6))lisses++;
    }
    volumes(p);
  }
  assert.ok(total<=(niveau===1?300:2600),'budget : '+total);assert.ok(lisses>0);
  assert.ok(Math.abs(lo[1])<1e-10&&Math.abs(hi[1]-.03)<1e-10,'demi-disque de 30 mm ancré au sol');
  assert.ok(Math.abs(lo[2]+.03)<1e-10&&Math.abs(hi[2]-.03)<1e-10,'diamètre 60 mm');
  assert.ok(lo[0]>=-.006-1e-10&&hi[0]<=.007+1e-10,'profondeur sous 13 mm');
  for(const nom of ['carter','cerclage','cadran','graduations','reserve','pompe','fenetre','aiguille','pivot'])assert.ok(names.has('poste-fuel-gauge-'+nom));
  return total;
}
const piece=(p,n)=>p.find(x=>x.nom==='poste-fuel-gauge-'+n);
function angle(p){const a=piece(p,'aiguille').tri.flatMap(t=>t.slice(0,3)).reduce((best,q)=>Math.hypot(q[1]-.0036,q[2])>Math.hypot(best[1]-.0036,best[2])?q:best);return Math.atan2(a[1]-.0036,-a[2]);}

test('module autonome, taille et registre',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['fuel-gauge','temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
  const p=poste.placement;assert.deepEqual(Array.from(p.recul),[0,0]);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(p.pas>=.06&&p.rayon>=.03);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();let max=0;
  for(const carburant of [0,1e-10,.00004,.001,.025,.08,.15,.150001,.25,.5,.75,.9,.99,.99996,1])for(const temps of [0,.45])max=Math.max(max,verifier(creer({niveau,carburant,temps}),niveau));
  assert.ok(max>0);
});
test('balayage complet des budgets et nombre de pièces',()=>{
  const {creer}=charger();for(const niveau of [0,1])for(let i=0;i<=200;i++){const p=creer({niveau,carburant:i/200});assert.ok(p.length<=14);assert.ok(p.reduce((s,x)=>s+x.tri.length,0)<=(niveau?300:2600));}
});
test('niveau continu, décroissance lente, bornes et télémétrie prioritaire',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=carburant=>angle(creer({niveau,carburant}));assert.ok(Math.abs(a(0)-.21)<1e-9);assert.ok(Math.abs(a(1)-(Math.PI-.21))<1e-9);
    for(let i=1;i<=20;i++)assert.ok(a(i/20)>a((i-1)/20));
    const x=angle(creer({niveau,temps:0})),y=angle(creer({niveau,temps:60}));assert.ok(x>y&&x-y<.12);
    assert.ok(Math.abs(angle(creer({niveau,temps:1e6}))-a(0))<1e-9);assert.equal(a(-2),a(0));assert.equal(a(3),a(1));
    assert.equal(hash(creer({niveau,carburant:.7,temps:0})),hash(creer({niveau,carburant:.7,temps:1234})));
    assert.equal(hash(creer({niveau,carburant:0,temps:0}).filter(p=>p.nom.endsWith('-niveau'))),hash([]));
    assert.equal(hash(creer({niveau,carburant:1}).filter(p=>p.nom.endsWith('-rail'))),hash([]));
  }
});
test('réserve clignotante à 15 %, même géométrie à niveau constant',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const on=creer({niveau,carburant:.15,temps:0}),off=creer({niveau,carburant:.15,temps:.4}),cycle=creer({niveau,carburant:.15,temps:2/3});
    for(const nom of ['reserve','aiguille','niveau']){const a=piece(on,nom),b=piece(off,nom);assert.ok(a.couleur[0]>.9&&b.couleur[0]<.3);assert.ok(a.couleur[1]<.04);assert.equal(hash(a.tri),hash(b.tri));assert.equal(hash(a.couleur),hash(piece(cycle,nom).couleur));}
    const amber=piece(creer({niveau,carburant:.150001,temps:.4}),'aiguille').couleur;assert.ok(amber[1]>.3&&amber[0]>.9);
    assert.notEqual(hash(piece(creer({niveau,carburant:0,temps:0}),'aiguille').couleur),hash(piece(creer({niveau,carburant:0,temps:.4}),'aiguille').couleur));
  }
});
test('déterminisme, saisons sans effet, NaN et isolation des tableaux',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({niveau,carburant:.42,temps:11,graine:'atelier'}),p=a.creer(o),h=hash(p);a.creer({niveau:1-niveau,temps:123});
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:10,graine:99})),h);
    assert.equal(hash(b.creer(o)),h);const autre=a.creer(o);p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;p[0].couleur[0]=42;assert.equal(hash(autre),h);assert.equal(hash(a.creer(o)),h);
    const def=hash(a.creer({niveau}));for(const v of [NaN,Infinity,-Infinity,null,{},'0.5'])assert.equal(hash(a.creer({niveau,carburant:v,temps:v,consommation:v,carburantInitial:v,graine:v})),def);
    verifier(a.creer({niveau,temps:Number.MAX_VALUE,consommation:0}),niveau);
  }
});
