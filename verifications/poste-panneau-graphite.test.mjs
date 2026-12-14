import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/panneau-graphite.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/panneau-graphite.js' });
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche = (a,b) => assert.ok(Math.abs(a-b)<1e-9, `${a} != ${b}`);
const total = ps => ps.reduce((s,p)=>s+p.tri.length,0);
const saisons = ['printemps','ete','automne','hiver'];
const graines = [0,1,46,-17,0xffffffff,'graphite','',NaN,Infinity,null];

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : '+nom); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin = Object.freeze({intact:true});
  const c = vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),performance:Object.freeze({now:interdit('performance.now')}),
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),
    Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout'),
    setInterval:interdit('setInterval')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['panneau-graphite','temoin']);
  return {poste:c.BITUME.poste['panneau-graphite'],creer(options){
    c.optionsDeTest=options;
    try {return vm.runInContext("BITUME.poste['panneau-graphite'].creer(optionsDeTest)",c,{timeout:2000});}
    finally {delete c.optionsDeTest;}
  }};
}
function bornes(pieces) {
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces) for(const t of p.tri) for(const v of t.slice(0,3)) for(let k=0;k<3;k++) {
    min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);
  }
  return {min,max};
}
function verifier(ps,niveau) {
  assert.equal(ps.length,3); assert.ok(ps.length<=14);
  assert.equal(total(ps),niveau===1?136:1088);
  assert.ok(total(ps)<=(niveau===1?150:1200));
  const noms = new Set(), matieres = new Set(); let lisses=0;
  for(const p of ps) {
    assert.match(p.nom,/^poste-panneau-graphite-.+$/); assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe,'panneau-graphite'); assert.ok([17,16,1.25].includes(p.mat)); matieres.add(p.mat);
    assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    const aretes=new Map(); let volume=0;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const v of t) {assert.equal(v.length,3); assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t, f=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...f);
      assert.ok(aire>1e-12,`triangle dégénéré ${p.nom}`);
      for(const n of [na,nb,nc]) {assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,`normale inversée ${p.nom}`);}
      if(Math.hypot(...sub(na,nb))>1e-5||Math.hypot(...sub(na,nc))>1e-5) lisses++;
      for(let i=0;i<3;i++) {
        const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]);
        const cle=a<b?a+'|'+b:b+'|'+a, sens=a<b?1:-1;
        const r=aretes.get(cle)||[0,0];r[0]++;r[1]+=sens;aretes.set(cle,r);
      }
      volume+=dot(a,cross(b,c))/6;
    }
    for(const [cle,[n,sens]] of aretes) {assert.equal(n,2,`${p.nom}: arête ouverte ${cle}`);assert.equal(sens,0);}
    assert.ok(volume>0,`${p.nom}: volume orienté`);
  }
  assert.equal(matieres.size,3);assert.ok(lisses>0);
  const {min,max}=bornes(ps);
  for(let k=0;k<3;k++){proche(min[k],[-.002,0,-.1][k]);proche(max[k],[.002,.12,.1][k]);}
  const graphite=ps.find(p=>p.mat===17), ambre=ps.find(p=>p.mat===16),poli=ps.find(p=>p.mat===1.25);
  assert.ok(graphite.opacity>0&&graphite.opacity<1);
  assert.ok(graphite.couleur[0]>graphite.couleur[1]&&graphite.couleur[1]>graphite.couleur[2]);
  assert.ok(ambre.couleur[0]>ambre.couleur[1]&&ambre.couleur[1]>ambre.couleur[2]);
  const g=bornes([graphite]),a=bornes([ambre]),p=bornes([poli]);
  proche(a.max[2]-g.max[2],.001);proche(a.max[1]-g.max[1],.001);
  proche(g.max[2]-g.min[2],.1963);proche(a.max[2],.09915);
  proche(g.min[0],-.002);proche(g.max[0],.002);proche(a.max[0],.002);proche(p.max[0],.002);
  // Les deux arêtes du liseré sont à fleur sur les quatre côtés.
  const avant=ambre.tri.filter(t=>t.slice(0,3).every(v=>v[0]===.002));
  assert.ok(avant.length>0);
  for(const t of avant) for(const n of t.slice(3)) proche(n[0],1);
}

test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>=.2&&p.rayon>=Math.hypot(.1,.002));assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
  verifier(creer(),0);
});
for(const niveau of [0,1]) test('maillage fermé, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();
  for(const graine of graines) for(const saison of saisons) verifier(creer({graine,niveau,saison,vent:1}),niveau);
});
test('saisons et graines sans incidence sur le panneau industriel ; déterminisme inter-VM',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) {
    const ref=empreinte(a.creer({niveau}));
    for(const graine of graines) for(const saison of saisons) {
      const o=Object.freeze({graine,niveau,saison,vent:NaN});
      assert.equal(empreinte(a.creer(o)),ref);a.creer({niveau:1-niveau});assert.equal(empreinte(b.creer(o)),ref);
    }
  }
});
test('défauts, entrées hors domaine et indépendance des tableaux',()=>{
  const {creer}=charger();const ref=empreinte(creer());
  for(const o of [undefined,null,{},false,0,'1',{niveau:'1'},{niveau:NaN},{niveau:Infinity},{niveau:2}]) assert.equal(empreinte(creer(o)),ref);
  for(const niveau of [0,1]) {
    const a=creer({niveau}),b=creer({niveau}),attendu=empreinte(b);
    a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].opacity=0;
    assert.equal(empreinte(b),attendu);assert.equal(empreinte(creer({niveau})),attendu);
  }
});
