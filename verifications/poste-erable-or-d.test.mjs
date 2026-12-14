import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='erable-or-d';
const source=readFileSync(new URL('../src/poste/erable-or-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/erable-or-d.js'});
const graines=[0,1,542,20261214,-17,0xffffffff,'érable',''];
const saisons=['printemps','ete','automne','hiver'];
const budget=[14000,3000,500];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    setTimeout:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  const module=contexte.BITUME.poste[nom];
  return {module,creer:o=>{contexte.o=o;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(o)`,contexte,{timeout:3000});}finally{delete contexte.o;}}};
}
function verifier(pieces,niveau,saison){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  let triangles=0,min=Infinity,max=-Infinity,rayon=0,lisses=0,feuilles=0;
  const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-erable-or-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);triangles+=p.tri.length;if(p.mat===27)feuilles+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,`face dégénérée ${p.nom}`);
      for(let i=0;i<3;i++){
        const v=t[i],n=t[i+3];min=Math.min(min,v[1]);max=Math.max(max,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));
        assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,'normale unitaire');
        assert.ok(dot(f,n)/aire>1e-8,`normale extérieure ${p.nom}`);
      }
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
  }
  assert.ok(triangles<=budget[niveau],`${niveau}: ${triangles}`);
  assert.ok([...noms].some(n=>n.includes('-tronc-')),'tronc séparé');
  assert.ok(Math.abs(min)<1e-8,'sol y=0');assert.ok(max>=13.3&&max<=14.2,`hauteur ${max}`);
  assert.ok(rayon<=6.5,`rayon ${rayon}`);assert.ok(lisses>0);
  if(saison==='hiver')assert.ok(feuilles<300,'bourgeons seulement');else assert.ok(feuilles>100,'feuillage présent');
  return triangles;
}
test('enveloppe autonome, placement et taille du fichier',()=>{
  const {module,creer}=charger(),p=module.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon===6.5&&p.raccord===0);
  assert.equal(hash(creer()),hash(creer({saison:'automne'})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
});
for(const niveau of [0,1,2])test(`niveau ${niveau}: géométrie, quatre saisons et budgets`,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau,saison);
});
test('déterminisme, diversité des graines, LOD et saisons',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1,2]){
    const o=Object.freeze({graine:'érable',niveau,saison:'automne'}),h=hash(a.creer(o));
    a.creer({graine:11,niveau:0,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);
    const teintes=saisons.map(saison=>hash(a.creer({...o,saison}).filter(p=>p.mat===27).map(p=>p.couleur)));
    assert.equal(new Set(teintes).size,4);
  }
  const compte=niveau=>a.creer({niveau}).reduce((s,p)=>s+p.tri.length,0);
  assert.ok(compte(0)>compte(1)&&compte(1)>compte(2));
  for(const saison of ['printemps','ete'])assert.ok(a.creer({saison}).some(p=>p.nom.endsWith(saison==='ete'?'samares':'fleurs')));
});
test('vent déterministe, ancrage et repli des entrées invalides',()=>{
  const {creer}=charger();for(const niveau of [0,1,2]){
    const o={graine:542,niveau,saison:'automne'},calme=hash(creer(o)),vent=verifier(creer({...o,vent:{x:.8,z:-.5}}),niveau,'automne');
    assert.equal(vent,verifier(creer(o),niveau,'automne'));
    assert.notEqual(hash(creer({...o,vent:1})),calme);
    assert.equal(hash(creer({...o,vent:[NaN,Infinity]})),calme);
    assert.equal(hash(creer({...o,vent:[.7,-.6]})),hash(creer({...o,vent:{x:.7,z:-.6}})));
  }
  const defaut=hash(creer());for(const o of [null,false,[],{graine:NaN,niveau:NaN,saison:'inconnue'},{graine:Infinity,vent:NaN}])assert.equal(hash(creer(o)),defaut);
});
test('les créations ne partagent pas de tableaux mutables',()=>{
  const {creer}=charger(),a=creer({graine:1}),b=creer({graine:1}),h=hash(b);
  a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
  assert.equal(hash(b),h);assert.equal(hash(creer({graine:1})),h);
});
