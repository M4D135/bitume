import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='fougere-arbre';
const source=readFileSync(new URL('../src/poste/fougere-arbre.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/fougere-arbre.js'});
const graines=[0,1,54,20261214,-17,0x7fffffff,0xffffffff,'Dicksonia','fougère',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,
    Image:interdit,document:undefined,require:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,poste:c.BITUME.poste[nom],creer(o){c.o=o;try{return vm.runInContext("BITUME.poste['fougere-arbre'].creer(o)",c,{timeout:2000});}finally{delete c.o;}}};
}
// Vérifie la fermeture de chaque composante et son volume signé, indépendamment
// des normales éventuellement séparées sur un pli.
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((t,i)=>{
    const a=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const x=a[j],y=a[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y),sens=x<y?1:-1;
      if(!aretes.has(k))aretes.set(k,[]);
      const e=aretes.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
    }
  });
  for(const e of aretes.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : sens opposés');}
  const composants=new Map();
  piece.tri.forEach((t,i)=>{
    const k=root(i);if(!composants.has(k))composants.set(k,{o:t[0],v:0});
    const c=composants.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of composants.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  assert.equal(compter(pieces),niveau===0?4992:592);
  assert.ok(compter(pieces)<=(niveau===0?5000:600));
  const noms=new Set();let minY=Infinity,maxY=-Infinity,rayon=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-fougere-arbre-/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' : aire');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(Math.abs(minY)<1e-8,'ancrage y=0');
  assert.ok(maxY>=3.65&&maxY<=4.2,'hauteur voisine de 4 m : '+maxY);
  assert.ok(rayon>=1.6&&rayon<=2.25,'couronne de frondes de 2 m : '+rayon);
  assert.ok(noms.has('poste-fougere-arbre-tronc')&&noms.has('poste-fougere-arbre-crosses'));
  assert.ok(lisses>0);
}
test('registre autonome, placement et limite de taille',()=>{
  const {c,poste,creer}=charger();assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(source.length<14000&&Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]&&p.pas>2*p.rayon);
  assert.ok(p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget N'+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const vent of [-1,0,1])verifier(creer({graine,niveau,vent}),niveau);
});
test('saisons persistantes, jeunes crosses printanières et vent',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const p=saisons.map(saison=>creer({graine:54,niveau,saison}));
    assert.equal(new Set(p.map(x=>hash(x.map(y=>y.couleur)))).size,4);
    for(const x of p)verifier(x,niveau);
    assert.equal(new Set(p.map(x=>hash(x.map(y=>y.tri)))).size,1,'géométrie persistante');
    assert.equal(hash(p[2]),hash(creer({graine:54,niveau})));
    assert.notEqual(hash(creer({graine:54,niveau,vent:1})),hash(creer({graine:54,niveau,vent:-1})));
  }
});
test('déterminisme, graines variées et isolation des tableaux',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau,saison:'ete',vent:.4});const p=a.creer(o),h=hash(p);
      a.creer({graine:72,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      hashes.add(hash(p.map(x=>x.tri)));p[0].couleur[0]=99;p[0].tri[0][0][0]=99;assert.equal(hash(a.creer(o)),h);
    }
    assert.equal(hashes.size,graines.length);
  }
});
test('replis hors domaine',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const o of [undefined,null,false,0,'fougère',{}, {graine:NaN},{graine:Infinity},{saison:'inconnue'},{saison:'__proto__'},{vent:NaN},{vent:Infinity},{niveau:'1'}])assert.equal(hash(creer(o)),h);
});
