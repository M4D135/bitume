import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/lap-counter.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/lap-counter.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const ntraits=[6,2,5,5,4,5,6,3,7,6];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),performance:{now:interdit('performance.now')},fetch:interdit('fetch'),
    Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin); assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,creer(options){
    contexte.optionsDeTest=options;
    try{return vm.runInContext("BITUME.poste['lap-counter'].creer(optionsDeTest)",contexte,{timeout:2000});}
    finally{delete contexte.optionsDeTest;}
  }};
}
function volumes(piece){
  const edges=new Map(),parent=piece.tri.map((_,i)=>i),ids=new Map();
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){
    assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête orientée');
  }
  const comps=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);if(!comps.has(k))comps.set(k,{o:tri[0],v:0});
    const c=comps.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' : volume extérieur positif');
}
function verifier(pieces,niveau,tour){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-lap-counter-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'lap-counter');assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(Array.isArray(p.tri)&&p.tri.length);total+=p.tri.length;
    for(const tri of p.tri){
      assert.equal(tri.length,6);
      for(let j=0;j<6;j++){
        const v=tri[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(j>=3)assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
        else for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      }
      const f=cross(sub(tri[1],tri[0]),sub(tri[2],tri[0])),a=Math.hypot(...f);assert.ok(a>1e-12);
      for(const n of tri.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' : normale extérieure');
      if(tri[3].some((v,i)=>Math.abs(v-tri[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?220:1800));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.03)<1e-9);
  assert.ok(Math.abs(min[2]+.025)<1e-9);assert.ok(Math.abs(max[2]-.025)<1e-9);
  assert.ok(min[0]>=-.015-1e-9&&max[0]<=.012);
  const actifs=pieces.find(p=>p.nom.endsWith('indices-ambre'));
  const chiffres=ntraits[Math.floor(tour/10)]+ntraits[tour%10];
  assert.equal(actifs.tri.length,chiffres*(niveau===1?8:12));
  return total;
}
const piece=(p,n)=>p.find(x=>x.nom.endsWith(n));
const moitie=(p,n,s)=>piece(p,n).tri.filter(t=>t.slice(0,3).every(v=>v[2]*s>0));

test('lap-counter : registre autonome, placement et source sous 14 Ko',()=>{
  const {contexte,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['lap-counter','temoin']);
  const p=contexte.BITUME.poste['lap-counter'].placement;
  assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(p.rayon>=.03&&p.pas>=.05);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0,1);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|Image|require)\b|\bimport\s*\(/);
});
for(const niveau of [0,1])test('lap-counter : cotes, volumes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();
  const tours=niveau===1?Array.from({length:100},(_,i)=>i):[0,1,9,10,37,48,88,99];
  for(const tour of tours){
    const p=creer({niveau,tour,graine:tour*13,tempsDepuisIncrement:tour%2?.021:0});
    const n=verifier(p,niveau,tour);if(niveau===0)assert.equal(n,1760);if(tour===88&&niveau===1)assert.equal(n,220);
  }
});
test('lap-counter : saut immédiat, retenue 09→10 et secousse amortie',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]){
    const a=creer({niveau,tour:9}),b=creer({niveau,tour:10, tourPrecedent:9,tempsDepuisIncrement:0});
    assert.notEqual(hash(piece(a,'indices-ambre')),hash(piece(b,'indices-ambre')));
    verifier(b,niveau,10);
    const immobile=creer({niveau,tour:10});
    assert.notEqual(hash(piece(b,'tambours')),hash(piece(immobile,'tambours')));
    assert.equal(hash(creer({niveau,tour:10,tourPrecedent:9,tempsDepuisIncrement:.14})),hash(immobile));
    const seul=creer({niveau,tour:11,tourPrecedent:10,tempsDepuisIncrement:0});
    const calme=creer({niveau,tour:11});
    assert.equal(hash(moitie(seul,'tambours',-1)),hash(moitie(calme,'tambours',-1)));
    assert.notEqual(hash(moitie(seul,'tambours',1)),hash(moitie(calme,'tambours',1)));
    assert.equal(hash(creer({niveau,tour:11,tourPrecedent:11,tempsDepuisIncrement:0})),hash(calme));
    assert.equal(hash(creer({niveau,tour:100})),hash(creer({niveau,tour:0})));
    assert.equal(hash(piece(a,'socle')),hash(piece(b,'socle')));
  }
});
test('lap-counter : graines, saisons, options invalides et indépendance',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    for(const graine of [0,68,-17,0xffffffff,'ferro','']){
      const o=Object.freeze({niveau,graine,tour:42,tempsDepuisIncrement:.022});const h=hash(a.creer(o));
      a.creer({graine:2,niveau:1-niveau,tour:8});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    }
    assert.notEqual(hash(a.creer({niveau,graine:1})),hash(a.creer({niveau,graine:2})));
    const base=a.creer({niveau}),h=hash(base),copie=a.creer({niveau});
    copie[0].couleur[0]=123;copie[0].tri[0][0][0]=123;assert.equal(hash(base),h);assert.equal(hash(a.creer({niveau})),h);
    for(const v of [undefined,null,NaN,Infinity,-Infinity,{},[]]){
      assert.equal(hash(a.creer({niveau,graine:v,tour:v,tempsDepuisIncrement:v})),h);
    }
  }
  for(const o of [undefined,null,false,0,'lap-counter'])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
