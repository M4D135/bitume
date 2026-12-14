import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/cornouiller.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/cornouiller.js'});
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'cornouiller','',...Array.from({length:10},(_,i)=>100+i)];
const budgets={printemps:[3798,390],ete:[3762,390],automne:[3762,390],hiver:[1458,370]};
const empreinte=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=p=>p.reduce((s,q)=>s+q.tri.length,0);

function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')}),crypto:Object.freeze({getRandomValues:interdit('crypto')}),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste.cornouiller;
  assert.equal(typeof poste.creer,'function');
  return {contexte,poste,creer(options){
    contexte.optionsDeTest=options;
    try{return vm.runInContext('BITUME.poste.cornouiller.creer(optionsDeTest)',contexte,{timeout:2000});}
    finally{delete contexte.optionsDeTest;}
  }};
}

// Chaque composante, y compris les petites drupes et les limbes, est fermée.
// La somme orientée des volumes est calculée autour d'une origine locale.
function verifierVolumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const cle=JSON.stringify(p);if(!sommets.has(cle))sommets.set(cle,sommets.size);return sommets.get(cle);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(sommet);
    for(let k=0;k<3;k++){
      const a=ids[k],b=ids[(k+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle))aretes.set(cle,[]);
      const voisines=aretes.get(cle);
      if(voisines.length)parents[racine(i)]=racine(voisines[0][0]);
      voisines.push([i,a<b?1:-1]);
    }
  });
  for(const voisins of aretes.values()){
    assert.equal(voisins.length,2,piece.nom+' : arête fermée');
    assert.equal(voisins[0][1]+voisins[1][1],0,piece.nom+' : arête orientée');
  }
  const volumes=new Map();
  piece.tri.forEach((tri,i)=>{
    const id=racine(i);
    if(!volumes.has(id))volumes.set(id,{origine:tri[0],volume:0});
    const v=volumes.get(id),[a,b,c]=tri.slice(0,3).map(p=>sub(p,v.origine));
    v.volume+=dot(a,cross(b,c))/6;
  });
  for(const v of volumes.values())assert.ok(v.volume>0,piece.nom+' : volume extérieur');
}

function verifier(pieces,saison,niveau,rayon){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set();let ymin=Infinity,ymax=-Infinity,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-cornouiller-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'cornouiller');assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const tri of p.tri){
      assert.equal(tri.length,6);
      for(const [i,v] of tri.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);assert.ok(Math.hypot(v[0],v[2])<=rayon+1e-8,'rayon de placement');}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');
      }
      const [a,b,c,na,nb,nc]=tri,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,'normale du côté extérieur');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
    }
    verifierVolumes(p);
  }
  assert.equal(compter(pieces),budgets[saison][niveau]);
  assert.ok(compter(pieces)<=(niveau?400:3800));
  assert.ok(lisses>0);assert.ok(Math.abs(ymin)<1e-8,'sol y=0');
  assert.ok(ymax>=1.90&&ymax<=2.15,'hauteur nominale 2 m');
  assert.ok(noms.has('poste-cornouiller-rameaux-carmin'));
}

test('cornouiller : registre isolé, placement et source autonome',()=>{
  const {contexte,poste}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['cornouiller','temoin']);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
});
for(const niveau of [0,1])test('cornouiller : géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const {creer,poste}=charger();
  for(const graine of graines)for(const saison of saisons)for(const vent of [0,1])verifier(creer({graine,niveau,saison,vent}),saison,niveau,poste.placement.rayon);
});
test('cornouiller : saisons, feuilles, fleurs, drupes et rameaux hivernaux',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]){
    const p=saisons.map(saison=>creer({graine:46,saison,niveau}));
    const feuilles=x=>x.filter(q=>q.nom.includes('feuille-'));
    const fruits=x=>x.filter(q=>q.nom.includes('drupe-'));
    const fleurs=x=>x.filter(q=>q.nom.includes('petales-'));
    assert.ok(p.slice(0,3).every(x=>feuilles(x).length>0));assert.equal(feuilles(p[3]).length,0);
    assert.ok(feuilles(p[2]).every(q=>q.couleur[0]>q.couleur[1]&&q.couleur[2]>q.couleur[1]));
    assert.ok(fruits(p[1]).length&&fruits(p[2]).length);assert.equal(fruits(p[0]).length+fruits(p[3]).length,0);
    assert.ok(fruits(p[2]).every(q=>Math.max(...q.couleur)<.05));
    assert.ok(fleurs(p[0]).length);assert.equal(p.slice(1).flatMap(fleurs).length,0);
    const rouge=x=>x.find(q=>q.nom.endsWith('rameaux-carmin'));
    assert.ok(rouge(p[3]).couleur[0]>rouge(p[2]).couleur[0]);
    assert.ok(rouge(p[3]).couleur[0]>5*rouge(p[3]).couleur[1]);
  }
});
test('cornouiller : déterminisme, graines et options immuables',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const saison of saisons){
    const variantes=new Set();
    for(const graine of [0,46,-17,'cornouiller','']){
      const o=Object.freeze({graine,niveau,saison,vent:.6}),h=empreinte(a.creer(o));
      a.creer({graine:17,niveau:1-niveau,saison:'hiver'});
      assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);variantes.add(h);
    }
    assert.equal(variantes.size,5);
  }
});
test('cornouiller : options hors domaine et vent borné',()=>{
  const {creer}=charger(),defaut=empreinte(creer());
  for(const o of [null,false,0,'cornouiller',{}, {graine:NaN},{saison:'inconnue'},{niveau:'1'},{vent:NaN},{vent:-1}])assert.equal(empreinte(creer(o)),defaut);
  assert.equal(empreinte(creer({saison:'automne'})),defaut);
  assert.equal(empreinte(creer({vent:9})),empreinte(creer({vent:1})));
  assert.notEqual(empreinte(creer({vent:1})),defaut);
  assert.notEqual(empreinte(creer({niveau:1})),defaut);
});
test('cornouiller : aucune donnée mutable partagée entre créations',()=>{
  const {creer}=charger();const a=creer(),b=creer(),h=empreinte(b);
  a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
  assert.equal(empreinte(b),h);assert.equal(empreinte(creer()),h);
});
