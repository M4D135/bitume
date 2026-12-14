import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='retro-ovale-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,396,20261214,-17,0x7fffffff,0xffffffff,'retro','',...Array.from({length:40},(_,i)=>i+100)];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return c.BITUME.poste[nom];
}
function verifier(piece){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],aretes=new Map();
  let volume=0,lisses=0;
  const origine=piece.tri[0][0];
  for(const tri of piece.tri){
    assert.equal(tri.length,6);
    for(const [i,p] of tri.entries()){
      assert.equal(p.length,3);assert.ok(p.every(Number.isFinite));
      if(i<3)for(let j=0;j<3;j++){min[j]=Math.min(min[j],p[j]);max[j]=Math.max(max[j],p[j]);}
      else assert.ok(Math.abs(Math.hypot(...p)-1)<1e-8);
    }
    const [a,b,c,na,nb,nc]=tri,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
    assert.ok(aire>1e-12,piece.nom+' : triangle dégénéré');
    for(const n of [na,nb,nc])assert.ok(dot(face,n)/aire>1e-8,piece.nom+' : normale extérieure');
    if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
    volume+=dot(sub(a,origine),cross(sub(b,origine),sub(c,origine)))/6;
    for(let i=0;i<3;i++){
      const u=JSON.stringify(tri[i]),v=JSON.stringify(tri[(i+1)%3]),cle=u<v?u+'|'+v:v+'|'+u;
      const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(cle,e);
    }
  }
  for(const [n,sens] of aretes.values()){assert.equal(n,2,piece.nom+' : volume fermé');assert.equal(sens,0,piece.nom+' : orientation cohérente');}
  assert.ok(volume>0&&lisses>0,piece.nom+' : volume positif et lissé');
  return {min,max};
}
function mesurer(pieces,niveau){
  assert.ok(pieces.length>=5&&pieces.length<=14);
  const noms=new Set(),cotes={};let total=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([1.125,1.25,7.25,16].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    total+=p.tri.length;cotes[p.nom.slice(('poste-'+nom+'-').length)]=verifier(p);
  }
  assert.ok(total<=(niveau===1?500:3500));
  const co=cotes['coque-chromee'],mi=cotes.miroir,br=cotes['bras-laque'];
  assert.ok(Math.abs(co.max[2]-co.min[2]-.20)<.005);
  assert.ok(Math.abs(co.max[1]-co.min[1]-.13)<.005);
  assert.ok(co.max[0]-co.min[0]>.04&&co.max[0]-co.min[0]<.07);
  assert.ok(mi.min[0]>co.min[0]&&mi.max[0]<co.max[0],'miroir encastré');
  assert.ok(mi.max[2]-mi.min[2]>.17&&mi.max[1]-mi.min[1]>.11);
  assert.ok(br.max[2]-br.min[2]>.13&&br.max[2]-br.min[2]<.16);
  // Pôles centraux des deux extrémités de la tige (ordre du loft).
  const bras=pieces.find(p=>p.nom.endsWith('bras-laque')),n=niveau===1?8:16;
  const poles=bras.tri.slice(-2*n);const a=poles[0][0],b=poles[1][2];
  assert.ok(Math.abs(Math.hypot(...sub(b,a))-.16)<.003,'longueur de la tige');
  assert.ok(Object.values(cotes).every(c=>c.min[1]>=-1e-9&&c.max[1]<.23&&c.max[2]<.32));
  assert.equal(cotes.semelle.min[1],0);
  return total;
}
test('registre, placement et source autonome',()=>{
  const p=charger(),pl=p.placement;
  assert.equal(pl.recul.length,2);assert.ok(pl.recul.every(Number.isFinite));
  assert.ok(pl.pas>0&&pl.rayon>0&&pl.souplesse===0&&pl.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|Date|require)\b|\bMath\s*\.\s*random|\bimport\b|\bexport\b/);
});
for(const niveau of [0,1])test('géométrie, normales, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)assert.equal(mesurer(p.creer({graine,niveau}),niveau),niveau===1?496:3264);
});
test('déterminisme, diversité, saisons neutres et replis NaN',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    const signatures=new Set();
    for(const graine of graines.slice(0,9)){
      const options=Object.freeze({graine,niveau}),h=hash(p.creer(options));signatures.add(h);
      p.creer({graine:'intercalée',niveau:1-niveau});assert.equal(hash(p.creer(options)),h);assert.equal(hash(q.creer(options)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({graine,niveau,saison,vent:Infinity})),h);
    }
    assert.equal(signatures.size,9);
    for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(p.creer({graine,niveau})),hash(p.creer({niveau})));
  }
  for(const opt of [undefined,null,{},false,{niveau:NaN},{niveau:'1'}])assert.equal(hash(p.creer(opt)),hash(p.creer()));
  const a=p.creer(),b=p.creer(),h=hash(b);a[0].couleur[0]=0;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
});
