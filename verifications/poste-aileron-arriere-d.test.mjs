import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='aileron-arriere-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'aileron','D',''];
const saisons=['printemps','ete','automne','hiver'];
const mats=new Set([1.125,7,7.125,16,17,18.125]);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const mod=ctx.BITUME.poste[nom];
  return {ctx,mod,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['aileron-arriere-d'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parent=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const sommet=p=>{const cle=JSON.stringify(p);if(!sommets.has(cle))sommets.set(cle,sommets.size);return sommets.get(cle);};
  piece.tri.forEach((tri,i)=>{const ids=tri.slice(0,3).map(sommet);for(let j=0;j<3;j++){
    const a=ids[j],b=ids[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
    if(!aretes.has(cle))aretes.set(cle,[]);const voisines=aretes.get(cle);
    if(voisines.length)parent[racine(i)]=racine(voisines[0][0]);voisines.push([i,a<b?1:-1]);
  }});
  for(const [cle,v] of aretes){assert.equal(v.length,2,piece.nom+' arête fermée '+cle);assert.equal(v[0][1]+v[1][1],0,piece.nom+' orientation');}
  const composants=new Map();
  piece.tri.forEach((tri,i)=>{const id=racine(i);if(!composants.has(id))composants.set(id,{origine:tri[0],v:0});const c=composants.get(id);const [a,b,d]=tri.slice(0,3).map(p=>sub(p,c.origine));c.v+=dot(a,cross(b,d))/6;});
  for(const c of composants.values())assert.ok(c.v>0,piece.nom+' volume extérieur');
  return composants.size;
}
function bornes(pieces){const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}return {min,max};}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;const noms=new Set();
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    total+=p.tri.length;for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8,p.nom+' normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
    }volumes(p);
  }
  assert.ok(total<=(niveau===0?4500:700));assert.ok(lisses>0);
  const {min,max}=bornes(pieces);assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[1]-.56)<1e-8);
  assert.ok(Math.abs(max[2]-min[2]-1.05)<.002);assert.ok(Math.abs(max[0]-min[0]-.45)<.002);
  const rouge=pieces.find(p=>p.nom==='poste-'+nom+'-rouge'),blanc=pieces.find(p=>p.nom==='poste-'+nom+'-blanc'),filet=pieces.find(p=>p.nom==='poste-'+nom+'-filet');
  assert.equal(volumes(rouge),2);assert.equal(volumes(blanc),2);assert.equal(volumes(filet),1);
  const d=bornes([rouge]);assert.ok(Math.abs(d.max[0]-d.min[0]-.45)<1e-8);assert.ok(Math.abs(d.max[1]-d.min[1]-.42)<1e-8);
  assert.ok(noms.has('poste-'+nom+'-mat'));assert.ok(noms.has('poste-'+nom+'-acier'));
  return total;
}

test('enveloppe autonome, registre préservé et placement',()=>{const {ctx,mod,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);assert.equal(typeof mod.creer,'function');assert.equal(mod.placement.souplesse,0);assert.equal(mod.placement.raccord,0);assert.ok(mod.placement.rayon>=.57);assert.ok(mod.placement.pas>0);assert.equal(mod.placement.recul.length,2);assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, graines et repli, saisons et vent neutres pour la pièce mécanique',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));empreintes.add(h);a.creer({graine:13,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);}assert.equal(empreintes.size,graines.length);for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({niveau,graine})),hash(a.creer({niveau})));}});
test('LOD réduit, instances indépendantes et données mutables non partagées',()=>{const {creer}=charger();const a=creer({graine:46}),b=creer({graine:46}),h=hash(b);assert.ok(verifier(creer({niveau:1}),1)<verifier(b,0));a[0].couleur[0]=0;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({graine:46})),h);});
