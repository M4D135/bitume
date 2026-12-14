import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='bouleau-or-b';
const source=readFileSync(new URL('../src/poste/bouleau-or-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/bouleau-or-b.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,361,20261214,-17,0xffffffff,'bouleau',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true},c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  const poste=c.BITUME.poste[nom];assert.equal(typeof poste.creer,'function');
  return poste;
}
function verifier(pieces,niveau,placement,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set();let total=0,min=Infinity,max=-Infinity,radius=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');assert.ok(dot(v,n)>0,'normale côté extérieur');}
      if(ns[0].some((x,i)=>Math.abs(x-ns[1][i])>1e-6))lisses++;
      for(const v of [a,b,c]){min=Math.min(min,v[1]);max=Math.max(max,v[1]);radius=Math.max(radius,Math.hypot(v[0],v[2]));}
    }
  }
  assert.ok(total<=[14000,3000,500][niveau]);assert.equal(min,0);assert.ok(max>=12.99&&max<=13.16,'hauteur nominale 13 m');assert.ok(radius<=placement.rayon,'rayon déclaré');assert.ok(lisses>0);
  assert.ok(pieces.some(p=>p.nom.endsWith('tronc-blanc')));
  assert.equal(pieces.some(p=>p.mat===27),saison!=='hiver');
  if(niveau<2)assert.ok(pieces.some(p=>p.nom.endsWith('lenticelles')));
  return total;
}
test('registre autonome, taille et placement',()=>{
  const p=charger(),q=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:document|window|Date|fetch|require|Image)\b/);
  assert.ok(q.recul.length===2&&q.recul[0]>=0&&q.recul[1]>=q.recul[0]);assert.ok(q.pas>0&&q.rayon>0&&q.souplesse>=0&&q.souplesse<=1);assert.equal(q.raccord,0);
});
for(const niveau of [0,1,2])test('géométrie, normales, cotes et budgets LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison,vent:.8}),niveau,p.placement,saison);
});
test('saisons : feuilles, chatons, charpente stable et hiver nu',()=>{
  const p=charger();for(const niveau of [0,1,2]){
    const result=saisons.map(saison=>p.creer({graine:361,niveau,saison}));
    assert.equal(new Set(result.map(hash)).size,4);
    const bois=x=>x.filter(p=>p.mat===26);assert.equal(new Set(result.map(x=>hash(bois(x)))).size,1);
    assert.equal(result[3].filter(p=>p.mat===27).length,0);
    if(niveau===0){assert.ok(result[0].some(p=>p.nom.endsWith('chatons')));assert.ok(result[1].some(p=>p.nom.endsWith('chatons')));assert.ok(!result[2].some(p=>p.nom.endsWith('chatons')));}
  }
});
test('déterminisme, diversité des graines, vent et options invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){
    const o=Object.freeze({graine:361,niveau,saison:'automne',vent:.4}),h=hash(a.creer(o));a.creer({graine:46,niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);
    assert.notEqual(hash(a.creer({...o,vent:-.4})),h);
    const original=a.creer(o),autre=a.creer(o);original[0].tri[0][0][0]=42;original[0].couleur[0]=42;assert.equal(hash(autre),h);assert.equal(hash(a.creer(o)),h);
  }
  const defaut=hash(a.creer());for(const o of [undefined,null,{},false,{graine:NaN,niveau:NaN,saison:'?',vent:Infinity}])assert.equal(hash(a.creer(o)),defaut);
});
