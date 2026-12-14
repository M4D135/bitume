import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/echappement.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/echappement.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,156,-17,0xffffffff,20261214,'inox',''];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste.echappement.creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set(),aretes=new Map();
  const ids=new Map(),parents=[],tris=[];
  const id=p=>{const cle=p.map(v=>Math.round(v*1e8)).join(',');if(!ids.has(cle))ids.set(cle,ids.size);return ids.get(cle);};
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  for(const p of pieces){
    assert.match(p.nom,/^poste-echappement-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'echappement');assert.ok([1.125,1.25,7].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom);
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const k=tris.length;tris.push(t);parents.push(k);const ii=[id(a),id(b),id(c)];
      for(let j=0;j<3;j++){const u=ii[j],v=ii[(j+1)%3],cle=Math.min(u,v)+','+Math.max(u,v);assert.notEqual(u,v);const voisins=aretes.get(cle)||[];if(voisins.length)parents[racine(k)]=racine(voisins[0][0]);voisins.push([k,u<v?1:-1]);aretes.set(cle,voisins);}
    }
  }
  // Les anneaux de chauffe fractionnent une même enveloppe : fermeture globale, pas par teinte.
  for(const [cle,v] of aretes){assert.equal(v.length,2,'arête fermée '+cle);assert.equal(v[0][1]+v[1][1],0,'arête orientée '+cle);}
  const volumes=new Map();for(let i=0;i<tris.length;i++){const k=racine(i),t=tris[i];if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;}
  for(const q of volumes.values())assert.ok(q.v>0,'volume orienté vers extérieur');
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?1000:9000));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>.40&&max[1]<.46);
  assert.ok(max[0]-min[0]>.72&&max[0]-min[0]<.81);assert.ok(max[2]-min[2]>.73&&max[2]-min[2]<.85);
  for(const suffixe of ['inox','or','bleu','soudure','turbine','compresseur','support','bride'])assert.ok(noms.has('poste-echappement-'+suffixe));
  // Six tubes distincts, à six orifices espacés de 136 mm; même réseau aux deux LOD.
  const racines=new Set();for(const t of tris){for(const v of t.slice(0,3))if(Math.abs(v[2]+.219)<.001&&Math.abs(v[1]-.397)<.045){const i=Math.round(v[0]/.136+2.5);if(i>=0&&i<6)racines.add(i);}}
  assert.equal(racines.size,6);
  return total;
}
test('échappement : contrat, registre et taille',()=>{
  const {ctx,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['echappement','temoin']);
  const p=ctx.BITUME.poste.echappement.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>=.5&&p.souplesse===0&&p.raccord===0);
  assert.ok(Buffer.byteLength(source)<=14000);assert.equal(hash(creer()),hash(creer({})));assert.doesNotMatch(source,/\bMath\.random\s*\(|\bDate\s*\(|\b(?:document|window|fetch|require|XMLHttpRequest)\b/);
});
for(const niveau of [0,1])test('échappement : géométrie, cotes, normales, fermeture et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)assert.equal(verifier(creer({graine,niveau}),niveau),niveau?968:8880);
});
test('échappement : déterminisme, saisons sans effet sur le métal et variantes de graine',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const variantes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));variantes.add(h);a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);}
    assert.equal(variantes.size,graines.length);
  }
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
});
test('échappement : pas de partage mutable entre créations',()=>{
  const {creer}=charger();const a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
