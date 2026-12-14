import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='vibreur-droit-d';
const source=readFileSync(new URL('../src/poste/vibreur-droit-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/vibreur-droit-d.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'vibreur',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-8)=>Math.abs(a-b)<e;
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,Image:interdit,require:interdit,setTimeout:interdit,setInterval:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['temoin',nom]);
  return {placement:ctx.BITUME.poste[nom].placement,creer(options){ctx.o=options;try{return vm.runInContext("BITUME.poste['vibreur-droit-d'].creer(o)",ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
function volumes(piece){
  const aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  piece.tri.forEach((tri,i)=>{for(let k=0;k<3;k++){
    const a=JSON.stringify(tri[k]),b=JSON.stringify(tri[(k+1)%3]),key=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;
    if(!aretes.has(key))aretes.set(key,[]);const es=aretes.get(key);
    if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,sign]);
  }});
  for(const es of aretes.values()){assert.equal(es.length,2,piece.nom+' : arête fermée');assert.equal(es[0][1]+es[1][1],0,piece.nom+' : arête orientée');}
  const v=new Map();piece.tri.forEach((tri,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:tri[0],s:0});const q=v.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([7,17,18.125,23].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
      if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}
      else assert.ok(proche(Math.hypot(...t[i]),1,1e-6));
    }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');
      for(const v of t.slice(3))assert.ok(dot(n,v)/aire>1e-8,p.nom+' : normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.equal(total,niveau===1?492:3468);assert.ok(total<=(niveau===1?500:3500));assert.ok(lisses>0);
  assert.ok(proche(min[0],-2)&&proche(max[0],2)&&proche(min[2],-.45)&&proche(max[2],.45)&&proche(min[1],0));
  assert.ok(max[1]>.10&&max[1]<.13);
  const base=pieces.find(p=>p.nom.endsWith('-terre'));
  for(const x of [-2,2]){const bouts=new Set(base.tri.flatMap(t=>t.slice(0,3)).filter(p=>p[0]===x).map(p=>JSON.stringify(p.slice(1))));assert.equal(bouts.size,4);for(const y of [0,.007])for(const z of [-.45,.45])assert.ok(bouts.has(JSON.stringify([y,z])));}
  const peintes=pieces.filter(p=>p.mat===17).flatMap(p=>p.tri.flatMap(t=>t.slice(0,3)));
  for(let i=0;i<6;i++){
    const a=-2+i*4/6,b=-2+(i+1)*4/6,pts=peintes.filter(p=>p[0]>a&&p[0]<b);
    assert.ok(pts.length>0);assert.ok(pts.every(p=>p[0]>=a+.01-1e-8&&p[0]<=b-.01+1e-8));
    const near=Math.max(...pts.filter(p=>p[2]<-.35).map(p=>p[1])),far=Math.max(...pts.filter(p=>p[2]>.35).map(p=>p[1]));
    assert.ok(far-near>.045&&far-near<.08,'pente vers la piste');
    const sommet=Math.max(...pts.map(p=>p[1])),talon=Math.max(...pts.filter(p=>proche(p[0],b-.01)).map(p=>p[1]));assert.ok(sommet-talon>.02&&sommet-talon<.04,'dent basse');
    const teintes=pieces.filter(p=>p.mat===17&&p.tri.some(t=>t[0][0]>a&&t[0][0]<b));assert.equal(teintes.length,1);assert.equal(teintes[0].nom.includes('rouge'),i%2===0);
  }
}
test('module autonome, taille et placement raccordable',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const {placement,creer}=charger();assert.equal(placement.raccord,4);assert.equal(placement.pas,4);assert.equal(placement.souplesse,0);assert.ok(placement.rayon>=Math.hypot(2,.45));assert.equal(hash(creer()),hash(creer({})));const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"])/);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, diversité et saisons sans effet sur le béton',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hs.add(h);a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);}
    assert.equal(hs.size,graines.length);const ref=hash(a.creer({niveau}));for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),ref);
  }
});
test('créations indépendantes et niveau numérique strict',()=>{
  const {creer}=charger();const a=creer({graine:46}),b=creer({graine:46}),h=hash(b);a[0].couleur[0]=10;a[0].tri[0][0][0]=10;a[0].tri[0][3][0]=10;assert.equal(hash(b),h);assert.equal(hash(creer({graine:46})),h);assert.equal(hash(creer({graine:46,niveau:'1'})),h);assert.notEqual(hash(creer({graine:46,niveau:1})),h);
});
