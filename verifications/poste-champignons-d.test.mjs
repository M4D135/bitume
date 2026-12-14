import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='champignons-d';
const source=readFileSync(new URL('../src/poste/champignons-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/champignons-d.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,562,20261214,-17,0x7fffffff,0xffffffff,'sous-bois','champignons',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  assert.equal(c.BITUME.poste.temoin,temoin);assert.equal(c.BITUME.temoin,temoin);
  return c.BITUME.poste[nom];
}
// Vérifie le volume global, même aux coutures entre pigments distincts.
function volumes(tris){
  const sommets=new Map(),edges=new Map(),parents=tris.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  tris.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const composants=new Map();
  tris.forEach((t,i)=>{
    const r=root(i);if(!composants.has(r))composants.set(r,{origine:t[0],v:0,points:[]});const c=composants.get(r);
    const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.origine));c.v+=dot(a,cross(b,d))/6;c.points.push(...t.slice(0,3));
  });
  for(const c of composants.values())assert.ok(c.v>0,'volume orienté vers extérieur');
  return [...composants.values()];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),caps=[],pieds=[],feuilles=[],lamelles=[];let total=0,minY=Infinity,maxY=-Infinity,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-champignons-d-.+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7,18.125,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const famille=p.nom.slice(('poste-'+nom+'-').length);
    const dst=/^(chapeau|dessous|usure|brunissure)/.test(famille)?caps:/^(pied|terre)/.test(famille)?pieds: famille==='lamelles'?lamelles:feuilles;
    dst.push(...p.tri);
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);assert.ok(v[1]>=0&&Math.hypot(v[0],v[2])<=.27);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
  }
  assert.equal(total,niveau===0?1990:300);assert.ok(lisses>0);assert.equal(minY,0);assert.ok(maxY>=.09&&maxY<=.1);
  const chapeaux=volumes(caps),tiges=volumes(pieds);assert.equal(chapeaux.length,9);assert.equal(tiges.length,9);
  assert.equal(volumes(feuilles).length,niveau===0?24:6);assert.equal(volumes(lamelles).length,niveau===0?50:0);
  for(const c of chapeaux){const y=Math.max(...c.points.map(p=>p[1]));assert.ok(y>=.04&&y<=.10,'hauteur 4–10 cm');}
  for(const c of tiges)assert.equal(Math.min(...c.points.map(p=>p[1])),0,'pied ancré au sol');
}
test('enveloppe autonome, placement et taille',()=>{
  const p=charger(),a=p.placement;assert.ok(a.recul[0]>=0&&a.recul[1]>=a.recul[0]);assert.ok(a.pas>2*a.rayon);assert.ok(a.souplesse>=0&&a.souplesse<=1);assert.equal(a.raccord,0);
  assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\/[^\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|require|Image|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, neuf champignons et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison}),niveau);
});
test('saisons : litière distincte, champignons stables, automne par défaut',()=>{
  const p=charger();for(const niveau of [0,1]){
    const choix=saisons.map(saison=>p.creer({graine:562,niveau,saison}));
    assert.equal(new Set(choix.map(hash)).size,4);assert.equal(new Set(choix.map(x=>hash(x.filter(p=>!p.nom.includes('feuille'))))).size,1);
    assert.equal(hash(choix[2]),hash(p.creer({graine:562,niveau})));assert.equal(hash(choix[2]),hash(p.creer({graine:562,niveau,saison:'inconnue'})));
  }
});
test('déterminisme, valeurs de repli, isolation des créations',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hs=[];for(const graine of graines){const o=Object.freeze({graine,niveau}),x=a.creer(o),h=hash(x);hs.push(h);a.creer({graine:'ailleurs',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}
    assert.equal(new Set(hs).size,graines.length);
    for(const graine of [null,undefined,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),hash(a.creer({niveau})));
  }
  assert.equal(hash(a.creer()),hash(a.creer(null)));assert.equal(hash(a.creer()),hash(a.creer({niveau:'1'})));
});
