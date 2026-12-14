import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='prise-air-haute-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'carbone','',NaN];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
function verifier(pieces,niveau){const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let compte=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,7.125,7.375,1.125,18.125].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);compte+=p.tri.length;
    const aretes=new Map(),vertices=new Set();let volume=0;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.ok(t[i].length===3&&t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of t.slice(3))assert.ok(dot(n,face)/aire>1e-8,p.nom+' : normale inversée');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      volume+=dot(t[0],cross(t[1],t[2]))/6;
      const ids=t.slice(0,3).map(v=>JSON.stringify(v));ids.forEach(v=>vertices.add(v));
      for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=a<b?a+'|'+b:b+'|'+a,old=aretes.get(k)||[0,0];old[0]++;old[1]+=a<b?1:-1;aretes.set(k,old);}
    }
    for(const v of aretes.values())assert.ok(v[0]===2&&v[1]===0,p.nom+' : arête ouverte ou inversée');assert.ok(volume>0,p.nom+' : volume négatif');
    if(p.nom.endsWith('conduit-carbone')){
      assert.equal(p.mat,7.125);assert.equal(vertices.size-aretes.size+p.tri.length,0,'coque tubulaire fermée de genre 1, sans bouchon');
      for(const [x,y,ry,rz] of [[.244,.256,.077,.114],[-.244,.072,.051,.049]]){
        // Aucun triangle de la coque ne traverse le centre de la bouche à proximité du bord.
        for(const t of p.tri)for(const v of t.slice(0,3))if(Math.abs(v[0]-x)<.007)assert.ok(((v[1]-y)/ry)**2+(v[2]/rz)**2>.72);
      }
    }
  }
  assert.ok(lisses>0);assert.ok(compte<=(niveau===1?450:3000),String(compte));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[0]-min[0]-.5)<.001);assert.ok(max[1]>=.34&&max[1]<=.36);assert.ok(max[2]-min[2]>=.24&&max[2]-min[2]<=.27);
  assert.ok(noms.has('poste-'+nom+'-conduit-carbone'));return compte;
}
test('registre autonome, placement et taille du module',()=>{const p=charger(),a=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.deepEqual(Array.from(a.recul),[0,0]);assert.equal(a.souplesse,0);assert.equal(a.raccord,0);assert.ok(a.pas>0&&a.rayon>=.25);assert.equal(typeof p.creer,'function');assert.doesNotMatch(source,/\b(?:document|window|Math\.random|Date|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);});
for(const niveau of [0,1])test('cotes, maillage fermé, normales, matières et budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme inter-VM, options immuables, variété et saisons sans effet sur la pièce mécanique',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const variantes=new Set();for(const graine of graines.slice(0,-1)){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));variantes.add(h);a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);}assert.equal(variantes.size,graines.length-1);}});
test('LOD réduit, défauts stables et créations indépendantes',()=>{const p=charger(),a=p.creer(),b=p.creer({});const h=hash(b);assert.equal(hash(a),h);for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(p.creer({graine})),h);assert.ok(verifier(p.creer({niveau:1}),1)<verifier(b,0));a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);});
