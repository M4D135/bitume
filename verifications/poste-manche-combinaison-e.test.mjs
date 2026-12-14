import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='manche-combinaison-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'tissu',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const MathLocal=Object.create(Math);Object.defineProperty(MathLocal,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(MathLocal),Date:interdit,fetch:interdit,require:interdit,Image:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return contexte.BITUME.poste[nom];
}
function ferme(piece){
  const edges=new Map();let volume=0;
  for(const [a,b,c] of piece.tri){
    volume+=dot(a,cross(b,c))/6;
    for(const [p,q] of [[a,b],[b,c],[c,a]]){
      const x=JSON.stringify(p),y=JSON.stringify(q),sens=x<y?1:-1,k=x<y?x+'|'+y:y+'|'+x;
      const e=edges.get(k)||[0,0];e[0]++;e[1]+=sens;edges.set(k,e);
    }
  }
  for(const e of edges.values())assert.deepEqual(e,[2,0],piece.nom+' : arête fermée orientée');
  assert.ok(volume>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=3&&pieces.length<=14);
  const names=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,29.125);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const tri of p.tri){
      assert.equal(tri.length,6);
      tri.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3)v.forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);});
      const [a,b,c,na,nb,nc]=tri,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');
      if(Math.hypot(...sub(na,nb))>1e-4)lisses++;
    }
    ferme(p);
  }
  assert.ok(names.has('poste-'+nom+'-galon-rouge')&&names.has('poste-'+nom+'-couture'));
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?1750:250),`budget ${total}`);
  assert.ok(Math.abs(min[0])<1e-9&&Math.abs(max[0]-.32)<1e-9);
  assert.ok(Math.abs(min[1])<1e-9,`sol ${min[1]}`);assert.ok(max[1]>.075&&max[1]<.14);
  assert.ok(max[2]-min[2]>.075&&max[2]-min[2]<.14);
  const rouge=pieces.find(p=>p.nom.endsWith('galon-rouge'));assert.ok(rouge.couleur[0]>4*rouge.couleur[1]);
  assert.ok(rouge.tri.every(t=>t.slice(0,3).every(v=>v[0]>.27)),'galon près du poignet avant');
  return total;
}
test('enveloppe autonome, placement et taille',()=>{
  const m=charger(),p=m.placement;
  assert.equal(p.raccord,0);assert.ok(p.rayon>=.32&&p.pas>0&&p.souplesse===0);
  assert.ok(p.recul.length===2&&p.recul.every(Number.isFinite));assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(hash(m.creer()),hash(m.creer({})));assert.equal(hash(m.creer(null)),hash(m.creer()));
});
for(const niveau of [0,1])test('géométrie, cotes, normales, budget et saisons LOD '+niveau,()=>{
  const a=charger(),b=charger(),variantes=new Set();
  for(const graine of graines){
    const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);verifier(p,niveau);variantes.add(h);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h,'textile invariant aux saisons');
    a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
  }
  assert.ok(variantes.size>4,'variations de plis');
});
test('LOD réduit et aucune donnée partagée entre créations',()=>{
  const m=charger(),a=m.creer({graine:46}),b=m.creer({graine:46}),h=hash(b);
  const n=verifier(a,0),l=verifier(m.creer({graine:46,niveau:1}),1);assert.ok(l<n/4);
  a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(m.creer({graine:46})),h);
});
