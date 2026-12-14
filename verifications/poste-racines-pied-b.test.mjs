import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='racines-pied-b';
const source=readFileSync(new URL('../src/poste/racines-pied-b.js',import.meta.url),'utf8');
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,364,20261214,-17,0xffffffff,'racines',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,require:interdit,Image:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  new vm.Script(source).runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);return ctx.BITUME.poste[nom];}
function verifier(pieces,niveau,saison){let count=0,minY=Infinity,maxY=-Infinity,maxR=0,lisse=false;const noms=new Set(),mats=new Set();assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));mats.add(p.mat);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);count+=p.tri.length;
    const edges=new Map();let volume=0;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const [a,b,c,...ns]=t;const f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12);for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>0);}if(ns.some(n=>dot(n,ns[0])<.9999))lisse=true;
      for(const [x,y,z] of [a,b,c]){minY=Math.min(minY,y);maxY=Math.max(maxY,y);maxR=Math.max(maxR,Math.hypot(x,z));}
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){const u=JSON.stringify(t[i]),v=JSON.stringify(t[(i+1)%3]),key=u<v?u+'|'+v:v+'|'+u;const e=edges.get(key)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(key,e);}}
    assert.ok(volume>0,p.nom+' : volume extérieur');for(const [n,s] of edges.values()){assert.equal(n,2);assert.equal(s,0);}}
  assert.ok(mats.has(26)&&mats.has(27)&&lisse);assert.ok(count<=(niveau===1?350:2200));if(saison==='automne')assert.equal(count,niveau===1?312:2154);
  assert.ok(maxR>=.78&&maxR<=.80);assert.ok(minY<-.02&&minY>=-.13);assert.ok(maxY>.10&&maxY<.29);return count;}
test('registre, placement, taille et autonomie',()=>{const p=charger(),a=p.placement;assert.ok(a.recul[0]>=0&&a.recul[1]>=a.recul[0]&&a.pas>0);assert.equal(a.souplesse,0);assert.equal(a.rayon,.8);assert.equal(a.raccord,0);assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/Math\.random|\b(?:document|window|fetch|require|Date)\b/);});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison}),niveau,saison);});
test('saisons : litière variable, racines identiques et automne par défaut',()=>{const p=charger();for(const niveau of [0,1]){const variants=saisons.map(saison=>p.creer({graine:364,niveau,saison}));assert.equal(new Set(variants.map(hash)).size,4);assert.equal(new Set(variants.map(v=>hash(v.filter(q=>q.mat===26)))).size,1);assert.equal(hash(p.creer({graine:364,niveau})),hash(variants[2]));}});
test('déterminisme, diversité, paramètres invalides et absence de partage',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hs=[];for(const graine of graines){const o=Object.freeze({graine,niveau});const v=a.creer(o),h=hash(v);a.creer({graine:13,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);v[0].tri[0][0][0]=42;v[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);hs.push(h);}assert.equal(new Set(hs).size,graines.length);}const h=hash(a.creer());for(const graine of [null,NaN,Infinity,{}])assert.equal(hash(a.creer({graine})),h);assert.equal(hash(a.creer({niveau:'1',saison:'inconnue'})),h);});
