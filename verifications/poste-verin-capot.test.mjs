import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/verin-capot.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/verin-capot.js' });
const graines = [0, 1, 46, -17, 0xffffffff, 'capot', '', NaN, Infinity, null];
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i) => v-b[i]);
const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche = (a,b) => assert.ok(Math.abs(a-b)<1e-8, `${a} ≠ ${b}`);
const compter = p => p.reduce((n,x) => n+x.tri.length,0);
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin = Object.freeze({intact:true});
  const contexte = vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},
  {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['temoin','verin-capot']);
  return {placement:contexte.BITUME.poste['verin-capot'].placement,creer(options){
    contexte.options = options;
    try { return vm.runInContext("BITUME.poste['verin-capot'].creer(options)",contexte,{timeout:1000}); }
    finally { delete contexte.options; }
  }};
}
function volumes(piece) {
  const sommets = new Map(), aretes = new Map(), parents = piece.tri.map((_,i)=>i);
  const racine = i => {while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id = p => {const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((tri,i)=>{
    const s=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=s[j], b=s[(j+1)%3], k=`${Math.min(a,b)},${Math.max(a,b)}`;
      if(!aretes.has(k))aretes.set(k,[]);
      const voisins=aretes.get(k);
      if(voisins.length)parents[racine(i)]=racine(voisins[0].i);
      voisins.push({i,sens:a<b?1:-1});
    }
  });
  for(const voisins of aretes.values()){
    assert.equal(voisins.length,2,'volume fermé');assert.equal(voisins[0].sens+voisins[1].sens,0,'arête orientée');
  }
  const comp=new Map();
  piece.tri.forEach((tri,i)=>{
    const r=racine(i);if(!comp.has(r))comp.set(r,{origine:tri[0],v:0});
    const c=comp.get(r), [a,b,d]=tri.slice(0,3).map(p=>sub(p,c.origine));
    c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comp.values())assert.ok(c.v>0,'volume orienté vers extérieur');
  return comp.size;
}
function verifier(pieces,niveau) {
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  assert.equal(compter(pieces),niveau===1?48:396);
  assert.ok(compter(pieces)<=(niveau===1?50:400));
  const noms=new Set(), min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-verin-capot-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'verin-capot');assert.ok([7,7.25,7.375,1.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    let lisses=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));
        if(j>=3)proche(Math.hypot(...t[j]),1);
        else for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])), aire=Math.hypot(...f);
      assert.ok(aire>1e-12);for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-6))lisses++;
    }
    assert.ok(lisses>0);
    assert.equal(volumes(p),/rotules|billes/.test(p.nom)?2:1);
  }
  proche(min[0],-.125);proche(max[0],.125);proche(min[1],0);proche(max[1],.020);
  proche(max[2],.012);assert.ok(min[2]>=-.010-1e-8);
  const corps=pieces.find(p=>p.nom.endsWith('-corps')), tige=pieces.find(p=>p.nom.endsWith('-tige-chromee'));
  assert.equal(corps.mat,7);assert.equal(tige.mat,1.25);
  const rayon=p=>Math.max(...p.tri.flatMap(t=>t.slice(0,3).map(v=>Math.hypot(v[1]-.010,v[2]))));
  proche(rayon(corps),.010);proche(rayon(tige),.005);
  const rotules=pieces.find(p=>p.nom.endsWith('-douilles-rotules'));
  assert.ok(rotules.tri.every(t=>t.slice(0,3).every(v=>Math.abs(v[0])>=.108-1e-8)));
  if(niveau===0)assert.ok(pieces.some(p=>p.nom.endsWith('-billes-et-pions'))&&pieces.some(p=>p.nom.endsWith('-joint-racleur')));
}
test('vérin : registre, placement et source autonome',()=>{
  const {placement,creer}=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(Array.from(placement.recul),[0,0]);assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);
  assert.ok(placement.rayon>=.125&&placement.pas>=2*placement.rayon);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|require|Image|importScripts)\b/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('vérin : géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('vérin : déterminisme, saisons et vent sans effet mécanique',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const options=Object.freeze({niveau,graine});const attendu=empreinte(a.creer(options));
    a.creer({niveau:1-niveau,graine:'autre'});
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...options,saison,vent:.9})),attendu);
    assert.equal(empreinte(b.creer(options)),attendu);
  }
  assert.notEqual(empreinte(a.creer({graine:1})),empreinte(a.creer({graine:2})));
});
test('vérin : options invalides et tableaux indépendants',()=>{
  const {creer}=charger(), defaut=empreinte(creer());
  for(const o of [null,false,NaN,'1',{}, {niveau:NaN,graine:Infinity},{niveau:'1',graine:null}])assert.equal(empreinte(creer(o)),defaut);
  for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),h=empreinte(b);
    a[0].couleur[0]=2;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(empreinte(b),h);assert.equal(empreinte(creer({niveau})),h);
  }
});
