import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/prunellier.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/prunellier.js'});
const graines=[0,1,40,20261214,-17,0x7fffffff,0xffffffff,'haie','prunellier',''];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([26,27,18.125]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),performance:{now:interdit('performance.now')},crypto:{getRandomValues:interdit('crypto')},fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,poste:contexte.BITUME.poste.prunellier,creer(options){
    contexte.optionsDeTest=options;try{return vm.runInContext('BITUME.poste.prunellier.creer(optionsDeTest)',contexte,{timeout:2000});}finally{delete contexte.optionsDeTest;}
  }};
}
// Vérifie chaque arête et le volume signé de chaque composante fermée.
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!aretes.has(k))aretes.set(k,[]);const voisines=aretes.get(k);
      if(voisines.length)parents[racine(i)]=racine(voisines[0][0]);voisines.push([i,sens]);
    }
  }
  for(const [k,v] of aretes){assert.equal(v.length,2,piece.nom+' arête '+k);assert.equal(v[0][1]+v[1][1],0,piece.nom+' orientation '+k);}
  const comp=new Map();
  for(const [i,t] of piece.tri.entries()){
    const r=racine(i);if(!comp.has(r))comp.set(r,{origine:t[0],v:0});const c=comp.get(r);
    const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.origine));c.v+=dot(a,cross(b,d))/6;
  }
  for(const c of comp.values())assert.ok(c.v>0,piece.nom+' volume positif');
}
function verifier(pieces,niveau,saison){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set();let minY=Infinity,maxY=-Infinity,r=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-prunellier-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'prunellier');assert.ok(matieres.has(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let i=0;i<6;i++){
        const v=t[i];assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite),p.nom+' vecteur fini');
        if(i<3){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);r=Math.max(r,Math.hypot(v[0],v[2]));}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,p.nom+' normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);
      assert.ok(a>1e-12,p.nom+' face non dégénérée');
      for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' normale extérieure');
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(lisses>0);assert.ok(Math.abs(minY)<1e-8);assert.ok(Math.abs(maxY-2)<1e-8);assert.ok(r<=1.35,'rayon '+r);
  assert.ok(total(pieces)<=(niveau?400:3800),'budget '+total(pieces));
  for(const k of ['tronc','rameau','epine'])assert.ok(noms.has('poste-prunellier-'+k));
  const has=k=>[...noms].some(n=>n.startsWith('poste-prunellier-'+k));
  assert.equal(has('fleur'),saison==='printemps');assert.equal(has('feuille'),saison==='ete');assert.equal(has('automne'),saison==='automne');
  assert.equal(has('fruit'),saison==='automne'||saison==='hiver');assert.equal(has('vert'),saison==='ete');
}
test('registre autonome, placement et taille du module',()=>{
  const {contexte,poste,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['prunellier','temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.raccord===0);
  assert.equal(hash(creer()),hash(creer({saison:'automne'})));
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|require|XMLHttpRequest)\b/);
});
for(const niveau of [0,1])test('géométrie, saisons, cotes et budget : niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:graine===1?1:graine===-17?-1:0}),niveau,saison);
});
test('déterminisme, valeurs invalides, vent et variété',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const saison of saisons){
    const o=Object.freeze({graine:'haie',niveau,saison,vent:.7});const h=hash(a.creer(o));
    a.creer({graine:3,niveau:1-niveau,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);assert.notEqual(hash(a.creer({...o,vent:0})),h);
  }
  const h=hash(a.creer());for(const o of [null,false,NaN,{}, {graine:NaN},{saison:'?',niveau:'1',vent:Infinity}])assert.equal(hash(a.creer(o)),h);
  for(const saison of saisons)assert.ok(total(a.creer({saison,niveau:1}))<total(a.creer({saison,niveau:0})));
});
test('créations indépendantes et données mutables non partagées',()=>{
  const {creer}=charger();const a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=10;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
