import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tranche-ile-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,423,20261214,-17,0x7fffffff,0xffffffff,'ile','automne',''];
const matieres=new Set([1.125,7,18.125,23,26]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    crypto:Object.freeze({getRandomValues:interdit}),performance:Object.freeze({now:interdit})},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste[nom];
  return {contexte,poste,creer(options){contexte.options=options;
    try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,contexte,{timeout:2000});}
    finally{delete contexte.options;}}};
}
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parent=piece.tri.map((_,i)=>i);
  function racine(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function sommet(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  piece.tri.forEach((t,i)=>{
    const ids=t.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);const v=aretes.get(k);
      if(v.length)parent[racine(i)]=racine(v[0].i);v.push({i,s:a<b?1:-1});
    }
  });
  for(const [k,v] of aretes){assert.equal(v.length,2,piece.nom+' arête fermée '+k);assert.equal(v[0].s+v[1].s,0,piece.nom+' orientation '+k);}
  const composantes=new Map();
  piece.tri.forEach((t,i)=>{const k=racine(i);if(!composantes.has(k))composantes.set(k,{o:t[0],v:0});
    const c=composantes.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const {v} of composantes.values())assert.ok(v>1e-12,piece.nom+' volume extérieur positif '+v);
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let nb=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-tranche-ile-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.ok(Array.isArray(p.couleur)&&p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(Array.isArray(p.tri)&&p.tri.length>0);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        const v=t[j];assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite));
        if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8,p.nom+' normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' aire positive');
      for(let j=3;j<6;j++)assert.ok(dot(f,t[j])/aire>1e-8,p.nom+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(lisses>0);assert.equal(nb,niveau===1?480:3480);assert.ok(nb<=(niveau===1?500:3500));
  assert.equal(min[0],-2.5);assert.equal(max[0],2.5);assert.equal(min[1],0);
  assert.ok(max[1]>=1.43&&max[1]<=1.75);assert.ok(min[2]>=-1.6&&max[2]<=1.6);
  for(const n of ['socle','ardoise','ocre','schiste','humus','bronze','racines'])assert.ok(noms.has('poste-'+nom+'-'+n));
  return nb;
}
// Tous les matériaux de la coupe se raccordent, même si les graines et LOD divergent.
function profil(pieces,x){
  return pieces.map(p=>{const points=new Set();for(const t of p.tri)for(const v of t.slice(0,3))if(Math.abs(v[0]-x)<1e-9)points.add(JSON.stringify(v.slice(1)));
    return [p.nom,Array.from(points).sort()];}).filter(([,p])=>p.length).sort((a,b)=>a[0].localeCompare(b[0]));
}
test('registre autonome, taille et placement raccordable',()=>{
  const {contexte,poste,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['temoin',nom].sort());
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|XMLHttpRequest|WebSocket|require|Date)\b|\bMath\s*\.\s*random\b/);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:5,souplesse:0,rayon:2.9,raccord:5});
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('raccord exact entre extrémités, graines et LOD',()=>{
  const {creer}=charger();const p=profil(creer({graine:0}),-2.5);assert.equal(p.length,6);
  for(const niveau of [0,1])for(const graine of graines){const a=creer({graine,niveau});for(const x of [-2.5,2.5])assert.equal(hash(profil(a,x)),hash(p));}
});
test('déterminisme, diversité, indépendance des tableaux et saisons minérales',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variantes=new Set();for(const graine of graines){
      const opt=Object.freeze({graine,niveau});const p=a.creer(opt),h=hash(p);variantes.add(h);
      a.creer({graine:987,niveau:1-niveau});assert.equal(hash(a.creer(opt)),h);assert.equal(hash(b.creer(opt)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...opt,saison})),h);
      p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(opt)),h);
    }assert.equal(variantes.size,graines.length);
  }
});
test('options invalides : repli stable, seul le nombre 1 sélectionne le LOD',()=>{
  const {creer}=charger(),def=hash(creer());
  for(const o of [undefined,null,0,false,'ile',{}])assert.equal(hash(creer(o)),def);
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),def);
  for(const niveau of [null,-1,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),def);
});
