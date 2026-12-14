import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='diffuseur-arriere-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,325,20261214,-17,0xffffffff,'carbone',''];
const saisons=['printemps','ete','automne','hiver'];
const proche=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,`${a} ≠ ${b}`);
const matieres=new Set([1.125,7,7.125,7.375,16,17]);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),
    require:interdit('require'),WebSocket:interdit('WebSocket'),performance:{now:interdit('performance.now')}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:c.BITUME.poste[nom],creer(options){
    c.options=options;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,c,{timeout:2000});}
    finally{delete c.options;}
  }};
}
// Vérification topologique par composante : deux arêtes opposées, volume positif.
function volumes(piece){
  const points=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!points.has(k))points.set(k,points.size);return points.get(k);}
  piece.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' : arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const comps=new Map();
  piece.tri.forEach((t,i)=>{
    const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const q=comps.get(k);
    const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;
  });
  for(const q of comps.values())assert.ok(q.v>0,piece.nom+' : volume extérieur');
  return comps.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let count=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);count+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        else proche(Math.hypot(...t[j]),1,1e-6);
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);
      assert.ok(a>1e-12,p.nom+' : triangle dégénéré');
      for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' : normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5||Math.abs(v-t[5][i])>1e-5))lisses++;
    }
    const composants=volumes(p);
    if(p.nom.endsWith('-cloisons'))assert.equal(composants,4);
  }
  assert.ok(lisses>0,'interpolation des normales');assert.ok(count<=(niveau===0?3500:500));
  proche(min[1],0);proche(min[2],-.5);proche(max[2],.5);
  proche(max[0],.29);assert.ok(min[0]>=-.313&&min[0]<=-.309);proche(max[1],.29);
  const lentille=pieces.find(p=>p.nom.endsWith('-lentille'));assert.ok(lentille.couleur[0]>.3&&lentille.couleur[1]<.04);
  const z=lentille.tri.flatMap(t=>t.slice(0,3).map(v=>v[2]));proche(Math.max(...z)-Math.min(...z),.11);proche(Math.min(...z)+Math.max(...z),0);
  return count;
}
// Coupe transversale à la sortie : un rayon horizontal traverse six parois
// minces, soit cinq espaces d'air réels. Pas de canal peint sur un bloc plein.
function coupe(pieces,x,y){
  const zs=[];
  for(const p of pieces.filter(p=>/-(cloisons|renforts)$/.test(p.nom)))for(const t of p.tri){
    const [a,b,c]=t,u=sub(b,a),v=sub(c,a),d=u[0]*v[1]-u[1]*v[0];
    if(Math.abs(d)<1e-13)continue;
    const r=((x-a[0])*v[1]-(y-a[1])*v[0])/d,s=(u[0]*(y-a[1])-u[1]*(x-a[0]))/d;
    if(r>=-1e-9&&s>=-1e-9&&r+s<=1+1e-9)zs.push(a[2]+r*u[2]+s*v[2]);
  }
  zs.sort((a,b)=>a-b);const q=zs.filter((v,i)=>i===0||Math.abs(v-zs[i-1])>1e-7);
  assert.equal(q.length,12,'six cloisons traversées');
  for(let i=0;i<6;i++)assert.ok(q[2*i+1]-q[2*i]>.005&&q[2*i+1]-q[2*i]<.014);
  for(let i=0;i<5;i++)assert.ok(q[2*i+2]-q[2*i+1]>.145,'canal ouvert');
  for(let i=0;i<6;i++)proche(q[i],-q[11-i],1e-6);
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date|importScripts)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite));
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=.5&&p.raccord===0&&p.souplesse===0);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, budget et cinq canaux : LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines){const p=creer({graine,niveau});verifier(p,niveau);coupe(p,-.237,.085);coupe(p,-.175,.075);}
});
test('saisons et vent sans effet sur une pièce mécanique ; déterminisme entre VM',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const opt=Object.freeze({niveau,graine});const attendu=hash(a.creer(opt));
    a.creer({graine:12,niveau:1-niveau});assert.equal(hash(a.creer(opt)),attendu);assert.equal(hash(b.creer(opt)),attendu);
    for(const saison of saisons)assert.equal(hash(a.creer({niveau,graine,saison,vent:.9})),attendu);
  }
});
test('options invalides, indépendance des tableaux et LOD réduit',()=>{
  const {creer}=charger();const def=hash(creer());
  for(const o of [null,undefined,false,0,'',{}])assert.equal(hash(creer(o)),def);
  for(const graine of [null,undefined,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),def);
  for(const niveau of [null,undefined,-1,2,'1',NaN])assert.equal(hash(creer({niveau})),def);
  for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);
  }
  assert.ok(verifier(creer({niveau:1}),1)<verifier(creer({niveau:0}),0));
  assert.notEqual(hash(creer({graine:1})),hash(creer({graine:2})),'variation des fixations');
});
