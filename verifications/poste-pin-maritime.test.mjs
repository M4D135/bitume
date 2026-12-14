import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/pin-maritime.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pin-maritime.js'});
const graines=[0,1,79,20261214,-17,0x7fffffff,0xffffffff,'atlantique','pin maritime',''];
const saisons=['printemps','ete','automne','hiver'],budgets=[14000,3000,500];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=ps=>ps.reduce((s,p)=>s+p.tri.length,0);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),WebSocket:interdit('WebSocket'),
    require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')}),
    crypto:Object.freeze({getRandomValues:interdit('crypto.getRandomValues')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  const poste=ctx.BITUME.poste['pin-maritime'];
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['pin-maritime'].creer(options)",ctx,{timeout:5000});}finally{delete ctx.options;}}};
}
// Vérifie chaque composante fermée par incidence orientée et volume signé.
function volumes(piece){
  const sommets=new Map(),edges=new Map(),par=Array.from(piece.tri,(_,i)=>i);
  const root=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((tr,i)=>{const a=tr.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)par[root(i)]=root(es[0][0]);es.push([i,sens]);}});
  for(const es of edges.values()){assert.equal(es.length,2,piece.nom+' : arête fermée');assert.equal(es[0][1]+es[1][1],0,piece.nom+' : orientation');}
  const vs=new Map();piece.tri.forEach((tr,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:tr[0],v:0});const q=vs.get(k),[a,b,c]=tr.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of vs.values())assert.ok(v>1e-14,piece.nom+' : volume extérieur positif '+v);
}
function verifier(ps,niveau,strict=false){
  assert.ok(Array.isArray(ps)&&ps.length>0&&ps.length<=14);
  assert.ok(total(ps)<=budgets[niveau]);assert.ok(ps.some(p=>p.nom.includes('tronc')));assert.ok(ps.some(p=>p.mat===27));
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0,base=false;
  for(const p of ps){assert.match(p.nom,/^poste-pin-maritime-.+$/);assert.equal(p.groupe,'pin-maritime');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);
    for(const tr of p.tri){assert.equal(tr.length,6);for(let j=0;j<6;j++){const v=tr[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
      if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}assert.ok(Math.hypot(v[0],v[2])<=8.5+1e-8,'rayon annoncé');if(p.nom.includes('tronc')&&v[1]===0)base=true;}
      else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');}
      const [a,b,c,na,nb,nc]=tr,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(face,n)/aire>1e-8,'normale du côté extérieur');
      if(na.some((x,i)=>Math.abs(x-nb[i])>1e-5||Math.abs(x-nc[i])>1e-5))lisses++;
    }if(strict)volumes(p);
  }
  assert.ok(base&&Math.abs(min[1])<1e-8,'sol y=0');assert.ok(Math.abs(max[1]-14)<1e-8,'hauteur nominale 14 m');
  assert.ok(max[0]-min[0]>4.5&&max[2]-min[2]>4,'houppier développé');assert.ok(lisses>0,'normales lissées');
  const tronc=ps.find(p=>p.nom==='poste-pin-maritime-tronc-ecorce');
  const haut=tronc.tri.flatMap(t=>t.slice(0,3)).filter(p=>p[1]>13.6);assert.ok(haut.length>0&&haut.every(p=>p[0]>2.0),'tronc penché vers +x');
}
test('pin maritime : module autonome, registre et placement',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['pin-maritime','temoin']);
  const p=poste.placement;assert.equal(p.raccord,0);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon===8.5&&p.souplesse>=0&&p.souplesse<=1);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0,true);
});
for(const niveau of [0,1,2])test('pin maritime : LOD '+niveau+', saisons, graines, cotes, normales et budget',()=>{
  const {creer}=charger();for(const [i,graine] of graines.entries())for(const [j,saison] of saisons.entries()){
    const ps=creer({graine,niveau,saison,vent:[-1,0,1][(i+j)%3]});verifier(ps,niveau,i===0);
  }
});
test('pin maritime : persistant toute l’année, quatre teintes saisonnières et cônes',()=>{
  const {creer}=charger();for(const niveau of [0,1,2]){const versions=saisons.map(saison=>creer({graine:79,niveau,saison}));
    const feuillage=ps=>ps.filter(p=>p.mat===27);assert.ok(versions.every(ps=>feuillage(ps).length===4));
    assert.equal(new Set(versions.map(ps=>hash(feuillage(ps).map(p=>p.couleur)))).size,4);
    assert.equal(new Set(versions.map(ps=>hash(feuillage(ps).map(p=>p.tri)))).size,1,'pin persistant : ancrages inchangés');
    assert.equal(hash(versions[2]),hash(creer({graine:79,niveau})));}
  const c=s=>creer({saison:s}).find(p=>p.nom.endsWith('-cones')).tri.length;assert.ok(c('automne')>c('printemps'));
});
test('pin maritime : déterminisme, graines, vent et appels intercalés',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){
    const empreintes=[];for(const graine of [0,79,-17,'atlantique','']){const o=Object.freeze({graine,niveau,saison:'hiver',vent:.4});const h=hash(a.creer(o));empreintes.push(h);a.creer({graine:'autre',niveau:2,saison:'ete'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);}
    assert.equal(new Set(empreintes).size,empreintes.length);assert.notEqual(hash(a.creer({niveau,vent:-1})),hash(a.creer({niveau,vent:1})));}
});
test('pin maritime : replis et absence de partage mutable',()=>{
  const {creer}=charger();const h=hash(creer());for(const o of [null,false,1,'pin',{}, {graine:NaN},{graine:Infinity},{graine:[]},{saison:'inconnue'},{niveau:'1'},{niveau:3},{vent:NaN}])assert.equal(hash(creer(o)),h);
  for(const niveau of [0,1,2]){const o={graine:79,niveau},a=creer(o),b=creer(o),ref=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),ref);assert.equal(hash(creer(o)),ref);}
  assert.ok(total(creer({niveau:2}))<total(creer({niveau:1}))&&total(creer({niveau:1}))<total(creer()));
});
