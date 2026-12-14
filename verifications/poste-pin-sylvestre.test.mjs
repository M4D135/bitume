import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/pin-sylvestre.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pin-sylvestre.js'});
const nom='pin-sylvestre', limites=[14000,3000,500];
const graines=[0,1,78,20261214,-17,0x7fffffff,0xffffffff,'sylvestre','écorce',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function verifier(pieces,L,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(), aretes=new Map();let total=0,min=Infinity,max=-Infinity,rad=0,lisses=0,volume=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-pin-sylvestre-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,`face dégénérée ${p.nom}`);
      for(const v of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)>aire*1e-8,`normale inversée ${p.nom}`);}
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
      for(const v of [a,b,c]){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rad=Math.max(rad,Math.hypot(v[0],v[2]));}
      // La transition brun/roux traverse des anneaux du même tronc :
      // la fermeture se contrôle toutes matières confondues.
      for(const [u,v] of [[a,b],[b,c],[c,a]]){const x=JSON.stringify(u),y=JSON.stringify(v),key=x<y?x+'|'+y:y+'|'+x;
        const val=aretes.get(key)||[0,0];val[0]++;val[1]+=x<y?1:-1;aretes.set(key,val);}
      volume+=dot(a,cross(b,c))/6;
    }
  }
  for(const [nb,sens] of aretes.values()){assert.equal(nb,2,'arête fermée');assert.equal(sens,0,'arête orientée');}
  assert.ok(volume>0&&lisses>0);assert.ok(total<=limites[L],`budget ${total}/${limites[L]}`);
  assert.ok(Math.abs(min)<1e-8&&Math.abs(max-18)<1e-8,`cotes ${min} / ${max}`);
  assert.ok(rad<=placement.rayon,`rayon ${rad}`);
  assert.ok(pieces.some(p=>p.nom.includes('tronc-brun'))&&pieces.some(p=>p.nom.includes('tronc-roux')));
  assert.ok(pieces.some(p=>p.nom.includes('branches-mortes'))&&pieces.some(p=>p.mat===27));
  return total;
}
test('enveloppe, taille, placement et valeurs de repli',()=>{
  const p=charger(),a=p.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.ok(a.recul[0]>=0&&a.recul[0]<a.recul[1]);
  assert.ok(a.pas>0&&a.rayon>0&&a.souplesse>=0&&a.souplesse<=1);assert.equal(a.raccord,0);
  const attendu=hash(p.creer());for(const o of [null,{},false,{graine:NaN},{niveau:3},{saison:'inconnue'},{vent:Infinity}])assert.equal(hash(p.creer(o)),attendu);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const L of [0,1,2])test(`niveau ${L} : budgets, cotes, normales, volumes, graines et saisons`,()=>{
  const p=charger(),sig=new Set();for(const [i,graine] of graines.entries()){
    const o={graine,niveau:L,saison:saisons[i%4],vent:i%2?1:-1};
    const v=p.creer(o);verifier(v,L,p.placement);sig.add(hash(v.map(x=>x.tri)));
  }assert.equal(sig.size,graines.length);
});
test('pin persistant : quatre palettes et cônes, géométrie stable par saison',()=>{
  const p=charger();for(const niveau of [0,1,2]){
    const v=saisons.map(saison=>p.creer({graine:78,niveau,saison}));
    assert.equal(new Set(v.map(x=>hash(x.filter(p=>p.mat===27).map(p=>p.couleur)))).size,4);
    assert.equal(new Set(v.map(x=>hash(x.map(p=>p.tri)))).size,1);
    assert.ok(v.every(x=>x.some(p=>p.mat===27)));if(niveau<2)assert.ok(v.every(x=>x.some(p=>p.nom.endsWith('cones'))));
  }
});
test('déterminisme inter-VM, vent et isolation des résultats',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){
    const o=Object.freeze({graine:'pin',niveau,saison:'hiver',vent:.4});
    const v=a.creer(o),h=hash(v);a.creer({graine:12,niveau:(niveau+1)%3});
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({...o,vent:-.4})),h);
    v[0].tri[0][0][0]=999;v[0].couleur[0]=999;assert.equal(hash(a.creer(o)),h);
  }
});
