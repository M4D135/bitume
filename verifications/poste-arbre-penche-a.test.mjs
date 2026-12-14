import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='arbre-penche-a';
const source=readFileSync(new URL('../src/poste/arbre-penche-a.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
const graines=[0,1,266,-17,0xffffffff,'route dorée',''];
const saisons=['automne','printemps','ete','hiver'];
function charger(){
  const interdit=()=>{throw Error('API interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  const a=ctx.BITUME.poste[nom];
  assert.equal(typeof a.creer,'function');
  return a;
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  assert.ok(pieces.some(p=>p.nom.includes('tronc')&&p.mat===26));
  assert.ok(pieces.some(p=>p.mat===27));
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let minRoute=Infinity,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t, n=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>0,p.nom+' : normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){
        for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
        if(v[2]>4.7)minRoute=Math.min(minRoute,v[1]);
      }
      for(const [u,v] of [[a,b],[b,c],[c,a]]){
        const x=JSON.stringify(u),y=JSON.stringify(v), cle=x<y?x+'|'+y:y+'|'+x;
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=x<y?1:-1;aretes.set(cle,e);
      }
      volume+=dot(a,cross(b,c))/6;
    }
    for(const e of aretes.values()){assert.equal(e[0],2,p.nom+' : bord ouvert');assert.equal(e[1],0,p.nom+' : orientation');}
    assert.ok(volume>0,p.nom+' : volume signé');
  }
  assert.ok(lisses>0);
  assert.ok(compter(pieces)<=[14000,3000,500][niveau]);
  assert.ok(Math.abs(min[1])<1e-8,'ancrage à y=0');
  assert.ok(max[1]>=11.65&&max[1]<=12.25,'hauteur '+max[1]);
  assert.ok(max[2]>6.2&&max[2]<8.5,'surplomb');
  assert.ok(minRoute>=4.75&&minRoute<=5.65,'gabarit route '+minRoute);
  assert.ok(max[0]-min[0]>5&&max[0]-min[0]<12,'largeur');
  return compter(pieces);
}
test('enveloppe autonome, placement et limite de taille',()=>{
  const a=charger(), p=a.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>=8&&p.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|Date)\b|\bMath\s*\.\s*random/);
});
for(const niveau of [0,1,2])test('normales, volumes, cotes et budget LOD '+niveau,()=>{
  const a=charger();
  for(const graine of graines)verifier(a.creer({graine,niveau}),niveau,'automne');
  for(const saison of saisons)verifier(a.creer({graine:266,niveau,saison,vent:.65}),niveau,saison);
});
test('saisons : bois stable, palette et densité caduques',()=>{
  const a=charger();
  for(const niveau of [0,1,2]){
    const ps=saisons.map(saison=>a.creer({graine:266,niveau,saison}));
    const bois=p=>p.filter(x=>x.mat===26), feuilles=p=>p.filter(x=>x.mat===27);
    assert.equal(new Set(ps.map(p=>hash(bois(p)))).size,1);
    assert.equal(new Set(ps.map(p=>hash(feuilles(p).map(x=>x.couleur)))).size,4);
    assert.ok(compter(feuilles(ps[3]))<compter(feuilles(ps[0]))*.3);
    assert.equal(hash(a.creer({niveau})),hash(a.creer({niveau,saison:'automne'})));
  }
});
test('déterminisme, vent, entrées hors domaine et indépendance',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1,2]){
    const o=Object.freeze({graine:'lisière',niveau,saison:'ete',vent:.5});
    const attendu=hash(a.creer(o));a.creer({graine:19,niveau:0});
    assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
    assert.notEqual(hash(a.creer({...o,graine:'autre'})),attendu);
    assert.notEqual(hash(a.creer({...o,vent:-.5})),attendu);
    const p=a.creer(o);p[0].couleur[0]=1;p[0].tri[0][0][0]=42;
    assert.equal(hash(a.creer(o)),attendu);
  }
  assert.equal(hash(a.creer()),hash(a.creer({graine:NaN,niveau:NaN,saison:'?',vent:Infinity})));
});
