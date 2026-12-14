import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';
const nom='tronc-hetre-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'hêtre',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);
  math.random=interdit;const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,document:undefined,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  new vm.Script(source).runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  let total=0,maxY=-Infinity,minY=Infinity,rad=0,lisse=false,mousse=0;
  const noms=new Set(),tronc=pieces.find(p=>p.nom.endsWith('-ecorce'));
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    const edges=new Map();let volume=0;
    for(const t of p.tri){
      total++;assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-10,p.nom+' : aire');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>1e-8,p.nom+' : normale');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisse=true;
      for(const v of [a,b,c]){
        maxY=Math.max(maxY,v[1]);minY=Math.min(minY,v[1]);rad=Math.max(rad,Math.hypot(v[0],v[2]));
        if(p.mat===27){mousse++;assert.ok(v[2]<0&&v[1]<.65,p.nom+' : mousse au nord, basse');}
      }
      volume+=dot(a,cross(b,c))/6;
      for(const [u,v] of [[a,b],[b,c],[c,a]]){
        const x=JSON.stringify(u),y=JSON.stringify(v),key=x<y?x+'|'+y:y+'|'+x;
        const e=edges.get(key)||[0,0];e[0]++;e[1]+=x<y?1:-1;edges.set(key,e);
      }
    }
    for(const e of edges.values())assert.ok(e[0]===2&&e[1]===0,p.nom+' : arête fermée orientée');
    assert.ok(volume>0,p.nom+' : volume positif');
  }
  assert.ok(total<=(niveau===0?1250:200));assert.equal(maxY,5);assert.equal(minY,0);assert.ok(rad<.46&&rad>.32);assert.ok(lisse&&mousse>0);
  const section=tronc.tri.flatMap(t=>t.slice(0,3)).filter(v=>Math.abs(v[1]-(niveau===0?1.43:1.3))<1e-6);
  const diam=Math.max(...section.map(a=>Math.max(...section.map(b=>Math.hypot(a[0]-b[0],a[2]-b[2])))));
  assert.ok(diam>.51&&diam<.57,'diamètre à hauteur de poitrine : '+diam);
  return total;
}
test('enveloppe autonome, placement et taille',()=>{
  const p=charger(),x=p.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.equal(x.raccord,0);assert.equal(x.souplesse,0);assert.ok(x.recul[0]>=x.rayon&&x.recul[1]>=x.recul[0]&&x.pas>2*x.rayon);assert.equal(hash(p.creer()),hash(p.creer({})));});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)assert.equal(verifier(p.creer({graine,niveau}),niveau),niveau?188:1224);
});
test('graines, saisons et déterminisme entre VM',()=>{
  const p=charger(),q=charger();for(const niveau of [0,1]){
    const variantes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(p.creer(o));variantes.add(h);p.creer({graine:999,niveau:1-niveau});assert.equal(hash(p.creer(o)),h);assert.equal(hash(q.creer(o)),h);}assert.equal(variantes.size,graines.length);
    const saisons=['printemps','ete','automne','hiver'].map(saison=>{const a=p.creer({niveau,saison});verifier(a,niveau);return a;});
    assert.equal(new Set(saisons.map(hash)).size,4);assert.equal(hash(saisons[2]),hash(p.creer({niveau})));
    assert.equal(new Set(saisons.map(a=>hash(a.map(p=>p.tri)))).size,1);
  }
});
test('entrées invalides et isolation des résultats',()=>{
  const p=charger(),h=hash(p.creer());for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(p.creer({graine})),h);
  for(const o of [null,false,0,'hêtre'])assert.equal(hash(p.creer(o)),h);
  const a=p.creer(),b=p.creer();a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
});
