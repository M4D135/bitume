import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/carrosserie-inox.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/carrosserie-inox.js'});
const nom='carrosserie-inox',graines=[0,1,127,-17,0xffffffff,'inox',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=n=>()=>{throw Error('Dependance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['carrosserie-inox'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const vertices=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const x=a[j],y=a[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y),sign=x<y?1:-1;
    if(!edges.has(k))edges.set(k,[]);const v=edges.get(k);if(v.length)parents[root(i)]=root(v[0].i);v.push({i,sign});
  }});
  for(const [k,v] of edges){assert.equal(v.length,2,piece.nom+' arête fermée '+k);assert.equal(v[0].sign+v[1].sign,0,piece.nom+' arête orientée '+k);}
  const groups=new Map();piece.tri.forEach((tri,i)=>{const r=root(i);if(!groups.has(r))groups.set(r,{o:tri[0],v:0});const g=groups.get(r),[a,b,c]=tri.slice(0,3).map(x=>sub(x,g.o));g.v+=dot(a,cross(b,c))/6;});
  for(const g of groups.values())assert.ok(g.v>0,piece.nom+' volume positif');
}
const count=p=>p.reduce((s,q)=>s+q.tri.length,0);
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const names=new Set(),mats=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let smooth=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-carrosserie-inox-.+$/);assert.ok(!names.has(p.nom));names.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([1.125,7.125].includes(p.mat));mats.add(p.mat);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){
      assert.equal(t.length,6);for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12,p.nom+' triangle non degenere');for(const n of [na,nb,nc])assert.ok(dot(f,n)/area>1e-8,p.nom+' normale sortante');if(Math.hypot(...sub(na,nb))>1e-5)smooth++;
    }
    volumes(p);
  }
  assert.ok(mats.has(1.125)&&mats.has(7.125));assert.ok(smooth>0);assert.ok(count(pieces)<=(niveau?900:7800));
  for(const [a,b] of [[max[0]-min[0],4.2],[max[2]-min[2],1.8],[min[1],0],[max[1],1.125]])assert.ok(Math.abs(a-b)<1e-8,`cote ${a} != ${b}`);
  const tubes=pieces.find(p=>p.nom.endsWith('-tubes'));const v=tubes.tri.flatMap(t=>t.slice(0,3)).filter(p=>Math.abs(p[0]+2.085)<.02);
  assert.ok(v.some(p=>Math.abs(p[0]+2.1)<1e-8)&&v.some(p=>Math.abs(p[0]+2.07)<1e-8),'traverse de 30 mm');
  assert.ok(names.has('poste-carrosserie-inox-arceau'));assert.equal(names.has('poste-carrosserie-inox-soudures'),niveau===0);
}
test('registre autonome, taille et placement',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.ok(p.recul.length===2&&p.recul.every(Number.isFinite)&&p.recul[0]<=p.recul[1]);assert.ok(p.pas>0&&p.rayon>=Math.hypot(2.1,.9));assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.equal(hash(creer()),hash(creer({})));const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
});
for(const niveau of [0,1])test('maillage fermé, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('determinisme inter-VM, options immuables et saisons sans effet sur la carrosserie',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));a.creer({graine:10,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),ref);}
});
test('repli des entrées invalides, variantes et niveaux',()=>{
  const {creer}=charger(),def=hash(creer());for(const g of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine:g})),def);for(const n of [undefined,null,-1,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau:n})),def);
  for(const niveau of [0,1])assert.equal(new Set(graines.map(graine=>hash(creer({graine,niveau})))).size,graines.length);assert.ok(count(creer({niveau:1}))<count(creer()));
});
test('aucun partage mutable entre créations',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}});
