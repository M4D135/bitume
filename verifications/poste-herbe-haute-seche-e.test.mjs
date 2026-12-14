import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='herbe-haute-seche-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,649,-17,0xffffffff,20261214,'paille',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
function verifier(pieces,niveau,rayon){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set();let nb=0,lisse=0,min=Infinity,max=-Infinity;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([18.125,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    const edges=new Map();let volume=0;
    for(const t of p.tri){
      nb++;assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,'triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/aire>1e-8,'normale externe');}
      if(ns[0].some((x,i)=>Math.abs(x-ns[1][i])>1e-5))lisse++;
      for(const v of [a,b,c]){min=Math.min(min,v[1]);max=Math.max(max,v[1]);assert.ok(Math.hypot(v[0],v[2])<=rayon+1e-8,'encombrement');}
      for(let k=0;k<3;k++){
        const x=JSON.stringify(t[k]),y=JSON.stringify(t[(k+1)%3]),key=x<y?x+'|'+y:y+'|'+x;
        const e=edges.get(key)||[0,0];e[0]++;e[1]+=x<y?1:-1;edges.set(key,e);
      }
      volume+=dot(a,cross(b,c))/6;
    }
    for(const [count,sens] of edges.values()){assert.equal(count,2,'volume fermé');assert.equal(sens,0,'arête orientée');}
    assert.ok(volume>0,'volume orienté vers extérieur');
  }
  assert.equal(nb,niveau===0?1184:142);
  assert.ok(nb<=(niveau===0?1200:150));assert.ok(lisse>0);
  assert.ok(Math.abs(min)<1e-8,'sol y=0');assert.ok(max>=.899&&max<=.901,'hauteur nominale 0,9 m');
}
test('module autonome, taille et placement',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(p.placement.recul[0]>=0&&p.placement.recul[1]>=p.placement.recul[0]);
  assert.ok(p.placement.pas>0&&p.placement.rayon>0&&p.placement.souplesse>=0&&p.placement.souplesse<=1);assert.equal(p.placement.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes, saison, vent et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(p.creer({graine,niveau,saison,vent}),niveau,p.placement.rayon);
});
test('déterminisme, diversité, indépendance et replis',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    const opts=Object.freeze({graine:'paille',niveau,saison:'automne',vent:.4});
    const a=p.creer(opts),h=hash(a);p.creer({graine:99,niveau:1-niveau});assert.equal(hash(p.creer(opts)),h);assert.equal(hash(q.creer(opts)),h);
    a[0].couleur[0]=99;a[0].tri[0][0][0]=99;assert.equal(hash(p.creer(opts)),h);
    assert.equal(new Set(graines.map(graine=>hash(p.creer({graine,niveau}).map(x=>x.tri)))).size,graines.length);
    assert.equal(new Set(saisons.map(saison=>hash(p.creer({niveau,saison}).map(x=>x.couleur)))).size,4);
    assert.notEqual(hash(p.creer({niveau,vent:-1})),hash(p.creer({niveau,vent:1})));
    assert.equal(hash(p.creer({niveau,saison:'inconnue',vent:NaN,graine:Infinity})),hash(p.creer({niveau})));
  }
  assert.equal(hash(p.creer()),hash(p.creer({})));assert.equal(hash(p.creer(null)),hash(p.creer()));
});
