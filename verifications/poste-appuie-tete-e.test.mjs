import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import vm from 'node:vm';

const nom='appuie-tete-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const interdit=()=>{throw new Error('Dépendance interdite');};
function charger(){
  const math=Object.create(Math); math.random=interdit;
  const contexte=vm.createContext({Math:math,Date:interdit,fetch:interdit,document:undefined,BITUME:{poste:{}}});
  vm.runInContext(source,contexte,{timeout:1000});
  return contexte.BITUME.poste[nom];
}
const poste=charger();
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const autorises=new Set([1.125,7.375,17,28,29.125]);
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14 && pieces.length>=4);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  let total=0; const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')); assert.equal(p.groupe,nom);
    assert.ok(autorises.has(p.mat)); assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length); total+=p.tri.length;
    const aretes=new Map(); let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3); assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t, n=cross(sub(b,a),sub(c,a));
      assert.ok(Math.hypot(...n)>1e-12);
      for(const u of ns){assert.ok(Math.abs(Math.hypot(...u)-1)<1e-8);assert.ok(dot(n,u)>0);}
      volume+=dot(a,cross(b,c))/6;
      const pts=[a,b,c];
      for(let j=0;j<3;j++){
        const v=pts[j]; for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        const u=JSON.stringify(v), w=JSON.stringify(pts[(j+1)%3]), cle=u<w?u+'|'+w:w+'|'+u;
        const e=aretes.get(cle)||[0,0]; e[0]++; e[1]+=u<w?1:-1; aretes.set(cle,e);
      }
    }
    assert.ok(volume>0,p.nom+' : volume extérieur');
    for(const [nb,sens] of aretes.values()){assert.equal(nb,2);assert.equal(sens,0);}
  }
  assert.equal(total,niveau===0?1136:160);
  assert.ok(total<=(niveau===0?1200:175),'direction E : demi-budget');
  assert.equal(min[1],0); assert.ok(Math.abs(max[1]-.28)<1e-8);
  assert.ok(max[0]-min[0]>=.14 && max[0]-min[0]<=.16);
  assert.ok(max[2]-min[2]>=.29 && max[2]-min[2]<=.31);
  assert.ok(pieces.some(p=>p.nom.endsWith('-coque'))&&pieces.some(p=>p.nom.endsWith('-coussin')));
  const vis=pieces.find(p=>p.nom.endsWith('-fixations'));
  assert.equal(vis.tri.length,niveau===0?64:24);
  assert.ok(vis.tri.every(t=>t.slice(0,3).every(v=>Math.abs(v[2])>.08)));
  assert.equal(pieces.some(p=>p.nom.endsWith('-fil')),niveau===0);
}
test('enveloppe, placement et source autonome',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(!/Math\.random|\bDate\b|\bfetch\s*\(|\bdocument\b/.test(source));
  assert.ok(poste.placement.recul.every(Number.isFinite));
  assert.equal(poste.placement.souplesse,0); assert.equal(poste.placement.raccord,0);
  assert.ok(poste.placement.pas>0&&poste.placement.rayon>=.16);
});
test('maillages fermés, cotes, normales, budgets et graines',()=>{
  for(const niveau of [0,1]) for(const graine of [0,1,46,4294967295,-1,'bitume',NaN,Infinity,null,{}]) verifier(poste.creer({niveau,graine}),niveau);
});
test('déterminisme, saisons sans effet sur la pièce mécanique, LOD et repli',()=>{
  for(const niveau of [0,1]){
    const a=JSON.stringify(poste.creer({niveau,graine:42}));
    assert.equal(a,JSON.stringify(charger().creer({niveau,graine:42})));
    for(const saison of ['printemps','ete','automne','hiver']) assert.equal(a,JSON.stringify(poste.creer({niveau,graine:42,saison,vent:.9})));
  }
  assert.notEqual(JSON.stringify(poste.creer({graine:1})),JSON.stringify(poste.creer({graine:2})));
  assert.equal(JSON.stringify(poste.creer()),JSON.stringify(poste.creer({graine:NaN,niveau:NaN})));
});
