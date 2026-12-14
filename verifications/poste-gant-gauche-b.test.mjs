import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='gant-gauche-b';
const source=readFileSync(new URL('../src/poste/gant-gauche-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/gant-gauche-b.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,405,20261214,-17,0x7fffffff,0xffffffff,'cuir',''];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.o=options;try{return vm.runInContext("BITUME.poste['gant-gauche-b'].creer(o)",ctx,{timeout:2000});}finally{delete ctx.o;}}};}
function verifier(pieces,niveau){const names=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0,rayon=Infinity;
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=5);
  for(const p of pieces){assert.match(p.nom,/^poste-gant-gauche-b-.+$/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,28);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);n+=p.tri.length;
    const edges=new Map();let volume=0;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){t[i].forEach((v,k)=>{min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);});if(p.nom.endsWith('phalanges'))rayon=Math.min(rayon,Math.hypot(t[i][0],t[i][2]));}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),area=Math.hypot(...face);assert.ok(area>1e-13);
      for(const normal of t.slice(3))assert.ok(dot(face,normal)/area>0);
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      volume+=dot(t[0],cross(t[1],t[2]))/6;
      for(let j=0;j<3;j++){const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),key=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;const e=edges.get(key)||[0,0];e[0]++;e[1]+=sign;edges.set(key,e);}
    }
    for(const e of edges.values())assert.deepEqual(e,[2,0],p.nom+' : arête fermée orientée');assert.ok(volume>0,p.nom+' : volume positif');
  }
  assert.ok(n<=(niveau===1?1100:7000));assert.ok(lisses>0);assert.ok(names.has('poste-'+nom+'-bande-rouge'));assert.ok(names.has('poste-'+nom+'-pouce'));
  assert.equal(min[1],0);const dims=max.map((v,i)=>v-min[i]);assert.ok(dims[0]>.10&&dims[0]<.15);assert.ok(dims[1]>.12&&dims[1]<.16);assert.ok(dims[2]>.09&&dims[2]<.14);
  assert.ok(rayon>.009&&rayon<.015,'prise autour du rayon nominal de 13 mm');return n;}
test('enveloppe, placement et source autonome',()=>{const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.10);const code=source.replace(/\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\.random/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, graines et repli',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);hs.add(h);}assert.equal(hs.size,graines.length);}for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));for(const niveau of [undefined,null,-1,2,'1',NaN])assert.equal(hash(a.creer({niveau})),hash(a.creer()));});
test('saisons sans effet sur le cuir et indépendance des tableaux',()=>{const {creer}=charger();for(const niveau of [0,1]){const o={graine:405,niveau},b=creer(o),h=hash(b);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(creer({...o,saison,vent:1})),h);const a=creer(o);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer(o)),h);}});
