import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/levier-vitesse.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/levier-vitesse.js'});
const nom='levier-vitesse', graines=[0,1,46,20261214,-17,0xffffffff,'atelier',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin); assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:c.BITUME.poste[nom],creer(o){c.o=o;try{return vm.runInContext("BITUME.poste['levier-vitesse'].creer(o)",c,{timeout:1000});}finally{delete c.o;}}};
}
function boite(pieces){
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
  return {min,max};
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>=4&&pieces.length<=14);
  let compte=0,lisses=0; const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-levier-vitesse-/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([1.125,1.25,7.375,17,28].includes(p.mat));
    assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);compte+=p.tri.length;
    const aretes=new Map(), origine=p.tri[0][0];let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t, f=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale retournée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(let i=0;i<3;i++){
        const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),k=a<b?a+'|'+b:b+'|'+a;
        const e=aretes.get(k)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(k,e);
      }
      volume+=dot(sub(a,origine),cross(sub(b,origine),sub(c,origine)))/6;
    }
    for(const [nb,sens] of aretes.values()){assert.equal(nb,2,p.nom+' : volume ouvert');assert.equal(sens,0,p.nom+' : arête inversée');}
    assert.ok(volume>0,p.nom+' : volume signé');
  }
  assert.ok(compte<=(niveau===1?80:600));assert.ok(lisses>0);
  const {min,max}=boite(pieces);assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.15)<1e-9);
  assert.ok(max[0]-min[0]<=.094&&max[2]-min[2]<=.080);
  for(const [suffix,mat] of [['soufflet',28],['tige-alu',1.125],['boule-bakelite',17],['goupille',1.25]]){
    const p=pieces.find(p=>p.nom.endsWith(suffix));assert.ok(p,suffix);assert.equal(p.mat,mat);
  }
  const boule=pieces.find(p=>p.nom.endsWith('boule-bakelite'));const b=boite([boule]);
  assert.ok(boule.couleur[0]>8*boule.couleur[1]);assert.ok(Math.abs(b.max[1]-b.min[1]-.046)<1e-9);
  const g=boite(pieces.filter(p=>p.nom.endsWith('goupille')));assert.ok(g.max[2]>=.017&&g.min[2]<=-.009);
  return compte;
}
test('registre autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>0&&p.rayon>=.044);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  verifier(creer(),0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie fermée, cotes, normales et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons et vent sans effet mécanique',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
  }
  assert.notEqual(hash(a.creer({graine:0})),hash(a.creer({graine:1})));
});
test('repli des options non finies et absence de partage mutable',()=>{
  const {creer}=charger(),def=hash(creer());
  for(const o of [undefined,null,0,false,'levier',{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:NaN},{niveau:'1'}])assert.equal(hash(creer(o)),def);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
