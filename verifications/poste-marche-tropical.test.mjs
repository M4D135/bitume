import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/marche-tropical.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/marche-tropical.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,142,-17,0xffffffff,20261214,'marché','',NaN,Infinity];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('timer')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['marche-tropical','temoin']);
  const poste=c.BITUME.poste['marche-tropical'];
  return {poste,creer(options){c.options=options;try{return vm.runInContext("BITUME.poste['marche-tropical'].creer(options)",c,{timeout:2000});}finally{delete c.options;}}};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-marche-tropical-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'marche-tropical');assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom);for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');if(na.some((v,i)=>Math.abs(v-nb[i])>1e-6||Math.abs(v-nc[i])>1e-6))lisses++;
      volume+=dot(a,cross(b,c))/6;
      // Chaque arête doit avoir autant de parcours dans les deux sens.
      const s=[a,b,c].map(x=>JSON.stringify(x));for(let i=0;i<3;i++){const u=s[i],v=s[(i+1)%3],k=u<v?u+'|'+v:v+'|'+u;aretes.set(k,(aretes.get(k)||0)+(u<v?1:-1));}
    }
    assert.ok(volume>0,p.nom+' : volume signé');for(const v of aretes.values())assert.equal(v,0,p.nom+' : arête fermée');
  }
  for(const k of ['bois','tole','bache','osier','banane','vert','orange','rouge','gomme','carrosserie','selle','chrome','ivoire'])assert.ok(noms.has('poste-marche-tropical-'+k),k+' absent');
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?900:8000),String(total));assert.ok(Math.abs(min[1])<1e-8);assert.ok(min[0]>=-1.15&&max[0]<=2);assert.ok(min[2]>=-1.8&&max[2]<=2.25);assert.ok(max[0]-min[0]>2.9&&max[2]-min[2]>3.8);assert.ok(max[1]>2.7&&max[1]<2.95);return total;
}
test('registre autonome, taille et placement',()=>{const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>2*p.rayon&&p.rayon>=3&&p.souplesse===0&&p.raccord===0);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales, budgets et graines : niveau '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons non végétatives et replis',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){for(const graine of [0,142,-17,'marché']){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));a.creer({graine:3,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),ref);}
  assert.notEqual(hash(a.creer({graine:1,niveau})),hash(a.creer({graine:2,niveau})));}
  for(const o of [undefined,null,0,false,{}, {graine:NaN},{graine:Infinity},{graine:{}}])assert.equal(hash(a.creer(o)),hash(a.creer()));
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
test('les créations ne partagent pas de tableaux mutables',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}});
