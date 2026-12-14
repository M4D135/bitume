import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/sparkline.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/sparkline.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,-17,0xffffffff,20261214,'ambre','',NaN,Infinity];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,performance:{now:interdit},fetch:interdit,document:undefined,Image:interdit,require:interdit,setTimeout:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin); assert.equal(c.BITUME.poste.temoin,temoin);
  return c.BITUME.poste.sparkline;
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let nb=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-sparkline-/); assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe,'sparkline'); assert.ok([7,7.375,17,18.125].includes(p.mat));
    assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map(); let volume=0;
    for(const t of p.tri){
      nb++; assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3); assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nn,nc]=t, f=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of [na,nn,nc]){
        assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8,p.nom+' : normale unitaire');
        assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');
      }
      if(na.some((v,i)=>Math.abs(v-nn[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      for(let i=0;i<3;i++){
        const s=JSON.stringify(t[i]),d=JSON.stringify(t[(i+1)%3]),k=s<d?s+'|'+d:d+'|'+s;
        const e=aretes.get(k)||[0,0];e[0]++;e[1]+=s<d?1:-1;aretes.set(k,e);
      }
      volume+=dot(a,cross(b,c))/6;
    }
    for(const e of aretes.values())assert.deepEqual(e,[2,0],p.nom+' : arête fermée orientée');
    assert.ok(volume>0,p.nom+' : volume extérieur');
  }
  assert.ok(lisses>0); assert.ok(nb<=(niveau===1?80:600));
  assert.equal(nb,niveau===1?80:544);
  assert.ok(Math.abs(min[1])<1e-12); assert.ok(Math.abs(max[1]-.03)<1e-12);
  assert.ok(Math.abs(min[2]+.04)<1e-12); assert.ok(Math.abs(max[2]-.04)<1e-12);
  assert.ok(min[0]>=-.0015-1e-12&&max[0]<=.00318+1e-12);
  for(const n of ['fond','trace','halo','dernier'])assert.ok(noms.has('poste-sparkline-'+n));
}

test('sparkline : module autonome, placement et taille',()=>{
  const p=charger(), a=p.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(a.recul.length,2); assert.ok(a.recul[0]<=a.recul[1]);
  assert.ok(a.pas>0&&a.rayon>=Math.hypot(.04,.00318)); assert.equal(a.souplesse,0); assert.equal(a.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|performance|document|window|fetch|Image|require|XMLHttpRequest)\b|Math\s*\.\s*random/);
  assert.equal(hash(p.creer()),hash(p.creer({}))); verifier(p.creer(),0);
});
for(const niveau of [0,1])test('sparkline : géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const p=charger();
  for(const graine of graines)for(const temps of [0,.17,.375,1.4,3.2,6,9,11.99,-1,NaN,Infinity])verifier(p.creer({graine,niveau,temps}),niveau);
});
test('sparkline : déterminisme, saisons neutres, repli et isolation',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({niveau,graine,temps:1.25});const p=a.creer(o),h=hash(p);
    a.creer({graine:999,temps:7,niveau:1-niveau});
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    p[0].couleur[0]=999;p[0].tri[0][0][0]=999;assert.equal(hash(a.creer(o)),h);
  }
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const temps of [null,NaN,Infinity,-Infinity,'2'])assert.equal(hash(a.creer({temps})),hash(a.creer()));
});
test('sparkline : animation temporelle, boucle 12 s, graines et point pulsant',()=>{
  const p=charger(), trouver=(ps,nom)=>ps.find(a=>a.nom==='poste-sparkline-'+nom);
  for(const niveau of [0,1]){
    const a=p.creer({niveau,graine:46,temps:.375}),b=p.creer({niveau,graine:46,temps:1.125});
    assert.notEqual(hash(trouver(a,'trace').tri),hash(trouver(b,'trace').tri));
    assert.notEqual(hash(trouver(a,'dernier').couleur),hash(trouver(b,'dernier').couleur));
    assert.ok(trouver(a,'halo').couleur[0]>trouver(b,'halo').couleur[0]);
    assert.equal(hash(a),hash(p.creer({niveau,graine:46,temps:12.375})));
    assert.equal(hash(a),hash(p.creer({niveau,graine:46,temps:-11.625})));
    assert.notEqual(hash(a),hash(p.creer({niveau,graine:47,temps:.375})));
  }
  // Les deux niveaux échantillonnent le même dernier point, au même instant.
  const a=trouver(p.creer({temps:2.5}),'dernier').tri[0][0];
  const b=trouver(p.creer({temps:2.5,niveau:1}),'dernier').tri[0][0];
  assert.equal(hash(a),hash(b));
});
