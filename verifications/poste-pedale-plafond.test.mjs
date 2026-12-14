import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='pedale-plafond',source=readFileSync(new URL('../src/poste/pedale-plafond.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pedale-plafond.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'embrayage','',...Array.from({length:64},(_,i)=>i+100)];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
const empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b)=>Math.abs(a-b)<1e-8;
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),WebSocket:interdit('WebSocket'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:contexte.BITUME.poste[nom],creer(options){
    contexte.optionsDeTest=options;
    try{return vm.runInContext('BITUME.poste["pedale-plafond"].creer(optionsDeTest)',contexte,{timeout:2000});}
    finally{delete contexte.optionsDeTest;}
  }};
}
function volumes(piece){
  const ar=new Map(),parent=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  piece.tri.forEach((tri,i)=>{
    const p=tri.slice(0,3).map(v=>JSON.stringify(v));
    for(let k=0;k<3;k++){
      const a=p[k],b=p[(k+1)%3],cle=a<b?a+'|'+b:b+'|'+a,dir=a<b?1:-1;
      if(!ar.has(cle))ar.set(cle,[]);
      const l=ar.get(cle);if(l.length)parent[racine(i)]=racine(l[0][0]);l.push([i,dir]);
    }
  });
  for(const l of ar.values()){assert.equal(l.length,2,piece.nom+' : arête fermée');assert.equal(l[0][1]+l[1][1],0,piece.nom+' : arête orientée');}
  const comps=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=racine(i);if(!comps.has(k))comps.set(k,{o:tri[0],v:0});
    const c=comps.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' : volume extérieur positif');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-pedale-plafond-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.ok(Array.isArray(p.couleur)&&p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(Array.isArray(p.tri)&&p.tri.length>0);n+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const q of t)assert.ok(Array.isArray(q)&&q.length===3&&q.every(Number.isFinite));
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');
      for(const q of ns){assert.ok(Math.abs(Math.hypot(...q)-1)<1e-6);assert.ok(dot(q,f)/aire>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const q of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],q[i]);max[i]=Math.max(max[i],q[i]);}
    }
    volumes(p);
  }
  assert.equal(n,niveau===0?600:80);assert.ok(lisses>0);
  assert.ok(proche(min[1],0)&&proche(max[1],.3));assert.ok(min[0]>-.08&&max[0]<.13);
  const trouver=s=>pieces.find(p=>p.nom==='poste-'+nom+'-'+s);
  for(const s of ['fixation','bras','patin','tige-chromee','ressort-tare'])assert.ok(trouver(s),s);
  const points=p=>p.tri.flatMap(t=>t.slice(0,3));
  const pad=points(trouver(niveau===0?'semelle-alu':'patin')),C=Math.cos(.16),S=Math.sin(.16);
  const local=pad.map(([x,y,z])=>[(x+.05)*S+(y-(.05*C+.002*S))*C,z]);
  for(const [axe,cote] of [[0,.10],[1,.08]])assert.ok(proche(Math.max(...local.map(p=>p[axe]))-Math.min(...local.map(p=>p[axe])),cote));
  assert.ok(points(trouver('fixation')).every(p=>p[1]>=.25));
  const rod=trouver('tige-chromee');assert.equal(rod.mat,1.25);assert.ok(Math.max(...points(rod).map(p=>p[0]))>.105);
  assert.ok(points(trouver('ressort-tare')).every(p=>p[2]<-.012&&p[1]>.21));
  if(niveau===0)for(const s of ['reliefs-antiderapants','axe-pivot','rondelles','embout-poussoir'])assert.ok(trouver(s),s);
}
test('registre, placement et autonomie',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');
  assert.equal(JSON.stringify(poste.placement),JSON.stringify({recul:[0,0],pas:.16,souplesse:0,rayon:.15,raccord:0}));
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans effet mécanique, repli sûr',()=>{
  const a=charger(),b=charger(),def=empreinte(a.creer());
  for(const o of [undefined,null,false,0,'invalide',{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{niveau:NaN}])assert.equal(empreinte(a.creer(o)),def);
  for(const niveau of [0,1]){
    for(const graine of [0,46,-17,'embrayage','']){
      const o=Object.freeze({graine,niveau}),h=empreinte(a.creer(o));a.creer({graine:7,niveau:1-niveau});
      assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver',null])assert.equal(empreinte(a.creer({...o,saison,vent:.9})),h);
    }
    assert.notEqual(empreinte(a.creer({niveau,graine:1})),empreinte(a.creer({niveau,graine:2})));
  }
});
test('créations indépendantes et données non partagées',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),h=empreinte(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(empreinte(b),h);assert.equal(empreinte(creer({niveau})),h);
  }
});
