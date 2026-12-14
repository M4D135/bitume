import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tronc-chene-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'chêne','',987654321];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const module=ctx.BITUME.poste[nom];
  return {ctx,module,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set(),aretes=new Map();
  let triangles=0,volume=0,lisses=0,radPied=0,radFut=0,minFut=Infinity;
  const cle=p=>JSON.stringify(p);
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-tronc-chene-a-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,26);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);triangles++;
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){
        const v=t[i],r=Math.hypot(v[0],v[2]);
        for(let d=0;d<3;d++){min[d]=Math.min(min[d],v[d]);max[d]=Math.max(max[d],v[d]);}
        if(v[1]===0)radPied=Math.max(radPied,r);
        if(v[1]>1.15&&v[1]<1.7){radFut=Math.max(radFut,r);minFut=Math.min(minFut,r);}
        const aa=cle(v),bb=cle(t[(i+1)%3]),key=aa<bb?aa+'|'+bb:bb+'|'+aa;
        const edge=aretes.get(key)||[0,0];edge[0]++;edge[1]+=aa<bb?1:-1;aretes.set(key,edge);
      }
    }
  }
  // Surface fermée globalement : les couleurs partitionnent un même fût.
  for(const [nb,sens] of aretes.values()){assert.equal(nb,2);assert.equal(sens,0);}
  assert.ok(volume>.9&&volume<3.1);assert.ok(lisses>0);
  assert.equal(min[1],0);assert.equal(max[1],5);
  assert.ok(radPied>.56&&radPied<.99,'empattement de racines');
  assert.ok(radFut>.33&&radFut<.44&&minFut>.22&&minFut<.35,'diamètre nominal de 0,70 m');
  assert.equal(triangles,niveau===0?3360:576);assert.ok(triangles<=(niveau===0?3500:600));
  return triangles;
}
test('enveloppe autonome, placement et registre préservés',()=>{
  const {ctx,module,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[ 'temoin',nom].sort());
  assert.equal(typeof module.creer,'function');assert.equal(module.placement.souplesse,0);assert.equal(module.placement.raccord,0);assert.ok(module.placement.recul[0]>=module.placement.rayon);assert.ok(module.placement.pas>2*module.placement.rayon);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);verifier(creer(),0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, diversité des graines et absence de mutation',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const signatures=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));signatures.add(ref);a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);}
    assert.equal(signatures.size,graines.length);
    const p=a.creer({niveau}),q=a.creer({niveau}),ref=hash(q);p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;p[0].couleur[0]=42;assert.equal(hash(q),ref);assert.equal(hash(a.creer({niveau})),ref);
  }
});
test('saisons : bois permanent, patine du pied seulement',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const def=creer({niveau,saison:'automne'});assert.equal(hash(creer({niveau})),hash(def));
    for(const saison of saisons){const p=creer({niveau,saison});verifier(p,niveau);assert.equal(hash(p.map(x=>x.tri)),hash(def.map(x=>x.tri)));for(const x of p)if(!x.nom.endsWith('patine-pied'))assert.equal(hash(x.couleur),hash(def.find(y=>y.nom===x.nom).couleur));}
  }
  assert.notEqual(hash(creer({saison:'ete'})),hash(creer({saison:'hiver'})));
});
test('options invalides : repli déterministe',()=>{
  const {creer}=charger(),ref=hash(creer());for(const o of [undefined,null,false,0,'chêne',{}])assert.equal(hash(creer(o)),ref);
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),ref);
  for(const niveau of [undefined,null,0,-1,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),ref);
  assert.equal(hash(creer({saison:'inconnue'})),ref);
});
