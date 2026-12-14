import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='ronce-bord-b', source=readFileSync(new URL('../src/poste/ronce-bord-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/ronce-bord-b.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,371,20261214,-17,0x7fffffff,0xffffffff,'ronce','lisière',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');},math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    performance:{now:interdit},fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    require:interdit,setTimeout:interdit,crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  const m=contexte.BITUME.poste[nom];
  return {placement:m.placement,creer(options){contexte.optionsDeTest=options;
    try{return vm.runInContext(`BITUME.poste['${nom}'].creer(optionsDeTest)`,contexte,{timeout:2000});}
    finally{delete contexte.optionsDeTest;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    const e=edges.get(k);if(e){parents[root(i)]=root(e.i);e.n++;e.sens+=sens;}else edges.set(k,{i,n:1,sens});}});
  for(const e of edges.values()){assert.equal(e.n,2,piece.nom+' : arête fermée');assert.equal(e.sens,0,piece.nom+' : orientation');}
  const v=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!v.has(r))v.set(r,{o:t[0],n:0});const q=v.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.n+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.n>0,piece.nom+' : volume sortant');
}
function verifier(pieces,niveau,saison){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisse=0;
  for(const p of pieces){assert.match(p.nom,/^poste-ronce-bord-b-/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok([7,17,26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);
    n+=p.tri.length;for(const t of p.tri){assert.equal(t.length,6);
      for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);
      for(let j=3;j<6;j++)assert.ok(dot(f,t[j])/a>0,p.nom+' : normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisse++;
    }volumes(p);
  }
  assert.ok(n<=(niveau===1?400:2600));assert.ok(lisse>0);
  assert.ok(Math.abs(max[2]-min[2]-1.4)<1e-8);assert.ok(max[0]-min[0]<=1.35+1e-8);
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.28&&max[1]<.95);
  assert.ok(noms.has('poste-'+nom+'-cannes'));assert.ok(noms.has('poste-'+nom+'-epines'));
  const fruit=[...noms].some(x=>/-mure$|-rouge$/.test(x)),fleur=noms.has('poste-'+nom+'-petale');
  assert.equal(fruit,saison==='ete'||saison==='automne');assert.equal(fleur,saison==='printemps');
  return n;
}
test('ronce : registre, placement, taille et autonomie',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>0&&placement.rayon>=.98);
  assert.ok(placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|XMLHttpRequest|WebSocket|require|import|export)\b|\bMath\s*\.\s*random/);
  assert.equal(hash(creer()),hash(creer({saison:'automne'})));
});
for(const niveau of [0,1])test('ronce : cotes, normales, volumes, budgets et saisons LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau,saison);
});
test('ronce : quatre saisons et changement de vent',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const p=saisons.map(saison=>creer({graine:371,niveau,saison}));
    assert.equal(new Set(p.map(hash)).size,4);assert.ok(p[3].filter(x=>x.nom.includes('feuille')).reduce((n,x)=>n+x.tri.length,0)<p[2].filter(x=>x.nom.includes('feuille')).reduce((n,x)=>n+x.tri.length,0));
    assert.notEqual(hash(creer({niveau,vent:-1})),hash(creer({niveau,vent:1})));}
});
test('ronce : déterminisme, graines, indépendance et valeurs invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.4});const h=hash(a.creer(o));hashes.add(h);
      a.creer({graine:'intercalé',saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);}
    assert.equal(hashes.size,graines.length);
    const x=a.creer({niveau}),y=a.creer({niveau}),h=hash(y);x[0].couleur[0]=100;x[0].tri[0][0][0]=100;x[0].tri[0][3][0]=100;assert.equal(hash(y),h);assert.equal(hash(a.creer({niveau})),h);
  }
  for(const o of [undefined,null,{},'x',{graine:NaN,vent:Infinity,niveau:'1',saison:'inconnue'},{graine:[],vent:{},niveau:2,saison:'constructor'}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
