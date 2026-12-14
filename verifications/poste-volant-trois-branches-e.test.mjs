import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='volant-trois-branches-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin'].sort());
  return contexte.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14 && pieces.length>=4);
  const noms=new Set(), matieres=new Set([1.125,1.25,28,7.375,29.125]);
  let total=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(j>=3)assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);
        else for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale inversée');
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const v=JSON.stringify(t[j]),w=JSON.stringify(t[(j+1)%3]),key=v<w?v+'|'+w:w+'|'+v;
        const e=aretes.get(key)||[0,0];e[0]++;e[1]+=v<w?1:-1;aretes.set(key,e);
      }
    }
    for(const e of aretes.values())assert.ok(e[0]===2&&e[1]===0,p.nom+' : arête ouverte ou inversée');
    assert.ok(volume>0,p.nom+' : volume extérieur');
  }
  assert.ok(total<=(niveau===1?450:3000),'demi-budget '+total);
  assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-.30)<1e-8);
  assert.ok(Math.abs(min[2]+.15)<1e-8&&Math.abs(max[2]-.15)<1e-8);
  assert.ok(min[0]>=-.026&&max[0]<=.026);
  return total;
}
test('enveloppe autonome, placement et taille',()=>{
  const poste=charger();assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.rayon,.15);assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:document|window|fetch|Date|require|Image|Math\.random)\b/);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, demi-budget LOD '+niveau,()=>{
  const poste=charger();for(const graine of [0,1,-17,0xffffffff,'volant',NaN])verifier(poste.creer({graine,niveau}),niveau);
});
test('fixations, ajours, matières et réduction réelle',()=>{
  const p=charger(),a=p.creer(),b=p.creer({niveau:1});
  for(const v of [a,b]){
    assert.ok(v.find(x=>x.nom.endsWith('branches-ajourees')));
    assert.ok(v.find(x=>x.nom.endsWith('six-vis')).tri.length>=24);
    assert.ok(v.find(x=>x.mat===28));assert.ok(v.find(x=>x.mat===1.125));
  }
  assert.ok(a.find(x=>x.nom.endsWith('couture')).tri.length>0);
  assert.ok(verifier(b,1)<verifier(a,0)/2);
});
test('déterminisme, saisons invariables pour une pièce mécanique, entrées invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({niveau,graine:45,saison:'automne'}),h=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({niveau,graine:45,saison,vent:.9})),h);
    assert.equal(hash(b.creer(o)),h);assert.equal(hash(a.creer(o)),h);
  }
  for(const o of [null,undefined,{},false,{niveau:NaN,graine:Infinity},{niveau:'1'}])assert.equal(hash(a.creer(o)),hash(a.creer()));
  const attendu=hash(a.creer()),v=a.creer();v[0].tri[0][0][0]=42;v[0].couleur[0]=1;assert.equal(hash(a.creer()),attendu);
});
