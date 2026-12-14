import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='jeune-arbre-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,360,20261214,-17,0x7fffffff,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
const budgets=[14000,3000,500];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau,placement,saison){
  assert.ok(pieces.length>1&&pieces.length<=14);
  const noms=new Set();let nb=0,haut=-Infinity,bas=Infinity,rayon=0,lisses=0;
  let racines=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-jeune-arbre-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite),'vecteur fini');
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,'normale unitaire');assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');}
      if(na.some((x,i)=>Math.abs(x-nb[i])>1e-5))lisses++;
      for(const v of [a,b,c]){haut=Math.max(haut,v[1]);bas=Math.min(bas,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
      if(p.nom.endsWith('-tronc')&&a[1]===0&&b[1]===0&&c[1]===0)racines++;
      volume+=dot(a,cross(b,c))/6;
      const vs=[a,b,c].map(x=>JSON.stringify(x));
      for(let i=0;i<3;i++){const u=vs[i],v=vs[(i+1)%3],k=u<v?u+'|'+v:v+'|'+u;const e=aretes.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(k,e);}
    }
    for(const [nb,sens] of aretes.values()){assert.equal(nb,2,'volume fermé');assert.equal(sens,0,'orientation cohérente');}
    assert.ok(volume>0,'volume orienté vers extérieur');
  }
  assert.ok(nb<=budgets[niveau],`budget ${niveau}: ${nb}`);
  assert.equal(racines,[27,18,9][niveau],'trois tiges ancrées');
  assert.ok(bas>=-1e-9&&Math.abs(bas)<1e-9,'sol');
  assert.ok(haut>=3.9&&haut<=4.08,`hauteur ${haut}`);
  assert.ok(rayon<=placement.rayon,`rayon ${rayon}`);
  assert.ok(lisses>0,'normales lissées');
  assert.ok(noms.has('poste-'+nom+'-tronc'),'tronc séparé');
  assert.ok([...noms].some(n=>n.includes(saison==='hiver'?'bourgeons':'feuilles')));
  return nb;
}
test('module autonome, taille et placement',()=>{
  const m=charger(),p=m.placement;
  assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random\b/);
  assert.ok(p.recul.length===2&&p.recul[0]>=0&&p.recul[0]<p.recul[1]);
  assert.ok(p.pas>0&&p.rayon>0&&p.raccord===0&&p.souplesse>=0&&p.souplesse<=1);
});
for(const niveau of [0,1,2])test('géométrie, cotes et budgets LOD '+niveau,()=>{
  const m=charger();
  for(const graine of graines)verifier(m.creer({graine,niveau}),niveau,m.placement,'automne');
  for(const saison of saisons)for(const vent of [-1,1])verifier(m.creer({graine:360,niveau,saison,vent}),niveau,m.placement,saison);
});
test('saisons, LOD et diversité',()=>{
  const m=charger(),graine=360;const compte=p=>p.reduce((s,q)=>s+q.tri.length,0);
  const couleurs=saisons.map(saison=>hash(m.creer({graine,saison}).filter(p=>p.mat===27).map(p=>p.couleur)));
  assert.equal(new Set(couleurs).size,4);
  const h=m.creer({graine,saison:'hiver'}),a=m.creer({graine,saison:'automne'});
  assert.ok(compte(h)<compte(a)*.35);
  assert.ok(m.creer({graine,saison:'printemps'}).some(p=>p.nom.endsWith('chatons')));
  assert.ok(a.some(p=>p.nom.endsWith('fruits')));
  const lod=budgets.map((_,niveau)=>compte(m.creer({graine,niveau})));assert.ok(lod[0]>lod[1]&&lod[1]>lod[2]);
  assert.notEqual(hash(a),hash(m.creer({graine:361})));
});
test('déterminisme, valeurs hors domaine, indépendance des tableaux',()=>{
  const a=charger(),b=charger(),def=hash(a.creer());
  for(const opt of [undefined,null,{}, {graine:NaN,niveau:3,saison:'inconnue',vent:Infinity}])assert.equal(hash(a.creer(opt)),def);
  for(const niveau of [0,1,2]){
    const o=Object.freeze({graine:'lisière',niveau,saison:'ete',vent:.5}),x=a.creer(o),h=hash(x);
    a.creer({graine:0,niveau:2,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
});
