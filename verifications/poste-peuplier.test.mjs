import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/peuplier.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);math.random=interdit;
  const temoin={},ctx=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx);assert.equal(ctx.BITUME.poste.temoin,temoin);return ctx.BITUME.poste.peuplier;}
const saisons=['printemps','ete','automne','hiver'],graines=[0,1,82,-17,0xffffffff,'italie'];
function verifier(pieces,niveau,saison,placement){let ymin=Infinity,ymax=-Infinity,rmax=0,count=0,lisses=0;const noms=new Set();
  assert.ok(pieces.length<=14&&pieces.length>0);assert.ok(pieces.some(p=>p.nom.includes('tronc')));
  assert.equal(pieces.some(p=>p.mat===27),saison!=='hiver');
  for(const p of pieces){assert.match(p.nom,/^poste-peuplier-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'peuplier');assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    const edges=new Map();let volume=0;count+=p.tri.length;assert.ok(p.tri.length>0);
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),area=Math.hypot(...face);assert.ok(area>1e-12,p.nom+' dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(n,face)>0,p.nom+' normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);rmax=Math.max(rmax,Math.hypot(v[0],v[2]));}
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),key=a<b?a+'|'+b:b+'|'+a,old=edges.get(key)||[0,0];old[0]++;old[1]+=a<b?1:-1;edges.set(key,old);}
    }
    for(const [n,sens] of edges.values()){assert.equal(n,2,p.nom+' arête ouverte');assert.equal(sens,0,p.nom+' arête inversée');}
    assert.ok(volume>0,p.nom+' volume signé');
  }
  assert.ok(lisses>0);assert.ok(count<=[14000,3000,500][niveau]);assert.equal(ymin,0);assert.ok(ymax>=19.99&&ymax<=20.05,`hauteur ${ymax}`);assert.ok(rmax<=placement.rayon,`rayon ${rmax}`);return count;
}
test('module autonome, placement et taille',()=>{const p=charger(),q=p.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.ok(q.recul[0]>=q.rayon&&q.recul[1]>=q.recul[0]);assert.ok(q.pas>=2*q.rayon);assert.ok(q.souplesse>=0&&q.souplesse<=1);assert.equal(q.raccord,0);assert.equal(hash(p.creer()),hash(p.creer({})));});
for(const niveau of [0,1,2])test('géométrie, saisons, vent et budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(p.creer({graine,niveau,saison,vent}),niveau,saison,p.placement);});
test('déterminisme, saisons et scintillement',()=>{const p=charger(),q=charger();for(const niveau of [0,1,2]){const o=Object.freeze({graine:'italie',niveau,saison:'ete',vent:0});const a=hash(p.creer(o));p.creer({graine:2,niveau});assert.equal(hash(p.creer(o)),a);assert.equal(hash(q.creer(o)),a);assert.notEqual(hash(p.creer({...o,graine:3})),a);assert.notEqual(hash(p.creer({...o,vent:.7})),a);assert.notEqual(hash(p.creer({...o,saison:'automne'})),a);assert.notEqual(hash(p.creer({...o,saison:'printemps'})),a);assert.notEqual(hash(p.creer({...o,saison:'hiver'})),a);}});
test('replis hors domaine',()=>{const p=charger(),a=hash(p.creer());for(const g of [NaN,Infinity,null,{},undefined])assert.equal(hash(p.creer({graine:g,niveau:NaN,saison:'?',vent:NaN})),a);});
