import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/modal-panel.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/modal-panel.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
const saisons=['printemps','ete','automne','hiver'];
const mats=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,Image:interdit,require:interdit,performance:{now:interdit},setTimeout:interdit,setInterval:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  const poste=c.BITUME.poste['modal-panel'];
  assert.equal(typeof poste.creer,'function');
  return {c,poste,creer(o){c.options=o;try{return vm.runInContext("BITUME.poste['modal-panel'].creer(options)",c,{timeout:1000});}finally{delete c.options;}}};
}
function bounds(pieces){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i]);}
  return [lo,hi];
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set();let count=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-modal-panel-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'modal-panel');assert.ok(mats.has(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);count+=p.tri.length;
    const edges=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-12,p.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc]){near(Math.hypot(...n),1);assert.ok(dot(f,n)/area>1e-8,p.nom+' : normale retournée');}
      if(Math.hypot(...sub(na,nb))>1e-5||Math.hypot(...sub(na,nc))>1e-5)lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){
        const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),key=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;
        const e=edges.get(key)||[0,0];e[0]++;e[1]+=sign;edges.set(key,e);
      }
    }
    assert.ok(volume>0,p.nom+' : volume orienté vers l’extérieur');
    for(const [key,e] of edges){assert.equal(e[0],2,p.nom+' : arête ouverte '+key);assert.equal(e[1],0,p.nom+' : arête mal orientée '+key);}
  }
  assert.ok(lisses>0);assert.ok(count<=(niveau===1?300:2400));
  const [lo,hi]=bounds(pieces);near(lo[1],0);near(hi[1],.15);near(lo[2],-.1);near(hi[2],.1);
  const verre=pieces.find(p=>p.nom.endsWith('-verre'));assert.ok(verre);
  const [v0,v1]=bounds([verre]);near(v1[0]-v0[0],.006);near(v1[0]+v0[0],0);
  const coins=verre.tri.flatMap(t=>t.slice(0,3)).filter(([x,y,z])=>Math.abs(x)<.0021&&y>.142&&z>.092);
  assert.ok(coins.length>0);for(const [,y,z] of coins)near(Math.hypot(y-.142,z-.092),.008);
  const bouton=pieces.find(p=>p.nom.endsWith('-bouton')),croix=pieces.find(p=>p.nom.endsWith('-croix'));
  assert.ok(bouton&&croix);const [b0,b1]=bounds([bouton]),[c0,c1]=bounds([croix]);
  near(b1[1]-b0[1],.020);near(b1[2]-b0[2],.020);near((c0[1]+c1[1])/2,.132);near((c0[2]+c1[2])/2,.082);
  assert.ok(c1[0]>b1[0]&&c0[1]>b0[1]&&c1[1]<b1[1]&&c0[2]>b0[2]&&c1[2]<b1[2]);
  return count;
}
test('module autonome, taille et contrat de placement',()=>{
  const {c,poste}=charger();assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['modal-panel','temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.125);
  assert.ok(poste.backdrop.flouPx>0&&poste.backdrop.transmission>0&&poste.backdrop.transmission<1);near(poste.fermer.centre[1],.132);near(poste.fermer.centre[2],.082);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();const p=creer({niveau});const count=verifier(p,niveau);assert.equal(count,niveau===1?272:1296);
});
test('déterminisme, saisons et vent invariants pour un objet manufacturé',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const ref=hash(a.creer({niveau}));for(const saison of saisons)for(const graine of [0,46,-1,'modal',NaN,Infinity]){
      const o=Object.freeze({niveau,saison,graine,vent:1});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    }
  }
});
test('options invalides et indépendance des tableaux mutables',()=>{
  const {creer}=charger();const ref=hash(creer());for(const o of [null,false,0,'',{}, {niveau:NaN},{niveau:Infinity},{niveau:'1'}])assert.equal(hash(creer(o)),ref);
  const a=creer(),b=creer();a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),ref);assert.equal(hash(creer()),ref);
});
