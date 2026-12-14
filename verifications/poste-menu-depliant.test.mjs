import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/menu-depliant.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/menu-depliant.js' });
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche = (a,b) => assert.ok(Math.abs(a-b)<1e-8, `${a} != ${b}`);
const compter = p => p.reduce((n,x)=>n+x.tri.length,0);
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const contexte=vm.createContext({BITUME:{poste:{temoin:42}},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,setTimeout:interdit,performance:{now:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.poste.temoin,42);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['menu-depliant','temoin']);
  const poste=contexte.BITUME.poste['menu-depliant'];
  return {poste,creer(o) {
    contexte.o=o;
    try {return vm.runInContext("BITUME.poste['menu-depliant'].creer(o)",contexte,{timeout:2000});}
    finally {delete contexte.o;}
  }};
}
function cotes(piece) {
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  for(const t of piece.tri) for(const p of t.slice(0,3)) for(let k=0;k<3;k++) {
    min[k]=Math.min(min[k],p[k]);max[k]=Math.max(max[k],p[k]);
  }
  return {min,max};
}
function verifier(pieces,niveau) {
  assert.ok(pieces.length<=14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  assert.ok(compter(pieces)<=(niveau===1?400:3600));
  for(const p of pieces) {
    assert.match(p.nom,/^poste-menu-depliant-entree-[0-4]-(chant|verre|ambre)$/);
    assert.equal(p.groupe,'menu-depliant');
    assert.ok([17,1.25,16].includes(p.mat));
    assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    const aretes=new Map();let volume=0,lisses=0;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const v of t) {assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t, n=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...n);
      assert.ok(aire>0);
      for(const u of ns) {proche(Math.hypot(...u),1);assert.ok(dot(n,u)/aire>0);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      const ids=t.slice(0,3).map(v=>JSON.stringify(v));
      for(let j=0;j<3;j++) {
        const a=ids[j],b=ids[(j+1)%3], k=a<b?a+'|'+b:b+'|'+a;
        const v=aretes.get(k)||[0,0];v[0]++;v[1]+=a<b?1:-1;aretes.set(k,v);
      }
    }
    assert.ok(lisses>0);assert.ok(volume>0);
    for(const [nb,sens] of aretes.values()) {assert.equal(nb,2);assert.equal(sens,0);}
    const {min,max}=cotes(p);assert.ok(min[1]>=-1e-10&&max[1]<=.112+1e-10);
  }
}

test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*\(/);
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);
  assert.ok(poste.placement.rayon>=.06&&poste.placement.pas>=.12);
  assert.equal(empreinte(creer()),empreinte(creer({})));
});
for(const niveau of [0,1]) {
  test(`LOD ${niveau} : cotes, matériaux, normales, volumes, budget`,()=>{
    const {creer}=charger();
    const pieces=creer({niveau});verifier(pieces,niveau);
    assert.equal(pieces.length,11);assert.equal(compter(pieces),niveau===1?344:2408);
    for(let i=0;i<5;i++) {
      const p=pieces.find(p=>p.nom.endsWith(`entree-${i}-chant`));
      const {min,max}=cotes(p);proche(max[2]-min[2],.12);proche(max[1]-min[1],.02);
      proche(min[1],(4-i)*.023);proche(max[1],(4-i)*.023+.02);
    }
    for(let actif=-1;actif<5;actif++) {
      const p=creer({niveau,actif});verifier(p,niveau);
      assert.equal(p.filter(x=>x.mat===16).length,actif===-1?0:1);
      if(actif!==-1)assert.ok(p.find(x=>x.mat===16).nom.endsWith(`entree-${actif}-ambre`));
    }
  });
  test(`LOD ${niveau} : cascade 60 ms, durée 150 ms et absence de dégénérescence`,()=>{
    const {creer}=charger();
    assert.equal(creer({niveau,tempsMs:0}).length,0);
    for(let i=0;i<5;i++) {
      const avant=creer({niveau,tempsMs:i*60});
      assert.equal(avant.filter(x=>x.mat===17).length,i);
      const p=creer({niveau,tempsMs:i*60+1});verifier(p,niveau);
      assert.equal(p.filter(x=>x.mat===17).length,i+1);
      for(const dt of [0.01,30,75,149,150]) {
        const q=creer({niveau,tempsMs:i*60+dt});verifier(q,niveau);
        const {min,max}=cotes(q.find(x=>x.nom.endsWith(`entree-${i}-chant`)));
        proche(max[1]-min[1],.02*(1-Math.pow(1-dt/150,3)));
      }
    }
    assert.equal(empreinte(creer({niveau,tempsMs:390})),empreinte(creer({niveau,tempsMs:2000})));
  });
}
test('déterminisme, valeurs hors domaine, saisons neutres, indépendance des tableaux',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) {
    const o=Object.freeze({niveau,tempsMs:187,actif:2,graine:42});
    const p=a.creer(o), h=empreinte(p);
    for(const saison of ['printemps','ete','automne','hiver'])
      assert.equal(empreinte(a.creer({...o,saison,vent:1,graine:'atelier'})),h);
    a.creer({niveau:1-niveau,tempsMs:99});assert.equal(empreinte(b.creer(o)),h);
    assert.equal(empreinte(a.creer(o)),h);
    p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(empreinte(a.creer(o)),h);
    for(const invalide of [NaN,Infinity,-Infinity,null,'60'])
      assert.equal(empreinte(a.creer({niveau,tempsMs:invalide,actif:invalide})),empreinte(a.creer({niveau})));
  }
});
