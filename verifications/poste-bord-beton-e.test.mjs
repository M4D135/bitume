import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='bord-beton-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'bordure','',...Array.from({length:25},(_,i)=>i*137+8)];
function charger(){
  const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return contexte.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=5);const noms=new Set();let nb=0,lisse=false;
  for(const p of pieces){
    assert.match(p.nom,/^poste-bord-beton-e-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,18.125,23,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    const aretes=new Map(),orig=p.tri[0][0];let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(n,face)/aire>1e-8,p.nom+' : normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisse=true;
      for(const v of [a,b,c]){assert.ok(Math.abs(v[0])<2.04&&v[1]>=0&&v[1]<.24&&v[2]>=-.126&&v[2]<.34,p.nom+' : hors cotes');}
      volume+=dot(sub(a,orig),cross(sub(b,orig),sub(c,orig)))/6;
      const ids=[a,b,c].map(v=>JSON.stringify(v));for(let i=0;i<3;i++){const a=ids[i],b=ids[(i+1)%3],cle=a<b?a+'|'+b:b+'|'+a,old=aretes.get(cle)||[0,0];old[0]++;old[1]+=a<b?1:-1;aretes.set(cle,old);}
    }
    assert.ok(volume>0,p.nom+' : volume extérieur');for(const [n,s] of aretes.values()){assert.equal(n,2,p.nom+' : volume fermé');assert.equal(s,0,p.nom+' : sens des arêtes');}
  }
  assert.ok(lisse);assert.equal(nb,niveau===1?148:1090);assert.ok(nb<=(niveau===1?150:1100));
  const beton=pieces.find(p=>p.nom.endsWith('-peinture')),pts=[...new Map(beton.tri.flatMap(t=>t.slice(0,3)).map(v=>[JSON.stringify(v),v])).values()];
  const sol=pts.filter(v=>v[1]===0),n=niveau===1?5:20;
  assert.equal(sol.length,2*(n+1));
  // Deux arcs concentriques : largeur radiale constante de 25 cm.
  const z0=12*Math.cos(2/12);for(const v of sol){const rayon=Math.hypot(v[0],v[2]+z0);assert.ok(Math.min(Math.abs(rayon-11.875),Math.abs(rayon-12.125))<1e-8);}
  const angles=sol.map(v=>Math.atan2(v[0],v[2]+z0));assert.ok(Math.abs(12*(Math.max(...angles)-Math.min(...angles))-4)<1e-8);
  assert.equal(Math.max(...pts.map(v=>v[1])),.064);
}
test('module autonome, placement et limite de taille',()=>{
  const p=charger(),a=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(a.recul.length===2&&a.recul[0]>=0&&a.recul[0]<=a.recul[1]&&a.pas>0&&a.rayon>=2&&a.souplesse>=0&&a.souplesse<=1&&a.raccord===0);
  assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|XMLHttpRequest|WebSocket|require)\b/);
  assert.equal(hash(p.creer()),hash(p.creer({})));assert.equal(hash(p.creer({graine:NaN})),hash(p.creer()));
});
for(const niveau of [0,1])test('normales, volumes, cotes et demi-budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('saisons, vent et déterminisme entre VM',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const options=Object.freeze({graine:'0659',niveau,saison:'automne',vent:.3});const attendu=hash(a.creer(options));
    const saisons=['printemps','ete','automne','hiver'].map(saison=>a.creer({...options,saison}));
    saisons.forEach(p=>verifier(p,niveau));assert.equal(new Set(saisons.map(hash)).size,4);
    assert.equal(hash(a.creer({...options,saison:undefined})),attendu);assert.notEqual(hash(a.creer({...options,vent:-.5})),attendu);
    assert.notEqual(hash(a.creer({...options,graine:'autre'})),attendu);assert.equal(hash(a.creer(options)),attendu);assert.equal(hash(b.creer(options)),attendu);
    const mod=a.creer(options);mod[0].couleur[0]=123;mod[0].tri[0][0][0]=123;assert.equal(hash(a.creer(options)),attendu);
  }
});
