import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='branche-tombee-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,654,20261214,-17,0x7fffffff,0xffffffff,'branche','',...Array.from({length:64},(_,i)=>i*137+9)];
const saisons=['printemps','ete','automne','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];}
function verifier(pieces,niveau){assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0,volume=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set(),edges=new Map();
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!names.has(p.nom));names.add(p.nom);assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const [a,b,c,...ns]=t;const f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12,'triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7);assert.ok(dot(f,n)/area>0,'normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(let j=0;j<3;j++){const v=t[j];for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}assert.ok(Math.hypot(v[0],v[2])<=1.50);const x=JSON.stringify(v),y=JSON.stringify(t[(j+1)%3]),key=x<y?x+'|'+y:y+'|'+x;const old=edges.get(key)||[0,0];old[0]++;old[1]+=x<y?1:-1;edges.set(key,old);}
      volume+=dot(a,cross(b,c))/6;}}
  assert.ok(total<=(niveau===0?900:150),'demi-budget '+total);assert.ok(lisses>0);assert.ok(volume>0);for(const [n,sens] of edges.values()){assert.equal(n,2,'arête ouverte');assert.equal(sens,0,'orientation de volume');}
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[0]-min[0]-2.4)<1e-8);assert.ok(max[1]>.16&&max[1]<.65);assert.ok(max[2]-min[2]>.7&&max[2]-min[2]<1.9);
  assert.ok(pieces.some(p=>p.nom.endsWith('bois-frais')&&p.couleur[0]>.4));assert.ok(pieces.some(p=>p.mat===27));return total;}
test('module autonome et placement',()=>{const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.raccord,0);assert.ok(p.placement.recul[0]>=0&&p.placement.recul[1]>p.placement.recul[0]);assert.ok(p.placement.pas>2.4&&p.placement.souplesse>=0&&p.placement.souplesse<=1);assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|XMLHttpRequest|WebSocket|require|Date)\b|Math\.random/);assert.equal(hash(p.creer()),hash(p.creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales et demi-budget LOD '+niveau,()=>{const p=charger();let lo=Infinity,hi=0;for(const graine of graines)for(const saison of saisons){const n=verifier(p.creer({graine,niveau,saison,vent:.7}),niveau);lo=Math.min(lo,n);hi=Math.max(hi,n);}console.log('LOD',niveau,lo,hi);});
test('saisons et vent, bois conservé, feuilles sèches raréfiées en hiver',()=>{const p=charger();for(const niveau of [0,1]){const a=saisons.map(saison=>p.creer({graine:654,niveau,saison}));const bois=x=>x.filter(p=>p.mat===26),feuilles=x=>x.filter(p=>p.mat===27);assert.equal(new Set(a.map(x=>hash(feuilles(x)))).size,4);assert.ok(feuilles(a[3]).reduce((s,p)=>s+p.tri.length,0)<feuilles(a[2]).reduce((s,p)=>s+p.tri.length,0));assert.equal(hash(bois(a[0])),hash(bois(a[2])));assert.notEqual(hash(p.creer({graine:654,niveau,vent:-1})),hash(p.creer({graine:654,niveau,vent:1})));}});
test('déterminisme, valeurs hors domaine, graines et créations indépendantes',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const h=[];for(const graine of graines.slice(0,12)){const o=Object.freeze({graine,niveau,saison:'automne'});const x=a.creer(o),empreinte=hash(x);a.creer({graine:77,niveau:1-niveau});assert.equal(hash(a.creer(o)),empreinte);assert.equal(hash(b.creer(o)),empreinte);x[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),empreinte);h.push(empreinte);}assert.equal(new Set(h).size,h.length);}for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));});
