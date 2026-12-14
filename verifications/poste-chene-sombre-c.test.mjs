import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='chene-sombre-c', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,450,20261214,-17,0xffffffff,'chêne',''], saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');}, math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true}, contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,fetch:interdit,document:undefined,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte);assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return contexte.BITUME.poste[nom];
}
function verifier(ps,niveau,saison){
  assert.ok(ps.length>0&&ps.length<=14);let total=0,min=Infinity,max=-Infinity,rad=0,feuilles=0,lisse=0;
  const noms=new Set();
  for(const p of ps){
    assert.match(p.nom,/^poste-chene-sombre-c-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);
    total+=p.tri.length;if(p.mat===27)feuilles+=p.tri.length;
    const edges=new Map(), pts=new Map();let volume=0;
    function id(v){const k=JSON.stringify(v);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);}
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,'triangle dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,'normale inversée');}
      if(na.some((x,i)=>Math.abs(x-nb[i])>1e-5))lisse++;
      for(const v of [a,b,c]){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rad=Math.max(rad,Math.hypot(v[0],v[2]));}
      const ids=[a,b,c].map(id);for(let i=0;i<3;i++){const a=ids[i],b=ids[(i+1)%3],k=Math.min(a,b)+','+Math.max(a,b),v=edges.get(k)||[0,0];v[0]++;v[1]+=a<b?1:-1;edges.set(k,v);}
      volume+=dot(a,cross(b,c))/6;
    }
    for(const [n,s] of edges.values()){assert.equal(n,2,'volume non fermé');assert.equal(s,0,'arête mal orientée');}
    assert.ok(volume>0,'volume orienté vers l’extérieur');
  }
  assert.ok(noms.has('poste-'+nom+'-tronc'));assert.ok(lisse>0);assert.ok(total<=[14000,3000,500][niveau]);assert.equal(min,0);assert.ok(max>=15.7&&max<=16.65,`hauteur ${max}`);assert.ok(rad<=9.2,`rayon ${rad}`);if(saison!=='hiver')assert.ok(feuilles>0);
  return {total,feuilles};
}
test('module autonome, placement et valeurs de repli',()=>{
  const m=charger();assert.equal(typeof m.creer,'function');assert.ok(m.placement.recul[0]>=0&&m.placement.recul[1]>=m.placement.recul[0]);assert.ok(m.placement.pas>0&&m.placement.rayon>0&&m.placement.souplesse>=0&&m.placement.souplesse<=1);assert.equal(m.placement.raccord,0);
  assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/Math\.random|\bDate\b|\b(?:fetch|require|document|window|importScripts)\b/);
  const h=empreinte(m.creer());for(const x of [null,{}, {graine:NaN},{graine:Infinity},{niveau:NaN},{saison:'inconnue'},{vent:NaN}])assert.equal(empreinte(m.creer(x)),h);
});
for(const niveau of [0,1,2])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const m=charger();for(const graine of graines)for(const saison of saisons)verifier(m.creer({graine,niveau,saison}),niveau,saison);
});
test('saisons : palette et chute des feuilles, charpente identique',()=>{
  const m=charger();for(let niveau=0;niveau<3;niveau++){
    const ps=saisons.map(saison=>m.creer({graine:450,niveau,saison}));const n=ps.map((p,i)=>verifier(p,niveau,saisons[i]));
    assert.ok(n[3].feuilles<n[2].feuilles*.25);assert.equal(new Set(ps.map(p=>empreinte(p.filter(x=>x.mat===26)))).size,1);assert.equal(new Set(ps.map(p=>empreinte(p.filter(x=>x.mat===27).map(x=>x.couleur)))).size,4);
  }
});
test('déterminisme, diversité des graines, indépendance des instances et effet du vent',()=>{
  const a=charger(),b=charger();for(let niveau=0;niveau<3;niveau++){
    const o=Object.freeze({graine:450,niveau}),p=a.creer(o),h=empreinte(p);a.creer({graine:'autre',niveau:2});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);assert.notEqual(empreinte(a.creer({...o,graine:451})),h);assert.notEqual(empreinte(a.creer({...o,vent:1})),h);p[0].tri[0][0][0]=42;assert.equal(empreinte(a.creer(o)),h);
  }
});
