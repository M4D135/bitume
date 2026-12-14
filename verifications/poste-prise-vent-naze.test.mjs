import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='prise-vent-naze';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,-17,0xffffffff,20261214,'naze',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
// La coque est continue entre matières : deux volumes fermés, aucune face
// ne bouche la prise ni la sortie. Les joints de matière sont vérifiés ensemble.
function verifierCoques(tris){
  const edges=new Map(),vertices=new Map();const parents=tris.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  for(const [i,t] of tris.entries()){
    const ids=t.slice(0,3).map(p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);});
    for(let k=0;k<3;k++){
      const a=ids[k],b=ids[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);
      if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'orientation cohérente');}
  const volumes=new Map();
  for(const [i,[a,b,c]] of tris.entries()){const id=root(i);volumes.set(id,(volumes.get(id)||0)+dot(a,cross(b,c))/6);}
  assert.equal(volumes.size,2,'deux coques distinctes');for(const v of volumes.values())assert.ok(v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),tris=[],points=[];let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-prise-vent-naze-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,1.25,7,7.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);for(const n of [na,nb,nc]){proche(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(Math.hypot(...sub(na,nb))>1e-6||Math.hypot(...sub(na,nc))>1e-6)lisses++;
      points.push(a,b,c);tris.push(t);
    }
  }
  assert.ok(lisses>0);assert.equal(tris.length,niveau===0?736:96);assert.ok(tris.length<=(niveau===0?800:100));
  verifierCoques(tris);
  proche(Math.min(...points.map(p=>p[1])),0);proche(Math.min(...points.map(p=>p[0])),-.22);proche(Math.max(...points.map(p=>p[0])),.004);
  assert.ok(points.every(p=>Math.hypot(p[0],p[2])<=.45));
  for(const signe of [-1,1]){
    const a=signe*17*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    const devant=points.filter(p=>Math.abs(p[0]-.004)<1e-9&&signe*p[2]>0);
    const uv=devant.map(p=>[p[1]*s+p[2]*c,p[1]*c-p[2]*s]);
    const centre=[0,1].map(k=>(Math.min(...uv.map(p=>p[k]))+Math.max(...uv.map(p=>p[k])))/2);
    const local=uv.map(p=>sub(p,centre)),interieur=local.filter(p=>Math.abs(p[0])<=.15000001&&Math.abs(p[1])<=.02000001);
    proche(Math.max(...interieur.map(p=>p[0]))-Math.min(...interieur.map(p=>p[0])),.300);
    proche(Math.max(...interieur.map(p=>p[1]))-Math.min(...interieur.map(p=>p[1])),.040);
    // Aucun triangle de la face avant ne traverse le centre de l'ouverture.
    for(const t of tris.filter(t=>t.slice(0,3).every(p=>Math.abs(p[0]-.004)<1e-9&&signe*p[2]>0))){
      const q=t.slice(0,3).map(p=>sub([p[1]*s+p[2]*c,p[1]*c-p[2]*s],centre));
      const signes=q.map((p,i)=>{const r=q[(i+1)%3];return p[0]*r[1]-p[1]*r[0];});
      assert.ok(signes.some(v=>v>0)&&signes.some(v=>v<0),'bouche réellement ouverte');
    }
    const sortie=points.filter(p=>Math.abs(p[0]+.22)<1e-9&&signe*p[2]>0);
    const z=(Math.min(...sortie.map(p=>p[2]))+Math.max(...sortie.map(p=>p[2])))/2;
    assert.ok(signe*z>.31&&signe*z<.33,'sortie décalée vers le frein');
  }
}
test('module autonome, placement et taille',()=>{
  assert.ok(Buffer.byteLength(source)<=14000);const m=charger(),p=m.placement;
  assert.equal(p.recul.length,2);assert.ok(p.pas>0&&p.rayon>=.4);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\bDate\b|\b(?:document|window|fetch|require|Image|XMLHttpRequest)\b/);
  verifier(m.creer(),0);
});
for(const niveau of [0,1])test('géométrie, dimensions, coques, budget et normales LOD '+niveau,()=>{
  const m=charger();for(const graine of graines)verifier(m.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons invariantes, graines et repli',()=>{
  const a=charger(),b=charger();const def=hash(a.creer());
  for(const o of [undefined,null,false,0,'',{}])assert.equal(hash(a.creer(o)),def);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),def);
  for(const niveau of [0,1]){
    const variants=new Set();
    for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));variants.add(h);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
      assert.equal(hash(b.creer(o)),h);assert.equal(hash(a.creer(o)),h);
    }
    assert.equal(variants.size,graines.length);
  }
});
test('créations indépendantes, options non modifiées',()=>{
  const m=charger();for(const niveau of [0,1]){const o=Object.freeze({graine:46,niveau});const a=m.creer(o),b=m.creer(o),h=hash(b);
    a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;
    assert.equal(hash(b),h);assert.equal(hash(m.creer(o)),h);
  }
});
