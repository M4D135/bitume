import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='vibreur-droit-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const graines=[0,1,46,-17,0xffffffff,20261214,'piste','',...Array.from({length:20},(_,i)=>i*137)];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=p=>p.reduce((s,q)=>s+q.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['temoin',nom]);
  const poste=contexte.BITUME.poste[nom];
  return {poste,creer(options){contexte.options=options;try{return vm.runInContext("BITUME.poste['vibreur-droit-e'].creer(options)",contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-vibreur-droit-e-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,18.125,23].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map(),parents=Array.from({length:p.tri.length},(_,i)=>i);
    function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
    for(const [i,t] of p.tri.entries()){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' : aire');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-5))lisses++;
      for(const v of [a,b,c])for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      for(let j=0;j<3;j++){
        const u=JSON.stringify(t[j]),v=JSON.stringify(t[(j+1)%3]),cle=u<v?u+'|'+v:v+'|'+u;
        if(!aretes.has(cle))aretes.set(cle,[]);const voisines=aretes.get(cle);
        if(voisines.length)parents[racine(i)]=racine(voisines[0][0]);voisines.push([i,u<v?1:-1]);
      }
    }
    for(const a of aretes.values()){assert.equal(a.length,2,p.nom+' : volume fermé');assert.equal(a[0][1]+a[1][1],0,p.nom+' : orientation');}
    const volumes=new Map();for(const [i,t] of p.tri.entries()){
      const id=racine(i);if(!volumes.has(id))volumes.set(id,{o:t[0],v:0});const q=volumes.get(id),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;
    }for(const q of volumes.values())assert.ok(q.v>0,p.nom+' : volume positif');
  }
  assert.ok(lisses>0);assert.ok(compter(pieces)<=(niveau?250:1750));
  assert.deepEqual(min,[-2,0,-.45]);assert.equal(max[0],2);assert.equal(max[2],.45);assert.ok(max[1]>.08&&max[1]<.12);
  assert.ok(noms.has('poste-'+nom+'-rouge')&&noms.has('poste-'+nom+'-creme')&&noms.has('poste-'+nom+'-terre'));
  return max[1];
}
test('module autonome, taille et placement raccordable',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
  assert.equal(poste.placement.raccord,4);assert.equal(poste.placement.pas,4);assert.equal(poste.placement.souplesse,0);assert.ok(poste.placement.rayon>=Math.hypot(2,.45));
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et demi-budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('graines, saisons inertes, déterminisme et indépendance',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const options=Object.freeze({graine:46,niveau});const p=a.creer(options),h=hash(p);
    assert.notEqual(hash(a.creer({graine:47,niveau})),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...options,saison,vent:.9})),h);
    assert.equal(hash(b.creer(options)),h);p[0].couleur[0]=123;p[0].tri[0][0][0]=123;assert.equal(hash(a.creer(options)),h);
    for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),hash(a.creer({niveau})));
  }
});
test('raccord de deux modules, alternance et même crête entre LOD',()=>{
  const {creer}=charger();for(const graine of [0,46,'piste']){
    const a=creer({graine}),b=creer({graine,niveau:1});
    for(const couleur of ['rouge','creme']){
      const sommets=p=>p.find(q=>q.nom==='poste-'+nom+'-'+couleur).tri.flatMap(t=>t.slice(0,3));
      const hauts=(p,i)=>Math.max(...sommets(p).filter(v=>v[0]>=-2+i*.5&&v[0]<-1.5+i*.5).map(v=>v[1]));
      for(let i=couleur==='rouge'?0:1;i<8;i+=2)assert.equal(hauts(a,i),hauts(b,i));
    }
    const coupe=(p,x)=>[...new Set(p.flatMap(q=>q.tri.flatMap(t=>t.slice(0,3))).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1))))].sort();
    assert.deepEqual(coupe(a,2),coupe(creer({graine:'autre'}),-2));assert.deepEqual(coupe(a,2),coupe(b,2));
    assert.ok(compter(b)<compter(a));
  }
});
