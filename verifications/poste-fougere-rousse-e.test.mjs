import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='fougere-rousse-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'lisière','',NaN];
const saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};
  const c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,document:undefined,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau,saison,placement){
  const names=new Set();let nb=0,maxY=-Infinity,minY=Infinity,rayon=0,lisses=0;
  assert.ok(pieces.length>=4&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-fougere-rousse-e-/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([18.125,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12);
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7);assert.ok(dot(v,n)>aire*1e-7);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
    }
    if(p.mat===27){ // Lames bifaces, même contour et orientation inverse.
      assert.equal(p.tri.length%2,0);
      for(let i=0;i<p.tri.length;i+=2){const a=p.tri[i],b=p.tri[i+1];
        for(const [j,k] of [[0,0],[1,2],[2,1]])assert.ok(a[j].every((v,h)=>v===b[k][h]));
        for(const [j,k] of [[3,3],[4,5],[5,4]])assert.ok(a[j].every((v,h)=>Math.abs(v+b[k][h])<1e-12));
      }
    }
  }
  assert.equal(nb,niveau===1?162:1200);assert.ok(nb<=(niveau===1?175:1200));
  const tiges=pieces.find(p=>p.nom.endsWith('-rachis'));assert.equal(tiges.tri.length,niveau===1?9*4:10*22);
  assert.ok(Math.abs(minY)<1e-8);assert.ok(rayon<=placement.rayon);
  assert.ok(maxY>=(saison==='hiver'?.55:.70)&&maxY<=.87,`hauteur ${maxY}`);
  if(niveau===0)assert.ok(lisses>0);
}
test('enveloppe autonome, placement et limite de taille',()=>{
  const p=charger(),q=p.placement;assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(q.recul.length,2);assert.ok(q.recul[0]>=0&&q.recul[1]>=q.recul[0]);assert.ok(q.pas>0&&q.rayon>0&&q.souplesse>=0&&q.souplesse<=1);assert.equal(q.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Math\s*\.\s*random|Date|document|window|fetch|require|import|export)\b/);
});
for(const niveau of [0,1])test('normales, cotes, saison, budget et graines LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(p.creer({graine,niveau,saison,vent}),niveau,saison,p.placement);
});
test('déterminisme, saisons, défauts et absence de mutation',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'lisière',niveau,saison:'automne',vent:.3});const attendu=hash(a.creer(o));
    a.creer({graine:999,niveau:1-niveau,saison:'hiver'});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
    assert.equal(new Set(saisons.map(saison=>hash(a.creer({...o,saison}).map(p=>p.couleur)))).size,4);
    assert.notEqual(hash(a.creer({...o,graine:'autre'})),attendu);assert.notEqual(hash(a.creer({...o,vent:-.3})),attendu);
    const autumn=a.creer(o);const couleurs=Object.fromEntries(autumn.map(p=>[p.nom,p.couleur]));
    assert.ok(couleurs['poste-'+nom+'-coeur'][1]>couleurs['poste-'+nom+'-coeur'][0]);
    assert.ok(couleurs['poste-'+nom+'-pointe'][0]>couleurs['poste-'+nom+'-pointe'][1]);
    autumn[0].couleur[0]=999;autumn[0].tri[0][0][0]=999;assert.equal(hash(a.creer(o)),attendu);
  }
  assert.equal(hash(a.creer()),hash(a.creer({saison:'automne'})));assert.equal(hash(a.creer()),hash(a.creer({saison:'inconnue',graine:NaN,vent:Infinity,niveau:'1'})));
});
