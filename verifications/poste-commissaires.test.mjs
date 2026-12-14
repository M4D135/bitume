import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/commissaires.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/commissaires.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,121,20261214,-17,0xffffffff,'commissaires',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['commissaires','temoin']);
  return c.BITUME.poste.commissaires;
}
function volumes(piece){const e=new Map(),parent=piece.tri.map((_,i)=>i),racine=i=>{while(parent[i]!==i)i=parent[i];return i;};
  piece.tri.forEach((t,i)=>{for(let j=0;j<3;j++){const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),key=a<b?a+'|'+b:b+'|'+a,sg=a<b?1:-1;const l=e.get(key)||[];if(l.length)parent[racine(i)]=racine(l[0][0]);l.push([i,sg]);e.set(key,l);}});
  for(const l of e.values()){assert.equal(l.length,2,'arête fermée');assert.equal(l[0][1]+l[1][1],0,'arête orientée');}
  const v=new Map();piece.tri.forEach((t,i)=>{const k=racine(i);if(!v.has(k))v.set(k,[t[0],0]);const a=v.get(k),[p,q,r]=t.slice(0,3).map(x=>sub(x,a[0]));a[1]+=dot(p,cross(q,r))/6;});
  for(const [,s] of v.values())assert.ok(s>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau,placement){assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-commissaires-/);assert.equal(p.groupe,'commissaires');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([29.125,18.125,7.25,7,1.125,17].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0]));assert.ok(Math.hypot(...f)>1e-12);
      for(let j=0;j<3;j++){const n=t[j+3];assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)>0);assert.ok(Math.hypot(t[j][0],t[j][2])<=placement.rayon);t[j].forEach((x,i)=>{min[i]=Math.min(min[i],x);max[i]=Math.max(max[i],x);});}
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;}
    volumes(p);
  }
  for(const k of ['orange','orange2','peau1','peau2','peau3','noir','bande','drapeau','rouge','metal'])assert.ok(noms.has('poste-commissaires-'+k),'pièce '+k);
  assert.ok(lisses>0);assert.equal(total,niveau===0?11538:1376);assert.ok(total<=(niveau===0?12000:1400));assert.equal(min[1],0);assert.ok(max[1]>2.0&&max[1]<2.3);assert.ok(max[2]-min[2]>3.4&&max[2]-min[2]<4.1);assert.ok(min[0]>-.7&&max[0]<.8);
  for(const k of ['peau1','peau2','peau3']){const p=pieces.find(p=>p.nom.endsWith(k));assert.ok(p.tri.some(t=>t.slice(0,3).some(v=>v[1]>1.65)));}
  return total;
}
test('module autonome, taille et placement',()=>{const p=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(p.placement.raccord,0);assert.equal(p.placement.souplesse,0);assert.ok(p.placement.recul[0]>0&&p.placement.recul[1]>=p.placement.recul[0]);assert.ok(p.placement.pas>2*p.placement.rayon);assert.equal(hash(p.creer()),hash(p.creer({})));assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|require|import)\s*\(/);});
for(const niveau of [0,1])test('géométrie, normales, volumes, budget, cotes : niveau '+niveau,()=>{const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison,vent:graine===0?-1:1}),niveau,p.placement);});
test('saisons et drapeau au vent, sans modifier la taille ni les accessoires',()=>{const p=charger();for(const niveau of [0,1]){const base={niveau,graine:121};const a=p.creer({...base,saison:'automne'});assert.equal(hash(a),hash(p.creer(base)));assert.equal(hash(a),hash(p.creer({...base,saison:'printemps'})));assert.notEqual(hash(a),hash(p.creer({...base,saison:'hiver'})));assert.notEqual(hash(a),hash(p.creer({...base,saison:'ete'})));const dr=q=>q.find(p=>p.nom.endsWith('drapeau'));assert.notEqual(hash(dr(p.creer({...base,vent:-1}))),hash(dr(p.creer({...base,vent:1}))));assert.equal(hash(a),hash(p.creer({...base,vent:NaN})));}});
test('déterminisme, graines, isolation des créations, options invalides',()=>{const p=charger(),q=charger();for(const niveau of [0,1]){const h=[];for(const graine of graines){const o=Object.freeze({niveau,graine});const a=p.creer(o),b=q.creer(o),empreinte=hash(a);p.creer({niveau:1-niveau,graine:'autre'});assert.equal(hash(p.creer(o)),empreinte);assert.equal(hash(b),empreinte);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),empreinte);h.push(empreinte);}assert.equal(new Set(h).size,graines.length);}for(const o of [null,false,NaN,{},'x',{graine:NaN},{niveau:'1'},{vent:Infinity}])assert.equal(hash(p.creer(o)),hash(p.creer()));});
