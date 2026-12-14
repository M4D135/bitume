import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/frene.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/frene.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const graines=[0,1,20,87,-17,0xffffffff,20261214,'frêne',''];
const saisons=['printemps','ete','automne','hiver'];
const budgets=[14000,3000,500];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['frene','temoin']);
  return {placement:ctx.BITUME.poste.frene.placement,creer(o){ctx.o=o;try{return vm.runInContext('BITUME.poste.frene.creer(o)',ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
function verifier(pieces,niveau,saison,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,min=Infinity,max=-Infinity,rayon=0,lisses=0;
  const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-frene-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'frene');assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    // Les arêtes géométriques doivent être partagées deux fois, en sens opposés.
    const edges=new Map(),vertices=new Map();let volume=0;
    const id=v=>{const key=JSON.stringify(v);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,face=cross(sub(b,a),sub(c,a)),area=Math.hypot(...face);
      assert.ok(area>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/area>1e-8);}
      if(na.some((x,i)=>Math.abs(x-nb[i])>1e-6))lisses++;
      for(const v of [a,b,c]){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
      volume+=dot(a,cross(b,c))/6;
      const ids=[a,b,c].map(id);
      for(let j=0;j<3;j++){const u=ids[j],v=ids[(j+1)%3],key=Math.min(u,v)+','+Math.max(u,v),e=edges.get(key)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(key,e);}
    }
    for(const e of edges.values())assert.deepEqual(e,[2,0],p.nom+' : arête fermée orientée');
    assert.ok(volume>0,p.nom+' : volume signé positif');
  }
  assert.ok(noms.has('poste-frene-tronc'));assert.ok(lisses>0);
  assert.ok(total<=budgets[niveau],total+' triangles au niveau '+niveau);
  assert.ok(min>=-1e-8&&min<=1e-8,'sol '+min);assert.ok(max>=16.9&&max<=17.3,'hauteur '+max);
  assert.ok(rayon<=placement.rayon,'rayon '+rayon);
  assert.equal(pieces.some(p=>p.mat===27),saison!=='hiver');
  return total;
}
test('registre autonome, taille et placement',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>0&&placement.rayon>0);assert.ok(placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:Date|document|window|fetch|require|XMLHttpRequest)\b/);
  assert.equal(hash(creer()),hash(creer({graine:87,niveau:0,saison:'automne',vent:0})));
});
for(const niveau of [0,1,2])test('LOD '+niveau+' : cotes, normales, volumes, budgets et saisons',()=>{
  const {creer,placement}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:graine===1?1:graine===0?-1:0}),niveau,saison,placement);
});
test('saisons : feuillage jaune pâle, fleurs, samares et bourgeons',()=>{
  const {creer}=charger();const p=s=>creer({saison:s});
  assert.ok(p('printemps').some(x=>x.nom.endsWith('fleurs')));assert.ok(p('ete').some(x=>x.nom.endsWith('samares')));assert.ok(p('hiver').some(x=>x.nom.endsWith('bourgeons')));
  for(const x of p('automne').filter(x=>x.nom.includes('folioles')))assert.ok(x.couleur[0]>=x.couleur[1]&&x.couleur[1]>2*x.couleur[2]);
  assert.equal(new Set(saisons.map(s=>hash(p(s)))).size,4);
  for(const niveau of [0,1,2])assert.equal(hash(creer({niveau,saison:'ete'}).find(x=>x.nom.endsWith('tronc'))),hash(creer({niveau,saison:'hiver'}).find(x=>x.nom.endsWith('tronc'))));
});
test('déterminisme, vent, options invalides et indépendance',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){
    const o=Object.freeze({graine:'frêne',niveau,saison:'ete',vent:.4}),x=a.creer(o),h=hash(x);
    assert.notEqual(h,hash(a.creer({...o,graine:1})));assert.notEqual(h,hash(a.creer({...o,vent:-.4})));
    assert.equal(h,hash(a.creer(o)));assert.equal(h,hash(b.creer(o)));
    x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(h,hash(a.creer(o)));
  }
  const h=hash(a.creer());for(const o of [null,false,{}, {graine:NaN,niveau:NaN,saison:'?',vent:Infinity}])assert.equal(h,hash(a.creer(o)));
});
